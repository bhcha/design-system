//! 고르기 칸의 장면.
use freya::prelude::*;
use serde_json::Value;
use tokens::space;
use ui::{
    button::{Button, ButtonVariant},
    dialog::Dialog,
    overlay::Align,
    select::{Select, SelectOption, SelectSize},
};

use crate::EventLog;

pub fn scene(props: &Value) -> Option<Element> {
    Some(Sample(props.clone()).into_element())
}

/// 장면이 정하는 픽셀. 디자인 시스템의 값이 아니라 창 안의 자리다.
pub(super) fn pixels(props: &Value, name: &str) -> f32 {
    props[name].as_f64().unwrap_or(0.) as f32
}

#[derive(PartialEq)]
struct Sample(Value);

impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let props = &self.0;
        let mut open = use_state(|| false);
        let on = |name: &str| props[name].as_bool().unwrap_or(false);
        let choice = Choice(props.clone());
        let content = if on("inDialog") {
            rect()
                .child(
                    Button::new()
                        .slot("dialog-trigger")
                        .variant(ButtonVariant::Outline)
                        .label("열기")
                        .expanded(open())
                        .on_press(move |()| open.set(true)),
                )
                .child(Dialog::new(open).title("모델").body(choice))
        } else {
            rect().child(choice)
        };
        rect()
            .padding(Gaps::new(
                pixels(props, "above"),
                0.,
                0.,
                pixels(props, "before"),
            ))
            .spacing(space(4.))
            .child(content)
            .maybe_child(on("after").then(|| {
                Button::new()
                    .slot("after")
                    .variant(ButtonVariant::Outline)
                    .label("뒤 버튼")
            }))
    }
}

#[derive(PartialEq)]
struct Choice(Value);

impl Component for Choice {
    fn render(&self) -> impl IntoElement {
        let props = &self.0;
        let log = use_consume::<EventLog>();
        let value = use_state(|| props["value"].as_str().map(String::from));
        let on = |name: &str| props[name].as_bool().unwrap_or(false);
        let text = |from: &Value| from.as_str().unwrap_or_default().to_string();
        let options = props["options"].as_array().into_iter().flatten();
        let select = Select::new(value)
            .items(options.map(|option| {
                SelectOption::new(text(&option["value"]), text(&option["label"]))
                    .enabled(option["disabled"] != true)
            }))
            .placeholder(text(&props["placeholder"]))
            .size(match props["size"].as_str() {
                Some("sm") => SelectSize::Sm,
                Some("md") => SelectSize::Md,
                Some("lg") => SelectSize::Lg,
                _ => SelectSize::Default,
            })
            .align(match props["align"].as_str() {
                Some("start") => Align::Start,
                Some("end") => Align::End,
                _ => Align::Center,
            })
            .enabled(!on("disabled"))
            .invalid(on("invalid"))
            .label("모델")
            .on_change(move |picked: String| log.log(format!("change:{picked}")));
        match props["width"].as_f64() {
            Some(width) => select.width(Size::px(width as f32)),
            None => select,
        }
    }
}
