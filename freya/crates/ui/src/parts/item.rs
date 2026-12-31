//! 카드 안의 줄 하나. 원본 `item.tsx`의 기본 크기, 앱 톤, 카드 안의 모습이다.
//!
//! 해부도: `item` → 가로(`item-media`, `item-content`(`item-title`, `item-description`), `item-actions`) → `item-footer`.
//! 원본은 투명 테두리 1을 두고 여백에서 1을 뺀다. 그리는 것이 없어 더한 값을 여백으로 준다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};

use super::Badge;
use crate::{
    icon::{Icon, icon},
    slot::slot,
    text::text,
};

#[derive(Clone, PartialEq)]
pub struct Item {
    title: Cow<'static, str>,
    icon: Option<Icon>,
    badges: Vec<Badge>,
    descriptions: Vec<Cow<'static, str>>,
    actions: Vec<Element>,
    footers: Vec<Element>,
}

impl Item {
    pub fn new(title: impl Into<Cow<'static, str>>) -> Self {
        Self {
            title: title.into(),
            icon: None,
            badges: Vec::new(),
            descriptions: Vec::new(),
            actions: Vec::new(),
            footers: Vec::new(),
        }
    }

    pub fn icon(mut self, icon: Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    /// 제목 옆의 이름표를 더한다.
    pub fn badge(mut self, badge: Badge) -> Self {
        self.badges.push(badge);
        self
    }

    /// 제목 아래의 설명 한 문단을 더한다.
    pub fn description(mut self, description: impl Into<Cow<'static, str>>) -> Self {
        self.descriptions.push(description.into());
        self
    }

    /// 오른쪽 끝의 동작을 왼쪽부터 더한다. 버튼, 고르기 칸, 메뉴를 받는다.
    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.actions.push(action.into_element());
        self
    }

    /// 줄 아래에 폭 전체로 붙는 칸(`ItemFooter`)을 더한다.
    pub fn footer(mut self, footer: impl IntoElement) -> Self {
        self.footers.push(footer.into_element());
        self
    }

    fn content(&self, theme: &'static Theme) -> Rect {
        let title = Title {
            title: self.title.clone(),
            badges: self.badges.clone(),
        };
        let descriptions = self.descriptions.iter().map(|description| {
            slot(rect(), "item-description")
                .width(Size::fill())
                .child(text(
                    theme,
                    Step::Xs,
                    Weight::Normal,
                    theme.color.muted_foreground,
                    description.clone(),
                ))
                .into_element()
        });
        slot(rect(), "item-content")
            .width(Size::flex(1.))
            .child(title)
            .children(descriptions)
    }
}

/// 제목과 이름표. 폭이 모자라면 이름표는 그대로 두고 제목의 줄이 늘어난다.
///
/// CSS의 줄어드는 flex 칸이다. Freya의 `Size::flex`는 짧은 글도 남는 폭을 채워 이름표가 멀어진다.
/// 그래서 남는 폭을 재어 글의 최대 폭으로 주고, 줄이 넘어갔을 때만 그 폭을 채운다.
#[derive(PartialEq)]
struct Title {
    title: Cow<'static, str>,
    badges: Vec<Badge>,
}

impl Component for Title {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let mut line = use_state(|| None::<f32>);
        let mut aside = use_state(|| 0.);
        let mut wrapped = use_state(|| false);
        let row = f32::from(theme.text.get(Step::Base).line);
        let gap = space(2.);
        let badges = (!self.badges.is_empty()).then(|| {
            rect()
                .horizontal()
                .cross_align(Alignment::Center)
                .spacing(gap)
                .padding(Gaps::new(0., 0., 0., gap))
                .on_sized(move |event: Event<SizedEventData>| {
                    aside.set_if_modified(event.area.width());
                })
                .children(self.badges.iter().cloned().map(IntoElement::into_element))
        });
        // 이름표가 사라져도 `on_sized`는 불리지 않는다. 남은 폭을 그대로 두면 제목이 두 줄로 남는다.
        let taken = if badges.is_some() { aside() } else { 0. };
        let room = line().map(|line| Size::px((line - taken).max(0.)));
        let title = text(
            theme,
            Step::Base,
            Weight::Medium,
            theme.color.charcoal,
            self.title.clone(),
        )
        .on_sized(move |event: Event<SizedEventData>| {
            wrapped.set_if_modified(event.area.height() > row + row / 2.);
        })
        .map(room, |title, room| {
            if wrapped() {
                title.width(room)
            } else {
                title.max_width(room)
            }
        });
        rect()
            .width(Size::fill())
            .on_sized(move |event: Event<SizedEventData>| {
                line.set_if_modified(Some(event.area.width()));
            })
            .child(
                slot(rect(), "item-title")
                    .horizontal()
                    .cross_align(Alignment::Center)
                    .child(title)
                    .maybe_child(badges),
            )
    }
}

impl Component for Item {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let described = !self.descriptions.is_empty();
        let media = self.icon.map(|glyph| {
            let glyph = slot(rect(), "item-media")
                .a11y_builder(|node| node.set_hidden())
                .child(icon(glyph, space(4.), theme.color.card_foreground));
            // 설명이 있으면 첫 줄 옆에 놓인다. 원본의 `self-start translate-y-0.5`다.
            rect()
                .padding(Gaps::new(
                    if described { space(0.5) } else { 0. },
                    space(2.5),
                    0.,
                    0.,
                ))
                .child(glyph)
        });
        // 최소 높이 52에서 위아래 여백을 뺀 버팀대. 내용에 맞춰지는 상자의 `min_height`는 내용 높이에 더해진다.
        let strut = rect().height(Size::px(space(13.) - space(2.5) - space(2.5)));
        let actions = (!self.actions.is_empty()).then(|| {
            rect().padding(Gaps::new(0., 0., 0., space(5.))).child(
                slot(rect(), "item-actions")
                    .horizontal()
                    .cross_align(Alignment::Center)
                    .spacing(space(2.))
                    .children(self.actions.clone()),
            )
        });
        // 설명이 있는 내용은 동작과 버팀대보다 높다. 그래서 위에 맞춘 아이콘과 가운데 맞춘 내용이 한 줄에 온다.
        let main = rect()
            .horizontal()
            .width(Size::flex(1.))
            .content(Content::Flex)
            .cross_align(if described {
                Alignment::Start
            } else {
                Alignment::Center
            })
            .maybe_child(media)
            .child(self.content(theme));
        let row = rect()
            .horizontal()
            .width(Size::fill())
            .content(Content::Flex)
            .cross_align(Alignment::Center)
            .child(strut)
            .child(main)
            .maybe_child(actions);
        let footers = self.footers.iter().map(|footer| {
            slot(rect(), "item-footer")
                .width(Size::fill())
                .child(footer.clone())
                .into_element()
        });
        slot(rect(), "item")
            .width(Size::fill())
            .padding(Gaps::new(space(2.5), space(2.5), space(2.5), space(3.5)))
            .spacing(space(2.5))
            .child(row)
            .children(footers)
    }
}
