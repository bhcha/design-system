//! 옆 메뉴. 고정형 Sidebar와 화면을 나누고 접는 SidebarProvider를 제공한다.
//!
//! 해부도: `sidebar` → `sidebar-content`(세로 스크롤) → 길 찾기 구역 → `sidebar-group`
//! → `sidebar-group-label`, `sidebar-menu` → `sidebar-menu-item` → `sidebar-menu-button`(아이콘, 글).
//! 톤과 크기에 따라 달라지는 치수는 `metrics` 하나에 있다. 좁은 화면에서는 본문을 가리지 않게 패널을 따로 연다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};

use crate::{
    accesskit::AriaCurrent,
    button::{Button, ButtonSize, ButtonVariant, is_command_enter},
    focus_ring::{focus_ring, shows_ring},
    icon::{Icon, icon},
    input::Input,
    key::{KeyInput, forget_press_origin, use_press_keys, use_tab_from_here},
    overlay::{in_group, use_focus_group},
    parts::scroller::Scroller,
    slot::slot,
    text::text,
};

/// 메뉴의 치수. `Md`는 설정 화면용이고 앱 톤에서만 모습이 달라진다.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum SidebarSize {
    #[default]
    Default,
    Md,
}

struct Metrics {
    row: f32,
    /// 행과 묶음 이름의 좌우 여백.
    side: f32,
    /// 행 사이.
    gap: f32,
    radius: f32,
    step: Step,
    /// 고르지 않은 행의 굵기. 고른 행은 늘 medium이다.
    weight: Weight,
    label_step: Step,
    label_weight: Weight,
}

fn metrics(theme: &Theme, size: SidebarSize) -> Metrics {
    if theme.is_app() && size == SidebarSize::Md {
        return Metrics {
            row: theme.control.md,
            side: theme.space(2.5),
            gap: theme.space(1.),
            radius: theme.radius.control,
            step: Step::Base,
            weight: Weight::Medium,
            label_step: Step::Sm,
            label_weight: Weight::Book,
        };
    }
    Metrics {
        row: theme.control.sm,
        side: theme.space(2.),
        gap: theme.pick(0., theme.space(0.5)),
        radius: theme.pick(theme.radius.md, theme.radius.control),
        step: Step::Sm,
        weight: Weight::Normal,
        label_step: Step::Xs,
        label_weight: Weight::Medium,
    }
}

/// 행 하나. `id`는 목록 안에서 하나뿐이어야 한다. 목록이 바뀌어도 포커스와 올림이 제 행에 남는다.
#[derive(Clone, PartialEq)]
pub struct SidebarItem {
    id: Cow<'static, str>,
    title: Cow<'static, str>,
    icon: Icon,
    active: bool,
    enabled: bool,
    on_press: Option<EventHandler<()>>,
    badge: Option<String>,
    action: Option<Button>,
    children: Vec<SidebarItem>,
    skeleton: bool,
}

impl SidebarItem {
    pub fn new(
        id: impl Into<Cow<'static, str>>,
        title: impl Into<Cow<'static, str>>,
        icon: Icon,
    ) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            icon,
            active: false,
            enabled: true,
            on_press: None,
            badge: None,
            action: None,
            children: vec![],
            skeleton: false,
        }
    }

    pub fn badge(mut self, label: impl Into<String>) -> Self {
        self.badge = Some(label.into());
        self
    }
    pub fn action(mut self, button: Button) -> Self {
        self.action = Some(button.slot("sidebar-menu-action"));
        self
    }
    /// 이 행 아래의 하위 메뉴를 교체한다.
    #[expect(
        clippy::should_implement_trait,
        reason = "SidebarMenuSub에 대응하는 공개 빌더로, 기존 앱의 호출을 유지한다."
    )]
    pub fn sub(mut self, items: impl IntoIterator<Item = SidebarItem>) -> Self {
        self.children = items.into_iter().collect();
        self
    }
    pub fn skeleton(id: impl Into<Cow<'static, str>>) -> Self {
        Self {
            skeleton: true,
            ..Self::new(id, "", Icon::Square)
        }
    }

    /// 지금 화면의 행인가. 모양과 함께 접근성에도 알린다.
    pub fn active(mut self, active: bool) -> Self {
        self.active = active;
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }

    pub fn on_press(mut self, on_press: impl Into<EventHandler<()>>) -> Self {
        self.on_press = Some(on_press.into());
        self
    }
}

