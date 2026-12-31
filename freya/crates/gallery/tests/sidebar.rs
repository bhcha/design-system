//! 실제 갤러리에서 옆 메뉴 하단과 본문에 표시되는 글과 색을 확인한다.
use std::collections::HashMap;

use freya::prelude::*;
use freya_testing::{TestingNode, prelude::*};
use gallery::{EventLog, Request, Still};
use serde_json::json;
use tokens::{Mode, Tone, test_fonts::UNPACKED, theme};

fn settle(test: &mut TestingRunner) {
    for _ in 0..6 {
        test.handle_events_immediately();
        test.sync_and_update();
    }
}

fn sidebar(tone: Tone, mode: Mode, width: f32) -> TestingRunner {
    let (mut test, _) = TestingRunner::new(
        gallery::app,
        (width, 520.).into(),
        |runner| {
            runner.provide_root_context(|| Still);
            runner.provide_root_context(EventLog::default);
            runner.provide_root_context(|| {
                State::create(Some(Request {
                    component: "sidebar".into(),
                    tone,
                    mode,
                    props: json!({}),
                    bare: false,
                }))
            });
        },
        1.,
    );
    for (family, bytes) in UNPACKED.iter() {
        test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
    }
    settle(&mut test);
    test
}

fn slot(test: &TestingRunner, name: &str) -> TestingNode {
    test.find(|node, el| (el.accessibility().builder.class_name() == Some(name)).then_some(node))
        .unwrap_or_else(|| panic!("조각 누락 {name}"))
}

// '설정'은 묶음의 제목에도 있으므로 해당 영역의 자식에서만 찾는다.
fn find_label(root: &TestingNode, text: &str) -> Option<TestingNode> {
    root.children().into_iter().find_map(|node| {
        if Label::try_downcast(node.element().as_ref()).is_some_and(|el| el.text == text) {
            Some(node)
        } else {
            find_label(&node, text)
        }
    })
}

fn assert_label(test: &TestingRunner, name: &str, text: &str, color: Color) {
    let region = slot(test, name);
    let node = find_label(&region, text).unwrap_or_else(|| panic!("{name}에 '{text}' 없음"));
    let area = node.layout().area;
    assert!(
        !area.is_empty() && region.layout().area.contains_rect(&area),
        "{name}의 '{text}'가 영역을 벗어남"
    );
    assert_eq!(
        node.element().text_style().color,
        Some(Fill::Color(color)),
        "{name}의 '{text}'"
    );
}

#[test]
fn sidebar_footer_and_selected_page_follow_the_theme() {
    for tone in [Tone::Base, Tone::App] {
        for mode in [Mode::Light, Mode::Dark] {
            let colors = &theme(tone, mode).color;
            for (width, narrow) in [(960., false), (320., true)] {
                let mut test = sidebar(tone, mode, width);
                assert_label(&test, "sidebar-footer", "설정", colors.sidebar_foreground);
                if !narrow {
                    assert_label(&test, "sidebar-inset", "ai", colors.foreground);
                }
                let center = slot(&test, "sidebar-menu-button").layout().area.center();
                test.click_cursor((f64::from(center.x), f64::from(center.y)));
                settle(&mut test);
                if narrow {
                    test.press_key(Key::Named(NamedKey::Escape));
                    settle(&mut test);
                }
                assert_label(&test, "sidebar-inset", "account", colors.foreground);
            }
        }
    }
}
