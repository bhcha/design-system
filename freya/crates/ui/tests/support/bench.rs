//! 조각 몇 개를 창 없이 놓고 키, 포인터, 조합을 넣는 도구. 버튼, 입력칸, 스위치의 시험이 쓴다.
#![allow(dead_code)]
use std::{cell::RefCell, collections::HashMap, rc::Rc};

use freya::prelude::*;
use freya_testing::{TestingNode, prelude::*};
use tokens::{Mode, Theme, Tone, test_fonts::UNPACKED, theme};
use ui::accesskit;

pub const NONE: Modifiers = Modifiers::empty();

/// 불린 콜백. 장면은 `use_consume::<Log>()`으로 받는다.
#[derive(Clone, Default)]
pub struct Log(Rc<RefCell<Vec<String>>>);

impl Log {
    pub fn log(&self, entry: impl Into<String>) {
        self.0.borrow_mut().push(entry.into());
    }
}

pub struct Bench {
    pub test: TestingRunner,
    log: Log,
}

impl Bench {
    pub fn new(tone: Tone, view: fn() -> Element) -> Self {
        let log = Log::default();
        let given = log.clone();
        let (mut test, ()) = TestingRunner::new(
            move || rect().expanded().padding(16.).spacing(8.).child(view()),
            (300., 300.).into(),
            move |runner| {
                runner.provide_root_context(|| -> &'static Theme { theme(tone, Mode::Light) });
                runner.provide_root_context(|| given);
            },
            1.,
        );
        for (family, bytes) in UNPACKED.iter() {
            test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        let mut bench = Self { test, log };
        bench.settle();
        bench
    }

    pub fn settle(&mut self) {
        for _ in 0..6 {
            self.test.handle_events_immediately();
            self.test.sync_and_update();
        }
    }

    pub fn send(&mut self, event: PlatformEvent) {
        self.test.send_event(event);
        self.settle();
    }

    fn key(&mut self, name: KeyboardEventName, key: Key, modifiers: Modifiers) {
        self.send(PlatformEvent::Keyboard {
            name,
            key,
            code: Code::Unidentified,
            modifiers,
        });
    }

    pub fn down(&mut self, key: Key, modifiers: Modifiers) {
        self.key(KeyboardEventName::KeyDown, key, modifiers);
    }

    pub fn up(&mut self, key: Key) {
        self.key(KeyboardEventName::KeyUp, key, NONE);
    }

    pub fn press(&mut self, key: Key, modifiers: Modifiers) {
        self.down(key.clone(), modifiers);
        self.up(key);
    }

    pub fn tab(&mut self) {
        self.press(Key::Named(NamedKey::Tab), NONE);
    }

    pub fn back(&mut self) {
        self.press(Key::Named(NamedKey::Tab), Modifiers::SHIFT);
    }

    pub fn write(&mut self, text: &str) {
        self.down(Key::Character(text.into()), NONE);
    }

    pub fn preedit(&mut self, text: &str) {
        self.send(PlatformEvent::ImePreedit {
            name: ImeEventName::Preedit,
            text: text.into(),
            cursor: Some((text.len(), text.len())),
        });
    }

    /// winit의 차례다. 빈 조합 글이 먼저 오고 확정 글이 글자 키로 온다.
    pub fn commit(&mut self, text: &str) {
        self.preedit("");
        self.write(text);
    }

    pub fn mouse(&mut self, name: MouseEventName, at: (f64, f64)) {
        self.send(PlatformEvent::Mouse {
            name,
            cursor: at.into(),
            button: Some(MouseButton::Left),
        });
    }

    pub fn click_at(&mut self, at: (f64, f64)) {
        for name in [
            MouseEventName::MouseMove,
            MouseEventName::MouseDown,
            MouseEventName::MouseUp,
        ] {
            self.mouse(name, at);
        }
    }

    pub fn center(&self, slot: &str, index: usize) -> (f64, f64) {
        let center = self.area(slot, index).center();
        (f64::from(center.x), f64::from(center.y))
    }

    pub fn click(&mut self, slot: &str, index: usize) {
        self.click_at(self.center(slot, index));
    }

    pub fn node(&self, slot: &str, index: usize) -> TestingNode {
        self.test
            .find_many(|node, element| {
                (element.accessibility().builder.class_name() == Some(slot)).then_some(node)
            })
            .into_iter()
            .nth(index)
            .unwrap_or_else(|| panic!("조각이 없다: {slot}#{index}"))
    }

    pub fn area(&self, slot: &str, index: usize) -> Area {
        self.node(slot, index).layout().visible_area()
    }

    /// OS로 가는 접근성 노드의 재료. 요소에 적은 값이다.
    pub fn a11y(&self, slot: &str, index: usize) -> accesskit::Node {
        self.node(slot, index)
            .element()
            .accessibility()
            .builder
            .clone()
    }

    /// 조각이나 그 안의 것이 포커스를 가졌는가.
    pub fn focused(&self, slot: &str, index: usize) -> bool {
        let now = self.test.run_in(|| {
            *Platform::get()
                .current_window()
                .focused_accessibility_id
                .peek()
        });
        holds(&self.node(slot, index), now)
    }

    /// 지금까지 불린 콜백. 읽으면 비운다.
    pub fn log(&self) -> Vec<String> {
        self.log.0.take()
    }
}

fn holds(node: &TestingNode, id: AccessibilityId) -> bool {
    node.element().accessibility().a11y_id == Some(id)
        || node.children().iter().any(|child| holds(child, id))
}
