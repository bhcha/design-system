//! 버튼. 원본 `button.tsx`, `button-variants.ts`.
//!
//! 해부도: 바깥 상자(`button`) → 면(`face`) → 아이콘, 라벨, 아이콘.
//! 변형과 크기는 아래 두 표에 있다. 더할 때는 표에 줄을 더하고 API는 바꾸지 않는다.
use std::borrow::Cow;

use freya::animation::{AnimNum, OnCreation, OnFinish, use_animation};
use freya::prelude::*;
use tokens::{APP_ICON_OPACITY, Step, Theme, Weight, fade, line};

use crate::{
    accesskit::{HasPopup, Invalid},
    face::{Edge, face, painted, snap},
    focus_ring::{focus_ring, shows_ring},
    icon::{Icon, icon},
    key::{KeyInput, KeyPass, forget_press_origin, use_press_keys, use_tab_from_here},
    overlay::{in_group, use_focus_group},
    slot::slot,
    text::text,
};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ButtonVariant {
    #[default]
    Default,
    Outline,
    Secondary,
    Ghost,
    /// 되돌리기 어려운 일. 옅은 위험 색 면이다.
    Destructive,
    Link,
    OnDark,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ButtonSize {
    #[default]
    Default,
    Xs,
    Sm,
    /// 톤과 상관없이 32다. 기본 톤에서는 `Sm`과 같은 모양이다.
    Md,
    Lg,
    Icon,
    IconXs,
    IconSm,
    IconMd,
    IconLg,
}

/// 크기마다의 치수. 여백에는 테두리 두께가 들어 있지 않다.
struct Metrics {
    height: f32,
    square: bool,
    side: f32,
    /// 아이콘이 있는 쪽의 여백.
    icon_side: f32,
    gap: f32,
    step: Step,
    icon: f32,
}

fn metrics(theme: &Theme, size: ButtonSize) -> Metrics {
    let step = theme.pick(Step::Sm, Step::Base);
    let (control, icon) = (&theme.control, theme.control.icon);
    let square = |height: f32, icon: f32| Metrics {
        height,
        square: true,
        side: 0.,
        icon_side: 0.,
        gap: 0.,
        step,
        icon,
    };
    match size {
        ButtonSize::Default => Metrics {
            height: control.default,
            square: false,
            side: theme.pick(theme.space(5.), theme.space(3.)),
            icon_side: theme.pick(theme.space(4.), theme.space(2.)),
            gap: theme.pick(theme.space(2.), theme.space(1.5)),
            step,
            icon,
        },
        ButtonSize::Xs => Metrics {
            height: control.xs,
            square: false,
            side: theme.pick(theme.space(3.), theme.space(1.5)),
            icon_side: theme.pick(theme.space(3.), theme.space(1.5)),
            gap: theme.space(1.),
            step: Step::Xs,
            icon: control.icon_sm,
        },
        ButtonSize::Sm => Metrics {
            height: control.sm,
            square: false,
            side: theme.pick(theme.space(4.), theme.space(2.5)),
            icon_side: theme.pick(theme.space(3.), theme.space(2.)),
            gap: theme.space(1.5),
            step,
            icon,
        },
        ButtonSize::Md => Metrics {
            height: control.md,
            square: false,
            side: theme.pick(theme.space(4.), theme.space(3.)),
            icon_side: theme.pick(theme.space(3.), theme.space(2.)),
            gap: theme.space(1.5),
            step,
            icon,
        },
        ButtonSize::Lg => Metrics {
            height: control.lg,
            square: false,
            side: theme.space(6.),
            icon_side: theme.space(6.),
            gap: theme.space(2.),
            step,
            icon,
        },
        ButtonSize::Icon => square(control.default, icon),
        ButtonSize::IconXs => square(control.xs, control.icon_sm),
        ButtonSize::IconSm => square(control.sm, icon),
        ButtonSize::IconLg => square(control.touch, icon),
        ButtonSize::IconMd => square(control.md, icon),
    }
}

/// 버튼이 놓인 상태. 잠김이 앞서고 열림, 누름, 올림 차례다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Situation {
    disabled: bool,
    soft_disabled: bool,
    pressed: bool,
    hovered: bool,
    /// 딸린 면이 열려 있다.
    expanded: bool,
    focused: bool,
}

