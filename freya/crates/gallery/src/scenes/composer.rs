//! 채팅 입력칸의 장면.
use freya::prelude::*;
use serde_json::Value;
use ui::{
    button::{Button, ButtonSize, ButtonVariant},
    chat_composer::{ChatComposer, ComposerLayout, ComposerStatus},
    icon::Icon,
};

use crate::EventLog;

pub fn scene(props: &Value) -> Option<Element> {
    let on = |name: &str| props[name].as_bool().unwrap_or(false);
    let text = |name: &str| props[name].as_str().unwrap_or_default().to_string();
    let scene = Composer {
        value: text("value"),
        placeholder: text("placeholder"),
        inline: text("layout") == "inline",
        responding: text("status") == "responding",
        disabled: on("disabled"),
        send_blocked: on("sendBlocked"),
        stop: on("stop"),
        flow: on("flow"),
        actions: props["actions"].as_u64().unwrap_or(0),
    };
    Some(scene.into_element())
}

#[derive(PartialEq)]
struct Composer {
    value: String,
    placeholder: String,
    inline: bool,
    responding: bool,
    disabled: bool,
    send_blocked: bool,
    stop: bool,
    /// 보내면 값을 비우고 응답 중으로, 중지하면 대기로 바꾼다. 앱이 하는 일이다.
    flow: bool,
    actions: u64,
}

impl Component for Composer {
    fn render(&self) -> impl IntoElement {
        let log = use_consume::<EventLog>();
        let mut value = use_state(|| self.value.clone());
        let mut status = use_state(|| {
            if self.responding {
                ComposerStatus::Responding
            } else {
                ComposerStatus::Idle
            }
        });
        let inline = self.inline;
        let flow = self.flow;
        let actions = (0..self.actions).map(|index| {
            let log = log.clone();
            let action = Button::new()
                .slot("composer-action")
                .variant(ButtonVariant::Ghost)
                .icon_start(Icon::Link2)
                .on_press(move |()| log.log(format!("action:{index}")));
            if inline {
                action.size(ButtonSize::IconSm).a11y_label("주소 첨부")
            } else {
                action.size(ButtonSize::Sm).label("첨부")
            }
        });
        let submitted = log.clone();
        let composer = ChatComposer::new(value)
            .label("메시지 입력")
            .placeholder(self.placeholder.clone())
            .status(status())
            .disabled(self.disabled)
            .send_blocked(self.send_blocked)
            .layout(if inline {
                ComposerLayout::Inline
            } else {
                ComposerLayout::Stacked
            })
            .actions(actions)
            .on_submit(move |text: String| {
                submitted.log(format!("submit:{text}"));
                if flow {
                    value.set(String::new());
                    status.set(ComposerStatus::Responding);
                }
            });
        if self.stop {
            composer.on_stop(move |()| {
                log.log("stop");
                if flow {
                    status.set(ComposerStatus::Idle);
                }
            })
        } else {
            composer
        }
    }
}
