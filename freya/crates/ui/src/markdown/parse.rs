//! 마크다운을 읽어 그릴 값으로 바꾼다. Freya와 무관하다.
//!
//! 읽기는 `pulldown-cmark`가 한다. 원본이 쓰는 `marked`와 다른 곳은 여기서 맞춘다.
//! HTML은 글자로 두고, 물결표 하나는 지움줄로 보지 않으며, 너무 깊은 블록은 원문 그대로 보인다.
use std::ops::Range;

use pulldown_cmark::{Alignment, CodeBlockKind, Event, LinkType, Options, Parser, Tag, TagEnd};

/// 문법 나무의 깊이 상한. 목록 한 겹이 둘(목록, 항목)이라 목록 100겹이다. 원본의 `MAX_DEPTH`와 같다.
const MAX_DEPTH: usize = 200;
/// 표 하나의 칸(열 × 몸의 행) 상한. 모자란 칸을 채우므로 짧은 글도 수십만 칸이 된다. 원본의 `MAX_CELLS`와 같다.
const MAX_CELLS: usize = 10_000;

#[derive(Clone, Debug, PartialEq)]
pub enum Block {
    Heading {
        level: u8,
        content: Vec<Inline>,
    },
    Paragraph(Vec<Inline>),
    Code {
        language: String,
        text: String,
    },
    Quote(Vec<Block>),
    List {
        /// 번호 목록이면 첫 번호.
        start: Option<u64>,
        items: Vec<Item>,
    },
    Table {
        align: Vec<Align>,
        head: Vec<Vec<Inline>>,
        rows: Vec<Vec<Vec<Inline>>>,
    },
    Rule,
    /// 받은 글자 그대로. HTML과 상한을 넘은 블록이다.
    Literal(String),
}

#[derive(Clone, Debug, PartialEq)]
pub struct Item {
    /// 할 일 항목이면 끝났는지.
    pub task: Option<bool>,
    pub blocks: Vec<Block>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Align {
    #[default]
    Start,
    Center,
    End,
}

/// 글자에 걸린 꾸밈.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Marks {
    pub strong: bool,
    pub emphasis: bool,
    pub strike: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Inline {
    Text(String, Marks),
    Code(String, Marks),
    /// 주소는 거르기 전의 것이다. 그리는 쪽이 `safe_link`로 거른다.
    Link {
        href: String,
        content: Vec<Inline>,
    },
    /// 부르지 않는다. 대체 글자를 링크로 보인다.
    Image {
        href: String,
        alt: String,
        marks: Marks,
    },
    Break,
}

type Piece<'a> = (Event<'a>, Range<usize>);

pub fn parse(text: &str) -> Vec<Block> {
    let source = text.replace("\r\n", "\n").replace('\r', "\n");
    let options =
        Options::ENABLE_TABLES | Options::ENABLE_STRIKETHROUGH | Options::ENABLE_TASKLISTS;
    let events = capped_events(&source, options);
    let mut blocks = Vec::new();
    let mut rest = events.as_slice();
    while let Some((_, range)) = rest.first() {
        let (length, depth) = first_block(rest);
        let (block, after) = rest.split_at(length);
        if depth > MAX_DEPTH {
            let raw = source.get(range.clone()).unwrap_or_default();
            blocks.push(Block::Literal(raw.trim_end_matches('\n').to_string()));
        } else {
            Reader {
                source: &source,
                events: block.iter(),
                task: None,
            }
            .blocks(&mut blocks);
        }
        rest = after;
    }
    blocks
}

/// 이벤트를 모은다. 칸이 상한을 넘는 표는 모으지 않고 원문 그대로의 글자로 바꾼다.
fn capped_events(source: &str, options: Options) -> Vec<Piece<'_>> {
    let mut out: Vec<Piece> = Vec::new();
    // 읽고 있는 표가 시작한 자리와 칸의 수.
    let mut table: Option<(usize, usize)> = None;
    let mut parser = Parser::new_ext(source, options).into_offset_iter();
    while let Some((event, range)) = parser.next() {
        match &event {
            Event::Start(Tag::Table(_)) => table = Some((out.len(), 0)),
            Event::End(TagEnd::Table) => table = None,
            Event::Start(Tag::TableRow) => {
                let columns = match table.and_then(|(start, _)| out.get(start)) {
                    Some((Event::Start(Tag::Table(align)), _)) => align.len(),
                    _ => 0,
                };
                if let Some((start, cells)) = &mut table {
                    *cells += columns;
                    if *cells > MAX_CELLS {
                        let start = *start;
                        let whole: Range<usize> = out[start].1.clone();
                        out.truncate(start);
                        let raw = source.get(whole.clone()).unwrap_or_default();
                        out.push((Event::Html(raw.into()), whole));
                        parser
                            .by_ref()
                            .find(|(event, _)| matches!(event, Event::End(TagEnd::Table)));
                        table = None;
                        continue;
                    }
                }
            }
            _ => {}
        }
        out.push((event, range));
    }
    out
}

