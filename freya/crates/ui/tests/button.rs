//! 버튼의 치수, 키, 잠김.
#[path = "support/bench.rs"]
mod bench;

use bench::{Bench, Log, NONE};
use freya::prelude::*;
use tokens::Tone;
use ui::{
    button::{Button, ButtonSize, ButtonVariant},
    icon::Icon,
    key::{KeyInput, KeyPass},
    overlay::{Overlay, Placement, TabKey},
};

const SPACE: &str = " ";

fn space() -> Key {
    Key::Character(SPACE.into())
}

fn enter() -> Key {
    Key::Named(NamedKey::Enter)
}

/// 버튼 셋. 가운데 것은 누르면 잠긴다.
fn three() -> Element {
    let log = use_consume::<Log>();
    let mut locked = use_state(|| false);
    rect()
        .children((0..3).map(|index| {
            let log = log.clone();
            Button::new()
                .label("확인")
                .enabled(index != 1 || !locked())
                .on_press(move |()| {
                    log.log(format!("press:{index}"));
                    if index == 1 {
                        locked.set(true);
                    }
                })
                .key(index)
                .into_element()
        }))
        .into_element()
}

fn soft() -> Element {
    let log = use_consume::<Log>();
    Button::new()
        .label("확인")
        .soft_disabled(true)
        .on_press(move |()| log.log("press"))
        .into_element()
}

const SIZES: [ButtonSize; 9] = [
    ButtonSize::Default,
    ButtonSize::Xs,
    ButtonSize::Sm,
    ButtonSize::Md,
    ButtonSize::Lg,
    ButtonSize::Icon,
    ButtonSize::IconXs,
    ButtonSize::IconSm,
    ButtonSize::IconMd,
];

fn sizes() -> Element {
    rect()
        .children(SIZES.map(|size| {
            Button::new()
                .size(size)
                .variant(ButtonVariant::Outline)
                .icon_start(Icon::Copy)
                .a11y_label("복사")
                .into_element()
        }))
        .into_element()
}

/// 아이콘의 크기와 자리. 비교 도구는 아이콘을 재지 못한다.
#[test]
fn icon_boxes() {
    // 높이, 아이콘 크기, 왼쪽 끝에서 아이콘까지(테두리 1 포함).
    let base = [
        (36., 16., 17.),
        (24., 12., 13.),
        (32., 16., 13.),
        (32., 16., 13.),
        (40., 16., 25.),
        (36., 16., 10.),
        (24., 12., 6.),
        (32., 16., 8.),
        (32., 16., 8.),
    ];
    let app = [
        (36., 14., 9.),
        (24., 12., 7.),
        (28., 14., 9.),
        (32., 14., 9.),
        (40., 14., 25.),
        (36., 14., 11.),
        (24., 12., 6.),
        (28., 14., 7.),
        (32., 14., 9.),
    ];
    for (tone, table) in [(Tone::Base, base), (Tone::App, app)] {
        let bench = Bench::new(tone, sizes);
        let icons = bench.test.find_many(|node, element| {
            element
                .accessibility()
                .builder
                .is_hidden()
                .then(|| node.layout().area)
        });
        assert_eq!(icons.len(), SIZES.len());
        for (index, (height, side, left)) in table.into_iter().enumerate() {
            let button = bench.area("button", index);
            let icon = icons[index];
            let found = (
                button.height(),
                icon.width(),
                icon.min_x() - button.min_x(),
                icon.center().y - button.center().y,
            );
            assert_eq!(
                found,
                (height, side, left, 0.),
                "{tone:?} {:?}",
                SIZES[index]
            );
        }
    }
}

#[test]
fn the_face_sits_on_whole_pixels() {
    let bench = Bench::new(Tone::Base, three);
    let button = bench.area("button", 0);
    assert_ne!(button.width().fract(), 0., "폭이 소수여야 시험이 뜻이 있다");
    let face = bench.node("button", 0).children()[0].layout().area;
    assert_eq!((face.min_x(), face.max_x()), (16., button.max_x().round()));
}

