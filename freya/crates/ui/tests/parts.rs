//! 설정 화면의 조각을 창 없이 본다. 치수는 같은 화면을 Chrome으로 재서 얻은 값이다.
use std::{cell::RefCell, collections::HashMap, rc::Rc};

use freya::prelude::*;
use freya_testing::{TestingNode, prelude::*};
use tokens::{Mode, Theme, Tone, test_fonts::UNPACKED, theme};
use ui::{
    accesskit::Role,
    button::Button,
    icon::Icon,
    parts::{Badge, Item, Label, Page, ResultCallout, Section, WindowTitlebar},
    slot::slot,
};

type Log = Rc<RefCell<Vec<String>>>;

/// 화면의 동작 버튼 자리. 높이가 32다.
fn action(name: &'static str) -> impl IntoElement {
    rect().height(Size::px(32.)).center().child(
        Button::new()
            .size(ui::button::ButtonSize::Sm)
            .label("연결")
            .slot(name),
    )
}

/// 실험 기능을 켜면 구독 구획의 가운데에 줄이 하나 끼어든다.
fn app() -> impl IntoElement {
    let log = use_consume::<Log>();
    let experimental = use_consume::<State<bool>>();
    let switched = log.clone();
    let control = rect().width(Size::px(32.)).height(Size::px(24.)).child(
        slot(rect(), "control")
            .expanded()
            .on_press(move |_| switched.borrow_mut().push("switch".into())),
    );
    let mut plans = Section::new("구독")
        .description("이미 쓰는 구독으로 연결합니다.")
        .aside(
            Label::new("실험 기능")
                .control(control)
                .on_press(move |()| log.borrow_mut().push("label".into())),
        );
    if experimental() {
        plans = plans.row(
            "notes",
            Item::new("Notes")
                .icon(Icon::SquareTerminal)
                .badge(Badge::warning("실험 기능"))
                .action(action("notes"))
                .footer(
                    ResultCallout::warn("실험 기능")
                        .line("하나")
                        .line("둘")
                        .line("셋")
                        .line("넷"),
                ),
        );
    }
    plans = plans.row(
        "antigravity",
        Item::new("Antigravity")
            .icon(Icon::SquareTerminal)
            .description("설치 후 재확인하세요.")
            .action(action("antigravity")),
    );
    let keys = ["Cloud A", "Cloud Two", "Cloud Three"]
        .into_iter()
        .fold(Section::new("API 키"), |keys, name| {
            keys.row(name, Item::new(name).action(action(name)))
        });
    rect().expanded().child(WindowTitlebar::new("설정")).child(
        Page::new("설정", "AI")
            .section(plans)
            .section(keys)
            .section(Section::new("빈 구획")),
    )
}

struct Desk {
    test: TestingRunner,
    log: Log,
    experimental: State<bool>,
}

impl Desk {
    fn new(height: f32) -> Self {
        Self::with(app, height)
    }

    fn with<T: IntoElement + 'static>(view: fn() -> T, height: f32) -> Self {
        let log = Log::default();
        let given = log.clone();
        let (test, experimental) = TestingRunner::new(
            view,
            (800., height).into(),
            |runner| {
                runner.provide_root_context(|| -> &'static Theme { theme(Tone::App, Mode::Light) });
                runner.provide_root_context(|| given);
                runner.provide_root_context(|| State::create(false))
            },
            1.,
        );
        let mut desk = Self {
            test,
            log,
            experimental,
        };
        for (family, bytes) in UNPACKED.iter() {
            desk.test
                .set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        desk.settle();
        desk
    }

    fn settle(&mut self) {
        for _ in 0..6 {
            self.test.handle_events_immediately();
            self.test.sync_and_update();
        }
    }

    fn turn_on(&mut self) {
        let mut experimental = self.experimental;
        self.test.run_in(|| experimental.set(true));
        self.settle();
    }

    fn slots(&self, slot: &str) -> Vec<TestingNode> {
        self.test.find_many(|node, element| {
            (element.accessibility().builder.class_name() == Some(slot)).then_some(node)
        })
    }

    fn area(&self, slot: &str, index: usize) -> Area {
        self.slots(slot)[index].layout().area
    }

    fn focused(&self, slot: &str) -> bool {
        let id = self.slots(slot)[0].element().accessibility().a11y_id;
        self.test
            .run_in(|| id.is_some_and(|id: AccessibilityId| id.is_focused()))
    }

    fn press(&mut self, key: NamedKey) {
        for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
            self.test.send_event(PlatformEvent::Keyboard {
                name,
                key: Key::Named(key),
                code: Code::Unidentified,
                modifiers: Modifiers::empty(),
            });
            self.settle();
        }
    }

