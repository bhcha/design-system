//! 대화상자. 원본 `dialog.tsx`.
//!
//! 해부도: 덮는 색(`dialog-overlay`) → 면(`dialog-content`) →
//! 머리(`dialog-header`: `dialog-title`, `dialog-description`), 본문, 바닥(`dialog-footer`), 닫기(`dialog-close`).
//! 좁은 창에서는 보조 동작을 아래에 둔다. 포커스를 가두고 닫는 일은 `overlay`가 맡는다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, fade, line, space};

use crate::{
    button::{Button, ButtonSize, ButtonVariant},
    face::{floating, hairline},
    icon::Icon,
    key::{KeyInput, KeyPass},
    overlay::{Overlay, Placement, TabKey, in_group, move_focus, use_focus_group, use_roll},
    popup_list::by_keyboard,
    slot::slot,
    still::use_still,
    tab_order::{TabLast, use_tab_order},
    text::{heading_tracking, text},
};

/// 각 조합에서 원본 DialogContent에 주는 폭과 배치.
#[derive(Clone, Copy, PartialEq)]
pub(crate) enum Layout {
    Default,
    Video,
    Reading,
    Command,
    Help,
}
impl Layout {
    fn width(self, window: f32) -> f32 {
        let inset = (window - space(8.)).max(0.);
        match self {
            Self::Reading if window >= space(160.) => window.min(space(180.)),
            Self::Video => inset.min(space(180.)),
            Self::Help => inset.min(space(80.)),
            _ if window < space(160.) => inset,
            _ => inset.min(space(96.)),
        }
    }
}

#[derive(Clone, PartialEq)]
pub struct Dialog {
    open: State<bool>,
    layout: Layout,
    title: Cow<'static, str>,
    description: Option<Cow<'static, str>>,
    body: Option<Element>,
    footer: Vec<Element>,
    show_close: bool,
    close_label: Cow<'static, str>,
    return_to: Option<AccessibilityId>,
    on_close: Option<EventHandler<()>>,
    key: DiffKey,
}

impl Dialog {
    /// `open`이 참인 동안 뜬다. 닫을 때 거짓으로 바꾼다.
    pub fn new(open: State<bool>) -> Self {
        Self {
            open,
            layout: Layout::Default,
            title: Cow::Borrowed(""),
            description: None,
            body: None,
            footer: Vec::new(),
            show_close: true,
            close_label: Cow::Borrowed("닫기"),
            return_to: None,
            on_close: None,
            key: DiffKey::None,
        }
    }

    pub(crate) fn layout(mut self, layout: Layout) -> Self {
        self.layout = layout;
        self
    }

    /// 제목. 접근성 이름이기도 하므로 꼭 준다.
    pub fn title(mut self, title: impl Into<Cow<'static, str>>) -> Self {
        self.title = title.into();
        self
    }

    pub fn description(mut self, description: impl Into<Cow<'static, str>>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn body(mut self, body: impl IntoElement) -> Self {
        self.body = Some(body.into_element());
        self
    }

    /// 바닥의 버튼들. 오른쪽에 붙는다.
    pub fn footer(mut self, footer: impl IntoIterator<Item = impl IntoElement>) -> Self {
        self.footer = footer.into_iter().map(IntoElement::into_element).collect();
        self
    }

    /// 오른쪽 위 닫기 버튼. 적지 않으면 있다.
    pub fn show_close(mut self, show_close: bool) -> Self {
        self.show_close = show_close;
        self
    }

    pub fn close_label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.close_label = label.into();
        self
    }

    /// 닫힌 뒤 포커스를 돌려받을 조각. 적지 않으면 열릴 때 포커스가 있던 조각이다.
    /// 메뉴의 항목이 열면 그 항목은 곧 사라지므로 메뉴의 트리거를 준다.
    pub fn return_to(mut self, id: AccessibilityId) -> Self {
        self.return_to = Some(id);
        self
    }

    /// Esc, 바깥 누름, 닫기 버튼으로 닫힐 때 불린다. 앱이 `open`을 바꿔 닫을 때는 불리지 않는다.
    pub fn on_close(mut self, on_close: impl Into<EventHandler<()>>) -> Self {
        self.on_close = Some(on_close.into());
        self
    }
}

