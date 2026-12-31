//! 옆 메뉴의 누름, 키, 포커스를 창 없이 본다.
use std::{cell::RefCell, collections::HashMap, rc::Rc};

use freya::prelude::*;
use freya_testing::{TestingNode, prelude::*};
use tokens::{Mode, Theme, Tone, test_fonts::UNPACKED, theme};
use ui::{
    accesskit::AriaCurrent,
    icon::Icon,
    sidebar::{Sidebar, SidebarGroup, SidebarItem, SidebarSize},
};

type Log = Rc<RefCell<Vec<String>>>;

/// 행의 수, 고른 행, 잠긴 행. 시험이 밖에서 바꾼다.
#[derive(Clone, PartialEq)]
struct Rows {
    ids: Vec<usize>,
    active: usize,
    locked: Option<usize>,
    /// 누르면 그 행을 잠근다.
    lock_on_press: bool,
}

fn app() -> impl IntoElement {
    let log = use_consume::<Log>();
    let mut rows = use_consume::<State<Rows>>();
    let now = rows.read().clone();
    let items = now.ids.iter().map(|&id| {
        let log = log.clone();
        let lock = now.lock_on_press;
        SidebarItem::new(id.to_string(), format!("행 {id}"), Icon::Info)
            .active(id == now.active)
            .enabled(now.locked != Some(id))
            .on_press(move |()| {
                log.borrow_mut().push(id.to_string());
                if lock {
                    rows.write().locked = Some(id);
                } else {
                    rows.write().active = id;
                }
            })
    });
    Sidebar::new("설정")
        .size(SidebarSize::Md)
        .groups([SidebarGroup::new(items)])
}

struct Desk {
    test: TestingRunner,
    rows: State<Rows>,
    log: Log,
    scale: f64,
}

