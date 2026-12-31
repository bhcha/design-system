//! 트리거에 딸려 뜨는 목록의 속. 메뉴와 고르기 칸이 함께 쓴다.
//!
//! 해부도: 면(`surface`) → `ScrollView` → 줄들. 누를 수 있는 줄은 `PopupItem`이다.
//!
//! - 가리킨 줄은 포커스된 줄이다. 포인터를 올리면 그 줄이, 벗어나면 면이 포커스를 받는다.
//! - 잠긴 줄에도 화살표로 닿는다. 고르지는 못한다. 원본이 그렇다.
//! - 가리킨 줄이 가려 있으면 딱 보일 만큼만 스크롤한다. Freya는 다 가린 줄만 맨 위로 올린다.
//! - Tab은 닫고 트리거 다음 조각으로, Shift+Tab은 닫고 트리거로 간다.
use std::{borrow::Cow, cell::RefCell, collections::HashMap, rc::Rc};

use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};

use crate::{
    face::floating,
    focus_ring::{RingSide, focus_ring, shows_ring},
    icon::{Icon, icon},
    key::{KeyInput, KeyPass, forget_press_origin, use_press_keys},
    overlay::{
        Align, FocusGroup, Overlay, Placement, Roll, WINDOW_MARGIN, in_group, use_focus_group,
        use_roll,
    },
    slot::slot,
    still::use_still,
    tab_order::use_tab_order,
    text::text,
};

/// 조각 이름.
type Name = &'static str;

/// 열렸을 때 포커스가 갈 자리.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Start {
    /// 면. 아무 줄도 가리키지 않는다.
    Surface,
    First,
    Last,
    Item(usize),
}

/// 키로 다루는 중이라고 창에 알린다. 창은 Tab에만 스스로 바꾸고 화살표와 Enter에는 바꾸지 않는다.
pub(crate) fn by_keyboard() {
    let mut mode = Platform::get().current_window().navigation_mode;
    mode.set_if_modified(NavigationMode::Keyboard);
}

/// 여는 조각이 들고 있는 상태. 트리거와 목록이 나눠 쓴다.
#[derive(Clone, Copy, PartialEq)]
pub(crate) struct Popup {
    pub trigger: AccessibilityId,
    /// 열려 있으면 시작 자리.
    pub open: State<Option<Start>>,
    pub anchor: State<Area>,
    /// Tab으로 닫았다. 트리거가 포커스를 돌려받으면 다음 조각으로 간다.
    onward: State<bool>,
}

pub(crate) fn use_popup(trigger: AccessibilityId) -> Popup {
    let popup = Popup {
        trigger,
        open: use_state(|| None),
        anchor: use_state(Area::zero),
        onward: use_state(|| false),
    };
    let group = use_focus_group();
    let order = use_tab_order();
    let mut onward = popup.onward;
    use_side_effect(move || {
        let back = trigger.is_focused();
        if *onward.read() && back {
            onward.set(false);
            if let Some(next) = order.as_ref().and_then(|order| order.beside(trigger, true)) {
                next.request_focus();
                return;
            }
            let movement = match group {
                Some(FocusGroup(_)) => AccessibilityFocusMovement::InsideGroup,
                None => AccessibilityFocusMovement::OutsideGroup,
            };
            Platform::get()
                .current_window()
                .send(UserEvent::FocusAccessibilityNode(
                    AccessibilityFocusStrategy::Forward(movement),
                ));
        }
    });
    popup
}

impl Popup {
    /// 트리거가 받은 화살표. 수식 키가 붙어도 연다. Enter와 빈칸은 버튼처럼 누르는 일이라 트리거가 맡는다.
    pub fn arrow(mut self, key: &Key, start: impl Fn(Start) -> Start) -> KeyPass {
        let at = match key {
            Key::Named(NamedKey::ArrowDown) => Start::First,
            Key::Named(NamedKey::ArrowUp) => Start::Last,
            _ => return KeyPass::Pass,
        };
        by_keyboard();
        self.open.set(Some(start(at)));
        KeyPass::Stop
    }

