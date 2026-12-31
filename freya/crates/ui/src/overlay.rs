//! 겹침 면. 메뉴, 고르기 목록, 대화상자가 창 위에 뜨는 일을 맡는다.
//!
//! - 자리: 트리거 아래나 위, 또는 창 가운데.
//! - 닫기: Esc, 면 바깥 누름. 면 안의 빈 곳을 눌러도, 안에서 눌러 밖에서 떼어도 닫히지 않는다.
//! - 포커스: 열리면 안으로, 닫히면 `return_to`로. 안에서는 `FocusGroup` 안에서만 돈다.
//! - 키는 면의 `on_key_down`과 전역 `on_global_key_down` 두 길로 받는다.
//!   안의 버튼이 눌린 뒤 잠기면 포커스가 뿌리로 가고 그때는 전역 길만 듣기 때문이다.
use std::{cell::RefCell, rc::Rc};

use freya::prelude::*;
use tokens::{POINTER_SHIELD, space};

use crate::{
    key::{KeyInput, KeyPass},
    parts::scroller::{reveal, step},
    popup_list::by_keyboard,
    slot::slot,
    tab_order::use_provide_tab_order,
};

/// 겹침 면 안의 포커스 묶음. 안의 포커스 받는 조각은 `use_focus_group`으로 받아 `in_group`으로 단다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct FocusGroup(pub AccessibilityId);

/// 가장 가까운 겹침 면의 묶음. 겹침 면 밖이면 없다.
pub fn use_focus_group() -> Option<FocusGroup> {
    use_try_consume::<FocusGroup>()
}

/// 묶음이 있으면 그 묶음에 넣는다. 묶음 안의 조각은 전역 Tab 순서에서 빠진다.
/// 겹침 면의 Tab이 닿게 하려면 `tab_order::use_tab_stop`도 부른다.
pub fn in_group<T: AccessibilityExt>(element: T, group: Option<FocusGroup>) -> T {
    match group {
        Some(FocusGroup(id)) => element.a11y_member_of(id),
        None => element,
    }
}

/// 트리거의 어느 쪽 끝에 맞출지.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Align {
    #[default]
    Start,
    Center,
    End,
}

/// 트리거에 딸린 면이 창의 변에서 떨어지는 거리. 원본(Base UI)의 `collisionPadding`이다.
pub const WINDOW_MARGIN: f32 = space(1.25);

/// 면의 자리.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Placement {
    /// 트리거의 아래. 아래가 모자라고 위가 더 넓으면 위에 놓는다.
    /// `anchor`는 트리거의 `on_sized`가 준 창 기준 상자(`visible_area`)다. `area`에는 바깥 여백이 들어 있다.
    Anchored {
        anchor: Area,
        align: Align,
        gap: f32,
    },
    /// 창 가운데.
    Centered,
}

impl Placement {
    /// 창 안에서 면의 왼쪽 위 자리.
    pub fn resolve(self, window: Size2D, surface: Size2D) -> (f32, f32) {
        match self {
            Placement::Centered => (
                (window.width - surface.width) / 2.,
                (window.height - surface.height) / 2.,
            ),
            Placement::Anchored { anchor, align, gap } => {
                let right = window.width - surface.width - WINDOW_MARGIN;
                let fits = |x: &f32| *x >= WINDOW_MARGIN && *x <= right;
                let (start, end) = (anchor.min_x(), anchor.max_x() - surface.width);
                // 맞춘 쪽이 창을 넘으면 반대쪽 끝에 맞춰 보고, 그래도 넘으면 창 안으로 민다.
                let x = match align {
                    Align::Start if !fits(&start) && fits(&end) => end,
                    Align::End if !fits(&end) && fits(&start) => start,
                    Align::Start => start,
                    Align::Center => anchor.center().x - surface.width / 2.,
                    Align::End => end,
                };
                let below = window.height - anchor.max_y() - gap - WINDOW_MARGIN;
                let above = anchor.min_y() - gap - WINDOW_MARGIN;
                let y = if surface.height > below && above > below {
                    (anchor.min_y() - gap - surface.height).max(0.)
                } else {
                    anchor.max_y() + gap
                };
                (x.min(right).max(WINDOW_MARGIN), y)
            }
        }
    }
}

