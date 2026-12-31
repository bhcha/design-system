//! 겹침 면의 자리, 닫기, 포커스를 창 없이 본다.
use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::{Mode, Tone, theme};
use ui::{
    overlay::{Align, Overlay, Placement, TabKey, in_group, use_focus_group},
    slot::slot,
};

#[derive(Clone, Copy, PartialEq)]
struct Setup {
    tab: TabKey,
    align: Align,
    /// 트리거 위의 빈 높이.
    above: f32,
}

const MENU: Setup = Setup {
    tab: TabKey::Close,
    align: Align::Start,
    above: 20.,
};
const DIALOG: Setup = Setup {
    tab: TabKey::Cycle,
    ..MENU
};

/// 누르면 잠길 수 있는 조각.
#[derive(PartialEq)]
struct Item {
    name: &'static str,
    locks: bool,
}

impl Component for Item {
    fn render(&self) -> impl IntoElement {
        let id = use_a11y();
        let mut locked = use_state(|| false);
        let locks = self.locks;
        in_group(slot(rect(), self.name), use_focus_group())
            .a11y_id(id)
            .a11y_focusable(!locked())
            .width(Size::px(80.))
            .height(Size::px(20.))
            .on_press(move |_| {
                if locks {
                    locked.set(true);
                }
            })
    }

    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.name)
    }
}

fn app() -> impl IntoElement {
    let setup = use_consume::<Setup>();
    use_provide_context(|| theme(Tone::App, Mode::Light));
    let mut open = use_state(|| false);
    let mut anchor = use_state(Area::zero);
    let trigger = use_a11y();
    let panel = slot(rect(), "panel")
        .width(Size::px(100.))
        .height(Size::px(80.))
        .child(Item {
            name: "first",
            locks: true,
        })
        .child(Item {
            name: "last",
            locks: false,
        });
    rect()
        .expanded()
        .child(rect().height(Size::px(setup.above)))
        .child(
            slot(rect(), "trigger")
                .a11y_id(trigger)
                .a11y_focusable(true)
                .margin(Gaps::new(0., 0., 0., 150.))
                .width(Size::px(60.))
                .height(Size::px(30.))
                .on_sized(move |event: Event<SizedEventData>| {
                    anchor.set_if_modified(event.visible_area)
                })
                .on_press(move |_| open.set(true)),
        )
        .child(
            slot(rect(), "behind")
                .a11y_id(use_a11y())
                .a11y_focusable(true)
                .height(Size::px(10.)),
        )
        .maybe_child(open().then(|| {
            Overlay::new(
                Placement::Anchored {
                    anchor: anchor(),
                    align: setup.align,
                    gap: 4.,
                },
                move |()| open.set(false),
                panel,
            )
            .tab(setup.tab)
            .focus_first()
            .return_to(trigger)
        }))
}

fn settle(test: &mut TestingRunner) {
    for _ in 0..5 {
        test.sync_and_update();
    }
}

fn launch(setup: Setup) -> TestingRunner {
    let (mut test, _) = TestingRunner::new(
        app,
        (400., 300.).into(),
        |runner| runner.provide_root_context(|| setup),
        1.,
    );
    settle(&mut test);
    test
}

fn opened(setup: Setup) -> TestingRunner {
    let mut test = launch(setup);
    press(&mut test, Key::Named(NamedKey::Tab));
    assert_eq!(focused(&test), "trigger");
    press(&mut test, Key::Named(NamedKey::Enter));
    assert!(area(&test, "panel").is_some());
    assert_eq!(focused(&test), "first", "열리면 첫 조각에 포커스가 간다");
    test
}

fn press(test: &mut TestingRunner, key: Key) {
    press_with(test, key, Modifiers::empty());
}

fn press_with(test: &mut TestingRunner, key: Key, modifiers: Modifiers) {
    test.send_event(PlatformEvent::Keyboard {
        name: KeyboardEventName::KeyDown,
        key,
        code: Code::Unidentified,
        modifiers,
    });
    settle(test);
}

fn click(test: &mut TestingRunner, at: (f64, f64)) {
    test.click_cursor(at);
    settle(test);
}

fn area(test: &TestingRunner, name: &str) -> Option<Area> {
    test.find(|node, element| {
        (element.accessibility().builder.class_name() == Some(name))
            .then(|| node.layout().visible_area())
    })
}

fn focused(test: &TestingRunner) -> String {
    let id = test.run_in(|| {
        *Platform::get()
            .current_window()
            .focused_accessibility_id
            .peek()
    });
    test.find(|_, element| {
        let accessibility = element.accessibility();
        (accessibility.a11y_id == Some(id)).then(|| {
            accessibility
                .builder
                .class_name()
                .unwrap_or("이름 없음")
                .into()
        })
    })
    .unwrap_or_else(|| "root".into())
}