#[test]
fn a_held_space_presses_once() {
    let mut bench = Bench::new(Tone::Base, three);
    bench.tab();
    bench.down(space(), NONE);
    bench.down(space(), NONE);
    bench.up(Key::Named(NamedKey::Shift));
    bench.down(space(), NONE);
    assert!(bench.log().is_empty(), "빈칸은 뗄 때 누른다");
    bench.up(space());
    assert_eq!(bench.log(), ["press:0"]);
    bench.press(space(), NONE);
    assert_eq!(bench.log(), ["press:0"]);
    // Chrome의 Enter는 누르고 있으면 되풀이된다.
    bench.down(enter(), NONE);
    bench.down(enter(), NONE);
    bench.up(enter());
    assert_eq!(bench.log().len(), 2);
}

/// 누른 채 포커스가 떠나면 key up을 듣지 못한다. 돌아와서 누른 첫 빈칸이 먹혀야 한다.
#[test]
fn a_space_whose_key_up_went_elsewhere_is_forgotten() {
    let mut bench = Bench::new(Tone::Base, three);
    bench.tab();
    bench.down(space(), NONE);
    bench.back();
    bench.up(space());
    bench.tab();
    assert!(bench.focused("button", 0));
    bench.log();
    bench.press(space(), NONE);
    assert_eq!(bench.log(), ["press:0"]);
}

/// 버튼과 겹침 면. 버튼이 열고, 면 안의 "취소"가 닫는다. 닫히면 버튼으로 돌아온다.
fn opener() -> Element {
    let log = use_consume::<Log>();
    let closing = log.clone();
    let mut open = use_state(|| false);
    let id = use_a11y();
    rect()
        .child(Button::new().label("열기").a11y_id(id).on_press(move |()| {
            log.log("open");
            open.set(true);
        }))
        .maybe_child(open().then(move || {
            let log = closing.clone();
            let cancel = Button::new().label("취소").on_press(move |()| {
                log.log("cancel");
                open.set(false);
            });
            Overlay::new(
                Placement::Centered,
                move |()| open.set(false),
                rect().child(cancel),
            )
            .tab(TabKey::Cycle)
            .focus_first()
            .return_to(id)
        }))
        .into_element()
}

#[test]
fn a_held_key_does_not_reach_the_button_it_revealed() {
    for key in [space(), enter()] {
        let mut bench = Bench::new(Tone::Base, opener);
        bench.tab();
        for expected in ["open", "cancel", "open"] {
            // 누르고 있는 동안과 뗀 뒤를 합쳐 한 번만 일어난다.
            for _ in 0..4 {
                bench.down(key.clone(), NONE);
            }
            bench.up(key.clone());
            assert_eq!(bench.log(), [expected], "{key:?}");
        }
    }
}

/// 다른 조각에서 누르고 와서 뗀 빈칸은 듣지 않는다.
#[test]
fn a_space_pressed_elsewhere_and_released_here_does_nothing() {
    let mut bench = Bench::new(Tone::Base, three);
    bench.tab();
    bench.down(space(), NONE);
    bench.click("button", 2);
    bench.log();
    bench.down(space(), NONE);
    bench.up(space());
    assert!(bench.log().is_empty());
    bench.press(space(), NONE);
    assert_eq!(bench.log(), ["press:2"]);
}

/// 뿌리에서 뗀 Enter도 뗀 것이다. 바로 다른 버튼을 눌러도 듣는다.
#[test]
fn an_enter_released_outside_every_button_is_released() {
    let mut bench = Bench::new(Tone::Base, three);
    bench.tab();
    bench.tab();
    bench.down(enter(), NONE);
    assert_eq!(bench.log(), ["press:1"], "잠기며 포커스가 뿌리로 간다");
    bench.up(enter());
    bench.tab();
    bench.press(enter(), NONE);
    assert_eq!(bench.log(), ["press:2"]);
}

/// 뗌을 놓쳐도 쉬었다가 누르면 새로 누른 것이다.
#[test]
fn an_enter_after_a_rest_is_a_new_one() {
    let mut bench = Bench::new(Tone::Base, three);
    bench.tab();
    bench.down(enter(), NONE);
    bench.click("button", 2);
    bench.log();
    bench.down(enter(), NONE);
    assert!(bench.log().is_empty());
    std::thread::sleep(std::time::Duration::from_millis(1100));
    bench.down(enter(), NONE);
    assert_eq!(bench.log(), ["press:2"]);
}

