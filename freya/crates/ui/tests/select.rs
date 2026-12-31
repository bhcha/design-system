//! 고르기 칸: 키, 포인터, 닫은 뒤 포커스.
mod floating;

use floating::{Desk, Log, NONE, space};
use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::Tone;
use ui::{
    button::Button,
    select::{Select, SelectOption},
};

fn sample(value: Option<&'static str>, count: usize, locked: usize, enabled: bool) -> Element {
    let log = use_consume::<Log>();
    let value = use_state(|| value.map(String::from));
    let options = (0..count)
        .map(|at| SelectOption::new(format!("v{at}"), format!("모델 {at}")).enabled(at != locked));
    rect()
        .expanded()
        .padding(16.)
        .child(
            Select::new(value)
                .label("모델")
                .placeholder("모델 고르기")
                .items(options)
                .width(Size::px(200.))
                .enabled(enabled)
                .on_change(move |picked: String| log.borrow_mut().push(picked)),
        )
        .child(Button::new().slot("after").label("뒤 버튼"))
        .into_element()
}

fn three() -> Element {
    sample(Some("v0"), 3, usize::MAX, true)
}

fn empty() -> Element {
    sample(None, 3, usize::MAX, true)
}

fn locked_item() -> Element {
    sample(Some("v0"), 3, 1, true)
}

fn disabled() -> Element {
    sample(Some("v0"), 3, usize::MAX, false)
}

fn many() -> Element {
    sample(Some("v20"), 40, usize::MAX, true)
}

fn opened(app: fn() -> Element) -> Desk {
    let mut desk = Desk::new(app, Tone::App);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "select-trigger#0");
    desk.press(NamedKey::Enter);
    assert!(desk.shown("select-content"));
    desk
}

#[test]
fn arrows_stop_at_the_ends() {
    let mut desk = opened(three);
    assert_eq!(desk.focused(), "select-item#0", "고른 항목에서 시작한다");
    for (key, expected) in [
        (NamedKey::ArrowUp, 0),
        (NamedKey::ArrowDown, 1),
        (NamedKey::ArrowDown, 2),
        (NamedKey::ArrowDown, 2),
        (NamedKey::Home, 0),
        (NamedKey::End, 2),
    ] {
        desk.press(key);
        assert_eq!(desk.focused(), format!("select-item#{expected}"), "{key:?}");
    }
    assert!(desk.log().is_empty(), "옮기기만 하고 고르지 않는다");
}

#[test]
fn tab_closes_and_goes_past_the_trigger() {
    let mut desk = opened(three);
    desk.press(NamedKey::ArrowDown);
    desk.press(NamedKey::Tab);
    assert!(!desk.shown("select-content"));
    assert_eq!(desk.focused(), "after#0");
    assert!(desk.log().is_empty(), "닫기만 한다");

    let mut desk = opened(three);
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert!(!desk.shown("select-content"));
    assert_eq!(desk.focused(), "select-trigger#0");
}

#[test]
fn command_tab_is_left_alone() {
    let mut desk = opened(three);
    for modifiers in [Modifiers::CONTROL, Modifiers::ALT, Modifiers::META] {
        desk.press_with(Key::Named(NamedKey::Tab), modifiers);
        assert_eq!(desk.focused(), "select-item#0");
    }
}

#[test]
fn escape_returns_to_the_trigger() {
    let mut desk = opened(three);
    desk.press(NamedKey::Escape);
    assert!(!desk.shown("select-content"));
    assert_eq!(desk.focused(), "select-trigger#0");
}

#[test]
fn enter_and_space_pick() {
    let mut desk = opened(three);
    desk.press(NamedKey::ArrowDown);
    desk.press(NamedKey::Enter);
    assert_eq!(desk.log(), ["v1"]);
    assert_eq!(desk.focused(), "select-trigger#0");
    desk.press_with(space(), NONE);
    assert_eq!(desk.focused(), "select-item#1", "고른 항목에서 다시 연다");
    desk.press(NamedKey::ArrowUp);
    desk.press_with(space(), NONE);
    assert_eq!(desk.log(), ["v0"]);
    assert!(!desk.shown("select-content"));
}

