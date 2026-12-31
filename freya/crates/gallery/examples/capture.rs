//! 갤러리와 공통 장면을 같은 Freya 엔진에서 각각 새로 마운트한다.
use freya::prelude::*;
use freya_testing::{TestingNode, prelude::*};
use gallery::{
    EventLog, Request,
    scenes::{NAMES, SelectionValue},
};
use serde_json::{Value, json};
use std::{collections::HashMap, fs, path::Path, rc::Rc};
use tokens::{Mode, Tone};

#[path = "capture/suite.rs"]
mod suite;

use tokens::test_fonts as fonts;
struct Screen {
    test: TestingRunner,
    log: EventLog,
    checked: SelectionValue,
    select_node: Option<Value>,
}
impl Screen {
    fn new(request: Request, size: (f32, f32)) -> Self {
        let (mut test, (mut scene, log, checked)) = TestingRunner::new(
            gallery::app,
            size.into(),
            |runner| {
                runner.run_in(follow_keyboard_like_a_window);
                runner.provide_root_context(|| gallery::Still);
                (
                    runner.provide_root_context(|| State::create(None::<Request>)),
                    runner.provide_root_context(EventLog::default),
                    runner.provide_root_context(SelectionValue::default),
                )
            },
            1.,
        );
        for (family, bytes) in fonts::UNPACKED.iter() {
            test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        test.sync_and_update();
        test.run_in(|| scene.set(Some(request)));
        let mut result = Self {
            test,
            log,
            checked,
            select_node: None,
        };
        result.settle();
        result
    }
    fn settle(&mut self) {
        for _ in 0..6 {
            self.test.handle_events_immediately();
            for (_, node) in self.test.sync_and_update().nodes {
                if node.class_name() == Some("select-trigger")
                    && node.role() == AccessibilityRole::ComboBox
                {
                    self.select_node = Some(json!({
                        "name":node.label(), "value":node.value(), "description":node.description()
                    }));
                }
            }
        }
    }
    fn slot(&self, name: &str) -> Option<TestingNode> {
        self.test.find(|node, el| {
            (el.accessibility().builder.class_name() == Some(name)).then_some(node)
        })
    }
    fn node(&self, name: &str) -> TestingNode {
        self.slot(name)
            .unwrap_or_else(|| panic!("조각 누락 {name}"))
    }
    fn key(&mut self, key: Key, code: Code) {
        for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
            self.test.send_event(PlatformEvent::Keyboard {
                name,
                key: key.clone(),
                code,
                modifiers: Modifiers::empty(),
            });
            self.settle();
        }
    }
    fn click(&mut self, slot: &str) {
        let center = self.node(slot).layout().area.center();
        for name in [
            MouseEventName::MouseMove,
            MouseEventName::MouseDown,
            MouseEventName::MouseUp,
        ] {
            self.test.send_event(PlatformEvent::Mouse {
                name,
                button: Some(MouseButton::Left),
                cursor: (f64::from(center.x), f64::from(center.y)).into(),
            });
            self.settle();
        }
    }
    fn tab(&mut self, slot: &str) -> bool {
        self.key(Key::Named(NamedKey::Tab), Code::Tab);
        let id = self.node(slot).element().accessibility().a11y_id;
        self.test.run_in(|| id.is_some_and(|x| x.is_focused()))
    }
}
/// 실제 창처럼, Tab이나 화살표로 포커스를 옮기면 키보드 모드로 바꾼다(`freya-winit`의 `FocusAccessibilityNode`).
/// 시험 틀은 이 일을 하지 않아 포커스 테두리가 나오지 않는다. 창의 전송 길을 감싸서 한다.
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

