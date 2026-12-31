//! 옵션 묶음, 한 값 고르기와 검색 가능한 여러 값 선택.
use super::*;
use crate::select::{Select, SelectOption, SelectSize};

#[derive(Clone, Debug, PartialEq)]
pub struct OptionGroup {
    pub label: String,
    pub items: Vec<Choice>,
}
#[derive(Clone, PartialEq)]
pub struct NativeSelect {
    pub label: String,
    pub value: State<Option<String>>,
    pub groups: Vec<OptionGroup>,
    pub placeholder: String,
    pub enabled: bool,
    pub invalid: bool,
    pub size: SelectSize,
}
impl Component for NativeSelect {
    fn render(&self) -> impl IntoElement {
        let mut options = Vec::new();
        for group in &self.groups {
            for item in &group.items {
                let name = if group.label.is_empty() {
                    item.title.clone()
                } else {
                    format!("{} · {}", group.label, item.title)
                };
                options.push(SelectOption::new(item.value.clone(), name).enabled(item.enabled));
            }
        }
        slot(rect(), "native-select").width(Size::fill()).child(
            Select::new(self.value)
                .width(Size::fill())
                .items(options)
                .label(self.label.clone())
                .placeholder(self.placeholder.clone())
                .enabled(self.enabled)
                .invalid(self.invalid)
                .size(self.size),
        )
    }
}

#[derive(Clone, PartialEq)]
pub struct Combobox {
    pub label: String,
    pub groups: Vec<OptionGroup>,
    pub selected: State<Vec<String>>,
    pub multiple: bool,
    pub enabled: bool,
    pub placeholder: String,
    pub open_by_default: bool,
    pub on_change: Option<EventHandler<Vec<String>>>,
}
fn collection(groups: &[OptionGroup], needle: &str) -> Vec<OptionGroup> {
    let q = needle.trim().to_lowercase();
    groups
        .iter()
        .filter_map(|group| {
            let items: Vec<_> = group
                .items
                .iter()
                .filter(|opt| {
                    opt.title.to_lowercase().contains(&q) || opt.value.to_lowercase().contains(&q)
                })
                .cloned()
                .collect();
            (!items.is_empty()).then(|| OptionGroup {
                label: group.label.clone(),
                items,
            })
        })
        .collect()
}
fn combo_label(t: &'static Theme, label: &str) -> Label {
    slot(
        text(
            t,
            Step::Xs,
            Weight::Medium,
            t.color.muted_foreground,
            label.to_string(),
        ),
        "combobox-label",
    )
}
fn combo_empty(t: &'static Theme) -> Rect {
    slot(rect(), "combobox-empty")
        .padding(space(3.))
        .child(hint(t, "일치하는 항목이 없습니다."))
}
fn combo_separator(t: &'static Theme) -> Rect {
    slot(rect(), "combobox-separator")
        .width(Size::fill())
        .height(Size::px(line::HAIRLINE))
        .background(t.color.border)
        .a11y_role(Role::Splitter)
}
fn combo_trigger(enabled: bool, open: State<bool>, id: AccessibilityId) -> Button {
    let mut open = open;
    super::actions::inline_icon_button("목록 열기", Icon::ChevronDown, move |_| {
        open.set(!open());
        id.request_focus();
    })
    .enabled(enabled)
    .expanded(open())
    .slot("combobox-trigger")
    .size(ButtonSize::IconXs)
}

