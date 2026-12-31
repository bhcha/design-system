//! 의미가 다른 동작들. 링크는 주소를 실행하지 않고 호스트의 이동 처리기에 전달한다.
use super::*;
use crate::{accesskit::Live, dialog::Dialog};
use freya::clipboard::Clipboard;
use std::time::Duration;

#[derive(Clone, PartialEq)]
pub enum GroupPart {
    Action {
        label: String,
        enabled: bool,
        on_press: EventHandler<()>,
    },
    Text(String),
    Separator,
}
impl GroupPart {
    pub fn action(label: impl Into<String>, on_press: impl Into<EventHandler<()>>) -> Self {
        Self::Action {
            label: label.into(),
            enabled: true,
            on_press: on_press.into(),
        }
    }
}
#[derive(Clone, PartialEq)]
pub struct ButtonGroup {
    pub label: String,
    pub vertical: bool,
    pub toolbar: bool,
    pub items: Vec<GroupPart>,
}

fn group_separator(t: &'static Theme, vertical: bool) -> Rect {
    let (width, height) = if vertical {
        (Size::fill(), Size::px(line::HAIRLINE))
    } else {
        (Size::px(line::HAIRLINE), Size::px(t.control.sm))
    };
    slot(rect(), "button-group-separator")
        .width(width)
        .height(height)
        .background(t.color.hairline_strong)
        .a11y_role(Role::Splitter)
}
#[derive(PartialEq)]
struct Segment {
    label: String,
    enabled: bool,
    on_press: Option<EventHandler<()>>,
    corners: CornerRadius,
    roving: Option<RovingFocus>,
    key: String,
    vertical: bool,
}
impl Component for Segment {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let own = use_a11y();
        let id = self
            .roving
            .as_ref()
            .and_then(|focus| focus.id(&self.key))
            .unwrap_or(own);
        let mut hover = use_state(|| false);
        let passive = self.on_press.is_none();
        let fill = if passive || hover() || !self.enabled {
            t.color.muted
        } else {
            t.color.background
        };
        let face = rect()
            .center()
            .height(Size::px(t.control.sm))
            .padding(Gaps::new_symmetric(0., t.pick(space(4.), space(2.5))))
            .maybe(self.vertical, |r| r.width(Size::fill()))
            .background(fill)
            .corner_radius(self.corners)
            .on_pointer_enter(move |_| hover.set_if_modified(true))
            .on_pointer_leave(move |_| hover.set_if_modified(false))
            .child(text(
                t,
                Step::Sm,
                Weight::Medium,
                if self.enabled {
                    t.color.foreground
                } else {
                    t.color.mute
                },
                self.label.clone(),
            ));
        let mut press = Press::new(id, Role::Button, self.label.clone(), t.radius.control);
        press.enabled = self.enabled && !passive;
        if let Some(focus) = self.roving.clone() {
            let from = self.key.clone();
            press.tab_stop = focus.tab_stop(None) == Some(id);
            press.on_key = Some(Callback::new(move |input: KeyInput| {
                if focus.navigate(&input.key, &from).is_some() {
                    KeyPass::Stop
                } else {
                    KeyPass::Pass
                }
            }));
        }
        let cb = self.on_press.clone();
        let button = press.use_control(slot(face, "button-group-item"), move || {
            if let Some(cb) = &cb {
                cb.call(())
            }
        });
        if passive {
            return slot(rect(), "button-group-text")
                .center()
                .height(Size::px(t.control.sm))
                .padding(Gaps::new_symmetric(0., space(3.)))
                .background(t.color.muted)
                .corner_radius(self.corners)
                .child(title(t, self.label.clone()))
                .into_element();
        }
        if self.vertical {
            button.width(Size::fill()).into_element()
        } else {
            button.into_element()
        }
    }
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.label)
    }
}
impl Component for ButtonGroup {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let radius = t.radius.control;
        let vertical = self.vertical;
        let roving = RovingFocus::use_items(
            if vertical {
                Orientation::Vertical
            } else {
                Orientation::Horizontal
            },
            self.items
                .iter()
                .enumerate()
                .filter_map(|(i, part)| match part {
                    GroupPart::Action { enabled: true, .. } if self.toolbar => Some(i.to_string()),
                    _ => None,
                }),
        );
        let mut group = slot(rect(), "button-group")
            .maybe(!vertical, |r| r.horizontal())
            .maybe(vertical, |r| r.width(Size::fill()))
            .corner_radius(radius)
            .border(hairline(t.color.hairline_strong))
            .padding(line::HAIRLINE)
            .a11y_role(if self.toolbar {
                Role::Toolbar
            } else {
                Role::Group
            })
            .a11y_alt(self.label.clone());
        for (i, p) in self.items.iter().enumerate() {
            if i != 0
                && !matches!(self.items[i - 1], GroupPart::Separator)
                && !matches!(p, GroupPart::Separator)
            {
                group = group.child(group_separator(t, vertical));
            }
            let first = if i == 0 { radius - line::HAIRLINE } else { 0. };
            let last = if i + 1 == self.items.len() {
                radius - line::HAIRLINE
            } else {
                0.
            };
            let corners = if vertical {
                CornerRadius::new(first, first, last, last)
            } else {
                CornerRadius::new(first, last, last, first)
            };
            group = match p {
                GroupPart::Text(label) => group.child(Segment {
                    label: label.clone(),
                    enabled: true,
                    on_press: None,
                    corners,
                    key: i.to_string(),
                    roving: self.toolbar.then(|| roving.clone()),
                    vertical,
                }),
                GroupPart::Separator => group.child(group_separator(t, vertical)),
                GroupPart::Action {
                    label,
                    enabled,
                    on_press,
                } => group.child(Segment {
                    label: label.clone(),
                    enabled: *enabled,
                    on_press: Some(on_press.clone()),
                    corners,
                    key: i.to_string(),
                    roving: self.toolbar.then(|| roving.clone()),
                    vertical,
                }),
            };
        }
        group
    }
}

