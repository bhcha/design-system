//! 대화상자: 포커스 가두기, 닫기, 안의 버튼을 눌러 잠근 뒤의 Esc와 Tab.
mod floating;

use floating::{Desk, Log};
use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::Tone;
use ui::{
    button::Button,
    dialog::Dialog,
    input::Input,
    overlay::Page,
    select::{Select, SelectOption},
    slot::slot,
    tab_order::TabGroup,
};

fn sample(footer: bool, close: bool, body: Option<Element>) -> Element {
    let log = use_consume::<Log>();
    let mut open = use_state(|| false);
    let mut locked = use_state(|| false);
    let dialog = Dialog::new(open)
        .title("연결 해제")
        .description("이 연결을 지웁니다.")
        .show_close(close)
        .on_close(move |()| log.borrow_mut().push("close".into()));
    let dialog = match body {
        Some(body) => dialog.body(body),
        None => dialog,
    };
    let dialog = if footer {
        dialog.footer([
            Button::new()
                .slot("cancel")
                .label("취소")
                .on_press(move |()| open.set(false)),
            Button::new()
                .slot("save")
                .label("저장")
                .enabled(!locked())
                .on_press(move |()| locked.set(true)),
        ])
    } else {
        dialog
    };
    rect()
        .expanded()
        .padding(16.)
        .horizontal()
        .child(
            Button::new()
                .slot("opener")
                .label("열기")
                .on_press(move |()| open.set(true)),
        )
        .child(Button::new().slot("behind").label("뒤 버튼"))
        .child(dialog)
        .into_element()
}

fn full() -> Element {
    sample(true, true, None)
}

fn bare() -> Element {
    sample(false, false, None)
}

fn tall() -> Element {
    let block = rect().width(Size::fill()).height(Size::px(900.));
    sample(true, true, Some(block.into_element()))
}

fn with_select() -> Element {
    let value = use_state(|| Some(String::from("a")));
    let select = Select::new(value)
        .label("모델")
        .width(Size::px(200.))
        .items([SelectOption::new("a", "가"), SelectOption::new("b", "나")]);
    sample(false, true, Some(select.into_element()))
}

const CONTENT: &str = "dialog-content";

fn opened(app: fn() -> Element) -> Desk {
    let mut desk = Desk::new(app, Tone::App);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "opener#0");
    desk.press(NamedKey::Enter);
    assert!(desk.shown(CONTENT));
    desk
}

#[test]
fn tab_turns_inside() {
    let mut desk = opened(full);
    assert_eq!(desk.focused(), "cancel#0", "열리면 첫 조각에 간다");
    for expected in ["save#0", "dialog-close#0", "cancel#0"] {
        desk.press(NamedKey::Tab);
        assert_eq!(desk.focused(), expected);
    }
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert_eq!(desk.focused(), "dialog-close#0");
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::CONTROL);
    assert_eq!(desk.focused(), "dialog-close#0", "창의 단축키다");
}

#[test]
fn arrows_do_not_move_focus() {
    for app in [full as fn() -> Element, tall] {
        let mut desk = opened(app);
        for key in [
            NamedKey::ArrowDown,
            NamedKey::ArrowUp,
            NamedKey::ArrowLeft,
            NamedKey::ArrowRight,
        ] {
            desk.press(key);
            assert_eq!(desk.focused(), "cancel#0", "{key:?}");
        }
    }
}

#[test]
fn every_way_out_returns_focus() {
    let mut desk = opened(full);
    desk.press(NamedKey::Escape);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "opener#0");
    assert_eq!(desk.log(), ["close"]);

    let mut desk = opened(full);
    desk.click("dialog-close", 0);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "opener#0");
    assert_eq!(desk.log(), ["close"]);

    let mut desk = opened(full);
    desk.click("cancel", 0);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "opener#0");
    assert!(desk.log().is_empty(), "앱이 닫은 것이다");

    let mut desk = opened(full);
    desk.click_at((10., 390.));
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "opener#0");
}