/// 맨 앞 블록이 차지하는 이벤트의 수와 깊이.
fn first_block(events: &[Piece]) -> (usize, usize) {
    let (mut depth, mut deepest) = (0_usize, 0);
    for (at, (event, _)) in events.iter().enumerate() {
        match event {
            Event::Start(_) => {
                depth += 1;
                deepest = deepest.max(depth);
            }
            Event::End(_) => depth = depth.saturating_sub(1),
            _ => {}
        }
        if depth == 0 {
            return (at + 1, deepest);
        }
    }
    (events.len(), deepest)
}

/// 깊이를 미리 잰 블록 하나를 읽는다. 되부름의 깊이는 `MAX_DEPTH`를 넘지 않는다.
struct Reader<'a> {
    source: &'a str,
    events: std::slice::Iter<'a, Piece<'a>>,
    /// 읽고 있는 목록 항목의 할 일 표시. 빈 줄이 있는 목록에서는 문단 안에 온다.
    task: Option<bool>,
}

impl Reader<'_> {
    /// 블록들을 닫는 이벤트까지 읽는다.
    fn blocks(&mut self, out: &mut Vec<Block>) {
        // 빈 줄 없는 목록 항목의 글은 문단으로 감싸여 있지 않다.
        let mut loose = Vec::new();
        while let Some((event, range)) = self.events.next() {
            let block = match event {
                Event::End(_) => break,
                Event::Start(Tag::Heading { level, .. }) => Block::Heading {
                    level: *level as u8,
                    content: self.line(),
                },
                Event::Start(Tag::Paragraph) => Block::Paragraph(self.line()),
                Event::Start(Tag::BlockQuote(_)) => {
                    let mut inner = Vec::new();
                    self.blocks(&mut inner);
                    Block::Quote(inner)
                }
                Event::Start(Tag::CodeBlock(kind)) => {
                    let language = match kind {
                        CodeBlockKind::Fenced(info) => {
                            info.split_whitespace().next().unwrap_or_default()
                        }
                        CodeBlockKind::Indented => "",
                    };
                    let mut text = self.raw();
                    if text.ends_with('\n') {
                        text.pop();
                    }
                    Block::Code {
                        language: language.to_string(),
                        text,
                    }
                }
                Event::Start(Tag::HtmlBlock) => {
                    Block::Literal(self.raw().trim_end_matches('\n').to_string())
                }
                Event::Html(raw) => Block::Literal(raw.trim_end_matches('\n').to_string()),
                Event::Start(Tag::List(start)) => self.list(*start),
                Event::Start(Tag::Table(align)) => self.table(align),
                Event::Rule => Block::Rule,
                inline => {
                    self.inline(inline, range, Marks::default(), &mut loose);
                    continue;
                }
            };
            flush(&mut loose, out);
            out.push(block);
        }
        flush(&mut loose, out);
    }

    fn list(&mut self, start: Option<u64>) -> Block {
        let outer = self.task.take();
        let mut items = Vec::new();
        while let Some((Event::Start(_), _)) = self.events.next() {
            let mut blocks = Vec::new();
            self.blocks(&mut blocks);
            let task = self.task.take();
            items.push(Item { task, blocks });
        }
        self.task = outer;
        Block::List { start, items }
    }

    fn table(&mut self, align: &[Alignment]) -> Block {
        let align = align
            .iter()
            .map(|align| match align {
                Alignment::Center => Align::Center,
                Alignment::Right => Align::End,
                Alignment::Left | Alignment::None => Align::Start,
            })
            .collect();
        let mut rows = Vec::new();
        while let Some((Event::Start(_), _)) = self.events.next() {
            let mut cells = Vec::new();
            while let Some((Event::Start(_), _)) = self.events.next() {
                cells.push(self.line());
            }
            rows.push(cells);
        }
        let head = if rows.is_empty() {
            Vec::new()
        } else {
            rows.remove(0)
        };
        Block::Table { align, head, rows }
    }

    /// 닫는 이벤트까지의 글자를 그대로 모은다.
    fn raw(&mut self) -> String {
        let mut out = String::new();
        for (event, _) in self.events.by_ref() {
            match event {
                Event::Text(text) | Event::Html(text) => out.push_str(text),
                Event::End(_) => break,
                _ => {}
            }
        }
        out
    }

    /// 한 블록의 글. 앞뒤 빈칸을 뗀다.
    fn line(&mut self) -> Vec<Inline> {
        let mut out = Vec::new();
        self.inlines(Marks::default(), &mut out);
        out
    }

    fn inlines(&mut self, marks: Marks, out: &mut Vec<Inline>) {
        while let Some((event, range)) = self.events.next() {
            if matches!(event, Event::End(_)) {
                return;
            }
            self.inline(event, range, marks, out);
        }
    }

    fn inline(&mut self, event: &Event, range: &Range<usize>, marks: Marks, out: &mut Vec<Inline>) {
        match event {
            Event::Text(text) => push_text(out, self.plain_entity(text, range), marks),
            Event::Code(text) => out.push(Inline::Code(collapse(text), marks)),
            Event::SoftBreak => push_text(out, " ", marks),
            Event::HardBreak => out.push(Inline::Break),
            Event::TaskListMarker(done) => self.task = Some(*done),
            Event::Start(Tag::Strong) => {
                let marks = Marks {
                    strong: true,
                    ..marks
                };
                self.inlines(marks, out);
            }
            Event::Start(Tag::Emphasis) => {
                let marks = Marks {
                    emphasis: true,
                    ..marks
                };
                self.inlines(marks, out);
            }
            Event::Start(Tag::Strikethrough) => {
                let raw = self.source.get(range.clone()).unwrap_or_default();
                if raw.starts_with("~~") {
                    let marks = Marks {
                        strike: true,
                        ..marks
                    };
                    self.inlines(marks, out);
                } else {
                    // 물결표 하나(10~20명)는 지움줄이 아니다.
                    push_text(out, "~", marks);
                    self.inlines(marks, out);
                    push_text(out, "~", marks);
                }
            }
            Event::Start(Tag::Link {
                link_type,
                dest_url,
                ..
            }) => {
                let mut content = Vec::new();
                self.inlines(marks, &mut content);
                let href = match link_type {
                    LinkType::Email => format!("mailto:{dest_url}"),
                    _ => dest_url.to_string(),
                };
                out.push(Inline::Link { href, content });
            }
            Event::Start(Tag::Image { dest_url, .. }) => {
                let mut content = Vec::new();
                self.inlines(marks, &mut content);
                out.push(Inline::Image {
                    href: dest_url.to_string(),
                    alt: plain_text(&content),
                    marks,
                });
            }
            Event::Start(_) => self.inlines(marks, out),
            Event::InlineHtml(raw) | Event::Html(raw) => push_text(out, raw, marks),
            // 켜지 않은 문법과 이미 다룬 것이다.
            _ => {}
        }
    }

    /// 원본은 글자 참조의 이름을 여섯 개만 안다. 나머지는 적은 그대로 보인다.
    fn plain_entity<'t>(&'t self, text: &'t str, range: &Range<usize>) -> &'t str {
        let raw = self.source.get(range.clone()).unwrap_or_default();
        let name = raw
            .strip_prefix('&')
            .and_then(|raw| raw.strip_suffix(';'))
            .unwrap_or("#");
        let known =
            name.starts_with('#') || ["amp", "lt", "gt", "quot", "apos", "nbsp"].contains(&name);
        if known { text } else { raw }
    }
}

