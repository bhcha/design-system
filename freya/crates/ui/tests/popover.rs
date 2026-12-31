//! 팝오버와 툴팁의 자리, 키보드 진입, 순환, 닫기와 포커스 복귀.
mod floating;

use floating::{Desk, Log};
use freya::prelude::*;
use std::time::Duration;
use tokens::{Mode, Tone, space, theme};
use ui::{
    button::Button,
    navigation::{Popover, Tooltip, TooltipDelay, TooltipProvider},
};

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
    let trigger = desk.area("popover-trigger", 0).unwrap();
    let panel = desk.area("popover-content", 0).unwrap();
    assert_eq!(panel.min_y() - trigger.max_y(), space(1.));
    assert!(!desk.shown("popover-arrow"));
    assert_ne!(desk.focused(), "after#0");
    desk.press(NamedKey::Escape);
    assert!(!desk.shown("popover-content"));
    assert_eq!(desk.focused(), "popover-trigger#0");
}

#[test]
fn arrow_points_to_trigger_after_shifting_and_flipping() {
    fn corner(alignment: Alignment) -> Element {
        let mut popover = Popover::new(Button::new().label("프로젝트 일정"), "작업");
        popover.arrow = true;
        rect()
            .expanded()
            .main_align(alignment.clone())
            .cross_align(alignment)
            .child(popover)
            .into_element()
    }
    let top_left: fn() -> Element = || corner(Alignment::Start);
    let bottom_right: fn() -> Element = || corner(Alignment::End);
    for (app, above) in [(top_left, false), (bottom_right, true)] {
        let mut desk = Desk::new(app, Tone::App);
        desk.click("popover-trigger", 0);
        let trigger = desk.area("popover-trigger", 0).unwrap();
        let panel = desk.area("popover-content", 0).unwrap();
        let arrow = desk.area("popover-arrow", 0).unwrap();
        assert_eq!(arrow.size, (space(2.5), space(2.5)).into());
        assert_eq!(arrow.center().x, trigger.center().x);
        if above {
            assert_eq!(trigger.min_y() - panel.max_y(), space(3.));
            assert_eq!(arrow.center().y, panel.max_y());
        } else {
            assert_eq!(panel.min_y() - trigger.max_y(), space(3.));
            assert_eq!(arrow.center().y, panel.min_y());
        }
    }
}

#[test]
fn tooltip_fits_text_and_casts_shadow_without_a_ring() {
    fn app() -> Element {
        let tip = Tooltip::new(Button::new().label("저장"), "Save");
        rect()
            .expanded()
            .main_align(Alignment::Center)
            .cross_align(Alignment::Center)
            .child(TooltipProvider {
                delay: TooltipDelay {
                    show: Duration::ZERO,
                    hide: Duration::ZERO,
                },
                children: vec![tip.into_element()],
            })
            .into_element()
    }
    let mut desk = Desk::new(app, Tone::App);
    desk.hover("tooltip-trigger", 0);
    desk.test.poll_n(Duration::from_millis(10), 4);
    desk.settle();
    let trigger = desk.area("tooltip-trigger", 0).unwrap();
    let tip = desk.area("tooltip-content", 0).unwrap();
    assert_eq!(tip.max_y() + space(1.), trigger.min_y());
    assert_eq!(tip.center().x, trigger.center().x);
    let t = theme(Tone::App, Mode::Light);
    desk.test
        .find(|node, el| {
            (el.accessibility().builder.class_name() == Some("tooltip-content")).then(|| {
                let label = node.children()[0].layout().visible_area();
                assert_eq!(tip.width(), label.width() + space(6.));
                let style = el.style();
                assert!(style.borders.is_empty());
                let layers = t.shadow.popover.iter().copied().map(Shadow::from);
                assert_eq!(style.shadows, layers.collect::<Vec<_>>());
            })
        })
        .unwrap();
}

#[test]
fn tooltip_uses_window_space_inside_a_narrow_toolbar_item() {
    fn app() -> Element {
        let tip = Tooltip::new(Button::new().label("A"), "변경 내용을 저장합니다.");
        rect()
            .expanded()
            .cross_align(Alignment::End)
            .child(rect().width(Size::px(space(9.))).child(TooltipProvider {
                delay: TooltipDelay {
                    show: Duration::ZERO,
                    hide: Duration::ZERO,
                },
                children: vec![tip.into_element()],
            }))
            .into_element()
    }
    let mut desk = Desk::new(app, Tone::App);
    desk.hover("tooltip-trigger", 0);
    desk.test.poll_n(Duration::from_millis(10), 4);
    desk.settle();
    let tip = desk.area("tooltip-content", 0).unwrap();
    assert!(tip.width() > space(9.), "{tip:?}");
    assert!(tip.max_x() <= 640. - ui::overlay::WINDOW_MARGIN, "{tip:?}");
    assert!(tip.height() <= space(8.), "{tip:?}");
}