#[test]
fn a_held_space_opens_once_and_picks_nothing() {
    let mut desk = Desk::new(three, Tone::App);
    desk.press(NamedKey::Tab);
    for _ in 0..4 {
        desk.down(space(), NONE);
        assert!(!desk.shown("select-content"), "브라우저처럼 뗄 때 연다");
    }
    // Shift를 떼도 빈칸은 눌린 채다.
    desk.up(Key::Named(NamedKey::Shift));
    desk.down(space(), NONE);
    desk.up(space());
    assert!(desk.shown("select-content"));
    assert!(desk.log().is_empty());
    desk.press(NamedKey::Escape);
    desk.press_with(space(), NONE);
    assert!(desk.shown("select-content"), "떼고 나면 다시 열린다");
}

#[test]
fn command_enter_does_not_open() {
    let mut desk = Desk::new(three, Tone::App);
    desk.press(NamedKey::Tab);
    desk.press_with(Key::Named(NamedKey::Enter), Modifiers::CONTROL);
    assert!(!desk.shown("select-content"));
    desk.press_with(Key::Named(NamedKey::ArrowDown), Modifiers::ALT);
    assert!(desk.shown("select-content"));
}

#[test]
fn without_a_value_the_opening_key_decides() {
    assert_eq!(opened(empty).focused(), "select-item#0");
    let mut desk = Desk::new(empty, Tone::Base);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::ArrowUp);
    assert_eq!(desk.focused(), "select-item#2");
    let mut desk = Desk::new(empty, Tone::Base);
    desk.click("select-trigger", 0);
    assert_eq!(
        desk.focused(),
        "select-content#0",
        "포인터로 열면 아무것도 가리키지 않는다"
    );
}

#[test]
fn a_locked_item_is_reached_but_not_picked() {
    let mut desk = opened(locked_item);
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "select-item#1");
    desk.press(NamedKey::Enter);
    desk.press_with(space(), NONE);
    desk.click("select-item", 1);
    assert!(desk.log().is_empty());
    assert!(desk.shown("select-content"));
}

#[test]
fn a_disabled_select_does_not_open() {
    let mut desk = Desk::new(disabled, Tone::App);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "after#0");
    desk.click("select-trigger", 0);
    assert!(!desk.shown("select-content"));
}

#[test]
fn the_pointer_points_and_picks() {
    let mut desk = Desk::new(three, Tone::App);
    let trigger = desk.center("select-trigger", 0);
    desk.mouse(MouseEventName::MouseDown, trigger, MouseButton::Left);
    assert!(desk.shown("select-content"), "누를 때 열린다");
    assert!(!desk.keyboard_mode(), "포커스 테두리를 그리지 않는다");
    desk.mouse(MouseEventName::MouseUp, trigger, MouseButton::Left);
    assert!(desk.shown("select-content"), "떼도 닫히지 않는다");
    desk.hover("select-item", 1);
    assert_eq!(desk.focused(), "select-item#1");
    desk.mouse(MouseEventName::MouseMove, (600., 390.), MouseButton::Left);
    assert_eq!(desk.focused(), "select-content#0");
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "select-item#0");
    assert!(desk.keyboard_mode());
    let at = desk.center("select-item", 2);
    for name in [
        MouseEventName::MouseMove,
        MouseEventName::MouseDown,
        MouseEventName::MouseUp,
    ] {
        desk.mouse(name, at, MouseButton::Right);
    }
    assert!(desk.shown("select-content"), "오른쪽 단추는 고르지 않는다");
    desk.click("select-item", 2);
    assert_eq!(desk.log(), ["v2"]);
    assert_eq!(desk.focused(), "select-trigger#0");
}

