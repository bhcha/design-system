//! 고르기 칸. 원본 `select.tsx`.
//!
//! 해부도: 트리거(`select-trigger`: 값 `select-value` + 아래 꺾쇠) → 목록(`select-content`) → 항목(`select-item`: 글 + 체크).
//! 목록의 속과 키는 `popup_list`가 맡는다. 트리거에 겹쳐 여는 배치(`alignItemWithTrigger`)는 만들지 않는다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, fade, line, space};

use crate::{
    accesskit::{HasPopup, Invalid},
    button::is_command_enter,
    face::{Edge, face, painted, snap},
    focus_ring::{focus_ring, shows_ring},
    icon::{Icon, icon},
    key::{KeyPass, forget_press_origin, use_press_keys},
    overlay::{Align, in_group, use_focus_group},
    popup_list::{Entry, ItemLook, PopupList, Start, by_keyboard, use_popup},
    slot::slot,
    text::text,
};

/// 고를 것 하나.
#[derive(Clone, Debug, PartialEq)]
pub struct SelectOption {
    pub value: String,
    pub label: Cow<'static, str>,
    pub enabled: bool,
}

impl SelectOption {
    pub fn new(value: impl Into<String>, label: impl Into<Cow<'static, str>>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            enabled: true,
        }
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum SelectSize {
    Sm,
    Md,
    #[default]
    Default,
    Lg,
}

/// 높이와 좌우 여백. 여백에는 테두리 두께가 들어 있지 않다.
fn metrics(theme: &Theme, size: SelectSize) -> (f32, f32, f32) {
    let control = &theme.control;
    let (height, left, right) = match size {
        SelectSize::Sm => (control.sm, theme.space(3.), theme.space(2.5)),
        SelectSize::Md => (control.md, theme.space(4.), theme.space(3.)),
        SelectSize::Default => (control.default, theme.space(4.), theme.space(3.)),
        SelectSize::Lg => (control.lg, theme.space(4.), theme.space(3.)),
    };
    (
        height,
        theme.pick(left, theme.space(2.5)),
        theme.pick(right, theme.space(3.)),
    )
}

#[derive(Clone, Copy, PartialEq)]
enum Selection {
    Single(State<Option<String>>),
    Multiple(State<Vec<String>>),
}

#[derive(Clone, PartialEq)]
pub struct Select {
    value: Selection,
    read_only: bool,
    required: bool,
    on_open_change: Option<EventHandler<bool>>,
    on_multiple_change: Option<EventHandler<Vec<String>>>,
    items: Vec<SelectOption>,
    sections: Vec<(usize, Option<String>)>,
    placeholder: Cow<'static, str>,
    size: SelectSize,
    width: Size,
    align: Align,
    enabled: bool,
    invalid: bool,
    label: Option<Cow<'static, str>>,
    on_change: Option<EventHandler<String>>,
    key: DiffKey,
}

impl Select {
    /// 고르면 `value`를 바꾸고 `on_change`를 부른다.
    pub fn new(value: State<Option<String>>) -> Self {
        Self::with_selection(Selection::Single(value))
    }

    /// 선택 순서대로 값을 보관한다. 고를 때마다 목록을 닫지 않고 해당 값만 넣거나 뺀다.
    pub fn multiple(values: State<Vec<String>>) -> Self {
        Self::with_selection(Selection::Multiple(values))
    }

    fn with_selection(value: Selection) -> Self {
        Self {
            value,
            read_only: false,
            required: false,
            on_open_change: None,
            on_multiple_change: None,
            items: Vec::new(),
            sections: vec![],
            placeholder: Cow::Borrowed(""),
            size: SelectSize::default(),
            width: Size::Inner,
            align: Align::Center,
            enabled: true,
            invalid: false,
            label: None,
            on_change: None,
            key: DiffKey::None,
        }
    }

    pub fn items(mut self, items: impl IntoIterator<Item = SelectOption>) -> Self {
        self.sections.clear();
        self.items = items.into_iter().collect();
        self
    }

    pub fn group(
        mut self,
        title: impl Into<String>,
        items: impl IntoIterator<Item = SelectOption>,
    ) -> Self {
        self.sections.push((self.items.len(), Some(title.into())));
        self.items.extend(items);
        self
    }
    pub fn separator(mut self) -> Self {
        self.sections.push((self.items.len(), None));
        self
    }
    /// 고른 것이 없을 때 보이는 글.
    pub fn placeholder(mut self, placeholder: impl Into<Cow<'static, str>>) -> Self {
        self.placeholder = placeholder.into();
        self
    }

