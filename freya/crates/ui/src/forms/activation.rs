//! 공통 포커스와 활성화. 화면마다 별도로 키 처리기를 만들지 않는다.
use super::*;
use std::{cell::RefCell, collections::BTreeMap, rc::Rc};

pub(super) struct Press {
    pub id: AccessibilityId,
    pub role: Role,
    pub label: String,
    pub enabled: bool,
    pub tab_stop: bool,
    pub read_only: bool,
    pub radius: f32,
    pub on_key: Option<Callback<KeyInput, KeyPass>>,
}

impl Press {
    pub fn new(id: AccessibilityId, role: Role, label: impl Into<String>, radius: f32) -> Self {
        Self {
            id,
            role,
            label: label.into(),
            radius,
            enabled: true,
            tab_stop: true,
            read_only: false,
            on_key: None,
        }
    }

    /// 각 컴포넌트 본문에서 한 번만 호출한다.
    pub fn use_control(self, rect: Rect, action: impl Fn() + Clone + 'static) -> FocusRing {
        let Self {
            id,
            role,
            label,
            enabled,
            tab_stop,
            read_only,
            radius,
            on_key,
        } = self;
        let focus = use_focus(id);
        let mut keys = use_press_keys(id);
        let space_action = action.clone();
        let enter_action = action.clone();
        let control = rect
            .a11y_id(id)
            .a11y_role(role)
            .a11y_alt(label)
            // Unknown은 ID로 포커스를 받을 수 있지만 Tab 차례에서는 빠진다.
            .a11y_focusable(if !enabled {
                Focusable::Disabled
            } else if tab_stop {
                Focusable::Enabled
            } else {
                Focusable::Unknown
            })
            .maybe(!enabled, |r| r.a11y_enabled(false))
            .maybe(read_only, |r| r.a11y_builder(|node| node.set_read_only()))
            .maybe(!enabled, |r| r.cursor(CursorIcon::NotAllowed))
            .maybe(enabled, |r| {
                r.on_pointer_down(move |_| id.request_focus())
                    .on_press(move |_: Event<PressEventData>| {
                        if !read_only {
                            action();
                        }
                    })
                    .on_key_down(move |e: Event<KeyboardEventData>| {
                        let stroke = keys.stroke(e.data());
                        let key = KeyInput {
                            repeat: stroke.repeat,
                            ..KeyInput::from(e.data())
                        };
                        if on_key
                            .as_ref()
                            .is_some_and(|callback| callback.call(key) == KeyPass::Stop)
                        {
                            e.stop_propagation();
                            e.prevent_default();
                            return;
                        }
                        if read_only {
                            return;
                        }
                        if role == Role::Link && e.key != Key::Named(NamedKey::Enter) {
                            return;
                        }
                        if role == Role::CheckBox && e.key == Key::Named(NamedKey::Enter) {
                            return;
                        }
                        if keys.down(e.data(), stroke) {
                            enter_action();
                        }
                    })
                    .on_global_key_up(|e: Event<KeyboardEventData>| forget_press_origin(e.data()))
                    .on_key_up(move |e: Event<KeyboardEventData>| {
                        if keys.up(e.data()) && !read_only {
                            space_action();
                        }
                    })
            });
        focus_ring(
            enabled && shows_ring(focus(), false),
            radius,
            in_group(control, use_focus_group()),
        )
        .tab_stop(id, enabled && tab_stop)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum Orientation {
    #[default]
    Vertical,
    Horizontal,
    Both,
}

/// 선택과 방향키 이동을 분리한다. 링크 목록에서는 이동만 하고, 라디오에서만 선택을 겸한다.
#[derive(Clone, PartialEq)]
pub struct RovingFocus {
    pub direction: Orientation,
    pub wrap: bool,
    pub items: Vec<(String, AccessibilityId)>,
}
impl RovingFocus {
    /// `enabled`에는 사용 가능한 고유 키만 넣는다. 정렬 변경에도 같은 키는 같은 접근성 id를 받는다.
    pub fn use_items(direction: Orientation, enabled: impl IntoIterator<Item = String>) -> Self {
        let ids = use_hook(|| Rc::new(RefCell::new(BTreeMap::<String, AccessibilityId>::new())));
        let mut ids = ids.borrow_mut();
        let items: Vec<_> = enabled
            .into_iter()
            .map(|key| {
                let id = *ids
                    .entry(key.clone())
                    .or_insert_with(AccessibilityId::new_unique);
                (key, id)
            })
            .collect();
        ids.retain(|key, _| items.iter().any(|(k, _)| k == key));
        Self {
            direction,
            wrap: true,
            items,
        }
    }

    pub fn target(&self, key: &Key, at: usize) -> Option<usize> {
        let last = self.items.len().checked_sub(1)?;
        if at > last {
            return None;
        }
        let Key::Named(name) = key else { return None };
        let next = match name {
            NamedKey::Home => return Some(0),
            NamedKey::End => return Some(last),
            NamedKey::ArrowLeft | NamedKey::ArrowRight
                if self.direction != Orientation::Vertical =>
            {
                *name == NamedKey::ArrowRight
            }
            NamedKey::ArrowUp | NamedKey::ArrowDown
                if self.direction != Orientation::Horizontal =>
            {
                *name == NamedKey::ArrowDown
            }
            _ => return None,
        };
        match (next, at) {
            (true, n) if n == last => self.wrap.then_some(0),
            (false, 0) => self.wrap.then_some(last),
            (true, n) => Some(n + 1),
            (false, n) => Some(n - 1),
        }
    }

    pub fn id(&self, key: &str) -> Option<AccessibilityId> {
        self.items.iter().find(|(k, _)| k == key).map(|(_, id)| *id)
    }

    /// 묶음 안에서는 현재 포커스, 밖에서는 선택 또는 첫 번째 가능한 항목으로 돌아온다.
    pub fn tab_stop(&self, preferred: Option<&str>) -> Option<AccessibilityId> {
        self.items
            .iter()
            .find(|(_, id)| id.is_focused())
            .map(|(_, id)| *id)
            .or_else(|| preferred.and_then(|key| self.id(key)))
            .or_else(|| self.items.first().map(|(_, id)| *id))
    }

    pub fn navigate(&self, key: &Key, from: &str) -> Option<&str> {
        let at = self.items.iter().position(|(k, _)| k == from)?;
        let (key, id) = &self.items[self.target(key, at)?];
        id.request_focus();
        Some(key)
    }
}

/// 토큰이 바뀌었을 때만 대상으로 돌아간다. None이면 첫 화면의 포커스를 건드리지 않는다.
#[derive(Clone, PartialEq)]
pub struct FocusRestorer {
    pub target: Option<AccessibilityId>,
    pub token: String,
}
impl Component for FocusRestorer {
    fn render(&self) -> impl IntoElement {
        use_side_effect_with_deps(&(self.target, self.token.clone()), |(target, _)| {
            if let Some(id) = target {
                id.request_focus();
            }
        });
        rect().a11y_builder(|n| n.set_hidden())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roving_skips_disabled_and_wraps() {
        let mut focus = RovingFocus {
            direction: Orientation::Vertical,
            wrap: true,
            items: vec![
                ("a".into(), accesskit::NodeId(1)),
                ("b".into(), accesskit::NodeId(2)),
            ],
        };
        assert_eq!(focus.target(&Key::Named(NamedKey::ArrowDown), 1), Some(0));
        assert_eq!(focus.target(&Key::Named(NamedKey::ArrowLeft), 0), None);
        assert_eq!(focus.target(&Key::Named(NamedKey::End), 0), Some(1));
        focus.wrap = false;
        assert_eq!(focus.target(&Key::Named(NamedKey::ArrowUp), 0), None);
        focus.items.clear();
        assert_eq!(focus.target(&Key::Named(NamedKey::End), 0), None);
    }
}