#[test]
fn releasing_outside_keeps_it_open() {
    let mut desk = opened(three);
    let item = desk.center("select-item", 1);
    desk.mouse(MouseEventName::MouseMove, item, MouseButton::Left);
    desk.mouse(MouseEventName::MouseDown, item, MouseButton::Left);
    desk.mouse(MouseEventName::MouseMove, (600., 390.), MouseButton::Left);
    desk.mouse(MouseEventName::MouseUp, (600., 390.), MouseButton::Left);
    assert!(desk.shown("select-content"));
    assert!(desk.log().is_empty());
    desk.click_at((600., 390.));
    assert!(!desk.shown("select-content"));
    assert_eq!(desk.focused(), "select-trigger#0");
}

#[test]
fn the_pointed_item_is_always_fully_visible() {
    let mut desk = opened(many);
    let inside = |desk: &Desk, at: usize| {
        assert_eq!(desk.focused(), format!("select-item#{at}"));
        let list = desk.area("select-content", 0).unwrap();
        let item = desk.area("select-item", at).unwrap();
        assert!(
            item.min_y() >= list.min_y() && item.max_y() <= list.max_y(),
            "{at}: {item:?} / {list:?}"
        );
    };
    inside(&desk, 20);
    for at in 21..40 {
        desk.press(NamedKey::ArrowDown);
        inside(&desk, at);
    }
    for at in (0..39).rev() {
        desk.press(NamedKey::ArrowUp);
        inside(&desk, at);
    }
    desk.press(NamedKey::End);
    inside(&desk, 39);
    desk.press(NamedKey::Home);
    inside(&desk, 0);
}

/// 밖에서 잠그고 줄을 줄일 수 있는 고르기 칸. 단추 대신 전역 키로 바꾼다.
fn changing() -> Element {
    let log = use_consume::<Log>();
    let mut locked = use_state(|| false);
    let mut count = use_state(|| 3);
    let value = use_state(|| Some(String::from("v0")));
    rect()
        .expanded()
        .on_global_key_down(move |event: Event<KeyboardEventData>| match &event.key {
            Key::Named(NamedKey::F1) => locked.toggle(),
            Key::Named(NamedKey::F2) => count.set(2),
            _ => {}
        })
        .child(
            Select::new(value)
                .label("모델")
                .items((0..count()).map(|at| SelectOption::new(format!("v{at}"), "모델")))
                .width(Size::px(200.))
                .enabled(!locked())
                .on_change(move |picked: String| log.borrow_mut().push(picked)),
        )
        .child(Button::new().slot("after").label("뒤 버튼"))
        .into_element()
}

#[test]
fn locking_closes_the_open_list() {
    let mut desk = opened(changing);
    desk.press(NamedKey::F1);
    assert!(!desk.shown("select-content"));
    desk.press(NamedKey::F1);
    assert!(!desk.shown("select-content"), "풀려도 다시 열리지 않는다");
    desk.press(NamedKey::Enter);
    assert!(desk.log().is_empty());
}

#[test]
fn an_unused_tab_does_not_push_focus_later() {
    let mut desk = opened(changing);
    // 열린 채 잠긴 뒤의 Tab은 트리거로 포커스를 돌려주지 못한다. 남은 일이 다음에 열 때 살아나면 안 된다.
    for key in [NamedKey::F1, NamedKey::Tab, NamedKey::F1] {
        desk.press(key);
    }
    desk.click("after", 0);
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert_eq!(desk.focused(), "select-trigger#0", "뒤로 새지 않는다");
}

#[test]
fn arrows_live_on_when_the_pointed_item_vanishes() {
    let mut desk = opened(changing);
    desk.press(NamedKey::End);
    assert_eq!(desk.focused(), "select-item#2");
    desk.press(NamedKey::F2);
    assert_eq!(desk.focused(), "select-content#0");
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "select-item#0");
}