#[test]
fn pressing_an_empty_part_keeps_it_open() {
    let mut desk = opened(full);
    desk.click("dialog-title", 0);
    assert!(desk.shown(CONTENT));
    assert_eq!(desk.focused(), "dialog-content#0");
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "cancel#0");
    desk.click("save", 0);
    assert_ne!(
        desk.focused(),
        "dialog-content#0",
        "버튼을 누르면 버튼의 일이다"
    );
}

#[test]
fn dragging_out_keeps_it_open() {
    let mut desk = opened(full);
    let title = desk.center("dialog-title", 0);
    desk.mouse(MouseEventName::MouseMove, title, MouseButton::Left);
    desk.mouse(MouseEventName::MouseDown, title, MouseButton::Left);
    desk.mouse(MouseEventName::MouseMove, (10., 390.), MouseButton::Left);
    desk.mouse(MouseEventName::MouseUp, (10., 390.), MouseButton::Left);
    assert!(desk.shown(CONTENT));
}

/// 안의 버튼을 눌러 잠근다. 포커스는 뿌리로 간다.
fn locked() -> Desk {
    let mut desk = opened(full);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::Enter);
    assert_eq!(desk.focused(), "root");
    assert!(desk.shown(CONTENT));
    desk
}

#[test]
fn escape_after_the_pressed_button_is_locked() {
    let mut desk = locked();
    desk.press(NamedKey::Escape);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "opener#0");
}

#[test]
fn tab_after_the_pressed_button_is_locked() {
    let mut desk = locked();
    desk.press(NamedKey::Tab);
    assert_eq!(
        desk.focused(),
        "dialog-close#0",
        "잠긴 자리의 다음으로 간다"
    );
    let mut desk = locked();
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert_eq!(desk.focused(), "cancel#0");
}

#[test]
fn nothing_inside_leaves_focus_on_the_panel() {
    let mut desk = opened(bare);
    assert_eq!(desk.focused(), "dialog-content#0");
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "dialog-content#0");
    desk.press(NamedKey::Escape);
    assert_eq!(desk.focused(), "opener#0");
}

#[test]
fn opening_by_pointer_shows_no_ring() {
    let mut desk = Desk::new(full, Tone::App);
    desk.click("opener", 0);
    assert_eq!(desk.focused(), "cancel#0");
    assert!(!desk.keyboard_mode());
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "save#0");
    assert!(desk.keyboard_mode());
}

#[test]
fn it_fits_the_window() {
    let desk = opened(tall);
    let content = desk.area(CONTENT, 0).unwrap();
    assert_eq!((content.width(), content.height()), (384., 368.));
    assert_eq!((content.min_x(), content.min_y()), (128., 16.));
}

#[test]
fn escape_closes_the_list_before_the_dialog() {
    let mut desk = opened(with_select);
    assert_eq!(desk.focused(), "select-trigger#0");
    desk.press(NamedKey::Enter);
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.focused(), "select-item#1");
    desk.press(NamedKey::Escape);
    assert!(!desk.shown("select-content") && desk.shown(CONTENT));
    assert_eq!(desk.focused(), "select-trigger#0");
    desk.press(NamedKey::Enter);
    desk.press(NamedKey::Tab);
    assert_eq!(
        desk.focused(),
        "dialog-close#0",
        "대화상자 안의 다음 조각으로 간다"
    );
    desk.press(NamedKey::Escape);
    assert!(!desk.shown(CONTENT));
    assert_eq!(desk.focused(), "opener#0");
}

/// 스크롤되는 화면 안에 넘치는 대화상자가 있다. 본문에 스크롤 상자를 둘 수도 있다.
fn in_a_scrolling_page() -> Element {
    ScrollView::new()
        .child(tall())
        .child(
            rect()
                .a11y_builder(|node| node.set_class_name("page-end"))
                .width(Size::px(10.))
                .height(Size::px(2000.)),
        )
        .into_element()
}