    /// 열린 동안 트리거가 잠기면 닫는다. 돌려받지 못할 포커스를 기다리던 Tab도 잊는다. 그릴 때마다 부르는 훅이다.
    pub fn close_when(mut self, locked: bool) {
        use_side_effect_with_deps(&locked, move |locked| {
            if *locked {
                self.open.set_if_modified(None);
                self.onward.set_if_modified(false);
            }
        });
    }
}

/// 목록의 줄 하나.
#[derive(Clone, PartialEq)]
pub(crate) struct ItemLook {
    pub slot: Name,
    pub role: AccessibilityRole,
    pub label: Cow<'static, str>,
    pub icon: Option<Icon>,
    pub shortcut: Option<Cow<'static, str>>,
    /// 고르기 목록의 항목이면 골랐는지.
    pub selected: Option<bool>,
    pub enabled: bool,
    pub ink: Color,
    /// 가리켰을 때의 면과 글.
    pub lit: (Color, Color),
    /// 포커스 테두리를 안으로 그린다.
    pub inset_ring: bool,
}

/// 목록에 든 것. 누를 수 없는 줄은 요소 그대로 받는다.
#[derive(Clone, PartialEq)]
pub(crate) enum Entry {
    Item(usize),
    Fixed(Element),
    /// 이름표가 붙은 묶음. 이름과 그 안의 것.
    Group(Cow<'static, str>, Vec<Entry>),
}

/// 떠 있는 목록. 열려 있는 동안만 그린다.
#[derive(Clone, PartialEq)]
pub(crate) struct PopupList {
    pub popup: Popup,
    pub level: usize,
    pub start: Start,
    pub align: Align,
    pub slot: Name,
    pub role: AccessibilityRole,
    /// 면의 이름을 트리거에서 받는다.
    pub named_by_trigger: bool,
    pub min_width: f32,
    /// 줄과 면 사이의 여백.
    pub pad: f32,
    /// 끝에서 반대쪽 끝으로 돈다.
    pub loops: bool,
    pub items: Vec<ItemLook>,
    pub entries: Vec<Entry>,
    pub on_pick: EventHandler<usize>,
}

/// 줄 사이를 옮기는 일.
#[derive(Clone, PartialEq)]
struct Walk {
    surface: AccessibilityId,
    items: Vec<AccessibilityId>,
    loops: bool,
    sight: Sight,
}

/// 줄과 스크롤 상자의 자리. 가리킨 줄이 보이게 민다.
#[derive(Clone, PartialEq)]
struct Sight {
    roll: Roll,
    lines: Rc<RefCell<HashMap<usize, Area>>>,
}

impl Sight {
    fn reveal(&self, at: usize) {
        let (Some(view), Some(line)) = (
            *self.roll.view.peek(),
            self.lines.borrow().get(&at).copied(),
        ) else {
            return;
        };
        let shift = if line.min_y() < view.min_y() {
            view.min_y() - line.min_y()
        } else {
            (view.max_y() - line.max_y()).min(0.)
        };
        self.roll.shift(shift.floor());
    }
}

impl Walk {
    fn go(&self, at: usize) {
        self.sight.reveal(at);
        self.items[at].request_focus();
    }