#[derive(Clone, PartialEq)]
pub struct ButtonLink {
    pub label: String,
    pub href: String,
    pub icon: Option<Icon>,
    pub enabled: bool,
    pub on_navigate: EventHandler<String>,
}
impl Component for ButtonLink {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let mut hover = use_state(|| false);
        let href = self.href.clone();
        let radius = if self.icon.is_some() {
            t.radius.full
        } else {
            t.radius.control
        };
        let mut press = Press::new(id, Role::Link, self.label.clone(), radius);
        press.enabled = self.enabled;
        let mut face = slot(row(), "button-link")
            .corner_radius(radius)
            .height(Size::px(t.control.default))
            .center()
            .on_pointer_enter(move |_| hover.set_if_modified(true))
            .on_pointer_leave(move |_| hover.set_if_modified(false))
            .a11y_builder(move |node| node.set_url(href.clone()));
        let ink = if self.enabled {
            t.color.primary_foreground
        } else {
            t.color.mute
        };
        if let Some(symbol) = self.icon {
            face = face
                .width(Size::px(t.control.touch))
                .height(Size::px(t.control.touch))
                .background(if hover() && self.enabled {
                    t.color.hairline_strong
                } else {
                    tokens::fade(t.color.hairline_strong, 64.)
                })
                .child(icon(
                    symbol,
                    t.control.icon,
                    if self.enabled {
                        t.color.foreground
                    } else {
                        t.color.mute
                    },
                ));
        } else {
            face = face
                .padding(Gaps::new_symmetric(0., t.pick(space(5.), space(3.))))
                .background(if !self.enabled {
                    t.color.muted
                } else if hover() {
                    t.color.primary_active
                } else {
                    t.color.primary
                })
                .child(text(t, Step::Sm, Weight::Medium, ink, self.label.clone()));
        }
        let nav = self.on_navigate.clone();
        let href = self.href.clone();
        press.use_control(face, move || nav.call(href.clone()))
    }
}

pub fn icon_button(
    label: impl Into<String>,
    symbol: Icon,
    press: impl Into<EventHandler<()>>,
) -> Button {
    inline_icon_button(label, symbol, press)
        .size(ButtonSize::IconLg)
        .variant(ButtonVariant::Secondary)
        .round(true)
}

pub(super) fn inline_icon_button(
    label: impl Into<String>,
    symbol: Icon,
    press: impl Into<EventHandler<()>>,
) -> Button {
    Button::new()
        .size(ButtonSize::IconSm)
        .variant(ButtonVariant::Ghost)
        .icon_start(symbol)
        .a11y_label(label.into())
        .on_press(press)
        .slot("icon-button")
}

