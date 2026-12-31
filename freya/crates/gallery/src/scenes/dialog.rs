//! 대화상자의 장면.
use freya::prelude::*;
use serde_json::Value;
use tokens::{Step, Theme, Weight, space};
use ui::{
    button::{Button, ButtonVariant},
    dialog::{Dialog, dialog_trigger},
    overlay::Page,
    slot::slot,
    text::text,
};

use crate::EventLog;

pub fn scene(props: &Value) -> Option<Element> {
    Some(Sample(props.clone()).into_element())
}

#[derive(PartialEq)]
struct Sample(Value);

impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let props = &self.0;
        let theme = use_consume::<&'static Theme>();
        let log = use_consume::<EventLog>();
        let mut open = use_state(|| false);
        let mut locked = use_state(|| false);
        let on = |name: &str| props[name].as_bool().unwrap_or(false);
        let words = |name: &str| props[name].as_str().map(String::from);

        let (opened, closed, saved) = (log.clone(), log.clone(), log);
        let lock = on("lock");
        let mut dialog = Dialog::new(open)
            .title(words("title").unwrap_or_default())
            .show_close(on("showClose"))
            .on_close(move |()| closed.log("open:false"));
        if let Some(description) = words("description") {
            dialog = dialog.description(description);
        }
        if let Some(body) = words("body") {
            let line = |_| {
                slot(rect(), "dialog-line")
                    .width(Size::fill())
                    .child(text(
                        theme,
                        Step::Sm,
                        Weight::Normal,
                        theme.color.popover_foreground,
                        body.clone(),
                    ))
                    .into_element()
            };
            dialog = dialog.body(
                slot(rect(), "dialog-body")
                    .width(Size::fill())
                    .spacing(space(2.))
                    .children((0..props["lines"].as_u64().unwrap_or(1)).map(line)),
            );
        }
        if on("footer") {
            dialog = dialog.footer([
                Button::new()
                    .slot("dialog-cancel")
                    .variant(ButtonVariant::Outline)
                    .label("취소")
                    .on_press(move |()| open.set(false)),
                Button::new()
                    .slot("dialog-save")
                    .label("저장")
                    .enabled(!locked())
                    .on_press(move |()| {
                        saved.log("save");
                        if lock {
                            locked.set(true);
                        }
                    }),
            ]);
        }
        // 화면을 `Page`로 싸고 대화상자를 옆에 두어야 뒤가 낭독기에서 감춰진다.
        let page = rect()
            .horizontal()
            .spacing(space(4.))
            .child(dialog_trigger(
                open,
                Button::new().variant(ButtonVariant::Outline).label("열기"),
                move |()| opened.log("open:true"),
            ))
            .maybe_child(on("after").then(|| {
                Button::new()
                    .slot("after")
                    .variant(ButtonVariant::Outline)
                    .label("뒤 버튼")
            }));
        rect().expanded().child(Page::new(page)).child(dialog)
    }
}
