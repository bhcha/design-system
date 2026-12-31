//! 코드, 터미널과 채팅. 원문과 복사용 값을 따로 만들지 않는다.
use super::atoms::{BadgeVariant, Status, badge};
use super::*;
use crate::{forms::CopyButton, markdown::code::SideScroll};

pub fn terminal_traffic_lights(t: &Theme) -> Rect {
    let c = &t.color;
    hidden(row(1.)).children(
        [c.terminal_red, c.terminal_yellow, c.terminal_green]
            .into_iter()
            .map(|color| {
                rect()
                    .width(Size::px(space(3.)))
                    .height(Size::px(space(3.)))
                    .corner_radius(t.radius.full)
                    .background(color)
                    .into_element()
            }),
    )
}

#[derive(Clone, PartialEq)]
pub enum TerminalLine {
    Command(String),
    Output(String),
    Result(String),
}
#[derive(Clone, PartialEq)]
pub struct TerminalCard {
    pub lines: Vec<TerminalLine>,
    pub caption: Option<String>,
}
impl Component for TerminalCard {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let lines = self.lines.iter().map(|line| {
            let (value, ink) = match line {
                TerminalLine::Command(s) => (format!("$ {s}"), t.color.foreground),
                TerminalLine::Output(s) => (s.clone(), t.color.charcoal),
                TerminalLine::Result(s) => (s.clone(), t.color.foreground),
            };
            mono(t, Step::Sm, ink, value).max_lines(1).into_element()
        });
        let command = rect()
            .padding(space(4.))
            .a11y_role(Role::Code)
            .children(lines);
        slot(stack(0.), "terminal-card")
            .a11y_role(Role::Figure)
            .background(t.color.card)
            .corner_radius(t.radius.lg)
            .border(hairline(t.color.border))
            .child(terminal_traffic_lights(t).padding(Gaps::new_symmetric(space(3.), space(4.))))
            .child(rule(t))
            .child(SideScroll {
                slot: "terminal-lines",
                name: "터미널 기록".into(),
                inset_ring: true,
                child: command.into_element(),
            })
            .maybe_child(self.caption.clone().map(|s| {
                rect()
                    .a11y_role(Role::FigureCaption)
                    .padding(Gaps::new(0., space(4.), space(4.), space(4.)))
                    .child(words(t, Step::Xs, t.color.muted_foreground, s))
            }))
    }
}
#[derive(Clone, PartialEq)]
pub struct InstallSnippet(pub String);
impl Component for InstallSnippet {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        slot(across(3.), "install-snippet")
            .corner_radius(t.radius.full)
            .background(t.color.secondary)
            .min_height(Size::px(space(12.)))
            .padding(Gaps::new(space(2.), space(2.), space(2.), space(4.)))
            .child(mono(t, Step::Sm, t.color.foreground, self.0.clone()).width(Size::flex(1.)))
            .child(CopyButton {
                value: self.0.clone(),
                label: "명령 복사".into(),
                show_result: false,
                enabled: true,
            })
    }
}