#[test]
fn placement_follows_the_trigger() {
    let test = opened(MENU);
    let panel = area(&test, "panel").unwrap();
    assert_eq!((panel.min_x(), panel.min_y()), (150., 54.));

    let test = opened(Setup {
        align: Align::End,
        ..MENU
    });
    assert_eq!(area(&test, "panel").unwrap().max_x(), 210.);

    let test = opened(Setup {
        align: Align::Center,
        ..MENU
    });
    assert_eq!(area(&test, "panel").unwrap().center().x, 180.);
}

#[test]
fn placement_flips_when_the_bottom_is_short() {
    let test = opened(Setup {
        above: 250.,
        ..MENU
    });
    assert_eq!(area(&test, "panel").unwrap().max_y(), 246.);
}

#[test]
fn outside_press_closes_and_returns_focus() {
    let mut test = opened(MENU);
    click(&mut test, (10., 290.));
    assert!(area(&test, "panel").is_none());
    assert_eq!(focused(&test), "trigger");
}

#[test]
fn press_on_empty_part_of_the_panel_keeps_it_open() {
    let mut test = opened(MENU);
    let panel = area(&test, "panel").unwrap();
    click(
        &mut test,
        (f64::from(panel.max_x()) - 5., f64::from(panel.max_y()) - 5.),
    );
    assert!(area(&test, "panel").is_some());
}

#[test]
fn escape_closes_from_inside() {
    let mut test = opened(MENU);
    press(&mut test, Key::Named(NamedKey::Escape));
    assert!(area(&test, "panel").is_none());
    assert_eq!(focused(&test), "trigger");
}

#[test]
fn tab_closes_a_menu_without_leaking() {
    let mut test = opened(MENU);
    press(&mut test, Key::Named(NamedKey::Tab));
    assert!(area(&test, "panel").is_none());
    assert_eq!(focused(&test), "trigger", "뒤의 요소로 새지 않는다");
}