/// 면의 오른쪽 끝에 있는 스크롤 막대를 끈다.
fn drag_scrollbar(desk: &mut Desk) {
    let content = desk.area(CONTENT, 0).unwrap();
    let x = f64::from(content.max_x()) - 5.;
    let from = (x, f64::from(content.min_y()) + 30.);
    let to = (x, from.1 + 60.);
    desk.mouse(MouseEventName::MouseMove, from, MouseButton::Left);
    desk.mouse(MouseEventName::MouseDown, from, MouseButton::Left);
    desk.mouse(MouseEventName::MouseMove, to, MouseButton::Left);
    desk.mouse(MouseEventName::MouseUp, to, MouseButton::Left);
}

#[test]
fn tab_works_after_dragging_the_scrollbar() {
    for (modifiers, expected) in [
        (floating::NONE, "save#0"),
        (Modifiers::SHIFT, "dialog-close#0"),
    ] {
        let mut desk = opened(tall);
        desk.press(NamedKey::Home);
        let before = desk.area("dialog-title", 0).unwrap().min_y();
        drag_scrollbar(&mut desk);
        let after = desk.area("dialog-title", 0).unwrap().min_y();
        assert!(after < before, "막대가 끌렸다: {before} {after}");
        assert_eq!(desk.focused(), "?#0", "스크롤 상자가 포커스를 가져갔다");
        desk.press_with(Key::Named(NamedKey::Tab), modifiers);
        assert_eq!(desk.focused(), expected);
        assert!(desk.shown(CONTENT));
    }
}

#[test]
fn scroll_keys_stay_inside() {
    let mut desk = opened(in_a_scrolling_page);
    let page = desk.area("page-end", 0).unwrap();
    for key in [
        NamedKey::Home,
        NamedKey::PageDown,
        NamedKey::PageUp,
        NamedKey::End,
        NamedKey::ArrowUp,
    ] {
        desk.press(key);
        assert_eq!(desk.area("page-end", 0), Some(page), "{key:?}");
    }
    // 면에 포커스가 있어도 안이 밀리고 뒤는 그대로다.
    desk.press(NamedKey::Home);
    let title = desk.area("dialog-title", 0).unwrap();
    desk.click("dialog-title", 0);
    assert_eq!(desk.focused(), "dialog-content#0");
    desk.press(NamedKey::PageDown);
    let moved = desk.area("dialog-title", 0).unwrap();
    assert_eq!(moved.min_y(), title.min_y() - 322.);
    desk.press(NamedKey::End);
    desk.press(NamedKey::Home);
    assert_eq!(desk.area("dialog-title", 0), Some(title));
    assert_eq!(desk.area("page-end", 0), Some(page));
}

/// 열릴 때는 안에 받을 조각이 없고 나중에 생긴다.
fn late() -> Element {
    let mut open = use_state(|| false);
    let mut ready = use_state(|| false);
    let dialog = Dialog::new(open).title("받는 중").show_close(false).body(
        rect()
            .child(
                rect()
                    .a11y_builder(|node| node.set_class_name("load"))
                    .width(Size::px(40.))
                    .height(Size::px(20.))
                    .on_press(move |_| ready.set(true)),
            )
            .maybe_child(ready().then(|| Button::new().slot("late").label("확인"))),
    );
    rect()
        .expanded()
        .child(
            Button::new()
                .slot("opener")
                .label("열기")
                .on_press(move |()| open.set(true)),
        )
        .child(dialog)
        .into_element()
}

#[test]
fn a_late_item_shows_its_ring() {
    let mut desk = Desk::new(late, Tone::App);
    desk.click("opener", 0);
    assert_eq!(desk.focused(), "dialog-content#0");
    desk.click("load", 0);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "late#0");
    assert!(desk.keyboard_mode(), "포커스 테두리가 보인다");
}