#[test]
fn keys_agree_after_dragging_the_scrollbar() {
    let mut desk = opened(many);
    desk.press(NamedKey::Home);
    let list = desk.area("select-content", 0).unwrap();
    let from = (f64::from(list.max_x()) - 5., f64::from(list.min_y()) + 15.);
    let to = (from.0, from.1 + 100.);
    desk.mouse(MouseEventName::MouseMove, from, MouseButton::Left);
    desk.mouse(MouseEventName::MouseDown, from, MouseButton::Left);
    desk.mouse(MouseEventName::MouseMove, to, MouseButton::Left);
    desk.mouse(MouseEventName::MouseUp, to, MouseButton::Left);
    assert!(desk.shown("select-content"));
    assert!(
        desk.area("select-item", 0).unwrap().max_y() < list.min_y(),
        "막대가 끌렸다"
    );
    desk.press(NamedKey::Home);
    assert_eq!(desk.focused(), "select-item#0");
    assert_eq!(
        desk.area("select-item", 0).unwrap().min_y(),
        list.min_y(),
        "맨 위까지 보인다"
    );
}

#[test]
fn page_keys_push_the_list_only() {
    fn in_a_page() -> Element {
        ScrollView::new()
            .child(many())
            .child(rect().height(Size::px(2000.)))
            .into_element()
    }
    let mut desk = opened(in_a_page);
    let trigger = desk.area("select-trigger", 0);
    let item = desk.area("select-item", 20).unwrap();
    for key in [
        NamedKey::PageUp,
        NamedKey::PageUp,
        NamedKey::PageUp,
        NamedKey::PageDown,
    ] {
        desk.press(key);
        assert_eq!(desk.area("select-trigger", 0), trigger, "{key:?}");
    }
    assert_ne!(desk.area("select-item", 20), Some(item));
    assert_eq!(desk.focused(), "select-item#20", "가리킨 줄은 그대로다");
}

#[test]
fn hover_does_not_stay_after_a_lock() {
    let mut desk = Desk::new(changing, Tone::Base);
    // 면은 트리거의 첫 자식에 칠한다.
    let paint = |desk: &Desk| {
        desk.test
            .find(|node, element| {
                (element.accessibility().builder.class_name() == Some("select-trigger"))
                    .then(|| format!("{:?}", node.children()[0].element().style().background))
            })
            .unwrap()
    };
    let plain = paint(&desk);
    desk.hover("select-trigger", 0);
    assert_ne!(paint(&desk), plain);
    desk.press(NamedKey::F1);
    desk.mouse(MouseEventName::MouseMove, (600., 390.), MouseButton::Left);
    desk.press(NamedKey::F1);
    assert_eq!(paint(&desk), plain);
}

#[test]
fn a_held_enter_opens_once_and_picks_nothing() {
    let mut desk = Desk::new(three, Tone::App);
    desk.press(NamedKey::Tab);
    let enter = Key::Named(NamedKey::Enter);
    for _ in 0..4 {
        desk.down(enter.clone(), NONE);
        assert_eq!(desk.focused(), "select-item#0");
    }
    desk.up(enter.clone());
    assert!(desk.log().is_empty());
    for _ in 0..3 {
        desk.down(enter.clone(), NONE);
        assert_eq!(
            desk.focused(),
            "select-trigger#0",
            "고르고 닫힌 뒤 다시 열리지 않는다"
        );
    }
    assert_eq!(desk.log(), ["v0"]);
}

fn grouped() -> Element {
    let state = use_state(|| None);
    let log = use_consume::<Log>();
    rect()
        .expanded()
        .child(
            Select::new(state)
                .label("지역")
                .group("첫 묶음", [SelectOption::new("a", "서울")])
                .separator()
                .group("둘째 묶음", [SelectOption::new("b", "부산")])
                .on_change(move |v: String| log.borrow_mut().push(v)),
        )
        .into_element()
}
#[test]
fn keyboard_skips_headings_and_separators() {
    let mut desk = opened(grouped);
    assert!(desk.shown("select-label") && desk.shown("select-separator"));
    desk.press(NamedKey::End);
    assert_eq!(desk.focused(), "select-item#1");
    desk.press(NamedKey::Enter);
    assert_eq!(desk.log(), ["b"]);
}

#[test]
fn scroll_buttons_leave_selection_intact() {
    let mut desk = opened(many);
    desk.press(NamedKey::Home);
    let top = desk.area("select-item", 0).unwrap().min_y();
    desk.click("select-scroll-down-button", 0);
    assert!(desk.area("select-item", 0).unwrap().min_y() < top);
    desk.click("select-scroll-up-button", 0);
    assert_eq!(desk.area("select-item", 0).unwrap().min_y(), top);
    assert!(desk.log().is_empty());
}

