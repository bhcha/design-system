//! 열린 동안 포커스를 가두는 면은 Overlay를 쓰고, 단순한 설명은 트리거에 포커스를 남긴다.
use super::*;
use crate::{
    accesskit::HasPopup,
    dialog::Dialog,
    face::shadowed,
    overlay::{Align, Overlay, Placement, TabKey, WINDOW_MARGIN},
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
            .layout(crate::dialog::Layout::Reading)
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
    fn header(&self, t: &Theme, drawer: bool) -> Rect {
        let center = drawer && !self.side.horizontal();
        let heading = slot(
            wide(),
            if drawer {
                "drawer-title"
            } else {
                "sheet-title"
            },
        )
        .a11y_role(AccessibilityRole::Heading)
        .child(
            text(
                t,
                Step::Base,
                Weight::Medium,
                t.color.foreground,
                self.title.clone(),
            )
            .maybe(center, |l| {
                l.width(Size::fill()).text_align(TextAlign::Center)
            }),
        );
        let pad = space(4.);
        slot(
            wide(),
            if drawer {
                "drawer-header"
            } else {
                "sheet-header"
            },
        )
        .spacing(space(0.5))
        .padding(Gaps::new(pad, pad, if drawer { 0. } else { pad }, pad))
        .child(heading)
        .maybe_child(self.description.as_ref().map(|v| {
            slot(
                wide(),
                if drawer {
                    "drawer-description"
                } else {
                    "sheet-description"
                },
            )
            .child(muted(t, v).maybe(center, |l| {
                l.width(Size::fill()).text_align(TextAlign::Center)
            }))
        }))
    }
    fn footer(&self, drawer: bool) -> Rect {
        let pad = space(4.);
        slot(
            wide(),
            if drawer {
                "drawer-footer"
            } else {
                "sheet-footer"
            },
        )
        .padding(Gaps::new(if drawer { 0. } else { pad }, pad, pad, pad))
        .spacing(space(2.))
        .children(
            self.footer
                .iter()
                .cloned()
                .map(|button| crate::button::FillButtonWidth(button).into_element()),
        )
    }
    fn portal(
        &self,
        t: &Theme,
        id: AccessibilityId,
        close: EventHandler<()>,
        swipe: Option<bool>,
    ) -> Overlay {
        let size = *Platform::get().current_window().root_size.read();
        let drawer = swipe.is_some();
        let outside = close.clone();
        let panel = SheetPanel {
            sheet: self.clone(),
            swipe,
            close: close.clone(),
        };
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
            .maybe(!drawer, Overlay::focus_first)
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
    fn present(&self, swipe: Option<bool>) -> Rect {
        let drawer = swipe.is_some();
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
            .maybe_child(open().then(|| self.portal(t, id, close, swipe)))
    }
}
// Overlay 안에서 포커스 묶음을 받아 드로어 자체에 첫 포커스를 둔다.
#[derive(PartialEq)]
struct SheetPanel {
    sheet: Sheet,
    // None이면 Sheet, Some이면 Drawer다. 값은 손잡이 표시 여부다.
    swipe: Option<bool>,
    close: EventHandler<()>,
}
impl Component for SheetPanel {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let close = self.close.clone();
        let size = *Platform::get().current_window().root_size.read();
        let side = self.sheet.side;
        let drawer = self.swipe.is_some();
        let handle = self.swipe == Some(true);
        let horizontal = side.horizontal();
        let width = if !horizontal {
            size.width
        } else if size.width < SM {
            size.width * 0.75
        } else {
            space(96.)
        };
        let panel_id = use_a11y();
        let mut mouse_start = use_state(|| None::<f32>);
        let mut touch_start = use_state(|| None::<(u64, f32)>);
        // 짧은 내용에서는 ScrollView가 터치 이동까지 소비하지 않게 한다.
        let scroll = use_scroll_controller(ScrollConfig::default);
        let view = ScrollView::new_controlled(scroll).drag_scrolling(
            !drawer
                || scroll
                    .bounds
                    .read()
                    .is_some_and(|(content, viewport)| content.height > viewport.height),
        );
        let stroke = line::HAIRLINE;
        let radius = if drawer { t.radius.xl } else { 0. };
        // 창과 닿지 않는 변에만 선과 곡률을 적용한다.
        let (inset, corners) = match side {
            Side::Bottom => (Gaps::new(stroke, 0., 0., 0.), (radius, radius, 0., 0.)),
            Side::Top => (Gaps::new(0., 0., stroke, 0.), (0., 0., radius, radius)),
            Side::Left => (Gaps::new(0., stroke, 0., 0.), (0., radius, radius, 0.)),
            Side::Right => (Gaps::new(0., 0., 0., stroke), (radius, 0., 0., radius)),
        };
        let panel = shadowed(t.shadow.dialog, rect());
        let panel = slot(
            panel,
            if drawer {
                "drawer-popup"
            } else {
                "sheet-content"
            },
        )
        .position(side.position())
        .width(Size::px(width))
        .maybe(horizontal, |r| {
            r.height(Size::px(size.height))
                .horizontal()
                .content(Content::Flex)
        })
        .a11y_role(AccessibilityRole::Dialog)
        .a11y_alt(self.sheet.title.clone())
        .a11y_builder(|n| n.set_modal())
        .background(t.color.popover)
        .padding(inset)
        .border(hairline(t.color.border).width(BorderWidth {
            top: inset.top(),
            right: inset.right(),
            bottom: inset.bottom(),
            left: inset.left(),
        }))
        .corner_radius(corners)
        .on_pointer_press(|e: Event<PointerEventData>| e.stop_propagation())
        .maybe(drawer, |panel| {
            // 웹 Drawer.Content처럼 터치는 면 전체에서, 마우스는 손잡이에서만 시작한다.
            let dismiss = close.clone();
            crate::overlay::in_group(panel, crate::overlay::use_focus_group())
                .a11y_id(panel_id)
                .a11y_auto_focus(true)
                .on_pointer_down(move |e: Event<PointerEventData>| {
                    if let PointerEventData::Touch(touch) = e.data() {
                        touch_start
                            .set(Some((touch.finger_id, side.distance(e.global_location()))));
                    }
                })
                .on_global_pointer_up(move |e: Event<PointerEventData>| {
                    let from = match e.data() {
                        PointerEventData::Mouse(_) if e.is_primary() => mouse_start.write().take(),
                        PointerEventData::Touch(touch) => touch_start
                            .write()
                            .take()
                            .filter(|(finger, _)| *finger == touch.finger_id)
                            .map(|(_, from)| from),
                        _ => None,
                    };
                    if let Some(from) = from
                        && side.distance(e.global_location()) - from >= space(12.)
                    {
                        dismiss.call(());
                    }
                })
        });
        let content = wide()
            .maybe(drawer, |r| slot(r, "drawer-content"))
            .maybe(horizontal, |r| {
                r.width(Size::flex(1.))
                    .height(Size::fill())
                    .content(Content::Flex)
            })
            .spacing(if drawer { 0. } else { space(4.) })
            .child(self.sheet.header(t, drawer))
            .child(if horizontal {
                wide()
                    .height(Size::flex(1.))
                    .child(ScrollArea::new(self.sheet.content.clone()).viewport(t, view.clone()))
                    .into_element()
            } else {
                self.sheet.content.clone()
            })
            .maybe_child((!self.sheet.footer.is_empty()).then(|| self.sheet.footer(drawer)));
        // 위·아래는 실제 내용만큼만 높아진다. 최대 높이를 넘길 때만 스크롤한다.
        let content = if horizontal {
            content.into_element()
        } else {
            let limit = size.height
                - stroke
                - if drawer { space(24.) } else { 0. }
                - if handle { space(3.) } else { 0. };
            view.width(Size::fill())
                .height(Size::Inner)
                .max_height(Size::px(limit.max(0.)))
                .child(content)
                .into_element()
        };
        let last = matches!(side, Side::Top | Side::Left);
        panel
            .maybe_child((handle && !last).then_some(DrawerSwipeHandle(side, mouse_start)))
            .child(content)
            .maybe_child((handle && last).then_some(DrawerSwipeHandle(side, mouse_start)))
            .maybe_child(self.sheet.show_close.then(|| {
                crate::tab_order::TabLast(
                    rect()
                        .position(Position::new_absolute().top(space(3.)).right(space(3.)))
                        .child(
                            close_button("닫기")
                                .slot(if drawer {
                                    "drawer-close"
                                } else {
                                    "sheet-close"
                                })
                                .on_press(close.clone()),
                        )
                        .into_element(),
                )
            }))
    }
}
impl Component for Sheet {
    fn render(&self) -> impl IntoElement {
        self.present(None)
    }
}
#[derive(Clone, PartialEq)]
pub struct Drawer(pub Sheet);
impl Component for Drawer {
    fn render(&self) -> impl IntoElement {
        self.0.present(Some(false))
    }
}
impl Drawer {
    /// 웹의 showSwipeHandle과 같다. 기본값은 숨김이다.
    pub fn show_swipe_handle(self, show: bool) -> impl IntoElement {
        ConfiguredDrawer(self.0, show)
    }
}
#[derive(PartialEq)]
struct ConfiguredDrawer(Sheet, bool);
impl Component for ConfiguredDrawer {
    fn render(&self) -> impl IntoElement {
        self.0.present(Some(self.1))
    }
}
#[derive(PartialEq)]
struct DrawerSwipeHandle(Side, State<Option<f32>>);
impl Component for DrawerSwipeHandle {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let Self(side, mut start) = *self;
        let (width, height, bar_width, bar_height) = if side.horizontal() {
            (Size::px(space(3.)), Size::fill(), space(1.), space(24.))
        } else {
            (Size::fill(), Size::px(space(3.)), space(24.), space(1.))
        };
        slot(rect(), "drawer-swipe-handle")
            .width(width)
            .height(height)
            .on_pointer_down(move |e: Event<PointerEventData>| {
                if e.button() == Some(MouseButton::Left) {
                    start.set(Some(side.distance(e.global_location())));
                }
            })
            .maybe(side.horizontal(), |r| r.horizontal())
            .cross_align(Alignment::Center)
            .main_align(if matches!(side, Side::Bottom | Side::Right) {
                Alignment::End
            } else {
                Alignment::Start
            })
            .a11y_builder(|n| n.set_hidden())
            .child(
                rect()
                    .width(Size::px(bar_width))
                    .height(Size::px(bar_height))
                    .background(t.color.muted)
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
    fn header(&self, t: &Theme, info: bool) -> Rect {
        let (step, weight) = if info {
            (Step::Base, Weight::Semibold)
        } else {
            (Step::Sm, Weight::Medium)
        };
        slot(wide(), "popover-header")
            .spacing(space(0.5))
            .child(
                slot(rect(), "popover-title")
                    .a11y_role(AccessibilityRole::Heading)
                    .child(text(
                        t,
                        step,
                        weight,
                        t.color.foreground,
                        self.title.clone(),
                    )),
            )
            .maybe_child(
                self.description
                    .as_ref()
                    .map(|s| slot(wide(), "popover-description").child(muted(t, s))),
            )
    }
    fn panel(&self, t: &Theme, info: bool, anchor: Area, mut bounds: State<Area>) -> Rect {
        let max_width = if info { space(80.) } else { space(72.) };
        let window = *Platform::get().current_window().root_size.read();
        let width = (window.width - WINDOW_MARGIN * 2.).clamp(0., max_width);
        let content = slot(wide(), "popover-content")
            .width(Size::px(width))
            .padding(if info { space(4.) } else { space(2.5) })
            .spacing(if info { space(2.) } else { space(2.5) })
            .a11y_role(AccessibilityRole::Dialog)
            .a11y_alt(self.title.clone())
            .child(self.header(t, info))
            .maybe_child(self.content.clone());
        let surface = floating(
            t.color.popover,
            t.color.border,
            t.shadow.popover,
            t.radius.container,
            content,
        );
        rect().child(surface).maybe(self.arrow, |wrapper| {
            // 창 가장자리에서 밀리거나 위로 뒤집힌 뒤의 실제 면을 기준으로 꼬리를 놓는다.
            let panel = bounds();
            let size = space(2.5);
            let inset = space(4.);
            let wrapper = wrapper
                .on_sized(move |e: Event<SizedEventData>| bounds.set_if_modified(e.visible_area));
            if panel.width() < inset * 2. + size {
                return wrapper;
            }
            let left = (anchor.center().x - panel.min_x() - size / 2.)
                .clamp(inset, panel.width() - inset - size);
            let above = panel.min_y() < anchor.min_y();
            let top = if above { panel.height() } else { 0. } - size / 2.;
            wrapper.child(
                slot(rect(), "popover-arrow")
                    .a11y_builder(|node| node.set_hidden())
                    // 몸체의 그림자와 바깥선을 꼬리 안쪽으로 비치지 않게 덮는다.
                    .layer(Layer::Relative(1))
                    .width(Size::px(size))
                    .height(Size::px(size))
                    .background(t.color.popover)
                    .border(hairline(t.color.border).width(BorderWidth {
                        top: line::HAIRLINE,
                        left: line::HAIRLINE,
                        ..Default::default()
                    }))
                    .rotate(if above { -135. } else { 45. })
                    .position(Position::new_absolute().left(left).top(top)),
            )
        })
    }
    fn render_panel(&self, info: bool) -> Rect {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let mut area = use_state(Area::zero);
        let bounds = use_state(Area::zero);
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
            gap: if self.arrow {
                space(3.)
            } else if info {
                space(2.)
            } else {
                space(1.)
            },
        };
        slot(rect(), "popover")
            .child(button)
            .maybe_child(open().then(|| {
                Overlay::new(
                    placement,
                    move |()| open.set(false),
                    self.panel(t, info, area(), bounds),
                )
                .return_to(id)
                .tab(TabKey::Cycle)
                .focus_first()
            }))
    }
}
impl Component for Popover {
    fn render(&self) -> impl IntoElement {
        self.render_panel(false)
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
        pop.render_panel(true)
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
        let mut measured = use_state(Size2D::zero);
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
            let size = measured();
            let gap = space(1.);
            let available = (window.width - WINDOW_MARGIN * 2.).max(0.);
            let offset = if card.is_some() { space(1.) } else { 0. };
            let x = (at.center().x - size.width / 2. + offset).clamp(
                WINDOW_MARGIN,
                (window.width - size.width - WINDOW_MARGIN).max(WINDOW_MARGIN),
            );
            let above = at.min_y() - gap - WINDOW_MARGIN;
            let below = window.height - at.max_y() - gap - WINDOW_MARGIN;
            // 툴팁은 위쪽, 미리보기 카드는 아래쪽부터 시도한다.
            let on_top = if card.is_some() {
                size.height > below && above > below
            } else {
                size.height <= above || above > below
            };
            let tooltip = card.is_none();
            let content = if let Some(card) = card {
                floating(
                    t.color.popover,
                    t.color.border,
                    t.shadow.popover,
                    t.radius.container,
                    slot(rect(), "hover-card-content")
                        .width(Size::px(available.min(space(64.))))
                        .padding(space(2.5))
                        .child(card),
                )
            } else {
                let padding = space(3.);
                let bubble = slot(shadowed(t.shadow.popover, rect()), "tooltip-content")
                    .a11y_role(AccessibilityRole::Tooltip)
                    .background(t.color.foreground)
                    .corner_radius(t.radius.container)
                    .padding(Gaps::new_symmetric(space(1.5), padding))
                    .child(text(
                        t,
                        Step::Xs,
                        Weight::Normal,
                        t.color.background,
                        self.description.clone(),
                    ));
                rect().child(bubble).maybe(size.width >= padding * 2., |r| {
                    let side = space(2.5);
                    let inset = space(0.5);
                    let left = (at.center().x - x).clamp(padding, size.width - padding) - side / 2.;
                    let top = if on_top { size.height - inset } else { inset } - side / 2.;
                    r.child(
                        rect()
                            .a11y_builder(|node| node.set_hidden())
                            .layer(Layer::Relative(1))
                            .width(Size::px(side))
                            .height(Size::px(side))
                            .background(t.color.foreground)
                            .corner_radius(inset)
                            .rotate(45.)
                            .position(Position::new_absolute().left(left).top(top)),
                    )
                })
            };
            let place = Position::new_global().left(x);
            let place = if on_top {
                place.bottom(window.height - at.min_y() + gap)
            } else {
                place.top(at.max_y() + gap)
            };
            Some(
                rect()
                    .position(place)
                    .layer(Layer::Overlay)
                    // 전역 위치여도 자동 폭은 트리거 부모의 남은 폭을 따른다.
                    // 창 기준으로 줄을 감싸고 실제 말풍선 폭으로만 정렬한다.
                    .maybe(tooltip, |r| {
                        r.width(Size::px(available.min(space(80.))))
                            .interactive(false)
                    })
                    .opacity(if size.width > 0. { 1. } else { 0. })
                    .child(content.on_sized(move |e: Event<SizedEventData>| {
                        measured.set_if_modified(e.area.size)
                    })),
            )
        } else {
            None
        };
        rect()
            .on_pointer_enter(move |_| hovering.set_if_modified(true))
            .on_pointer_move(move |_| hovering.set_if_modified(true))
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