#[test]
fn tab_cycles_inside_a_dialog() {
    let mut test = opened(DIALOG);
    for expected in ["last", "first", "last"] {
        press(&mut test, Key::Named(NamedKey::Tab));
        assert_eq!(focused(&test), expected);
    }
    press_with(&mut test, Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert_eq!(focused(&test), "first");
    press_with(&mut test, Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    assert_eq!(focused(&test), "last");
}

#[test]
fn arrows_do_not_move_focus() {
    let mut test = opened(DIALOG);
    for key in [NamedKey::ArrowDown, NamedKey::ArrowUp] {
        press(&mut test, Key::Named(key));
        assert_eq!(focused(&test), "first");
    }
}

/// 뒤에 깔린 조각과, 겹침 면을 품은 스크롤 상자가 받은 일을 적는다.
type Heard = std::rc::Rc<std::cell::RefCell<Vec<&'static str>>>;

fn covered() -> impl IntoElement {
    let heard = use_consume::<Heard>();
    use_provide_context(|| theme(Tone::App, Mode::Light));
    let mut open = use_consume::<State<bool>>();
    let hear = move |what: &'static str| {
        let heard = heard.clone();
        move || heard.borrow_mut().push(what)
    };
    let listen = |element: Rect, names: [&'static str; 4]| {
        let [down, enter, press, wheel] = names.map(&hear);
        element
            .on_pointer_down(move |_| down())
            .on_pointer_enter(move |_| enter())
            .on_pointer_press(move |_| press())
            .on_wheel(move |_| wheel())
    };
    let behind = rect().width(Size::px(50.)).height(Size::px(50.));
    let holder = rect().expanded().maybe_child(open().then(|| {
        Overlay::new(
            Placement::Centered,
            move |()| open.set(false),
            rect().width(Size::px(40.)).height(Size::px(40.)),
        )
    }));
    let solid = theme(Tone::App, Mode::Light).color.primary;
    rect()
        .expanded()
        .child(listen(
            behind
                .background(solid)
                .position(Position::new_global().top(0.).left(0.)),
            ["down", "enter", "press", "wheel"],
        ))
        .child(listen(
            holder,
            ["밖 down", "밖 enter", "밖 press", "밖 wheel"],
        ))
}

#[test]
fn nothing_behind_hears_the_pointer() {
    for at in [(25., 25.), (200., 150.)] {
        let (mut test, (heard, mut open)) = TestingRunner::new(
            covered,
            (400., 300.).into(),
            |runner| {
                let heard = runner.provide_root_context(Heard::default);
                (heard, runner.provide_root_context(|| State::create(false)))
            },
            1.,
        );
        settle(&mut test);
        let poke = |test: &mut TestingRunner| {
            test.move_cursor(at);
            test.scroll(at, (0., -10.));
            test.press_cursor(at);
            settle(test);
        };
        poke(&mut test);
        assert!(!heard.take().is_empty(), "막는 것이 없으면 들린다");
        test.release_cursor(at);
        test.move_cursor((399., 299.));
        test.run_in(|| open.set(true));
        settle(&mut test);
        heard.take();
        poke(&mut test);
        assert_eq!(heard.take(), Vec::<&str>::new(), "{at:?}");
        test.release_cursor(at);
        settle(&mut test);
        assert_eq!(heard.take(), Vec::<&str>::new(), "{at:?} 떼기");
    }
}

fn nested() -> impl IntoElement {
    use_provide_context(|| theme(Tone::App, Mode::Light));
    let mut outer = use_state(|| true);
    let mut inner = use_state(|| true);
    let panel = |name| {
        slot(rect(), name)
            .width(Size::px(50.))
            .height(Size::px(50.))
    };
    rect().expanded().maybe_child(outer().then(|| {
        let child = panel("outer").maybe_child(inner().then(|| {
            Overlay::new(
                Placement::Centered,
                move |()| inner.set(false),
                panel("inner"),
            )
        }));
        Overlay::new(Placement::Centered, move |()| outer.set(false), child)
    }))
}

#[test]
fn escape_closes_only_the_top_overlay() {
    let mut test = launch_test(nested);
    settle(&mut test);
    assert!(area(&test, "outer").is_some() && area(&test, "inner").is_some());
    press(&mut test, Key::Named(NamedKey::Escape));
    assert!(area(&test, "inner").is_none(), "위의 면이 닫힌다");
    assert!(area(&test, "outer").is_some(), "아래 면은 남는다");
    press(&mut test, Key::Named(NamedKey::Escape));
    assert!(area(&test, "outer").is_none());
}

#[test]
fn a_flipped_panel_stays_on_screen() {
    let place = Placement::Anchored {
        anchor: Area::new((0., 60.).into(), (50., 30.).into()),
        align: Align::Start,
        gap: 4.,
    };
    let (_, y) = place.resolve(Size2D::new(100., 100.), Size2D::new(50., 80.));
    assert_eq!(y, 0.);
}

/// 안의 버튼을 눌러 잠그면 포커스가 뿌리로 간다. 그 뒤에도 Esc와 Tab이 들어야 한다.
fn lost_focus(setup: Setup) -> TestingRunner {
    let mut test = opened(setup);
    press(&mut test, Key::Named(NamedKey::Enter));
    assert_eq!(focused(&test), "root");
    test
}

#[test]
fn escape_closes_after_focus_is_lost() {
    let mut test = lost_focus(DIALOG);
    press(&mut test, Key::Named(NamedKey::Escape));
    assert!(area(&test, "panel").is_none());
    assert_eq!(focused(&test), "trigger");
}

#[test]
fn tab_comes_back_after_focus_is_lost() {
    let mut test = lost_focus(DIALOG);
    press(&mut test, Key::Named(NamedKey::Tab));
    assert_eq!(
        focused(&test),
        "last",
        "첫 조각은 잠겼으므로 남은 조각으로 간다"
    );

    let mut test = lost_focus(MENU);
    press(&mut test, Key::Named(NamedKey::Tab));
    assert!(area(&test, "panel").is_none());
    assert_eq!(focused(&test), "trigger");
}

#[test]
fn a_panel_past_the_edge_takes_the_other_side() {
    let window = Size2D::new(300., 200.);
    let place = |x: f32, align| {
        let placement = Placement::Anchored {
            anchor: Area::new((x, 10.).into(), (60., 20.).into()),
            align,
            gap: 4.,
        };
        placement.resolve(window, Size2D::new(100., 50.)).0
    };
    assert_eq!(place(210., Align::Start), 170., "오른쪽 끝에 맞춘다");
    assert_eq!(place(20., Align::End), 20., "왼쪽 끝에 맞춘다");
    assert_eq!(
        place(250., Align::Start),
        195.,
        "둘 다 넘으면 변에서 5 떨어진다"
    );
    assert_eq!(place(0., Align::Center), 5.);
}

#[test]
fn a_press_must_start_outside_to_close() {
    let mut test = opened(MENU);
    let inside = area(&test, "panel").unwrap().center();
    let (inside, outside) = ((f64::from(inside.x), f64::from(inside.y)), (10., 290.));
    test.move_cursor(inside);
    test.press_cursor(inside);
    settle(&mut test);
    test.move_cursor(outside);
    test.release_cursor(outside);
    settle(&mut test);
    assert!(
        area(&test, "panel").is_some(),
        "글을 끌다가 밖에서 떼어도 남는다"
    );
    click(&mut test, outside);
    assert!(area(&test, "panel").is_none());
}