#[test]
fn a_page_beside_the_dialog_is_hidden_from_readers() {
    fn beside() -> Element {
        let open = use_state(|| false);
        rect()
            .expanded()
            .child(Page::new(opener(open)))
            .child(Dialog::new(open).title("연결 해제"))
            .into_element()
    }
    fn within() -> Element {
        let open = use_state(|| false);
        Page::new(
            rect()
                .child(opener(open))
                .child(Dialog::new(open).title("연결 해제")),
        )
        .into_element()
    }
    fn opener(mut open: State<bool>) -> Element {
        slot(rect(), "page")
            .child(
                Button::new()
                    .slot("opener")
                    .label("열기")
                    .on_press(move |()| open.set(true)),
            )
            .into_element()
    }
    let hidden = |desk: &Desk| {
        desk.test
            .find(|_, element| element.accessibility().builder.is_hidden().then_some(()))
            .is_some()
    };
    for (app, expected) in [(beside as fn() -> Element, true), (within, false)] {
        let mut desk = Desk::new(app, Tone::App);
        desk.press(NamedKey::Tab);
        assert!(!hidden(&desk));
        desk.press(NamedKey::Enter);
        assert!(desk.shown(CONTENT));
        assert_eq!(page_hidden(&desk), expected);
        desk.press(NamedKey::Escape);
        assert!(!hidden(&desk));
        assert_eq!(desk.focused(), "opener#0");
    }
}

/// `page` 조각의 조상 가운데 감춘 것이 있는가.
fn page_hidden(desk: &Desk) -> bool {
    desk.test
        .find(|node, element| {
            let hidden = element.accessibility().builder.is_hidden();
            let holds = |name: &str| {
                let mut stack = node.children();
                while let Some(one) = stack.pop() {
                    if one.element().accessibility().builder.class_name() == Some(name) {
                        return true;
                    }
                    stack.extend(one.children());
                }
                false
            };
            (hidden && holds("page")).then_some(())
        })
        .is_some()
}

#[test]
fn space_opens_again_after_the_dialog_closes() {
    let mut desk = Desk::new(full, Tone::App);
    desk.press(NamedKey::Tab);
    for _ in 0..2 {
        desk.press_with(floating::space(), floating::NONE);
        assert!(desk.shown(CONTENT), "첫 빈칸에 열린다");
        desk.press(NamedKey::Escape);
        assert!(!desk.shown(CONTENT));
        assert_eq!(desk.focused(), "opener#0");
    }
    // 안의 버튼을 빈칸으로 눌러 닫은 뒤에도 그렇다.
    desk.press_with(floating::space(), floating::NONE);
    desk.press_with(floating::space(), floating::NONE);
    assert!(!desk.shown(CONTENT));
    desk.press_with(floating::space(), floating::NONE);
    assert!(desk.shown(CONTENT));
}

#[test]
fn a_held_key_does_not_press_cancel() {
    for key in [floating::space(), Key::Named(NamedKey::Enter)] {
        let mut desk = Desk::new(full, Tone::App);
        desk.press(NamedKey::Tab);
        for _ in 0..4 {
            desk.down(key.clone(), floating::NONE);
        }
        desk.up(key.clone());
        assert!(desk.shown(CONTENT), "{key:?}");
        assert_eq!(desk.focused(), "cancel#0");
        desk.press_with(key.clone(), floating::NONE);
        assert!(!desk.shown(CONTENT), "새로 누르면 눌린다");
    }
}

#[test]
fn tab_brings_a_hidden_button_fully_into_view() {
    let mut desk = opened(tall);
    let panel = desk.area(CONTENT, 0).unwrap();
    // 취소는 맨 아래에, 닫기는 맨 위에 있다.
    for (modifiers, slot) in [
        (Modifiers::SHIFT, "dialog-close"),
        (floating::NONE, "cancel"),
    ] {
        desk.press_with(Key::Named(NamedKey::Tab), modifiers);
        assert_eq!(desk.focused(), format!("{slot}#0"));
        let button = desk.area(slot, 0).unwrap();
        assert!(
            button.min_y() - 4. >= panel.min_y() && button.max_y() + 4. <= panel.max_y(),
            "포커스 테두리까지 면 안이다: {button:?}"
        );
    }
    // 걸쳐 있는 것도 마저 보인다.
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    desk.press(NamedKey::ArrowDown);
    let half = desk.area("dialog-close", 0).unwrap();
    assert!(half.min_y() < panel.min_y());
    desk.press(NamedKey::Tab);
    desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert!(desk.area("dialog-close", 0).unwrap().min_y() >= panel.min_y());
}