    /// 지금 가리킨 줄.
    fn current(&self) -> Option<usize> {
        let focused = *Platform::get()
            .current_window()
            .focused_accessibility_id
            .peek();
        self.items.iter().position(|id| *id == focused)
    }
}

/// 줄이 `count`개일 때 이 키로 갈 줄. 옮기는 키가 아니면 없다.
fn target(count: usize, loops: bool, key: &NamedKey, current: Option<usize>) -> Option<usize> {
    let last = count.checked_sub(1)?;
    let wrap = |inside: usize, over: usize| if loops { over } else { inside };
    match (key, current) {
        (NamedKey::Home, _) | (NamedKey::ArrowDown, None) => Some(0),
        (NamedKey::End, _) | (NamedKey::ArrowUp, None) => Some(last),
        (NamedKey::ArrowDown, Some(at)) if at >= last => Some(wrap(last, 0)),
        (NamedKey::ArrowDown, Some(at)) => Some(at + 1),
        (NamedKey::ArrowUp, Some(0)) => Some(wrap(0, last)),
        (NamedKey::ArrowUp, Some(at)) => Some(at - 1),
        _ => None,
    }
}

/// 여러 면이 같은 바깥 클릭 감지 영역을 쓴다. 키보드 포커스는 마지막 면만 관리한다.
#[derive(Clone, PartialEq)]
pub(crate) struct Cascade {
    pub list: PopupList,
    pub child: Option<(usize, Box<Self>)>,
    pub parent: Option<(AccessibilityId, Area)>,
    pub left: f32,
    pub back: Option<EventHandler<()>>,
    pub resume: EventHandler<usize>,
}

impl Component for Cascade {
    fn render_key(&self) -> DiffKey {
        let mut indices = Vec::new();
        let mut cursor = self;
        while let Some((at, next)) = &cursor.child {
            indices.push(*at);
            cursor = next;
        }
        DiffKey::from(&indices)
    }

    fn render(&self) -> impl IntoElement {
        self.list.render_panel(Some(self))
    }
}

impl Component for PopupList {
    // 하위 목록은 별도 포커스와 스크롤 범위를 갖는다.
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.level)
    }

    fn render(&self) -> impl IntoElement {
        self.render_panel(None)
    }
}

