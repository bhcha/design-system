//! 읽기 전용 정보, 표, 진행 상황과 행 동작. 데스크톱 창과 표본에서 같은 조각을 사용한다.
use crate::{
    accesskit::{Live, Role},
    button::{Button, ButtonSize, ButtonVariant},
    face::hairline,
    focus_ring::{RingSide, focus_ring, shows_ring},
    icon::{Icon, icon},
    overlay::{in_group, use_focus_group},
    slot::slot,
    still::use_still,
    text::{mono, text},
};
use freya::prelude::*;
use tokens::{Step, Theme, Weight, fade, line, space};

pub mod atoms;
pub mod code;
pub mod data;
pub mod graph;
pub mod media;
pub mod steps;
pub mod surfaces;

fn row(gap: f32) -> Rect {
    rect()
        .horizontal()
        .cross_align(Alignment::Center)
        .spacing(space(gap))
}

fn across(gap: f32) -> Rect {
    row(gap).width(Size::fill()).content(Content::Flex)
}

fn stack(gap: f32) -> Rect {
    rect().width(Size::fill()).spacing(space(gap))
}

fn words(t: &Theme, step: Step, color: Color, content: impl Into<String>) -> Label {
    text(t, step, Weight::Normal, color, content.into())
}

fn heading(t: &Theme, title: &str, step: Step, ink: Color, level: usize) -> Rect {
    rect()
        .a11y_role(Role::Heading)
        .a11y_builder(move |node| node.set_level(level))
        .child(text(t, step, Weight::Semibold, ink, title.to_owned()))
}

fn hidden(section: Rect) -> Rect {
    section.a11y_builder(|node| node.set_hidden())
}

fn rule(t: &Theme) -> Rect {
    atoms::separator(t, false)
}

/// 셀·행처럼 일반 버튼보다 넓은 동작 표면. 링크는 Enter, 버튼은 Enter와 Space로 누른다.
#[derive(Clone, PartialEq)]
struct Pressable {
    child: Element,
    name: String,
    role: Role,
    current_page: bool,
    width: Size,
    radius: f32,
    press: EventHandler<()>,
    hover: Color,
}

impl Pressable {
    fn new(
        child: impl IntoElement,
        name: impl Into<String>,
        press: impl Into<EventHandler<()>>,
        t: &Theme,
    ) -> Self {
        Self {
            child: child.into_element(),
            name: name.into(),
            role: Role::Button,
            current_page: false,
            width: Size::fill(),
            radius: t.radius.control,
            press: press.into(),
            hover: t.color.accent,
        }
    }

    fn compact(mut self) -> Self {
        self.width = Size::Inner;
        self
    }

    fn link(mut self) -> Self {
        self.role = Role::Link;
        self
    }

    fn current_page(mut self, current: bool) -> Self {
        self.current_page = current;
        self
    }
}

impl Component for Pressable {
    fn render(&self) -> impl IntoElement {
        let id = use_a11y();
        let focus = use_focus(id);
        let mut over = use_state(|| false);
        let press = self.press.clone();
        let role = self.role;
        let button=rect().width(if self.width==Size::Inner {Size::Inner} else {Size::fill()})
            .a11y_id(id).a11y_focusable(true).a11y_role(role).a11y_alt(self.name.clone())
            .maybe(self.current_page, |r| {
                r.a11y_builder(|n| n.set_aria_current(crate::accesskit::AriaCurrent::Page))
            })
            .cursor(CursorIcon::Pointer)
            .corner_radius(self.radius)
            .maybe(over(), |r| r.background(self.hover))
            .on_pointer_enter(move |_| over.set(true))
            .on_pointer_leave(move |_| over.set(false))
            .on_pointer_down(move |_| id.request_focus())
            .on_press(move |ev: Event<PressEventData>| {
                if role==Role::Link && matches!(&*ev, PressEventData::Keyboard(key) if key.key!=Key::Named(NamedKey::Enter)){return}
                ev.stop_propagation();
                press.call(());
            })
            .child(self.child.clone());
        focus_ring(
            shows_ring(focus(), false),
            self.radius,
            in_group(button, use_focus_group()),
        )
        .side(RingSide::Inside)
        .width(self.width.clone())
        .tab_stop(id, true)
    }
}

/// 표본의 동작을 누르면 상태 변화가 보인다.
#[derive(Clone, PartialEq)]
struct Action(&'static str, &'static str);
impl Component for Action {
    fn render(&self) -> impl IntoElement {
        let mut done = use_state(|| false);
        Button::new()
            .size(ButtonSize::Sm)
            .variant(if done() {
                ButtonVariant::Secondary
            } else {
                ButtonVariant::Default
            })
            .label(if done() { self.1 } else { self.0 })
            .on_press(move |()| done.toggle())
    }
}

pub fn demo(item: &str) -> Option<Element> {
    atoms::demo(item)
        .or_else(|| graph::demo(item))
        .or_else(|| media::demo(item))
        .or_else(|| code::demo(item))
        .or_else(|| data::demo(item))
        .or_else(|| steps::demo(item))
        .or_else(|| surfaces::demo(item))
}

#[cfg(test)]
mod interactions;