#[derive(Clone, PartialEq, Copy, Default, Debug)]
pub enum Language {
    #[default]
    Text,
    Sql,
    Python,
    Java,
    Json,
    TypeScript,
    Tsx,
    JavaScript,
    Bash,
    Yaml,
    Turtle,
}
impl Language {
    fn label(self) -> &'static str {
        match self {
            Self::Text => "Text",
            Self::Sql => "SQL",
            Self::Python => "Python",
            Self::Java => "Java",
            Self::Json => "JSON",
            Self::TypeScript => "TypeScript",
            Self::Tsx => "TSX",
            Self::JavaScript => "JavaScript",
            Self::Bash => "Bash",
            Self::Yaml => "YAML",
            Self::Turtle => "Turtle",
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
enum Kind {
    Text,
    Keyword,
    String,
    Constant,
    Function,
    Comment,
    Punctuation,
}
/// 가벼운 줄 단위 구문 강조. 모르는 토큰도 원문을 보존한다.
fn tokens(line: &str, language: Language) -> Vec<(Kind, &str)> {
    if language == Language::Text {
        return vec![(Kind::Text, line)];
    }
    let marker = match language {
        Language::Sql => "--",
        Language::Python | Language::Bash | Language::Yaml | Language::Turtle => "#",
        Language::Json => "\0",
        _ => "//",
    };
    let mut rest = line;
    let mut tokens = Vec::new();
    while let Some(ch) = rest.chars().next() {
        let kind;
        let mut len = ch.len_utf8();
        if rest.starts_with(marker) && language != Language::Json {
            kind = Kind::Comment;
            len = rest.len();
        } else if matches!(ch, '"' | '\'' | '`') {
            kind = Kind::String;
            let mut escaped = false;
            for c in rest[len..].chars() {
                len += c.len_utf8();
                if !escaped && c == ch {
                    break;
                }
                escaped = c == '\\' && !escaped;
            }
        } else if ch.is_alphanumeric() || ch == '_' {
            len = rest
                .find(|c: char| !c.is_alphanumeric() && c != '_')
                .unwrap_or(rest.len());
            let word = &rest[..len];
            kind = match word.to_ascii_lowercase().as_str() {
                "true" | "false" | "null" | "undefined" | "none" => Kind::Constant,
                "select" | "distinct" | "from" | "join" | "on" | "where" | "limit" | "order"
                | "by" | "group" | "having" | "desc" | "asc" | "and" | "or" | "as" | "class"
                | "if" | "else" | "return" | "import" | "export" | "let" | "var" | "const"
                | "function" | "def" | "for" | "in" | "while" | "async" | "await" | "new"
                | "public" | "static" | "void" | "prefix" => Kind::Keyword,
                _ if ch.is_ascii_digit() => Kind::Constant,
                _ if rest[len..].trim_start().starts_with('(') => Kind::Function,
                _ => Kind::Text,
            };
        } else if ch.is_whitespace() {
            kind = Kind::Text;
            len = rest
                .find(|c: char| !c.is_whitespace())
                .unwrap_or(rest.len());
        } else {
            kind = Kind::Punctuation
        }
        tokens.push((kind, &rest[..len]));
        rest = &rest[len..];
    }
    tokens
}

fn highlighted(t: &Theme, line: &str, language: Language) -> Paragraph {
    let c = &t.color;
    let font = t.text.get(Step::Sm);
    let txt = paragraph()
        .line_height(font.ratio())
        .text_height(TextHeightBehavior::All)
        .width(Size::flex(1.))
        .color(c.foreground);
    let spans = tokens(if line.is_empty() { " " } else { line }, language)
        .into_iter()
        .map(|(kind, token)| {
            let ink = match kind {
                Kind::Text => c.foreground,
                Kind::Keyword => c.syntax_keyword,
                Kind::String => c.syntax_string,
                Kind::Constant => c.syntax_constant,
                Kind::Function => c.syntax_function,
                Kind::Comment => c.syntax_comment,
                Kind::Punctuation => c.syntax_punctuation,
            };
            crate::text::mono_span(t, Step::Sm, ink, token.to_owned())
        });
    txt.spans_iter(spans)
}

#[derive(Clone, PartialEq)]
pub struct CodeViewer {
    pub language: Language,
    pub code: String,
    pub filename: Option<String>,
    pub start_line: usize,
    pub highlight: Vec<std::ops::RangeInclusive<usize>>,
    pub wrap: bool,
    pub error: Option<String>,
    pub footer: Option<Element>,
    pub actions: Vec<Element>,
    pub fill: bool,
}
impl CodeViewer {
    pub fn new(language: Language, code: impl Into<String>) -> Self {
        Self {
            language,
            code: code.into(),
            filename: None,
            start_line: 1,
            highlight: vec![],
            wrap: false,
            error: None,
            footer: None,
            actions: vec![],
            fill: false,
        }
    }
    fn copy_button(&self, title: &str) -> Option<CopyButton> {
        (self.error.is_none() && !self.code.trim().is_empty()).then(|| CopyButton {
            value: self.code.clone(),
            label: format!("{title} 복사"),
            show_result: true,
            enabled: true,
        })
    }
    fn code_lines(&self, t: &Theme, room: f32) -> Rect {
        let code = self.code.strip_suffix('\n').unwrap_or(&self.code);
        let lines = code.split('\n');
        let end = self.start_line.saturating_add(lines.clone().count());
        let number_width = (end.to_string().len() as f32 * space(2.5)).max(space(5.));
        let width = if self.wrap {
            room
        } else {
            let widest = lines
                .clone()
                .map(|s| {
                    s.chars()
                        .map(|c| {
                            if c == '\t' {
                                space(20.)
                            } else if c.is_ascii() {
                                space(2.5)
                            } else {
                                space(4.)
                            }
                        })
                        .sum::<f32>()
                })
                .fold(0., f32::max);
            room.max(number_width + space(13.) + widest)
        };
        let rows = lines.enumerate().map(|(i, line)| {
            let n = self.start_line.saturating_add(i);
            let marked = self.highlight.iter().any(|range| range.contains(&n));
            let number = mono(
                t,
                Step::Sm,
                if marked {
                    t.color.status_info
                } else {
                    t.color.muted_foreground
                },
                n.to_string(),
            )
            .width(Size::px(number_width))
            .text_align(TextAlign::End);
            across(4.)
                .cross_align(Alignment::Start)
                .padding(Gaps::new_symmetric(0., space(4.)))
                .maybe(marked, |r| r.background(t.color.status_info_soft))
                .child(hidden(rect()).child(number))
                .child(highlighted(t, line, self.language))
                .into_element()
        });
        rect()
            .width(Size::px(width))
            .padding(Gaps::new_symmetric(space(3.), 0.))
            .a11y_role(Role::Code)
            .children(rows)
    }
}
impl Component for CodeViewer {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut room = use_state(|| space(80.));
        let language = self.language.label();
        let filename = self.filename.clone().unwrap_or_else(|| language.into());
        let copy = self.copy_button(&filename);
        let has_code = copy.is_some();
        // 배지는 파일명 바로 뒤에 놓는다. 오른쪽 동작을 제외한 공간이 모자라면 파일명만 줄인다.
        let mut heading_width = use_state(|| space(48.));
        let mut badge_width = use_state(|| 0.);
        let caption_width = heading_width()
            - if self.filename.is_some() {
                badge_width() + space(2.)
            } else {
                0.
            };
        let caption = mono(t, Step::Sm, t.color.foreground, filename.clone())
            .max_width(Size::px(caption_width.max(0.)))
            .max_lines(1)
            .text_overflow(TextOverflow::Ellipsis);
        let heading = row(2.)
            .width(Size::flex(1.))
            .on_sized(move |e: Event<SizedEventData>| heading_width.set_if_modified(e.area.width()))
            .child(caption)
            .maybe_child(self.filename.as_ref().map(|_| {
                badge(t, language, BadgeVariant::Status(Status::Neutral)).on_sized(
                    move |e: Event<SizedEventData>| badge_width.set_if_modified(e.area.width()),
                )
            }));
        let head = across(2.)
            .padding(Gaps::new_symmetric(space(2.), space(4.)))
            .child(heading)
            .child(row(1.).children(self.actions.clone()).maybe_child(copy));
        let body = if has_code {
            let code = self.code_lines(t, room());
            let content = if self.wrap {
                code.into_element()
            } else {
                SideScroll {
                    slot: "code-scroll",
                    name: format!("{filename} 코드"),
                    inset_ring: true,
                    child: code.into_element(),
                }
                .into_element()
            };
            if self.fill {
                ScrollView::new()
                    .height(Size::flex(1.))
                    .child(content)
                    .into_element()
            } else {
                content
            }
        } else {
            let error = self.error.is_some();
            rect()
                .padding(Gaps::new_symmetric(space(6.), space(4.)))
                .maybe(error, |r| r.a11y_role(Role::Alert))
                .child(words(
                    t,
                    Step::Sm,
                    if error {
                        t.color.status_danger
                    } else {
                        t.color.muted_foreground
                    },
                    self.error
                        .clone()
                        .unwrap_or_else(|| "표시할 코드가 없다.".into()),
                ))
                .into_element()
        };
        slot(stack(0.), "code-viewer")
            .a11y_role(Role::Figure)
            .a11y_alt(filename)
            .on_sized(move |e: Event<SizedEventData>| {
                room.set_if_modified(e.area.width());
            })
            .maybe(self.fill, |r| r.height(Size::fill()).content(Content::Flex))
            .background(t.color.muted)
            .corner_radius(t.radius.xl)
            .overflow(Overflow::Clip)
            .child(head)
            .child(rule(t))
            .child(body)
            .maybe_child(self.footer.clone().map(|f| {
                stack(0.).child(rule(t)).child(
                    rect()
                        .padding(Gaps::new_symmetric(space(3.), space(4.)))
                        .child(f),
                )
            }))
    }
}

#[derive(Clone, PartialEq)]
pub struct CodeViewerSkeleton {
    pub filename: String,
    pub lines: usize,
}
impl Component for CodeViewerSkeleton {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let lines = (0..self.lines).map(|i| {
            super::atoms::Skeleton {
                width: Size::percent(if i % 3 == 2 { 50. } else { 75. }),
                height: Size::px(space(4.)),
                circle: false,
            }
            .into_element()
        });
        stack(2.)
            .padding(space(4.))
            .background(t.color.card)
            .corner_radius(t.radius.xl)
            .a11y_role(Role::Figure)
            .a11y_builder(|n| n.set_busy())
            .child(mono(
                t,
                Step::Sm,
                t.color.muted_foreground,
                self.filename.clone(),
            ))
            .child(rule(t))
            .children(lines)
    }
}