impl KeyExt for Dialog {
    fn key_mut(&mut self) -> &mut DiffKey {
        &mut self.key
    }
}

impl Component for Dialog {
    fn render(&self) -> impl IntoElement {
        let open = *self.open.read();
        rect().maybe_child(open.then(|| Opened(self.clone())))
    }

    fn render_key(&self) -> DiffKey {
        self.key.clone().or(self.default_key())
    }
}

/// 열려 있는 동안만 산다.
#[derive(PartialEq)]
struct Opened(Dialog);

impl Component for Opened {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let dialog = &self.0;
        let window = Platform::get().current_window();
        let before = use_hook(|| *window.focused_accessibility_id.peek());
        let mut open = dialog.open;
        let on_close = dialog.on_close.clone();
        let close = EventHandler::new(move |()| {
            open.set(false);
            if let Some(on_close) = &on_close {
                on_close.call(());
            }
        });
        Overlay::new(
            Placement::Centered,
            close.clone(),
            Surface {
                dialog: dialog.clone(),
                close,
            },
        )
        .vertical(match dialog.layout {
            Layout::Help => crate::overlay::Vertical::Bottom,
            Layout::Command => crate::overlay::Vertical::Third,
            _ => crate::overlay::Vertical::Center,
        })
        .tab(TabKey::Cycle)
        .return_to(dialog.return_to.unwrap_or(before))
        .on_key(|input: KeyInput| match input.key {
            Key::Named(NamedKey::Escape) => {
                by_keyboard();
                KeyPass::Pass
            }
            // 창이나 운영체제의 단축키다. 포커스를 옮기지 않는다.
            Key::Named(NamedKey::Tab)
                if input
                    .modifiers
                    .intersects(Modifiers::CONTROL | Modifiers::ALT | Modifiers::META) =>
            {
                KeyPass::Stop
            }
            _ => KeyPass::Pass,
        })
        .modal()
        .backdrop("dialog-overlay", theme.color.overlay)
    }
}

/// 열린 뒤 첫 포커스가 자리 잡기까지.
#[derive(Clone, Copy, PartialEq)]
enum Entering {
    /// 면에 포커스를 달라고 했다.
    Asked,
    /// 면에 닿아 안의 첫 조각으로 보냈다.
    Moved,
    Done,
}

#[derive(PartialEq)]
struct Surface {
    dialog: Dialog,
    close: EventHandler<()>,
}

impl Component for Surface {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let color = &theme.color;
        let still = use_still();
        let dialog = &self.dialog;
        let [surface, title_id, description_id] = [use_a11y(), use_a11y(), use_a11y()];
        let mut size = use_state(Size2D::zero);
        let roll = use_roll();

        // 안의 첫 조각으로 간다. 메뉴에서 열면 메뉴가 닫히며 포커스를 트리거로 돌려주므로 면에 닿을 때까지 다시 달라고 한다.
        // Freya는 묶음 안 이동을 키보드로 본다. 포인터로 열었으면 포커스 테두리가 보이지 않게 되돌린다.
        let window = Platform::get().current_window();
        let mode = use_hook(|| *window.navigation_mode.peek());
        let mut entering = use_state(|| Entering::Asked);
        let order = use_tab_order();
        use_side_effect(move || {
            let window = Platform::get().current_window();
            let focused = *window.focused_accessibility_id.read();
            let now = *entering.peek();
            match now {
                Entering::Asked if focused == surface => {
                    // 안의 조각들이 놓여야 차례를 안다. 놓이면 다시 불린다.
                    if order.as_ref().is_some_and(|order| !order.settled()) {
                        return;
                    }
                    entering.set(Entering::Moved);
                    match order.as_ref().and_then(|order| order.end(true)) {
                        Some(id) => id.request_focus(),
                        None => move_focus(true),
                    }
                }
                Entering::Asked => surface.request_focus(),
                Entering::Moved if focused != surface => {
                    entering.set(Entering::Done);
                    let mut navigation = window.navigation_mode;
                    navigation.set_if_modified(mode);
                }
                Entering::Moved | Entering::Done => {}
            }
        });