/// 면, 테두리, 글의 색.
fn colors(theme: &Theme, variant: ButtonVariant, now: Situation) -> (Color, Edge, Color) {
    let color = &theme.color;
    let lit = now.hovered || now.expanded;
    let app_dark = theme.is_app() && theme.is_dark();
    if now.disabled || now.soft_disabled {
        // 앱·어두움의 outline은 잠겨도 면이 테두리 밑까지 간다(`bg-clip-border`가 남는다).
        let edge = if app_dark && variant == ButtonVariant::Outline {
            Edge::Over(Color::TRANSPARENT)
        } else {
            Edge::Clear
        };
        return (color.muted, edge, color.mute);
    }
    match variant {
        ButtonVariant::Link => (Color::TRANSPARENT, Edge::Clear, color.foreground),
        ButtonVariant::OnDark => (
            if now.pressed {
                color.accent
            } else if now.hovered {
                color.muted
            } else {
                color.background
            },
            Edge::Clear,
            color.foreground,
        ),
        ButtonVariant::Default => {
            let fill = if now.pressed {
                color.primary_active
            } else if app_dark {
                fade(color.foreground, 85.)
            } else {
                color.primary
            };
            (fill, Edge::Clear, color.primary_foreground)
        }
        ButtonVariant::Outline => {
            // 딸린 면이 열려 있으면 눌러도 열린 색이다. 원본에서 `aria-expanded`가 `active`를 이긴다.
            let fill = if now.pressed && !now.expanded {
                color.accent
            } else if lit {
                theme.pick(color.muted, color.accent)
            } else if app_dark {
                fade(color.input, 30.)
            } else {
                color.background
            };
            let edge = if app_dark {
                Edge::Over(color.hairline_strong)
            } else {
                Edge::Line(color.hairline_strong)
            };
            (fill, edge, theme.pick(color.foreground, color.charcoal))
        }
        ButtonVariant::Secondary => {
            let fill = if lit {
                theme.pick(color.accent, color.raised)
            } else {
                color.secondary
            };
            (fill, Edge::Clear, color.secondary_foreground)
        }
        ButtonVariant::Ghost => {
            let fill = if lit {
                theme.pick(color.muted, color.accent)
            } else {
                Color::TRANSPARENT
            };
            let ink = if lit || now.focused {
                color.foreground
            } else {
                theme.pick(color.foreground, color.muted_foreground)
            };
            (fill, Edge::Clear, ink)
        }
        // 딸린 면이 열려도 올림 모양이 되지 않는다. 원본에 `aria-expanded`가 없다.
        ButtonVariant::Destructive => {
            let fill = if now.hovered {
                fade(color.status_danger_soft, 80.)
            } else {
                color.status_danger_soft
            };
            (fill, Edge::Clear, color.destructive)
        }
    }
}

/// 안의 버튼을 둥글게 하고, 가만히 있는 옅은 버튼에 면을 깐다.
/// 앱 톤 inline 채팅 입력칸의 동작 자리가 context로 준다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct RoundActions(pub bool);

/// PricingCard처럼 버튼 하나로 가로 폭을 채우는 동작 자리다. 아이콘 버튼은 정사각을 지킨다.
#[derive(PartialEq)]
pub(crate) struct FillButtonWidth(pub Element);

#[derive(Clone, Copy)]
struct WideAction;

impl Component for FillButtonWidth {
    fn render(&self) -> impl IntoElement {
        use_provide_context(|| WideAction);
        self.0.clone()
    }
}

/// 연속 누름을 세는 몸짓의 이름. 앱 전체에 하나라 자리와 시간이 가까운 누름을 센다.
#[derive(Clone, PartialEq)]
struct ButtonClicks;

/// 몇 번째 연속 누름인가. 누름이 막힌 버튼도 세어야 브라우저의 `event.detail`과 같다.
fn count_clicks(at: CursorPoint) -> u8 {
    match EventsCombos::<ButtonClicks>::pressed(at) {
        PressEventType::Single => 1,
        PressEventType::Double => 2,
        PressEventType::Triple => 3,
        PressEventType::Quadruple => 4,
    }
}