/// 이름을 붙일 수 있는 행의 묶음.
#[derive(Clone, Default, PartialEq)]
pub struct SidebarGroup {
    label: Option<Cow<'static, str>>,
    items: Vec<SidebarItem>,
    action: Option<Button>,
}

impl SidebarGroup {
    pub fn new(items: impl IntoIterator<Item = SidebarItem>) -> Self {
        Self {
            label: None,
            action: None,
            items: items.into_iter().collect(),
        }
    }

    pub fn group_action(mut self, button: Button) -> Self {
        self.action = Some(button.slot("sidebar-group-action"));
        self
    }
    pub fn label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.label = Some(label.into());
        self
    }
}

#[derive(Clone, PartialEq)]
pub struct Sidebar {
    label: Cow<'static, str>,
    size: SidebarSize,
    groups: Vec<SidebarGroup>,
    header: Option<Element>,
    footer: Option<Element>,
}

impl Sidebar {
    /// `label`은 길 찾기 구역의 이름이다.
    pub fn new(label: impl Into<Cow<'static, str>>) -> Self {
        Self {
            label: label.into(),
            size: SidebarSize::default(),
            groups: Vec::new(),
            header: None,
            footer: None,
        }
    }

    pub fn size(mut self, size: SidebarSize) -> Self {
        self.size = size;
        self
    }

    pub fn header(mut self, content: impl IntoElement) -> Self {
        self.header = Some(content.into_element());
        self
    }
    pub fn footer(mut self, content: impl IntoElement) -> Self {
        self.footer = Some(content.into_element());
        self
    }
    pub fn groups(mut self, groups: impl IntoIterator<Item = SidebarGroup>) -> Self {
        self.groups = groups.into_iter().collect();
        self
    }
}

impl Component for Sidebar {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let size = self.size;
        let sizes = metrics(theme, size);
        let groups = self.groups.iter().map(|group| {
            let label = group.label.clone().map(|label| {
                slot(rect(), "sidebar-group-label")
                    .horizontal()
                    .cross_align(Alignment::Center)
                    .width(Size::fill())
                    .height(Size::px(theme.control.sm))
                    .padding(Gaps::new_symmetric(0., sizes.side))
                    .child(text(
                        theme,
                        sizes.label_step,
                        sizes.label_weight,
                        theme.color.muted_foreground,
                        label,
                    ))
            });
            let title = if let Some(action) = group.action.clone() {
                Some(
                    rect()
                        .horizontal()
                        .width(Size::fill())
                        .content(Content::Flex)
                        .child(rect().width(Size::flex(1.)).maybe_child(label))
                        .child(action)
                        .into_element(),
                )
            } else {
                label.map(IntoElement::into_element)
            };
            let rows = group
                .items
                .iter()
                .map(|item| row_tree(theme, item, size, false));
            let menu = slot(rect(), "sidebar-menu")
                .width(Size::fill())
                .spacing(sizes.gap)
                .a11y_role(AccessibilityRole::List)
                .children(rows);
            slot(rect(), "sidebar-group")
                .width(Size::fill())
                .padding(space(2.))
                .maybe_child(title)
                .child(
                    slot(rect(), "sidebar-group-content")
                        .width(Size::fill())
                        .child(menu),
                )
                .into_element()
        });
        let navigation = rect()
            .width(Size::fill())
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt(self.label.clone())
            .children(groups);
        slot(rect(), "sidebar")
            .width(Size::px(space(64.)))
            .max_width(Size::fill())
            .height(Size::fill())
            .background(theme.color.sidebar)
            // 원본의 `no-scrollbar`. 스크롤 막대는 늘 숨긴다.
            .content(Content::Flex)
            .maybe_child(self.header.clone().map(|child| {
                slot(rect(), "sidebar-header")
                    .width(Size::fill())
                    .padding(space(2.))
                    .child(child)
            }))
            .child(
                rect()
                    .width(Size::fill())
                    .height(Size::flex(1.))
                    .child(Scroller::new("sidebar-content", navigation).scrollbar(false)),
            )
            .maybe_child(self.footer.clone().map(|child| {
                slot(rect(), "sidebar-footer")
                    .width(Size::fill())
                    .padding(space(2.))
                    .child(child)
            }))
    }
}

