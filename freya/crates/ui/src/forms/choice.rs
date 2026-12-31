//! 선택 상태를 변경할 때도 표시 크기와 포커스 자리를 유지한다.
use super::*;
use crate::accesskit::AriaCurrent;

fn toggled(on: bool) -> Toggled {
    if on { Toggled::True } else { Toggled::False }
}

fn checkbox_box(t: &'static Theme, on: bool, mixed: bool, enabled: bool, invalid: bool) -> Rect {
    let c = &t.color;
    let active = on || mixed;
    let size = t.control.icon;
    let edge = if invalid {
        c.destructive
    } else if active {
        c.primary
    } else {
        c.input_strong
    };
    let ink = if enabled {
        c.primary_foreground
    } else {
        c.mute
    };
    slot(rect(), "checkbox-box")
        .center()
        .width(Size::px(size))
        .height(Size::px(size))
        .corner_radius(t.radius.inner)
        .border(hairline(edge))
        .background(if !enabled {
            c.muted
        } else if active {
            c.primary
        } else {
            Color::TRANSPARENT
        })
        .maybe(mixed, |r| {
            r.child(
                slot(rect(), "checkbox-mixed")
                    .width(Size::px(space(2.)))
                    .height(Size::px(line::QUOTE))
                    .background(ink),
            )
        })
        .maybe(on && !mixed, |r| {
            r.child(slot(
                icon(Icon::Check, t.control.icon_sm, ink),
                "checkbox-check",
            ))
        })
}

/// checked가 있으면 바깥이 값을 결정한다. 부분 선택은 실제 제출 값에 간섭하지 않는다.
#[derive(Clone, PartialEq)]
pub struct Checkbox {
    checked: Option<bool>,
    default_checked: bool,
    label: String,
    enabled: bool,
    read_only: bool,
    indeterminate: bool,
    invalid: bool,
    id: Option<AccessibilityId>,
    on_change: Option<EventHandler<bool>>,
}
impl Default for Checkbox {
    fn default() -> Self {
        Self {
            checked: None,
            default_checked: false,
            label: String::new(),
            enabled: true,
            read_only: false,
            indeterminate: false,
            invalid: false,
            id: None,
            on_change: None,
        }
    }
}
impl Checkbox {
    pub fn new(checked: bool) -> Self {
        Self {
            checked: Some(checked),
            ..Self::default()
        }
    }
    pub fn default_checked(mut self, on: bool) -> Self {
        self.default_checked = on;
        self
    }
    pub fn indeterminate(mut self, mixed: bool) -> Self {
        self.indeterminate = mixed;
        self
    }
    pub fn read_only(mut self, locked: bool) -> Self {
        self.read_only = locked;
        self
    }
    pub fn invalid(mut self, invalid: bool) -> Self {
        self.invalid = invalid;
        self
    }
    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }
    pub fn label(mut self, label: impl Into<String>) -> Self {
        self.label = label.into();
        self
    }
    pub fn a11y_id(mut self, id: AccessibilityId) -> Self {
        self.id = Some(id);
        self
    }
    pub fn on_change(mut self, cb: impl Into<EventHandler<bool>>) -> Self {
        self.on_change = Some(cb.into());
        self
    }
}
impl Component for Checkbox {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let own = use_a11y();
        let initial = self.default_checked;
        let local = use_state(move || initial);
        let checked = self.checked;
        let on = checked.unwrap_or_else(|| *local.read());
        let mixed = self.indeterminate;
        let invalid = self.invalid;
        let mut press = Press::new(
            self.id.unwrap_or(own),
            Role::CheckBox,
            self.label.clone(),
            t.radius.inner,
        );
        press.enabled = self.enabled;
        press.read_only = self.read_only;
        let view = slot(rect(), "checkbox")
            .width(Size::px(t.control.xs))
            .height(Size::px(t.control.xs))
            .center()
            .a11y_builder(move |node| {
                node.set_toggled(if mixed { Toggled::Mixed } else { toggled(on) });
                if invalid {
                    node.set_invalid(Invalid::True);
                }
            })
            .child(checkbox_box(t, on, mixed, self.enabled, invalid));
        let change = self.on_change.clone();
        press
            .use_control(view, move || {
                let next = !checked.unwrap_or_else(|| *local.peek());
                if checked.is_none() {
                    let mut state = local;
                    state.set(next);
                }
                if let Some(cb) = &change {
                    cb.call(next);
                }
            })
            .snapped()
    }
}