/// Tab을 눌렀을 때.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum TabKey {
    /// 면을 닫는다(메뉴, 고르기 목록).
    #[default]
    Close,
    /// 면 안에서만 돈다(대화상자).
    Cycle,
}

#[derive(Clone, Copy, PartialEq)]
pub(crate) enum Vertical {
    Center,
    Third,
    Bottom,
}

/// 열려 있는 동안 그리는 겹침 면. 닫히면 부모가 그리지 않는다.
#[derive(PartialEq)]
pub struct Overlay {
    placement: Placement,
    vertical: Vertical,
    child: Element,
    on_close: EventHandler<()>,
    return_to: Option<AccessibilityId>,
    on_key: Option<Callback<KeyInput, KeyPass>>,
    tab: TabKey,
    focus_first: bool,
    backdrop: Option<(&'static str, Color)>,
    modal: bool,
}

impl Overlay {
    /// `child`는 모양과 역할을 가진 면이다. `on_close`에서 부모가 닫는다.
    pub fn new(
        placement: Placement,
        on_close: impl Into<EventHandler<()>>,
        child: impl IntoElement,
    ) -> Self {
        Self {
            placement,
            vertical: Vertical::Center,
            child: child.into_element(),
            on_close: on_close.into(),
            return_to: None,
            on_key: None,
            tab: TabKey::Close,
            focus_first: false,
            backdrop: None,
            modal: false,
        }
    }

    pub(crate) fn vertical(mut self, vertical: Vertical) -> Self {
        self.vertical = vertical;
        self
    }

    /// 닫힌 뒤 포커스를 돌려받을 요소. 어떻게 닫혔든 돌려준다.
    pub fn return_to(mut self, id: AccessibilityId) -> Self {
        self.return_to = Some(id);
        self
    }

    /// Esc, Tab, 화살표보다 먼저 묻는다. 항목 사이를 옮기는 일은 여기서 한다.
    pub fn on_key(mut self, on_key: impl Into<Callback<KeyInput, KeyPass>>) -> Self {
        self.on_key = Some(on_key.into());
        self
    }

    pub fn tab(mut self, tab: TabKey) -> Self {
        self.tab = tab;
        self
    }

    /// 열리면 안의 첫 조각에 포커스를 준다. 다른 조각이면 그 조각에 `a11y_auto_focus`를 준다.
    pub fn focus_first(mut self) -> Self {
        self.focus_first = true;
        self
    }

    /// 떠 있는 동안 `Page`를 낭독기에서 감춘다. 겹침 면이 `Page` 밖에 있을 때만 그렇다.
    pub fn modal(mut self) -> Self {
        self.modal = true;
        self
    }

    /// 면 뒤에 창 전체를 덮는 색을 깐다. 이름은 비교 도구가 쓰는 조각 이름이다.
    pub fn backdrop(mut self, name: &'static str, color: Color) -> Self {
        self.backdrop = Some((name, color));
        self
    }
}

/// 열려 있는 겹침 면들. 뒤의 것이 위에 있다. 뿌리 context에 하나를 두고 함께 쓴다.
#[derive(Clone)]
struct OpenOverlays {
    all: Rc<RefCell<Vec<AccessibilityId>>>,
    /// 뒤의 `Page`를 감추는 것들.
    hiding: State<Vec<AccessibilityId>>,
}

impl OpenOverlays {
    fn shared() -> Self {
        try_consume_root_context().unwrap_or_else(|| {
            // 뿌리 context는 창과 함께 살지만 만든 조각은 먼저 사라질 수 있어 조각에 매이지 않는 상태로 둔다.
            provide_root_context(Self {
                all: Rc::default(),
                hiding: State::create_global(Vec::new()),
            })
        })
    }