#[derive(Clone, PartialEq)]
pub struct CopyButton {
    pub label: String,
    pub value: String,
    pub show_result: bool,
    pub enabled: bool,
}
impl Component for CopyButton {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut status = use_state(|| None::<bool>);
        let mut sequence = use_state(|| 0usize);
        let result = match status() {
            Some(true) => "복사됨",
            Some(false) => "복사 실패",
            None => "",
        };
        let value = self.value.clone();
        let name = if result.is_empty() {
            self.label.clone()
        } else {
            result.to_owned()
        };
        let button = inline_icon_button(
            name,
            if status() == Some(true) {
                Icon::Check
            } else {
                Icon::Copy
            },
            move |()| {
                let ticket = sequence() + 1;
                sequence.set(ticket);
                status.set(Some(Clipboard::set(value.clone()).is_ok()));
                spawn(async move {
                    timer(Duration::from_secs(2)).await;
                    if sequence() == ticket {
                        status.set(None);
                    }
                });
            },
        )
        .enabled(self.enabled);
        slot(row(), "copy-button").child(button).child(
            rect()
                .a11y_role(Role::Status)
                .a11y_alt(result)
                .a11y_builder(|n| n.set_live(Live::Polite))
                .maybe(self.show_result, |r| r.child(hint(t, result))),
        )
    }
}

#[derive(Clone, PartialEq)]
pub struct ConfirmSubmit {
    pub label: String,
    pub title: String,
    pub description: String,
    pub confirm_label: String,
    pub cancel_label: String,
    pub enabled: bool,
    pub on_confirm: EventHandler<()>,
}
impl Component for ConfirmSubmit {
    fn render(&self) -> impl IntoElement {
        let id = use_a11y();
        let mut open = use_state(|| false);
        let mut consumed = use_state(|| false);
        let confirm = self.on_confirm.clone();
        let trigger = Button::new()
            .label(self.label.clone())
            .variant(ButtonVariant::Destructive)
            .a11y_id(id)
            .enabled(self.enabled)
            .on_press(move |_| {
                consumed.set(false);
                open.set(true);
            });
        let confirm = Button::new()
            .label(self.confirm_label.clone())
            .enabled(self.enabled)
            .variant(ButtonVariant::Destructive)
            .on_press(move |_| {
                if *open.peek() && !*consumed.peek() {
                    consumed.set(true);
                    open.set(false);
                    confirm.call(());
                }
            });
        let cancel = Button::new()
            .variant(ButtonVariant::Outline)
            .label(self.cancel_label.clone())
            .on_press(move |_| open.set(false));
        slot(rect(), "confirm-submit").child(trigger).child(
            Dialog::new(open)
                .title(self.title.clone())
                .description(self.description.clone())
                .return_to(id)
                .footer([cancel, confirm]),
        )
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GoogleAction {
    SignIn,
    SignUp,
    Continue,
}
impl GoogleAction {
    pub fn default_label(self) -> &'static str {
        match self {
            Self::SignIn => "Google 계정으로 로그인",
            Self::SignUp => "Google 계정으로 가입",
            Self::Continue => "Google 계정으로 계속하기",
        }
    }
}
/// 이 컨트롤은 OAuth를 시작할 콜백만 호출한다. 로고와 이름은 Google LLC의 상표다.
#[derive(Clone, PartialEq)]
pub struct GoogleSignInButton {
    pub action: GoogleAction,
    pub label: Option<String>,
    pub enabled: bool,
    pub loading: bool,
    pub on_press: EventHandler<()>,
}
impl Component for GoogleSignInButton {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let id = use_a11y();
        let mut hover = use_state(|| false);
        let enabled = self.enabled;
        let busy = self.loading;
        let label = self
            .label
            .clone()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| self.action.default_label().to_owned());
        // ui-google-mark는 어두운 화면에서도 밝은 화면의 비활성 글자색을 쓴다.
        let ink = if enabled {
            c.brand_google_ink
        } else {
            tokens::theme(t.tone, tokens::Mode::Light).color.mute
        };
        let step = t.pick(Step::Sm, Step::Base);
        let bg = if !enabled || hover() && !busy {
            c.brand_google_neutral
        } else {
            c.brand_google_fill
        };
        let mut press = Press::new(id, Role::Button, label.clone(), t.radius.control);
        press.enabled = enabled;
        let brand = ImageViewer::new((
            "google-mark",
            include_bytes!("google-mark.png") as &'static [u8],
        ))
        .width(Size::px(space(5.)))
        .height(Size::px(space(5.)))
        .a11y_builder(|node| node.set_hidden());
        // 처리 중으로 전환해도 크기가 바뀌지 않는다. 미리 잰 버튼 전체의 중앙에 놓는다.
        let mut width = use_state(|| 0.);
        let view = slot(row(), "google-sign-in-button")
            .on_sized(move |e: Event<SizedEventData>| width.set_if_modified(e.area.width()))
            .height(Size::px(t.control.lg))
            .spacing(space(2.5))
            .padding(Gaps::new_symmetric(0., space(3.)))
            .background(bg)
            .corner_radius(t.radius.control)
            .maybe(enabled, |r| r.border(hairline(c.brand_google_stroke)))
            .on_pointer_enter(move |_| hover.set_if_modified(true))
            .on_pointer_leave(move |_| hover.set_if_modified(false))
            .a11y_builder(move |n| {
                if busy {
                    n.set_busy();
                    n.set_disabled();
                    n.set_description("처리 중");
                }
            })
            .child(brand)
            .child(text(t, step, Weight::Medium, ink, label).maybe(busy, |r| r.opacity(0.)))
            .maybe(busy, |r| {
                r.child(
                    rect()
                        .position(Position::new_absolute().left(-space(3.)).top(0.))
                        .width(Size::px(width()))
                        .height(Size::px(t.control.lg))
                        .center()
                        .child(crate::button::Spinner(ink)),
                )
            });
        let cb = self.on_press.clone();
        press.use_control(view, move || {
            if !busy {
                cb.call(())
            }
        })
    }
}