#[derive(Clone, Copy, PartialEq, Default)]
pub enum Sender {
    User,
    #[default]
    Assistant,
    Notice,
}
#[derive(Clone, Copy, PartialEq, Default)]
pub enum MessageStatus {
    Streaming,
    #[default]
    Complete,
    Stopped,
}
#[derive(Clone, PartialEq)]
pub struct ChatMessageList {
    pub label: String,
    pub messages: Vec<(String, Element)>,
}
impl Component for ChatMessageList {
    fn render(&self) -> impl IntoElement {
        slot(stack(4.), "chat-message-list")
            .a11y_role(Role::Region)
            .a11y_alt(self.label.clone())
            .children(
                self.messages
                    .iter()
                    .map(|(id, message)| stack(0.).key(id).child(message.clone()).into_element()),
            )
    }
}
#[derive(Clone, PartialEq, Default)]
pub struct ChatMessage {
    pub sender: Sender,
    pub speaker: String,
    pub status: MessageStatus,
    pub body: String,
    pub content: Vec<Element>,
}
impl ChildrenExt for ChatMessage {
    fn children_mut(&mut self) -> &mut Vec<Element> {
        &mut self.content
    }
}
impl Component for ChatMessage {
    fn render(&self) -> impl IntoElement {
        use MessageStatus::*;
        let t = use_consume::<&'static Theme>();
        let initial = use_hook(|| self.status);
        let streaming = use_hook(|| std::rc::Rc::new(std::cell::Cell::new(initial == Streaming)));
        if self.status == Streaming {
            streaming.set(true)
        }
        let (status, live) = match self.status {
            Streaming => (Some("생성 중"), Some("응답 생성 중")),
            Stopped => (Some("중단됨"), streaming.get().then_some("응답 중단됨")),
            Complete => (None, streaming.get().then_some("응답 완료")),
        };
        let head = slot(row(2.), "chat-message-head")
            .child(text(
                t,
                t.pick(Step::Sm, Step::Xs),
                Weight::Medium,
                t.pick(t.color.foreground, t.color.muted_foreground),
                self.speaker.clone(),
            ))
            .maybe_child(status.map(|s| words(t, Step::Xs, t.color.charcoal, s)));
        let body = if self.sender == Sender::Notice {
            words(t, Step::Sm, t.color.charcoal, &self.body)
        } else {
            words(t, Step::Base, t.color.foreground, &self.body)
        };
        let content = slot(stack(1.), "chat-message-body")
            .maybe_child((!self.body.is_empty()).then_some(body))
            .children(self.content.clone());
        let live = rect()
            .position(Position::new_absolute())
            .a11y_role(Role::Status)
            .a11y_builder(|n| n.set_live(Live::Polite))
            .map(live, |r, s| r.a11y_alt(format!("{} {s}", self.speaker)));
        slot(stack(1.), "chat-message")
            .a11y_role(Role::Article)
            .child(head)
            .child(live)
            .child(if self.sender == Sender::User {
                content
                    .background(t.color.muted)
                    .corner_radius(t.radius.control)
                    .padding(space(3.))
            } else {
                content
            })
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Decision {
    Approve,
    Deny,
    Always,
}
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ToolState {
    Approval,
    Running,
    Result,
    Error,
    Denied,
}
#[derive(Clone, PartialEq)]
pub struct ChatToolCall {
    pub request_id: String,
    pub name: String,
    pub state: ToolState,
    pub args: Option<String>,
    pub output: Option<Element>,
    pub on_decision: Option<EventHandler<Decision>>,
    pub on_approve_always: Option<EventHandler<()>>,
}
impl Component for ChatToolCall {
    fn render(&self) -> impl IntoElement {
        // 요청이 바뀌거나 승인 단계를 나가면 이전 결정을 폐기한다.
        let id = if self.state == ToolState::Approval {
            format!("approval-{}", self.request_id)
        } else {
            format!("progress-{}", self.request_id)
        };
        stack(0.).child(stack(0.).key(&id).child(ToolBody(self.clone())))
    }
}
#[derive(Clone, PartialEq)]
struct ToolBody(ChatToolCall);
impl Component for ToolBody {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let item = &self.0;
        let state_id = use_a11y();
        let chosen = use_state(|| None::<Decision>);
        let (status, tone) = match item.state {
            ToolState::Approval => match chosen() {
                Some(Decision::Deny) => ("거절됨", Status::Danger),
                Some(_) => ("승인됨", Status::Ok),
                None => ("승인 대기", Status::Warn),
            },
            ToolState::Denied => ("거절됨", Status::Danger),
            ToolState::Running => ("실행 중", Status::Info),
            ToolState::Result => ("결과", Status::Ok),
            ToolState::Error => ("오류", Status::Danger),
        };
        let control = |label: &'static str, decision: Decision| {
            let mut choice = chosen;
            let handler = item.on_decision.clone();
            let always = item.on_approve_always.clone();
            Button::new()
                .label(label)
                .size(ButtonSize::Sm)
                .variant(if decision == Decision::Approve {
                    ButtonVariant::Default
                } else {
                    ButtonVariant::Outline
                })
                .enabled(if decision == Decision::Always {
                    always.is_some()
                } else {
                    handler.is_some()
                })
                .on_press(move |()| {
                    if choice.peek().is_some() {
                        return;
                    }
                    choice.set(Some(decision));
                    state_id.request_focus();
                    if decision == Decision::Always {
                        if let Some(cb) = &always {
                            cb.call(())
                        }
                    } else if let Some(cb) = &handler {
                        cb.call(decision)
                    }
                })
        };
        let actions = (item.state == ToolState::Approval && chosen().is_none()).then(|| {
            slot(row(2.), "chat-tool-actions")
                .child(control("승인", Decision::Approve))
                .child(control("거절", Decision::Deny))
                .maybe_child(
                    item.on_approve_always
                        .as_ref()
                        .map(|_| control("이 대화에서 계속 허용", Decision::Always)),
                )
        });
        let name = format!("도구 호출 {}", item.name);
        let body = across(2.)
            .child(words(t, Step::Xs, t.color.charcoal, "도구 호출"))
            .child(mono(t, Step::Sm, t.color.foreground, item.name.clone()).width(Size::flex(1.)))
            .child(
                slot(rect(), "chat-tool-state")
                    .a11y_id(state_id)
                    .a11y_role(Role::Status)
                    .a11y_alt(format!("{name} {status}"))
                    .a11y_builder(|n| n.set_live(Live::Polite))
                    .child(badge(t, status, BadgeVariant::Status(tone))),
            );
        slot(stack(3.), "chat-tool-call")
            .a11y_role(Role::Group)
            .a11y_alt(name)
            .background(t.pick(t.color.card, t.color.muted))
            .border(hairline(t.color.border))
            .corner_radius(t.radius.control)
            .padding(space(3.))
            .child(body)
            .maybe_child(item.args.clone().map(|s| {
                stack(1.)
                    .child(words(t, Step::Xs, t.color.charcoal, "인자"))
                    .child(
                        rect()
                            .padding(space(2.))
                            .corner_radius(t.radius.inner)
                            .background(t.color.muted)
                            .child(mono(t, Step::Sm, t.color.foreground, s)),
                    )
            }))
            .maybe_child(actions)
            .maybe_child(
                item.output
                    .clone()
                    .filter(|_| matches!(item.state, ToolState::Result | ToolState::Error))
                    .map(|element| {
                        slot(stack(1.), "chat-tool-output")
                            .child(words(t, Step::Xs, tone.palette(t).1, status))
                            .child(element)
                    }),
            )
    }
}