    fn is_top(&self, id: AccessibilityId) -> bool {
        self.all.borrow().last() == Some(&id)
    }
}

/// `Page` 안이라는 표시.
#[derive(Clone, Copy)]
struct InsidePage;

/// 모달인 겹침 면(대화상자)이 떠 있는 동안 낭독기에서 감출 화면. 창을 채운다.
///
/// 원본은 대화상자가 스스로 뒤를 감춘다. Freya의 조각은 자기 밖을 감출 수 없어 앱이 화면을 이것으로 싸고
/// 대화상자를 그 **옆**에 둔다. 감추면 안에 든 것까지 모두 감춰지므로, 안에 둔 대화상자는 뒤를 감추지 않는다.
#[derive(PartialEq)]
pub struct Page(Element);

impl Page {
    pub fn new(child: impl IntoElement) -> Self {
        Self(child.into_element())
    }
}

impl Component for Page {
    fn render(&self) -> impl IntoElement {
        use_provide_context(|| InsidePage);
        let overlays = use_hook(OpenOverlays::shared);
        let hidden = !overlays.hiding.read().is_empty();
        rect()
            .expanded()
            .maybe(hidden, |page| page.a11y_builder(|node| node.set_hidden()))
            .child(self.0.clone())
    }
}

/// 스크롤 상자를 미는 키. 겹침 면 밖으로 올라가면 뒤의 화면이 밀린다.
fn scrolls(key: &Key) -> bool {
    is_arrow(key)
        || matches!(
            key,
            Key::Named(NamedKey::PageUp | NamedKey::PageDown | NamedKey::Home | NamedKey::End)
        )
}

/// 겹침 면 안의 세로 스크롤 상자.
#[derive(Clone, Copy, PartialEq)]
pub(crate) struct Roll {
    pub scroll: ScrollController,
    /// 스크롤 상자의 자리와 크기.
    pub view: State<Option<Area>>,
    /// 안에 든 것의 높이.
    pub content: State<f32>,
    /// Tab이 눌려 있는 동안 그 앞의 스크롤 자리.
    before: State<Option<f32>>,
}

pub(crate) fn use_roll() -> Roll {
    let roll = Roll {
        scroll: use_scroll_controller(ScrollConfig::default),
        view: use_state(|| None),
        content: use_state(|| 0.),
        before: use_state(|| None),
    };
    // Tab으로 가려진 조각에 가면 `ScrollView`가 그것을 맨 위에 붙인다. 그리기 전에 Chrome처럼 가운데로 고친다.
    // 이때 포커스된 조각의 상자는 밀기 전의 것이다. `parts/scroller.rs`와 같은 일이다.
    let mut before = roll.before;
    use_side_effect(move || {
        let now = roll.scroll.position().y;
        let started = before.peek().filter(|started| *started != now);
        if let (Some(started), Some(distance)) = (started, roll.hidden_by()) {
            before.set(None);
            roll.shift(started - now - distance);
        }
    });
    roll
}

impl Roll {
    /// 끝을 넘지 않게 민다. 위로 가는 것이 양수다.
    pub fn shift(mut self, by: f32) {
        let Some(view) = *self.view.peek() else {
            return;
        };
        let lowest = (view.height() - *self.content.peek()).min(0.);
        let (_, y): (i32, i32) = self.scroll.into();
        let to = (y as f32 + by).clamp(lowest, 0.);
        // 소수는 덜 민 쪽으로 버린다. 브라우저의 `scrollTop`도 버림이다.
        self.scroll.scroll_to_y(to.ceil() as i32);
    }