fn measure(dir: &Path, s: &Value) -> Value {
    let id = s["id"].as_str().unwrap();
    let slot = s["component"].as_str().unwrap().split('/').next().unwrap();
    let button = slot == "button";
    let mut screen = Screen::new(
        Request {
            component: if button { "button" } else { "selection" }.into(),
            tone: if s["tone"] == "app" {
                Tone::App
            } else {
                Tone::Base
            },
            mode: if s["scheme"] == "dark" {
                Mode::Dark
            } else {
                Mode::Light
            },
            props: if button {
                s["props"].clone()
            } else {
                s.clone()
            },
            bare: false,
        },
        (240., 96.),
    );
    let node = screen.node(slot);
    let area = node.layout().area;
    let element = node.element();
    let a = &element.accessibility().builder;
    let mut m = json!({"id":id,"width":area.width(),"height":area.height(),
        "name":a.label(),"role":format!("{:?}",a.role()).to_lowercase(),
        "disabled":a.is_disabled() && !a.is_busy(),"busy":a.is_busy(),"readOnly":a.is_read_only()});
    drop(element);
    if button {
        let radius = node.children()[0]
            .element()
            .style()
            .corner_radius
            .top_left();
        let (size, weight, line) = screen
            .test
            .find(|n, el| {
                let style = el.text_style();
                Some((
                    f32::from(style.font_size?),
                    f32::from(style.font_weight?),
                    n.layout().area.height(),
                ))
            })
            .expect("버튼 글자 누락");
        m["fontSize"] = json!(size);
        m["weight"] = json!(weight);
        m["radius"] = json!(radius);
        m["lineHeight"] = json!(line);
        screen.test.render_to_file(dir.join(format!("{id}.png")));
        if m["busy"] == true {
            let spinner = screen.node("button-spinner").layout().area;
            let dx = (spinner.center().x - area.center().x).abs();
            let dy = (spinner.center().y - area.center().y).abs();
            assert!(
                dx <= 1. && dy <= 1. && spinner.width() > 0.,
                "{id} 스피너 중심 어긋남 {dx} {dy}"
            );
        }
        m["loadingSlot"] = json!(screen.slot("button-label").is_some());
        m["tab"] = json!(screen.tab(slot));
        assert!(screen.log.take().is_empty(), "{id} 입력 전 활성화");
        screen.key(Key::Named(NamedKey::Enter), Code::Enter);
        let enter = screen.log.take().len();
        screen.key(Key::Character(" ".into()), Code::Space);
        let space = screen.log.take().len();
        screen.click(slot);
        let click = screen.log.take().len();
        m["clicks"] = json!([enter, space, click]);
        m["presses"] = json!(enter + space + click);
    } else {
        if slot == "checkbox" {
            m["boxSize"] = json!(screen.node("checkbox-box").layout().area.width());
        } else {
            let track = screen.node("switch-track").layout().area;
            m["trackWidth"] = json!(track.width());
            m["trackHeight"] = json!(track.height());
            m["thumb"] = json!(screen.node("switch-thumb").layout().area.width());
        }
        let mut calls = vec![];
        let mut states = vec![];
        for step in 0..3 {
            if step == 1 {
                m["tab"] = json!(screen.tab(slot));
                screen.key(Key::Character(" ".into()), Code::Space);
            } else if step == 2 {
                screen.click(slot);
            }
            screen
                .test
                .render_to_file(dir.join(format!("{id}-{step}.png")));
            calls.extend(screen.log.take().iter().map(|x| x.parse::<bool>().unwrap()));
            let toggled = screen
                .node(slot)
                .element()
                .accessibility()
                .builder
                .toggled()
                .unwrap();
            states.push(json!({"aria":format!("{toggled:?}").to_lowercase(),"calls":calls,"checked":screen.checked.0.get()}));
        }
        m["states"] = states.into();
    }
    m
}