#[derive(Clone, PartialEq)]
pub struct ThumbnailButton {
    pub label: String,
    pub media: Element,
    pub caption: Option<String>,
    pub badge: Option<String>,
    pub selected: Option<bool>,
    pub enabled: bool,
    pub ratio: f32,
    pub width: f32,
    pub on_press: EventHandler<()>,
}
impl Component for ThumbnailButton {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let id = use_a11y();
        let mut hover = use_state(|| false);
        let selected = self.selected;
        let on = selected == Some(true);
        let width = self.width.max(t.control.touch);
        let inset = space(1.) + line::QUOTE;
        let ratio = if self.ratio.is_finite() && self.ratio > 0. {
            self.ratio
        } else {
            1.5
        };
        let height = (width - inset - inset) / ratio;
        let mut media = slot(rect(), "thumbnail-media")
            .background(c.muted)
            .width(Size::fill())
            .height(Size::px(height))
            .corner_radius(t.radius.sm)
            .overflow(Overflow::Clip)
            .interactive(false)
            .a11y_builder(|n| n.set_hidden())
            .child(
                rect()
                    .expanded()
                    .maybe(!self.enabled, |r| r.opacity(0.5))
                    .child(self.media.clone()),
            );
        if let Some(badge) = self.badge.clone() {
            media = media.child(
                rect()
                    .position(Position::new_absolute().left(space(2.)).top(space(2.)))
                    .background(c.background)
                    .border(hairline(c.border))
                    .corner_radius(t.radius.full)
                    .padding(Gaps::new_symmetric(space(0.5), space(2.)))
                    .child(
                        title(t, badge)
                            .max_lines(1)
                            .text_overflow(TextOverflow::Ellipsis),
                    )
                    .max_width(Size::px((width - space(14.)).max(0.))),
            );
        }
        if on {
            media = media.child(
                rect()
                    .position(Position::new_absolute().right(space(2.)).top(space(2.)))
                    .background(c.primary)
                    .corner_radius(t.radius.full)
                    .padding(space(1.))
                    .child(icon(Icon::Check, t.control.icon_sm, c.primary_foreground)),
            );
        }
        let view = slot(rect(), "thumbnail-button")
            .width(Size::px(width))
            .padding(inset)
            .spacing(space(1.))
            .background(if !self.enabled {
                c.muted
            } else if on {
                c.selected
            } else if hover() {
                c.accent
            } else {
                c.background
            })
            .border(
                Border::new()
                    .width(line::QUOTE)
                    .fill(if on && self.enabled {
                        c.primary
                    } else {
                        c.border
                    }),
            )
            .corner_radius(t.radius.lg)
            .on_pointer_enter(move |_| hover.set_if_modified(true))
            .on_pointer_leave(move |_| hover.set_if_modified(false))
            .a11y_builder(move |n| {
                if let Some(value) = selected {
                    n.set_toggled(value.into());
                }
            })
            .child(media)
            .maybe_child(self.caption.clone().map(|s| {
                title(t, s)
                    .max_lines(1)
                    .text_overflow(TextOverflow::Ellipsis)
            }));
        let mut press = Press::new(id, Role::Button, self.label.clone(), t.radius.lg);
        press.enabled = self.enabled;
        let cb = self.on_press.clone();
        press.use_control(view, move || cb.call(()))
    }
}