        let reading = dialog.layout == Layout::Reading;
        let help = dialog.layout == Layout::Help;
        let command = dialog.layout == Layout::Command;
        let title_step = match dialog.layout {
            Layout::Reading => Step::Xl,
            Layout::Help => Step::Sm,
            _ => theme.pick(Step::Base, Step::Xl),
        };
        let heading = text(
            theme,
            title_step,
            if reading {
                Weight::Semibold
            } else {
                theme.pick(Weight::Medium, Weight::Semibold)
            },
            color.popover_foreground,
            dialog.title.clone(),
        );
        let heading = if theme.is_app() {
            heading_tracking(heading, theme, title_step)
        } else {
            heading
        };
        let described = dialog.description.is_some();
        let head = rect()
            .width(Size::fill())
            .spacing(if help {
                space(3.)
            } else if reading {
                space(1.)
            } else {
                space(2.)
            })
            .child(
                slot(rect(), "dialog-title")
                    .a11y_id(title_id)
                    .a11y_role(AccessibilityRole::Heading)
                    .a11y_builder(|node| node.set_level(2))
                    .width(Size::fill())
                    .child(heading),
            )
            .maybe_child(dialog.description.clone().map(|words| {
                slot(rect(), "dialog-description")
                    .a11y_id(description_id)
                    .width(Size::fill())
                    .child(text(
                        theme,
                        Step::Sm,
                        Weight::Normal,
                        color.muted_foreground,
                        words,
                    ))
            }));
        // 긴 제목은 줄을 바꾸고 한 줄 제목도 닫기 버튼 높이를 확보한다.
        let head = if reading && dialog.show_close {
            rect()
                .horizontal()
                .content(Content::Flex)
                .width(Size::fill())
                .child(head.width(Size::flex(1.)))
                .child(
                    rect()
                        .width(Size::px(theme.control.sm + space(3.)))
                        .height(Size::px(theme.control.sm)),
                )
        } else {
            head.maybe(dialog.show_close, |r| {
                r.padding(Gaps::new(0., space(8.), 0., 0.))
            })
        };
        let head = slot(head, "dialog-header");
        let content = rect()
            .width(Size::fill())
            .padding(match dialog.layout {
                Layout::Command => 0.,
                Layout::Reading => space(6.),
                _ => space(4.),
            })
            .maybe(help, |r| {
                r.padding(Gaps::new(space(4.), space(4.), space(3.), space(4.)))
            })
            .spacing(if help { space(3.) } else { space(4.) })
            .maybe_child((!command).then_some(head))
            .maybe_child(
                dialog
                    .body
                    .clone()
                    .map(|body| rect().width(Size::fill()).child(body)),
            );
        let compact = !help && window.root_size.read().width < space(160.);
        let footer = (!dialog.footer.is_empty()).then(|| {
            let mut buttons = dialog.footer.clone();
            if compact {
                buttons.reverse();
            }
            slot(rect(), "dialog-footer")
                .width(Size::fill())
                .maybe(!compact, |row| row.horizontal().main_align(Alignment::End))
                .spacing(space(2.))
                .padding(Gaps::new(
                    if help {
                        0.
                    } else {
                        theme.pick(space(4.) + line::HAIRLINE, space(1.))
                    },
                    space(4.),
                    space(4.),
                    space(4.),
                ))
                .maybe(!theme.is_app() && !help, |footer| {
                    footer
                        .background(fade(color.muted, 50.))
                        .border(hairline(color.border).width(BorderWidth {
                            top: line::HAIRLINE,
                            ..BorderWidth::default()
                        }))
                })
                .children(buttons)
        });
        let close = dialog.show_close.then(|| {
            let close = self.close.clone();
            // 원본의 닫기는 오른쪽 위에 보이지만 DOM에서는 맨 뒤다.
            let inset = if reading { space(6.) } else { space(2.) };
            let button = rect()
                .position(Position::new_absolute().top(inset).right(inset))
                .child(
                    Button::new()
                        .variant(ButtonVariant::Ghost)
                        .size(ButtonSize::IconSm)
                        .icon_start(Icon::X)
                        .a11y_label(dialog.close_label.clone())
                        .slot("dialog-close")
                        .on_press(move |()| close.call(())),
                );
            TabLast(button.into_element())
        });
        // 안의 빈 곳을 누르면 면이 포커스를 받는다. 다른 조각이 듣지 않는 자리만 여기 닿는다.
        let empty = rect()
            .position(Position::new_absolute().top(0.).left(0.))
            .layer(Layer::Relative(-1))
            .width(Size::px(size().width))
            .height(Size::px(size().height))
            .on_pointer_down(move |_| surface.request_focus());

