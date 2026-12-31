//! 작은 표시. 보조 기술이 읽을 이름과 화면에 들어가는 짧은 글을 따로 받는다.
use super::*;
use freya::animation::{AnimNum, OnCreation, OnFinish, use_animation};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum Status {
    #[default]
    Neutral,
    Ok,
    Info,
    Warn,
    Danger,
}
impl Status {
    /// (면, 잉크). 배지, 목록, 결과 안내에 같은 조합을 쓴다.
    pub fn palette(self, t: &Theme) -> (Color, Color) {
        let c = &t.color;
        match self {
            Self::Neutral => (c.muted, c.charcoal),
            Self::Ok => (c.status_ok_soft, c.status_ok),
            Self::Info => (c.status_info_soft, c.status_info),
            Self::Warn => (c.status_warn_soft, c.status_warn),
            Self::Danger => (c.status_danger_soft, c.status_danger),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum BadgeVariant {
    #[default]
    Default,
    Secondary,
    Destructive,
    Outline,
    Ghost,
    Link,
    Status(Status),
}

pub fn badge(t: &Theme, label: impl Into<String>, variant: BadgeVariant) -> Rect {
    let c = &t.color;
    let (surface, ink) = match variant {
        BadgeVariant::Default => (c.primary, c.primary_foreground),
        BadgeVariant::Secondary => (c.secondary, c.secondary_foreground),
        BadgeVariant::Destructive => (
            fade(c.destructive, if t.is_dark() { 20. } else { 10. }),
            c.destructive,
        ),
        BadgeVariant::Outline if t.is_app() => (c.secondary, c.charcoal),
        BadgeVariant::Outline | BadgeVariant::Ghost => (Color::TRANSPARENT, c.foreground),
        BadgeVariant::Link => (Color::TRANSPARENT, c.primary),
        BadgeVariant::Status(status) => status.palette(t),
    };
    pill(t, label.into(), surface, ink, Weight::Medium)
        .maybe(variant == BadgeVariant::Outline && !t.is_app(), |r| {
            r.border(hairline(c.border))
        })
}

fn pill(t: &Theme, label: String, bg: Color, ink: Color, weight: Weight) -> Rect {
    slot(rect(), "badge")
        .height(Size::px(space(5.)))
        .max_width(Size::percent(100.))
        .padding(Gaps::new_symmetric(0., space(2.) + line::HAIRLINE))
        .center()
        .background(bg)
        .corner_radius(t.radius.full)
        .child(
            text(t, Step::Xs, weight, ink, label)
                .max_lines(1)
                .text_overflow(TextOverflow::Ellipsis),
        )
}

pub fn lozenge(t: &Theme, label: impl Into<String>, status: Status, context: Option<&str>) -> Rect {
    let (bg, ink) = status.palette(t);
    let label = label.into();
    let name = context.map(|c| format!("{c} {label}"));
    pill(t, label, bg, ink, Weight::Semibold).map(name, |r, n| r.a11y_role(Role::Label).a11y_alt(n))
}

pub fn count_badge(t: &Theme, value: usize, unit: &str) -> Rect {
    slot(rect(), "count-badge")
        .a11y_role(Role::Label)
        .a11y_alt(format!("{value}{unit}"))
        .child(hidden(rect()).child(text(
            t,
            Step::Xs,
            if value == 0 {
                Weight::Normal
            } else {
                Weight::Semibold
            },
            t.color.charcoal,
            value.to_string(),
        )))
}

pub fn command_tag(t: &Theme, command: impl Into<String>) -> Rect {
    slot(rect(), "command-tag")
        .a11y_role(Role::Code)
        .background(t.color.secondary)
        .padding(Gaps::new_symmetric(space(1.5), space(3.)))
        .corner_radius(t.radius.full)
        .child(mono(t, Step::Sm, t.color.foreground, command.into()))
}

pub fn kbd(t: &Theme, key: &str, tooltip: bool) -> Rect {
    let app = t.is_app() && !tooltip;
    let c = &t.color;
    let (height, pad, radius) = if app {
        (space(4.), space(1.5), t.radius.inner)
    } else {
        (space(5.), space(1.), t.radius.sm)
    };
    let (ink, bg) = if tooltip {
        (
            c.background,
            fade(c.background, if t.is_dark() { 10. } else { 20. }),
        )
    } else {
        (
            c.muted_foreground,
            if app && t.is_dark() {
                fade(c.foreground, 8.)
            } else {
                c.muted
            },
        )
    };
    let key = if app {
        mono(t, Step::Xs, ink, key.to_owned())
    } else {
        text(t, Step::Xs, Weight::Medium, ink, key.to_owned())
    };
    slot(rect(), "kbd")
        .height(Size::px(height))
        .min_width(Size::px(height))
        .padding(Gaps::new_symmetric(0., pad))
        .center()
        .background(bg)
        .corner_radius(radius)
        .child(key.max_lines(1))
}

pub fn kbd_group(t: &Theme, keys: &[&str]) -> Rect {
    slot(row(1.), "kbd-group").children(keys.iter().map(|k| kbd(t, k, false).into_element()))
}

pub fn separator(t: &Theme, vertical: bool) -> Rect {
    let r = hidden(slot(rect(), "separator")).background(t.color.border);
    if vertical {
        r.width(Size::px(line::HAIRLINE)).height(Size::fill())
    } else {
        r.width(Size::fill()).height(Size::px(line::HAIRLINE))
    }
}

#[derive(Clone, PartialEq)]
pub struct TextLink {
    pub label: String,
    pub href: String,
    pub muted: bool,
    pub dark_surface: bool,
    pub on_navigate: EventHandler<String>,
}

impl Component for TextLink {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let ink = match (self.dark_surface, self.muted) {
            (true, false) => t.color.on_dark,
            (true, true) => t.color.on_dark_mute,
            (false, false) => t.color.foreground,
            (false, true) => t.color.charcoal,
        };
        let href = self.href.clone();
        let navigate = self.on_navigate.clone();
        let line = slot(words(t, Step::Base, ink, &self.label), "text-link")
            .text_decoration(TextDecoration::Underline);
        Pressable::new(line, &self.label, move |()| navigate.call(href.clone()), t)
            .link()
            .compact()
    }
}

#[derive(Clone, Copy, Default, PartialEq, Eq)]
pub enum AvatarSize {
    Sm,
    #[default]
    Default,
    Lg,
    Xl,
}
impl AvatarSize {
    fn metrics(self, t: &Theme) -> (f32, Step, f32, f32) {
        match self {
            Self::Sm => (space(6.), Step::Xs, t.radius.sm, space(2.)),
            Self::Default => (space(8.), Step::Sm, t.radius.md, space(2.5)),
            Self::Lg => (space(10.), Step::Sm, t.radius.control, space(3.)),
            Self::Xl => (space(14.), Step::Xl3, t.radius.container, space(4.)),
        }
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct Avatar {
    pub fallback: String,
    pub label: String,
    pub image: Option<ImageSource>,
    pub size: AvatarSize,
    pub square: bool,
    pub violet: bool,
    pub badge: bool,
}

fn avatar_fallback(
    t: &Theme,
    label: String,
    step: Step,
    fill: Color,
    ink: Color,
    weight: Weight,
) -> Rect {
    slot(rect(), "avatar-fallback")
        .expanded()
        .background(fill)
        .center()
        .child(
            text(t, step, weight, ink, label)
                .max_lines(1)
                .text_overflow(TextOverflow::Ellipsis),
        )
}

fn avatar_image(source: ImageSource, fallback: Element) -> impl IntoElement {
    slot(rect(), "avatar-image").expanded().child(
        ImageViewer::new(source)
            .expanded()
            .error_renderer(move |_: String| fallback.clone()),
    )
}

fn avatar_badge(t: &Theme, size: f32) -> Rect {
    hidden(slot(rect(), "avatar-badge"))
        .position(Position::new_absolute().right(0.).bottom(0.))
        .width(Size::px(size))
        .height(Size::px(size))
        .corner_radius(t.radius.full)
        .background(t.color.primary)
        .border(
            Border::new()
                .alignment(BorderAlignment::Outer)
                .width(line::QUOTE)
                .fill(t.color.background),
        )
}

impl Avatar {
    fn view(&self, t: &Theme, code: Option<bool>) -> Rect {
        let (size, mut step, radius, dot) = self.size.metrics(t);
        let radius = if self.square { radius } else { t.radius.full };
        let c = &t.color;
        let (fill, ink) = match code {
            Some(true) => (c.primary, c.primary_foreground),
            Some(false) => (c.muted, c.charcoal),
            None if self.violet => (c.avatar_violet, c.avatar_violet_foreground),
            None => (c.muted, c.muted_foreground),
        };
        if code.is_some() {
            step = if self.size == AvatarSize::Lg {
                Step::Sm
            } else {
                Step::Xs
            };
        }
        let fallback = avatar_fallback(
            t,
            self.fallback.clone(),
            step,
            fill,
            ink,
            if code.is_some() {
                Weight::Semibold
            } else {
                Weight::Normal
            },
        )
        .into_element();
        let content = match self.image.clone() {
            Some(source) => avatar_image(source, fallback).into_element(),
            None => fallback,
        };
        let root = slot(rect(), "avatar")
            .width(Size::px(size))
            .height(Size::px(size))
            .a11y_role(Role::Image)
            .a11y_alt(if self.label.is_empty() {
                self.fallback.clone()
            } else {
                self.label.clone()
            });
        root.child(
            hidden(rect())
                .expanded()
                .overflow(Overflow::Clip)
                .corner_radius(radius)
                .border(hairline(c.border))
                .child(content),
        )
        .maybe_child(self.badge.then(|| avatar_badge(t, dot)))
    }
}

impl Component for Avatar {
    fn render(&self) -> impl IntoElement {
        self.view(use_consume::<&'static Theme>(), None)
    }
}

pub fn code_avatar(
    t: &Theme,
    initials: &str,
    label: Option<&str>,
    size: AvatarSize,
    primary: bool,
) -> Rect {
    Avatar {
        size,
        fallback: initials.to_uppercase(),
        label: label.unwrap_or(initials).into(),
        ..Default::default()
    }
    .view(t, Some(primary))
    .maybe(label.is_none(), hidden)
}

pub fn avatar_group_count(t: &Theme, size: AvatarSize, square: bool, count: usize) -> Rect {
    let (side, _, radius, _) = size.metrics(t);
    slot(rect(), "avatar-group-count")
        .width(Size::px(side))
        .height(Size::px(side))
        .background(t.color.muted)
        .center()
        .corner_radius(if square { radius } else { t.radius.full })
        .child(words(
            t,
            if size == AvatarSize::Xl {
                Step::Xl
            } else {
                Step::Sm
            },
            t.color.muted_foreground,
            format!("+{count}"),
        ))
}

pub fn avatar_group(t: &Theme, avatars: &[Avatar], remaining: usize) -> Rect {
    let (size, square) = avatars
        .first()
        .map(|a| (a.size, a.square))
        .unwrap_or_default();
    let count = (remaining > 0).then(|| avatar_group_count(t, size, square, remaining));
    let group = avatars
        .iter()
        .map(|a| a.view(t, None))
        .chain(count)
        .enumerate()
        .map(|(i, face)| {
            let edge = Border::new()
                .width(line::QUOTE)
                .fill(t.color.background)
                .alignment(BorderAlignment::Outer);
            face.border(edge)
                .margin(Gaps::new(0., 0., 0., if i > 0 { -space(2.) } else { 0. }))
                .into_element()
        });
    slot(row(0.), "avatar-group").children(group)
}

#[derive(Clone, PartialEq)]
pub struct Skeleton {
    pub width: Size,
    pub height: Size,
    pub circle: bool,
}
impl Component for Skeleton {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let still = use_still();
        let pulse = use_animation(move |cfg| {
            if !still {
                cfg.on_creation(OnCreation::Run);
                cfg.on_finish(OnFinish::reverse());
            }
            AnimNum::new(1., 0.5).time(1000)
        });
        hidden(slot(rect(), "skeleton"))
            .width(self.width.clone())
            .height(self.height.clone())
            .corner_radius(if self.circle {
                t.radius.full
            } else {
                t.radius.md
            })
            .background(t.color.muted)
            .opacity(pulse.get().value())
    }
}

#[derive(Clone, PartialEq)]
pub struct Spinner(pub String);
impl Component for Spinner {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let still = use_still();
        let spin = use_animation(move |cfg| {
            if !still {
                cfg.on_creation(OnCreation::Run);
                cfg.on_finish(OnFinish::restart());
            }
            AnimNum::new(0., 360.).time(1000)
        });
        let svg = br#"<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
            <path d="M21 12a9 9 0 1 1-9-9" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>
        </svg>"#;
        let mark = SvgViewer::new(svg as &'static [u8])
            .width(Size::px(space(4.)))
            .height(Size::px(space(4.)))
            .show_loader(false)
            .async_rasterization(false)
            .color(t.color.foreground)
            .rotation(spin.get().value());
        slot(rect(), "spinner")
            .a11y_role(Role::Status)
            .a11y_alt(self.0.clone())
            .child(hidden(rect()).child(mark))
    }
}

pub fn color_sample(t: &Theme, token: fn(&tokens::Colors) -> Color, large: bool) -> Rect {
    let square = hidden(slot(rect(), "color-sample"))
        .background(token(&t.color))
        .border(hairline(t.color.border));
    if large {
        square.width(Size::fill()).height(Size::px(space(24.)))
    } else {
        square
            .width(Size::px(space(8.)))
            .height(Size::px(space(8.)))
            .corner_radius(t.radius.sm)
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum SpaceStep {
    Xxs,
    Xs,
    Sm,
    Md,
    Lg,
    Xl,
    Xxl,
    Section,
}
pub fn space_sample(t: &Theme, step: SpaceStep) -> Rect {
    let n = match step {
        SpaceStep::Xxs => 0.5,
        SpaceStep::Xs => 1.,
        SpaceStep::Sm => 2.,
        SpaceStep::Md => 3.,
        SpaceStep::Lg => 4.,
        SpaceStep::Xl => 6.,
        SpaceStep::Xxl => 8.,
        SpaceStep::Section => 22.,
    };
    hidden(slot(rect(), "space-sample"))
        .height(Size::px(space(8.)))
        .width(Size::px(space(n)))
        .background(t.color.foreground)
}
pub fn radius_sample(t: &Theme, radius: fn(&tokens::Radii) -> f32) -> Rect {
    hidden(slot(rect(), "radius-sample"))
        .height(Size::px(space(24.)))
        .width(Size::px(space(24.)))
        .background(t.color.muted)
        .border(hairline(t.color.border))
        .corner_radius(radius(&t.radius))
}

#[derive(PartialEq)]
struct Sample(String);
impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let line = row(2.);
        let mut navigated = use_state(String::new);
        match self.0.as_str() {
            "avatar" => line
                .child(avatar_group(
                    t,
                    &["강", "유", "김"].map(|v| Avatar {
                        size: AvatarSize::Lg,
                        fallback: v.into(),
                        ..Default::default()
                    }),
                    4,
                ))
                .child(Avatar {
                    fallback: "하".into(),
                    label: "하늘".into(),
                    size: AvatarSize::Xl,
                    square: true,
                    violet: true,
                    badge: true,
                    ..Default::default()
                }),
            "code-avatar" => line
                .child(code_avatar(
                    t,
                    "KR",
                    Some("한국어"),
                    AvatarSize::Default,
                    true,
                ))
                .child(code_avatar(
                    t,
                    "EN",
                    Some("영어"),
                    AvatarSize::Default,
                    false,
                )),
            "badge" => line
                .child(badge(t, "기본", BadgeVariant::Default))
                .child(badge(t, "보조", BadgeVariant::Secondary))
                .child(badge(t, "테두리", BadgeVariant::Outline))
                .child(badge(t, "확인 필요", BadgeVariant::Status(Status::Warn))),
            "lozenge" => line
                .child(lozenge(t, "검토 중", Status::Info, Some("상태")))
                .child(lozenge(t, "완료", Status::Ok, None))
                .child(lozenge(t, "실패", Status::Danger, None)),
            "count-badge" => line
                .child(words(t, Step::Base, t.color.foreground, "읽지 않은 알림"))
                .child(count_badge(t, 128, "건")),
            "kbd" => line.child(kbd_group(t, &["Ctrl", "Shift", "P"])),
            "command-tag" => line.child(command_tag(t, "npm run dev")),
            "text-link" => line
                .child(TextLink {
                    href: "#design".into(),
                    label: "디자인 기준".into(),
                    muted: false,
                    dark_surface: false,
                    on_navigate: EventHandler::from(move |href: String| navigated.set(href)),
                })
                .child(words(
                    t,
                    Step::Sm,
                    t.color.charcoal,
                    navigated.read().clone(),
                )),
            "separator" => stack(3.)
                .child(words(t, Step::Base, t.color.foreground, "개인 설정"))
                .child(rule(t))
                .child(words(t, Step::Base, t.color.foreground, "알림 설정")),
            "skeleton" => line
                .child(Skeleton {
                    width: Size::px(space(10.)),
                    height: Size::px(space(10.)),
                    circle: true,
                })
                .child(
                    stack(2.)
                        .width(Size::px(space(52.)))
                        .child(Skeleton {
                            width: Size::percent(64.),
                            height: Size::px(space(4.)),
                            circle: false,
                        })
                        .child(Skeleton {
                            width: Size::fill(),
                            height: Size::px(space(4.)),
                            circle: false,
                        }),
                ),
            "spinner" => line.child(Spinner("불러오는 중".into())).child(words(
                t,
                Step::Sm,
                t.color.charcoal,
                "불러오는 중",
            )),
            "token-sample" => stack(4.)
                .child(
                    line.child(color_sample(t, |c| c.primary, false))
                        .child(color_sample(t, |c| c.secondary, false))
                        .child(color_sample(t, |c| c.status_ok, false))
                        .child(color_sample(t, |c| c.status_warn, false)),
                )
                .child(
                    row(2.)
                        .child(space_sample(t, SpaceStep::Sm))
                        .child(space_sample(t, SpaceStep::Lg))
                        .child(space_sample(t, SpaceStep::Xl)),
                )
                .child(
                    row(2.)
                        .child(radius_sample(t, |r| r.control))
                        .child(radius_sample(t, |r| r.container))
                        .child(radius_sample(t, |r| r.full)),
                ),
            _ => unreachable!(),
        }
    }
}

pub(super) fn demo(item: &str) -> Option<Element> {
    matches!(
        item,
        "avatar"
            | "code-avatar"
            | "badge"
            | "lozenge"
            | "count-badge"
            | "kbd"
            | "command-tag"
            | "text-link"
            | "separator"
            | "skeleton"
            | "spinner"
            | "token-sample"
    )
    .then(|| Sample(item.to_owned()).into_element())
}