/// Ctrl, Alt, Meta를 함께 누른 Enter인가. 브라우저의 버튼은 이것에 눌리지 않는다. 빈칸은 가리지 않는다.
pub(crate) fn is_command_enter(event: &KeyboardEventData) -> bool {
    let command = Modifiers::CONTROL | Modifiers::ALT | Modifiers::META;
    event.key == Key::Named(NamedKey::Enter) && event.modifiers.intersects(command)
}

/// 입력값을 보여 주는 버튼. 읽기 전용은 포커스와 원래 면을 유지한다.
#[derive(Clone, Copy, PartialEq)]
pub(crate) struct FieldTrigger {
    pub placeholder: bool,
    pub invalid: bool,
    pub read_only: bool,
}

#[derive(Clone, PartialEq)]
pub struct Button {
    variant: ButtonVariant,
    weight: Weight,
    loading: Option<bool>,
    notice: Option<String>,
    loading_label: Cow<'static, str>,
    size: ButtonSize,
    icon_start: Option<Icon>,
    icon_end: Option<Icon>,
    label: Option<Cow<'static, str>>,
    a11y_label: Option<Cow<'static, str>>,
    a11y_id: Option<AccessibilityId>,
    enabled: bool,
    soft_disabled: bool,
    field: Option<FieldTrigger>,
    has_popup: Option<HasPopup>,
    expanded: Option<bool>,
    on_press: Option<EventHandler<()>>,
    on_key: Option<Callback<KeyInput, KeyPass>>,
    on_sized: Option<EventHandler<Area>>,
    slot: &'static str,
    round: bool,
    blocked: Option<(Color, Color)>,
    on_clicks: Option<Callback<u8, KeyPass>>,
    key: DiffKey,
}

impl Default for Button {
    fn default() -> Self {
        Self::new()
    }
}

impl Button {
    pub fn new() -> Self {
        Self {
            variant: ButtonVariant::default(),
            weight: Weight::Medium,
            loading: None,
            loading_label: "처리 중".into(),
            notice: None,
            size: ButtonSize::default(),
            icon_start: None,
            icon_end: None,
            label: None,
            a11y_label: None,
            a11y_id: None,
            enabled: true,
            soft_disabled: false,
            field: None,
            has_popup: None,
            expanded: None,
            on_press: None,
            on_key: None,
            on_sized: None,
            slot: "button",
            round: false,
            blocked: None,
            on_clicks: None,
            key: DiffKey::None,
        }
    }

    pub fn weight(mut self, weight: Weight) -> Self {
        self.weight = weight;
        self
    }

    /// false를 명시하면 대기할 때도 라벨의 자리를 유지한다.
    pub fn loading(mut self, value: bool) -> Self {
        self.loading = Some(value);
        self
    }

    /// 아이콘 전용 크기에서만 알림 점과 이름의 뒷부분을 추가한다.
    pub fn notice(mut self, value: impl Into<String>) -> Self {
        let value = value.into();
        self.notice = (!value.is_empty()).then_some(value);
        self
    }

    pub fn loading_label(mut self, value: impl Into<Cow<'static, str>>) -> Self {
        self.loading_label = value.into();
        self
    }

    pub fn variant(mut self, variant: ButtonVariant) -> Self {
        self.variant = variant;
        self
    }

    pub fn size(mut self, size: ButtonSize) -> Self {
        self.size = size;
        self
    }

    pub fn icon_start(mut self, icon: Icon) -> Self {
        self.icon_start = Some(icon);
        self
    }

    pub fn icon_end(mut self, icon: Icon) -> Self {
        self.icon_end = Some(icon);
        self
    }

