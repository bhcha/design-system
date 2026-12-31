//! 세로로 스크롤하는 상자. 옆 메뉴와 설정의 본문이 쓴다.
//!
//! `ScrollView`가 하는 일 둘을 Chrome에 맞춘다.
//! - Tab으로 포커스를 받은 조각이 가려져 있으면 `ScrollView`는 그것을 상자의 맨 위로 민다.
//!   Chrome은 가운데로 민다. 걸쳐 있으면 `ScrollView`는 그대로 두고 Chrome은 마저 보인다.
//! - 화살표와 PageUp, PageDown이 미는 거리.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::space;

use crate::{
    focus_ring::{Clipped, focus_ring, shows_ring},
    overlay::{in_group, use_focus_group},
    slot::slot,
    still::use_still,
    tab_order::{TabRegion, use_optional_tab_stop},
};

#[derive(PartialEq)]
pub(crate) struct Scroller {
    slot: &'static str,
    /// 있으면 포커스를 받는 본문 구역이 되고 이 이름을 갖는다.
    region: Option<Cow<'static, str>>,
    scrollbar: bool,
    child: Element,
}

impl Scroller {
    pub fn new(slot: &'static str, child: impl IntoElement) -> Self {
        Self {
            slot,
            region: None,
            scrollbar: true,
            child: child.into_element(),
        }
    }

    pub fn region(mut self, name: Cow<'static, str>) -> Self {
        self.region = Some(name);
        self
    }

    pub fn scrollbar(mut self, scrollbar: bool) -> Self {
        self.scrollbar = scrollbar;
        self
    }
}

/// 키가 미는 거리. 아래로 미는 것이 양수다. Chrome의 값이고 끝을 넘는 것은 스크롤 상자가 막는다.
pub(crate) fn step(key: &Key, view: f32) -> Option<f32> {
    let Key::Named(key) = key else {
        return None;
    };
    let page = view * 7. / 8.;
    Some(match key {
        NamedKey::ArrowUp => -space(10.),
        NamedKey::ArrowDown => space(10.),
        NamedKey::PageUp => -page,
        NamedKey::PageDown => page,
        NamedKey::Home => f32::NEG_INFINITY,
        NamedKey::End => f32::INFINITY,
        _ => return None,
    })
}

/// 가려진 조각을 보이려면 얼마나 밀어야 하는가.
/// Chrome처럼 다 가려졌으면 가운데로, 걸쳤으면 가까운 끝으로 민다.
pub(crate) fn reveal(view: (f32, f32), target: (f32, f32)) -> f32 {
    let inside = target.0 >= view.0 && target.1 <= view.1;
    let hidden = target.1 <= view.0 || target.0 >= view.1;
    if inside {
        0.
    } else if hidden {
        (target.0 + target.1 - view.0 - view.1) / 2.
    } else if target.0 < view.0 {
        target.0 - view.0
    } else {
        target.1 - view.1
    }
}