impl PopupList {
    fn render_panel(&self, cascade: Option<&Cascade>) -> Element {
        let child = cascade.and_then(|c| c.child.as_ref());
        let expanded = child.map(|(at, _)| *at);
        let parent = cascade.and_then(|c| c.parent);
        let parent_row = use_state(Area::zero);
        let theme = use_consume::<&'static Theme>();
        let still = use_still();
        let surface = use_a11y();
        // 지난번에 Tab으로 닫으며 남긴 것이 있으면 지운다. 트리거가 잠겨 있었으면 쓰이지 못했다.
        let mut onward = self.popup.onward;
        use_hook(move || onward.set_if_modified(false));
        // 줄마다의 id. 줄이 늘면 더하고 줄어도 버리지 않는다.
        let ids = use_hook(|| Rc::new(RefCell::new(Vec::<AccessibilityId>::new())));
        let known = ids.clone();
        let ids = {
            let mut ids = ids.borrow_mut();
            while ids.len() < self.items.len() {
                ids.push(AccessibilityId::new_unique());
            }
            ids[..self.items.len()].to_vec()
        };
        let sight = Sight {
            roll: use_roll(),
            lines: use_hook(Rc::default),
        };
        let walk = Walk {
            surface,
            items: ids,
            loops: self.loops,
            sight,
        };
        let begin = match self.start {
            Start::Surface => None,
            Start::First => Some(0),
            Start::Last => walk.items.len().checked_sub(1),
            Start::Item(at) => Some(at),
        };
        // 자리를 알아야 보이게 밀 수 있어 한 번 놓인 뒤에 간다.
        let mut started = use_state(|| false);
        use_side_effect({
            let walk = walk.clone();
            move || {
                if walk.sight.roll.view.read().is_none() || *started.peek() {
                    return;
                }
                started.set(true);
                if let Some(at) = expanded {
                    walk.sight.reveal(at);
                    return;
                }
                match begin.filter(|at| *at < walk.items.len()) {
                    Some(at) => walk.go(at),
                    None => surface.request_focus(),
                }
            }
        });

        // 가리킨 줄이 사라지면 포커스가 뿌리로 가고, 스크롤 막대를 끌면 스크롤 상자로 간다.
        // 둘 다 줄 사이를 옮기는 키가 듣지 않으므로 면으로 돌린다. 처음 닿기 전에는 기다린다.
        let mut arrived = false;
        use_side_effect(move || {
            let window = Platform::get().current_window();
            let focused = *window.focused_accessibility_id.read();
            let ours = focused == surface || known.borrow().contains(&focused);
            if ours {
                arrived = true;
            } else if arrived {
                surface.request_focus();
            }
        });

        let popup = self.popup;
        let mut open = popup.open;
        let enabled: Rc<[bool]> = self.items.iter().map(|item| item.enabled).collect();
        let on_pick = self.on_pick.clone();
        let pick = Callback::new(move |at: usize| {
            if enabled.get(at) == Some(&true) {
                open.set(None);
                on_pick.call(at);
            }
        });

        let nested = self.level > 0;
        let back = cascade.and_then(|c| c.back.clone());
        let branches = self
            .items
            .iter()
            .map(|it| it.slot == "dropdown-menu-sub-trigger")
            .collect::<Vec<_>>();
        let activate = pick.clone();
        let on_key = {
            let walk = walk.clone();
            Callback::new(move |input: KeyInput| {
                by_keyboard();
                if input.presses() {
                    // 줄이 `PressKeys`로 받는다. 여기까지 온 것은 아무 줄도 가리키지 않은 것이다.
                    return KeyPass::Stop;
                }
                let current = walk.current();
                let Key::Named(key) = &input.key else {
                    return KeyPass::Pass;
                };
                if nested && matches!(key, NamedKey::ArrowLeft | NamedKey::Escape) {
                    if let Some(back) = &back {
                        back.call(());
                    } else {
                        activate.call(0);
                    }
                    return KeyPass::Stop;
                }
                if *key == NamedKey::ArrowRight
                    && let Some(at) = current
                    && branches.get(at) == Some(&true)
                {
                    activate.call(at);
                    return KeyPass::Stop;
                }
                if let Some(target) = target(walk.items.len(), walk.loops, key, current) {
                    walk.go(target);
                    return KeyPass::Stop;
                }
                if matches!(key, NamedKey::PageUp | NamedKey::PageDown) {
                    walk.sight.roll.key(&input.key, input.modifiers);
                    return KeyPass::Stop;
                }
                if *key == NamedKey::Tab {
                    let command = Modifiers::CONTROL | Modifiers::ALT | Modifiers::META;
                    if input.modifiers.intersects(command) {
                        return KeyPass::Stop;
                    }
                    onward.set(!input.modifiers.contains(Modifiers::SHIFT));
                }
                KeyPass::Pass
            })
        };

        let anchor = *popup.anchor.read();
        let gap = space(1.);
        let window = *Platform::get().current_window().root_size.read();
        let room = (window.height - anchor.max_y()).max(anchor.min_y());
        let line = |at: usize| {
            let item = PopupItem {
                at,
                id: walk.items[at],
                surface: walk.surface,
                lines: walk.sight.lines.clone(),
                track: (expanded == Some(at)).then_some(parent_row),
                resume: cascade
                    .filter(|_| expanded.is_some())
                    .map(|c| c.resume.clone()),
                look: self.items[at].clone(),
                pick: pick.clone(),
                on_key: on_key.clone(),
            };
            self.padded(item)
        };
        let mut content = walk.sight.roll.content;
        let list = rect()
            .width(Size::fill())
            .on_sized(move |event: Event<SizedEventData>| {
                content.set_if_modified(event.area.height());
            })
            .padding(Gaps::new_symmetric(self.pad, 0.))
            .children(self.entries.iter().map(|entry| self.entry(entry, &line)));
        let roll = walk.sight.roll;
        let mut seen = roll.view;
        let limit = if parent.is_some() {
            (window.height - 2. * WINDOW_MARGIN).max(0.)
        } else {
            (room - gap - WINDOW_MARGIN).max(0.)
        };
        let arrows = self.role == AccessibilityRole::ListBox && (*content.read() > limit);
        let scroll_button = |up: bool| {
            let step = theme.control.sm;
            let (slot, title, glyph) = if up {
                ("select-scroll-up-button", "위로", "⌃")
            } else {
                ("select-scroll-down-button", "아래로", "⌄")
            };
            crate::button::Button::new()
                .slot(slot)
                .label(glyph)
                .a11y_label(title)
                .size(crate::button::ButtonSize::Xs)
                .variant(crate::button::ButtonVariant::Ghost)
                .on_press(move |()| roll.shift(if up { step } else { -step }))
        };
        let view = ScrollView::new_controlled(walk.sight.roll.scroll)
            .width(Size::fill())
            .height(Size::Inner)
            .max_height(Size::px(if arrows {
                (limit - theme.control.xs).max(0.)
            } else {
                limit
            }))
            .scroll_with_arrows(false)
            .show_scrollbar(!still)
            .on_sized(move |event: Event<SizedEventData>| seen.set_if_modified(Some(event.area)))
            .child(list);

        let trigger = parent.map_or(popup.trigger, |(id, _)| id);
        let (role, named) = (self.role, self.named_by_trigger);
        let panel = slot(
            floating(
                theme.color.popover,
                theme.color.border,
                theme.shadow.popover,
                theme.radius.container,
                rect(),
            ),
            self.slot,
        )
        .a11y_id(surface)
        .a11y_role(role)
        .a11y_builder(move |node| {
            if named {
                node.set_labelled_by([trigger]);
            }
        })
        .width(Size::px(anchor.width().max(self.min_width)))
        .overflow(Overflow::Clip)
        // 듣는 이가 없으면 면에 포커스가 있을 때 키가 겹침 면까지 올라가지 않는다.
        .on_key_down(|_| {})
        .child(view)
        // 막대의 시작점과 첫 항목은 위에 유지해 드래그 도중 위치가 바뀌지 않게 한다.
        .maybe(arrows, |r| {
            r.child(
                rect()
                    .horizontal()
                    .width(Size::fill())
                    .main_align(Alignment::Center)
                    .child(scroll_button(true))
                    .child(scroll_button(false)),
            )
        });

        let panel = if let Some((at, child)) = child {
            let area = *parent_row.read();
            rect()
                .child(panel)
                .maybe_child((area.width() > 0.).then(|| {
                    let mut next = (**child).clone();
                    next.parent = Some((walk.items[*at], area));
                    next
                }))
        } else {
            panel
        };
        if let (Some(cascade), Some((_, row))) = (cascade, parent) {
            let height = (*content.read()).min(limit);
            let top = (row.min_y() - self.pad)
                .min(window.height - WINDOW_MARGIN - height)
                .max(WINDOW_MARGIN);
            return rect()
                .position(Position::new_global().left(cascade.left).top(top))
                .on_key_down(move |event: Event<KeyboardEventData>| {
                    if on_key.call(KeyInput::from(event.data())) == KeyPass::Stop {
                        event.prevent_default();
                        event.stop_propagation();
                    }
                })
                .child(panel)
                .into_element();
        }

        Overlay::new(
            Placement::Anchored {
                anchor,
                align: self.align,
                gap,
            },
            move |()| open.set(None),
            panel,
        )
        .return_to(popup.trigger)
        .on_key(on_key)
        .into_element()
    }
}