#[derive(Clone, PartialEq, Debug)]
pub struct Choice {
    pub value: String,
    pub title: String,
    pub description: String,
    pub meta: Option<String>,
    pub enabled: bool,
}
impl Choice {
    pub fn new(value: impl Into<String>, title: impl Into<String>) -> Self {
        Self {
            value: value.into(),
            title: title.into(),
            description: String::new(),
            meta: None,
            enabled: true,
        }
    }
    pub fn meta(mut self, value: impl Into<String>) -> Self {
        self.meta = Some(value.into());
        self
    }
    pub fn description(mut self, value: impl Into<String>) -> Self {
        self.description = value.into();
        self
    }
    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }
}

/// 선택 옵션의 시각. URL을 앱 소유로 두고 link를 활성화하면 on_change로 이동을 요청한다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChoiceKind {
    Check,
    Radio,
    RadioList,
    Card,
    RadioCard,
    CardLink,
    Toggle,
    Chip,
    ChipLink,
    Compact,
    CompactLink,
}
impl ChoiceKind {
    fn card(self) -> bool {
        matches!(self, Self::Card | Self::RadioCard | Self::CardLink)
    }
    fn role(self) -> Role {
        match self {
            Self::Radio | Self::RadioCard | Self::RadioList => Role::RadioButton,
            Self::Check => Role::CheckBox,
            Self::CardLink | Self::ChipLink | Self::CompactLink => Role::Link,
            _ => Role::Button,
        }
    }
}

fn choice_card_body(t: &'static Theme, option: &Choice, on: bool, media: Option<Element>) -> Rect {
    let mut copy = rect().width(Size::flex(1.)).spacing(space(1.)).child(text(
        t,
        Step::Base,
        Weight::Semibold,
        t.color.foreground,
        option.title.clone(),
    ));
    if !option.description.is_empty() {
        copy = copy.child(text(
            t,
            Step::Xs,
            Weight::Normal,
            t.color.charcoal,
            option.description.clone(),
        ));
    }
    let ring = rect()
        .center()
        .width(Size::px(space(5.)))
        .height(Size::px(space(5.)))
        .corner_radius(t.radius.full)
        .border(hairline(if on { t.color.primary } else { t.color.border }))
        .maybe(on, |r| {
            r.child(icon(Icon::Check, t.control.icon_sm, t.color.primary))
        });
    row()
        .width(Size::fill())
        .spacing(space(3.))
        // ChoiceCard는 Item의 앱 톤 기본 안쪽 여백을 유지한다.
        .padding(Gaps::new_symmetric(
            t.pick(space(3.), space(2.25)) + line::QUOTE,
            t.pick(space(3.), space(3.75)) + line::QUOTE,
        ))
        .maybe_child(media)
        .child(copy)
        .child(ring)
}

fn radio_mark(t: &'static Theme, on: bool, enabled: bool) -> Rect {
    let ink = if enabled {
        t.color.primary
    } else {
        t.color.mute
    };
    let circle = rect()
        .center()
        .width(Size::px(t.control.icon))
        .height(Size::px(t.control.icon))
        .border(hairline(if on { ink } else { t.color.input_strong }))
        .maybe(on && enabled, |r| r.background(ink))
        .corner_radius(t.radius.full)
        .maybe(on, |r| {
            r.child(
                rect()
                    .background(if enabled {
                        t.color.primary_foreground
                    } else {
                        ink
                    })
                    .corner_radius(t.radius.full)
                    .width(Size::px(space(2.)))
                    .height(Size::px(space(2.))),
            )
        });
    rect()
        .center()
        .width(Size::px(t.control.xs))
        .height(Size::px(t.control.xs))
        .child(circle)
}

#[derive(Clone, PartialEq)]
pub struct ChoiceControl {
    pub kind: ChoiceKind,
    pub option: Choice,
    pub selected: bool,
    pub read_only: bool,
    pub tab_stop: bool,
    pub count: Option<usize>,
    pub media: Option<Element>,
    pub outline: bool,
    pub id: Option<AccessibilityId>,
    pub on_change: Option<EventHandler<bool>>,
    pub on_key: Option<Callback<KeyInput, KeyPass>>,
}
impl ChoiceControl {
    pub fn new(kind: ChoiceKind, option: Choice, selected: bool) -> Self {
        Self {
            kind,
            option,
            selected,
            read_only: false,
            tab_stop: true,
            count: None,
            media: None,
            outline: false,
            id: None,
            on_change: None,
            on_key: None,
        }
    }
    pub fn on_change(mut self, change: impl Into<EventHandler<bool>>) -> Self {
        self.on_change = Some(change.into());
        self
    }
    pub fn count(mut self, count: usize) -> Self {
        self.count = Some(count);
        self
    }
    pub fn media(mut self, element: impl IntoElement) -> Self {
        self.media = Some(element.into_element());
        self
    }
}

