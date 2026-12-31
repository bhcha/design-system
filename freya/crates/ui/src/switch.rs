//! 스위치. 원본 `switch.tsx`.
//!
//! 해부도: 누르는 상자(`switch`) → 가운데의 트랙(`switch-track`) → 썸(`switch-thumb`).
//! 켜짐은 밖에서 준다. 누르면 바뀔 값을 `on_change`로 알리기만 한다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Theme, space};

use crate::{
    accesskit::Toggled,
    face::{outline, painted, snap},
    focus_ring::{focus_ring, shows_ring},
    key::{forget_press_origin, use_press_keys},
    overlay::{in_group, use_focus_group},
    slot::slot,
};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum SwitchSize {
    #[default]
    Default,
    Sm,
}

/// 크기마다의 치수.
struct Metrics {
    /// 누르는 상자의 폭. 높이는 두 크기가 같다.
    width: f32,
    track: Size2D,
    thumb: f32,
}

fn metrics(size: SwitchSize) -> Metrics {
    match size {
        SwitchSize::Default => Metrics {
            width: space(10.),
            track: Size2D::new(space(9.), space(5.)),
            thumb: space(4.),
        },
        SwitchSize::Sm => Metrics {
            width: space(8.),
            track: Size2D::new(space(7.), space(4.)),
            thumb: space(3.),
        },
    }
}

/// 트랙과 썸의 색.
fn colors(theme: &Theme, checked: bool, enabled: bool) -> (Color, Color) {
    let color = &theme.color;
    match (enabled, checked) {
        (false, _) => (color.muted, color.mute),
        (true, true) => (color.primary, color.background),
        (true, false) => (
            theme.pick(color.hairline_strong, color.input_strong),
            color.background,
        ),
    }
}

#[derive(Clone, PartialEq)]
pub struct Switch {
    checked: bool,
    size: SwitchSize,
    enabled: bool,
    read_only: bool,
    label: Option<Cow<'static, str>>,
    a11y_id: Option<AccessibilityId>,
    on_change: Option<EventHandler<bool>>,
    key: DiffKey,
}

impl Switch {
    pub fn new(checked: bool) -> Self {
        Self {
            checked,
            size: SwitchSize::default(),
            enabled: true,
            read_only: false,
            label: None,
            a11y_id: None,
            on_change: None,
            key: DiffKey::None,
        }
    }

    pub fn size(mut self, size: SwitchSize) -> Self {
        self.size = size;
        self
    }

    pub fn read_only(mut self, locked: bool) -> Self {
        self.read_only = locked;
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }

    /// 접근성 이름. 보이는 글이 없으므로 꼭 준다.
    pub fn label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// 밖에서 포커스를 줄 때 쓴다.
    pub fn a11y_id(mut self, id: AccessibilityId) -> Self {
        self.a11y_id = Some(id);
        self
    }

    /// 누르면 바뀔 값으로 부른다.
    pub fn on_change(mut self, on_change: impl Into<EventHandler<bool>>) -> Self {
        self.on_change = Some(on_change.into());
        self
    }
}

impl KeyExt for Switch {
    fn key_mut(&mut self) -> &mut DiffKey {
        &mut self.key
    }
}

impl Component for Switch {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let own = use_a11y();
        let id = self.a11y_id.unwrap_or(own);
        let focus = use_focus(id);
        let mut keys = use_press_keys(id);
        let sizes = metrics(self.size);
        let (checked, enabled) = (self.checked, self.enabled);
        let (track_fill, thumb_fill) = colors(theme, checked, enabled);
        let round = theme.radius.full;
        // 자리가 소수일 때 트랙과 썸을 Chrome처럼 저마다 픽셀에 맞춰 칠한다.
        let mut track_at = use_state(|| None::<Area>);
        let mut thumb_at = use_state(|| None::<Area>);
        let disc = |fill| rect().corner_radius(round).background(fill);

        let thumb = slot(rect(), "switch-thumb")
            .width(Size::px(sizes.thumb))
            .height(Size::px(sizes.thumb))
            .on_sized(move |event: Event<SizedEventData>| {
                thumb_at.set_if_modified(Some(snap(event.visible_area)));
            })
            .child(painted(thumb_at(), 0., disc(thumb_fill)));
        let track = slot(rect(), "switch-track")
            .horizontal()
            .main_align(if checked {
                Alignment::End
            } else {
                Alignment::Start
            })
            .width(Size::px(sizes.track.width))
            .height(Size::px(sizes.track.height))
            .padding(space(0.5))
            .on_sized(move |event: Event<SizedEventData>| {
                track_at.set_if_modified(Some(snap(event.visible_area)));
            })
            .child(painted(
                track_at(),
                space(0.5),
                disc(track_fill).maybe(!enabled, |track| track.border(outline(theme.color.border))),
            ))
            .child(thumb);

        let toggle = {
            let on_change = self.on_change.clone().filter(|_| !self.read_only);
            move || {
                if let Some(on_change) = &on_change {
                    on_change.call(!checked);
                }
            }
        };
        let (toggle_key, toggle_space) = (toggle.clone(), toggle.clone());
        let switch = slot(rect(), "switch")
            .center()
            .width(Size::px(sizes.width))
            .height(Size::px(theme.control.xs))
            .a11y_id(id)
            .a11y_role(AccessibilityRole::Switch)
            // 원본은 네이티브 단추가 아니라서, 포커스를 가진 채 잠겨도 포커스를 놓지 않는다.
            .a11y_focusable(enabled || focus().is_focused())
            .a11y_enabled(enabled)
            .maybe(self.read_only, |r| {
                r.a11y_builder(|node| node.set_read_only())
            })
            .map(self.label.clone(), |switch, label| switch.a11y_alt(label))
            .a11y_builder(move |node| {
                node.set_toggled(if checked {
                    Toggled::True
                } else {
                    Toggled::False
                });
            })
            .child(track)
            .maybe(!enabled, |switch| switch.cursor(CursorIcon::NotAllowed))
            .maybe(enabled, |switch| {
                switch
                    .on_pointer_down(move |_| id.request_focus())
                    .on_press(move |_: Event<PressEventData>| toggle())
                    // `on_press`가 단 key down을 덮는다. 빈칸은 뗄 때 바꾼다.
                    .on_key_down(move |event: Event<KeyboardEventData>| {
                        let stroke = keys.stroke(event.data());
                        if keys.down(event.data(), stroke) {
                            toggle_key();
                        }
                    })
                    .on_global_key_up(|event: Event<KeyboardEventData>| {
                        forget_press_origin(event.data());
                    })
                    .on_key_up(move |event: Event<KeyboardEventData>| {
                        if keys.up(event.data()) {
                            toggle_space();
                        }
                    })
            });
        focus_ring(
            shows_ring(focus(), false),
            round.min(theme.control.xs / 2.),
            in_group(switch, use_focus_group()),
        )
        .tab_stop(id, self.enabled)
        .snapped()
    }

    fn render_key(&self) -> DiffKey {
        self.key.clone().or(self.default_key())
    }
}
