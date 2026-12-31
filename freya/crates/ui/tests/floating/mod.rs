//! 떠 있는 것(고르기 칸, 메뉴, 대화상자)을 창 없이 다루는 도구.
#![allow(dead_code)]
use std::{cell::RefCell, rc::Rc};

use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::{Mode, Theme, Tone, theme};

/// 불린 콜백.
pub type Log = Rc<RefCell<Vec<String>>>;

pub const NONE: Modifiers = Modifiers::empty();

pub struct Desk {
    pub test: TestingRunner,
    log: Log,
}

impl Desk {
    /// `app`은 뿌리 context에서 `&'static Theme`와 `Log`를 받는다.
    pub fn new(app: fn() -> Element, tone: Tone) -> Self {
        let log = Log::default();
        let given = log.clone();
        let (test, ()) = TestingRunner::new(
            app,
            (640., 400.).into(),
            move |runner| {
                runner.run_in(follow_keyboard_like_a_window);
                runner.provide_root_context(|| -> &'static Theme { theme(tone, Mode::Light) });
                runner.provide_root_context(|| given);
            },
            1.,
        );
        let mut desk = Self { test, log };
        desk.settle();
        desk
    }

    pub fn settle(&mut self) {
        for _ in 0..8 {
            self.test.handle_events_immediately();
            self.test.sync_and_update();
        }
    }

    fn key(&mut self, name: KeyboardEventName, key: Key, modifiers: Modifiers) {
        self.test.send_event(PlatformEvent::Keyboard {
            name,
            key,
            code: Code::Unidentified,
            modifiers,
        });
        self.settle();
    }

    pub fn down(&mut self, key: Key, modifiers: Modifiers) {
        self.key(KeyboardEventName::KeyDown, key, modifiers);
    }

    pub fn up(&mut self, key: Key) {
        self.key(KeyboardEventName::KeyUp, key, NONE);
    }

    pub fn press(&mut self, key: NamedKey) {
        self.press_with(Key::Named(key), NONE);
    }

    pub fn press_with(&mut self, key: Key, modifiers: Modifiers) {
        self.down(key.clone(), modifiers);
        self.up(key);
    }

    pub fn mouse(&mut self, name: MouseEventName, at: (f64, f64), button: MouseButton) {
        // 실제 창은 마우스 단추가 움직이면 키보드 모드를 푼다.
        if name != MouseEventName::MouseMove {
            self.test.run_in(|| {
                let mut mode = Platform::get().current_window().navigation_mode;
                mode.set_if_modified(NavigationMode::NotKeyboard);
            });
        }
        self.test.send_event(PlatformEvent::Mouse {
            name,
            cursor: at.into(),
            button: Some(button),
        });
        self.settle();
    }

    pub fn click_at(&mut self, at: (f64, f64)) {
        for name in [
            MouseEventName::MouseMove,
            MouseEventName::MouseDown,
            MouseEventName::MouseUp,
        ] {
            self.mouse(name, at, MouseButton::Left);
        }
    }

    pub fn wheel(&mut self, at: (f64, f64), by: f64) {
        self.test.scroll(at, (0., by));
        self.settle();
    }

    pub fn center(&self, slot: &str, index: usize) -> (f64, f64) {
        let center = self.area(slot, index).expect("조각이 없다").center();
        (f64::from(center.x), f64::from(center.y))
    }

    pub fn click(&mut self, slot: &str, index: usize) {
        self.click_at(self.center(slot, index));
    }

    pub fn hover(&mut self, slot: &str, index: usize) {
        let at = self.center(slot, index);
        self.mouse(MouseEventName::MouseMove, at, MouseButton::Left);
    }

    /// 같은 이름의 조각들. 화면 차례다.
    fn all(&self, slot: &str) -> Vec<(Area, Option<AccessibilityId>)> {
        self.test.find_many(|node, element| {
            let accessibility = element.accessibility();
            (accessibility.builder.class_name() == Some(slot))
                .then(|| (node.layout().visible_area(), accessibility.a11y_id))
        })
    }

    pub fn area(&self, slot: &str, index: usize) -> Option<Area> {
        self.all(slot).get(index).map(|(area, _)| *area)
    }

    pub fn shown(&self, slot: &str) -> bool {
        self.area(slot, 0).is_some()
    }

    /// 포커스된 조각의 `이름#차례`. 글 칸은 접근성 이름을 쓴다. 이름 없는 것이면 "?", 아무것도 아니면 "root".
    pub fn focused(&self) -> String {
        let id = self.test.run_in(|| {
            *Platform::get()
                .current_window()
                .focused_accessibility_id
                .peek()
        });
        let name = self.test.find(|_, element| {
            let accessibility = element.accessibility();
            (accessibility.a11y_id == Some(id)).then(|| {
                let node = &accessibility.builder;
                let name = node.class_name().or(node.label());
                name.unwrap_or("?").to_string()
            })
        });
        let Some(name) = name else {
            return "root".into();
        };
        let index = self.all(&name).iter().position(|(_, own)| *own == Some(id));
        format!("{name}#{}", index.unwrap_or(0))
    }

    pub fn keyboard_mode(&self) -> bool {
        let mode = self
            .test
            .run_in(|| *Platform::get().current_window().navigation_mode.peek());
        mode == NavigationMode::Keyboard
    }

    /// 지금까지 불린 콜백. 읽으면 비운다.
    pub fn log(&self) -> Vec<String> {
        self.log.take()
    }
}

/// 실제 창처럼 Tab이나 묶음 안 이동으로 포커스를 옮기면 키보드 모드로 바꾼다. 시험 틀은 이 일을 하지 않는다.
/// `crates/compare/src/capture.rs`의 같은 이름과 같다.
fn follow_keyboard_like_a_window() {
    let platform = Platform::get();
    let window = platform.current_window();
    let send = window.sender.clone();
    let mode = window.navigation_mode;
    platform.register_window(PlatformWindow {
        sender: Rc::new(move |event| {
            if let UserEvent::FocusAccessibilityNode(
                AccessibilityFocusStrategy::Forward(_) | AccessibilityFocusStrategy::Backward(_),
            ) = &event
            {
                let mut mode = mode;
                mode.set_if_modified(NavigationMode::Keyboard);
            }
            send(event);
        }),
        ..window
    });
}

pub fn space() -> Key {
    Key::Character(" ".into())
}
