//! 메뉴의 장면.
use freya::prelude::*;
use serde_json::Value;
use tokens::space;
use ui::{
    button::{Button, ButtonSize, ButtonVariant},
    dropdown_menu::{DropdownMenu, MenuEntry, MenuItem, MenuVariant},
    icon::Icon,
    overlay::Align,
};

use super::select::pixels;
use crate::EventLog;

pub fn scene(props: &Value) -> Option<Element> {
    Some(Sample(props.clone()).into_element())
}

#[derive(PartialEq)]
struct Sample(Value);

fn entry(from: &Value, log: &EventLog) -> MenuEntry {
    let label = from["label"].as_str().unwrap_or_default().to_string();
    match from["kind"].as_str() {
        Some("sub") => MenuItem::new(label).submenu(
            from["items"]
                .as_array()
                .into_iter()
                .flatten()
                .map(|child| entry(child, log))
                .collect(),
        ),
        Some("separator") => MenuEntry::Separator,
        Some("label") => MenuEntry::Label(label.into()),
        _ => {
            let log = log.clone();
            let item = MenuItem::new(label.clone())
                .icon(match from["icon"].as_str() {
                    Some("copy") => Some(Icon::Copy),
                    Some("key") => Some(Icon::KeyRound),
                    Some("link") => Some(Icon::Link2),
                    Some("x") => Some(Icon::X),
                    _ => None,
                })
                .variant(if from["destructive"] == true {
                    MenuVariant::Destructive
                } else {
                    MenuVariant::Default
                })
                .enabled(from["disabled"] != true)
                .on_press(move |()| log.log(format!("pick:{label}")));
            let item = match from["kind"].as_str() {
                Some("checkbox") => item.checkbox(from["checked"] == true),
                Some("radio") => item.radio(from["checked"] == true),
                _ => item,
            };
            match from["shortcut"].as_str() {
                Some(keys) => item.shortcut(keys.to_string()),
                None => item,
            }
            .into()
        }
    }
}

impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let props = &self.0;
        let log = use_consume::<EventLog>();
        let on = |name: &str| props[name].as_bool().unwrap_or(false);
        let trigger = if on("iconOnly") {
            Button::new()
                .variant(ButtonVariant::Ghost)
                .size(ButtonSize::IconSm)
                .icon_start(Icon::Ellipsis)
                .a11y_label("더 보기")
        } else {
            Button::new()
                .variant(ButtonVariant::Outline)
                .label("더 보기")
        };
        let entries = props["entries"].as_array().into_iter().flatten();
        rect()
            .horizontal()
            .cross_align(Alignment::Center)
            .padding(Gaps::new(
                pixels(props, "above"),
                0.,
                0.,
                pixels(props, "before"),
            ))
            .spacing(space(4.))
            .child(
                DropdownMenu::new()
                    .trigger(trigger)
                    .align(if props["align"] == "end" {
                        Align::End
                    } else {
                        Align::Start
                    })
                    .items(entries.map(|from| entry(from, &log))),
            )
            .maybe_child(on("after").then(|| {
                Button::new()
                    .slot("after")
                    .variant(ButtonVariant::Outline)
                    .label("뒤 버튼")
            }))
    }
}
