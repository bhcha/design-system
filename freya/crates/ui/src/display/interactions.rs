//! 실제 표본과 같은 16 단위의 여백에 놓고 배치와 키 입력을 확인한다.
use super::*;
use freya_testing::{TestingNode, prelude::*};
use std::collections::{BTreeSet, HashMap};
use tokens::{Mode, Tone, test_fonts::UNPACKED, theme};

fn app() -> impl IntoElement {
    let id = use_consume::<String>();
    let t = use_consume::<&'static Theme>();
    slot(
        rect()
            .expanded()
            .padding(space(4.))
            .background(t.color.background),
        "display-stage",
    )
    .child(demo(&id).unwrap_or_else(|| panic!("표본 누락 {id}")))
}

fn settle(test: &mut TestingRunner) {
    for _ in 0..6 {
        test.handle_events_immediately();
        test.sync_and_update();
    }
}

fn mount(id: &str, mode: Mode, width: f32) -> TestingRunner {
    let (mut test, ()) = TestingRunner::new(
        app,
        (width, 480.).into(),
        |runner| {
            runner.provide_root_context(|| -> &'static Theme { theme(Tone::Base, mode) });
            runner.provide_root_context(|| crate::still::Still);
            runner.provide_root_context(|| id.to_string());
        },
        1.,
    );
    for (family, bytes) in UNPACKED.iter() {
        test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
    }
    settle(&mut test);
    test
}

fn key(test: &mut TestingRunner, key: NamedKey) {
    send_key(test, Key::Named(key));
}
fn send_key(test: &mut TestingRunner, key: Key) {
    for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
        test.send_event(PlatformEvent::Keyboard {
            name,
            key: key.clone(),
            code: Code::Unidentified,
            modifiers: Modifiers::empty(),
        });
        settle(test);
    }
}

fn role(test: &TestingRunner, role: Role) -> Vec<TestingNode> {
    test.find_many(|node, element| (element.accessibility().builder.role() == role).then_some(node))
}

#[test]
fn display_samples_are_visible_in_both_modes_and_narrow_windows() {
    let samples: BTreeSet<_> = include_str!("coverage.json")
        .lines()
        .filter_map(|line| {
            line.trim()
                .strip_prefix('"')?
                .split_once('/')
                .map(|(item, _)| item)
        })
        .collect();
    assert_eq!(samples.len(), 46);
    let mut failures = Vec::new();
    for item in samples {
        for (mode, width) in [(Mode::Light, 720.), (Mode::Dark, 320.)] {
            let mut test = mount(item, mode, width);
            let stage = test
                .find(|node, element| {
                    (element.accessibility().builder.class_name() == Some("display-stage"))
                        .then_some(node)
                })
                .unwrap();
            let children = stage.children();
            assert!(!children.is_empty(), "{item} {width}");
            for child in children {
                let area = child.layout().area;
                if area.is_empty()
                    || area.max_x() <= 0.
                    || area.max_y() <= 0.
                    || area.min_x() >= width
                    || area.min_y() >= 480.
                    || area.max_x() > width
                    || (width >= 720. && area.max_y() > 480.)
                {
                    failures.push(format!("{item} {width} {area:?}"));
                }
            }
            test.render_to_surface();
        }
    }
    assert!(failures.is_empty(), "{failures:#?}");
}

#[test]
fn listbox_arrows_change_focus_before_enter_selects() {
    let mut test = mount("data-grid-selectable", Mode::Light, 720.);
    let selected = |test: &TestingRunner| {
        role(test, Role::ListBoxOption)
            .iter()
            .position(|n| n.element().accessibility().builder.is_selected() == Some(true))
    };
    let focus = |test: &TestingRunner| {
        role(test, Role::ListBoxOption).iter().position(|n| {
            let id = n.element().accessibility().a11y_id.unwrap();
            test.run_in(|| id.is_focused())
        })
    };
    assert_eq!(selected(&test), Some(1));
    key(&mut test, NamedKey::Tab);
    assert_eq!(focus(&test), Some(1));
    key(&mut test, NamedKey::ArrowDown);
    assert_eq!(focus(&test), Some(2));
    assert_eq!(selected(&test), Some(1));
    key(&mut test, NamedKey::Enter);
    assert_eq!(selected(&test), Some(2));
    key(&mut test, NamedKey::Home);
    send_key(&mut test, Key::Character(" ".into()));
    assert_eq!(selected(&test), Some(0));
}