/// 입력칸 둘과 버튼들. 전역 키로 바꾼다. F1은 저장의 열림, F2는 가운데에 끼어드는 버튼, F3은 둘째 칸의 잠김이다.
fn form() -> Element {
    let mut open = use_state(|| false);
    let mut expanded = use_state(|| false);
    let mut extra = use_state(|| false);
    let mut locked = use_state(|| false);
    let [first, second] = [use_state(String::new), use_state(String::new)];
    let body = rect()
        .width(Size::fill())
        .child(Input::new(first).label("첫 칸"))
        .maybe_child(extra().then(|| Button::new().slot("extra").label("끼어든 버튼")))
        .child(Input::new(second).label("둘째 칸").enabled(!locked()));
    let dialog = Dialog::new(open).title("이름").body(body).footer([
        Button::new().slot("cancel").label("취소"),
        Button::new()
            .slot("save")
            .label("저장")
            .expanded(expanded()),
    ]);
    rect()
        .expanded()
        .on_global_key_down(move |event: Event<KeyboardEventData>| match &event.key {
            Key::Named(NamedKey::F1) => expanded.toggle(),
            Key::Named(NamedKey::F2) => extra.toggle(),
            Key::Named(NamedKey::F3) => locked.toggle(),
            _ => {}
        })
        .child(
            Button::new()
                .slot("opener")
                .label("열기")
                .on_press(move |()| open.set(true)),
        )
        .child(dialog)
        .into_element()
}

/// 지금 자리에서 앞으로 한 바퀴, 뒤로 한 바퀴 돈다. `order`는 화면의 차례다.
fn goes_around(desk: &mut Desk, order: &[&str]) {
    let count = order.len();
    let start = desk.focused();
    let at = order.iter().position(|name| format!("{name}#0") == start);
    let at = at.unwrap_or_else(|| panic!("차례에 없다: {start}"));
    for step in 1..=count {
        desk.press(NamedKey::Tab);
        assert_eq!(desk.focused(), format!("{}#0", order[(at + step) % count]));
        assert!(desk.keyboard_mode());
    }
    for step in 1..=count {
        desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
        let expected = order[(at + count - step) % count];
        assert_eq!(desk.focused(), format!("{expected}#0"), "뒤로");
    }
}

/// 글 칸이 F 키를 삼키므로 버튼에서 시작한다.
fn on_cancel() -> Desk {
    let mut desk = opened(form);
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "cancel#0");
    desk
}

const FORM: [&str; 5] = ["첫 칸", "둘째 칸", "cancel", "save", "dialog-close"];

fn write(desk: &mut Desk, text: &str) {
    for letter in text.chars() {
        desk.press_with(Key::Character(letter.to_string()), floating::NONE);
    }
}

#[test]
fn tab_goes_around_after_typing() {
    let mut desk = opened(form);
    assert_eq!(desk.focused(), "첫 칸#0");
    write(&mut desk, "abc");
    goes_around(&mut desk, &FORM);
    desk.press(NamedKey::Tab);
    write(&mut desk, "def");
    goes_around(&mut desk, &FORM);
}

#[test]
fn tab_goes_around_after_a_state_changes() {
    let mut desk = on_cancel();
    for _ in 0..3 {
        desk.press(NamedKey::F1);
        goes_around(&mut desk, &FORM);
    }
    // 잠긴 칸은 건너뛰고, 풀리면 제자리로 돌아온다.
    desk.press(NamedKey::F3);
    goes_around(&mut desk, &["첫 칸", "cancel", "save", "dialog-close"]);
    desk.press(NamedKey::F3);
    goes_around(&mut desk, &FORM);
}

