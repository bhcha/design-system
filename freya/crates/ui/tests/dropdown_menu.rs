//! 메뉴: 끝에서 도는 것, 고르기, 닫은 뒤 포커스, 항목이 연 대화상자.
mod floating;

use floating::{Desk, Log, NONE, space};
use freya::prelude::*;
use freya_testing::prelude::MouseEventName;
use tokens::Tone;
use ui::{
    button::Button,
    dialog::Dialog,
    dropdown_menu::{DropdownMenu, MenuEntry, MenuItem},
};

fn item(label: &'static str, log: &Log) -> MenuItem {
    let log = log.clone();
    MenuItem::new(label).on_press(move |()| log.borrow_mut().push(label.into()))
}

fn menu() -> Element {
    let log = use_consume::<Log>();
    let entries: Vec<MenuEntry> = vec![
        MenuEntry::Label("작업".into()),
        item("복사", &log).into(),
        item("잠긴 것", &log).enabled(false).into(),
        MenuEntry::Separator,
        item("삭제", &log).into(),
    ];
    rect()
        .expanded()
        .padding(16.)
        .horizontal()
        .child(
            DropdownMenu::new()
                .trigger(Button::new().label("더 보기"))
                .items(entries),
        )
        .child(Button::new().slot("after").label("뒤 버튼"))
        .into_element()
}

/// 항목이 대화상자를 연다. "확인"을 누르면 적고 닫는다.
fn menu_to_dialog() -> Element {
    let log = use_consume::<Log>();
    let mut open = use_state(|| false);
    let trigger = use_a11y();
    rect()
        .expanded()
        .child(
            DropdownMenu::new()
                .trigger(Button::new().label("더 보기"))
                .trigger_id(trigger)
                .items([MenuItem::new("삭제").on_press(move |()| open.set(true))]),
        )
        .child(
            Dialog::new(open)
                .title("삭제")
                .footer([Button::new().slot("ok").label("확인").on_press(move |()| {
                    log.borrow_mut().push("확인".into());
                    open.set(false);
                })])
                .return_to(trigger),
        )
        .into_element()
}

const CONTENT: &str = "dropdown-menu-content";

fn opened() -> Desk {
    let mut desk = Desk::new(menu, Tone::App);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "dropdown-menu-item#0");
    desk
}

#[test]
fn arrows_turn_at_the_ends() {
    let mut desk = opened();
    for (key, expected) in [
        (NamedKey::ArrowDown, 1),
        (NamedKey::ArrowDown, 2),
        (NamedKey::ArrowDown, 0),
        (NamedKey::ArrowUp, 2),
        (NamedKey::Home, 0),
        (NamedKey::End, 2),
        (NamedKey::ArrowRight, 2),
    ] {
        desk.press(key);
        assert_eq!(
            desk.focused(),
            format!("dropdown-menu-item#{expected}"),
            "{key:?}"
        );
    }
}

#[test]
fn picking_closes_and_returns_focus() {
    let mut desk = opened();
    desk.press(NamedKey::Enter);
    assert_eq!(desk.log(), ["복사"]);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
    desk.click("dropdown-menu-trigger", 0);
    assert_eq!(desk.focused(), "dropdown-menu-content#0");
    desk.click("dropdown-menu-item", 2);
    assert_eq!(desk.log(), ["삭제"]);
    assert!(!desk.shown(CONTENT));
}

#[test]
fn a_locked_item_does_nothing() {
    let mut desk = opened();
    desk.press(NamedKey::ArrowDown);
    desk.press(NamedKey::Enter);
    desk.click("dropdown-menu-item", 1);
    assert!(desk.log().is_empty());
    assert!(desk.shown(CONTENT));
}

#[test]
fn the_last_item_starts_from_arrow_up() {
    let mut desk = Desk::new(menu, Tone::Base);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::ArrowUp);
    assert_eq!(desk.focused(), "dropdown-menu-item#2");
}