    /// 포커스된 조각을 보이려면 밀 거리. 아래로 미는 것이 양수다.
    fn hidden_by(&self) -> Option<f32> {
        let view = (*self.view.peek())?;
        let window = Platform::get().current_window();
        let bounds = window.focused_accessibility_node.peek().bounds()?;
        let scale = *window.scale_factor.peek();
        let target = ((bounds.y0 / scale) as f32, (bounds.y1 / scale) as f32);
        Some(reveal((view.min_y(), view.max_y()), target))
    }

    /// 안의 조각들이 Tab으로 포커스를 받을 때 보이게 한다. 스크롤 상자를 담은 상자에 단다.
    /// 키는 `on_key_down`에서 따로 `tab_down`으로 넘긴다.
    pub fn follow_tab(mut self, element: Rect) -> Rect {
        element
            // 포커스가 뿌리에 있으면 이 길로만 온다.
            .on_global_key_down(move |event: Event<KeyboardEventData>| {
                self.tab_down(&event.key, event.modifiers);
            })
            // key up을 놓쳤어도 사람이 미는 것은 되돌리지 않는다. 휠은 안에 든 것이 `by_hand`로 알린다.
            .on_global_pointer_down(move |_| self.by_hand())
            .on_global_key_up(move |event: Event<KeyboardEventData>| {
                if event.key == Key::Named(NamedKey::Tab) {
                    self.before.set_if_modified(None);
                }
            })
            // 걸쳐 있으면 `ScrollView`는 그대로 둔다. 옮긴 뒤의 key up에서 마저 보인다.
            .on_key_up(move |event: Event<KeyboardEventData>| {
                if event.key == Key::Named(NamedKey::Tab)
                    && let Some(distance) = self.hidden_by()
                {
                    self.shift(-distance);
                }
            })
    }

    /// key down마다 부른다. 수식 키가 붙은 Tab(창 바꾸기)은 포커스를 옮기지 않고 key up도 오지 않을 수 있다.
    pub fn tab_down(mut self, key: &Key, modifiers: Modifiers) {
        let moves = (modifiers - Modifiers::SHIFT).is_empty();
        let tab = *key == Key::Named(NamedKey::Tab) && moves;
        self.before
            .set_if_modified(tab.then(|| self.scroll.position().y));
    }

    /// 사람이 직접 민다. 스크롤 상자가 휠을 막으므로 그 안에 든 것의 `on_wheel`에서 부른다.
    pub fn by_hand(mut self) {
        self.before.set_if_modified(None);
    }

    /// 미는 키면 민다. 거리는 Chrome을 따른다. Freya의 `ScrollView`는 Page 키로 다섯째 쪽만 민다.
    pub fn key(self, key: &Key, modifiers: Modifiers) -> bool {
        let view = self.view.peek().map_or(0., |view| view.height());
        let Some(distance) = step(key, view).filter(|_| modifiers.is_empty()) else {
            return false;
        };
        self.shift(-distance);
        true
    }
}

/// 누름이 시작된 자리.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Pressing {
    Nowhere,
    Inside,
    Outside,
}

/// Freya의 묶음 이동. `use_tab_stop`으로 적힌 조각이 하나도 없는 겹침 면에서만 쓴다.
/// 조각의 접근성 값이 바뀌면 차례가 뒤섞인다.
pub(crate) fn move_focus(forward: bool) {
    let movement = AccessibilityFocusMovement::InsideGroup;
    let strategy = if forward {
        AccessibilityFocusStrategy::Forward(movement)
    } else {
        AccessibilityFocusStrategy::Backward(movement)
    };
    Platform::get()
        .current_window()
        .send(UserEvent::FocusAccessibilityNode(strategy));
}

/// 포커스된 조각이 이 묶음에 들었는가.
fn focused_in(group: AccessibilityId) -> bool {
    let window = Platform::get().current_window();
    let node = window.focused_accessibility_node.peek();
    node.member_of() == Some(group)
}

pub(crate) fn is_arrow(key: &Key) -> bool {
    matches!(
        key,
        Key::Named(
            NamedKey::ArrowUp | NamedKey::ArrowDown | NamedKey::ArrowLeft | NamedKey::ArrowRight
        )
    )
}

