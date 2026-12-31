//! 팝오버의 키보드 진입, 순환, 닫기와 포커스 복귀.
mod floating;

use floating::{Desk, Log};
use freya::prelude::*;
use tokens::Tone;
use ui::{button::Button, navigation::Popover};

fn example(content: Element) -> Element {
    let mut popover = Popover::new(Button::new().label("열기"), "작업");
    popover.content = Some(content);
    rect()
        .expanded()
        .child(popover)
        .child(Button::new().slot("after").label("뒤 버튼"))
        .into_element()
}

fn actions() -> Element {
    let action = |name: &'static str| {
        let log = use_consume::<Log>();
        Button::new()
            .slot(name)
            .label(name)
            .on_press(move |()| log.borrow_mut().push(name.into()))
    };
    example(
        rect()
            .child(action("first"))
            .child(action("last"))
            .into_element(),
    )
}

#[test]
fn keyboard_can_activate_and_cycle_actions_before_returning_to_trigger() {
    let mut desk = Desk::new(actions, Tone::App);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "popover-trigger#0");
    desk.press(NamedKey::Enter);
    assert!(desk.shown("popover-content"));
    assert_eq!(desk.focused(), "first#0");
    assert!(desk.log().is_empty());
    desk.press(NamedKey::Enter);
    assert_eq!(desk.log(), ["first"]);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "last#0");
    desk.press(NamedKey::Enter);
    assert_eq!(desk.log(), ["last"]);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "first#0");
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert_eq!(desk.focused(), "last#0");
    desk.press(NamedKey::Escape);
    assert!(!desk.shown("popover-content"));
    assert_eq!(desk.focused(), "popover-trigger#0");
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "after#0");
}

#[test]
fn text_only_content_does_not_move_focus_to_background() {
    let mut desk = Desk::new(|| example(label().text("안내").into_element()), Tone::Base);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::Enter);
    assert!(desk.shown("popover-content"));
    assert_ne!(desk.focused(), "after#0");
    desk.press(NamedKey::Escape);
    assert!(!desk.shown("popover-content"));
    assert_eq!(desk.focused(), "popover-trigger#0");
}