    pub fn size(mut self, size: SelectSize) -> Self {
        self.size = size;
        self
    }

    /// 트리거의 폭. 적지 않으면 글에 맞춘다.
    pub fn width(mut self, width: impl Into<Size>) -> Self {
        self.width = width.into();
        self
    }

    /// 목록을 트리거의 어느 쪽에 맞출지. 목록이 트리거보다 넓을 때만 다르게 보인다.
    pub fn align(mut self, align: Align) -> Self {
        self.align = align;
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }

    /// 목록을 열고 탐색할 수 있지만 선택은 바꾸지 않는다.
    pub fn read_only(mut self, read_only: bool) -> Self {
        self.read_only = read_only;
        self
    }

    /// 필수 여부는 낭독기에 전달한다. 오류 표시는 검증 시점에 호출자가 invalid로 정한다.
    pub fn required(mut self, required: bool) -> Self {
        self.required = required;
        self
    }

    /// 제출 시 검증에 쓴다. 읽기 전용과 비활성은 검증 대상에서 뺀다.
    pub fn value_missing(&self) -> bool {
        self.required
            && self.enabled
            && !self.read_only
            && match self.value {
                Selection::Single(value) => value.read().as_ref().is_none_or(String::is_empty),
                Selection::Multiple(values) => values.read().is_empty(),
            }
    }

    /// 목록이 실제로 열리고 닫힐 때만 알린다.
    pub fn on_open_change(mut self, handler: impl Into<EventHandler<bool>>) -> Self {
        self.on_open_change = Some(handler.into());
        self
    }

    /// 여러 개를 고르는 칸에서 값이 바뀔 때 전체 선택 목록을 보낸다.
    pub fn on_multiple_change(mut self, handler: impl Into<EventHandler<Vec<String>>>) -> Self {
        self.on_multiple_change = Some(handler.into());
        self
    }

    pub fn invalid(mut self, invalid: bool) -> Self {
        self.invalid = invalid;
        self
    }

    /// 접근성 이름. 보이는 이름표가 따로 있어도 꼭 준다.
    pub fn label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn on_change(mut self, on_change: impl Into<EventHandler<String>>) -> Self {
        self.on_change = Some(on_change.into());
        self
    }
}

impl KeyExt for Select {
    fn key_mut(&mut self) -> &mut DiffKey {
        &mut self.key
    }
}

impl Component for Select {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let color = &theme.color;
        let id = use_a11y();
        let focus = use_focus(id);
        let popup = use_popup(id);
        let mut keys = use_press_keys(id);
        let mut hovered = use_state(|| false);
        let mut place = use_state(|| None::<Area>);
        popup.close_when(!self.enabled);

        let selected: Vec<String> = match self.value {
            Selection::Single(v) => v.read().iter().cloned().collect(),
            Selection::Multiple(v) => v.read().clone(),
        };
        // 처음 포커스를 받을 항목은 목록 차례로 고르고 트리거에는 선택한 차례로 보인다.
        let chosen = self
            .items
            .iter()
            .position(|item| selected.contains(&item.value));
        let shown = (!selected.is_empty()).then(|| {
            let labels = selected
                .iter()
                .map(|value| {
                    self.items
                        .iter()
                        .find(|item| item.value == *value)
                        .map_or(value.as_str(), |item| item.label.as_ref())
                })
                .collect::<Vec<_>>();
            Cow::Owned(labels.join(", "))
        });

        let dark = theme.is_dark();
        let app_dark = theme.is_app() && dark;
        let fill = if !self.enabled {
            color.muted
        } else if hovered() {
            if app_dark { color.accent } else { color.muted }
        } else if app_dark {
            fade(color.input, 30.)
        } else {
            color.background
        };
        let edge = match (self.invalid, dark) {
            (false, _) => color.input,
            (true, false) => color.destructive,
            (true, true) => fade(color.destructive, 50.),
        };
        let ink = match (&shown, self.enabled) {
            // 원본에서는 자리표시 글의 색이 잠김보다 앞선다.
            (None, _) => color.muted_foreground,
            (Some(_), false) => color.mute,
            (Some(_), true) => color.foreground,
        };

