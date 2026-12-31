//! 열린 동안 포커스를 가두는 면은 Overlay를 쓰고, 단순한 설명은 트리거에 포커스를 남긴다.
use super::*;
use crate::{
    accesskit::HasPopup,
    dialog::Dialog,
    overlay::{Align, Overlay, Placement, TabKey},
};
use std::time::Duration;

#[derive(Clone, PartialEq)]
pub struct ModalDialog {
    pub trigger: Button,
    pub open: Option<State<bool>>,
    pub title: String,
    pub description: Option<String>,
    pub body: Element,
    pub footer: Vec<Element>,
    pub on_change: Option<EventHandler<bool>>,
}
impl ModalDialog {
    pub fn new(trigger: Button, title: impl Into<String>, body: impl IntoElement) -> Self {
        Self {
            trigger,
            title: title.into(),
            open: None,
            description: None,
            body: body.into_element(),
            footer: Vec::new(),
            on_change: None,
        }
    }
}
impl Component for ModalDialog {
    fn render(&self) -> impl IntoElement {
        let id = use_a11y();
        let local = use_state(|| false);
        let mut open = self.open.unwrap_or(local);
        let (opened, closed) = (self.on_change.clone(), self.on_change.clone());
        let trigger = self
            .trigger
            .clone()
            .a11y_id(id)
            .has_popup(HasPopup::Dialog)
            .expanded(open())
            .on_press(move |()| {
                open.set(true);
                if let Some(cb) = &opened {
                    cb.call(true);
                }
            });
        let mut dialog = Dialog::new(open)
            .title(self.title.clone())
            .body(self.body.clone())
            .return_to(id)
            .footer(self.footer.clone())
            .on_close(move |()| {
                if let Some(cb) = &closed {
                    cb.call(false);
                }
            });
        if let Some(description) = &self.description {
            dialog = dialog.description(description.clone());
        }
        slot(rect(), "modal-dialog").child(trigger).child(dialog)
    }
}

#[derive(Clone, PartialEq)]
pub struct AlertDialog {
    pub trigger: Button,
    pub title: String,
    pub description: String,
    pub media: Option<Element>,
    pub action: String,
    pub cancel: String,
    pub open: Option<State<bool>>,
    pub on_action: EventHandler<()>,
    pub on_cancel: Option<EventHandler<()>>,
    pub disabled: bool,
    pub destructive: bool,
}
impl AlertDialog {
    pub fn new(
        trigger: Button,
        title: impl Into<String>,
        description: impl Into<String>,
        action: impl Into<String>,
        on_action: impl Into<EventHandler<()>>,
    ) -> Self {
        Self {
            trigger,
            title: title.into(),
            description: description.into(),
            media: None,
            action: action.into(),
            cancel: "취소".into(),
            open: None,
            on_action: on_action.into(),
            on_cancel: None,
            disabled: false,
            destructive: false,
        }
    }
    fn header(&self, t: &Theme) -> Rect {
        slot(wide(), "alert-dialog-header")
            .spacing(space(2.))
            .maybe_child(
                self.media
                    .clone()
                    .map(|m| slot(rect(), "alert-dialog-media").child(m)),
            )
            .child(
                slot(rect(), "alert-dialog-title")
                    .a11y_role(AccessibilityRole::Heading)
                    .child(text(
                        t,
                        Step::Lg,
                        Weight::Semibold,
                        t.color.foreground,
                        self.title.clone(),
                    )),
            )
            .child(slot(wide(), "alert-dialog-description").child(muted(t, &self.description)))
    }
    fn footer(&self, mut open: State<bool>, cancel: EventHandler<()>) -> Rect {
        let action = self.on_action.clone();
        let button = Button::new()
            .slot("alert-dialog-action")
            .label(self.action.clone())
            .enabled(!self.disabled)
            .variant(if self.destructive {
                ButtonVariant::Destructive
            } else {
                ButtonVariant::Default
            })
            .on_press(move |()| {
                open.set(false);
                action.call(());
            });
        slot(row(), "alert-dialog-footer")
            .width(Size::fill())
            .spacing(space(2.))
            .main_align(Alignment::End)
            .child(
                outline(&self.cancel)
                    .slot("alert-dialog-cancel")
                    .on_press(cancel),
            )
            .child(button)
    }
    fn portal(&self, t: &Theme, open: State<bool>, id: AccessibilityId) -> Overlay {
        let cancel = self.on_cancel.clone();
        let mut opened = open;
        let cancel = EventHandler::new(move |()| {
            opened.set(false);
            if let Some(cb) = &cancel {
                cb.call(());
            }
        });
        let width = Platform::get().current_window().root_size.read().width;
        let panel = floating(
            t.color.popover,
            t.color.border,
            t.shadow.dialog,
            t.radius.container,
            slot(wide(), "alert-dialog-content")
                .width(Size::px(space(96.).min((width - space(8.)).max(0.))))
                .a11y_role(AccessibilityRole::AlertDialog)
                .a11y_alt(self.title.clone())
                .a11y_builder({
                    let description = self.description.clone();
                    move |node| {
                        node.set_modal();
                        node.set_description(description);
                    }
                })
                .padding(space(4.))
                .spacing(space(4.))
                .child(self.header(t))
                .child(self.footer(open, cancel.clone())),
        );
        // 배경 누름은 무시한다. Esc는 취소 버튼과 같은 길을 쓴다.
        Overlay::new(Placement::Centered, |()| {}, panel)
            .modal()
            .tab(TabKey::Cycle)
            .return_to(id)
            .focus_first()
            .backdrop("alert-dialog-overlay", t.color.overlay)
            .on_key(move |input: KeyInput| {
                if input.key == Key::Named(NamedKey::Escape) {
                    cancel.call(());
                    KeyPass::Stop
                } else {
                    KeyPass::Pass
                }
            })
    }
}
impl Component for AlertDialog {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let local = use_state(|| false);
        let mut open = self.open.unwrap_or(local);
        let trigger = self
            .trigger
            .clone()
            .slot("alert-dialog-trigger")
            .has_popup(HasPopup::Dialog)
            .a11y_id(id)
            .expanded(open())
            .on_press(move |()| open.set(true));
        slot(rect(), "alert-dialog")
            .child(trigger)
            .maybe_child(open().then(|| self.portal(t, open, id)))
    }
}