#[test]
fn tab_goes_around_after_a_button_comes_and_goes() {
    let mut desk = on_cancel();
    desk.press(NamedKey::F2);
    let with_extra = [
        "첫 칸",
        "extra",
        "둘째 칸",
        "cancel",
        "save",
        "dialog-close",
    ];
    goes_around(&mut desk, &with_extra);
    for _ in 0..2 {
        desk.press_with(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    }
    assert_eq!(desk.focused(), "extra#0");
    // 포커스를 가진 채 사라지면 그 자리에서 이어 간다.
    desk.press(NamedKey::F2);
    desk.press(NamedKey::Tab);
    assert_eq!(desk.focused(), "둘째 칸#0");
    goes_around(&mut desk, &FORM);
}

#[test]
fn tab_reaches_what_is_scrolled_away() {
    fn long_form() -> Element {
        let mut open = use_state(|| false);
        let rows = (0..12).map(|at| {
            let name: &'static str = ["r0", "r1", "r2", "r3", "r4", "r5"][at / 2];
            rect()
                .width(Size::fill())
                .height(Size::px(80.))
                .horizontal()
                .maybe_child((at % 2 == 0).then(|| Button::new().slot(name).label(name)))
                .into_element()
        });
        rect()
            .expanded()
            .child(
                Button::new()
                    .slot("opener")
                    .label("열기")
                    .on_press(move |()| open.set(true)),
            )
            .child(
                Dialog::new(open)
                    .title("긴 것")
                    .body(rect().width(Size::fill()).children(rows)),
            )
            .into_element()
    }
    let mut desk = opened(long_form);
    let order = ["r0", "r1", "r2", "r3", "r4", "r5", "dialog-close"];
    goes_around(&mut desk, &order);
    desk.press(NamedKey::End);
    goes_around(&mut desk, &order);
}

/// 뗌을 놓친 Tab 뒤에 사람이 민 것을 되돌리지 않는다.
#[test]
fn a_wheel_after_a_missed_key_up_is_kept() {
    let mut desk = opened(tall);
    // 취소와 저장은 맨 아래에 함께 보인다. Tab이 아무것도 밀지 않아야 앞의 자리가 남는다.
    for modifiers in [floating::NONE, Modifiers::ALT] {
        desk.down(Key::Named(NamedKey::Tab), modifiers);
        let before = desk.area("dialog-title", 0).unwrap().min_y();
        desk.wheel((320., 200.), 60.);
        let after = desk.area("dialog-title", 0).unwrap().min_y();
        assert_ne!(after, before, "밀렸다");
        desk.settle();
        assert_eq!(desk.area("dialog-title", 0).unwrap().min_y(), after);
        assert!(
            (after - before).abs() <= 60.,
            "튀지 않는다: {before} {after}"
        );
    }
}

/// 설정의 본문을 대화상자에 담은 것. 포커스 받는 스크롤 구역이 안의 버튼을 모두 품는다.
/// 줄마다 버튼이 둘이라 구역을 한 줄로 보면 차례가 세로로 뒤섞인다.
fn settings_inside() -> Element {
    use ui::parts::{Item, Label, Page as Body, Section};
    use ui::switch::Switch;
    let button = |name: &'static str| Button::new().slot(name).label("연결");
    let rows = Section::new("구독")
        .aside(Label::new("실험 기능").control(Switch::new(false).label("실험 기능")))
        .row(
            "a",
            Item::new("가").action(button("a1")).action(button("a2")),
        )
        .row(
            "b",
            Item::new("나").action(button("b1")).action(button("b2")),
        );
    let body = rect()
        .width(Size::fill())
        .height(Size::px(250.))
        .child(Body::new("설정", "AI").section(rows));
    sample(false, true, Some(body.into_element()))
}

#[test]
fn tab_walks_a_settings_page_row_by_row() {
    let mut desk = opened(settings_inside);
    let order = [
        "sidebar-inset",
        "switch",
        "a1",
        "a2",
        "b1",
        "b2",
        "dialog-close",
    ];
    goes_around(&mut desk, &order);
}

/// 표의 스크롤 상자도 안의 링크를 품는 구역이다.
#[test]
fn tab_walks_the_links_of_a_table() {
    fn table() -> Element {
        let text = "| 가 | 나 |\n|---|---|\n| [하나](https://a.com/1) | [둘](https://a.com/2) |\n| [셋](https://a.com/3) | [넷](https://a.com/4) |";
        let body = ui::markdown::MarkdownBody::new(text).on_link_click(|_: String| {});
        sample(false, false, Some(body.into_element()))
    }
    let mut desk = opened(table);
    let mut seen = Vec::new();
    for _ in 0..5 {
        seen.push(desk.focused());
        desk.press(NamedKey::Tab);
    }
    let links = (0..4).map(|at| format!("markdown-link#{at}"));
    let wanted: Vec<_> = [seen[0].clone()].into_iter().chain(links).collect();
    assert!(
        !seen[0].starts_with("markdown-link"),
        "표가 먼저다: {seen:?}"
    );
    assert_eq!(seen, wanted);
    assert_eq!(desk.focused(), seen[0], "처음으로 돈다");
}

const NAMES: [&str; 8] = ["b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"];

/// 버튼을 세로로 쌓은 높이 90의 스크롤 상자. 셋째부터는 가려진다.
fn scrolling(names: &'static [&'static str]) -> TabGroup {
    let buttons = names
        .iter()
        .map(|name| Button::new().slot(name).label(*name).into_element());
    TabGroup::new(
        ScrollView::new()
            .height(Size::px(90.))
            .child(rect().width(Size::fill()).children(buttons)),
    )
}