#[test]
fn tab_closes_and_moves_on() {
    let mut desk = opened();
    desk.press(NamedKey::Tab);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "after#0");
    let mut desk = opened();
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
}

#[test]
fn space_works_again_after_it_opened_the_menu() {
    let mut desk = Desk::new(menu, Tone::App);
    desk.press(NamedKey::Tab);
    for _ in 0..3 {
        desk.down(space(), NONE);
    }
    desk.up(space());
    assert!(desk.log().is_empty(), "누른 채 두어도 고르지 않는다");
    for _ in 0..2 {
        assert!(desk.shown(CONTENT));
        desk.press(NamedKey::Escape);
        assert!(!desk.shown(CONTENT));
        desk.press_with(space(), NONE);
    }
}

#[test]
fn escape_and_outside_press() {
    let mut desk = opened();
    let area = desk.area(CONTENT, 0).unwrap();
    // 구분선 위를 눌러도 닫히지 않는다.
    let line = desk.center("dropdown-menu-separator", 0);
    desk.click_at(line);
    assert!(desk.shown(CONTENT));
    desk.click_at((f64::from(area.max_x()) + 20., f64::from(area.max_y()) + 20.));
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
    assert!(desk.log().is_empty());
}

#[test]
fn a_dialog_opened_by_an_item_keeps_the_focus() {
    let mut desk = Desk::new(menu_to_dialog, Tone::App);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::Enter);
    desk.press(NamedKey::Enter);
    assert!(!desk.shown(CONTENT));
    assert_eq!(
        desk.focused(),
        "ok#0",
        "메뉴가 돌려준 포커스를 대화상자가 받아 간다"
    );
    desk.press(NamedKey::Escape);
    assert!(!desk.shown("dialog-content"));
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
}

/// 잠긴 버튼을 트리거로 둔 메뉴.
fn locked_trigger() -> Element {
    let log = use_consume::<Log>();
    rect()
        .expanded()
        .child(
            DropdownMenu::new()
                .trigger(Button::new().label("더 보기").enabled(false))
                .items([item("복사", &log)]),
        )
        .into_element()
}

#[test]
fn a_locked_trigger_does_not_open() {
    let mut desk = Desk::new(locked_trigger, Tone::App);
    desk.click("dropdown-menu-trigger", 0);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::Enter);
    assert!(!desk.shown(CONTENT));
}

#[test]
fn the_key_that_picked_does_not_press_the_dialog() {
    for key in [Key::Named(NamedKey::Enter), space()] {
        let mut desk = Desk::new(menu_to_dialog, Tone::App);
        desk.press(NamedKey::Tab);
        desk.press(NamedKey::ArrowDown);
        for _ in 0..4 {
            desk.down(key.clone(), NONE);
        }
        desk.up(key.clone());
        assert!(desk.shown("dialog-content"), "{key:?}");
        assert_eq!(desk.focused(), "ok#0");
        assert!(desk.log().is_empty(), "{key:?}");
        desk.press_with(key.clone(), NONE);
        assert_eq!(desk.log(), ["확인"], "새로 누른 것은 듣는다");
    }
}

/// 열린 채 항목의 이름과 잠김이 바뀌는 메뉴. F1로 바꾼다.
fn changing() -> Element {
    let mut busy = use_state(|| false);
    let name = |at: usize| {
        if busy() {
            format!("동작 {at} 중")
        } else {
            format!("동작 {at}")
        }
    };
    rect()
        .expanded()
        .on_global_key_down(move |event: Event<KeyboardEventData>| {
            if event.key == Key::Named(NamedKey::F1) {
                busy.toggle();
            }
        })
        .child(
            DropdownMenu::new()
                .trigger(Button::new().label("더 보기"))
                .items((0..3).map(|at| MenuItem::new(name(at)).enabled(at != 1 || !busy()))),
        )
        .into_element()
}

