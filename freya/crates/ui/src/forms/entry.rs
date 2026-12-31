//! 일반 글 입력, 안내, 오류, 숨은 제출 값과 본문 편집.
use super::*;
use crate::markdown::MarkdownBody;

#[derive(Clone, PartialEq, Eq)]
pub struct HiddenField {
    pub name: String,
    pub value: String,
}
impl HiddenField {
    pub fn append_to(&self, submission: &mut Vec<(String, String)>) {
        submission.push((self.name.clone(), self.value.clone()));
    }
}
impl Component for HiddenField {
    fn render(&self) -> impl IntoElement {
        slot(rect(), "hidden-field")
            .position(Position::new_absolute())
            .interactive(false)
            .a11y_builder(|n| n.set_hidden())
    }
}

pub fn field_label(
    t: &'static Theme,
    label: impl Into<String>,
    control_id: Option<AccessibilityId>,
) -> Rect {
    slot(rect(), "field-label")
        .child(title(t, label))
        .map(control_id, |r, id| {
            r.on_pointer_press(move |_: Event<PointerEventData>| id.request_focus())
        })
}
pub fn field_description(t: &'static Theme, label: impl Into<String>) -> Label {
    slot(hint(t, label), "field-description")
}
pub fn field_error(t: &'static Theme, error: impl Into<String>) -> Label {
    slot(
        text(
            t,
            Step::Sm,
            Weight::Normal,
            t.color.destructive,
            error.into(),
        ),
        "field-error",
    )
    .a11y_role(Role::Alert)
}
pub fn field_group() -> Rect {
    slot(stack(), "field-group").spacing(space(5.))
}
pub fn field_content() -> Rect {
    slot(stack(), "field-content").spacing(space(1.5))
}
pub fn field_title(t: &'static Theme, label: impl Into<String>) -> Label {
    slot(title(t, label), "field-title")
}
pub fn field_separator(t: &'static Theme) -> Rect {
    slot(rect(), "field-separator")
        .width(Size::fill())
        .height(Size::px(line::HAIRLINE))
        .background(t.color.border)
        .a11y_role(Role::Splitter)
}
pub fn field_legend(t: &'static Theme, legend: impl Into<String>) -> Label {
    slot(
        text(
            t,
            Step::Base,
            Weight::Medium,
            t.color.foreground,
            legend.into(),
        ),
        "field-legend",
    )
}
pub fn field_set(t: &'static Theme, legend: impl Into<String>) -> Rect {
    let name = legend.into();
    slot(stack(), "field-set")
        .spacing(space(4.))
        .a11y_role(Role::Group)
        .a11y_alt(name.clone())
        .child(field_legend(t, name))
}

#[derive(Clone, PartialEq)]
pub struct FormField {
    pub label: String,
    pub control: Element,
    pub id: Option<AccessibilityId>,
    pub error: Option<String>,
    pub hint: Option<String>,
    pub required: bool,
    pub disabled_reason: Option<String>,
    pub horizontal: bool,
}
impl FormField {
    pub fn new(label: impl Into<String>, control: impl IntoElement) -> Self {
        Self {
            label: label.into(),
            control: control.into_element(),
            id: None,
            error: None,
            hint: None,
            required: false,
            disabled_reason: None,
            horizontal: false,
        }
    }
}
impl Component for FormField {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let name = if self.required {
            format!("{} *", self.label)
        } else {
            self.label.clone()
        };
        let messages = self
            .error
            .iter()
            .chain(self.hint.iter())
            .chain(self.disabled_reason.iter())
            .cloned()
            .collect::<Vec<_>>()
            .join(" ");
        let content = field_content()
            .maybe(self.horizontal, |r| r.width(Size::flex(1.)))
            .child(self.control.clone())
            .maybe_child(self.error.clone().map(|s| field_error(t, s)))
            .maybe_child(self.hint.clone().map(|s| field_description(t, s)))
            .maybe_child(
                self.disabled_reason
                    .clone()
                    .map(|s| field_description(t, s)),
            );
        slot(stack(), "field")
            .maybe(self.horizontal, |r| {
                r.horizontal().content(Content::Flex).spacing(space(4.))
            })
            .a11y_role(Role::Group)
            .a11y_alt(name.clone())
            .a11y_builder(move |n| {
                if !messages.is_empty() {
                    n.set_description(messages.clone());
                }
            })
            .child(field_label(t, name, self.id))
            .child(content)
    }
}
pub fn input_addon(child: impl IntoElement) -> Rect {
    slot(row(), "input-group-addon").child(child)
}
pub fn input_text(t: &'static Theme, s: impl Into<String>) -> Label {
    slot(hint(t, s), "input-group-text")
}
pub fn input_button(label: impl Into<String>, action: impl Into<EventHandler<()>>) -> Button {
    small(label)
        .slot("input-group-button")
        .variant(ButtonVariant::Ghost)
        .size(ButtonSize::Xs)
        .on_press(action)
}