        let (height, left, right) = metrics(theme, self.size);
        let fits = self.width == Size::Inner;
        let step = theme.pick(Step::Sm, Step::Base);
        let weight = theme.pick(Weight::Normal, Weight::Medium);
        let words = shown.clone().unwrap_or_else(|| self.placeholder.clone());
        let label = text(theme, step, weight, ink, words.clone())
            .max_lines(1)
            .text_overflow(TextOverflow::Ellipsis)
            .maybe(!fits, |label| label.width(Size::fill()));
        let value = slot(rect(), "select-value")
            .width(if fits { Size::Inner } else { Size::flex(1.) })
            .child(label);
        let inner = rect()
            .horizontal()
            .maybe(!fits, |inner| {
                inner.width(Size::fill()).content(Content::Flex)
            })
            .height(Size::fill())
            .cross_align(Alignment::Center)
            .padding(Gaps::new(0., right, 0., left))
            .spacing(space(1.5))
            .child(value)
            .child(icon(
                Icon::ChevronDown,
                theme.control.icon,
                color.muted_foreground,
            ));

        let expanded = popup.open.read().is_some();
        let mut previous = expanded;
        use_side_effect_with_deps(
            &(expanded, self.on_open_change.clone()),
            move |(now, handler)| {
                if *now != previous {
                    previous = *now;
                    if let Some(cb) = handler {
                        cb.call(*now);
                    }
                }
            },
        );
        let multiple = matches!(self.value, Selection::Multiple(_));
        let (read_only, required) = (self.read_only, self.required);
        let (invalid, name) = (self.invalid, self.label.clone());
        let mut open = popup.open;
        let mut anchor = popup.anchor;
        let begin = move |at: Start| chosen.map_or(at, Start::Item);
        let radius = theme.radius.control;
        // 폭이 글자에서 나와 자리가 소수일 때가 많다. 버튼처럼 면과 테두리를 픽셀에 맞춰 칠한다.
        let surface = face(fill, Edge::Over(edge), radius, rect().expanded());
        let surface = painted(place(), line::HAIRLINE, surface);
        let body = rect().padding(line::HAIRLINE).child(surface).child(inner);
        let trigger = slot(body, "select-trigger")
            .width(self.width.clone())
            .height(Size::px(height))
            .a11y_id(id)
            .a11y_role(AccessibilityRole::ComboBox)
            .a11y_focusable(self.enabled)
            .a11y_enabled(self.enabled)
            .a11y_builder(move |node| {
                node.set_has_popup(HasPopup::Listbox);
                node.set_expanded(expanded);
                if read_only {
                    node.set_read_only();
                }
                if required {
                    node.set_required();
                }
                if multiple {
                    node.set_multiselectable();
                }
                if invalid {
                    node.set_invalid(Invalid::True);
                }
                // 값이 있으면 Freya가 값으로 이름을 덮는다. 잃은 이름은 설명에 남긴다.
                node.set_value(words.to_string());
                if let Some(name) = &name {
                    node.set_description(name.to_string());
                }
            })
            .on_sized(move |event: Event<SizedEventData>| {
                place.set_if_modified(Some(snap(event.visible_area)));
                anchor.set_if_modified(event.visible_area);
            })
            // 잠긴 동안에도 듣는다. 듣지 않으면 풀렸을 때 올림 색이 남는다.
            .on_pointer_enter(move |_| hovered.set(true))
            .on_pointer_leave(move |_| hovered.set(false))
            .maybe(self.enabled, |trigger| {
                trigger
                    // 원본처럼 마우스는 누를 때 연다. 손가락과 낭독기의 누름은 `on_press`로 온다.
                    .on_pointer_down(move |event: Event<PointerEventData>| {
                        id.request_focus();
                        let mouse = matches!(event.data(), PointerEventData::Mouse(_));
                        if mouse && event.is_primary() {
                            open.set(Some(begin(Start::Surface)));
                        }
                    })
                    .on_press(move |_| open.set(Some(begin(Start::Surface))))
                    // `on_press`가 단 key down을 덮는다.
                    .on_key_down(move |event: Event<KeyboardEventData>| {
                        let stroke = keys.stroke(event.data());
                        if !is_command_enter(event.data()) && keys.down(event.data(), stroke) {
                            by_keyboard();
                            open.set(Some(begin(Start::First)));
                        }
                        if popup.arrow(&event.key, begin) == KeyPass::Stop {
                            event.prevent_default();
                            event.stop_propagation();
                        }
                    })
                    // 듣는 조각에만 key up이 온다. 본문을 미는 바깥 상자가 올라온 Tab의 key up으로 포커스된 조각을 마저 보인다.
                    .on_key_up(move |event: Event<KeyboardEventData>| {
                        if keys.up(event.data()) {
                            by_keyboard();
                            open.set(Some(begin(Start::First)));
                        }
                    })
                    .on_global_key_up(|event: Event<KeyboardEventData>| {
                        forget_press_origin(event.data());
                    })
            });
        let wrap = if fits {
            Size::Inner
        } else {
            self.width.clone()
        };
        let shell = rect().width(wrap).child(
            focus_ring(
                shows_ring(focus(), false),
                radius,
                in_group(trigger, use_focus_group()),
            )
            .tab_stop(id, self.enabled)
            .snapped()
            .width(if fits { Size::Inner } else { Size::fill() }),
        );
        let start = *popup.open.read();
        shell.maybe_child(start.map(|start| self.list(theme, popup, start, &selected)))
    }