/// 어디에서 시작해도 앞뒤로 한 바퀴 돈다. 도는 동안 스크롤 상자가 끝에서 끝까지 밀린다.
fn goes_around_from_everywhere(app: fn() -> Element, order: &[&str]) {
    let mut desk = opened(app);
    assert_eq!(desk.focused(), format!("{}#0", order[0]), "첫 포커스");
    for _ in order {
        goes_around(&mut desk, order);
        desk.press(NamedKey::Tab);
    }
}

#[test]
fn a_scrolling_list_is_walked_through_before_the_footer() {
    fn list() -> Element {
        sample(true, true, Some(scrolling(&NAMES[..7]).into_element()))
    }
    let order = [&NAMES[..7], &["cancel", "save", "dialog-close"]].concat();
    goes_around_from_everywhere(list, &order);
}

#[test]
fn a_scrolling_page_is_walked_through_before_the_footer() {
    fn page() -> Element {
        use ui::parts::{Item, Page as Body, Section};
        let rows = NAMES[..4].iter().fold(Section::new("구독"), |rows, name| {
            rows.row(
                *name,
                Item::new(*name).action(Button::new().slot(name).label("연결")),
            )
        });
        let body = rect()
            .width(Size::fill())
            .height(Size::px(150.))
            .child(Body::new("설정", "AI").section(rows));
        sample(true, true, Some(body.into_element()))
    }
    let order = [
        &["sidebar-inset"],
        &NAMES[..4],
        &["cancel", "save", "dialog-close"],
    ]
    .concat();
    goes_around_from_everywhere(page, &order);
}

#[test]
fn scrolling_lists_side_by_side_are_walked_one_by_one() {
    fn pair() -> Element {
        let lists = rect()
            .width(Size::fill())
            .horizontal()
            .child(scrolling(&NAMES[..4]).width(Size::px(150.)))
            .child(scrolling(&NAMES[4..]).width(Size::px(150.)));
        sample(true, true, Some(lists.into_element()))
    }
    let order = [&NAMES[..], &["cancel", "save", "dialog-close"]].concat();
    goes_around_from_everywhere(pair, &order);
}