#[test]
fn waveform_supports_keyboard_seek_without_starting_playback() {
    let mut test = mount("audio-waveform", Mode::Dark, 720.);
    let number = |test: &TestingRunner| {
        role(test, Role::Slider)[0]
            .element()
            .accessibility()
            .builder
            .numeric_value()
            .unwrap()
    };
    assert_eq!(number(&test), 32.);
    key(&mut test, NamedKey::Tab);
    key(&mut test, NamedKey::Tab);
    for (name, expected) in [
        (NamedKey::ArrowRight, 33.),
        (NamedKey::PageDown, 23.),
        (NamedKey::End, 100.),
        (NamedKey::Home, 0.),
    ] {
        key(&mut test, name);
        assert_eq!(number(&test), expected);
    }
}

#[test]
fn selectable_grid_confirms_on_mouse_down() {
    let mut test = mount("data-grid-selectable", Mode::Light, 720.);
    let at = role(&test, Role::ListBoxOption)[2].layout().area.center();
    for name in [MouseEventName::MouseMove, MouseEventName::MouseDown] {
        test.send_event(PlatformEvent::Mouse {
            name,
            cursor: (f64::from(at.x), f64::from(at.y)).into(),
            button: Some(MouseButton::Left),
        });
        settle(&mut test);
    }
    assert_eq!(
        role(&test, Role::ListBoxOption)[2]
            .element()
            .accessibility()
            .builder
            .is_selected(),
        Some(true)
    );
}

fn sample_slot(test: &TestingRunner, name: &str) -> TestingNode {
    test.find(|node, element| {
        (element.accessibility().builder.class_name() == Some(name)).then_some(node)
    })
    .unwrap_or_else(|| panic!("표본에 슬롯 없음 {name}"))
}

#[test]
fn alert_and_banner_actions_follow_description_and_container_width() {
    // 표본 양옆 여백은 각 16, 배너가 가로로 바뀌는 컨테이너 기준은 768이다.
    for (item, width, below) in [
        ("alert", 320., true),
        ("alert", 960., true),
        ("promo-banner", 320., true),
        ("promo-banner", 799., true),
        ("promo-banner", 800., false),
    ] {
        let test = mount(item, Mode::Light, width);
        let copy = sample_slot(&test, &format!("{item}-description"))
            .layout()
            .area;
        let action = sample_slot(&test, &format!("{item}-action")).layout().area;
        if below {
            assert!((copy.min_x() - action.min_x()).abs() < 1., "{item} {width}");
            assert!(
                action.min_y() >= copy.max_y() + space(2.) - 1.,
                "{item} {width}"
            );
        } else {
            assert!(
                action.min_x() >= copy.max_x() + space(3.) - 1.,
                "{item} {width}"
            );
            assert!(action.min_y() < copy.max_y(), "{item} {width}");
        }
    }
}

#[test]
fn graph_controls_zoom_and_restore_the_fitted_diagram() {
    let mut test = mount("graph-view", Mode::Light, 720.);
    let width = |test: &TestingRunner| sample_slot(test, "graph-node").layout().area.width();
    let fitted = width(&test);
    for (label, factor) in [
        ("확대", 1.2),
        ("축소", 1.),
        ("축소", 1. / 1.2),
        ("처음 위치로", 1.),
    ] {
        let button = role(&test, Role::Button)
            .into_iter()
            .find(|node| node.element().accessibility().builder.label() == Some(label))
            .unwrap();
        let at = button.layout().area.center();
        for name in [
            MouseEventName::MouseMove,
            MouseEventName::MouseDown,
            MouseEventName::MouseUp,
        ] {
            test.send_event(PlatformEvent::Mouse {
                name,
                cursor: (f64::from(at.x), f64::from(at.y)).into(),
                button: Some(MouseButton::Left),
            });
            settle(&mut test);
        }
        assert!((width(&test) - fitted * factor).abs() < 1., "{label}");
    }
}

#[test]
fn pricing_action_fills_the_card_and_other_buttons_keep_their_content_width() {
    for width in [320., 720.] {
        let pricing = mount("pricing-card", Mode::Light, width);
        let card = sample_slot(&pricing, "pricing-card").layout().area;
        let action = sample_slot(&pricing, "button").layout().area;
        let inset = space(8.) + line::HAIRLINE;
        assert!((action.min_x() - card.min_x() - inset).abs() < 1.);
        assert!((card.max_x() - action.max_x() - inset).abs() < 1.);
        let alert = mount("alert", Mode::Light, width);
        assert!(sample_slot(&alert, "button").layout().area.width() < action.width());
    }
}