impl Component for ChoiceControl {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let mut hovered = use_state(|| false);
        let own = use_a11y();
        let id = self.id.unwrap_or(own);
        let kind = self.kind;
        let on = self.selected;
        let option = &self.option;
        let enabled = option.enabled;
        let ink = if enabled { c.foreground } else { c.mute };
        let role = kind.role();
        let line_color = if on && enabled { c.primary } else { c.border };
        let panel_fill = if !enabled {
            c.muted
        } else if on {
            c.selected
        } else if hovered() {
            c.accent
        } else {
            c.background
        };
        let radius = if kind.card() {
            t.radius.lg
        } else if kind == ChoiceKind::RadioList {
            0.
        } else if kind == ChoiceKind::Radio {
            t.radius.inner
        } else {
            t.radius.full
        };
        let title = option.title.clone();
        let (name, r) = match kind {
            ChoiceKind::Check | ChoiceKind::Radio | ChoiceKind::RadioList => {
                let mark = if kind != ChoiceKind::Check {
                    radio_mark(t, on, enabled)
                } else {
                    checkbox_box(t, on, false, enabled, false)
                };
                let caption = match kind {
                    ChoiceKind::Radio => {
                        crate::text::tight_label(t, Weight::Medium, c.foreground, title.clone())
                    }
                    ChoiceKind::RadioList => text(
                        t,
                        Step::Base,
                        t.pick(Weight::Semibold, Weight::Medium),
                        if enabled {
                            t.pick(c.foreground, c.charcoal)
                        } else {
                            ink
                        },
                        title.clone(),
                    ),
                    _ => text(t, Step::Base, Weight::Normal, ink, title.clone()),
                };
                let mut words = rect().width(Size::flex(1.)).child(caption);
                if !option.description.is_empty() {
                    words = words.child(if kind == ChoiceKind::RadioList {
                        text(
                            t,
                            Step::Xs,
                            t.pick(Weight::Normal, Weight::Medium),
                            if enabled {
                                t.pick(c.charcoal, c.muted_foreground)
                            } else {
                                c.charcoal
                            },
                            option.description.clone(),
                        )
                    } else {
                        hint(t, option.description.clone())
                    });
                }
                let face = row().width(Size::fill());
                match kind {
                    ChoiceKind::Check => (
                        "checkbox-list-item",
                        face.padding(Gaps::new_symmetric(space(1.5), space(2.)))
                            .background(if !on && !hovered() {
                                c.muted
                            } else {
                                panel_fill
                            })
                            .child(mark)
                            .child(words)
                            .maybe_child(
                                option
                                    .meta
                                    .clone()
                                    .map(|m| text(t, Step::Xs, Weight::Normal, c.charcoal, m)),
                            ),
                    ),
                    ChoiceKind::RadioList => (
                        "radio-list-row",
                        face.padding(Gaps::new_symmetric(t.pick(space(3.), space(2.)), space(3.)))
                            .cross_align(t.pick(Alignment::Start, Alignment::Center))
                            .spacing(space(3.))
                            .background(t.pick(
                                panel_fill,
                                if hovered() && enabled {
                                    c.accent
                                } else {
                                    c.card
                                },
                            ))
                            .maybe_child(self.media.clone())
                            .child(words)
                            .child(mark),
                    ),
                    _ => (
                        "radio-group-item",
                        face.padding(space(1.)).child(mark).child(words),
                    ),
                }
            }
            ChoiceKind::Card | ChoiceKind::RadioCard | ChoiceKind::CardLink => (
                "choice-card",
                choice_card_body(t, option, on, self.media.clone())
                    .background(panel_fill)
                    .border(Border::new().width(line::QUOTE).fill(line_color)),
            ),
            ChoiceKind::Toggle => (
                "toggle",
                row()
                    .height(Size::px(t.control.sm))
                    .padding(Gaps::new_symmetric(0., space(2.5)))
                    .background(if on || hovered() {
                        c.muted
                    } else {
                        Color::TRANSPARENT
                    })
                    .maybe(self.outline, |r| r.border(hairline(c.input)))
                    .maybe_child(self.media.clone())
                    .child(text(t, Step::Sm, Weight::Medium, ink, title.clone())),
            ),
            _ => {
                let compact = matches!(kind, ChoiceKind::Compact | ChoiceKind::CompactLink);
                let h = if compact { space(8.) } else { space(12.) };
                let side = if compact { space(3.) } else { space(4.) };
                (
                    "option-chip",
                    row()
                        .height(Size::px(h))
                        .padding(Gaps::new_symmetric(0., side))
                        .background(panel_fill)
                        .border(Border::new().fill(line_color).width(line::QUOTE))
                        .maybe_child(self.media.clone())
                        .child(text(
                            t,
                            if compact { Step::Sm } else { Step::Base },
                            if on || compact {
                                Weight::Medium
                            } else {
                                Weight::Normal
                            },
                            ink,
                            title.clone(),
                        ))
                        .maybe_child(self.count.map(|n| hint(t, n.to_string()))),
                )
            }
        };
        let full = kind.card()
            || matches!(
                kind,
                ChoiceKind::Radio | ChoiceKind::RadioList | ChoiceKind::Check
            );
        let r = slot(r, name)
            .corner_radius(radius)
            .on_pointer_enter(move |_| hovered.set_if_modified(true))
            .on_pointer_leave(move |_| hovered.set_if_modified(false))
            .a11y_builder(move |node| {
                if role != Role::Link {
                    node.set_toggled(toggled(on));
                } else if on {
                    node.set_aria_current(AriaCurrent::Page);
                }
            });
        let label = format!(
            "{title} {} {}",
            option.description,
            option.meta.as_deref().unwrap_or("")
        )
        .trim()
        .to_owned();
        let mut press = Press::new(id, role, label, radius);
        press.enabled = enabled;
        press.read_only = self.read_only;
        press.tab_stop = self.tab_stop;
        press.on_key = self.on_key.clone();
        let change = self.on_change.clone();
        let control = press.use_control(r, move || {
            if let Some(cb) = &change {
                cb.call(matches!(role, Role::RadioButton | Role::Link) || !on);
            }
        });
        if full {
            control.width(Size::fill())
        } else {
            control
        }
    }
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.option.value)
    }
}