fn measure_field(dir: &Path, s: &Value) -> Value {
    let id = s["id"].as_str().unwrap();
    let component = s["component"].as_str().unwrap();
    let input = component == "input";
    let request = Request {
        component: component.into(),
        tone: if s["tone"] == "app" {
            Tone::App
        } else {
            Tone::Base
        },
        mode: if s["scheme"] == "dark" {
            Mode::Dark
        } else {
            Mode::Light
        },
        props: s["props"].clone(),
        bare: false,
    };
    let mut screen = Screen::new(request.clone(), (320., 240.));
    let node = if input {
        screen
            .test
            .find(|node, el| {
                (el.accessibility().builder.role() == AccessibilityRole::TextInput).then_some(node)
            })
            .expect("입력칸 접근성 노드 누락")
    } else {
        screen.node("select-trigger")
    };
    let el = node.element();
    let a = &el.accessibility().builder;
    let role = match a.role() {
        AccessibilityRole::TextInput => "textbox",
        AccessibilityRole::ComboBox => "combobox",
        role => panic!("{id} 예상하지 않은 역할 {role:?}"),
    };
    let mut m = json!({"id":id,"role":role,"name":a.label(),"disabled":a.is_disabled(),"invalid":a.invalid().is_some()});
    if !input {
        let value = screen.node("select-value");
        let display = value
            .children()
            .into_iter()
            .find_map(|child| {
                Label::try_downcast(child.element().as_ref()).map(|label| label.text.to_string())
            })
            .expect("선택 표시 문구 누락");
        assert_eq!(
            a.value(),
            Some(display.as_str()),
            "{id} 표시 문구와 접근성 값"
        );
        m["description"] = json!(a.description());
        m["display"] = json!(display);
        m["finalNode"] = screen
            .select_node
            .clone()
            .expect("선택 트리거의 최종 접근성 노드 누락");
    }
    let focus = el.accessibility().a11y_id;
    drop(el);
    screen.test.render_to_file(dir.join(format!("{id}.png")));
    screen.key(Key::Named(NamedKey::Tab), Code::Tab);
    m["tab"] = json!(screen.test.run_in(|| focus.is_some_and(|x| x.is_focused())));
    if !input && m["disabled"] == false {
        assert_eq!(m["tab"], true, "{id} 선택 트리거의 Tab 포커스 누락");
        // Freya가 빌더에 표시값을 반영한 뒤의 접근성 노드를 별도로 측정한다.
        let focused = screen.test.run_in(|| {
            let window = Platform::get().current_window();
            let node = window.focused_accessibility_node.peek();
            assert_eq!(node.role(), AccessibilityRole::ComboBox, "{id} 선택 역할");
            json!({
                "name": node.label(),
                "value": node.value(),
                "description": node.description(),
            })
        });
        assert_eq!(m["finalNode"], focused, "{id} 포커스 전후의 선택 정보");
    }
    assert!(screen.log.take().is_empty(), "{id} 입력 전 콜백");
    if input {
        screen.key(Key::Named(NamedKey::End), Code::End);
        screen.key(Key::Character("x".into()), Code::KeyX);
    } else {
        screen.key(Key::Named(NamedKey::Enter), Code::Enter);
        screen.key(Key::Named(NamedKey::End), Code::End);
        if m["disabled"] == false {
            let locked = screen
                .test
                .find(|_, el| {
                    let a = el.accessibility();
                    (a.builder.class_name() == Some("select-item") && a.builder.is_disabled())
                        .then_some(a.a11y_id)
                        .flatten()
                })
                .expect("비활성 항목 누락");
            assert!(
                screen.test.run_in(|| locked.is_focused()),
                "{id} End 포커스"
            );
        }
        assert!(screen.log.take().is_empty(), "{id} 선택 전 콜백");
        screen.key(Key::Named(NamedKey::Enter), Code::Enter);
        assert!(screen.log.take().is_empty(), "{id} 비활성 항목 선택");
        screen.key(Key::Named(NamedKey::ArrowUp), Code::ArrowUp);
    }
    screen.key(Key::Named(NamedKey::Enter), Code::Enter);
    m["events"] = json!(screen.log.take());
    drop(screen);
    let mut pointer = Screen::new(request, (320., 240.));
    pointer.click(if input { "input" } else { "select-trigger" });
    if input {
        pointer.key(Key::Named(NamedKey::End), Code::End);
        pointer.key(Key::Character("x".into()), Code::KeyX);
        pointer.key(Key::Named(NamedKey::Enter), Code::Enter);
    } else if m["disabled"] == false {
        let nodes = suite::snapshot(&pointer);
        suite::send(
            &mut pointer,
            &nodes,
            &json!({"click":"@select-item","index":2}),
        )
        .expect("마지막 항목");
    } else {
        assert!(
            pointer.slot("select-content").is_none(),
            "{id} 비활성 선택 열림"
        );
    }
    m["pointer"] = json!(pointer.log.take());
    m
}

fn main() {
    if let Some(dir) = std::env::args().nth(1) {
        return suite::run(Path::new(&dir));
    }
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../build/freya");
    let dir = root.join("native");
    fs::create_dir_all(&dir).unwrap();
    let fields: Vec<Value> =
        serde_json::from_slice(&fs::read(root.join("fields.json")).unwrap()).unwrap();
    let rows: Vec<_> = fields.iter().map(|s| measure_field(&dir, s)).collect();
    fs::write(
        root.join("fields-native.json"),
        serde_json::to_vec_pretty(&rows).unwrap(),
    )
    .unwrap();
    let scenes: Vec<Value> =
        serde_json::from_slice(&fs::read(root.join("scenes.json")).unwrap()).unwrap();
    let mut results = vec![];
    for s in scenes {
        if results.len() % 50 == 0 {
            println!("공통 장면 {}", s["id"]);
        }
        results.push(measure(&dir, &s));
    }
    fs::write(
        root.join("native.json"),
        serde_json::to_vec_pretty(&results).unwrap(),
    )
    .unwrap();
    let mut images = vec![];
    for name in NAMES {
        println!("표본 {name}");
        for (scheme, mode) in [("light", Mode::Light), ("dark", Mode::Dark)] {
            let mut screen = Screen::new(
                Request {
                    component: name.to_string(),
                    tone: Tone::Base,
                    mode,
                    props: json!({}),
                    bare: false,
                },
                (720., 480.),
            );
            // ImageViewer는 디코딩이 완료된 뒤 자신의 상태를 바꾼다.
            if matches!(
                *name,
                "google-sign-in-button" | "video-player" | "avatar" | "figure" | "masonry"
            ) {
                screen.test.poll_n(std::time::Duration::from_millis(20), 12);
                screen.settle();
            }
            let file = format!("{name}-{scheme}.png");
            screen.test.render_to_file(dir.join(&file));
            images.push(json!({"scheme":scheme,"item":name,"file":file}));
        }
    }
    fs::write(
        root.join("samples.json"),
        serde_json::to_vec_pretty(&images).unwrap(),
    )
    .unwrap();
    println!(
        "네이티브 표본 {}장, 공통 장면 {}개",
        images.len(),
        results.len() + rows.len()
    );
}
