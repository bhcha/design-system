//! 문서와 앱 화면의 배치 및 마우스·키보드로 크기를 바꾸는 패널.
use super::*;
use crate::focus_ring::{RingSide, focus_ring, shows_ring};
use crate::overlay::{in_group, use_focus_group};

#[derive(Clone, PartialEq)]
pub struct AppShell {
    pub sidebar: Element,
    pub main: Element,
    pub sidebar_width: f32,
}
impl AppShell {
    pub fn new(sidebar: impl IntoElement, main: impl IntoElement) -> Self {
        Self {
            sidebar: sidebar.into_element(),
            main: main.into_element(),
            sidebar_width: space(64.),
        }
    }
}
impl Component for AppShell {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let width = Platform::get().current_window().root_size.read().width;
        let compact = width < space(140.);
        slot(wide(), "app-shell")
            .content(Content::Flex)
            .height(Size::fill())
            .maybe(!compact, |r| r.horizontal())
            .child(
                rect()
                    .a11y_role(AccessibilityRole::Complementary)
                    .background(t.color.muted)
                    .width(if compact {
                        Size::fill()
                    } else {
                        Size::px(self.sidebar_width)
                    })
                    .height(if compact {
                        Size::px(space(32.))
                    } else {
                        Size::fill()
                    })
                    .child(ScrollArea::new(self.sidebar.clone())),
            )
            .child(
                rect()
                    .a11y_role(AccessibilityRole::Main)
                    .width(if compact {
                        Size::fill()
                    } else {
                        Size::flex(1.)
                    })
                    .height(if compact {
                        Size::flex(1.)
                    } else {
                        Size::fill()
                    })
                    .child(ScrollArea::new(
                        wide().padding(space(6.)).child(self.main.clone()),
                    )),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct DocsShell {
    pub title: String,
    pub sidebar: Option<Element>,
    pub content: Element,
    pub toc: Option<Element>,
}
impl Component for DocsShell {
    fn render(&self) -> impl IntoElement {
        let width = Platform::get().current_window().root_size.read().width;
        let margin = if width < space(128.) {
            space(4.5)
        } else {
            space(6.)
        };
        let rail = |element: Element, length: f32| {
            rect()
                .width(Size::px(length))
                .height(Size::fill())
                .child(ScrollArea::new(element))
        };
        slot(wide(), "docs-shell")
            .content(Content::Flex)
            .horizontal()
            .height(Size::fill())
            .maybe_child(
                self.sidebar
                    .clone()
                    .filter(|_| width >= space(144.))
                    .map(|e| rail(e, space(55.))),
            )
            .child(
                rect()
                    .width(Size::flex(1.))
                    .height(Size::fill())
                    .a11y_role(AccessibilityRole::Article)
                    .a11y_alt(self.title.clone())
                    .child(ScrollArea::new(
                        wide()
                            .padding(margin)
                            .spacing(space(6.))
                            .child(self.content.clone()),
                    )),
            )
            .maybe_child(
                self.toc
                    .clone()
                    .filter(|_| width >= space(220.))
                    .map(|e| rail(e, space(52.))),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct DocsSection {
    pub title: String,
    pub body: Element,
    pub id: Option<AccessibilityId>,
}
impl Component for DocsSection {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        slot(wide(), "docs-section")
            .spacing(space(3.))
            .map(self.id, |r, id| r.a11y_id(id))
            .child(
                rect()
                    .a11y_role(AccessibilityRole::Heading)
                    .a11y_builder(|n| n.set_level(2))
                    .child(text(
                        t,
                        Step::Xl,
                        Weight::Semibold,
                        t.color.foreground,
                        self.title.clone(),
                    )),
            )
            .child(self.body.clone())
    }
}

#[derive(Clone, PartialEq)]
pub struct FaqRow {
    pub question: String,
    pub answer: Element,
}
impl FaqRow {
    pub fn new(question: impl Into<String>, answer: impl IntoElement) -> Self {
        Self {
            question: question.into(),
            answer: answer.into_element(),
        }
    }
}
impl Component for FaqRow {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        slot(wide(), "faq-row")
            .spacing(space(2.))
            .padding(Gaps::new_symmetric(space(4.), 0.))
            .border(hairline(t.color.border).width(BorderWidth {
                bottom: line::HAIRLINE,
                ..Default::default()
            }))
            .child(rect().a11y_role(AccessibilityRole::Term).child(text(
                t,
                Step::Base,
                Weight::Semibold,
                t.color.foreground,
                self.question.clone(),
            )))
            .child(
                wide()
                    .a11y_role(AccessibilityRole::Definition)
                    .child(self.answer.clone()),
            )
    }
}
#[derive(Clone, PartialEq)]
pub struct FaqList(pub Vec<FaqRow>);
impl Component for FaqList {
    fn render(&self) -> impl IntoElement {
        slot(wide(), "faq-list")
            .a11y_role(AccessibilityRole::DescriptionList)
            .children(self.0.iter().map(|item| {
                wide()
                    .key(&item.question)
                    .child(item.clone())
                    .into_element()
            }))
    }
}

#[derive(Clone, PartialEq)]
pub struct WindowTitlebar {
    pub controls_inset: bool,
    pub content: Element,
    pub actions: Vec<Element>,
}
impl WindowTitlebar {
    pub fn new(content: impl IntoElement) -> Self {
        Self {
            controls_inset: true,
            content: content.into_element(),
            actions: vec![],
        }
    }
}
impl Component for WindowTitlebar {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let leading = if self.controls_inset {
            t.control.lg * 2.
        } else {
            space(2.)
        };
        // 동작 단추를 끌기 영역의 형제로 두어 창 이동이 눌림을 가로채지 않게 한다.
        slot(row(), "window-titlebar")
            .width(Size::fill())
            .spacing(space(1.))
            .min_height(Size::px(t.control.sm))
            .padding(Gaps::new(0., space(2.), 0., 0.))
            .child(
                row()
                    .window_drag()
                    .width(Size::flex(1.))
                    .min_height(Size::px(t.control.sm))
                    .padding(Gaps::new(0., 0., 0., leading))
                    .child(self.content.clone()),
            )
            .children(self.actions.clone())
    }
}

#[derive(Clone, PartialEq)]
pub struct FloatingStickyBar {
    pub label: String,
    pub summary: Element,
    pub action: Element,
}
impl Component for FloatingStickyBar {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let gap = space(4.);
        let window = Platform::get().current_window().root_size.read().width;
        let available = (window - gap * 2.).max(0.);
        slot(row(), "floating-sticky-bar")
            .layer(Layer::Overlay)
            .a11y_role(AccessibilityRole::Region)
            .a11y_alt(self.label.clone())
            .position(Position::new_global().bottom(gap).left(gap))
            .width(Size::px(available))
            .background(tokens::fade(t.color.background, 94.))
            .border(hairline(t.color.border))
            .corner_radius(t.radius.container)
            .padding(space(3.))
            .spacing(space(3.))
            .child(rect().width(Size::flex(1.)).child(self.summary.clone()))
            .child(self.action.clone())
    }
}

#[derive(Clone, PartialEq)]
pub struct ScrollArea {
    pub body: Element,
    pub horizontal: bool,
    pub stable: bool,
    pub show_scrollbar: bool,
}
impl ScrollArea {
    pub fn new(body: impl IntoElement) -> Self {
        Self {
            body: body.into_element(),
            horizontal: false,
            stable: false,
            show_scrollbar: true,
        }
    }
    fn scrollbar(t: &'static Theme, context: ScrollBarContext) -> Element {
        let theme = ScrollBarThemePartial {
            background: Some(Preference::Specific(Color::TRANSPARENT)),
            thumb_background: Some(Preference::Specific(t.color.border)),
            hover_thumb_background: Some(Preference::Specific(t.color.hairline_strong)),
            active_thumb_background: Some(Preference::Specific(t.color.muted_foreground)),
            thumb_cross_size: Some(Preference::Specific(space(2.))),
            expanded_thumb_cross_size: Some(Preference::Specific(space(2.5))),
            ..Default::default()
        };
        slot(rect(), "scroll-area-scrollbar")
            .child(ScrollBar::new(context).theme(theme))
            .into_element()
    }
}
impl Component for ScrollArea {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let reserved = if self.stable && self.show_scrollbar {
            space(2.5)
        } else {
            0.
        };
        let inset = if self.horizontal {
            Gaps::new(0., 0., reserved, 0.)
        } else {
            Gaps::new(0., reserved, 0., 0.)
        };
        slot(wide(), "scroll-area")
            .height(Size::fill())
            .overflow(Overflow::Clip)
            .child(
                ScrollView::new()
                    .direction(if self.horizontal {
                        Direction::Horizontal
                    } else {
                        Direction::Vertical
                    })
                    .show_scrollbar(self.show_scrollbar)
                    .auto_hide_scrollbars(!self.stable)
                    .scrollbar(move |ctx| Self::scrollbar(t, ctx))
                    .child(
                        rect()
                            .padding(inset)
                            .maybe(!self.horizontal, |r| r.width(Size::fill()))
                            .child(self.body.clone()),
                    ),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct ResizablePanel {
    pub body: Element,
    pub min: f32,
    pub max: Option<f32>,
    /// 지정하면 해당 패널을 접고 이전 폭으로 복원할 수 있다.
    pub collapsed_size: Option<f32>,
    pub collapsed: Option<State<bool>>,
}
impl ResizablePanel {
    pub fn new(body: impl IntoElement) -> Self {
        Self {
            body: body.into_element(),
            min: space(20.),
            max: None,
            collapsed_size: None,
            collapsed: None,
        }
    }
    fn frame(&self, vertical: bool, size: Size) -> Rect {
        slot(rect(), "resizable-panel")
            .overflow(Overflow::Clip)
            .width(if vertical { Size::fill() } else { size.clone() })
            .height(if vertical { size } else { Size::fill() })
            .child(self.body.clone())
    }
}

#[derive(Clone, PartialEq)]
pub struct ResizablePanelGroup {
    pub first: ResizablePanel,
    pub second: ResizablePanel,
    pub vertical: bool,
    pub disabled: bool,
    pub size: Option<State<f32>>,
    pub default_size: f32,
    pub on_resize: Option<EventHandler<f32>>,
    pub label: String,
}
impl ResizablePanelGroup {
    pub fn new(first: impl IntoElement, second: impl IntoElement) -> Self {
        Self {
            first: ResizablePanel::new(first),
            second: ResizablePanel::new(second),
            vertical: false,
            disabled: false,
            size: None,
            default_size: space(48.),
            on_resize: None,
            label: "패널 크기".into(),
        }
    }
}

fn limits(total: f32, a: &ResizablePanel, b: &ResizablePanel) -> (f32, f32) {
    let min = a.min.max(total - b.max.unwrap_or(total)).max(0.).min(total);
    let max = a.max.unwrap_or(total).min(total - b.min).max(0.).min(total);
    (min.min(max), max)
}

#[derive(Clone, PartialEq)]
pub struct ResizableHandle {
    pub label: String,
    pub size: f32,
    pub on_toggle: Option<EventHandler<()>>,
    pub low: f32,
    pub high: f32,
    pub vertical: bool,
    pub disabled: bool,
    pub on_resize: EventHandler<f32>,
}
impl Component for ResizableHandle {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let focus = use_focus(id);
        let mut origin = use_state(|| None::<(f32, f32)>);
        let mut hovered = use_state(|| false);
        let toggle = self.on_toggle.clone();
        let (vertical, disabled, size, low, high) =
            (self.vertical, self.disabled, self.size, self.low, self.high);
        let grip = space(2.);
        let color = if origin().is_some() {
            t.color.foreground
        } else if hovered() {
            t.color.hairline_strong
        } else {
            t.color.border
        };
        let line = rect()
            .width(if vertical {
                Size::fill()
            } else {
                Size::px(line::HAIRLINE)
            })
            .height(if vertical {
                Size::px(line::HAIRLINE)
            } else {
                Size::fill()
            })
            .background(color);
        let resize = self.on_resize.clone();
        let keyboard = resize.clone();
        let coordinate = move |p: &PointerEventData| {
            if vertical {
                p.global_location().y as f32
            } else {
                p.global_location().x as f32
            }
        };
        let handle = slot(rect(), "resizable-handle")
            .center()
            .expanded()
            .child(line)
            .a11y_id(id)
            .a11y_role(AccessibilityRole::Splitter)
            .a11y_enabled(!disabled)
            .a11y_focusable(!disabled)
            .a11y_alt(self.label.clone())
            .a11y_builder(move |node| {
                node.set_orientation(if vertical {
                    accesskit::Orientation::Horizontal
                } else {
                    accesskit::Orientation::Vertical
                });
                node.set_numeric_value(size.into());
                node.set_min_numeric_value(low.into());
                node.set_max_numeric_value(high.into());
            })
            .maybe(!disabled, |r| {
                r.cursor(if vertical {
                    CursorIcon::RowResize
                } else {
                    CursorIcon::ColResize
                })
                .on_pointer_enter(move |_| hovered.set_if_modified(true))
                .on_pointer_leave(move |_| hovered.set_if_modified(false))
                .on_pointer_down(move |e: Event<PointerEventData>| {
                    if e.data().is_primary() {
                        id.request_focus();
                        origin.set(Some((coordinate(e.data()), size)));
                        e.stop_propagation();
                    }
                })
                .on_global_pointer_move(move |e: Event<PointerEventData>| {
                    if let Some((at, before)) = origin() {
                        resize.call((before + coordinate(e.data()) - at).clamp(low, high));
                    }
                })
                .on_global_pointer_up(move |_| origin.set_if_modified(None))
                .on_key_down(move |event: Event<KeyboardEventData>| {
                    let delta = space(4.);
                    let value = match event.key {
                        Key::Named(NamedKey::Home) => low,
                        Key::Named(NamedKey::End) => high,
                        Key::Named(NamedKey::Enter) => {
                            if let Some(cb) = &toggle {
                                event.prevent_default();
                                event.stop_propagation();
                                cb.call(());
                            }
                            return;
                        }
                        Key::Named(NamedKey::ArrowUp) if vertical => size - delta,
                        Key::Named(NamedKey::ArrowDown) if vertical => size + delta,
                        Key::Named(NamedKey::ArrowLeft) if !vertical => size - delta,
                        Key::Named(NamedKey::ArrowRight) if !vertical => size + delta,
                        _ => return,
                    };
                    event.prevent_default();
                    event.stop_propagation();
                    keyboard.call(value.clamp(low, high));
                })
            });
        focus_ring(
            !disabled && shows_ring(focus(), false),
            t.radius.sm,
            in_group(handle, use_focus_group()),
        )
        .tab_stop(id, !disabled)
        .side(RingSide::Inside)
        .width(if vertical {
            Size::fill()
        } else {
            Size::px(grip)
        })
        .height(if vertical {
            Size::px(grip)
        } else {
            Size::fill()
        })
    }
}
impl Component for ResizablePanelGroup {
    fn render(&self) -> impl IntoElement {
        let vertical = self.vertical;
        let mut extent = use_state(|| None::<f32>);
        let start = use_state(|| self.default_size);
        let mut size = self.size.unwrap_or(start);
        let (low, high) = extent()
            .map(|length| limits((length - space(2.)).max(0.), &self.first, &self.second))
            .unwrap_or((0., size().max(self.default_size)));
        let local = use_state(|| false);
        let mut left = self.first.collapsed.unwrap_or(local);
        let right = self.second.collapsed;
        let collapsed_left = self.first.collapsed_size.filter(|_| left());
        let collapsed_right = self
            .second
            .collapsed_size
            .filter(|_| right.is_some_and(|flag| flag()));
        let visible = if let Some(width) = collapsed_left {
            width.max(0.).min(high)
        } else if let (Some(width), Some(total)) = (collapsed_right, extent()) {
            (total - space(2.) - width).max(0.)
        } else {
            size().clamp(low, high)
        };
        let cb = self.on_resize.clone();
        let handle = ResizableHandle {
            label: self.label.clone(),
            size: visible,
            on_toggle: self.first.collapsed_size.map(|_| {
                EventHandler::new(move |()| {
                    let was_collapsed = *left.peek();
                    left.set(!was_collapsed);
                    if let Some(mut right) = right {
                        right.set_if_modified(false);
                    }
                })
            }),
            low,
            high,
            vertical,
            disabled: self.disabled,
            on_resize: EventHandler::new(move |new: f32| {
                left.set_if_modified(false);
                if let Some(mut right) = right {
                    right.set_if_modified(false);
                }
                size.set_if_modified(new);
                if let Some(cb) = &cb {
                    cb.call(new);
                }
            }),
        };
        slot(wide(), "resizable-panel-group")
            .content(Content::Flex)
            .height(Size::fill())
            .maybe(!vertical, |r| r.horizontal())
            .on_sized(move |e: Event<SizedEventData>| {
                extent.set_if_modified(Some(if vertical {
                    e.area.height()
                } else {
                    e.area.width()
                }))
            })
            .maybe_child(
                (collapsed_left != Some(0.)).then(|| self.first.frame(vertical, Size::px(visible))),
            )
            .child(handle)
            .maybe_child(
                (collapsed_right != Some(0.)).then(|| self.second.frame(vertical, Size::flex(1.))),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct SidePanel {
    pub title: String,
    pub overline: Option<String>,
    pub actions: Vec<Element>,
    pub body: Element,
    pub floating: bool,
    pub on_close: EventHandler<()>,
}
impl SidePanel {
    pub fn new(
        title: impl Into<String>,
        body: impl IntoElement,
        on_close: impl Into<EventHandler<()>>,
    ) -> Self {
        Self {
            title: title.into(),
            body: body.into_element(),
            actions: Vec::new(),
            overline: None,
            floating: false,
            on_close: on_close.into(),
        }
    }
    /// 오른쪽 상세 패널을 본문 옆에 둔다. 부모가 두 칸의 폭과 표시 여부를 정한다.
    pub fn resizable(self, main: impl IntoElement) -> ResizablePanelGroup {
        let mut group = ResizablePanelGroup::new(main, self);
        group.second.min = space(60.);
        group.second.max = Some(space(132.));
        group
    }
}
impl Component for SidePanel {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let close = self.on_close.clone();
        let header = row()
            .width(Size::fill())
            .spacing(space(2.))
            .padding(space(4.))
            .child(
                rect()
                    .width(Size::flex(1.))
                    .maybe_child(self.overline.as_ref().map(|v| note(t, v)))
                    .child(heading(t, &self.title)),
            )
            .children(self.actions.clone())
            .child(close_button("상세 닫기").on_press(close));
        slot(wide(), "side-panel")
            .content(Content::Flex)
            .height(Size::fill())
            .background(t.color.card)
            .a11y_role(AccessibilityRole::Complementary)
            .a11y_alt(self.title.clone())
            .overflow(Overflow::Clip)
            .maybe(self.floating, |r| {
                r.corner_radius(t.radius.container)
                    .border(hairline(t.color.border))
            })
            .maybe(!self.floating, |r| {
                r.border(hairline(t.color.border).width(BorderWidth {
                    left: line::HAIRLINE,
                    ..Default::default()
                }))
            })
            .child(header)
            .child(divider(t))
            .child(wide().height(Size::flex(1.)).child(ScrollArea::new(
                wide().padding(space(4.)).child(self.body.clone()),
            )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn both_minima_and_maxima_clamp_the_grip() {
        let mut left = ResizablePanel::new(rect());
        let mut right = ResizablePanel::new(rect());
        left.min = 100.;
        left.max = Some(400.);
        right.min = 120.;
        right.max = Some(260.);
        assert_eq!(limits(500., &left, &right), (240., 380.));
        assert_eq!(limits(90., &left, &right), (0., 0.));
    }
}
