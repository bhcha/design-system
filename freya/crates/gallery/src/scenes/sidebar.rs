//! 옆 메뉴의 장면.
use freya::prelude::*;
use serde_json::Value;
use tokens::{Step, Weight};
use ui::{
    button::{Button, ButtonSize, ButtonVariant},
    icon::Icon,
    sidebar::{
        Sidebar, SidebarGroup, SidebarItem, SidebarProvider, SidebarSize, sidebar_input,
        sidebar_separator,
    },
    text::text,
};

use crate::EventLog;

const ITEMS: [(&str, &str, Icon); 4] = [
    ("account", "계정", Icon::User),
    ("ai", "AI", Icon::Sparkle),
    ("key", "API 키", Icon::KeyRound),
    ("app", "앱 정보", Icon::Info),
];

pub fn scene(props: &Value) -> Option<Element> {
    let text = |name: &str| props[name].as_str().map(String::from);
    let scene = Menu {
        full: props["full"] == true,
        md: text("size").as_deref() == Some("md"),
        active: text("active").unwrap_or_else(|| "ai".into()),
        disabled: text("disabled"),
        label: text("label"),
        title: text("title"),
        pick: props["pick"].as_bool().unwrap_or(false),
        more: props["more"].as_u64().unwrap_or(0),
    };
    Some(scene.into_element())
}

#[derive(PartialEq)]
struct Menu {
    full: bool,
    md: bool,
    active: String,
    disabled: Option<String>,
    /// 둘째 묶음의 이름. 있으면 행을 둘씩 나눈다.
    label: Option<String>,
    /// 첫 행의 글.
    title: Option<String>,
    /// 누르면 그 행을 고른다. 앱이 하는 일이다.
    pick: bool,
    /// 뒤에 더할 행의 수.
    more: u64,
}

impl Component for Menu {
    fn render(&self) -> impl IntoElement {
        let log = use_consume::<EventLog>();
        let mut active = use_state(|| self.active.clone());
        let pick = self.pick;
        let mut rows: Vec<(String, String, Icon)> = ITEMS
            .iter()
            .map(|(id, title, icon)| (id.to_string(), title.to_string(), *icon))
            .collect();
        if let Some(title) = &self.title {
            rows[0].1.clone_from(title);
        }
        rows.extend((0..self.more).map(|index| {
            let title = format!("연결 {}", index + 1);
            (format!("more-{index}"), title, Icon::HardDrive)
        }));
        let mut items: Vec<SidebarItem> = rows
            .into_iter()
            .map(|(id, title, icon)| {
                let log = log.clone();
                SidebarItem::new(id.clone(), title, icon)
                    .active(*active.read() == id)
                    .enabled(self.disabled.as_ref() != Some(&id))
                    .on_press(move |()| {
                        log.log(format!("press:{id}"));
                        if pick {
                            active.set(id.clone());
                        }
                    })
            })
            .collect();
        let search = use_state(String::new);
        let open = use_state(|| true);
        let theme = use_consume::<&'static tokens::Theme>();
        if self.full {
            items[0] = items[0].clone().badge("124").sub([SidebarItem::new(
                "details",
                "세부 정보",
                Icon::Info,
            )
            .active(active.read().as_str() == "details")
            .on_press(move |()| active.set("details".into()))]);
            items[1] = items[1].clone().action(
                Button::new()
                    .size(ButtonSize::IconXs).icon_start(Icon::Sparkle).a11y_label("추가")
                    .variant(ButtonVariant::Ghost)
                    .on_press(move |()| active.set("추가".into())),
            );
        }
        let mut groups = match &self.label {
            Some(label) => {
                let rest = items.split_off(2);
                vec![
                    SidebarGroup::new(items),
                    SidebarGroup::new(rest).label(label.clone()),
                ]
            }
            None => vec![SidebarGroup::new(items)],
        };
        if self.full {
            groups[0] = groups[0].clone().label("설정").group_action(
                Button::new()
                    .size(ButtonSize::IconXs).icon_start(Icon::User).a11y_label("기본값").variant(ButtonVariant::Ghost)
                    .on_press(move |()| active.set("account".into())),
            );
            let needle = search.read().clone();
            if !needle.is_empty() {
                groups = vec![SidebarGroup::new(
                    ITEMS
                        .iter()
                        .filter(|(_, title, _)| title.contains(&needle))
                        .map(|&(id, title, glyph)| {
                            SidebarItem::new(id, title, glyph)
                                .active(*active.read() == id)
                                .on_press(move |()| active.set(id.into()))
                        }),
                )];
            }
        }
        let sidebar = Sidebar::new("설정")
            .size(if self.md {
                SidebarSize::Md
            } else {
                SidebarSize::Default
            })
            .groups(groups);
        if !self.full {
            return sidebar.into_element();
        }
        SidebarProvider {
            open,
            sidebar: sidebar.header(sidebar_input(search, "메뉴 검색")).footer(
                rect()
                    .width(Size::fill())
                    .spacing(tokens::space(2.))
                    .child(sidebar_separator(theme))
                    .child(text(
                        theme,
                        Step::Sm,
                        Weight::Normal,
                        theme.color.sidebar_foreground,
                        "설정",
                    )),
            ),
            inset: text(
                theme,
                Step::Base,
                Weight::Normal,
                theme.color.foreground,
                active.read().clone(),
            )
            .into_element(),
        }
        .into_element()
    }
}
