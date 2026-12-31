//! 탐색용 링크, 탭, 펼침 행이 공유하는 키보드와 포커스 처리.
use super::*;
use crate::{
    focus_ring::{RingSide, focus_ring, shows_ring},
    key::{forget_press_origin, use_press_keys, use_tab_from_here},
    overlay::{in_group, use_focus_group},
};
use std::{cell::RefCell, collections::HashMap, rc::Rc};

/// 목록의 길이가 바뀌어도 훅 개수와 남은 항목의 ID를 유지한다.
pub(super) fn use_ids<'a>(keys: impl IntoIterator<Item = &'a str>) -> Vec<AccessibilityId> {
    let ids = use_hook(|| Rc::new(RefCell::new(HashMap::<String, AccessibilityId>::new())));
    let mut known = ids.borrow_mut();
    let keys: Vec<_> = keys.into_iter().collect();
    let live: std::collections::HashSet<_> = keys.iter().copied().collect();
    known.retain(|key, _| live.contains(key.as_str()));
    keys.into_iter()
        .map(|k| {
            *known
                .entry(k.to_owned())
                .or_insert_with(AccessibilityId::new_unique)
        })
        .collect()
}

pub(super) fn next(
    key: &Key,
    current: usize,
    enabled: &[bool],
    vertical: bool,
    wrap: bool,
) -> Option<usize> {
    let len = enabled.len();
    if len == 0 {
        return None;
    }
    let backwards = match key {
        Key::Named(NamedKey::Home) => return enabled.iter().position(|ok| *ok),
        Key::Named(NamedKey::End) => return enabled.iter().rposition(|ok| *ok),
        Key::Named(NamedKey::ArrowLeft) if !vertical => true,
        Key::Named(NamedKey::ArrowRight) if !vertical => false,
        Key::Named(NamedKey::ArrowUp) if vertical => true,
        Key::Named(NamedKey::ArrowDown) if vertical => false,
        _ => return None,
    };
    let mut i = current.min(len - 1);
    for _ in 0..len {
        i = match (backwards, i) {
            (true, 0) if wrap => len - 1,
            (true, 0) => return None,
            (true, _) => i - 1,
            (false, p) if p + 1 < len => i + 1,
            (false, _) if wrap => 0,
            _ => return None,
        };
        if enabled[i] {
            return Some(i);
        }
    }
    None
}

/// 선택 또는 이동 가능한 행. 별도의 tab stop을 두지 않는 목록에서도 클릭으로는 조작할 수 있다.
#[derive(PartialEq, Clone)]
pub(super) struct Action {
    name: &'static str,
    label: String,
    id: Option<AccessibilityId>,
    role: AccessibilityRole,
    enabled: bool,
    tabstop: bool,
    expanded: Option<bool>,
    selected: Option<bool>,
    on_press: EventHandler<()>,
    on_key: Option<Callback<KeyInput, KeyPass>>,
    content: Element,
    width: Size,
    active: bool,
    hover: bool,
    radius: Option<f32>,
    ring_side: RingSide,
}

