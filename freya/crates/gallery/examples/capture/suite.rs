//! 테스트 장면에서 입력을 전달하고 매 단계 실제 요소 트리와 화면을 채집한다.
//! 기대값과 통과 여부는 여기서 만들지 않는다.
use super::*;
use std::time::Duration;
use ui::accesskit::Toggled;

pub(super) fn snapshot(screen: &Screen) -> Vec<Value> {
    screen.test.find_many(|node, el| {
        let data = el.accessibility();
        let a = &data.builder;
        let area = node.layout().area;
        let label = Label::try_downcast(el)
            .map(|v| v.text.to_string())
            .or_else(|| {
                Paragraph::try_downcast(el)
                    .map(|p| p.spans.iter().map(|v| v.text.as_ref()).collect::<String>())
            });
        let slot = a.class_name();
        let role = format!("{:?}", a.role()).to_lowercase();
        if label.is_none()
            && slot.is_none()
            && a.value().is_none()
            && a.label().is_none()
            && matches!(role.as_str(), "unknown" | "genericcontainer")
        {
            return None;
        }
        let toggle = a.toggled().and_then(|t| match t {
            Toggled::True => Some(true),
            Toggled::False => Some(false),
            _ => None,
        });
        let focus = data
            .a11y_id
            .map(|id| screen.test.run_in(|| id.is_focused()));
        Some(json!({
            "slot":slot, "role":role, "text":label, "name":a.label(), "value":a.value().map(String::from).or_else(|| a.numeric_value().map(|v| v.to_string())),
            "placeholder":a.placeholder().filter(|_| a.value().is_some_and(str::is_empty)),
            "checked":toggle,"pressed":toggle,"selected":a.is_selected(),"expanded":a.is_expanded(),
            "current":a.aria_current().is_some_and(|v| v != ui::accesskit::AriaCurrent::False),
            "disabled":a.is_disabled(),"focused":focus,
            "x":area.min_x(),"y":area.min_y(),"width":area.width(),"height":area.height()
        }))
    })
}

fn target(nodes: &[Value], name: &str, index: usize) -> Option<(f64, f64)> {
    let matches = |v: &&Value| {
        if let Some(slot) = name.strip_prefix('@') {
            return v["slot"] == slot;
        }
        if let Some(role) = name.strip_prefix('#') {
            return v["role"] == role;
        }
        ["text", "name", "value"]
            .iter()
            .any(|k| v[k].as_str().is_some_and(|t| t.contains(name)))
    };
    let v = nodes.iter().filter(matches).nth(index)?;
    let center =
        |origin: &str, len: &str| v[origin].as_f64().unwrap() + v[len].as_f64().unwrap() / 2.;
    Some((center("x", "width"), center("y", "height")))
}