#[derive(PartialEq)]
struct ComboItem {
    option: Choice,
    selected: bool,
    active: bool,
    on_pick: EventHandler<String>,
}
impl Component for ComboItem {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let option = &self.option;
        let ink = if option.enabled {
            t.color.foreground
        } else {
            t.color.mute
        };
        let selected = self.selected;
        let mut hovered = use_state(|| false);
        let key = option.value.clone();
        let pick = self.on_pick.clone();
        slot(row(), "combobox-item")
            .width(Size::fill())
            .height(Size::px(f32::from(t.text.get(Step::Sm).line) + space(2.)))
            .padding(Gaps::new(0., space(2.), 0., space(1.5)))
            .corner_radius(t.radius.menu_item)
            .a11y_role(Role::ListBoxOption)
            .a11y_alt(option.title.clone())
            .a11y_enabled(option.enabled)
            .a11y_builder(move |n| n.set_selected(selected))
            .background(if self.active || hovered() {
                t.color.accent
            } else {
                Color::TRANSPARENT
            })
            .maybe(option.enabled, |r| {
                r.on_pointer_enter(move |_| hovered.set_if_modified(true))
                    .on_pointer_leave(move |_| hovered.set_if_modified(false))
                    .on_press(move |_| pick.call(key.clone()))
            })
            .child(
                text(t, Step::Sm, Weight::Normal, ink, option.title.clone())
                    .width(Size::flex(1.))
                    .max_lines(1)
                    .text_overflow(TextOverflow::Ellipsis),
            )
            .maybe(selected, |r| {
                r.child(icon(Icon::Check, t.control.icon, ink))
            })
    }
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.option.value)
    }
}
fn combo_chip(
    t: &'static Theme,
    option: &Choice,
    enabled: bool,
    remove: EventHandler<String>,
) -> Rect {
    let value = option.value.clone();
    slot(row(), "combobox-chip")
        .background(t.color.secondary)
        .corner_radius(t.radius.full)
        .padding(Gaps::new_symmetric(0., space(2.)))
        .child(title(t, option.title.clone()))
        .child(
            super::actions::inline_icon_button(
                format!("{} 삭제", option.title),
                Icon::X,
                move |_| remove.call(value.clone()),
            )
            .enabled(enabled)
            .size(ButtonSize::IconXs),
        )
}
fn combo_chips(
    t: &'static Theme,
    selections: &[&Choice],
    enabled: bool,
    remove: EventHandler<String>,
) -> Rect {
    let mut chips = slot(stack(), "combobox-chips").spacing(space(1.));
    for chunk in selections.chunks(3) {
        chips = chips.child(
            row().children(
                chunk
                    .iter()
                    .map(|option| combo_chip(t, option, enabled, remove.clone()).into_element()),
            ),
        );
    }
    chips
}
fn combo_content(
    t: &'static Theme,
    label: &str,
    groups: &[OptionGroup],
    selected: &[String],
    active: Option<&str>,
    pick: EventHandler<String>,
) -> Rect {
    let mut list = slot(stack(), "combobox-list")
        .a11y_role(Role::ListBox)
        .a11y_alt(label.to_owned())
        .spacing(space(1.));
    if groups.is_empty() {
        list = list.child(combo_empty(t));
    }
    for (index, group) in groups.iter().enumerate() {
        if index > 0 {
            list = list.child(combo_separator(t));
        }
        let mut group_node = slot(stack(), "combobox-group")
            .a11y_role(Role::Group)
            .a11y_alt(group.label.clone())
            .spacing(0.);
        if !group.label.is_empty() {
            group_node = group_node.child(combo_label(t, &group.label));
        }
        for option in &group.items {
            group_node = group_node.child(ComboItem {
                option: option.clone(),
                active: active == Some(&option.value),
                selected: selected.contains(&option.value),
                on_pick: pick.clone(),
            });
        }
        list = list.child(group_node);
    }
    let panel = crate::face::floating(
        t.color.popover,
        t.color.border,
        t.shadow.popover,
        t.radius.container,
        rect(),
    );
    rect()
        .width(Size::fill())
        .padding(Gaps::new(0., space(2.), 0., line::HAIRLINE))
        .child(
            slot(panel, "combobox-content")
                .width(Size::fill())
                .padding(space(1.))
                .child(list),
        )
}
fn combo_value(selections: &[&Choice], multiple: bool) -> String {
    if !multiple && let Some(value) = selections.first() {
        return value.title.clone();
    }
    String::new()
}