    pub fn label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// 보이는 글과 다른 이름. 아이콘뿐인 버튼에는 꼭 준다.
    pub fn a11y_label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.a11y_label = Some(label.into());
        self
    }

    /// 밖에서 포커스를 돌려줄 때 쓴다.
    pub fn a11y_id(mut self, id: AccessibilityId) -> Self {
        self.a11y_id = Some(id);
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }

    /// 포커스는 받고 눌리지 않는다. 채팅의 막힌 보내기다.
    pub fn soft_disabled(mut self, soft_disabled: bool) -> Self {
        self.soft_disabled = soft_disabled;
        self
    }

    pub(crate) fn field_trigger(mut self, field: FieldTrigger) -> Self {
        self.field = Some(field);
        self
    }

    pub fn has_popup(mut self, has_popup: impl Into<Option<HasPopup>>) -> Self {
        self.has_popup = has_popup.into();
        self
    }

    pub fn expanded(mut self, expanded: impl Into<Option<bool>>) -> Self {
        self.expanded = expanded.into();
        self
    }

    pub fn on_press(mut self, on_press: impl Into<EventHandler<()>>) -> Self {
        self.on_press = Some(on_press.into());
        self
    }

    /// 누름 처리 앞에서 묻는다. `Stop`이면 누르지 않는다. 트리거의 화살표 열기에 쓴다.
    pub fn on_key(mut self, on_key: impl Into<Callback<KeyInput, KeyPass>>) -> Self {
        self.on_key = Some(on_key.into());
        self
    }

    /// 창 기준 상자. 겹침 면의 자리에 쓴다.
    pub fn on_sized(mut self, on_sized: impl Into<EventHandler<Area>>) -> Self {
        self.on_sized = Some(on_sized.into());
        self
    }

    /// 비교 도구가 쓰는 조각 이름. 적지 않으면 `button`이다.
    pub fn slot(mut self, slot: &'static str) -> Self {
        self.slot = slot;
        self
    }

    /// 끝이 둥근 버튼. 앱 톤 inline 채팅 입력칸만 쓴다.
    pub(crate) fn round(mut self, round: bool) -> Self {
        self.round = round;
        self
    }

    /// 포인터로 누를 때 몇 번째 연속 누름인지 알리고 묻는다. 키와 낭독기의 누름은 0이다.
    /// `Stop`이면 누르지 않는다.
    pub(crate) fn on_clicks(mut self, on_clicks: impl Into<Callback<u8, KeyPass>>) -> Self {
        self.on_clicks = Some(on_clicks.into());
        self
    }

    /// `soft_disabled`일 때의 면과 글 색을 바꾼다.
    pub(crate) fn blocked_colors(mut self, colors: Option<(Color, Color)>) -> Self {
        self.blocked = colors;
        self
    }
}

impl KeyExt for Button {
    fn key_mut(&mut self) -> &mut DiffKey {
        &mut self.key
    }
}

impl Component for Button {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let own = use_a11y();
        let id = self.a11y_id.unwrap_or(own);
        let focus = use_focus(id);
        let mut hovered = use_state(|| false);
        let mut pressed = use_state(|| false);
        let mut keys = use_press_keys(id);
        let lock = use_tab_from_here(id, self.enabled);
        let mut place = use_state(|| None::<Area>);
        let in_actions = use_try_consume::<RoundActions>() == Some(RoundActions(true));

        let now = Situation {
            disabled: !self.enabled,
            soft_disabled: self.soft_disabled,
            pressed: pressed() || keys.armed(),
            hovered: hovered(),
            expanded: self.expanded == Some(true),
            focused: focus() == Focus::Keyboard,
        };
        let (mut fill, mut edge, mut ink) = colors(theme, self.variant, now);
        let invalid = self.field.is_some_and(|field| field.invalid);
        let read_only = self.field.is_some_and(|field| field.read_only);
        if invalid {
            edge = Edge::Line(theme.color.destructive);
        }
        if let (true, false, Some((blocked_fill, blocked_ink))) =
            (now.soft_disabled, now.disabled, self.blocked)
        {
            (fill, ink) = (blocked_fill, blocked_ink);
        }
        let busy = self.enabled && self.loading == Some(true);
        let active = !now.disabled && !now.soft_disabled && !busy && !read_only;
        let lit = now.hovered || now.expanded;
        if in_actions && active && !lit && self.variant != ButtonVariant::Default {
            fill = theme.color.secondary;
        }
        let radius = if self.round || in_actions {
            theme.radius.full
        } else {
            theme.radius.control
        };

