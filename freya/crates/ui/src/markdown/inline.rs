//! 글 안의 꾸밈. 굵게, 기울임, 지움은 span이고 코드와 링크는 문단에 끼우는 요소다.
//!
//! 끼운 요소는 한 덩이라 가운데에서 줄이 바뀌지 않는다. 한 줄보다 길면 자기 상자 안에서 바뀐다.
use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};

use super::{Inline, Marks, parse::plain_text, safe_link, view::Painter};
use crate::{
    accesskit::Role,
    focus_ring::{focus_ring, shows_ring},
    overlay::{in_group, use_focus_group},
    slot::slot,
    text::{font_box, mono, mono_weight, rich, span, text},
};

/// 둘레 글의 모양.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ink {
    pub step: Step,
    pub weight: Weight,
    pub color: Color,
}

/// 누를 수 없는 링크와 그림을 글자로 바꾼다. 남은 링크의 주소는 걸러진 것이다.
pub fn flatten(content: &[Inline], painter: &Painter) -> Vec<Inline> {
    let mut out = Vec::new();
    for inline in content {
        let (href, shown) = match inline {
            Inline::Link { href, content } => {
                let shown = if plain_text(content).chars().any(is_visible) {
                    unlinked(content, painter)
                } else {
                    // 이름 없는 링크는 주소를 보인다. 링크가 되지 못할 주소는 보이지 않는다.
                    match safe_link(href) {
                        Some(_) => vec![Inline::Text(href.clone(), Marks::default())],
                        None => Vec::new(),
                    }
                };
                (href, shown)
            }
            Inline::Image { href, alt, marks } => (href, vec![image_text(alt, *marks, painter)]),
            other => {
                out.push(other.clone());
                continue;
            }
        };
        match safe_link(href).filter(|_| painter.on_link_click.is_some()) {
            Some(href) => out.push(Inline::Link {
                href,
                content: shown,
            }),
            None => out.extend(shown),
        }
    }
    out
}

/// 링크 안의 그림은 글자다. 링크가 겹치면 한 번 눌러 콜백이 두 번 불린다.
fn unlinked(content: &[Inline], painter: &Painter) -> Vec<Inline> {
    content
        .iter()
        .flat_map(|inline| match inline {
            Inline::Link { content, .. } => unlinked(content, painter),
            Inline::Image { alt, marks, .. } => vec![image_text(alt, *marks, painter)],
            other => vec![other.clone()],
        })
        .collect()
}

fn image_text(alt: &str, marks: Marks, painter: &Painter) -> Inline {
    let shown = if alt.trim().is_empty() {
        painter.labels.image.to_string()
    } else {
        alt.to_string()
    };
    Inline::Text(shown, marks)
}

/// 빈칸과 보이지 않는 글자(폭 없는 빈칸, 한글 채움 글자, 방향 표시)가 아닌가.
fn is_visible(letter: char) -> bool {
    let ignorable = matches!(
        letter,
        '\u{ad}'
            | '\u{34f}'
            | '\u{61c}'
            | '\u{115f}'..='\u{1160}'
            | '\u{17b4}'..='\u{17b5}'
            | '\u{180b}'..='\u{180f}'
            | '\u{200b}'..='\u{200f}'
            | '\u{202a}'..='\u{202e}'
            | '\u{2060}'..='\u{206f}'
            | '\u{3164}'
            | '\u{fe00}'..='\u{fe0f}'
            | '\u{feff}'
            | '\u{ffa0}'
            | '\u{e0000}'..='\u{e0fff}'
    );
    !(letter.is_whitespace() || letter.is_control() || ignorable)
}

/// 꾸밈이 없으면 한 덩이의 글을 준다.
fn plain(content: &[Inline]) -> Option<String> {
    content
        .iter()
        .map(|inline| match inline {
            Inline::Text(text, marks) if *marks == Marks::default() => Some(text.as_str()),
            Inline::Break => Some("\n"),
            _ => None,
        })
        .collect()
}

impl Ink {
    fn weight(self, marks: Marks) -> Weight {
        if marks.strong {
            Weight::Semibold
        } else {
            self.weight
        }
    }