#[derive(PartialEq)]
struct ActionSample(&'static str);
impl Component for ActionSample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut result = use_state(String::new);

        let mut selected = use_state(|| true);
        let action = match self.0 {
            "button-group" => ButtonGroup {
                label: "정렬".into(),
                vertical: false,
                toolbar: false,
                items: ["최신", "이름", "상태"]
                    .map(|name| GroupPart::action(name, move |_| result.set(format!("{name} 순"))))
                    .to_vec(),
            }
            .into_element(),
            "button-link" => ButtonLink {
                label: "설정 열기".into(),
                href: "/settings".into(),
                enabled: true,
                icon: None,
                on_navigate: EventHandler::new(move |path: String| result.set(path)),
            }
            .into_element(),
            "confirm-submit" => ConfirmSubmit {
                label: "삭제".into(),
                title: "파일을 삭제할까요?".into(),
                description: "삭제한 파일은 복구할 수 없습니다.".into(),
                confirm_label: "삭제".into(),
                cancel_label: "취소".into(),
                enabled: true,
                on_confirm: EventHandler::new(move |_| {
                    result.set("삭제 요청을 보냈습니다.".into())
                }),
            }
            .into_element(),
            "copy-button" => CopyButton {
                label: "예시 SQL 복사".into(),
                value: "SELECT 1;".into(),
                show_result: true,
                enabled: true,
            }
            .into_element(),
            "google-sign-in-button" => {
                let sign_in = |action, enabled, loading| GoogleSignInButton {
                    action,
                    label: None,
                    enabled,
                    loading,
                    on_press: EventHandler::new(move |_| result.set("로그인 요청".into())),
                };
                stack()
                    .spacing(space(3.))
                    .child(sign_in(GoogleAction::SignIn, true, false))
                    .child(sign_in(GoogleAction::SignIn, false, false))
                    .child(sign_in(GoogleAction::SignIn, true, true))
                    .child(sign_in(GoogleAction::Continue, true, false))
                    .into_element()
            }
            "icon-button" => row()
                .child(icon_button("닫기", Icon::X, move |_| {
                    result.set("닫기".into())
                }))
                .child(ButtonLink {
                    label: "도움말".into(),
                    href: "/help".into(),
                    enabled: true,
                    icon: Some(Icon::Info),
                    on_navigate: EventHandler::new(move |path: String| result.set(path)),
                })
                .into_element(),
            "thumbnail-button" => ThumbnailButton {
                label: "첫 번째 사진 선택".into(),
                media: rect()
                    .expanded()
                    .center()
                    .background(t.color.secondary)
                    .child(icon(Icon::Sparkle, space(10.), t.color.charcoal))
                    .into_element(),
                caption: Some("첫 번째 사진".into()),
                badge: Some("01".into()),
                selected: Some(selected()),
                enabled: true,
                ratio: 1.5,
                width: space(54.),
                on_press: EventHandler::new(move |_| selected.set(!selected())),
            }
            .into_element(),
            _ => unreachable!(),
        };
        rect()
            .spacing(space(2.))
            .child(action)
            .maybe(!result.read().clone().is_empty(), |r| {
                r.child(hint(t, result.read().clone()))
            })
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    const NAMES: &[&str] = &[
        "button-group",
        "button-link",
        "confirm-submit",
        "copy-button",
        "google-sign-in-button",
        "icon-button",
        "thumbnail-button",
    ];
    NAMES
        .iter()
        .find(|&&s| s == item)
        .map(|&s| ActionSample(s).into_element())
}