impl Desk {
    fn new(count: usize, scale: f64) -> Self {
        let log = Log::default();
        let given = log.clone();
        let (test, rows) = TestingRunner::new(
            app,
            (300. * scale as f32, 200. * scale as f32).into(),
            |runner| {
                runner.provide_root_context(|| -> &'static Theme { theme(Tone::App, Mode::Light) });
                runner.provide_root_context(|| given);
                runner.provide_root_context(|| {
                    State::create(Rows {
                        ids: (0..count).collect(),
                        active: 0,
                        locked: None,
                        lock_on_press: false,
                    })
                })
            },
            scale,
        );
        let mut desk = Self {
            test,
            rows,
            log,
            scale,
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

    fn change(&mut self, change: impl FnOnce(&mut Rows)) {
        let mut rows = self.rows;
        self.test.run_in(|| change(&mut rows.write()));
        self.settle();
    }

    fn slots(&self, slot: &str) -> Vec<TestingNode> {
        self.test.find_many(|node, element| {
            (element.accessibility().builder.class_name() == Some(slot)).then_some(node)
        })
    }

    /// 논리 픽셀로 `(위, 아래)`.
    fn row(&self, index: usize) -> (f32, f32) {
        let area = self.slots("sidebar-menu-button")[index].layout().area;
        let scale = self.scale as f32;
        (area.min_y() / scale, area.max_y() / scale)
    }

    fn focused(&self) -> Option<usize> {
        self.slots("sidebar-menu-button").iter().position(|node| {
            let id = node.element().accessibility().a11y_id;
            self.test
                .run_in(|| id.is_some_and(|id: AccessibilityId| id.is_focused()))
        })
    }

    fn send(&mut self, name: KeyboardEventName, key: Key, modifiers: Modifiers) {
        self.test.send_event(PlatformEvent::Keyboard {
            name,
            key,
            code: Code::Unidentified,
            modifiers,
        });
        self.settle();
    }

    fn down(&mut self, key: Key) {
        self.send(KeyboardEventName::KeyDown, key, Modifiers::empty());
    }

    fn up(&mut self, key: Key) {
        self.send(KeyboardEventName::KeyUp, key, Modifiers::empty());
    }

    fn tab(&mut self, times: usize) {
        for _ in 0..times {
            self.down(Key::Named(NamedKey::Tab));
            self.up(Key::Named(NamedKey::Tab));
        }
    }

    fn click(&mut self, index: usize) {
        let center = self.slots("sidebar-menu-button")[index]
            .layout()
            .visible_area()
            .center();
        self.test
            .click_cursor((f64::from(center.x), f64::from(center.y)));
        self.settle();
    }

    fn current(&self) -> Vec<bool> {
        let page = Some(AriaCurrent::Page);
        self.slots("sidebar-menu-button")
            .iter()
            .map(|node| node.element().accessibility().builder.aria_current() == page)
            .collect()
    }
}

fn space() -> Key {
    Key::Character(" ".into())
}

fn enter() -> Key {
    Key::Named(NamedKey::Enter)
}

#[test]
fn a_press_picks_the_row_and_says_where_we_are() {
    let mut desk = Desk::new(3, 1.);
    assert_eq!(desk.current(), [true, false, false]);
    desk.click(1);
    assert_eq!(desk.log.take(), ["1"]);
    assert_eq!(desk.current(), [false, true, false]);
    assert_eq!(desk.focused(), Some(1), "누른 행이 포커스를 갖는다");
    desk.tab(1);
    desk.down(enter());
    desk.up(enter());
    assert_eq!(desk.log.take(), ["2"]);
}

#[test]
fn a_held_space_presses_once_even_when_shift_is_released() {
    let mut desk = Desk::new(2, 1.);
    desk.tab(1);
    desk.down(space());
    desk.up(Key::Named(NamedKey::Shift));
    desk.down(space());
    assert_eq!(desk.log.take(), [""; 0], "빈칸은 뗄 때 누른다");
    desk.up(space());
    assert_eq!(desk.log.take(), ["0"]);
    desk.down(space());
    desk.up(space());
    assert_eq!(desk.log.take(), ["0"]);
    // 브라우저의 Enter는 누른 채 두면 되풀이된다.
    desk.down(enter());
    desk.down(enter());
    assert_eq!(desk.log.take(), ["0", "0"]);
}

#[test]
fn a_locked_row_is_passed_over() {
    let mut desk = Desk::new(3, 1.);
    desk.change(|rows| rows.locked = Some(1));
    desk.click(1);
    assert_eq!(desk.log.take(), [""; 0]);
    desk.tab(2);
    assert_eq!(desk.focused(), Some(2));
}

#[test]
fn a_row_locked_by_its_own_press_stops_there() {
    let mut desk = Desk::new(3, 1.);
    desk.change(|rows| rows.lock_on_press = true);
    desk.tab(1);
    desk.down(enter());
    desk.down(enter());
    desk.up(enter());
    assert_eq!(desk.log.take(), ["0"], "잠긴 뒤의 반복은 듣지 않는다");
    desk.tab(1);
    assert_eq!(desk.focused(), Some(1), "잠긴 자리의 다음으로 간다");
}

#[test]
fn a_middle_row_that_locked_itself_passes_tab_on() {
    let mut desk = Desk::new(3, 1.);
    desk.change(|rows| rows.lock_on_press = true);
    desk.tab(2);
    desk.down(space());
    desk.up(space());
    assert_eq!(desk.log.take(), ["1"]);
    desk.tab(1);
    assert_eq!(desk.focused(), Some(2));
}

#[test]
fn a_space_whose_key_up_went_elsewhere_is_forgotten() {
    let mut desk = Desk::new(3, 1.);
    desk.tab(1);
    desk.down(space());
    // 누른 채 다른 행으로 간다. 처음 행도 새 행도 눌리지 않는다.
    desk.tab(1);
    desk.down(space());
    desk.up(space());
    assert_eq!(desk.log.take(), [""; 0]);
    desk.down(space());
    desk.up(space());
    assert_eq!(desk.log.take(), ["1"]);
}

#[test]
fn enter_with_a_command_key_does_not_press() {
    let mut desk = Desk::new(2, 1.);
    desk.tab(1);
    for modifiers in [Modifiers::CONTROL, Modifiers::ALT, Modifiers::META] {
        desk.send(KeyboardEventName::KeyDown, enter(), modifiers);
        desk.up(enter());
    }
    assert_eq!(desk.log.take(), [""; 0]);
}

/// 창을 바꾸는 Tab이나 key up을 놓친 Tab 뒤에도 휠은 되돌려지지 않는다.
#[test]
fn the_wheel_is_not_undone_after_a_lost_key_up() {
    for modifiers in [Modifiers::empty(), Modifiers::ALT] {
        let mut desk = Desk::new(12, 1.);
        desk.tab(1);
        desk.send(
            KeyboardEventName::KeyDown,
            Key::Named(NamedKey::Tab),
            modifiers,
        );
        let top = desk.row(0).0;
        desk.test.scroll((100., 100.), (0., -50.));
        desk.settle();
        let moved = top - desk.row(0).0;
        assert!(moved > 0., "{modifiers:?}: {moved}");
        desk.test.scroll((100., 100.), (0., -50.));
        desk.settle();
        assert!(top - desk.row(0).0 > moved, "{modifiers:?}");
    }
}

#[test]
fn focus_stays_on_its_row_when_the_list_changes() {
    let mut desk = Desk::new(3, 1.);
    desk.tab(2);
    assert_eq!(desk.focused(), Some(1));
    desk.change(|rows| rows.ids.insert(0, 9));
    assert_eq!(desk.focused(), Some(2), "앞에 행이 끼어들어도 행 1에 있다");
}

#[test]
fn tab_brings_a_hidden_row_into_view() {
    for scale in [1., 2.] {
        let mut desk = Desk::new(12, scale);
        assert!(desk.row(9).0 > 200., "처음에는 가려져 있다");
        desk.tab(10);
        // 행 5는 걸쳐서 아래 끝으로, 행 6은 다 가려져서 가운데로, 행 9는 다시 걸쳐서 아래 끝으로 간다.
        assert_eq!(desk.row(9), (168., 200.), "{scale}배");
        for _ in 0..9 {
            desk.send(
                KeyboardEventName::KeyDown,
                Key::Named(NamedKey::Tab),
                Modifiers::SHIFT,
            );
            desk.up(Key::Named(NamedKey::Tab));
        }
        assert_eq!(desk.focused(), Some(0));
        assert_eq!(desk.row(0).0, 0.);
    }
}

#[test]
fn arrows_scroll_and_leave_the_focus() {
    let mut desk = Desk::new(12, 1.);
    desk.tab(1);
    let top = desk.row(0).0;
    desk.down(Key::Named(NamedKey::ArrowDown));
    assert_eq!(top - desk.row(0).0, 40.);
    desk.down(Key::Named(NamedKey::End));
    assert_eq!(desk.row(11).1, 192., "아래 여백 8까지 간다");
    desk.down(Key::Named(NamedKey::Home));
    assert_eq!(desk.row(0).0, top);
    assert_eq!(desk.focused(), Some(0));
    assert_eq!(desk.log.take(), [""; 0]);
}