impl PopupList {
    fn padded(&self, child: impl IntoElement) -> Element {
        rect()
            .width(Size::fill())
            .padding(Gaps::new_symmetric(0., self.pad))
            .child(child)
            .into_element()
    }

    fn entry(&self, entry: &Entry, line: &impl Fn(usize) -> Element) -> Element {
        match entry {
            Entry::Item(at) => line(*at),
            Entry::Fixed(element) => element.clone(),
            Entry::Group(name, entries) => rect()
                .width(Size::fill())
                .a11y_role(AccessibilityRole::Group)
                .a11y_alt(name.clone())
                .children(entries.iter().map(|entry| self.entry(entry, line)))
                .into_element(),
        }
    }
}

#[derive(Clone, PartialEq)]
struct PopupItem {
    at: usize,
    id: AccessibilityId,
    surface: AccessibilityId,
    lines: Rc<RefCell<HashMap<usize, Area>>>,
    track: Option<State<Area>>,
    resume: Option<EventHandler<usize>>,
    look: ItemLook,
    pick: Callback<usize, ()>,
    on_key: Callback<KeyInput, KeyPass>,
}

impl Component for PopupItem {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let (id, surface, at) = (self.id, self.surface, self.at);
        let focus = use_focus(id);
        // 버튼과 같은 규칙이다. Enter는 누를 때, 빈칸은 뗄 때 고르고 다른 조각에서 누른 채 넘어온 키는 듣지 않는다.
        let mut keys = use_press_keys(id);
        let look = &self.look;
        let expanded = self.track.is_some();
        let lit = focus().is_focused() || expanded;
        let (fill, ink) = match (lit, look.enabled) {
            (false, true) => (Color::TRANSPARENT, look.ink),
            (false, false) => (Color::TRANSPARENT, theme.color.mute),
            (true, true) => look.lit,
            (true, false) => (look.lit.0, theme.color.mute),
        };
        let faint = if lit {
            theme.color.accent_foreground
        } else {
            theme.color.muted_foreground
        };
        let choosing = look.selected.is_some();
        let label = text(theme, Step::Sm, Weight::Normal, ink, look.label.clone());
        let label = if choosing {
            // 고르기 목록의 글은 줄을 바꾸지 않고 면의 끝에서 잘린다. 면은 창보다 넓을 수 없다.
            label.max_lines(1).width(Size::window_percent(100.))
        } else {
            label.width(Size::fill())
        };
        let side = theme.control.icon;
        let check = (look.selected == Some(true)).then(|| {
            // 줄의 오른쪽 여백 안, 세로 가운데.
            rect()
                .position(
                    Position::new_absolute()
                        .top(0.)
                        .right(space(2.) - space(8.)),
                )
                .height(Size::fill())
                .main_align(Alignment::Center)
                .child(icon(Icon::Check, side, ink))
        });
        let shortcut = look.shortcut.clone().map(|keys| {
            slot(rect(), "dropdown-menu-shortcut")
                .child(text(theme, Step::Xs, Weight::Normal, faint, keys).max_lines(1))
        });
        let row = rect()
            .width(Size::fill())
            .horizontal()
            .content(Content::Flex)
            .cross_align(Alignment::Center)
            .spacing(space(1.5))
            .maybe_child(look.icon.map(|name| icon(name, side, ink)))
            .child(rect().width(Size::flex(1.)).child(label))
            .maybe_child(shortcut)
            .maybe_child(check);