        let window = *window.root_size.read();
        let (mut seen, mut height) = (roll.view, roll.content);
        let view = ScrollView::new_controlled(roll.scroll)
            .on_sized(move |event: Event<SizedEventData>| seen.set_if_modified(Some(event.area)))
            .width(Size::fill())
            .height(Size::Inner)
            .max_height(Size::px((window.height - space(8.)).max(0.)))
            .show_scrollbar(!still)
            .child(
                rect()
                    .width(Size::fill())
                    .on_wheel(move |_| roll.by_hand())
                    // 화살표는 넘치는 면을 밀기만 한다. 막지 않으면 스크롤 상자가 삼킨 뒤 Freya가 묶음 안에서 포커스를 옮긴다.
                    .on_key_down(move |event: Event<KeyboardEventData>| {
                        if roll.key(&event.key, event.modifiers) {
                            event.prevent_default();
                            event.stop_propagation();
                        }
                    })
                    .on_sized(move |event: Event<SizedEventData>| {
                        size.set_if_modified(event.area.size);
                        height.set_if_modified(event.area.height());
                    })
                    .child(empty)
                    .child(content)
                    .maybe_child(footer)
                    .maybe_child(close),
            );
        let label = dialog.title.clone();
        let panel = slot(
            floating(
                color.popover,
                color.border,
                theme.shadow.dialog,
                theme.radius.container,
                rect(),
            ),
            "dialog-content",
        )
        .a11y_id(surface)
        .a11y_role(AccessibilityRole::Dialog)
        .a11y_builder(move |node| {
            node.set_modal();
            if command {
                node.set_label(label.to_string());
            } else {
                node.set_labelled_by([title_id]);
            }
            if described {
                node.set_described_by([description_id]);
            }
        })
        .width(Size::px(dialog.layout.width(window.width)))
        .overflow(Overflow::Clip)
        // 면에 포커스가 있을 때의 키. 듣는 이가 없으면 겹침 면까지 올라가지도 않는다.
        .on_key_down(move |event: Event<KeyboardEventData>| {
            // 안에 받을 조각이 없었다. 나중에 생긴 조각으로 갈 때 키보드 모드를 되돌리지 않게 한다.
            if *entering.peek() == Entering::Moved {
                entering.set(Entering::Done);
            }
            roll.tab_down(&event.key, event.modifiers);
            if surface.is_focused() && roll.key(&event.key, event.modifiers) {
                event.prevent_default();
                event.stop_propagation();
            }
        })
        .child(view);
        in_group(roll.follow_tab(panel), use_focus_group())
    }
}

/// 대화상자의 열림 상태와 같은 값에 연결하는 실행 버튼.
pub fn dialog_trigger(
    mut open: State<bool>,
    button: Button,
    on_open: impl Into<EventHandler<()>>,
) -> Button {
    let on_open = on_open.into();
    button
        .slot("dialog-trigger")
        .has_popup(accesskit::HasPopup::Dialog)
        .expanded(open())
        .on_press(move |()| {
            open.set(true);
            on_open.call(());
        })
}
