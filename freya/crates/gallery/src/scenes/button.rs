//! 버튼의 장면.
use freya::prelude::*;
use serde_json::Value;
use tokens::space;
use ui::{
    accesskit::HasPopup,
    button::{Button, ButtonSize, ButtonVariant},
    icon::Icon,
};

use crate::EventLog;

pub fn scene(props: &Value) -> Option<Element> {
    let one = One::read(props)?;
    let Some(count) = props["row"].as_u64() else {
        return Some(one.into_element());
    };
    let at = |name: &str, index: u64| props[name].as_u64() == Some(index);
    let row = (0..count).map(|index| One {
        label: format!("버튼 {}", index + 1),
        disabled: at("off", index),
        locks: at("locks", index),
        index: Some(index),
        ..one.clone()
    });
    let row = rect()
        .spacing(space(2.))
        .children(row.map(IntoElement::into_element).collect::<Vec<_>>());
    Some(row.into_element())
}

#[derive(Clone, PartialEq)]
struct One {
    variant: ButtonVariant,
    normal: bool,
    notice: Option<String>,
    loading_label: Option<String>,
    loading: Option<bool>,
    size: ButtonSize,
    /// "start", "end", "both", "only".
    icon: String,
    label: String,
    name: Option<String>,
    disabled: bool,
    soft: bool,
    popup: bool,
    expanded: bool,
    /// 누르면 잠긴다.
    locks: bool,
    index: Option<u64>,
}

impl One {
    fn read(props: &Value) -> Option<Self> {
        let on = |name: &str| props[name].as_bool().unwrap_or(false);
        let text = |name: &str| props[name].as_str().unwrap_or_default();
        Some(Self {
            normal: text("weight") == "normal",
            notice: props["notice"].as_str().map(String::from),
            loading_label: props["loadingLabel"].as_str().map(String::from),
            loading: props["loading"].as_bool(),
            variant: match text("variant") {
                "" | "default" => ButtonVariant::Default,
                "outline" => ButtonVariant::Outline,
                "secondary" => ButtonVariant::Secondary,
                "link" => ButtonVariant::Link,
                "on-dark" => ButtonVariant::OnDark,
                "ghost" => ButtonVariant::Ghost,
                "destructive" => ButtonVariant::Destructive,
                _ => return None,
            },
            size: match text("size") {
                "" | "default" => ButtonSize::Default,
                "xs" => ButtonSize::Xs,
                "sm" => ButtonSize::Sm,
                "md" => ButtonSize::Md,
                "lg" => ButtonSize::Lg,
                "icon-lg" => ButtonSize::IconLg,
                "icon" => ButtonSize::Icon,
                "icon-xs" => ButtonSize::IconXs,
                "icon-sm" => ButtonSize::IconSm,
                "icon-md" => ButtonSize::IconMd,
                _ => return None,
            },
            icon: text("icon").into(),
            label: props["children"]
                .as_str()
                .or_else(|| props["label"].as_str())
                .unwrap_or("저장하기")
                .into(),
            name: props["name"].as_str().map(String::from),
            disabled: on("disabled"),
            soft: on("soft"),
            popup: on("popup"),
            expanded: on("expanded"),
            locks: false,
            index: None,
        })
    }
}

impl Component for One {
    fn render(&self) -> impl IntoElement {
        let log = use_consume::<EventLog>();
        let mut locked = use_state(|| false);
        let (locks, index) = (self.locks, self.index);
        let mut button = Button::new()
            .variant(self.variant)
            .size(self.size)
            .enabled(!self.disabled && !locked())
            .soft_disabled(self.soft)
            .on_press(move |()| {
                log.log(index.map_or("press".into(), |index| format!("press:{index}")));
                if locks {
                    locked.set(true);
                }
            });
        if let Some(notice) = self.notice.clone() {
            button = button.notice(notice);
        }
        if let Some(label) = self.loading_label.clone() {
            button = button.loading_label(label);
        }
        if self.normal {
            button = button.weight(tokens::Weight::Normal);
        }
        if let Some(value) = self.loading {
            button = button.loading(value);
        }
        if matches!(self.icon.as_str(), "start" | "both" | "only") {
            button = button.icon_start(Icon::Link2);
        }
        if matches!(self.icon.as_str(), "end" | "both") {
            button = button.icon_end(Icon::Link2);
        }
        if self.icon != "only" {
            button = button.label(self.label.clone());
        }
        if let Some(name) = &self.name {
            button = button.a11y_label(name.clone());
        }
        if self.popup {
            button = button.has_popup(HasPopup::Menu).expanded(self.expanded);
        }
        button
    }

    fn render_key(&self) -> DiffKey {
        self.index
            .map_or_else(|| self.default_key(), |index| DiffKey::from(&index))
    }
}