#[derive(Clone, Copy, PartialEq, Debug, Default)]
pub enum Side {
    Left,
    #[default]
    Right,
    Top,
    Bottom,
}
impl Side {
    fn position(self) -> Position {
        let p = Position::new_absolute();
        match self {
            Self::Left | Self::Top => p.top(0.).left(0.),
            Self::Bottom => p.bottom(0.).left(0.),
            Self::Right => p.top(0.).right(0.),
        }
    }
    fn distance(self, p: CursorPoint) -> f32 {
        (match self {
            Self::Left => -p.x,
            Self::Right => p.x,
            Self::Top => -p.y,
            Self::Bottom => p.y,
        }) as f32
    }
    fn horizontal(self) -> bool {
        matches!(self, Self::Left | Self::Right)
    }
}

#[derive(Clone, PartialEq)]
pub struct Sheet {
    pub open: Option<State<bool>>,
    pub title: String,
    pub trigger: Button,
    pub description: Option<String>,
    pub content: Element,
    pub side: Side,
    pub footer: Vec<Element>,
    pub show_close: bool,
    pub on_change: Option<EventHandler<bool>>,
}
impl Sheet {
    pub fn new(trigger: Button, title: impl Into<String>, content: impl IntoElement) -> Self {
        Self {
            open: None,
            title: title.into(),
            trigger,
            description: None,
            content: content.into_element(),
            side: Side::Right,
            footer: vec![],
            show_close: true,
            on_change: None,
        }
    }
    pub fn side(mut self, side: Side) -> Self {
        self.side = side;
        self
    }
    fn header(&self, t: &Theme, close: EventHandler<()>) -> Rect {
        let heading = slot(rect(), "sheet-title")
            .a11y_role(AccessibilityRole::Heading)
            .child(text(
                t,
                Step::Base,
                Weight::Semibold,
                t.color.foreground,
                self.title.clone(),
            ));
        slot(wide(), "sheet-header")
            .spacing(space(1.))
            .padding(space(4.))
            .child(
                row()
                    .width(Size::fill())
                    .child(rect().width(Size::flex(1.)).child(heading))
                    .maybe_child(
                        self.show_close
                            .then(|| close_button("닫기").slot("sheet-close").on_press(close)),
                    ),
            )
            .maybe_child(
                self.description
                    .as_ref()
                    .map(|v| slot(wide(), "sheet-description").child(muted(t, v))),
            )
    }
    fn footer(&self) -> Rect {
        slot(wide(), "sheet-footer")
            .padding(space(4.))
            .spacing(space(2.))
            .children(self.footer.clone())
    }
    fn portal(
        &self,
        t: &Theme,
        id: AccessibilityId,
        close: EventHandler<()>,
        drawer: bool,
    ) -> Overlay {
        let size = *Platform::get().current_window().root_size.read();
        let horizontal = self.side.horizontal();
        let width = if horizontal {
            space(96.).min(size.width * 0.75)
        } else {
            size.width
        };
        let height = if horizontal {
            size.height
        } else {
            (size.height - space(12.)).min(space(80.)).max(0.)
        };
        let outside = close.clone();
        let panel = slot(
            rect(),
            if drawer {
                "drawer-content"
            } else {
                "sheet-content"
            },
        )
        .position(self.side.position())
        .width(Size::px(width))
        .height(Size::px(height))
        .content(Content::Flex)
        .a11y_role(AccessibilityRole::Dialog)
        .a11y_alt(self.title.clone())
        .a11y_builder(|n| n.set_modal())
        .background(if drawer {
            t.color.popover
        } else {
            t.color.background
        })
        .border(hairline(t.color.border))
        .maybe(drawer, |r| r.corner_radius(t.radius.xl))
        .on_pointer_press(|e: Event<PointerEventData>| e.stop_propagation())
        .maybe_child(drawer.then(|| DrawerSwipeHandle {
            side: self.side,
            close: close.clone(),
        }))
        .child(self.header(t, close.clone()))
        .child(
            wide()
                .height(Size::flex(1.))
                .child(ScrollArea::new(self.content.clone())),
        )
        .maybe_child((!self.footer.is_empty()).then(|| self.footer()));
        let placement = rect()
            .width(Size::px(size.width))
            .height(Size::px(size.height))
            .on_pointer_press(move |e: Event<PointerEventData>| {
                if e.data().is_primary() {
                    outside.call(());
                }
                e.stop_propagation();
            })
            .child(panel);
        Overlay::new(Placement::Centered, close, placement)
            .tab(TabKey::Cycle)
            .modal()
            .focus_first()
            .return_to(id)
            .backdrop(
                if drawer {
                    "drawer-overlay"
                } else {
                    "sheet-overlay"
                },
                t.color.overlay,
            )
    }
    fn present(&self, drawer: bool) -> Rect {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let local = use_state(|| false);
        let mut open = self.open.unwrap_or(local);
        let (opened, closed) = (self.on_change.clone(), self.on_change.clone());
        let close = EventHandler::new(move |()| {
            open.set(false);
            if let Some(cb) = &closed {
                cb.call(false);
            }
        });
        let trigger = self
            .trigger
            .clone()
            .slot(if drawer {
                "drawer-trigger"
            } else {
                "sheet-trigger"
            })
            .has_popup(HasPopup::Dialog)
            .a11y_id(id)
            .expanded(open())
            .on_press(move |()| {
                open.set(true);
                if let Some(cb) = &opened {
                    cb.call(true);
                }
            });
        slot(rect(), if drawer { "drawer" } else { "sheet" })
            .child(trigger)
            .maybe_child(open().then(|| self.portal(t, id, close, drawer)))
    }
}
impl Component for Sheet {
    fn render(&self) -> impl IntoElement {
        self.present(false)
    }
}
#[derive(Clone, PartialEq)]
pub struct Drawer(pub Sheet);
impl Component for Drawer {
    fn render(&self) -> impl IntoElement {
        self.0.present(true)
    }
}
#[derive(Clone, PartialEq)]
struct DrawerSwipeHandle {
    side: Side,
    close: EventHandler<()>,
}
impl Component for DrawerSwipeHandle {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut start = use_state(|| None::<f32>);
        let side = self.side;
        let close = self.close.clone();
        slot(wide(), "drawer-swipe-handle")
            .center()
            .height(Size::px(space(5.)))
            .on_pointer_down(move |e: Event<PointerEventData>| {
                if e.data().is_primary() {
                    start.set(Some(side.distance(e.global_location())));
                }
            })
            .on_global_pointer_up(move |e: Event<PointerEventData>| {
                let from = start.write().take();
                if let Some(from) = from
                    && side.distance(e.global_location()) - from >= space(12.)
                {
                    close.call(());
                }
            })
            .child(
                rect()
                    .width(Size::px(space(12.)))
                    .height(Size::px(space(1.)))
                    .background(t.color.border)
                    .corner_radius(t.radius.full),
            )
    }
}
#[derive(Clone, PartialEq)]
pub struct DocsMobileMenu {
    pub open: State<bool>,
    pub title: String,
    pub groups: Vec<NavGroup>,
    pub route: Route,
}
impl Component for DocsMobileMenu {
    fn render(&self) -> impl IntoElement {
        let mut open = self.open;
        let route = self.route.clone();
        let links = DocsSideNav {
            title: self.title.clone(),
            groups: self.groups.clone(),
            route: Route {
                current: route.current,
                on_navigate: Some(EventHandler::new(move |target: String| {
                    open.set(false);
                    route.go(&target);
                })),
            },
        };
        let mut sheet = Sheet::new(outline("문서 메뉴"), &self.title, links).side(Side::Left);
        sheet.open = Some(open);
        sheet
    }
}
#[derive(Clone, PartialEq)]
pub struct Popover {
    pub trigger: Button,
    pub title: String,
    pub description: Option<String>,
    pub content: Option<Element>,
    pub open: Option<State<bool>>,
    pub align: Align,
    pub arrow: bool,
}
impl Popover {
    pub fn new(trigger: Button, title: impl Into<String>) -> Self {
        Self {
            trigger,
            title: title.into(),
            description: None,
            content: None,
            open: None,
            align: Align::Center,
            arrow: false,
        }
    }
    fn header(&self, t: &Theme) -> Rect {
        slot(wide(), "popover-header")
            .spacing(space(1.))
            .child(
                slot(rect(), "popover-title")
                    .a11y_role(AccessibilityRole::Heading)
                    .child(heading(t, &self.title)),
            )
            .maybe_child(
                self.description
                    .as_ref()
                    .map(|s| slot(wide(), "popover-description").child(muted(t, s))),
            )
    }
    fn panel(&self, t: &Theme) -> Rect {
        let window = *Platform::get().current_window().root_size.read();
        let width = (window.width - crate::overlay::WINDOW_MARGIN * 2.).clamp(0., space(72.));
        let content = slot(wide(), "popover-content")
            .width(Size::px(width))
            .padding(space(4.))
            .spacing(space(2.))
            .a11y_role(AccessibilityRole::Dialog)
            .a11y_alt(self.title.clone())
            .child(self.header(t))
            .maybe_child(self.content.clone());
        let arrow = self.arrow.then(|| {
            let left = width / 2. - space(1.);
            rect()
                .width(Size::px(space(2.)))
                .height(Size::px(space(2.)))
                .background(t.color.popover)
                .border(hairline(t.color.border))
                .rotate(45.)
                .position(Position::new_absolute().left(left).top(-space(1.)))
        });
        rect().maybe_child(arrow).child(floating(
            t.color.popover,
            t.color.border,
            t.shadow.popover,
            t.radius.container,
            content,
        ))
    }
}
impl Component for Popover {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let mut area = use_state(Area::zero);
        let local = use_state(|| false);
        let mut open = self.open.unwrap_or(local);
        let button = self
            .trigger
            .clone()
            .slot("popover-trigger")
            .a11y_id(id)
            .has_popup(HasPopup::Dialog)
            .expanded(open())
            .on_press(move |()| open.set(true))
            .on_sized(move |at| area.set_if_modified(at));
        let placement = Placement::Anchored {
            anchor: area(),
            align: self.align,
            gap: space(2.),
        };
        slot(rect(), "popover")
            .child(button)
            .maybe_child(open().then(|| {
                Overlay::new(placement, move |()| open.set(false), self.panel(t))
                    .return_to(id)
                    .tab(TabKey::Cycle)
                    .focus_first()
            }))
    }
}
#[derive(Clone, PartialEq)]
pub struct InfoPopover {
    pub trigger: String,
    pub title: String,
    pub content: Element,
}
impl Component for InfoPopover {
    fn render(&self) -> impl IntoElement {
        let mut pop = Popover::new(ghost(&self.trigger).icon_end(Icon::Info), &self.title);
        pop.content = Some(self.content.clone());
        pop
    }
}