/// 선택 수가 1인 목록과 여러 개 고를 수 있는 목록은 한 경로에서 처리한다.
#[derive(Clone, PartialEq)]
pub struct ChoiceList {
    pub label: String,
    pub options: Vec<Choice>,
    pub selected: State<Vec<String>>,
    pub kind: ChoiceKind,
    pub multiple: bool,
    pub direction: Orientation,
    pub wrap: bool,
    pub read_only: bool,
    pub enabled: bool,
    pub on_change: Option<EventHandler<Vec<String>>>,
}
impl ChoiceList {
    pub fn new(
        kind: ChoiceKind,
        label: impl Into<String>,
        options: Vec<Choice>,
        selected: State<Vec<String>>,
    ) -> Self {
        Self {
            kind,
            label: label.into(),
            options,
            selected,
            multiple: kind == ChoiceKind::Check,
            direction: if kind == ChoiceKind::Toggle {
                Orientation::Horizontal
            } else {
                Orientation::Vertical
            },
            wrap: true,
            read_only: false,
            enabled: true,
            on_change: None,
        }
    }
}

fn choose(values: &[String], value: &str, multiple: bool, keep_selected: bool) -> Vec<String> {
    let contains = values.iter().any(|v| v == value);
    if !multiple {
        if contains && !keep_selected {
            return vec![];
        }
        return vec![value.to_owned()];
    }
    let mut out = values.to_vec();
    if contains {
        out.retain(|v| v != value);
    } else {
        out.push(value.to_owned());
    }
    out
}

