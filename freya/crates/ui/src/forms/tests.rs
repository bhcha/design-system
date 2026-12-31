//! 창 없는 실제 Freya 렌더러에서 키 이동, 변경 요청과 접근성 상태를 본다.
use super::*;
use freya_testing::{TestingNode, prelude::*};
use std::collections::HashMap;
use tokens::{Mode, Tone, test_fonts::UNPACKED, theme};

struct Scene(TestingRunner);
impl Scene {
    fn new(view: impl Fn() -> Element + 'static) -> Self {
        let (mut runner, ()) = TestingRunner::new(
            move || rect().expanded().padding(space(4.)).child(view()),
            (720., 480.).into(),
            move |context| {
                context.provide_root_context(|| crate::still::Still);
                context
                    .provide_root_context(|| -> &'static Theme { theme(Tone::Base, Mode::Light) });
            },
            1.,
        );
        for (family, bytes) in UNPACKED.iter() {
            runner.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        let mut scene = Self(runner);
        scene.settle();
        scene
    }
    fn demo(item: &'static str) -> Self {
        Self::new(move || demo(item).unwrap())
    }
    fn settle(&mut self) {
        for _ in 0..6 {
            self.0.handle_events_immediately();
            self.0.sync_and_update();
        }
    }
    fn press(&mut self, key: Key) {
        self.modified(key, Modifiers::empty());
    }
    fn modified(&mut self, key: Key, modifiers: Modifiers) {
        for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
            self.0.send_event(PlatformEvent::Keyboard {
                name,
                key: key.clone(),
                code: Code::Unidentified,
                modifiers,
            });
            self.settle();
        }
    }
    fn named(&mut self, key: NamedKey) {
        self.press(Key::Named(key));
    }
    fn node(&self, name: &str, index: usize) -> TestingNode {
        self.0
            .find_many(|node, el| {
                (el.accessibility().builder.class_name() == Some(name)).then_some(node)
            })
            .into_iter()
            .nth(index)
            .unwrap_or_else(|| panic!("{name} #{index}"))
    }
    fn click(&mut self, name: &str, index: usize) {
        let point = self.node(name, index).layout().visible_area().center();
        for name in [
            MouseEventName::MouseMove,
            MouseEventName::MouseDown,
            MouseEventName::MouseUp,
        ] {
            self.0.send_event(PlatformEvent::Mouse {
                name,
                cursor: (point.x as f64, point.y as f64).into(),
                button: Some(MouseButton::Left),
            });
            self.settle();
        }
    }
    fn a11y(&self, name: &str, index: usize) -> accesskit::Node {
        self.node(name, index)
            .element()
            .accessibility()
            .builder
            .clone()
    }
}

#[test]
fn checkbox_mixed_read_only_and_disabled() {
    let mut scene = Scene::new(|| {
        rect()
            .child(super::choice::Checkbox::default().label("변경"))
            .child(
                super::choice::Checkbox::default()
                    .label("부분")
                    .indeterminate(true),
            )
            .child(
                super::choice::Checkbox::default()
                    .label("비활성")
                    .enabled(false),
            )
            .child(
                super::choice::Checkbox::default()
                    .label("읽기 전용")
                    .read_only(true),
            )
            .into_element()
    });
    scene.named(NamedKey::Tab);
    scene.press(Key::Character(" ".into()));
    assert_eq!(scene.a11y("checkbox", 0).toggled(), Some(Toggled::True));
    scene.click("checkbox", 0);
    assert_eq!(scene.a11y("checkbox", 0).toggled(), Some(Toggled::False));
    scene.click("checkbox", 1);
    assert_eq!(scene.a11y("checkbox", 1).toggled(), Some(Toggled::Mixed));
    scene.click("checkbox", 2);
    assert!(scene.a11y("checkbox", 2).is_disabled());
    scene.click("checkbox", 3);
    scene.press(Key::Character(" ".into()));
    assert!(scene.a11y("checkbox", 3).is_read_only());
    assert_eq!(scene.a11y("checkbox", 3).toggled(), Some(Toggled::False));
}

#[test]
fn otp_and_secret_are_distinct_inputs() {
    let mut otp = Scene::demo("input-otp");
    otp.named(NamedKey::Tab);
    otp.press(Key::Character("1234-56".into()));
    assert_eq!(otp.a11y("input-otp", 0).value(), Some("123456"));
    otp.named(NamedKey::Backspace);
    assert_eq!(otp.a11y("input-otp", 0).value(), Some("12345"));
    drop(otp);
    let mut secret = Scene::demo("secret-input");
    secret.named(NamedKey::Tab);
    secret.press(Key::Character("일반 글자".into()));
    let node = secret.a11y("secret-input-control", 0);
    assert_eq!(node.role(), Role::PasswordInput);
    assert!(node.value().is_none());
    assert!(
        node.description()
            .unwrap()
            .contains("직접 입력할 수 없습니다")
    );
}

#[test]
fn radio_arrows_skip_unavailable_and_wrap() {
    let mut scene = Scene::demo("radio-list");
    scene.named(NamedKey::Tab);
    scene.named(NamedKey::ArrowDown);
    assert_eq!(
        scene.a11y("radio-list-row", 2).toggled(),
        Some(Toggled::True)
    );
    scene.named(NamedKey::ArrowDown);
    assert_eq!(
        scene.a11y("radio-list-row", 0).toggled(),
        Some(Toggled::True)
    );
    assert_eq!(
        scene.a11y("radio-list-row", 3).toggled(),
        Some(Toggled::False)
    );
}

#[test]
fn slider_has_independent_named_thumbs() {
    let mut scene = Scene::demo("slider");
    scene.named(NamedKey::Tab);
    scene.named(NamedKey::ArrowRight);
    assert_eq!(scene.a11y("slider-thumb", 0).numeric_value(), Some(61.));
    scene.named(NamedKey::Tab);
    scene.named(NamedKey::ArrowRight);
    assert_eq!(scene.a11y("slider-thumb", 1).numeric_value(), Some(21.));
    scene.named(NamedKey::Tab);
    scene.named(NamedKey::End);
    assert_eq!(scene.a11y("slider-thumb", 2).numeric_value(), Some(100.));
    assert_ne!(
        scene.a11y("slider-thumb", 1).label(),
        scene.a11y("slider-thumb", 2).label()
    );
    assert!(scene.a11y("slider-thumb", 3).is_disabled());
}

#[test]
fn calendar_has_six_weeks_and_calendar_selection_changes() {
    let mut scene = Scene::demo("calendar");
    let last = scene.a11y("calendar-day-button", 41);
    assert_eq!(last.role(), Role::Button);
    scene.click("calendar-day-button", 14);
    assert_eq!(
        scene.a11y("calendar-day-button", 14).is_selected(),
        Some(true)
    );
    scene.named(NamedKey::ArrowRight);
    scene.named(NamedKey::Enter);
    assert_eq!(
        scene.a11y("calendar-day-button", 15).is_selected(),
        Some(true)
    );
}

#[test]
fn typing_and_formatting_preserve_unicode_boundaries() {
    let observed = std::rc::Rc::new(std::cell::Cell::new(None));
    let spy = observed.clone();
    let mut scene = Scene::new(move || {
        let value = use_state(String::new);
        spy.set(Some(value));
        RichTextEditor {
            value,
            label: "리뷰 노트".into(),
            selection: None,
            enabled: true,
        }
        .into_element()
    });
    scene.0.render_to_surface();
    let editor = scene.node("input-group-textarea", 0);
    assert!(editor.layout().visible_area().width() > space(20.));
    scene.click("input-group-textarea", 0);
    scene.press(Key::Character("달🌙빛".into()));
    scene.modified(Key::Named(NamedKey::ArrowLeft), Modifiers::SHIFT);
    scene.modified(Key::Named(NamedKey::ArrowLeft), Modifiers::SHIFT);
    scene.modified(Key::Character("b".into()), Modifiers::ctrl_or_meta());
    let actual = scene.0.run_in(|| observed.get().unwrap().read().clone());
    assert_eq!(actual, "달**🌙빛**");
    scene.0.render_to_surface();
}

#[test]
fn combo_filters_with_keyboard_and_closes_after_single_selection() {
    let mut scene = Scene::demo("combobox");
    scene.named(NamedKey::Tab);
    scene.press(Key::Character("관".into()));
    assert_eq!(scene.a11y("combobox", 0).is_expanded(), Some(true));
    scene.named(NamedKey::ArrowDown);
    scene.named(NamedKey::Enter);
    assert_eq!(scene.a11y("combobox", 0).is_expanded(), Some(false));
    assert_eq!(
        scene.a11y("input-group-control", 0).placeholder(),
        Some("전시관")
    );
}
