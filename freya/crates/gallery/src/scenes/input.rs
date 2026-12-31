//! 입력칸의 장면.
use freya::prelude::*;
use serde_json::Value;
use tokens::space;
use ui::input::Input;

use crate::EventLog;

pub fn scene(props: &Value) -> Option<Element> {
    let on = |name: &str| props[name].as_bool().unwrap_or(false);
    let text = |name: &str| props[name].as_str().unwrap_or_default().to_string();
    let one = One {
        value: text("value"),
        placeholder: text("placeholder"),
        disabled: on("disabled"),
        invalid: on("invalid"),
        clear: on("clear"),
        locks: false,
        index: None,
    };
    let Some(count) = props["lines"].as_u64() else {
        return Some(one.into_element());
    };
    let at = |name: &str, index: u64| props[name].as_u64() == Some(index);
    let lines = (0..count).map(|index| {
        One {
            disabled: at("off", index),
            locks: at("locks", index),
            index: Some(index),
            ..one.clone()
        }
        .into_element()
    });
    let lines = rect()
        .width(Size::fill())
        .spacing(space(2.))
        .children(lines.collect::<Vec<_>>());
    Some(lines.into_element())
}

#[derive(Clone, PartialEq)]
struct One {
    value: String,
    placeholder: String,
    disabled: bool,
    invalid: bool,
    /// 보내면 값을 비운다.
    clear: bool,
    /// 보내면 잠긴다.
    locks: bool,
    index: Option<u64>,
}

impl Component for One {
    fn render(&self) -> impl IntoElement {
        let log = use_consume::<EventLog>();
        let mut value = use_state(|| self.value.clone());
        let mut locked = use_state(|| false);
        let (clear, locks, index) = (self.clear, self.locks, self.index);
        let name = index.map_or("이름".into(), |index| format!("칸 {}", index + 1));
        Input::new(value)
            .placeholder(self.placeholder.clone())
            .enabled(!self.disabled && !locked())
            .invalid(self.invalid)
            .label(name)
            .on_submit(move |text: String| {
                log.log(index.map_or(format!("submit:{text}"), |index| {
                    format!("submit:{index}:{text}")
                }));
                if clear {
                    value.set(String::new());
                }
                if locks {
                    locked.set(true);
                }
            })
    }

    fn render_key(&self) -> DiffKey {
        self.index
            .map_or_else(|| self.default_key(), |index| DiffKey::from(&index))
    }
}