impl Component for ChoiceList {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let kind = self.kind;
        let radio = kind.role() == Role::RadioButton;
        // 현재 페이지 링크를 다시 눌러도 현재 페이지는 바뀌지 않는다.
        // 방향키로 선택까지 옮기는 것은 라디오에만 해당한다.
        let keep_selected = radio || kind.role() == Role::Link;
        let multiple = self.multiple && !keep_selected;
        let mut selected = self.selected;
        let values = selected.read().clone();
        let lock = self.read_only;
        let on_change = self.on_change.clone();
        let select = move |value: &str| {
            if lock {
                return;
            }
            let next = choose(&selected.peek(), value, multiple, keep_selected);
            if *selected.peek() == next {
                return;
            }
            selected.set(next.clone());
            if let Some(cb) = &on_change {
                cb.call(next);
            }
        };
        let mut roving = RovingFocus::use_items(
            self.direction,
            self.options
                .iter()
                .filter(|o| self.enabled && o.enabled)
                .map(|o| o.value.clone()),
        );
        roving.wrap = self.wrap;
        let preferred = values.iter().find(|key| roving.id(key).is_some());
        let stop = roving.tab_stop(preferred.map(String::as_str));
        let mut group = if self.direction == Orientation::Horizontal {
            row()
        } else {
            stack()
        };
        if kind == ChoiceKind::Check {
            group = group.spacing(space(1.5));
        }
        if kind == ChoiceKind::RadioList {
            group = group
                .spacing(0.)
                .border(hairline(t.color.border))
                .background(t.color.card)
                .corner_radius(t.radius.lg)
                .overflow(Overflow::Clip);
        }
        for (index, choice) in self.options.iter().enumerate() {
            if kind == ChoiceKind::RadioList && index > 0 {
                group = group.child(field_separator(t));
            }
            let mut option = choice.clone();
            option.enabled &= self.enabled;
            let key = option.value.clone();
            let active = values.contains(&key);
            let mut click = select.clone();
            let mut control = ChoiceControl::new(kind, option, active);
            control.id = roving.id(&key);
            control.read_only = lock;
            if kind != ChoiceKind::Check {
                control.tab_stop = control.id == stop;
                let focus = roving.clone();
                let from = key.clone();
                let mut pick = select.clone();
                control.on_key = Some(Callback::new(move |input: KeyInput| {
                    if let Some(next) = focus.navigate(&input.key, &from) {
                        if radio {
                            pick(next);
                        }
                        return KeyPass::Stop;
                    }
                    KeyPass::Pass
                }));
            }
            group = group.child(control.on_change(move |_| click(&key)));
        }
        let name = match kind {
            ChoiceKind::Radio | ChoiceKind::RadioCard => "radio-group",
            ChoiceKind::RadioList => "radio-list",
            ChoiceKind::Check => "checkbox-list",
            ChoiceKind::Toggle => "toggle-group",
            _ => "choice-list",
        };
        let list = matches!(kind, ChoiceKind::Check | ChoiceKind::RadioList);
        slot(stack(), name)
            .maybe(list, |r| r.spacing(space(1.)))
            .a11y_role(if radio { Role::RadioGroup } else { Role::Group })
            .a11y_alt(self.label.clone())
            .maybe(!self.label.is_empty(), |r| {
                r.child(if list {
                    text(
                        t,
                        Step::Xs,
                        Weight::Semibold,
                        t.color.charcoal,
                        self.label.clone(),
                    )
                } else {
                    title(t, self.label.clone())
                })
            })
            .child(group)
    }
}

/// 읽기 전용 보조 칩은 키나 포커스를 받지 않는다.
pub fn chip(t: &'static Theme, label: impl Into<String>, selected: bool) -> Rect {
    slot(row(), "chip")
        .corner_radius(t.radius.full)
        .padding(Gaps::new_symmetric(space(1.), space(2.5)))
        .background(if selected {
            t.color.selected
        } else {
            t.color.secondary
        })
        .child(title(t, label))
}