#[derive(PartialEq)]
struct Sample(String);
impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut result = use_state(|| None::<Decision>);
        match self.0.as_str(){
            "terminal-card"=>TerminalCard{lines:vec![
                TerminalLine::Command("npm run check".into()),TerminalLine::Output("Checking components…".into()),
                TerminalLine::Result("✓ Ready".into())],caption:Some("컴포넌트 검사".into())}.into_element(),
            "install-snippet"=>InstallSnippet("npm install --save-dev typescript".into()).into_element(),
            "code-viewer"=>CodeViewer{filename:Some("summary.sql".into()),highlight:std::iter::once(2..=2).collect(),..CodeViewer::new(Language::Sql,
                "SELECT category, count(*) AS total\nFROM documents\nWHERE archived = false\nGROUP BY category;")}.into_element(),
            "chat-message"=>{
                let question=ChatMessage{speaker:"나".into(),sender:Sender::User,body:"최근 문서를 찾아 주세요.".into(),..Default::default()};
                let tool=ChatToolCall{request_id:"recent".into(),name:"find_documents".into(),state:ToolState::Approval,
                    args:Some("{ \"limit\": 10 }".into()),output:None,on_approve_always:None,
                    on_decision:Some(EventHandler::from(move |d:Decision|result.set(Some(d))))};
                let answer=ChatMessage{speaker:"도우미".into(),body:"문서 목록을 읽어도 될까요?".into(),..Default::default()}
                    .child(tool).maybe_child(result().map(|v|words(t,Step::Sm,t.color.charcoal,
                        if v==Decision::Deny{"요청을 취소했습니다."}else{"목록 읽기를 허용했습니다."})));
                ChatMessageList{label:"대화".into(),messages:vec![("question".into(),question.into_element()),("answer".into(),answer.into_element())]}.into_element()
            }
            _=>unreachable!()
        }
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    matches!(
        item,
        "terminal-card" | "install-snippet" | "code-viewer" | "chat-message"
    )
    .then(|| Sample(item.into()).into_element())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn copy_uses_the_original_code_and_is_omitted_for_empty_or_error_states() {
        for code in ["", "  \t\n"] {
            assert!(
                CodeViewer::new(Language::Sql, code)
                    .copy_button("SQL")
                    .is_none()
            );
        }
        let mut view = CodeViewer::new(Language::Sql, "  SELECT 1;\n");
        let copy = view.copy_button("summary.sql").unwrap();
        assert_eq!(copy.label, "summary.sql 복사");
        assert_eq!(copy.value, view.code);
        view.error = Some("읽기 실패".into());
        assert!(view.copy_button("summary.sql").is_none());
    }
    #[test]
    fn syntax_preserves_whitespace_unicode_and_unterminated_strings() {
        for line in [
            "  SELECT\t* FROM 문서 -- 문서",
            "😀 './path",
            "x = \"#\"; # 주석",
            "",
        ] {
            for language in [Language::Sql, Language::Python, Language::Text] {
                assert_eq!(
                    tokens(line, language)
                        .into_iter()
                        .map(|(_, s)| s)
                        .collect::<String>(),
                    line
                );
            }
        }
    }
    #[test]
    fn comments_do_not_start_inside_sql_strings() {
        let result = tokens("SELECT '--' -- hello", Language::Sql);
        assert_eq!(result[0].0, Kind::Keyword);
        assert_eq!(result[2], (Kind::String, "'--'"));
        assert_eq!(result.last(), Some(&(Kind::Comment, "-- hello")));
    }
}
