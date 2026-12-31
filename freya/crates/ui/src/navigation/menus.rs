//! 마우스 위치의 메뉴, 탐색 메뉴, 선택 도구 모음, 명령 팔레트.
use super::*;
use crate::{
    dialog::Dialog,
    dropdown_menu::{DropdownMenu, MenuItem},
    overlay::Align,
    popup_list::{Entry, ItemLook, Popup, PopupList, Start, use_popup},
    text_area::TextArea,
};

/// NavLink의 id는 호출자에게 넘길 명령이고 detail은 단축키 표기다.
#[derive(Clone, PartialEq)]
pub struct ContextMenu {
    pub label: String,
    pub groups: Vec<NavGroup>,
    pub on_command: EventHandler<String>,
    pub point: Option<State<Option<Point2D>>>,
    /// 메뉴가 창 가장자리에서 이동해도 명령에 원래 좌표를 넘긴다.
    pub on_command_at: Option<EventHandler<(String, Point2D)>>,
    pub on_close: Option<EventHandler<()>>,
}
impl ContextMenu {
    pub fn new(
        label: impl Into<String>,
        groups: Vec<NavGroup>,
        on_command: impl Into<EventHandler<String>>,
    ) -> Self {
        Self {
            label: label.into(),
            groups,
            on_command: on_command.into(),
            point: None,
            on_command_at: None,
            on_close: None,
        }
    }
    fn list(&self, t: &Theme, popup: Popup, start: Start) -> PopupList {
        let mut entries = Vec::new();
        let mut items = Vec::new();
        let mut ids = Vec::new();
        for group in &self.groups {
            if !entries.is_empty() {
                entries.push(Entry::Fixed(
                    slot(divider(t), "context-menu-separator").into_element(),
                ));
            }
            let mut inside = Vec::new();
            if !group.title.is_empty() {
                inside.push(Entry::Fixed(
                    slot(wide(), "context-menu-label")
                        .padding(space(2.))
                        .child(note(t, &group.title))
                        .into_element(),
                ));
            }
            for item in &group.items {
                inside.push(Entry::Item(items.len()));
                ids.push(item.id.clone());
                items.push(ItemLook {
                    slot: "context-menu-item",
                    label: item.label.clone().into(),
                    role: AccessibilityRole::MenuItem,
                    icon: None,
                    shortcut: item.detail.clone().map(Into::into),
                    selected: None,
                    enabled: !item.disabled,
                    ink: t.color.popover_foreground,
                    lit: (t.color.accent, t.color.accent_foreground),
                    inset_ring: false,
                });
            }
            entries.push(Entry::Group(group.title.clone().into(), inside));
        }
        let cb = self.on_command.clone();
        let at = self.on_command_at.clone();
        let point = popup.anchor.read().origin;
        PopupList {
            level: 0,
            popup,
            start,
            align: Align::Start,
            slot: "context-menu",
            role: AccessibilityRole::Menu,
            named_by_trigger: true,
            min_width: space(40.),
            pad: space(1.),
            loops: true,
            items,
            entries,
            on_pick: EventHandler::new(move |i: usize| {
                if let Some(id) = ids.get(i) {
                    if let Some(action) = &at {
                        action.call((id.clone(), point));
                    }
                    cb.call(id.clone());
                }
            }),
        }
    }
    fn area(&self, child: Element, disabled: bool) -> Rect {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let popup = use_popup(id);
        let mut open = popup.open;
        let mut anchor = popup.anchor;
        let local = use_state(|| None::<Point2D>);
        let mut point = self.point.unwrap_or(local);
        let mut bounds = use_state(Area::zero);
        popup.close_when(disabled);
        use_side_effect_with_deps(&(point(), disabled), move |state| {
            if let (Some(p), false) = *state {
                anchor.set_if_modified(Area::new(p, Size2D::zero()));
                open.set_if_modified(Some(Start::Surface));
            } else {
                open.set_if_modified(None);
            }
        });
        let mut active = false;
        let close = self.on_close.clone();
        use_side_effect_with_deps(&open(), move |current| {
            if active && current.is_none() {
                point.set_if_modified(None);
                if let Some(cb) = &close {
                    cb.call(());
                }
            }
            active = current.is_some();
        });
        let was_open = open();
        slot(wide(), "context-menu-area")
            .a11y_id(id)
            .a11y_focusable(!disabled)
            .a11y_alt(self.label.clone())
            .a11y_role(AccessibilityRole::Region)
            .on_sized(move |e: Event<SizedEventData>| bounds.set_if_modified(e.visible_area))
            .maybe(!disabled, |r| {
                r.on_pointer_down(move |e: Event<PointerEventData>| {
                    if e.button() == Some(MouseButton::Right) {
                        e.prevent_default();
                        e.stop_propagation();
                        let at = e.global_location();
                        point.set(Some(Point2D::new(at.x as f32, at.y as f32)));
                    }
                })
                .on_key_down(move |e: Event<KeyboardEventData>| {
                    if e.key == Key::Named(NamedKey::ContextMenu)
                        || e.key == Key::Named(NamedKey::F10)
                            && e.modifiers.contains(Modifiers::SHIFT)
                    {
                        e.prevent_default();
                        e.stop_propagation();
                        point.set(Some(bounds().center()));
                    }
                })
            })
            .child(child)
            .maybe_child(was_open.map(|start| self.list(t, popup, start)))
    }
}
impl Component for ContextMenu {
    fn render(&self) -> impl IntoElement {
        self.area(rect().into_element(), false)
    }
}
#[derive(Clone, PartialEq)]
pub struct ContextMenuArea {
    pub menu: ContextMenu,
    pub area: Element,
    pub disabled: bool,
}
impl Component for ContextMenuArea {
    fn render(&self) -> impl IntoElement {
        self.menu.area(self.area.clone(), self.disabled)
    }
}