    fn click(&mut self, at: (f64, f64)) {
        self.test.click_cursor(at);
        self.settle();
    }

    fn names(&self, role: Role) -> Vec<String> {
        self.test.find_many(|_, element| {
            let builder = &element.accessibility().builder;
            (builder.role() == role).then(|| builder.label().unwrap_or_default().to_string())
        })
    }
}

#[test]
fn rows_are_as_tall_as_in_the_browser() {
    let mut desk = Desk::new(720.);
    desk.turn_on();
    let heights: Vec<f32> = (0..5).map(|row| desk.area("item", row).height()).collect();
    assert_eq!(heights, [190., 56., 52., 52., 52.]);
    let (item, media) = (desk.area("item", 0), desk.area("item-media", 0));
    assert_eq!(media.min_x() - item.min_x(), 14.);
    assert_eq!(
        media.center().y - item.min_y(),
        26.,
        "이름만 있으면 가운데다"
    );
    let (item, media) = (desk.area("item", 1), desk.area("item-media", 1));
    assert_eq!(
        media.min_y() - item.min_y(),
        12.,
        "설명이 있으면 첫 줄 옆이다"
    );
    let (item, footer) = (desk.area("item", 0), desk.area("item-footer", 0));
    assert_eq!(
        (footer.min_y() - item.min_y(), footer.height()),
        (52., 128.)
    );
    assert_eq!(footer.width(), item.width() - 24.);
    assert_eq!(desk.area("badge", 0).height(), 20.);
    assert_eq!(desk.area("window-titlebar", 0).height(), 28.);
}

#[test]
fn the_column_stops_growing_at_its_widest() {
    let desk = Desk::new(720.);
    let card = desk.area("card", 0);
    assert_eq!((card.min_x(), card.width()), (80., 640.));
}

#[test]
fn sections_are_named_regions_of_lists() {
    let desk = Desk::new(720.);
    assert_eq!(desk.names(Role::Main), ["설정"]);
    assert_eq!(desk.names(Role::Region), ["구독", "API 키"]);
    assert_eq!(desk.names(Role::List).len(), 2);
    assert_eq!(desk.names(Role::ListItem).len(), 4);
    assert_eq!(desk.names(Role::Heading).len(), 4, "빈 구획도 제목은 있다");
}

#[test]
fn the_label_presses_for_its_text_but_not_for_the_control() {
    let mut desk = Desk::new(720.);
    let label = desk.area("label", 0);
    let middle = f64::from(label.center().y);
    desk.click((f64::from(label.max_x()) - 10., middle));
    assert_eq!(desk.log.take(), ["label"]);
    desk.click((f64::from(label.min_x()) + 16., middle));
    assert_eq!(desk.log.take(), ["switch"], "한 번만 바뀐다");
}

#[test]
fn a_row_that_slips_in_does_not_take_the_focus() {
    let mut desk = Desk::new(720.);
    desk.press(NamedKey::Tab);
    assert!(desk.focused("sidebar-inset"));
    desk.press(NamedKey::Tab);
    assert!(desk.focused("antigravity"));
    desk.turn_on();
    assert!(desk.focused("antigravity"));
}

#[test]
fn tab_shows_the_whole_button() {
    // 창의 아래 끝을 "Cloud A" 줄의 버튼 가운데에 둔다.
    let height = Desk::new(720.).area("Cloud A", 0).center().y.round();
    let mut desk = Desk::new(height);
    let before = desk.area("Cloud A", 0);
    assert!(before.min_y() < height && before.max_y() > height);
    for _ in 0..3 {
        desk.press(NamedKey::Tab);
    }
    assert!(desk.focused("Cloud A"));
    assert_eq!(
        desk.area("Cloud A", 0).max_y(),
        height,
        "걸친 것을 마저 보인다"
    );
    desk.press(NamedKey::Tab);
    let middle = desk.area("Cloud Two", 0).center().y;
    assert!(
        (middle - (28. + height) / 2.).abs() <= 1.,
        "가려진 것은 가운데로: {middle}"
    );
}