fn flush(loose: &mut Vec<Inline>, out: &mut Vec<Block>) {
    if !loose.is_empty() {
        out.push(Block::Paragraph(std::mem::take(loose)));
    }
}

/// CSS처럼 이어진 빈칸을 하나로 줄인다. 줄바꿈 없는 빈칸(nbsp)은 그대로 둔다.
fn collapse(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    push_collapsed(&mut out, text);
    out
}

/// `out`에 이어 붙이면서 줄인다. 이미 붙은 글은 다시 읽지 않는다.
fn push_collapsed(out: &mut String, text: &str) {
    for letter in text.chars() {
        let blank = letter.is_ascii_whitespace();
        if !(blank && out.ends_with(' ')) {
            out.push(if blank { ' ' } else { letter });
        }
    }
}

/// 꾸밈이 같은 이웃한 글은 한 덩이로 붙인다.
fn push_text(out: &mut Vec<Inline>, text: &str, marks: Marks) {
    match out.last_mut() {
        Some(Inline::Text(last, same)) if *same == marks => {
            push_collapsed(last, text);
        }
        _ => out.push(Inline::Text(collapse(text), marks)),
    }
}

/// 꾸밈을 뺀 글.
pub fn plain_text(content: &[Inline]) -> String {
    content
        .iter()
        .map(|inline| match inline {
            Inline::Text(text, _) | Inline::Code(text, _) => text.clone(),
            Inline::Link { content, .. } => plain_text(content),
            Inline::Image { alt, .. } => alt.clone(),
            Inline::Break => " ".into(),
        })
        .collect()
}