#[derive(Clone, PartialEq)]
pub struct NavigationMenu {
    pub label: String,
    pub groups: Vec<NavGroup>,
    pub route: Route,
}
impl NavigationMenu {
    fn menu(&self, group: &NavGroup) -> DropdownMenu {
        let entries = group.items.iter().map(|link| {
            let route = self.route.clone();
            let id = link.id.clone();
            let selected = route.current.is_some_and(|s| *s.read() == id);
            let mut item = MenuItem::new(link.label.clone())
                .enabled(!link.disabled)
                .icon(selected.then_some(Icon::Check))
                .on_press(move |()| route.go(&id));
            if let Some(detail) = &link.detail {
                item = item.shortcut(detail.clone());
            }
            item
        });
        let trigger = Button::new()
            .variant(ButtonVariant::Ghost)
            .label(group.title.clone())
            .icon_end(Icon::ChevronDown)
            .enabled(group.items.iter().any(|v| !v.disabled));
        DropdownMenu::new()
            .trigger(trigger)
            .align(Align::Start)
            .items(entries)
    }
}
impl Component for NavigationMenu {
    fn render(&self) -> impl IntoElement {
        let items = self.groups.iter().map(|group| {
            slot(rect(), "navigation-menu-item")
                .key(&group.title)
                .child(self.menu(group))
                .into_element()
        });
        slot(rect(), "navigation-menu")
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt(self.label.clone())
            .child(
                slot(row(), "navigation-menu-list")
                    .spacing(space(1.))
                    .children(items),
            )
    }
}