impl Component for Combobox {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let initial = self.open_by_default;
        let mut open = use_state(move || initial);
        let mut query = use_state(String::new);
        let mut cursor = use_state(|| 0usize);
        let mut selected = self.selected;
        let values = selected.read().clone();
        let multiple = self.multiple;
        let selected_items = values
            .iter()
            .filter_map(|val| {
                self.groups
                    .iter()
                    .flat_map(|g| &g.items)
                    .find(|it| it.value == *val)
            })
            .collect::<Vec<_>>();
        // 닫으면 선택한 이름을 실제 입력값으로 복구한다. 다시 열 때는 전체 목록을 제시한다.
        let committed = combo_value(&selected_items, multiple);
        let expanded = self.enabled && open();
        use_side_effect_with_deps(&(expanded, committed.clone()), move |(open, value)| {
            if !open {
                query.set_if_modified(value.clone());
            }
        });
        let groups = if *query.read() == committed {
            self.groups.clone()
        } else {
            collection(&self.groups, &query.read())
        };
        let choices = groups
            .iter()
            .flat_map(|g| &g.items)
            .filter(|it| it.enabled)
            .map(|it| it.value.clone())
            .collect::<Vec<_>>();
        let active = choices.get(cursor()).or_else(|| choices.first()).cloned();
        let cb = self.on_change.clone();
        let pick = EventHandler::new(move |key: String| {
            let mut next = selected.peek().clone();
            if multiple {
                if next.contains(&key) {
                    next.retain(|val| val != &key);
                } else {
                    next.push(key);
                }
            } else {
                next = vec![key];
            }
            selected.set(next.clone());
            query.set(String::new());
            cursor.set(0);
            open.set(multiple);
            id.request_focus();
            if let Some(cb) = &cb {
                cb.call(next);
            }
        });
        let submit = pick.clone();
        let mut field = InputGroup::new(query, self.label.clone())
            // 웹의 inline-end 버튼은 InputGroup 바깥 여백에서 0.3rem을 뺀다.
            .after(
                rect()
                    .margin(Gaps::new(0., -space(1.2), 0., 0.))
                    .child(combo_trigger(self.enabled, open, id)),
            )
            .on_key(move |input: KeyInput| {
                if input.composing {
                    return KeyPass::Pass;
                }
                let len = choices.len();
                let at = cursor().min(len.saturating_sub(1));
                match input.key {
                    Key::Named(NamedKey::Escape) if open() => {
                        open.set(false);
                        query.set(String::new());
                    }
                    Key::Named(NamedKey::Tab) => {
                        open.set(false);
                        return KeyPass::Pass;
                    }
                    Key::Named(NamedKey::Enter) if open() => {
                        if let Some(value) = choices.get(at) {
                            submit.call(value.clone());
                        }
                    }
                    Key::Named(NamedKey::Enter) => open.set(true),
                    Key::Named(NamedKey::ArrowDown) => {
                        cursor.set(if open() && len > 0 { (at + 1) % len } else { 0 });
                        open.set(true);
                    }
                    Key::Named(NamedKey::ArrowUp) => {
                        cursor.set(if !open() || at == 0 {
                            len.saturating_sub(1)
                        } else {
                            at - 1
                        });
                        open.set(true);
                    }
                    Key::Named(NamedKey::Backspace) if multiple && query.peek().is_empty() => {
                        let key = selected.peek().last().cloned();
                        if let Some(key) = key {
                            submit.call(key);
                        }
                    }
                    Key::Named(NamedKey::Backspace | NamedKey::Delete) | Key::Character(_) => {
                        open.set(true);
                        cursor.set(0);
                        return KeyPass::Pass;
                    }
                    _ => return KeyPass::Pass,
                }
                KeyPass::Stop
            });
        field.id = Some(id);
        field.placeholder = self.placeholder.clone();
        field.enabled = self.enabled;
        slot(stack(), "combobox")
            .spacing(space(1.5) - line::HAIRLINE)
            .a11y_role(Role::ComboBox)
            .a11y_alt(self.label.clone())
            .a11y_builder(move |n| n.set_expanded(expanded))
            .maybe(multiple && !selected_items.is_empty(), |r| {
                r.child(combo_chips(t, &selected_items, self.enabled, pick.clone()))
            })
            .child(
                slot(
                    stack(),
                    if multiple {
                        "combobox-chips-input"
                    } else {
                        "combobox-input"
                    },
                )
                .child(field),
            )
            .maybe(expanded, |r| {
                r.child(combo_content(
                    t,
                    &self.label,
                    &groups,
                    &values,
                    active.as_deref(),
                    pick,
                ))
            })
    }
}
#[derive(PartialEq)]
struct ComboSample(bool);
impl Component for ComboSample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let selected = use_state(Vec::new);
        let value = use_state(|| Some("draft".to_owned()));
        if self.0 {
            let options = ["도서관", "전시관", "문화회관", "야외 극장"];
            stack()
                .child(crate::text::tight_label(
                    t,
                    Weight::Medium,
                    t.color.foreground,
                    "행사 장소",
                ))
                .child(Combobox {
                    groups: vec![OptionGroup {
                        label: String::new(),
                        items: options
                            .into_iter()
                            .map(|place| Choice::new(place, place))
                            .collect(),
                    }],
                    selected,
                    label: "행사 장소".into(),
                    enabled: true,
                    multiple: false,
                    placeholder: "장소 검색".into(),
                    open_by_default: false,
                    on_change: None,
                })
                .into_element()
        } else {
            NativeSelect {
                value,
                groups: vec![OptionGroup {
                    label: String::new(),
                    items: vec![
                        Choice::new("draft", "초안"),
                        Choice::new("review", "검토 중"),
                    ],
                }],
                label: "상태".into(),
                enabled: true,
                invalid: false,
                size: SelectSize::Default,
                placeholder: "상태 선택".into(),
            }
            .into_element()
        }
    }
}

pub(super) fn demo(item: &str) -> Option<Element> {
    match item {
        "combobox" => Some(ComboSample(true).into_element()),
        "native-select" => Some(ComboSample(false).into_element()),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn filtering_uses_key_or_visible_name_without_losing_groups() {
        let groups = vec![OptionGroup {
            label: "개인".into(),
            items: vec![Choice::new("Notes", "메모"), Choice::new("Draft", "초안")],
        }];
        assert_eq!(collection(&groups, "notes")[0].items[0].title, "메모");
        assert_eq!(collection(&groups, " 초 ")[0].items[0].value, "Draft");
        assert!(collection(&groups, "없음").is_empty());
    }
}
