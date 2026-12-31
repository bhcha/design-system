//! 채팅 입력칸을 창 없이 띄우고 키와 조합을 넣는 도구.
#![allow(dead_code)]
use std::{cell::RefCell, collections::HashMap, rc::Rc};

use freya::prelude::*;
use freya_testing::{TestingNode, prelude::*};
use tokens::{Mode, Theme, Tone, test_fonts::UNPACKED, theme};
use ui::{
    button::{Button, ButtonSize},
    chat_composer::{ChatComposer, ComposerLayout, ComposerStatus},
};

#[derive(Clone)]
pub struct Setup {
    pub tone: Tone,
    pub scale: f64,
    pub value: String,
    pub layout: ComposerLayout,
    pub status: ComposerStatus,
    pub stop: bool,
    pub send_blocked: bool,
    /// 보내면 값을 비운다.
    pub clear: bool,
}

impl Default for Setup {
    fn default() -> Self {
        Self {
            tone: Tone::App,
            scale: 1.,
            value: String::new(),
            layout: ComposerLayout::Stacked,
            status: ComposerStatus::Idle,
            stop: false,
            send_blocked: false,
            clear: false,
        }
    }
}

type Log = Rc<RefCell<Vec<String>>>;

fn app() -> impl IntoElement {
    let setup = use_consume::<Setup>();
    let log = use_consume::<Log>();
    let mut value = use_consume::<State<String>>();
    let status = use_consume::<State<ComposerStatus>>();
    let stops = log.clone();
    let clear = setup.clear;
    rect()
        .expanded()
        .padding(16.)
        .child(
            ChatComposer::new(value)
                .label("메시지 입력")
                .placeholder("메시지를 적어 보세요")
                .layout(setup.layout)
                .status(status())
                .send_blocked(setup.send_blocked)
                .actions([Button::new()
                    .size(ButtonSize::Sm)
                    .label("첨부")
                    .slot("action")])
                .on_submit(move |text: String| {
                    log.borrow_mut().push(format!("submit:{text}"));
                    if clear {
                        value.set(String::new());
                    }
                })
                .maybe_stop(
                    setup
                        .stop
                        .then_some(move |()| stops.borrow_mut().push("stop".into())),
                ),
        )
        .child(rect().width(Size::px(20.)).height(Size::px(20.)))
}

trait MaybeStop {
    fn maybe_stop(self, stop: Option<impl FnMut(()) + 'static>) -> Self;
}

impl MaybeStop for ChatComposer {
    fn maybe_stop(self, stop: Option<impl FnMut(()) + 'static>) -> Self {
        match stop {
            Some(stop) => self.on_stop(stop),
            None => self,
        }
    }
}

pub struct Desk {
    pub test: TestingRunner,
    pub value: State<String>,
    pub status: State<ComposerStatus>,
    log: Log,
    scale: f64,
}

impl Desk {
    pub fn new(setup: Setup) -> Self {
        let log = Log::default();
        let scale = setup.scale;
        let given = log.clone();
        let (test, (value, status)) = TestingRunner::new(
            app,
            (500. * scale as f32, 400. * scale as f32).into(),
            move |runner| {
                let tone = setup.tone;
                runner.provide_root_context(|| -> &'static Theme { theme(tone, Mode::Light) });
                runner.provide_root_context(|| given);
                let value = setup.value.clone();
                let value = runner.provide_root_context(|| State::create(value));
                let status = setup.status;
                let status = runner.provide_root_context(|| State::create(status));
                runner.provide_root_context(|| setup);
                (value, status)
            },
            scale,
        );
        let mut desk = Self {
            test,
            value,
            status,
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

    /// 글 칸을 눌러 포커스를 준 무대.
    pub fn focused(setup: Setup) -> Self {
        let mut desk = Self::new(setup);
        desk.click("input-group-control");
        assert!(desk.focused_slot("input-group-control"));
        desk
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

    pub fn down(&mut self, key: NamedKey, modifiers: Modifiers) {
        self.key(KeyboardEventName::KeyDown, Key::Named(key), modifiers);
    }

    pub fn up(&mut self, key: NamedKey) {
        self.key(
            KeyboardEventName::KeyUp,
            Key::Named(key),
            Modifiers::empty(),
        );
    }

    pub fn press(&mut self, key: NamedKey, modifiers: Modifiers) {
        self.down(key, modifiers);
        self.up(key);
    }

    pub fn letters(&mut self, text: &str, modifiers: Modifiers) {
        self.key(
            KeyboardEventName::KeyDown,
            Key::Character(text.into()),
            modifiers,
        );
    }

    pub fn write(&mut self, text: &str) {
        self.letters(text, Modifiers::empty());
    }

    /// 실제 자판의 글자 키. 확정 글과 달리 코드가 있다.
    pub fn typed(&mut self, text: &str, code: Code) {
        for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
            self.send(PlatformEvent::Keyboard {
                name,
                key: Key::Character(text.into()),
                code,
                modifiers: Modifiers::empty(),
            });
        }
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
            cursor: (at.0 * self.scale, at.1 * self.scale).into(),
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

    pub fn click(&mut self, slot: &str) {
        let center = self.area(slot).center();
        self.click_at((f64::from(center.x), f64::from(center.y)));
    }

    pub fn node(&self, slot: &str) -> TestingNode {
        self.test
            .find(|node, element| {
                (element.accessibility().builder.class_name() == Some(slot)).then_some(node)
            })
            .unwrap_or_else(|| panic!("조각이 없다: {slot}"))
    }

    /// 논리 픽셀의 상자.
    pub fn area(&self, slot: &str) -> Area {
        let scale = 1. / self.scale as f32;
        self.node(slot).layout().area.scale(scale, scale)
    }

    pub fn focused_slot(&self, slot: &str) -> bool {
        let element = self.node(slot).element();
        let id = element.accessibility().a11y_id;
        self.test
            .run_in(|| id.is_some_and(|id: AccessibilityId| id.is_focused()))
    }

    pub fn disabled(&self, slot: &str) -> bool {
        let element = self.node(slot).element();
        element.accessibility().builder.is_disabled()
    }

    /// 글 칸 문단의 글 조각과 밑줄이 있는지.
    pub fn spans(&self) -> Vec<(String, bool)> {
        self.paragraph()
            .spans
            .iter()
            .filter(|span| !span.text.is_empty())
            .map(|span| {
                let underline =
                    span.text_style_data.text_decoration == Some(TextDecoration::Underline);
                (span.text.to_string(), underline)
            })
            .collect()
    }

    pub fn paragraph(&self) -> freya::elements::paragraph::ParagraphElement {
        self.test
            .find(|_, element| Paragraph::try_downcast(element))
            .expect("글 칸의 문단이 없다")
    }

    /// 글 칸 문단의 상자. 스크롤하면 위로 올라간다.
    pub fn paragraph_area(&self) -> Area {
        let scale = 1. / self.scale as f32;
        self.test
            .find(|node, element| {
                Paragraph::try_downcast(element).map(|_| node.layout().area.scale(scale, scale))
            })
            .expect("글 칸의 문단이 없다")
    }

    pub fn value(&self) -> String {
        self.test.run_in(|| self.value.peek().clone())
    }

    /// 지금까지 불린 콜백. 읽으면 비운다.
    pub fn log(&self) -> Vec<String> {
        self.log.take()
    }

    pub fn announced(&self) -> String {
        let element = self.node("chat-composer-status").element();
        let label = element.accessibility().builder.label().map(String::from);
        label.unwrap_or_default()
    }
}