/// 단일 입력과 여러 줄 편집기는 같은 조합 입력기와 포커스 처리를 쓴다.
#[derive(Clone, PartialEq)]
pub struct InputGroup {
    pub value: State<String>,
    pub label: String,
    pub placeholder: String,
    pub enabled: bool,
    pub invalid: bool,
    pub id: Option<AccessibilityId>,
    pub search: bool,
    pub compact: bool,
    pub before: Option<Element>,
    pub after: Option<Element>,
    pub rows: Option<usize>,
    pub max_rows: Option<usize>,
    pub on_key: Option<Callback<KeyInput, KeyPass>>,
    pub on_selection: Option<EventHandler<std::ops::Range<usize>>>,
}
impl InputGroup {
    pub fn new(value: State<String>, label: impl Into<String>) -> Self {
        Self {
            value,
            label: label.into(),
            placeholder: String::new(),
            enabled: true,
            invalid: false,
            id: None,
            search: false,
            compact: false,
            before: None,
            after: None,
            rows: None,
            max_rows: None,
            on_key: None,
            on_selection: None,
        }
    }
    pub fn textarea(mut self, rows: usize, max_rows: usize) -> Self {
        self.rows = Some(rows.max(1));
        self.max_rows = Some(max_rows.max(rows).max(1));
        self
    }
    pub fn search(mut self) -> Self {
        self.search = true;
        self
    }
    pub fn before(mut self, slot: impl IntoElement) -> Self {
        self.before = Some(slot.into_element());
        self
    }
    pub fn after(mut self, slot: impl IntoElement) -> Self {
        self.after = Some(slot.into_element());
        self
    }
    pub fn on_key(mut self, callback: impl Into<Callback<KeyInput, KeyPass>>) -> Self {
        self.on_key = Some(callback.into());
        self
    }
}
pub(super) fn search_mark(t: &'static Theme) -> Rect {
    let c = &t.color;
    slot(rect(), "search-mark")
        .center()
        .width(Size::px(t.control.icon))
        .height(Size::px(t.control.icon))
        .a11y_builder(|n| n.set_hidden())
        .child(
            rect()
                .width(Size::px(t.control.icon_sm))
                .height(Size::px(t.control.icon_sm))
                .corner_radius(t.radius.full)
                .border(Border::new().fill(c.charcoal).width(line::QUOTE)),
        )
        .child(
            rect()
                .position(Position::new_absolute().right(0.).bottom(0.))
                .width(Size::px(space(1.5)))
                .height(Size::px(line::QUOTE))
                .background(c.charcoal)
                .rotate(45.),
        )
}
impl Component for InputGroup {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let own = use_a11y();
        let id = self.id.unwrap_or(own);
        let focus = use_focus(id);
        let focused = focus().is_focused();
        let c = &t.color;
        let multi = self.rows.is_some();
        let step = if self.search || self.compact {
            Step::Sm
        } else {
            Step::Base
        };
        let height = if self.compact {
            t.control.md
        } else {
            t.control.default
        };
        let inset = if multi {
            space(2.)
        } else {
            ((height - f32::from(t.text.get(step).line)) / 2. - line::HAIRLINE).max(0.)
        };
        let row_height =
            |count: usize| f32::from(t.text.get(step).line) * count as f32 + inset + inset;
        let mut editor = TextArea::new(self.value)
            .a11y_id(id)
            .step(step)
            .label(self.label.clone())
            .placeholder(self.placeholder.clone())
            .multiline(multi)
            .enabled(self.enabled)
            .invalid(self.invalid)
            .truncate_placeholder(!multi)
            .width(Size::flex(1.))
            .padding(Gaps::new_symmetric(inset, 0.))
            .slot(if multi {
                "input-group-textarea"
            } else {
                "input-group-control"
            });
        if let Some(rows) = self.rows {
            editor = editor.min_height(row_height(rows));
        }
        if let Some(max) = self.max_rows {
            editor = editor.max_height(row_height(max));
        }
        if let Some(cb) = self.on_key.clone() {
            editor = editor.on_key(cb);
        }
        if let Some(cb) = self.on_selection.clone() {
            editor = editor.on_selection(cb);
        }
        let fill = if !self.enabled || (self.search && !focused) {
            c.muted
        } else if t.is_dark() && !self.search {
            t.pick(tokens::fade(c.input, 30.), c.muted)
        } else {
            c.background
        };
        let radius = if self.search {
            t.radius.search
        } else {
            t.radius.control
        };
        let edge = if self.invalid {
            c.destructive
        } else if self.search {
            Color::TRANSPARENT
        } else {
            c.input_strong
        };
        let body = slot(row(), "input-group")
            .width(Size::fill())
            .background(fill)
            .corner_radius(radius)
            .border(hairline(edge))
            .padding(Gaps::new_symmetric(
                line::HAIRLINE,
                t.pick(space(4.), space(3.)),
            ))
            .maybe(!multi, |r| r.height(Size::px(height)))
            .maybe(self.search, |r| r.child(search_mark(t)))
            .maybe_child(self.before.clone().map(input_addon))
            .child(editor)
            .maybe_child(self.after.clone().map(input_addon));
        focus_ring(shows_ring(focus(), true), radius, body).width(Size::fill())
    }
}