        let sizes = metrics(theme, self.size);
        let fill_width = use_try_consume::<WideAction>().is_some() && !sizes.square;
        let faded = theme.pick(1., APP_ICON_OPACITY);
        let glyph = |name: Icon| rect().opacity(faded).child(icon(name, sizes.icon, ink));
        // 날짜 칸의 달력에는 data-icon="inline-start"가 없어 일반 안쪽 여백이 남는다.
        let side = |icon: Option<Icon>| match icon {
            Some(_) if self.field.is_none() => sizes.icon_side,
            _ => sizes.side,
        };
        let label_ink = if self.field.is_some_and(|field| field.placeholder)
            && self.enabled
            && !(theme.is_app() && self.variant == ButtonVariant::Ghost)
        {
            theme.color.muted_foreground
        } else {
            ink
        };
        let inner = rect()
            .horizontal()
            .center()
            .height(Size::fill())
            .maybe(sizes.square || fill_width, |inner| {
                inner.width(Size::fill())
            })
            .padding(Gaps::new(
                0.,
                side(self.icon_end),
                0.,
                side(self.icon_start),
            ))
            .spacing(sizes.gap)
            .maybe_child(self.icon_start.map(glyph))
            .maybe_child(self.label.clone().map(|label| {
                text(theme, sizes.step, self.weight, label_ink, label)
                    .max_lines(1)
                    .maybe(self.variant == ButtonVariant::Link, |l| {
                        l.text_decoration(TextDecoration::Underline)
                    })
            }))
            .maybe_child(self.icon_end.map(glyph));

