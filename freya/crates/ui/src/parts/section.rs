//! 설정의 구획. 제목 줄과 카드 하나다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};

use super::{Card, item_separator};
use crate::text::text;

/// 줄이 없으면 제목 줄만 그린다. 구역으로 나누지도 않는다.
#[derive(Clone, PartialEq)]
pub struct Section {
    title: Cow<'static, str>,
    description: Option<Cow<'static, str>>,
    aside: Option<Element>,
    rows: Vec<(Cow<'static, str>, Element)>,
}

impl Section {
    pub fn new(title: impl Into<Cow<'static, str>>) -> Self {
        Self {
            title: title.into(),
            description: None,
            aside: None,
            rows: Vec::new(),
        }
    }

    /// 제목 옆의 작은 설명.
    pub fn description(mut self, description: impl Into<Cow<'static, str>>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// 제목 줄의 오른쪽 끝에 놓는 것.
    pub fn aside(mut self, aside: impl IntoElement) -> Self {
        self.aside = Some(aside.into_element());
        self
    }

    /// 카드에 줄을 더한다. `id`는 구획 안에서 하나뿐이어야 한다. 줄이 끼어들어도 상태가 제 줄에 남는다.
    pub fn row(mut self, id: impl Into<Cow<'static, str>>, row: impl IntoElement) -> Self {
        self.rows.push((id.into(), row.into_element()));
        self
    }

    fn heading(&self, theme: &'static Theme) -> Rect {
        let color = theme.color.muted_foreground;
        let title = rect()
            .a11y_role(AccessibilityRole::Heading)
            .a11y_builder(|node| node.set_level(2))
            .child(text(
                theme,
                Step::Base,
                Weight::Medium,
                color,
                self.title.clone(),
            ));
        let description = self
            .description
            .clone()
            .map(|description| text(theme, Step::Xs, Weight::Normal, color, description));
        rect()
            .horizontal()
            .cross_align(Alignment::Center)
            .content(Content::Flex)
            .width(Size::fill())
            .padding(Gaps::new_symmetric(0., space(3.5)))
            .spacing(space(2.))
            .child(title)
            // 설명이 없어도 자리를 차지해 `aside`를 끝으로 민다.
            .child(rect().width(Size::flex(1.)).maybe_child(description))
            .maybe_child(self.aside.clone())
    }
}

impl Component for Section {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let heading = self.heading(theme);
        if self.rows.is_empty() {
            return heading;
        }
        let rows = self.rows.iter().enumerate().map(|(index, (id, row))| {
            rect()
                .key(id)
                .width(Size::fill())
                .maybe_child((index > 0).then(|| item_separator(theme)))
                .child(
                    // 앞에 줄이 끼어들면 선이 생긴다. 그때도 같은 줄로 알아보게 열쇠를 준다.
                    rect()
                        .key("row")
                        .width(Size::fill())
                        .a11y_role(AccessibilityRole::ListItem)
                        .child(row.clone()),
                )
                .into_element()
        });
        let list = rect()
            .width(Size::fill())
            .a11y_role(AccessibilityRole::List)
            .children(rows);
        rect()
            .width(Size::fill())
            .spacing(space(2.))
            .a11y_role(AccessibilityRole::Region)
            .a11y_alt(self.title.clone())
            .child(heading)
            .child(Card::new().child(list))
    }
}
