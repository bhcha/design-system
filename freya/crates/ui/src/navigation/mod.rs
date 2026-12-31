//! 탐색과 겹침 면. 라우팅은 호출자가 `NavLink::id`를 받아 처리한다.
//! 선택 상태의 원본은 호출자가 준 State이며 생략하면 각 위젯이 따로 관리한다.
use crate::{
    button::{Button, ButtonSize, ButtonVariant},
    face::{floating, hairline},
    icon::{Icon, icon},
    key::{KeyInput, KeyPass},
    slot::slot,
    text::text,
};
use freya::prelude::*;
use freya::torin::geometry::Point2D;
use tokens::{Step, Theme, Weight, line, space};

// src/app/globals.css의 반응형 기준. 컨테이너가 아닌 창 너비에 적용한다.
const SM: f32 = space(160.);
const MD: f32 = space(192.);
const LG: f32 = space(212.5);
const XL: f32 = space(256.);
const XXL: f32 = space(320.);

mod action;
mod disclose;
mod feedback;
mod layout;
mod links;
mod menus;
mod panels;
mod tree;
pub use feedback::{GuideItem, GuidedTour, HelpOverlay, ToastNotification, Toaster};
pub use menus::{Command, ContextMenu, ContextMenuArea, NavigationMenu, SelectionToolbar};
mod examples;

use action::{Action, next, use_ids};
pub use disclose::{
    Accordion, AccordionItem, Collapsible, DisclosureTray, LinkTabs, TabPanel, Tabs,
};
pub use examples::demo;
pub use layout::{
    AppShell, DocsSection, DocsShell, FaqList, FaqRow, FloatingSidePanel, FloatingStickyBar,
    ResizableHandle, ResizablePanel, ResizablePanelGroup, ScrollArea, SidePanel, SidePanelSize,
    WindowTitlebar,
};
pub use links::{
    Breadcrumb, DocsPager, DocsSideNav, DocsToc, GlobalNav, Pagination, PathBreadcrumb, Route,
    SideNav, SiteFooter, SkipLink,
};
pub use panels::{
    AlertDialog, DocsMobileMenu, Drawer, HoverCard, InfoPopover, ModalDialog, Popover, Sheet, Side,
    Tooltip, TooltipDelay, TooltipProvider,
};
pub use tree::{MillerColumns, MillerItemBody, MillerNavigator, TreeNode, TreeStatus, TreeView};

fn row() -> Rect {
    rect()
        .horizontal()
        .content(Content::Flex)
        .cross_align(Alignment::Center)
}
fn wide() -> Rect {
    rect().width(Size::fill())
}
fn divider(t: &Theme) -> Rect {
    wide()
        .height(Size::px(line::HAIRLINE))
        .background(t.color.border)
        .a11y_builder(|n| n.set_hidden())
}
fn heading(t: &Theme, s: impl Into<String>) -> Label {
    text(t, Step::Sm, Weight::Semibold, t.color.foreground, s.into())
}
fn body(t: &Theme, s: impl Into<String>) -> Label {
    text(t, Step::Sm, Weight::Normal, t.color.foreground, s.into())
}
fn muted(t: &Theme, s: impl Into<String>) -> Label {
    text(
        t,
        Step::Sm,
        Weight::Normal,
        t.color.muted_foreground,
        s.into(),
    )
}
fn note(t: &Theme, s: impl Into<String>) -> Label {
    text(
        t,
        Step::Xs,
        Weight::Normal,
        t.color.muted_foreground,
        s.into(),
    )
}
fn outline(s: impl Into<String>) -> Button {
    Button::new()
        .label(s.into())
        .variant(ButtonVariant::Outline)
}
fn ghost(s: impl Into<String>) -> Button {
    Button::new()
        .label(s.into())
        .variant(ButtonVariant::Ghost)
        .size(ButtonSize::Sm)
}
fn close_button(label: &str) -> Button {
    Button::new()
        .icon_start(Icon::X)
        .a11y_label(label.to_owned())
        .size(ButtonSize::IconSm)
        .variant(ButtonVariant::Ghost)
}

/// 주소, 탭 값이나 명령 ID를 label과 분리한다. 같은 제목이 있어도 ID는 서로 달라야 한다.
#[derive(Clone, PartialEq, Debug)]
pub struct NavLink {
    pub id: String,
    pub label: String,
    pub disabled: bool,
    pub detail: Option<String>,
    pub count: Option<usize>,
}

impl NavLink {
    pub fn new(id: impl Into<String>, label: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            disabled: false,
            detail: None,
            count: None,
        }
    }
    pub fn disabled(mut self) -> Self {
        self.disabled = true;
        self
    }
    pub fn detail(mut self, detail: impl Into<String>) -> Self {
        self.detail = Some(detail.into());
        self
    }
    pub fn count(mut self, count: usize) -> Self {
        self.count = Some(count);
        self
    }
}

#[derive(Clone, PartialEq, Debug)]
pub struct NavGroup {
    pub title: String,
    pub items: Vec<NavLink>,
    pub collapsed: bool,
}

impl NavGroup {
    pub fn new(title: impl Into<String>, items: impl IntoIterator<Item = NavLink>) -> Self {
        Self {
            title: title.into(),
            items: items.into_iter().collect(),
            collapsed: false,
        }
    }
    pub fn collapsed(mut self) -> Self {
        self.collapsed = true;
        self
    }
}