#[derive(Clone, PartialEq)]
pub struct SearchInput {
    pub field: InputGroup,
    pub hide_label: bool,
}
impl Component for SearchInput {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let id = use_a11y();
        let mut field = self.field.clone().search();
        field.id = Some(field.id.unwrap_or(id));
        slot(stack(), "search-input")
            .spacing(space(1.))
            .maybe(!self.hide_label, |r| {
                r.child(field_label(theme, field.label.clone(), field.id))
            })
            .child(field)
    }
}

/// 편집기 본체는 호스트가 제공할 수도 있다.
pub fn markdown_editor_surface(t: &'static Theme, editor: impl IntoElement) -> Rect {
    slot(stack(), "markdown-editor")
        .background(if t.is_dark() {
            t.pick(tokens::fade(t.color.input, 30.), t.color.muted)
        } else {
            t.color.background
        })
        .border(hairline(t.color.input_strong))
        .corner_radius(t.radius.control)
        .padding(Gaps::new_symmetric(space(2.), t.pick(space(4.), space(3.))))
        .child(editor)
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Format {
    Bold,
    Italic,
    Heading,
    Bullets,
    Numbers,
    Quote,
}
impl Format {
    pub fn apply(self, s: &str) -> String {
        match self {
            Self::Bold => format!("**{s}**"),
            Self::Italic => format!("*{s}*"),
            _ => s
                .lines()
                .enumerate()
                .map(|(i, line)| match self {
                    Self::Heading => format!("### {line}"),
                    Self::Bullets => format!("- {line}"),
                    Self::Numbers => format!("{}. {line}", i + 1),
                    Self::Quote => format!("> {line}"),
                    _ => unreachable!(),
                })
                .collect::<Vec<_>>()
                .join("\n"),
        }
    }
}

fn apply_format(format: Format, s: &mut String, selection: Option<std::ops::Range<usize>>) {
    let mut range = selection.unwrap_or(s.len()..s.len());
    if s.get(range.clone()).is_none() {
        return;
    }
    if range.is_empty() || !matches!(format, Format::Bold | Format::Italic) {
        range.start = s[..range.start].rfind('\n').map_or(0, |i| i + 1);
        if range.end > range.start && s[..range.end].ends_with('\n') {
            range.end -= 1;
        } else {
            range.end = s[range.end..].find('\n').map_or(s.len(), |i| range.end + i);
        }
    }
    let out = format.apply(&s[range.clone()]);
    s.replace_range(range, &out);
}

/// 여섯 서식을 Markdown으로 보관한다. 외부 입력 범위, 편집기 선택, 커서가 있는 줄 순으로 적용한다.
#[derive(Clone, PartialEq)]
pub struct RichTextEditor {
    pub label: String,
    pub value: State<String>,
    /// 호출자가 고정한 UTF-8 바이트 범위. None이면 사용자 선택을 따른다.
    pub selection: Option<std::ops::Range<usize>>,
    pub enabled: bool,
}
impl Component for RichTextEditor {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut value = self.value;
        let id = use_a11y();
        let mut selected = use_state(|| None::<std::ops::Range<usize>>);
        let supplied = self.selection.clone();
        let format_text = move |format| {
            let mut s = value.peek().clone();
            apply_format(
                format,
                &mut s,
                supplied.clone().or_else(|| selected.peek().clone()),
            );
            value.set_if_modified(s);
            id.request_focus();
        };
        let items = [
            ("굵게", Format::Bold),
            ("기울임", Format::Italic),
            ("소제목", Format::Heading),
            ("글머리", Format::Bullets),
            ("번호", Format::Numbers),
            ("인용", Format::Quote),
        ]
        .into_iter()
        .map(|(label, format)| {
            let mut apply = format_text.clone();
            GroupPart::Action {
                label: label.into(),
                enabled: self.enabled,
                on_press: EventHandler::new(move |_| apply(format)),
            }
        })
        .collect();
        let mut apply = format_text;
        let mut area = InputGroup::new(value, self.label.clone())
            .textarea(5, 9)
            .on_key(move |event: KeyInput| {
                if event.composing || !event.modifiers.contains(Modifiers::ctrl_or_meta()) {
                    return KeyPass::Pass;
                }
                match &event.key {
                    Key::Character(key) if key.eq_ignore_ascii_case("b") => apply(Format::Bold),
                    Key::Character(key) if key.eq_ignore_ascii_case("i") => apply(Format::Italic),
                    _ => return KeyPass::Pass,
                }
                KeyPass::Stop
            });
        area.id = Some(id);
        area.enabled = self.enabled;
        area.on_selection = Some(EventHandler::new(move |range| {
            selected.set_if_modified(Some(range))
        }));
        let toolbar = ButtonGroup {
            label: "문서 서식".into(),
            vertical: false,
            toolbar: true,
            items,
        };
        slot(stack(), "rich-text-editor")
            .child(toolbar)
            .child(area)
            .child(hint(t, "미리보기"))
            .child(MarkdownBody::new(value.read().clone()))
    }
}