impl Component for Scroller {
    fn render(&self) -> impl IntoElement {
        let id = use_a11y();
        let focus = use_focus(id);
        let mut scroll = use_scroll_controller(ScrollConfig::default);
        let mut view = use_state(Area::zero);
        // `use_drop`이나 콜백 안에서 부르면 창이 먼저 사라졌을 때 죽는다. 미리 받아 둔다.
        let window = use_hook(|| Platform::get().current_window());
        let still = use_still();
        let mut slide = move |distance: f32| {
            let to = scroll.position().y - distance;
            scroll.scroll_to_y(to.round() as i32);
        };
        let on_key_down = move |event: Event<KeyboardEventData>| {
            if !event.modifiers.is_empty() {
                return;
            }
            if let Some(distance) = step(&event.key, view.peek().height()) {
                slide(distance);
                event.prevent_default();
                event.stop_propagation();
            }
        };
        let focused = move || -> Option<(f32, f32)> {
            let bounds = window.focused_accessibility_node.peek().bounds()?;
            let scale = *window.scale_factor.peek();
            Some(((bounds.y0 / scale) as f32, (bounds.y1 / scale) as f32))
        };
        let edges = move || {
            let view = view.peek();
            (view.min_y(), view.max_y())
        };
        // Tab이 눌려 있는 동안 그 앞의 스크롤 자리.
        let mut before = use_state(|| None::<f32>);
        // 수식 키가 붙은 Tab(창 바꾸기)은 포커스를 옮기지 않고 key up도 오지 않을 수 있다.
        let on_global_key_down = move |event: Event<KeyboardEventData>| {
            let moves = (event.modifiers - Modifiers::SHIFT).is_empty();
            let tab = event.key == Key::Named(NamedKey::Tab) && moves;
            before.set_if_modified(tab.then(|| scroll.position().y));
        };
        let on_global_key_up = move |event: Event<KeyboardEventData>| {
            if event.key == Key::Named(NamedKey::Tab) {
                before.set(None);
            }
        };
        // `ScrollView`가 맨 위로 민 것을 그리기 전에 고친다. 이때 포커스된 조각의 상자는 밀기 전의 것이다.
        use_side_effect(move || {
            let now = scroll.position().y;
            let started = before.peek().filter(|started| *started != now);
            if let (Some(started), Some(target)) = (started, focused()) {
                before.set(None);
                slide(now - started + reveal(edges(), target));
            }
        });
        // 걸쳐 있는 조각. 옮긴 뒤의 key up은 새로 포커스를 받은 조각에서 올라오므로 이 상자 안의 것만 듣는다.
        // Freya는 key up을 듣는 조각에게만 그것을 보낸다. 듣지 않는 조각이면 올라오지 않는다(버튼, 스위치, 옆 메뉴의 행은 듣는다).
        let on_key_up = move |event: Event<KeyboardEventData>| {
            if event.key == Key::Named(NamedKey::Tab)
                && let Some(target) = focused()
            {
                slide(reveal(edges(), target));
            }
        };
        // 안에서 온 키는 `ScrollView`보다 먼저 받는다. 그쪽은 미는 거리가 다르다.
        let content = rect()
            .width(Size::fill())
            .on_key_down(on_key_down)
            // key up을 놓쳤어도 사람이 미는 것은 되돌리지 않는다. `ScrollView`가 휠을 막아 바깥에는 오지 않는다.
            // 포커스된 조각을 보이려고 Freya가 미는 휠은 `ScrollView`에 바로 가서 여기를 거치지 않는다.
            .on_wheel(move |_| before.set_if_modified(None))
            .child(Clipped(
                TabRegion {
                    id,
                    child: self.child.clone(),
                }
                .into_element(),
            ));
        // 이름이 있으면 포커스 테두리가 적는다. 없으면 포커스를 받지 않는 상자로 여기서 적는다.
        let mut unnamed = use_optional_tab_stop(self.region.is_none().then_some(id), false);
        let scroller = slot(rect(), self.slot)
            .expanded()
            .on_sized(move |event: Event<SizedEventData>| {
                view.set_if_modified(event.visible_area);
                unnamed.place(event.visible_area);
            })
            .on_key_up(on_key_up)
            .on_global_pointer_down(move |_| before.set_if_modified(None))
            .on_global_key_down(on_global_key_down)
            .on_global_key_up(on_global_key_up)
            .child(
                ScrollView::new_controlled(scroll)
                    .show_scrollbar(self.scrollbar && !still)
                    .child(content),
            );
        let Some(name) = self.region.clone() else {
            return scroller.into_element();
        };
        let region = scroller
            .a11y_id(id)
            .a11y_focusable(true)
            .a11y_role(AccessibilityRole::Main)
            .a11y_alt(name)
            .on_key_down(on_key_down);
        focus_ring(
            shows_ring(focus(), false),
            0.,
            in_group(region, use_focus_group()),
        )
        .tab_stop(id, true)
        .width(Size::fill())
        .height(Size::fill())
        .into_element()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reveals_like_the_browser() {
        let view = (10., 110.);
        assert_eq!(reveal(view, (10., 110.)), 0., "다 보인다");
        assert_eq!(reveal(view, (20., 40.)), 0.);
        assert_eq!(reveal(view, (200., 220.)), 150., "가려졌으면 가운데로");
        assert_eq!(reveal(view, (-40., -20.)), -90.);
        assert_eq!(reveal(view, (100., 130.)), 20., "걸쳤으면 가까운 끝으로");
        assert_eq!(reveal(view, (0., 30.)), -10.);
    }
}