/// 행의 면과 글 색. `lit`은 올렸거나 누른 상태다.
fn colors(theme: &Theme, active: bool, enabled: bool, lit: bool) -> (Color, Color) {
    let color = &theme.color;
    let ink = if !enabled {
        color.mute
    } else if active || lit {
        color.sidebar_accent_foreground
    } else {
        theme.pick(color.sidebar_foreground, color.muted_foreground)
    };
    let fill = if active {
        color.sidebar_accent
    } else if lit {
        theme.pick(color.sidebar_accent, color.accent)
    } else {
        Color::TRANSPARENT
    };
    (fill, ink)
}

#[derive(PartialEq)]
struct Row {
    item: SidebarItem,
    nested: bool,
    size: SidebarSize,
}

impl Component for Row {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let id = use_a11y();
        let focus = use_focus(id);
        let mut hovered = use_state(|| false);
        let mut pressed = use_state(|| false);
        let mut keys = use_press_keys(id);
        let SidebarItem {
            title,
            icon: glyph,
            active,
            enabled,
            on_press,
            ..
        } = self.item.clone();
        let lock = use_tab_from_here(id, enabled);
        let sizes = metrics(theme, self.size);
        let lit = enabled && (hovered() || pressed() || keys.armed());
        let (fill, ink) = colors(theme, active, enabled, lit);
        let weight = if active { Weight::Medium } else { sizes.weight };
        let press = move || {
            if let Some(on_press) = &on_press {
                on_press.call(());
            }
        };
        let (press_key, press_space) = (press.clone(), press.clone());
        let row = slot(
            rect(),
            if self.nested {
                "sidebar-menu-sub-button"
            } else {
                "sidebar-menu-button"
            },
        )
        .horizontal()
        .cross_align(Alignment::Center)
        .width(Size::fill())
        .height(Size::px(sizes.row))
        .padding(Gaps::new_symmetric(0., sizes.side))
        .spacing(space(2.))
        .background(fill)
        .corner_radius(sizes.radius)
        .a11y_id(id)
        .a11y_role(AccessibilityRole::Button)
        .a11y_focusable(enabled || lock.stepping())
        .a11y_enabled(enabled)
        .a11y_builder(move |node| {
            if active {
                node.set_aria_current(AriaCurrent::Page);
            }
        })
        .on_pointer_enter(move |_| hovered.set(true))
        .on_pointer_leave(move |_| hovered.set(false))
        // 누른 채 잠겨도 듣는다.
        .on_global_pointer_up(move |_| pressed.set_if_modified(false))
        .maybe(enabled, |row| {
            row.on_pointer_down(move |_| {
                pressed.set(true);
                id.request_focus();
            })
            .on_press(move |_| press())
            // `on_press`가 단 key down을 덮는다. 버튼과 같은 규칙이다.
            .on_key_down(move |event: Event<KeyboardEventData>| {
                let stroke = keys.stroke(event.data());
                if KeyInput::from(event.data()).presses() {
                    // 빈칸이 스크롤 상자까지 가지 않게 한다.
                    event.stop_propagation();
                    if !is_command_enter(event.data()) && keys.down(event.data(), stroke) {
                        press_key();
                    }
                }
            })
            .on_key_up(move |event: Event<KeyboardEventData>| {
                if keys.up(event.data()) {
                    press_space();
                }
            })
            .on_global_key_up(|event: Event<KeyboardEventData>| {
                forget_press_origin(event.data());
            })
        })
        .child(icon(glyph, theme.control.icon, ink))
        .child(
            text(theme, sizes.step, weight, ink, title)
                .max_lines(1)
                .text_overflow(TextOverflow::Ellipsis),
        );
        focus_ring(
            enabled && shows_ring(focus(), false),
            sizes.radius,
            in_group(lock.listen(row), use_focus_group()),
        )
        .tab_stop(id, enabled)
        // 원본에서는 다음 행의 면이 테두리의 아랫변을 덮는다.
        .below_siblings()
        .width(Size::fill())
    }
}

