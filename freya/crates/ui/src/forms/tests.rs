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
    fn focused(&self, name: &str, index: usize) -> bool {
        let id = self.node(name, index).element().accessibility().a11y_id;
        self.0
            .run_in(|| id.is_some_and(|id: AccessibilityId| id.is_focused()))
    }
}

#[test]
fn icon_actions_meet_touch_target() {
    let scene = Scene::demo("icon-button");
    let target = theme(Tone::Base, Mode::Light).control.touch;
    for slot in ["icon-button", "button-link"] {
        let area = scene.node(slot, 0).layout().area;
        assert_eq!(area.width(), target);
        assert_eq!(area.height(), target);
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
fn slider_large_step_and_spoken_value_keep_numeric_value() {
    let mut scene = Scene::new(|| {
        let mut seconds = use_state(|| 0.);
        Slider::single("재생 위치", seconds(), move |n| seconds.set(n))
            .with_large_step(5.)
            .with_value_text(format!("00:{:02} / 01:40", seconds() as i32))
            .into_element()
    });
    scene.named(NamedKey::Tab);
    scene.named(NamedKey::ArrowRight);
    assert_eq!(scene.a11y("slider-thumb", 0).numeric_value(), Some(1.));
    scene.named(NamedKey::PageUp);
    let thumb = scene.a11y("slider-thumb", 0);
    assert_eq!(thumb.numeric_value(), Some(6.));
    assert_eq!(thumb.value(), Some("00:06 / 01:40"));
    scene.modified(Key::Named(NamedKey::ArrowLeft), Modifiers::SHIFT);
    assert_eq!(scene.a11y("slider-thumb", 0).numeric_value(), Some(1.));
    scene.named(NamedKey::PageDown);
    assert_eq!(scene.a11y("slider-thumb", 0).numeric_value(), Some(0.));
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
    // 12월의 빈 두 칸(11월 29·30일)과 날짜 40개가 여섯 주를 채운다.
    let first = scene.a11y("calendar-day-button", 0);
    assert_eq!(first.label(), Some("2026년 12월 1일 화요일"));
    assert!(first.is_disabled());
    let last = scene.a11y("calendar-day-button", 39);
    assert_eq!(last.role(), Role::Button);
    assert_eq!(last.label(), Some("2027년 1월 9일 토요일"));
    scene.click("calendar-day-button", 12);
    assert_eq!(
        scene.a11y("calendar-day-button", 12).is_selected(),
        Some(true)
    );
    scene.named(NamedKey::ArrowRight);
    scene.named(NamedKey::Enter);
    assert_eq!(
        scene.a11y("calendar-day-button", 13).is_selected(),
        Some(true)
    );
}

fn date_picker(value: &'static str) -> DatePicker {
    DatePicker {
        label: "기한".into(),
        placeholder: "날짜 선택".into(),
        value: use_state(move || value.to_owned()),
        today: Date::new(2026, 12, 16).unwrap(),
        range: DateRange::default(),
        with_time: false,
        default_time: 540,
        minute_step: 15,
        clearable: true,
        read_only: false,
        enabled: true,
        on_change: None,
    }
}

#[test]
fn date_picker_uses_popover_ring_radius_and_shadow_layers() {
    for tone in [Tone::Base, Tone::App] {
        for mode in [Mode::Light, Mode::Dark] {
            let mut scene = Scene::new(move || {
                crate::scope::ThemeScope::new(mode)
                    .tone(tone)
                    .child(date_picker(""))
                    .into_element()
            });
            scene.click("button", 0);
            let node = scene.node("date-picker-content", 0);
            let element = node.element();
            let style = element.style();
            let t = theme(tone, mode);
            assert_eq!(style.borders, [crate::face::outline(t.color.border)]);
            assert_eq!(style.corner_radius, t.radius.container.into());
            let layers = t.shadow.popover.iter().copied().map(Shadow::from);
            assert_eq!(style.shadows, layers.collect::<Vec<_>>());
        }
    }
}

#[test]
fn date_picker_read_only_matches_outline_and_ghost_button_faces() {
    // 읽기 전용일 때만 달력 아이콘이 없어 같은 글자의 Button과 직접 비교할 수 있다.
    for variant in [ButtonVariant::Outline, ButtonVariant::Ghost] {
        let actual = Scene::new(move || {
            let picker = DatePicker {
                read_only: true,
                ..date_picker("2026-12-17")
            };
            if variant == ButtonVariant::Ghost {
                picker.variant(DatePickerVariant::Ghost).into_element()
            } else {
                picker.into_element()
            }
        })
        .0
        .render();
        let expected = Scene::new(move || {
            Button::new()
                .label("2026년 12월 17일 (목)")
                .variant(variant)
                .weight(Weight::Normal)
                .into_element()
        })
        .0
        .render();
        assert!(actual.as_bytes() == expected.as_bytes(), "{variant:?}");
    }
}

#[test]
fn date_picker_ghost_select_clear_and_escape_return_focus() {
    let mut scene = Scene::new(|| {
        date_picker("")
            .variant(DatePickerVariant::Ghost)
            .size(ButtonSize::Sm)
            .into_element()
    });
    assert_eq!(scene.a11y("button", 0).label(), Some("기한 날짜 선택"));
    assert_eq!(
        scene.a11y("button", 0).has_popup(),
        Some(accesskit::HasPopup::Dialog)
    );
    scene.named(NamedKey::Tab);
    scene.named(NamedKey::Enter);
    assert_eq!(scene.a11y("button", 0).is_expanded(), Some(true));
    scene.named(NamedKey::Escape);
    assert_eq!(scene.a11y("button", 0).is_expanded(), Some(false));
    assert!(scene.focused("button", 0));
    scene.named(NamedKey::Enter);
    scene.named(NamedKey::ArrowRight);
    scene.named(NamedKey::Enter);
    assert_eq!(
        scene.a11y("button", 0).label(),
        Some("기한 2026년 12월 17일 (목)")
    );
    assert!(scene.focused("button", 0));
    scene.click("button", 0);
    assert_eq!(scene.a11y("button", 3).label(), Some("지우기"));
    scene.click("button", 3);
    assert_eq!(scene.a11y("button", 0).label(), Some("기한 날짜 선택"));
    assert!(scene.focused("button", 0));
}

#[test]
fn date_picker_default_and_ghost_states() {
    let mut scene = Scene::new(|| {
        let ghost = |picker: DatePicker| {
            picker
                .variant(DatePickerVariant::Ghost)
                .size(ButtonSize::Sm)
        };
        rect()
            .child(date_picker(""))
            .child(ghost(date_picker("")).invalid(true))
            .child(ghost(DatePicker {
                enabled: false,
                ..date_picker("2026-12-18")
            }))
            .child(ghost(DatePicker {
                read_only: true,
                ..date_picker("2026-12-19")
            }))
            .into_element()
    });
    let control = &theme(Tone::Base, Mode::Light).control;
    assert_eq!(
        scene.node("button", 0).layout().area.height(),
        control.default
    );
    assert_eq!(scene.node("button", 1).layout().area.height(), control.sm);
    assert_eq!(scene.a11y("button", 0).invalid(), None);
    assert_eq!(scene.a11y("button", 1).invalid(), Some(Invalid::True));
    assert!(scene.a11y("button", 2).is_disabled());
    assert!(scene.a11y("button", 3).is_disabled());
    scene.named(NamedKey::Tab);
    scene.named(NamedKey::Tab);
    assert!(scene.focused("button", 1));
    scene.named(NamedKey::Tab);
    assert!(scene.focused("button", 3));
    scene.named(NamedKey::Enter);
    scene.click("button", 3);
    scene.click("button", 2);
    assert_eq!(scene.a11y("button", 2).is_expanded(), Some(false));
    assert_eq!(scene.a11y("button", 3).is_expanded(), None);
    assert_eq!(scene.a11y("button", 3).has_popup(), None);
    assert!(
        scene
            .0
            .find(
                |_, el| (el.accessibility().builder.class_name() == Some("date-picker-content"))
                    .then_some(())
            )
            .is_none()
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
    let group = scene.node("input-group", 0).layout().visible_area();
    let trigger = scene.node("combobox-trigger", 0).layout().visible_area();
    let gap = group.max_x() - trigger.max_x();
    let expected = line::HAIRLINE + space(2.8);
    assert!((gap - expected).abs() < 1. / line::STEPS, "{gap}");
    scene.named(NamedKey::Tab);
    scene.press(Key::Character("관".into()));
    assert_eq!(scene.a11y("combobox", 0).is_expanded(), Some(true));
    scene.named(NamedKey::ArrowDown);
    scene.named(NamedKey::Enter);
    assert_eq!(scene.a11y("combobox", 0).is_expanded(), Some(false));
    let value = scene.0.find(|_, el| {
        let run = Paragraph::try_downcast(el)?;
        (el.accessibility().builder.role() == Role::TextRun).then(|| {
            run.spans
                .iter()
                .map(|span| span.text.as_ref())
                .collect::<String>()
        })
    });
    assert_eq!(value.as_deref(), Some("전시관"));
    scene.named(NamedKey::ArrowDown);
    assert_eq!(scene.a11y("combobox-item", 3).label(), Some("야외 극장"));
}

#[test]
fn required_field_shows_the_marker_beside_the_title_and_replaces_the_hint_on_error() {
    let scene = Scene::new(|| {
        let mut field = FormField::new("코드", rect());
        field.required = true;
        field.hint = Some("여섯 자리 숫자".into());
        field.error = Some("코드를 입력하세요.".into());
        field.into_element()
    });
    let group = scene.a11y("field", 0);
    assert_eq!(group.label(), Some("코드 필수"));
    assert_eq!(group.description(), Some("코드를 입력하세요."));

    // 접근성 이름과 별개로 화면에도 제목과 필수 표시가 나란히 있어야 한다.
    let visible = |text: &str| {
        scene.0.find(|node, el| {
            (Label::try_downcast(el)?.text.as_ref() == text).then(|| node.layout().visible_area())
        })
    };
    let title = visible("코드").unwrap();
    let marker = visible("필수").unwrap();
    assert_eq!(marker.min_y(), title.min_y());
    assert_eq!(marker.min_x(), title.max_x() + space(2.));
    assert!(marker.width() > 0. && marker.height() > 0.);
    assert!(visible("여섯 자리 숫자").is_none());
    assert!(visible("코드를 입력하세요.").is_some());
}

#[test]
fn long_form_label_keeps_required_marker_in_view() {
    let scene = Scene::new(|| {
        let mut field = FormField::new(
            "공유하는 문서에 입력할 본인의 이름과 소속 부서를 포함한 정식 명칭을 적어주세요",
            rect(),
        );
        field.required = true;
        rect()
            .width(Size::px(space(72.)))
            .child(field)
            .into_element()
    });
    let marker = scene
        .0
        .find(|node, el| {
            (Label::try_downcast(el)?.text.as_ref() == "필수").then(|| node.layout().visible_area())
        })
        .unwrap();
    assert!(
        marker.width() > space(5.) && marker.max_x() <= space(4.) + space(72.),
        "{marker:?}"
    );
}

#[test]
fn google_sign_in_keeps_its_size_and_centers_loading_on_the_whole_button() {
    let scene = Scene::demo("google-sign-in-button");
    let normal = scene
        .node("google-sign-in-button", 0)
        .layout()
        .visible_area();
    let loading = scene
        .node("google-sign-in-button", 2)
        .layout()
        .visible_area();
    let spinner = scene.node("button-spinner", 0).layout().visible_area();
    assert_eq!(normal.size, loading.size);
    assert_eq!(spinner.center(), loading.center());
}