#[test]
fn arrows_keep_their_order_after_items_change() {
    let mut desk = Desk::new(changing, Tone::App);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::ArrowDown);
    for _ in 0..3 {
        desk.press(NamedKey::F1);
        for at in [1, 2, 0] {
            desk.press(NamedKey::ArrowDown);
            assert_eq!(desk.focused(), format!("dropdown-menu-item#{at}"));
        }
        for at in [2, 1, 0] {
            desk.press(NamedKey::ArrowUp);
            assert_eq!(desk.focused(), format!("dropdown-menu-item#{at}"));
        }
    }
}

fn nested_menu() -> Element {
    let log = use_consume::<Log>();
    let branch = MenuItem::new("보기").submenu(vec![
        item("도구 모음", &log).checkbox(true).into(),
        item("간단히", &log).radio(false).into(),
    ]);
    rect()
        .expanded()
        .child(
            DropdownMenu::new()
                .trigger(Button::new().label("열기"))
                .items([branch]),
        )
        .into_element()
}

#[test]
fn submenu_keyboard_returns_and_restores_trigger() {
    let mut desk = Desk::new(nested_menu, Tone::Base);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "dropdown-menu-sub-trigger#0");
    desk.press(NamedKey::ArrowRight);
    assert!(desk.shown("dropdown-menu-sub-content"));
    assert_eq!(desk.focused(), "dropdown-menu-checkbox-item#0");
    desk.press(NamedKey::ArrowLeft);
    assert_eq!(desk.focused(), "dropdown-menu-sub-trigger#0");
    desk.press(NamedKey::Enter);
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "dropdown-menu-radio-item#0");
    desk.press(NamedKey::Enter);
    assert_eq!(desk.log(), ["간단히"]);
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "dropdown-menu-sub-trigger#0");
}

#[test]
fn leaving_cancels_hover_and_escape_restores_sub_trigger() {
    let mut desk = Desk::new(nested_menu, Tone::Base);
    desk.click("dropdown-menu-trigger", 0);
    desk.hover("dropdown-menu-sub-trigger", 0);
    desk.mouse(MouseEventName::MouseMove, (610., 350.), MouseButton::Left);
    desk.test.poll_n(std::time::Duration::from_millis(20), 12);
    assert!(!desk.shown("dropdown-menu-sub-content"));
    desk.hover("dropdown-menu-sub-trigger", 0);
    desk.test.poll_n(std::time::Duration::from_millis(20), 12);
    assert!(desk.shown("dropdown-menu-sub-content"));
    desk.press(NamedKey::Escape);
    assert_eq!(desk.focused(), "dropdown-menu-sub-trigger#0");
}

const SUB: &str = "dropdown-menu-sub-content";
const BRANCH: &str = "dropdown-menu-sub-trigger";

#[test]
fn adjacent_submenu_keeps_parent_visible_and_accepts_pointer_selection() {
    let mut desk = Desk::new(nested_menu, Tone::Base);
    desk.click("dropdown-menu-trigger", 0);
    desk.hover(BRANCH, 0);
    desk.test.poll_n(std::time::Duration::from_millis(20), 12);
    let root = desk.area(CONTENT, 0).unwrap();
    let row = desk.area(BRANCH, 0).unwrap();
    let sub = desk.area(SUB, 0).unwrap();
    assert!(sub.min_x() >= root.max_x(), "{root:?} {sub:?}");
    assert!(
        sub.min_y() <= row.min_y() && sub.max_y() > row.min_y(),
        "{row:?} {sub:?}"
    );
    assert!(
        !desk.shown("dropdown-menu-item"),
        "넓은 화면에는 이전 메뉴 단추가 없다"
    );
    desk.click("dropdown-menu-checkbox-item", 0);
    assert_eq!(desk.log(), ["도구 모음"]);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
}

