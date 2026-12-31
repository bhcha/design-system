//! 스위치의 장면.
use freya::prelude::*;
use serde_json::Value;
use tokens::space;
use ui::switch::{Switch, SwitchSize};

use crate::EventLog;

pub fn scene(props: &Value) -> Option<Element> {
    let on = |name: &str| props[name].as_bool().unwrap_or(false);
    let one = One {
        checked: on("checked"),
        sm: props["size"].as_str() == Some("sm"),
        disabled: on("disabled"),
        locks: on("locks"),
        index: None,
    };
    let Some(count) = props["row"].as_u64() else {
        return Some(one.into_element());
    };
    let at = |name: &str, index: u64| props[name].as_u64() == Some(index);
    let row = (0..count).map(|index| {
        One {
            disabled: at("off", index),
            locks: at("locks", index),
            index: Some(index),
            ..one.clone()
        }
        .into_element()
    });
    let row = rect().spacing(space(2.)).children(row.collect::<Vec<_>>());
    Some(row.into_element())
}

#[derive(Clone, PartialEq)]
struct One {
    checked: bool,
    sm: bool,
    disabled: bool,
    /// 바꾸면 잠긴다.
    locks: bool,
    index: Option<u64>,
}

impl Component for One {
    fn render(&self) -> impl IntoElement {
        let log = use_consume::<EventLog>();
        let mut checked = use_state(|| self.checked);
        let mut locked = use_state(|| false);
        let (locks, index) = (self.locks, self.index);
        let size = if self.sm {
            SwitchSize::Sm
        } else {
            SwitchSize::Default
        };
        let name = index.map_or("실험 기능".into(), |index| {
            format!("스위치 {}", index + 1)
        });
        Switch::new(checked())
            .size(size)
            .enabled(!self.disabled && !locked())
            .label(name)
            .on_change(move |on: bool| {
                log.log(index.map_or(format!("change:{on}"), |index| {
                    format!("change:{index}:{on}")
                }));
                checked.set(on);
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