        let press = {
            let on_press = self.on_press.clone();
            move || {
                if let Some(on_press) = &on_press {
                    on_press.call(());
                }
            }
        };
        let on_clicks = self.on_clicks.clone();
        let press_key = {
            let (press, on_clicks) = (press.clone(), on_clicks.clone());
            move || {
                if let Some(ask) = &on_clicks {
                    ask.call(0);
                }
                press();
            }
        };
        let press_space = press_key.clone();
        let on_key = self.on_key.clone();
        let (has_popup, expanded) = (self.has_popup, self.expanded);
        let on_sized = self.on_sized.clone();
        // 폭이 글자에서 나와 자리가 소수일 때가 많다. 면과 테두리는 픽셀에 맞춘 상자에 따로 칠한다.
        let surface = face(fill, edge, radius, rect().expanded());
        let surface = painted(place(), line::HAIRLINE, surface);
        let inner = if self.loading.is_some() {
            slot(inner, "button-label").opacity(if busy { 0. } else { 1. })
        } else {
            inner
        };
        let progress = self.loading_label.clone();
        let at = place().unwrap_or_default();
        let notice = self.notice.as_deref().filter(|_| sizes.square);
        let mut name = self.a11y_label.clone().or_else(|| self.label.clone());
        if let Some(description) = notice {
            name = Some(Cow::Owned(name.map_or_else(
                || description.to_string(),
                |s| format!("{s}, {description}"),
            )));
        }
        let body = rect()
            .padding(line::HAIRLINE)
            .child(surface)
            .child(inner)
            .maybe(busy, |body| {
                body.child(
                    slot(rect(), "button-loading")
                        .position(
                            Position::new_absolute()
                                .left(at.min_x() - line::HAIRLINE)
                                .top(at.min_y() - line::HAIRLINE),
                        )
                        .width(Size::px(at.width()))
                        .height(Size::px(at.height()))
                        .overflow(Overflow::Clip)
                        .center()
                        .child(Spinner(ink)),
                )
            })
            .maybe(notice.is_some() && !busy, |body| {
                let diameter = theme.control.icon_sm;
                let center = sizes.height / 2. - line::HAIRLINE;
                let shift = diameter / 6.;
                let edge = line::HAIRLINE + line::HAIRLINE;
                body.child(
                    slot(rect(), "button-notice")
                        .position(
                            Position::new_absolute()
                                .left(center + shift)
                                .top(center - diameter - shift),
                        )
                        .width(Size::px(diameter))
                        .height(Size::px(diameter))
                        .a11y_builder(|n| n.set_hidden())
                        .padding(edge)
                        .background(theme.color.background)
                        .corner_radius(theme.radius.full)
                        .child(
                            rect()
                                .expanded()
                                .corner_radius(theme.radius.full)
                                .background(if now.disabled {
                                    theme.color.mute
                                } else {
                                    theme.color.primary
                                }),
                        ),
                )
            });
        let button = slot(body, self.slot)
            .height(Size::px(sizes.height))
            .maybe(sizes.square, |button| button.width(Size::px(sizes.height)))
            .maybe(fill_width, |button| button.width(Size::fill()))
            .a11y_id(id)
            .a11y_role(AccessibilityRole::Button)
            .a11y_focusable(self.enabled || lock.stepping())
            .a11y_enabled(active)
            .map(name, |button, label| button.a11y_alt(label))
            .a11y_builder(move |node| {
                if invalid {
                    node.set_invalid(Invalid::True);
                }
                if busy {
                    node.set_busy();
                    node.set_description(progress.into_owned());
                }
                if let Some(popup) = has_popup {
                    node.set_has_popup(popup);
                }
                if let Some(expanded) = expanded {
                    node.set_expanded(expanded);
                }
            })
            .on_sized(move |event: Event<SizedEventData>| {
                place.set_if_modified(Some(snap(event.visible_area)));
                if let Some(on_sized) = &on_sized {
                    on_sized.call(event.visible_area);
                }
            })
            .on_pointer_enter(move |_| hovered.set(true))
            .on_pointer_leave(move |_| hovered.set(false))
            // 누른 채 잠겨도 듣는다. 다시 풀렸을 때 눌린 모습이 남지 않게 한다.
            .on_global_pointer_up(move |_| pressed.set_if_modified(false))
            .maybe(now.soft_disabled, |button| {
                button.cursor(CursorIcon::NotAllowed)
            })
            .maybe(self.enabled, |button| {
                button
                    .on_pointer_down(move |_| {
                        pressed.set(true);
                        id.request_focus();
                    })
                    .maybe(active, |button| {
                        button.on_press(move |event: Event<PressEventData>| {
                            let clicks = match event.data() {
                                PressEventData::Mouse(mouse) => count_clicks(mouse.global_location),
                                PressEventData::Touch(touch) => count_clicks(touch.global_location),
                                PressEventData::Keyboard(_) | PressEventData::Accessibility(_) => 0,
                            };
                            let answer = on_clicks
                                .as_ref()
                                .map_or(KeyPass::Pass, |ask| ask.call(clicks));
                            if answer == KeyPass::Pass {
                                press();
                            }
                        })
                    })
                    .maybe(!active, |button| {
                        button.on_pointer_press(|event: Event<PointerEventData>| {
                            count_clicks(event.global_location());
                        })
                    })
                    // `on_press`가 단 key down을 덮는다. 먼저 밖에 묻고 나서 누른다.
                    .on_key_down(move |event: Event<KeyboardEventData>| {
                        let stroke = keys.stroke(event.data());
                        let input = KeyInput {
                            repeat: stroke.repeat,
                            ..KeyInput::from(event.data())
                        };
                        let answer = on_key.as_ref().map_or(KeyPass::Pass, |ask| ask.call(input));
                        if answer == KeyPass::Stop {
                            event.prevent_default();
                            event.stop_propagation();
                        } else if active
                            && !is_command_enter(event.data())
                            && keys.down(event.data(), stroke)
                        {
                            press_key();
                        }
                    })
                    .on_global_key_up(|event: Event<KeyboardEventData>| {
                        forget_press_origin(event.data());
                    })
                    .on_key_up(move |event: Event<KeyboardEventData>| {
                        if keys.up(event.data()) && active {
                            press_space();
                        }
                    })
            });
        focus_ring(
            self.enabled && shows_ring(focus(), false),
            radius.min(sizes.height / 2.),
            in_group(lock.listen(button), use_focus_group()),
        )
        .width(if fill_width {
            Size::fill()
        } else {
            Size::Inner
        })
        .tab_stop(id, self.enabled)
        .snapped()
    }

    fn render_key(&self) -> DiffKey {
        self.key.clone().or(self.default_key())
    }
}

#[derive(PartialEq)]
pub(crate) struct Spinner(pub(crate) Color);

impl Component for Spinner {
    fn render(&self) -> impl IntoElement {
        let size = use_consume::<&'static Theme>().control.icon;
        let still = crate::still::use_still();
        let spin = use_animation(move |cfg| {
            if !still {
                cfg.on_creation(OnCreation::Run);
                cfg.on_finish(OnFinish::restart());
            }
            AnimNum::new(0., 360.).time(1000)
        });
        slot(rect(), "button-spinner").a11y_builder(|node| node.set_hidden()).child(
            SvgViewer::new(br#"<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M21 12a9 9 0 1 1-9-9" fill="none" stroke="{color}" stroke-linecap="round" stroke-width="2"/></svg>"# as &'static [u8])
                .width(Size::px(size)).height(Size::px(size)).show_loader(false)
                .stroke(self.0).rotation(spin.get().value()))
    }
}