/// 명령 줄과 선택 영역 사이의 간격을 유지한다. 왼쪽·오른쪽과 위·아래의 충돌을 함께 조정한다.
fn toolbar_position(anchor: Area, window: Size2D, size: Size2D) -> (f32, f32) {
    let margin = space(2.);
    let x = (anchor.center().x - size.width / 2.)
        .clamp(margin, (window.width - size.width - margin).max(margin));
    let top = anchor.min_y() - size.height - margin;
    let y = if top >= margin {
        top
    } else {
        (anchor.max_y() + margin)
            .min(window.height - size.height - margin)
            .max(margin)
    };
    (x, y)
}
#[derive(Clone, PartialEq)]
pub struct SelectionToolbar {
    pub label: String,
    pub commands: Vec<NavLink>,
    pub anchor: Option<Area>,
    pub visible_limit: usize,
    pub owner: Option<AccessibilityId>,
    pub on_command: EventHandler<String>,
}
impl Component for SelectionToolbar {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let window = *Platform::get().current_window().root_size.read();
        let mut size = use_state(Size2D::zero);
        let count = self.visible_limit.min(self.commands.len());
        let (shown, more) = self.commands.split_at(count);
        let ids = use_ids(shown.iter().map(|s| s.id.as_str()));
        let enabled: Vec<_> = shown.iter().map(|v| !v.disabled).collect();
        let owner = self.owner;
        let controls = shown.iter().enumerate().map(|(i, item)| {
            let handler = self.on_command.clone();
            let id = item.id.clone();
            let (ids, enabled) = (ids.clone(), enabled.clone());
            ghost(&item.label)
                .key(&item.id)
                .a11y_id(ids[i])
                .enabled(enabled[i])
                .on_press(move |()| handler.call(id.clone()))
                .on_key(move |input: KeyInput| {
                    if input.key == Key::Named(NamedKey::Escape)
                        && let Some(id) = owner
                    {
                        id.request_focus();
                        KeyPass::Stop
                    } else if let Some(target) = next(&input.key, i, &enabled, false, true) {
                        ids[target].request_focus();
                        KeyPass::Stop
                    } else {
                        KeyPass::Pass
                    }
                })
                .into_element()
        });
        let more_menu = (!more.is_empty()).then(|| {
            let entries = more.iter().map(|item| {
                let handler = self.on_command.clone();
                let id = item.id.clone();
                MenuItem::new(item.label.clone())
                    .enabled(!item.disabled)
                    .on_press(move |()| handler.call(id.clone()))
            });
            DropdownMenu::new()
                .trigger(
                    Button::new()
                        .icon_start(Icon::Ellipsis)
                        .size(ButtonSize::IconSm)
                        .variant(ButtonVariant::Ghost)
                        .a11y_label("더 보기"),
                )
                .items(entries)
        });
        let bar = slot(row(), "selection-toolbar")
            .a11y_alt(self.label.clone())
            .a11y_role(AccessibilityRole::Toolbar)
            .padding(space(1.))
            .spacing(space(1.))
            .on_sized(move |e: Event<SizedEventData>| size.set_if_modified(e.area.size))
            .on_pointer_down(|e: Event<PointerEventData>| e.stop_propagation())
            .children(controls)
            .maybe_child(more_menu)
            .map(self.anchor, |r, a| {
                let (x, y) = toolbar_position(a, window, size());
                r.layer(Layer::Overlay)
                    .position(Position::new_global().left(x).top(y))
            });
        floating(
            t.color.popover,
            t.color.border,
            t.shadow.popover,
            t.radius.container,
            bar,
        )
    }
}