/// 설명을 여는 지연 시간과 닫는 지연 시간. 중첩된 표본에서만 설정을 바꿀 수 있다.
#[derive(Clone, Copy, PartialEq)]
pub struct TooltipDelay {
    pub show: Duration,
    pub hide: Duration,
}
impl Default for TooltipDelay {
    fn default() -> Self {
        Self {
            show: Duration::from_millis(400),
            hide: Duration::from_millis(140),
        }
    }
}
#[derive(Clone, PartialEq)]
pub struct TooltipProvider {
    pub delay: TooltipDelay,
    pub children: Vec<Element>,
}
impl Component for TooltipProvider {
    fn render(&self) -> impl IntoElement {
        use_provide_context(|| self.delay);
        row().spacing(space(2.)).children(self.children.clone())
    }
}

#[derive(Clone, PartialEq)]
pub struct Tooltip {
    pub trigger: Button,
    pub description: String,
    pub disabled: bool,
}
impl Tooltip {
    pub fn new(trigger: Button, description: impl Into<String>) -> Self {
        Self {
            trigger,
            description: description.into(),
            disabled: false,
        }
    }
    fn preview(&self, card: Option<Element>) -> Rect {
        let t = use_consume::<&'static Theme>();
        let delay = use_try_consume::<TooltipDelay>().unwrap_or_default();
        let id = use_a11y();
        let focus = use_focus(id);
        let mut area = use_state(Area::zero);
        let mut open = use_state(|| false);
        let mut hovering = use_state(|| false);
        let mut version = use_state(|| 0u64);
        let wants_open = !self.disabled && (hovering() || focus() == Focus::Keyboard);
        use_side_effect_with_deps(&wants_open, move |want| {
            let want = *want;
            let ticket = version.peek().wrapping_add(1);
            version.set(ticket);
            spawn(async move {
                timer(if want { delay.show } else { delay.hide }).await;
                if *version.peek() == ticket {
                    open.set_if_modified(want);
                }
            });
        });
        let trigger = self
            .trigger
            .clone()
            .a11y_id(id)
            .slot(if card.is_some() {
                "hover-card-trigger"
            } else {
                "tooltip-trigger"
            })
            .on_sized(move |a| area.set_if_modified(a));
        let popup = if open() && !self.disabled {
            let window = *Platform::get().current_window().root_size.read();
            let at = area();
            let width = (window.width - space(4.)).max(0.).min(if card.is_some() {
                space(64.)
            } else {
                space(44.)
            });
            let x = (at.center().x - width / 2.)
                .clamp(space(1.), (window.width - width - space(1.)).max(space(1.)));
            let content = if let Some(card) = card {
                floating(
                    t.color.popover,
                    t.color.border,
                    t.shadow.popover,
                    t.radius.lg,
                    slot(wide(), "hover-card-content")
                        .padding(space(2.5))
                        .child(card),
                )
            } else {
                slot(wide(), "tooltip-content")
                    .a11y_role(AccessibilityRole::Tooltip)
                    .background(t.color.foreground)
                    .corner_radius(t.radius.container)
                    .padding(Gaps::new_symmetric(space(1.5), space(2.5)))
                    .child(text(
                        t,
                        Step::Xs,
                        Weight::Normal,
                        t.color.background,
                        self.description.clone(),
                    ))
            };
            let place = Position::new_global().left(x);
            let place = if at.max_y() + space(28.) > window.height {
                place.bottom(window.height - at.min_y() + space(1.))
            } else {
                place.top(at.max_y() + space(1.))
            };
            Some(
                rect()
                    .position(place)
                    .layer(Layer::Overlay)
                    .width(Size::px(width))
                    .child(content),
            )
        } else {
            None
        };
        rect()
            .on_pointer_enter(move |_| hovering.set_if_modified(true))
            .on_pointer_leave(move |_| hovering.set_if_modified(false))
            .on_global_key_down(move |e: Event<KeyboardEventData>| {
                if e.key == Key::Named(NamedKey::Escape) {
                    let next = version.peek().wrapping_add(1);
                    version.set(next);
                    open.set_if_modified(false);
                }
            })
            .child(trigger)
            .maybe_child(popup)
    }
}
impl Component for Tooltip {
    fn render(&self) -> impl IntoElement {
        self.preview(None)
    }
}
#[derive(Clone, PartialEq)]
pub struct HoverCard {
    pub trigger: Button,
    pub content: Element,
}
impl Component for HoverCard {
    fn render(&self) -> impl IntoElement {
        Tooltip::new(self.trigger.clone(), "").preview(Some(self.content.clone()))
    }
}