fn trigger_info(desk: &Desk) -> ui::accesskit::Node {
    desk.test
        .find(|_, element| {
            let node = &element.accessibility().builder;
            (node.class_name() == Some("select-trigger")).then(|| node.clone())
        })
        .expect("고르기 칸 트리거")
}

#[test]
fn read_only_allows_browsing_and_reports_only_open_transitions() {
    fn app() -> Element {
        let log = use_consume::<Log>();
        let changes = log.clone();
        let value = use_state(|| Some("a".to_string()));
        let field = Select::new(value)
            .label("지역")
            .items([
                SelectOption::new("a", "서울"),
                SelectOption::new("b", "부산"),
            ])
            .read_only(true)
            .required(true)
            .on_change(move |value: String| changes.borrow_mut().push(value))
            .on_open_change(move |open: bool| log.borrow_mut().push(open.to_string()));
        rect().expanded().padding(16.).child(field).into_element()
    }
    let mut desk = opened(app);
    let info = trigger_info(&desk);
    assert!(info.is_read_only() && info.is_required());
    assert_eq!(info.label(), Some("지역"));
    assert_eq!(info.description(), None);
    assert_eq!(info.value(), Some("서울"));
    assert_eq!(desk.log(), ["true"]);
    desk.press(NamedKey::ArrowDown);
    desk.press(NamedKey::Enter);
    assert!(desk.shown("select-content"));
    assert_eq!(desk.focused(), "select-item#1");
    desk.click("select-item", 1);
    assert_eq!(trigger_info(&desk).value(), Some("서울"));
    assert!(desk.log().is_empty());
    desk.press(NamedKey::Escape);
    assert_eq!(desk.log(), ["false"]);
    assert_eq!(desk.focused(), "select-trigger#0");
}

#[test]
fn multiple_toggles_in_place_and_keeps_grouping_and_value_order() {
    fn app() -> Element {
        let log = use_consume::<Log>();
        let changes = log.clone();
        let values = use_state(|| vec![String::from("b")]);
        let field = Select::multiple(values)
            .label("지역")
            .required(true)
            .placeholder("지역 선택")
            .group("첫 묶음", [SelectOption::new("a", "서울")])
            .separator()
            .group(
                "다음 묶음",
                [
                    SelectOption::new("b", "부산"),
                    SelectOption::new("x", "닫힘").enabled(false),
                ],
            )
            .on_open_change(move |open: bool| log.borrow_mut().push(open.to_string()))
            .on_multiple_change(move |picked: Vec<String>| {
                changes.borrow_mut().push(picked.join(","))
            });
        let missing = field.value_missing();
        rect()
            .expanded()
            .padding(16.)
            .child(field.invalid(missing))
            .into_element()
    }
    let mut desk = opened(app);
    assert!(trigger_info(&desk).is_multiselectable());
    assert_eq!(desk.focused(), "select-item#1");
    assert!(desk.shown("select-label") && desk.shown("select-separator"));
    desk.press(NamedKey::Home);
    desk.press(NamedKey::Enter);
    assert!(desk.shown("select-content"));
    assert_eq!(trigger_info(&desk).value(), Some("부산, 서울"));
    assert_eq!(desk.log(), ["true", "b,a"]);
    desk.press(NamedKey::End);
    desk.press(NamedKey::Enter);
    assert!(desk.log().is_empty());
    desk.press(NamedKey::Escape);
    assert_eq!(desk.log(), ["false"]);
    desk.press(NamedKey::Enter);
    assert_eq!(desk.focused(), "select-item#0");
    desk.click("select-item", 0);
    desk.click("select-item", 1);
    assert_eq!(desk.log(), ["true", "b", ""]);
    assert_eq!(trigger_info(&desk).value(), Some("지역 선택"));
    assert_eq!(
        trigger_info(&desk).invalid(),
        Some(ui::accesskit::Invalid::True)
    );
}