        let name = match &look.shortcut {
            Some(keys) => Cow::Owned(format!("{} {keys}", look.label)),
            None => look.label.clone(),
        };
        let selected = look.selected;
        let menu_choice = matches!(
            look.role,
            AccessibilityRole::MenuItemRadio | AccessibilityRole::MenuItemCheckBox
        );
        let submenu = look.slot == "dropdown-menu-sub-trigger";
        let enabled = look.enabled;
        let radius = theme.radius.menu_item;
        let pick = self.pick.clone();
        let hover = use_hook(|| Rc::new(std::cell::Cell::new(0_u64)));
        let enter = hover.clone();
        let open_submenu = pick.clone();
        let (pick_down, pick_up) = (pick.clone(), pick.clone());
        let on_key = self.on_key.clone();
        let lines = self.lines.clone();
        let track = self.track;
        let resume = self.resume.clone();
        let sibling = resume.is_some();
        let item = slot(rect(), look.slot)
            .a11y_id(id)
            .a11y_role(look.role)
            .a11y_alt(name)
            .a11y_focusable(true)
            .a11y_enabled(enabled)
            .a11y_builder(move |node| {
                if let Some(selected) = selected {
                    if menu_choice {
                        node.set_toggled(if selected {
                            crate::accesskit::Toggled::True
                        } else {
                            crate::accesskit::Toggled::False
                        });
                    } else {
                        node.set_selected(selected);
                    }
                }
                if submenu {
                    node.set_has_popup(crate::accesskit::HasPopup::Menu);
                    node.set_expanded(expanded);
                }
            })
            .width(Size::fill())
            .on_sized(move |event: Event<SizedEventData>| {
                lines.borrow_mut().insert(at, event.area);
                if let Some(mut area) = track {
                    area.set_if_modified(event.area);
                }
            })
            .background(fill)
            .corner_radius(radius)
            .padding(Gaps::new(
                space(1.),
                if choosing { space(8.) } else { space(1.5) },
                space(1.),
                space(1.5),
            ))
            .maybe(enabled, |item| {
                item.on_press(move |_| pick.call(at))
                    .maybe(submenu && !expanded, |item| {
                        item.on_pointer_enter(move |event: Event<PointerEventData>| {
                            if !matches!(event.data(), PointerEventData::Mouse(_)) {
                                return;
                            }
                            // 지나가는 포인터로는 열지 않는다. 떠나거나 다른 줄에
                            // 포커스가 가면 예약했던 열기를 취소한다.
                            let ticket = enter.get();
                            let current = enter.clone();
                            let open = open_submenu.clone();
                            spawn(async move {
                                timer(std::time::Duration::from_millis(150)).await;
                                if current.get() == ticket && (sibling || id.is_focused()) {
                                    open.call(at);
                                }
                            });
                        })
                    })
                    .on_pointer_move(move |_| {
                        if let Some(resume) = &resume {
                            if !submenu {
                                resume.call(at);
                            }
                        } else {
                            id.request_focus();
                        }
                    })
                    .on_pointer_leave(move |_| {
                        hover.set(hover.get().wrapping_add(1));
                        if id.is_focused() {
                            surface.request_focus();
                        }
                    })
            })
            // `on_press`가 단 key down을 덮는다. 스크롤 상자가 Home과 End를 가져가기 전에 받는다.
            .on_key_down(move |event: Event<KeyboardEventData>| {
                let stroke = keys.stroke(event.data());
                if keys.down(event.data(), stroke) {
                    by_keyboard();
                    pick_down.call(at);
                }
                if on_key.call(KeyInput::from(event.data())) == KeyPass::Stop {
                    event.prevent_default();
                    event.stop_propagation();
                }
            })
            .on_key_up(move |event: Event<KeyboardEventData>| {
                if keys.up(event.data()) {
                    pick_up.call(at);
                }
            })
            .on_global_key_up(|event: Event<KeyboardEventData>| forget_press_origin(event.data()))
            .child(row);
        focus_ring(
            shows_ring(focus(), false),
            radius,
            in_group(item, use_focus_group()),
        )
        .side(if look.inset_ring {
            RingSide::Inside
        } else {
            RingSide::Outside
        })
        .clipped()
        .width(Size::fill())
    }

    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.at)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn walking() {
        use NamedKey::{ArrowDown, ArrowRight, ArrowUp, End, Home};
        for (key, from, stops, turns) in [
            (ArrowDown, None, 0, 0),
            (ArrowUp, None, 2, 2),
            (ArrowDown, Some(1), 2, 2),
            (ArrowDown, Some(2), 2, 0),
            (ArrowUp, Some(0), 0, 2),
            (Home, Some(2), 0, 0),
            (End, Some(0), 2, 2),
        ] {
            assert_eq!(target(3, false, &key, from), Some(stops));
            assert_eq!(target(3, true, &key, from), Some(turns));
        }
        assert_eq!(target(3, true, &ArrowRight, Some(0)), None);
        assert_eq!(target(0, true, &ArrowDown, None), None);
    }
}