#[derive(PartialEq)]
struct EntrySample(&'static str);
impl Component for EntrySample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let kind = self.0;
        let value = use_state(move || {
            match kind {
                "markdown-editor" => "### 이번 주 계획\n\n- 시안 검토\n- 일정 공유",
                "rich-text-editor" => "### MS-02 리뷰 노트\n1. 이 작업은 무엇으로 시작합니까?\n2. 끝났다는 것은 무엇으로 압니까?",
                _ => "",
            }
            .to_string()
        });
        let mut result = use_state(String::new);
        let mut token = use_state(|| 0usize);
        let id = use_a11y();
        let mut field = InputGroup::new(value, "이름");
        field.id = Some(id);
        field.placeholder = "이름을 입력하세요".into();
        match self.0 {
            "textarea" => {
                field.label = "메모".into();
                field.placeholder = "메모를 적습니다…".into();
                field.textarea(3, 6).into_element()
            }
            "text-input" | "field" => {
                field.label = "프로젝트 이름".into();
                field.placeholder = "예: 웹 대시보드 개편…".into();
                let mut item = FormField::new("프로젝트 이름", field);
                item.id = Some(id);
                item.hint = Some("동사-명사로 짧게 적습니다.".into());
                item.into_element()
            }
            "search-input" => {
                field.label = "설정 검색".into();
                field.placeholder = "설정 검색…".into();
                field.compact = true;
                stack()
                    .max_width(Size::px(space(64.)))
                    .child(SearchInput {
                        field,
                        hide_label: true,
                    })
                    .into_element()
            }
            "input-group" => {
                field.label = "검색".into();
                field.placeholder = "Search models".into();
                field
                    .before(search_mark(t))
                    .after(input_text(t, "⌘K"))
                    .into_element()
            }
            "label" => {
                field.label = "이메일".into();
                field.placeholder = "user@example.com".into();
                stack()
                    .child(field_label(t, "이메일", Some(id)))
                    .child(field)
                    .into_element()
            }
            "form-field" => {
                field.label = "완료 기준".into();
                field.placeholder = String::new();
                field.invalid = value.read().trim().is_empty();
                let invalid = field.invalid;
                let mut item = FormField::new("완료 기준", field);
                item.id = Some(id);
                item.required = true;
                item.error = invalid.then(|| "입력되지 않았습니다. 확인 필요로 남깁니다.".into());
                item.into_element()
            }
            "hidden-field" => {
                let data = HiddenField {
                    name: "design-kind".into(),
                    value: "project".into(),
                };
                let record = data.clone();
                stack()
                    .child(data)
                    .child(small("숨은 값 제출").on_press(move |_| {
                        let mut entries = vec![];
                        record.append_to(&mut entries);
                        result.set(format!("{} = {}", entries[0].0, entries[0].1));
                    }))
                    .child(hint(t, result.read().clone()))
                    .into_element()
            }
            "focus-restorer" => stack()
                .child(field)
                .child(small("검색").on_press(move |_| {
                    token.set(token() + 1);
                    result.set(value.read().clone());
                }))
                .child(FocusRestorer {
                    target: (token() > 0).then_some(id),
                    token: token().to_string(),
                })
                .child(hint(t, result.read().clone()))
                .into_element(),
            "markdown-editor" => markdown_editor_surface(
                t,
                TextArea::new(value)
                    .multiline(true)
                    .label("마크다운 편집")
                    .step(Step::Sm)
                    .min_height(space(44.))
                    .max_height(space(70.)),
            )
            .into_element(),
            "rich-text-editor" => RichTextEditor {
                label: "리뷰 노트 본문".into(),
                value,
                selection: None,
                enabled: true,
            }
            .into_element(),
            _ => unreachable!(),
        }
    }
}

pub(super) fn demo(item: &str) -> Option<Element> {
    const NAMES: &[&str] = &[
        "textarea",
        "text-input",
        "search-input",
        "input-group",
        "label",
        "field",
        "form-field",
        "hidden-field",
        "focus-restorer",
        "markdown-editor",
        "rich-text-editor",
    ];
    NAMES
        .iter()
        .find(|&&s| s == item)
        .map(|&s| EntrySample(s).into_element())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn structural_formatting_preserves_korean_and_order() {
        assert_eq!(Format::Numbers.apply("첫째\n둘째"), "1. 첫째\n2. 둘째");
        assert_eq!(Format::Bold.apply("가나다"), "**가나다**");
        let mut s = "제목\n하나 둘 셋".to_owned();
        let at = s.find("둘").unwrap();
        apply_format(Format::Bold, &mut s, Some(at..(at + "둘".len())));
        assert_eq!(s, "제목\n하나 **둘** 셋");
        apply_format(Format::Quote, &mut s, Some(at..at));
        assert_eq!(s, "제목\n> 하나 **둘** 셋");
        apply_format(Format::Quote, &mut s, Some(1..2));
        assert_eq!(s, "제목\n> 하나 **둘** 셋");
    }
}