#[test]
fn the_page_scrolls_by_key_when_it_has_the_focus() {
    let mut desk = Desk::new(200.);
    let top = desk.area("card", 0).min_y();
    desk.press(NamedKey::Tab);
    desk.press(NamedKey::ArrowDown);
    assert_eq!(top - desk.area("card", 0).min_y(), 40.);
    desk.press(NamedKey::Home);
    desk.press(NamedKey::PageDown);
    let page = (200. - 28.) * 7. / 8.;
    let moved = top - desk.area("card", 0).min_y();
    assert!((moved - page).abs() <= 1., "{moved}");
    desk.press(NamedKey::End);
    assert_eq!(desk.area("sidebar-inset", 0).max_y(), 200.);
    let end = desk.area("card", 1).max_y();
    desk.press(NamedKey::ArrowDown);
    assert_eq!(desk.area("card", 1).max_y(), end, "끝에서 멈춘다");
    desk.press(NamedKey::Home);
    assert_eq!(desk.area("card", 0).min_y(), top);
}

/// 좁은 줄 둘. 짧은 제목과 긴 제목이다.
fn narrow() -> impl IntoElement {
    let row = |title: &'static str| {
        Item::new(title)
            .badge(Badge::warning("실험 기능"))
            .action(action("go"))
    };
    rect()
        .width(Size::px(328.))
        .child(row("Notes"))
        .child(row("Design Desk와 Notes를 함께 쓰는 아주 긴 연결 이름"))
}

/// 원본의 값이다. 이름표는 줄지 않고 제목이 두 줄이 된다.
#[test]
fn a_long_title_gives_way_to_the_badge() {
    let mut desk = Desk::with(narrow, 300.);
    desk.settle();
    let title = |index| desk.area("item-title", index);
    let action = |index| desk.area("item-actions", index);
    assert_eq!((title(0).height(), title(1).height()), (20., 40.));
    assert!(
        title(0).width() < 120.,
        "짧은 제목은 이름표를 밀어내지 않는다"
    );
    assert_eq!(title(1).max_x().round(), action(1).min_x().round() - 20.);
    assert_eq!(desk.area("item", 1).height(), 60.);
}

/// 이름표가 있다가 없어지는 줄.
fn losing_badge() -> impl IntoElement {
    let shown = use_consume::<State<bool>>();
    let item = Item::new("이름표가 있으면 두 줄로 넘어가는 제목이다");
    let item = if shown() {
        item
    } else {
        item.badge(Badge::warning("실험 기능"))
    };
    rect().width(Size::px(280.)).child(item)
}

#[test]
fn a_title_takes_the_room_back_when_its_badge_goes() {
    let mut desk = Desk::with(losing_badge, 200.);
    let two = desk.area("item-title", 0).height();
    desk.turn_on();
    let one = desk.area("item-title", 0).height();
    assert!(one < two, "한 줄로 돌아온다: {two} {one}");
}

/// 포커스된 버튼을 밀어 올려도 테두리가 제목 띠 위에 남지 않는다.
#[test]
fn the_ring_is_cut_with_the_page() {
    let mut desk = Desk::new(300.);
    for _ in 0..2 {
        desk.press(NamedKey::Tab);
    }
    desk.test.run_in(|| {
        let mut mode = Platform::get().current_window().navigation_mode;
        mode.set(NavigationMode::Keyboard);
    });
    desk.settle();
    let ink = theme(Tone::App, Mode::Light).color.ring;
    let rings = desk.test.find_many(|_, element| {
        let ring = element
            .style()
            .borders
            .iter()
            .any(|border| border.fill == ink);
        ring.then(|| element.layer())
    });
    assert_eq!(rings.len(), 1);
    assert_ne!(rings[0], Layer::Overlay, "이 층은 바깥의 자르기를 지운다");
}
