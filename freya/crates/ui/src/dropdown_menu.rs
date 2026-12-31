//! 메뉴. 원본 `dropdown-menu.tsx`.
//!
//! 해부도: 트리거(`Button`, `dropdown-menu-trigger`) → 면(`dropdown-menu-content`) →
//! 이름표(`-label`), 항목(`-item`: 아이콘 + 글 + 단축키 `-shortcut`), 구분선(`-separator`).
//! 면의 속과 키는 `popup_list`가 맡는다. 하위 메뉴는 같은 면 안에서 앞뒤로 이동한다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, fade, line, space};

use crate::{
    accesskit::HasPopup,
    button::Button,
    icon::Icon,
    key::KeyInput,
    overlay::Align,
    popup_list::{Entry, ItemLook, PopupList, Start, by_keyboard, use_popup},
    slot::slot,
    text::text,
};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum MenuVariant {
    #[default]
    Default,
    Destructive,
}

/// 메뉴에 든 것.
#[derive(Clone, PartialEq)]
pub enum MenuEntry {
    Item(MenuItem),
    Submenu(MenuItem, Vec<MenuEntry>),
    /// 묶음의 이름. 다음 구분선이나 이름표까지가 한 묶음이다.
    Label(Cow<'static, str>),
    Separator,
}

impl From<MenuItem> for MenuEntry {
    fn from(item: MenuItem) -> Self {
        MenuEntry::Item(item)
    }
}

#[derive(Clone, PartialEq)]
pub struct MenuItem {
    label: Cow<'static, str>,
    icon: Option<Icon>,
    variant: MenuVariant,
    enabled: bool,
    check: Option<(bool, bool)>,
    shortcut: Option<Cow<'static, str>>,
    on_press: Option<EventHandler<()>>,
}

impl MenuItem {
    pub fn new(label: impl Into<Cow<'static, str>>) -> Self {
        Self {
            label: label.into(),
            icon: None,
            variant: MenuVariant::default(),
            enabled: true,
            check: None,
            shortcut: None,
            on_press: None,
        }
    }

    pub fn icon(mut self, icon: impl Into<Option<Icon>>) -> Self {
        self.icon = icon.into();
        self
    }

    pub fn variant(mut self, variant: MenuVariant) -> Self {
        self.variant = variant;
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }

    /// 오른쪽에 보이는 단축키 글. 키를 듣는 일은 앱이 한다.
    pub fn checkbox(mut self, checked: bool) -> Self {
        self.check = Some((checked, false));
        self
    }
    pub fn radio(mut self, selected: bool) -> Self {
        self.check = Some((selected, true));
        self
    }
    pub fn submenu(self, children: Vec<MenuEntry>) -> MenuEntry {
        MenuEntry::Submenu(self, children)
    }
    pub fn shortcut(mut self, shortcut: impl Into<Cow<'static, str>>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    /// 메뉴가 닫히면서 불린다.
    pub fn on_press(mut self, on_press: impl Into<EventHandler<()>>) -> Self {
        self.on_press = Some(on_press.into());
        self
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct DropdownMenu {
    trigger: Button,
    trigger_id: Option<AccessibilityId>,
    align: Align,
    items: Vec<MenuEntry>,
    key: DiffKey,
}

impl DropdownMenu {
    pub fn new() -> Self {
        Self::default()
    }

    /// 누르면 메뉴를 여는 버튼. 모양과 이름만 정해 주면 된다. 누름, 키, id, 조각 이름은 메뉴가 단다.
    pub fn trigger(mut self, trigger: Button) -> Self {
        self.trigger = trigger;
        self
    }

    /// 트리거의 id. 항목이 연 대화상자가 닫힌 뒤 포커스를 트리거로 돌려줄 때 쓴다.
    pub fn trigger_id(mut self, id: AccessibilityId) -> Self {
        self.trigger_id = Some(id);
        self
    }

    pub fn align(mut self, align: Align) -> Self {
        self.align = align;
        self
    }

    pub fn items(mut self, items: impl IntoIterator<Item = impl Into<MenuEntry>>) -> Self {
        self.items = items.into_iter().map(Into::into).collect();
        self
    }
}

impl KeyExt for DropdownMenu {
    fn key_mut(&mut self) -> &mut DiffKey {
        &mut self.key
    }
}

impl Component for DropdownMenu {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let own = use_a11y();
        let popup = use_popup(self.trigger_id.unwrap_or(own));
        let mut open = popup.open;
        let mut path = use_state(Vec::<usize>::new);
        use_side_effect(move || {
            if open.read().is_none() && !path.peek().is_empty() {
                path.set(Vec::new());
            }
        });
        // 마지막으로 트리거를 다룬 것이 키인가. 버튼의 `on_press`는 무엇으로 눌렀는지 알려 주지 않는다.
        let mut by_key = use_state(|| false);
        let mut anchor = popup.anchor;
        let trigger = self
            .trigger
            .clone()
            .slot("dropdown-menu-trigger")
            .a11y_id(popup.trigger)
            .has_popup(HasPopup::Menu)
            .expanded(open.read().is_some())
            // 마우스는 아래에서 누를 때 연다. 여기로는 키와 손가락과 낭독기의 누름이 온다.
            .on_press(move |()| {
                let start = if *by_key.peek() {
                    by_keyboard();
                    Start::First
                } else {
                    Start::Surface
                };
                open.set(Some(start));
            })
            .on_key(move |input: KeyInput| {
                by_key.set_if_modified(true);
                popup.arrow(&input.key, |at| at)
            })
            .on_sized(move |area: Area| anchor.set_if_modified(area));
        // 원본처럼 마우스는 누를 때 연다.
        // 잠긴 버튼을 누른 것도 여기까지 올라오므로 가려낸다.
        let presses = self.trigger == self.trigger.clone().enabled(true).soft_disabled(false);
        popup.close_when(!presses);
        let start = *popup.open.read();
        rect()
            .maybe(presses, |shell| {
                shell.on_pointer_down(move |event: Event<PointerEventData>| {
                    by_key.set_if_modified(false);
                    let mouse = matches!(event.data(), PointerEventData::Mouse(_));
                    if mouse && event.is_primary() {
                        open.set(Some(Start::Surface));
                    }
                })
            })
            .child(trigger)
            .maybe_child(start.map(|start| self.list(theme, popup, start, path)))
    }

    fn render_key(&self) -> DiffKey {
        self.key.clone().or(self.default_key())
    }
}

impl DropdownMenu {
    fn list(
        &self,
        theme: &Theme,
        popup: crate::popup_list::Popup,
        start: Start,
        mut path: State<Vec<usize>>,
    ) -> PopupList {
        let mut items = Vec::new();
        let mut entries = Vec::new();
        let mut actions = Vec::new();
        let mut rows = &self.items;
        for &pos in path.read().iter() {
            if let Some(MenuEntry::Submenu(_, nested)) = rows.get(pos) {
                rows = nested;
            } else {
                break;
            }
        }
        let mut open = popup.open;
        if !path.peek().is_empty() {
            let back = MenuItem::new("‹ 이전 메뉴").on_press(move |()| {
                path.write().pop();
                open.set(Some(Start::First));
            });
            items.push(look(theme, &back));
            actions.push(back.on_press.clone());
            entries.push(Entry::Item(0));
        }
        for (pos, entry) in rows.iter().enumerate() {
            match entry {
                MenuEntry::Submenu(parent, _) => {
                    let mut sub = look(theme, parent);
                    sub.slot = "dropdown-menu-sub-trigger";
                    sub.shortcut = Some("›".into());
                    entries.push(Entry::Item(items.len()));
                    items.push(sub);
                    actions.push(Some(EventHandler::new(move |()| {
                        path.write().push(pos);
                        open.set(Some(Start::Item(1)));
                    })));
                }
                MenuEntry::Item(item) => {
                    let line = Entry::Item(items.len());
                    items.push(look(theme, item));
                    actions.push(item.on_press.clone());
                    match entries.last_mut() {
                        Some(Entry::Group(_, inside)) => inside.push(line),
                        _ => entries.push(line),
                    }
                }
                MenuEntry::Label(name) => entries.push(Entry::Group(
                    name.clone(),
                    vec![Entry::Fixed(label(theme, name.clone()))],
                )),
                MenuEntry::Separator => entries.push(Entry::Fixed(separator(theme))),
            }
        }
        PopupList {
            level: path.peek().len(),
            popup,
            start,
            align: self.align,
            slot: if path.peek().is_empty() {
                "dropdown-menu-content"
            } else {
                "dropdown-menu-sub-content"
            },
            role: AccessibilityRole::Menu,
            named_by_trigger: true,
            min_width: space(32.),
            pad: space(1.),
            loops: true,
            items,
            entries,
            on_pick: EventHandler::new(move |at: usize| {
                if let Some(on_press) = &actions[at] {
                    on_press.call(());
                }
            }),
        }
    }
}

fn look(theme: &Theme, item: &MenuItem) -> ItemLook {
    let color = &theme.color;
    let (ink, lit) = match item.variant {
        MenuVariant::Default => (
            color.popover_foreground,
            (color.accent, color.accent_foreground),
        ),
        MenuVariant::Destructive => {
            let percent = if theme.is_dark() { 20. } else { 10. };
            (
                color.destructive,
                (fade(color.destructive, percent), color.destructive),
            )
        }
    };
    ItemLook {
        slot: match item.check {
            None => "dropdown-menu-item",
            Some((_, true)) => "dropdown-menu-radio-item",
            Some(_) => "dropdown-menu-checkbox-item",
        },
        role: match item.check {
            None => AccessibilityRole::MenuItem,
            Some((_, true)) => AccessibilityRole::MenuItemRadio,
            Some(_) => AccessibilityRole::MenuItemCheckBox,
        },
        label: item.label.clone(),
        icon: item.icon,
        shortcut: item.shortcut.clone(),
        selected: item.check.map(|(v, _)| v),
        enabled: item.enabled,
        ink,
        lit,
        inset_ring: false,
    }
}

fn label(theme: &Theme, name: Cow<'static, str>) -> Element {
    let words = text(
        theme,
        Step::Xs,
        Weight::Medium,
        theme.color.muted_foreground,
        name,
    );
    rect()
        .width(Size::fill())
        .padding(Gaps::new_symmetric(0., space(1.)))
        .child(
            slot(rect(), "dropdown-menu-label")
                .width(Size::fill())
                .padding(Gaps::new_symmetric(space(1.), space(1.5)))
                .child(words),
        )
        .into_element()
}

/// 면의 여백을 뚫고 양 끝까지 긋는다.
fn separator(theme: &Theme) -> Element {
    rect()
        .width(Size::fill())
        .padding(Gaps::new_symmetric(space(1.), 0.))
        .child(
            slot(rect(), "dropdown-menu-separator")
                .a11y_role(AccessibilityRole::Splitter)
                .width(Size::fill())
                .height(Size::px(line::HAIRLINE))
                .background(theme.color.border),
        )
        .into_element()
}

/// 고른 항목을 부모가 보관한다. 선택 후 변경 요청을 값 ID로 돌려준다.
pub fn radio_group(
    name: impl Into<Cow<'static, str>>,
    options: Vec<(String, String)>,
    selected: &str,
    change: EventHandler<String>,
) -> Vec<MenuEntry> {
    let mut rows = vec![MenuEntry::Label(name.into())];
    rows.extend(options.into_iter().map(|(id, label)| {
        let change = change.clone();
        MenuItem::new(label)
            .radio(id == selected)
            .on_press(move |()| change.call(id.clone()))
            .into()
    }));
    rows
}