#[derive(PartialEq)]
struct SelectionSample(&'static str);
impl Component for SelectionSample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut on = use_state(|| true);
        let start = match self.0 {
            "choice-card" => "existing",
            "radio-card" => "undecided",
            "checkbox-list" => "task-1",
            "toggle-group" => "table",
            _ => "local",
        };
        let selected = use_state(move || vec![start.to_owned()]);
        let options = || {
            vec![
                Choice::new("local", "내 파일"),
                Choice::new("shared", "공유 문서"),
                Choice::new("all", "전체 공개").enabled(false),
            ]
        };
        let kind = match self.0 {
            "checkbox" => {
                return row()
                    .child(
                        Checkbox::new(on())
                            .label("알림 받기")
                            .on_change(move |value| on.set(value)),
                    )
                    .child(title(t, "알림 받기"))
                    .child(Checkbox::new(false).indeterminate(true).label("부분 선택"))
                    .child(title(t, "부분 선택"))
                    .child(Checkbox::new(true).enabled(false).label("사용 안 함"))
                    .child(hint(t, "사용 안 함"))
                    .into_element();
            }
            "option-chip" => {
                return row()
                    .child(
                        ChoiceControl::new(
                            ChoiceKind::Compact,
                            Choice::new("saved", "저장됨"),
                            on(),
                        )
                        .count(128)
                        .on_change(move |v| on.set(v)),
                    )
                    .child(
                        ChoiceControl::new(
                            ChoiceKind::CompactLink,
                            Choice::new("all", "전체"),
                            !on(),
                        )
                        .on_change(move |_| on.set(false)),
                    )
                    .child(chip(t, "읽기 전용", false))
                    .into_element();
            }
            "toggle" => {
                return ChoiceControl::new(ChoiceKind::Toggle, Choice::new("bold", "굵게"), on())
                    .on_change(move |value| on.set(value))
                    .into_element();
            }
            "choice-card" | "radio-card" => ChoiceKind::RadioCard,
            "radio-list" => ChoiceKind::RadioList,
            "radio-group" => ChoiceKind::Radio,
            "toggle-group" => ChoiceKind::Toggle,
            "checkbox-list" => ChoiceKind::Check,
            "roving-focus" => ChoiceKind::CompactLink,
            _ => unreachable!(),
        };
        let (label,options)=match self.0 {
            "checkbox-list"=>("이 마일스톤에 포함할 작업",vec![
                Choice::new("task-1","요구사항 정리").meta("TSK-01"),
                Choice::new("task-2","시안 작성").meta("TSK-02"),
                Choice::new("task-3","릴리스 노트").meta("TSK-03").enabled(false),
            ]),
            "radio-list"=>("대화에 쓸 AI",vec![
                Choice::new("cloud","클라우드").description("구독 계정으로 연결해 씁니다"),
                Choice::new("local","로컬 모델").description("이 기기에서 실행하고 밖으로 보내지 않습니다"),
                Choice::new("long","이름이 길어 한 줄에 들어가지 않는 선택지는 말줄임 없이 다음 줄로 이어서 끝까지 보여 줍니다").description("설명도 줄이지 않습니다. 여러 줄이 되어도 오른쪽 표시는 첫 줄에 남고, 행의 어디를 눌러도 이 선택지가 골라집니다."),
                Choice::new("team","팀 계정").description("관리자 승인이 있어야 고를 수 있습니다").enabled(false),
            ]),
            "radio-card"=>("이 작업의 다음 단계",vec![
                Choice::new("undecided","미정").description("이 작업을 다음에 어떻게 처리할지 아직 정하지 않았습니다."),
                Choice::new("archive","보관").description("작업을 닫고 기록으로 남깁니다. 언제든 다시 열 수 있습니다."),
                Choice::new("review","리뷰 요청 (비활성 예시)").description("리뷰어를 지정해야 요청할 수 있습니다.").enabled(false),
            ]),
            "choice-card"=>("마일스톤 연결 방식",vec![
                Choice::new("existing","기존 마일스톤에 연결").description("이미 승인된 마일스톤 아래에 작업을 둡니다."),
                Choice::new("none","연결하지 않음 — 확인 필요로 기록").description("맞는 마일스톤이 아직 없음을 상태로 남깁니다. 빈 마일스톤을 임시로 만들지 않습니다."),
                Choice::new("auto","자동 배정").description("화면은 연결 방식을 자동으로 고르지 않습니다.").enabled(false),
            ]),
            "toggle-group"=>("보기",vec![Choice::new("table","표"),Choice::new("matrix","매트릭스")]),
            _=>("표시 범위",options())
        };
        let group = ChoiceList::new(kind, label, options, selected);
        group.into_element()
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    const NAMES: &[&str] = &[
        "checkbox",
        "checkbox-list",
        "radio-card",
        "radio-group",
        "radio-list",
        "choice-card",
        "roving-focus",
        "option-chip",
        "toggle",
        "toggle-group",
    ];
    NAMES
        .iter()
        .find(|&&s| s == item)
        .map(|&s| SelectionSample(s).into_element())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn radio_requires_one_selection_but_single_toggle_can_clear() {
        let selected = ["one".to_string()];
        assert_eq!(choose(&selected, "one", false, true), selected);
        assert!(choose(&selected, "one", false, false).is_empty());
        assert_eq!(choose(&selected, "two", false, true), ["two"]);
        assert_eq!(choose(&selected, "two", true, false), ["one", "two"]);
        assert!(choose(&selected, "one", true, false).is_empty());
    }
}