pub(super) fn send(screen: &mut Screen, nodes: &[Value], action: &Value) -> Result<(), String> {
    if let Some(k) = action["key"].as_str() {
        let (key, code) = match k {
            "Tab" => (NamedKey::Tab, Code::Tab),
            "Enter" => (NamedKey::Enter, Code::Enter),
            "Escape" => (NamedKey::Escape, Code::Escape),
            "ArrowDown" => (NamedKey::ArrowDown, Code::ArrowDown),
            "ArrowUp" => (NamedKey::ArrowUp, Code::ArrowUp),
            "ArrowLeft" => (NamedKey::ArrowLeft, Code::ArrowLeft),
            "ArrowRight" => (NamedKey::ArrowRight, Code::ArrowRight),
            "Home" => (NamedKey::Home, Code::Home),
            "End" => (NamedKey::End, Code::End),
            "Backspace" => (NamedKey::Backspace, Code::Backspace),
            "Delete" => (NamedKey::Delete, Code::Delete),
            "PageUp" => (NamedKey::PageUp, Code::PageUp),
            "PageDown" => (NamedKey::PageDown, Code::PageDown),
            "Space" => {
                screen.key(Key::Character(" ".into()), Code::Space);
                return Ok(());
            }
            c if c.chars().count() == 1 => {
                let code = match c {
                    "a" => Code::KeyA,
                    "x" => Code::KeyX,
                    "1" => Code::Digit1,
                    _ => Code::Unidentified,
                };
                screen.key(Key::Character(c.into()), code);
                return Ok(());
            }
            _ => return Err(format!("알 수 없는 키 {k}")),
        };
        screen.key(Key::Named(key), code);
        return Ok(());
    }
    let action_kind = ["click", "hover", "rightClick", "wheel"]
        .into_iter()
        .find(|k| !action[k].is_null())
        .expect("입력 누락");
    let name = action[action_kind].as_str().unwrap();
    let index = action["index"].as_u64().unwrap_or(0) as usize;
    let cursor = target(nodes, name, index).ok_or_else(|| format!("대상 누락 {name} [{index}]"))?;
    if action_kind == "wheel" {
        let delta_y = action["deltaY"].as_f64().ok_or("휠 이동 거리 누락")?;
        // 웹의 아래 방향 입력은 양수이고 Freya는 본문의 이동량을 받는다.
        screen.test.scroll(cursor, (0., -delta_y));
        screen.settle();
        return Ok(());
    }
    for kind in [
        MouseEventName::MouseMove,
        MouseEventName::MouseDown,
        MouseEventName::MouseUp,
    ] {
        screen.test.send_event(PlatformEvent::Mouse {
            name: kind,
            button: Some(if action_kind == "rightClick" {
                MouseButton::Right
            } else {
                MouseButton::Left
            }),
            cursor: cursor.into(),
        });
        screen.settle();
        if action_kind == "hover" {
            break;
        }
    }
    Ok(())
}
pub(super) fn run(root: &Path) {
    let scenes: Vec<Value> =
        serde_json::from_slice(&fs::read(root.join("inputs.json")).unwrap()).unwrap();
    let dir = root.join("native");
    fs::create_dir_all(&dir).unwrap();
    let mut rows = Vec::new();
    for scene in scenes {
        let id = scene["id"].as_str().unwrap();
        let name = scene["item"].as_str().unwrap();
        assert!(NAMES.contains(&name) && id.chars().all(|v| v.is_ascii_alphanumeric() || v == '-'));
        println!("공통 표본 {id}");
        let mut screen = Screen::new(
            Request {
                component: name.to_string(),
                mode: if scene["scheme"] == "dark" {
                    Mode::Dark
                } else {
                    Mode::Light
                },
                tone: if scene["tone"] == "app" {
                    Tone::App
                } else {
                    Tone::Base
                },
                props: scene["props"].clone(),
                bare: false,
            },
            (
                scene["width"].as_f64().unwrap() as f32,
                scene["height"].as_f64().unwrap() as f32,
            ),
        );
        if matches!(
            name,
            "google-sign-in-button" | "video-player" | "avatar" | "figure" | "masonry"
        ) {
            screen.test.poll_n(Duration::from_millis(20), 12);
            screen.settle();
        }
        let mut nodes = snapshot(&screen);
        let mut observations = vec![];
        screen.test.render_to_file(dir.join(format!("{id}-0.png")));
        for (i, step) in scene["steps"].as_array().unwrap().iter().enumerate() {
            observations.push(json!({"nodes":nodes, "events":screen.log.take()}));
            let result = send(&mut screen, &nodes, step);
            screen.test.poll_n(
                Duration::from_millis(16),
                if !step["hover"].is_null() { 40 } else { 2 },
            );
            screen.settle();
            nodes = snapshot(&screen);
            screen
                .test
                .render_to_file(dir.join(format!("{id}-{}.png", i + 1)));
            if let Err(message) = result {
                observations.push(json!({"error":message}));
                break;
            }
        }
        if observations.last().is_none_or(|v| v.get("error").is_none()) {
            observations.push(json!({"nodes":nodes, "events":screen.log.take()}));
        }
        rows.push(json!({"id":id,"observations":observations}));
    }
    fs::write(root.join("native.json"), serde_json::to_vec(&rows).unwrap()).unwrap();
}