impl Action {
    pub(super) fn new(
        name: &'static str,
        label: impl Into<String>,
        content: impl IntoElement,
        on_press: impl Into<EventHandler<()>>,
    ) -> Self {
        Self {
            name,
            label: label.into(),
            role: AccessibilityRole::Button,
            id: None,
            enabled: true,
            tabstop: true,
            expanded: None,
            selected: None,
            on_press: on_press.into(),
            on_key: None,
            content: content.into_element(),
            width: Size::Inner,
            active: false,
            hover: true,
            radius: None,
            ring_side: RingSide::Inside,
        }
    }
    pub(super) fn id(mut self, id: AccessibilityId) -> Self {
        self.id = Some(id);
        self
    }
    pub(super) fn role(mut self, role: AccessibilityRole) -> Self {
        self.role = role;
        self
    }
    pub(super) fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }
    pub(super) fn tabstop(mut self, enabled: bool) -> Self {
        self.tabstop = enabled;
        self
    }
    pub(super) fn expanded(mut self, open: bool) -> Self {
        self.expanded = Some(open);
        self
    }
    pub(super) fn selected(mut self, active: bool) -> Self {
        self.selected = Some(active);
        self
    }
    pub(super) fn highlight(mut self, active: bool) -> Self {
        self.active = active;
        self
    }
    pub(super) fn plain(mut self) -> Self {
        self.hover = false;
        self
    }
    pub(super) fn width(mut self, size: Size) -> Self {
        self.width = size;
        self
    }
    pub(super) fn outside_ring(mut self) -> Self {
        self.ring_side = RingSide::Outside;
        self
    }
    pub(super) fn radius(mut self, radius: f32) -> Self {
        self.radius = Some(radius);
        self
    }
    pub(super) fn on_key(mut self, listener: impl Into<Callback<KeyInput, KeyPass>>) -> Self {
        self.on_key = Some(listener.into());
        self
    }
}
impl Component for Action {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let own = use_a11y();
        let id = self.id.unwrap_or(own);
        let focus = use_focus(id);
        let mut hover = use_state(|| false);
        // Base UI의 Tab은 비활성 항목도 방향키로 읽을 수 있으나 선택할 수는 없다.
        let enabled = self.enabled;
        let keyboard = enabled || self.role == AccessibilityRole::Tab;
        let tabstop = keyboard && self.tabstop;
        let lock = use_tab_from_here(id, tabstop);
        let mut keys = use_press_keys(id);
        let radius = self.radius.unwrap_or(t.radius.sm);
        let bg = if self.active {
            t.color.selected
        } else if self.hover && self.enabled && (hover() || keys.armed()) {
            t.color.accent
        } else {
            Color::TRANSPARENT
        };
        let press = self.on_press.clone();
        let (down, up) = (press.clone(), press.clone());
        let on_key = self.on_key.clone();
        let (expanded, selected, role) = (self.expanded, self.selected, self.role);
        let target = slot(rect(), self.name)
            .background(bg)
            .corner_radius(radius)
            .width(if self.width == Size::Inner {
                Size::Inner
            } else {
                Size::fill()
            })
            .a11y_id(id)
            .a11y_focusable(tabstop || lock.stepping())
            .a11y_enabled(self.enabled)
            .a11y_role(role)
            .a11y_alt(self.label.clone())
            .a11y_builder(move |n| {
                if let Some(v) = expanded {
                    n.set_expanded(v);
                }
                if let Some(v) = selected {
                    if role == AccessibilityRole::Link {
                        if v {
                            n.set_aria_current(accesskit::AriaCurrent::Page);
                        }
                    } else {
                        n.set_selected(v);
                    }
                }
            })
            .maybe(self.enabled, |r| {
                r.cursor(CursorIcon::Pointer)
                    .on_pointer_enter(move |_| hover.set_if_modified(true))
                    .on_pointer_leave(move |_| hover.set_if_modified(false))
                    .on_pointer_down(move |_| {
                        if tabstop {
                            id.request_focus()
                        }
                    })
                    .on_press(move |_| press.call(()))
            })
            .maybe(keyboard, |r| {
                r.on_key_down(move |e: Event<KeyboardEventData>| {
                    let stroke = keys.stroke(e.data());
                    let input = KeyInput {
                        repeat: stroke.repeat,
                        ..KeyInput::from(e.data())
                    };
                    if on_key
                        .as_ref()
                        .is_some_and(|cb| cb.call(input.clone()) == KeyPass::Stop)
                    {
                        e.prevent_default();
                        e.stop_propagation();
                    } else if enabled
                        && input.presses()
                        && !(role == AccessibilityRole::Link
                            && input.key != Key::Named(NamedKey::Enter))
                    {
                        e.stop_propagation();
                        if !crate::button::is_command_enter(e.data()) && keys.down(e.data(), stroke)
                        {
                            down.call(());
                        }
                    }
                })
                .on_key_up(move |e: Event<KeyboardEventData>| {
                    if keys.up(e.data()) && enabled {
                        up.call(())
                    }
                })
                .on_global_key_up(|e: Event<KeyboardEventData>| forget_press_origin(e.data()))
            })
            .child(self.content.clone());
        focus_ring(
            tabstop && shows_ring(focus(), false),
            radius,
            in_group(lock.listen(target), use_focus_group()),
        )
        .width(self.width.clone())
        .side(self.ring_side)
        .tab_stop(id, tabstop)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn arrows_skip_disabled_controls_and_respect_orientation() {
        let enabled = [true, false, true];
        assert_eq!(
            next(&Key::Named(NamedKey::ArrowRight), 0, &enabled, false, true),
            Some(2)
        );
        assert_eq!(
            next(&Key::Named(NamedKey::ArrowRight), 2, &enabled, false, true),
            Some(0)
        );
        assert_eq!(
            next(&Key::Named(NamedKey::ArrowRight), 2, &enabled, false, false),
            None
        );
        assert_eq!(
            next(&Key::Named(NamedKey::ArrowRight), 0, &enabled, true, true),
            None
        );
        assert_eq!(
            next(&Key::Named(NamedKey::Home), 0, &[false, false], true, true),
            None
        );
        assert_eq!(
            next(&Key::Named(NamedKey::ArrowUp), 0, &[], true, true),
            None
        );
    }
}