fn row_tree(theme: &Theme, item: &SidebarItem, size: SidebarSize, nested: bool) -> Element {
    let sizes = metrics(theme, size);
    if item.skeleton {
        return slot(rect(), "sidebar-menu-skeleton")
            .key(&item.id)
            .width(Size::fill())
            .height(Size::px(sizes.row))
            .padding(sizes.side)
            .a11y_builder(|node| node.set_hidden())
            .child(
                rect()
                    .expanded()
                    .corner_radius(sizes.radius)
                    .background(theme.color.muted),
            )
            .into_element();
    }
    let row = Row {
        item: item.clone(),
        size,
        nested,
    };
    let body = if item.action.is_some() || item.badge.is_some() {
        rect()
            .horizontal()
            .width(Size::fill())
            .content(Content::Flex)
            .cross_align(Alignment::Center)
            .spacing(sizes.gap)
            .child(rect().width(Size::flex(1.)).child(row))
            .maybe_child(item.badge.clone().map(|label| {
                slot(rect(), "sidebar-menu-badge").child(text(
                    theme,
                    Step::Xs,
                    Weight::Medium,
                    theme.color.sidebar_foreground,
                    label,
                ))
            }))
            .maybe_child(item.action.clone())
            .into_element()
    } else {
        row.into_element()
    };
    slot(
        rect(),
        if nested {
            "sidebar-menu-sub-item"
        } else {
            "sidebar-menu-item"
        },
    )
    .key(&item.id)
    .width(Size::fill())
    .a11y_role(AccessibilityRole::ListItem)
    .child(body)
    .maybe(!item.children.is_empty(), |root| {
        root.child(
            slot(rect(), "sidebar-menu-sub")
                .width(Size::fill())
                .padding(Gaps::new(0., 0., 0., sizes.side))
                .spacing(sizes.gap)
                .a11y_role(AccessibilityRole::List)
                .children(
                    item.children
                        .iter()
                        .map(|child| row_tree(theme, child, size, true)),
                ),
        )
    })
    .into_element()
}

pub fn sidebar_input(value: State<String>, label: impl Into<String>) -> Element {
    let name = label.into();
    slot(rect(), "sidebar-input")
        .width(Size::fill())
        .child(Input::new(value).label(name.clone()).placeholder(name))
        .into_element()
}
pub fn sidebar_separator(theme: &Theme) -> Element {
    slot(rect(), "sidebar-separator")
        .width(Size::fill())
        .height(Size::px(tokens::line::HAIRLINE))
        .background(theme.color.border)
        .into_element()
}
pub fn sidebar_trigger(mut open: State<bool>) -> Button {
    Button::new()
        .variant(ButtonVariant::Ghost)
        .size(ButtonSize::IconSm)
        .slot("sidebar-trigger")
        .icon_start(Icon::PanelLeft)
        .a11y_label("사이드바 열기·닫기")
        .expanded(open())
        .on_press(move |()| open.set(!open()))
}
pub fn sidebar_rail(mut open: State<bool>, theme: &Theme) -> Element {
    slot(rect(), "sidebar-rail")
        .height(Size::fill())
        .width(Size::px(space(1.)))
        .background(theme.color.border)
        .on_press(move |_| open.set(!open()))
        .into_element()
}
/// 좁은 창에서도 본문과 메뉴를 전환하는 버튼은 남는다.
#[derive(PartialEq)]
pub struct SidebarProvider {
    pub open: State<bool>,
    pub sidebar: Sidebar,
    pub inset: Element,
}
impl Component for SidebarProvider {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let open = self.open;
        let width = Platform::get().current_window().root_size.read().width;
        let narrow = width < space(192.);
        let mut close = open;
        let inside = slot(rect(), "sidebar-inset")
            .width(if narrow { Size::fill() } else { Size::flex(1.) })
            .height(Size::fill())
            .padding(space(2.))
            .spacing(space(2.))
            .child(sidebar_trigger(open))
            .child(if narrow && open() {
                rect()
                    .width(Size::fill())
                    .height(Size::fill())
                    .child(self.sidebar.clone())
                    .into_element()
            } else {
                self.inset.clone()
            });
        slot(rect(), "sidebar-provider")
            .expanded()
            .horizontal()
            .content(Content::Flex)
            .on_global_key_down(move |e: Event<KeyboardEventData>| {
                if e.key == Key::Named(NamedKey::Escape) && narrow && close() {
                    close.set(false);
                }
            })
            .maybe_child((!narrow && open()).then(|| self.sidebar.clone()))
            .maybe_child((!narrow && open()).then(|| sidebar_rail(open, theme)))
            .child(inside)
    }
}
