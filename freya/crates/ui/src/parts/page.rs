//! 설정의 본문. 제목과 구획들을 가운데 한 열로 놓고 세로로 스크롤한다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};

use super::{Section, scroller::Scroller};
use crate::text::text;

#[derive(Clone, PartialEq)]
pub struct Page {
    label: Cow<'static, str>,
    title: Cow<'static, str>,
    sections: Vec<Section>,
}

impl Page {
    /// `label`은 스크롤 구역의 이름, `title`은 화면의 제목이다.
    pub fn new(label: impl Into<Cow<'static, str>>, title: impl Into<Cow<'static, str>>) -> Self {
        Self {
            label: label.into(),
            title: title.into(),
            sections: Vec::new(),
        }
    }

    pub fn section(mut self, section: Section) -> Self {
        self.sections.push(section);
        self
    }
}

impl Component for Page {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let title = rect()
            .padding(Gaps::new(0., space(3.5), space(6.), space(3.5)))
            .child(
                rect()
                    .a11y_role(AccessibilityRole::Heading)
                    .a11y_builder(|node| node.set_level(1))
                    .child(text(
                        theme,
                        Step::Xl2,
                        Weight::Book,
                        theme.color.foreground,
                        self.title.clone(),
                    )),
            );
        let sections = self.sections.iter().cloned().map(IntoElement::into_element);
        let column = rect()
            .width(Size::fill())
            .max_width(Size::px(space(168.)))
            .padding(Gaps::new(space(7.5), space(4.), space(10.), space(4.)))
            .child(title)
            .child(
                rect()
                    .width(Size::fill())
                    .spacing(space(8.))
                    .children(sections),
            );
        let body = rect()
            .width(Size::fill())
            .cross_align(Alignment::Center)
            .child(column);
        Scroller::new("sidebar-inset", body).region(self.label.clone())
    }
}