/// label·명령 ID·단축키에서 모든 검색어를 찾는다. 비활성 명령도 결과에 남긴다.
fn matches(item: &NavLink, query: &str) -> bool {
    let key = format!(
        "{} {} {}",
        item.label,
        item.id,
        item.detail.as_deref().unwrap_or_default()
    )
    .to_lowercase();
    query
        .to_lowercase()
        .split_whitespace()
        .all(|part| key.contains(part))
}
#[derive(Clone, PartialEq)]
pub struct Command {
    pub label: String,
    pub groups: Vec<NavGroup>,
    pub on_select: EventHandler<String>,
    pub loop_focus: bool,
    pub placeholder: String,
    pub empty: String,
}
impl Command {
    pub fn new(groups: Vec<NavGroup>, on_select: impl Into<EventHandler<String>>) -> Self {
        Self {
            label: "명령 검색".into(),
            groups,
            on_select: on_select.into(),
            loop_focus: true,
            placeholder: "명령 검색…".into(),
            empty: "결과가 없습니다.".into(),
        }
    }
    pub fn dialog(self, open: State<bool>) -> Dialog {
        Dialog::new(open)
            .layout(crate::dialog::Layout::Command)
            .show_close(false)
            .title(self.label.clone())
            .body(self)
    }
    fn entry(&self, t: &Theme, entry: &NavLink, selected: bool) -> Action {
        let cb = self.on_select.clone();
        let id = entry.id.clone();
        let ink = if entry.disabled {
            t.color.mute
        } else {
            t.color.foreground
        };
        let item = row()
            .width(Size::fill())
            .spacing(space(2.))
            .padding(Gaps::new_symmetric(space(1.5), space(2.)))
            .child(rect().width(Size::flex(1.)).child(text(
                t,
                Step::Sm,
                Weight::Normal,
                ink,
                entry.label.clone(),
            )))
            .maybe_child(
                entry
                    .detail
                    .as_ref()
                    .map(|v| slot(rect(), "command-shortcut").child(note(t, v))),
            );
        Action::new("command-item", entry.label.clone(), item, move |()| {
            cb.call(id.clone())
        })
        .role(AccessibilityRole::ListBoxOption)
        .selected(selected)
        .highlight(selected)
        .enabled(!entry.disabled)
        .tabstop(false)
        .width(Size::fill())
    }
}
impl Component for Command {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let query = use_state(String::new);
        let mut value = use_state(String::new);
        let term = query.read().clone();
        let items: Vec<_> = self
            .groups
            .iter()
            .flat_map(|g| &g.items)
            .filter(|it| matches(it, &term) && !it.disabled)
            .map(|v| v.id.clone())
            .collect();
        let active = items
            .iter()
            .position(|id| id == value.read().as_str())
            .unwrap_or(0);
        let mut list = slot(wide(), "command-list")
            .spacing(space(1.))
            .a11y_role(AccessibilityRole::ListBox)
            .a11y_alt(self.label.clone());
        let mut found = false;
        for group in &self.groups {
            let entries: Vec<_> = group
                .items
                .iter()
                .filter(|it| matches(it, &term))
                .map(|entry| {
                    let selected = items.get(active) == Some(&entry.id);
                    let id = entry.id.clone();
                    let disabled = entry.disabled;
                    wide()
                        .key(&entry.id)
                        .on_pointer_enter(move |_| {
                            if !disabled {
                                value.set_if_modified(id.clone());
                            }
                        })
                        .child(self.entry(t, entry, selected))
                        .into_element()
                })
                .collect();
            if entries.is_empty() {
                continue;
            }
            if found {
                list = list.child(slot(divider(t), "command-separator"));
            }
            found = true;
            list = list.child(
                slot(wide(), "command-group")
                    .key(&group.title)
                    .a11y_role(AccessibilityRole::Group)
                    .a11y_alt(group.title.clone())
                    .child(
                        rect()
                            .padding(Gaps::new_symmetric(space(1.5), space(2.)))
                            .child(note(t, &group.title)),
                    )
                    .children(entries),
            );
        }
        if !found {
            list = list.child(
                slot(wide(), "command-empty")
                    .center()
                    .padding(space(4.))
                    .child(muted(t, &self.empty)),
            );
        }
        let on_select = self.on_select.clone();
        let wrap = self.loop_focus;
        let input = TextArea::new(query)
            .slot("command-input")
            .step(Step::Sm)
            .label(self.label.clone())
            .placeholder(self.placeholder.clone())
            .padding(Gaps::new_symmetric(space(2.), space(3.)))
            .on_key(move |k: KeyInput| {
                if k.composing || items.is_empty() {
                    return KeyPass::Pass;
                }
                if k.key == Key::Named(NamedKey::Enter) {
                    on_select.call(items[active].clone());
                    return KeyPass::Stop;
                }
                if let Some(i) = next(&k.key, active, &vec![true; items.len()], true, wrap) {
                    value.set_if_modified(items[i].clone());
                    KeyPass::Stop
                } else {
                    KeyPass::Pass
                }
            });
        slot(wide(), "command")
            .spacing(space(1.))
            .padding(space(2.))
            .background(t.color.popover)
            .corner_radius(t.radius.xl)
            .child(
                wide()
                    .background(t.color.muted)
                    .corner_radius(t.radius.search)
                    .height(Size::px(t.control.default))
                    .child(input),
            )
            .child(
                ScrollView::new()
                    .height(Size::Inner)
                    .max_height(Size::px(space(72.)))
                    .scroll_with_arrows(false)
                    .child(list),
            )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn filtering_preserves_keywords() {
        let item = NavLink::new("view", "프로젝트").detail("⌘P");
        assert!(matches(&item, "프로 ⌘p"));
        assert!(!matches(&item, "프로 편집"));
    }
    #[test]
    fn toolbar_flips_below_and_avoids_left_boundary() {
        let a = Area::new(Point2D::new(1., 5.), Size2D::new(30., 40.));
        let (x, y) = toolbar_position(a, Size2D::new(600., 400.), Size2D::new(100., 40.));
        assert_eq!(x, space(2.));
        assert!(y > a.max_y());
    }
}