    fn span(self, theme: &Theme, content: String, marks: Marks) -> Span<'static> {
        let span = span(theme, self.weight(marks), content);
        let span = if marks.emphasis {
            span.font_slant(FontSlant::Italic)
        } else {
            span
        };
        if marks.strike {
            span.text_decoration(TextDecoration::LineThrough)
        } else {
            span
        }
    }

    /// 글 한 덩이. `content`는 `flatten`을 거친 것이다.
    /// 꾸밈이 있을 때만 문단을 쓴다. 문단의 기준선은 CSS와 조금 다르기 때문이다.
    pub fn line(self, painter: &Painter, content: Vec<Inline>) -> Element {
        let theme = painter.theme;
        if let Some(content) = plain(&content) {
            return text(theme, self.step, self.weight, self.color, content).into_element();
        }
        self.lift(theme, self.rich_line(painter, content))
    }

    /// 표의 칸. 숫자의 폭이 같고, 폭을 채워 그 안에서 한쪽에 맞춘다.
    pub fn cell(self, painter: &Painter, content: Vec<Inline>, align: TextAlign) -> Element {
        let theme = painter.theme;
        match plain(&content) {
            Some(content) => text(theme, self.step, self.weight, self.color, content)
                .font_tabular()
                .text_align(align)
                .width(Size::fill())
                .into_element(),
            None => {
                let line = self.rich_line(painter, content).font_tabular();
                self.lift(theme, line.text_align(align).width(Size::fill()))
            }
        }
    }

    /// 문단의 글을 CSS의 기준선으로 올린다. 자리는 그대로다.
    fn lift(self, theme: &Theme, line: Paragraph) -> Element {
        rect()
            .width(Size::fill())
            .offset_y(-theme.span_drop(self.step))
            .child(line)
            .into_element()
    }

    fn rich_line(self, painter: &Painter, content: Vec<Inline>) -> Paragraph {
        let theme = painter.theme;
        let line = rich(theme, self.step, self.weight, self.color);
        content.into_iter().fold(line, |line, inline| match inline {
            Inline::Text(content, marks) => line.span(self.span(theme, content, marks)),
            Inline::Break => line.span(Span::new("\n")),
            Inline::Code(content, marks) => {
                // 줄 가운데에 놓인 코드는 이미 제자리다. 문단을 올린 만큼 되돌린다.
                line.child(
                    rect()
                        .offset_y(theme.span_drop(self.step))
                        .child(self.code(theme, content, marks)),
                )
            }
            Inline::Link { href, content } => line.child(MarkdownLink {
                href,
                content,
                ink: self,
                painter: painter.clone(),
            }),
            Inline::Image { .. } => line,
        })
    }

    fn code(self, theme: &Theme, content: String, marks: Marks) -> Rect {
        slot(rect(), "markdown-inline-code")
            .a11y_role(Role::Code)
            .background(theme.color.muted)
            .corner_radius(theme.radius.inner)
            .padding(Gaps::new_symmetric(0., space(1.)))
            .child(font_box(mono_weight(
                mono(theme, Step::Sm, self.color, content),
                self.weight(marks),
            )))
    }
}

/// 누르는 링크. 스스로 열지 않고 `on_link_click`만 부른다.
#[derive(PartialEq)]
struct MarkdownLink {
    /// 걸러진 주소.
    href: String,
    content: Vec<Inline>,
    ink: Ink,
    painter: Painter,
}

impl Component for MarkdownLink {
    fn render(&self) -> impl IntoElement {
        let theme = self.painter.theme;
        let ink = self.ink;
        let id = use_a11y();
        let focus = use_focus(id);
        let on_click = self.painter.on_link_click.clone();
        let href = self.href.clone();
        let line = rich(theme, ink.step, ink.weight, ink.color);
        let words: Element = match plain(&self.content) {
            Some(content) => font_box(crate::text::unshifted(
                theme, ink.step, ink.weight, ink.color, content,
            ))
            .text_decoration(TextDecoration::Underline)
            .into_element(),
            None => self
                .content
                .iter()
                .cloned()
                .fold(line, |line, inline| match inline {
                    Inline::Code(content, marks) => line.child(ink.code(theme, content, marks)),
                    Inline::Text(content, marks) => line.span(
                        ink.span(theme, content, marks)
                            .text_decoration(TextDecoration::Underline),
                    ),
                    Inline::Break => line.span(Span::new("\n")),
                    _ => line,
                })
                .into_element(),
        };
        let link = slot(rect(), "markdown-link")
            .a11y_id(id)
            .a11y_role(AccessibilityRole::Link)
            .a11y_focusable(true)
            .a11y_alt(plain_text(&self.content))
            .cursor(CursorIcon::Pointer)
            .on_pointer_down(move |_| id.request_focus())
            .on_press(move |event: Event<PressEventData>| {
                // 빈칸은 링크를 누르지 않는다.
                let space = matches!(&*event, PressEventData::Keyboard(key)
                    if key.key != Key::Named(NamedKey::Enter));
                if let (false, Some(on_click)) = (space, &on_click) {
                    on_click.call(href.clone());
                }
            })
            // 보이는 글이 바로 아래에 있으면 이름을 덮는다.
            .child(rect().child(words));
        focus_ring(
            shows_ring(focus(), false),
            theme.radius.sm,
            in_group(link, use_focus_group()),
        )
        .tab_stop(id, true)
    }
}