/// 눌린 키마다 반복인지 적는 버튼과, 옆의 버튼.
fn asking() -> Element {
    let log = use_consume::<Log>();
    rect()
        .child(Button::new().label("하나").on_key(move |key: KeyInput| {
            log.log(format!("repeat:{}", key.repeat));
            KeyPass::Pass
        }))
        .child(Button::new().label("둘"))
        .into_element()
}

/// 채팅의 보내기처럼 반복 Enter를 막는 버튼도 돌아와서 누른 첫 Enter를 들어야 한다.
#[test]
fn an_enter_whose_key_up_went_elsewhere_is_forgotten() {
    let mut bench = Bench::new(Tone::Base, asking);
    bench.click("button", 0);
    bench.down(enter(), NONE);
    bench.down(enter(), NONE);
    assert_eq!(bench.log(), ["repeat:false", "repeat:true"]);
    bench.click("button", 1);
    bench.up(enter());
    bench.click("button", 0);
    bench.down(enter(), NONE);
    assert_eq!(bench.log(), ["repeat:false"]);
}

#[test]
fn enter_with_a_command_key_does_not_press() {
    let mut bench = Bench::new(Tone::Base, three);
    bench.tab();
    for modifiers in [Modifiers::CONTROL, Modifiers::ALT, Modifiers::META] {
        bench.press(enter(), modifiers);
    }
    assert!(bench.log().is_empty());
    bench.press(enter(), Modifiers::SHIFT);
    bench.press(space(), Modifiers::CONTROL);
    assert_eq!(bench.log().len(), 2);
}

#[test]
fn tab_goes_on_from_a_button_that_locked_itself() {
    for (forward, expected) in [(true, 2), (false, 0)] {
        let mut bench = Bench::new(Tone::Base, three);
        bench.tab();
        bench.tab();
        bench.press(space(), NONE);
        assert_eq!(bench.log(), ["press:1"]);
        assert!(!bench.focused("button", 1), "잠기면 포커스를 놓는다");
        bench.press(space(), NONE);
        assert!(bench.log().is_empty());
        if forward {
            bench.tab()
        } else {
            bench.back()
        }
        assert!(bench.focused("button", expected));
        // 한 번만 이어 준다. 다음 Tab은 보통의 차례다.
        bench.tab();
        assert!(!bench.focused("button", 1));
        assert!(bench.focused("button", if forward { 0 } else { 2 }));
    }
}

#[test]
fn a_locked_button_does_not_hear_the_pointer() {
    let mut bench = Bench::new(Tone::Base, three);
    bench.click("button", 1);
    bench.click("button", 1);
    assert_eq!(bench.log(), ["press:1"]);
    assert!(bench.a11y("button", 1).is_disabled());
}

#[test]
fn a_soft_disabled_button_keeps_focus_and_does_not_press() {
    let mut bench = Bench::new(Tone::Base, soft);
    bench.tab();
    bench.press(space(), NONE);
    bench.press(enter(), NONE);
    bench.click("button", 0);
    assert!(bench.log().is_empty());
    assert!(bench.focused("button", 0));
    assert!(bench.a11y("button", 0).is_disabled());
}

#[test]
fn loading_indicator_is_centered_and_notice_is_announced() {
    fn scene() -> Element {
        rect()
            .width(Size::fill())
            .child(
                Button::new()
                    .loading(true)
                    .loading_label("요청 중")
                    .label("저장하기"),
            )
            .child(
                Button::new()
                    .size(ButtonSize::Icon)
                    .icon_start(Icon::Info)
                    .notice("새 소식")
                    .a11y_label("정보"),
            )
            .child(Button::new().label("안내").notice("무시됨"))
            .into_element()
    }
    let desk = Bench::new(Tone::App, scene);
    let outer = desk.area("button", 0);
    let indicator = desk.area("button-spinner", 0);
    assert!((indicator.center().x - outer.center().x).abs() <= 1.);
    assert!((indicator.center().y - outer.center().y).abs() <= 1.);
    assert!(desk.a11y("button", 0).is_busy());
    assert_eq!(desk.a11y("button", 0).description(), Some("요청 중"));
    assert_eq!(desk.a11y("button", 1).label(), Some("정보, 새 소식"));
    assert!(desk.area("button-notice", 0).width() > 0.);
    assert_eq!(desk.a11y("button", 2).label(), Some("안내"));
}