fn multi_menu() -> Element {
    let log = use_consume::<Log>();
    let first = MenuItem::new("보기").submenu(vec![
        item("도구 모음", &log).checkbox(true).into(),
        MenuItem::new("크기").submenu(vec![item("보통", &log).radio(true).into()]),
    ]);
    let second = MenuItem::new("모드").submenu(vec![item("밝게", &log).radio(true).into()]);
    rect()
        .expanded()
        .padding(16.)
        .child(
            DropdownMenu::new()
                .trigger(Button::new().label("열기"))
                .items([
                    MenuEntry::Label("편집".into()),
                    item("복사", &log).into(),
                    first,
                    second,
                ]),
        )
        .child(Button::new().slot("after").label("뒤 버튼"))
        .into_element()
}

#[test]
fn deeper_menus_restore_each_trigger_and_tab_moves_past_the_menu() {
    let mut desk = Desk::new(multi_menu, Tone::App);
    desk.press(NamedKey::Tab);
    for key in [
        NamedKey::ArrowDown,
        NamedKey::ArrowDown,
        NamedKey::ArrowRight,
        NamedKey::ArrowDown,
        NamedKey::ArrowRight,
    ] {
        desk.press(key);
    }
    assert_eq!(desk.focused(), "dropdown-menu-radio-item#0");
    let branch = desk.area(SUB, 0).unwrap();
    let child = desk.area(SUB, 1).unwrap();
    assert!(child.min_x() >= branch.max_x());
    desk.press(NamedKey::Escape);
    assert_eq!(desk.focused(), "dropdown-menu-sub-trigger#2");
    desk.press(NamedKey::ArrowLeft);
    assert_eq!(desk.focused(), "dropdown-menu-sub-trigger#0");
    desk.press(NamedKey::ArrowRight);
    desk.press(NamedKey::Tab);
    assert!(!desk.shown(CONTENT) && !desk.shown(SUB));
    assert_eq!(desk.focused(), "after#0");
}

#[test]
fn moving_to_siblings_switches_or_returns_to_the_parent() {
    let mut desk = Desk::new(multi_menu, Tone::App);
    desk.click("dropdown-menu-trigger", 0);
    desk.click(BRANCH, 0);
    assert!(desk.shown("dropdown-menu-checkbox-item"));
    desk.hover(BRANCH, 1);
    desk.test.poll_n(std::time::Duration::from_millis(20), 12);
    assert!(desk.shown("dropdown-menu-radio-item"));
    assert!(!desk.shown("dropdown-menu-checkbox-item"));
    desk.hover("dropdown-menu-item", 0);
    assert!(!desk.shown(SUB));
    desk.click("dropdown-menu-item", 0);
    assert_eq!(desk.log(), ["복사"]);
}

#[test]
fn narrow_viewport_retains_single_panel_and_back_button() {
    let mut desk = Desk::new(nested_menu, Tone::Base);
    desk.test.run_in(|| {
        Platform::get()
            .current_window()
            .root_size
            .set((320., 400.).into())
    });
    desk.settle();
    desk.click("dropdown-menu-trigger", 0);
    desk.click(BRANCH, 0);
    assert!(desk.shown(SUB) && !desk.shown(CONTENT));
    assert_eq!(desk.focused(), "dropdown-menu-checkbox-item#0");
    desk.click("dropdown-menu-item", 0);
    assert!(desk.shown(CONTENT) && !desk.shown(SUB));
    assert_eq!(desk.focused(), "dropdown-menu-sub-trigger#0");
}

#[test]
fn submenu_flips_left_and_an_outside_click_closes_both_panels() {
    fn right_aligned() -> Element {
        rect()
            .expanded()
            .padding(Gaps::new(0., 0., 0., 520.))
            .child(nested_menu())
            .into_element()
    }
    let mut desk = Desk::new(right_aligned, Tone::App);
    desk.click("dropdown-menu-trigger", 0);
    desk.click(BRANCH, 0);
    let root = desk.area(CONTENT, 0).unwrap();
    let child = desk.area(SUB, 0).unwrap();
    assert!(child.max_x() <= root.min_x(), "{root:?} {child:?}");
    desk.click_at((20., 350.));
    assert!(!desk.shown(CONTENT) && !desk.shown(SUB));
    assert_eq!(desk.focused(), "dropdown-menu-trigger#0");
}