    fn render_key(&self) -> DiffKey {
        self.key.clone().or(self.default_key())
    }
}

impl Select {
    fn list(
        &self,
        theme: &Theme,
        popup: crate::popup_list::Popup,
        start: Start,
        selected: &[String],
    ) -> PopupList {
        let color = &theme.color;
        let look = |item: &SelectOption| ItemLook {
            slot: "select-item",
            role: AccessibilityRole::ListBoxOption,
            label: item.label.clone(),
            icon: None,
            shortcut: None,
            selected: Some(selected.contains(&item.value)),
            enabled: item.enabled,
            ink: color.popover_foreground,
            lit: (color.accent, color.accent_foreground),
            inset_ring: theme.is_app(),
        };
        let values: Vec<String> = self.items.iter().map(|item| item.value.clone()).collect();
        let value = self.value;
        let mut open = popup.open;
        let read_only = self.read_only;
        let on_multiple_change = self.on_multiple_change.clone();
        let on_change = self.on_change.clone();
        let mut entries = Vec::new();
        for index in 0..self.items.len() {
            for (_, section) in self.sections.iter().filter(|(at, _)| *at == index) {
                if let Some(title) = section {
                    let heading = slot(rect(), "select-label").padding(space(1.5)).child(text(
                        theme,
                        Step::Xs,
                        Weight::Medium,
                        color.muted_foreground,
                        title.clone(),
                    ));
                    entries.push(Entry::Group(
                        title.clone().into(),
                        vec![Entry::Fixed(heading.into_element())],
                    ));
                } else {
                    entries.push(Entry::Fixed(
                        slot(rect(), "select-separator")
                            .width(Size::fill())
                            .height(Size::px(line::HAIRLINE))
                            .background(color.border)
                            .into_element(),
                    ));
                }
            }
            if let Some(Entry::Group(_, children)) = entries.last_mut() {
                children.push(Entry::Item(index));
            } else {
                entries.push(Entry::Item(index));
            }
        }
        PopupList {
            level: 0,
            popup,
            start,
            align: self.align,
            slot: "select-content",
            role: AccessibilityRole::ListBox,
            named_by_trigger: false,
            min_width: space(36.),
            pad: 0.,
            loops: false,
            items: self.items.iter().map(look).collect(),
            entries,
            on_pick: EventHandler::new(move |at: usize| {
                // PopupList는 확정 직전에 닫는다. 같은 이벤트 안에서 열린 상태를
                // 복원해 읽기 전용과 복수 선택에서는 스크롤과 포커스를 유지한다.
                if read_only || matches!(value, Selection::Multiple(_)) {
                    open.set(Some(start));
                }
                if read_only {
                    return;
                }
                let picked = values[at].clone();
                match value {
                    Selection::Single(mut state) => {
                        state.set(Some(picked.clone()));
                        if let Some(cb) = &on_change {
                            cb.call(picked);
                        }
                    }
                    Selection::Multiple(mut state) => {
                        let mut next = state.peek().clone();
                        if next.contains(&picked) {
                            next.retain(|v| *v != picked);
                        } else {
                            next.push(picked);
                        }
                        state.set(next.clone());
                        if let Some(cb) = &on_multiple_change {
                            cb.call(next);
                        }
                    }
                }
            }),
        }
    }
}