impl Component for Overlay {
    fn render(&self) -> impl IntoElement {
        let surface = use_a11y();
        use_provide_context(|| FocusGroup(surface));
        let order = use_provide_tab_order();
        let mut size = use_state(|| None::<Size2D>);
        // 누르기 시작한 자리. 밖에서 누르고 밖에서 떼어야 닫는다.
        let mut pressing = use_state(|| Pressing::Nowhere);
        // 면에 포커스가 닿으면 이쪽으로 한 칸 옮긴다. 뿌리에서 안의 첫 조각이나 마지막 조각으로 갈 때 쓴다.
        let mut enter = use_state(|| None::<bool>);

        let mut go_inside = move |forward: bool| {
            enter.set(Some(forward));
            surface.request_focus();
        };
        let overlays = use_hook(|| {
            let mut overlays = OpenOverlays::shared();
            overlays.all.borrow_mut().push(surface);
            if self.modal && try_consume_context::<InsidePage>().is_none() {
                overlays.hiding.write().push(surface);
            }
            overlays
        });
        use_drop({
            let mut overlays = overlays.clone();
            move || {
                overlays.all.borrow_mut().retain(|id| *id != surface);
                if overlays.hiding.peek().contains(&surface) {
                    overlays.hiding.write().retain(|id| *id != surface);
                }
            }
        });

        let focus_first = self.focus_first;
        use_hook(move || {
            if focus_first {
                go_inside(true);
            }
        });
        use_side_effect({
            let order = order.clone();
            move || {
                let (pending, settled) = (*enter.read(), order.settled());
                if surface.is_focused()
                    && settled
                    && let Some(forward) = pending
                {
                    enter.set(None);
                    match order.end(forward) {
                        Some(id) => id.request_focus(),
                        None => move_focus(forward),
                    }
                }
            }
        });

        // 창이 먼저 사라졌을 수 있으므로 창을 다시 찾지 않고 처음 받은 것으로 보낸다.
        let return_to = self.return_to;
        let platform = use_hook(|| Platform::get().current_window());
        use_drop(move || {
            if let Some(id) = return_to {
                let strategy = AccessibilityFocusStrategy::Node(id);
                platform.send(UserEvent::FocusAccessibilityNode(strategy));
            }
        });

        // 두 길이 함께 쓰는 일. 처리했으면 참이다.
        let on_close = self.on_close.clone();
        let tab = self.tab;
        let handle = move |event: &KeyboardEventData, inside: bool| match &event.key {
            // 위에 다른 면이 있으면 그 면의 일이다.
            _ if !overlays.is_top(surface) => false,
            Key::Named(NamedKey::Escape) => {
                on_close.call(());
                true
            }
            Key::Named(NamedKey::Tab) => {
                let forward = !event.modifiers.contains(Modifiers::SHIFT);
                let focused = *Platform::get()
                    .current_window()
                    .focused_accessibility_id
                    .peek();
                // 적힌 조각이 있으면 자리의 차례로 간다. 포커스가 뿌리나 스크롤 상자로 갔으면 잃은 자리에서 이어 가고,
                // 면이 가졌으면 끝에서 시작한다.
                let target = match focused_in(surface) && !order.has(focused) {
                    true => order.end(forward),
                    false => order.beside(focused, forward),
                };
                match (tab, target) {
                    (TabKey::Close, _) => on_close.call(()),
                    (TabKey::Cycle, Some(id)) => {
                        by_keyboard();
                        id.request_focus();
                    }
                    (TabKey::Cycle, None) if inside && focused_in(surface) => move_focus(forward),
                    (TabKey::Cycle, None) => go_inside(forward),
                }
                true
            }
            _ => false,
        };

        let window = *Platform::get().current_window().root_size.read();
        let measured = size().unwrap_or(Size2D::zero());
        let (x, center) = self.placement.resolve(window, measured);
        let bottom = (window.height - measured.height - space(4.)).max(0.);
        let y = match self.vertical {
            Vertical::Center => center,
            Vertical::Third => (window.height / 3.).min(bottom),
            Vertical::Bottom => bottom,
        };
        // 창 가운데나 소수 폭의 트리거에 맞추면 자리가 픽셀 사이에 걸려 1px 선이 번진다. 화면의 픽셀에 맞춘다.
        let scale = *Platform::get().current_window().scale_factor.read() as f32;
        let snap = |at: f32| (at * scale).round() / scale;
        let (x, y) = (snap(x), snap(y));
        let on_key = self.on_key.clone();
        let mut handle_inside = handle.clone();
        let mut handle_global = handle;
        let close_outside = self.on_close.clone();

        let panel = rect()
            .a11y_id(surface)
            .a11y_member_of(surface)
            .position(Position::new_global().top(y).left(x))
            // 크기를 알기 전의 한 프레임은 자리가 틀리므로 보이지 않게 한다.
            .opacity(if size().is_some() { 1. } else { 0. })
            .on_sized(move |event: Event<SizedEventData>| {
                size.set_if_modified(Some(event.area.size));
            })
            .on_pointer_down(move |_| pressing.set(Pressing::Inside))
            // 안의 빈 곳을 눌러도 닫히지 않게 바깥 층까지 보내지 않는다.
            .on_pointer_press(|event: Event<PointerEventData>| event.stop_propagation())
            .on_key_down(move |event: Event<KeyboardEventData>| {
                let answer = on_key
                    .as_ref()
                    .map_or(KeyPass::Pass, |ask| ask.call(KeyInput::from(event.data())));
                if answer == KeyPass::Stop
                    || handle_inside(event.data(), true)
                    || is_arrow(&event.key)
                {
                    event.prevent_default();
                    event.stop_propagation();
                } else if scrolls(&event.key) {
                    event.stop_propagation();
                }
            })
            .on_global_key_down(move |event: Event<KeyboardEventData>| {
                if handle_global(event.data(), false) {
                    event.prevent_default();
                }
            })
            .child(self.child.clone());

        rect()
            .position(Position::new_global().top(0.).left(0.))
            .layer(Layer::Overlay)
            .width(Size::window_percent(100.))
            .height(Size::window_percent(100.))
            // 뒤의 화면이 올려지거나 눌리거나 밀리지 않게 한다. 바탕이 뒤에 있는 것을 막고,
            // 아래의 부름들이 나무에서 위에 있는 것(면을 품은 상자, 스크롤 상자)으로 올라가는 것을 막는다.
            // 움직임(move)만은 Freya가 위의 것 모두에게 따로 보내 막을 수 없다. React의 포털도 그렇다.
            .background(POINTER_SHIELD)
            .map(self.backdrop, |cover, (name, color)| {
                slot(cover.background(color), name)
            })
            .on_pointer_down(move |event: Event<PointerEventData>| {
                event.stop_propagation();
                // 안에서 눌렀으면 면이 먼저 들었다.
                pressing.set(match pressing() {
                    Pressing::Inside => Pressing::Nowhere,
                    _ => Pressing::Outside,
                });
            })
            .on_pointer_enter(|event: Event<PointerEventData>| event.stop_propagation())
            .on_pointer_over(|event: Event<PointerEventData>| event.stop_propagation())
            .on_mouse_down(|event: Event<MouseEventData>| event.stop_propagation())
            .on_mouse_up(|event: Event<MouseEventData>| event.stop_propagation())
            .on_wheel(|event: Event<WheelEventData>| event.stop_propagation())
            .on_pointer_press(move |event: Event<PointerEventData>| {
                event.stop_propagation();
                if pressing() == Pressing::Outside {
                    pressing.set(Pressing::Nowhere);
                    close_outside.call(());
                }
            })
            .child(panel)
    }
}
