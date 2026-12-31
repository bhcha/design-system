//! 알림 블록. 원본 `result-callout.tsx`의 `tone="warn"`이다.
//! 처음부터 있던 안내문의 모습이라 낭독 영역(`live`)을 만들지 않는다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, line, space};

use crate::{slot::slot, text::text};

#[derive(Clone, Debug, PartialEq)]
pub struct ResultCallout {
    title: Cow<'static, str>,
    lines: Vec<Cow<'static, str>>,
}

impl ResultCallout {
    pub fn warn(title: impl Into<Cow<'static, str>>) -> Self {
        Self {
            title: title.into(),
            lines: Vec::new(),
        }
    }

    /// 본문 한 줄을 더한다.
    pub fn line(mut self, line: impl Into<Cow<'static, str>>) -> Self {
        self.lines.push(line.into());
        self
    }
}

impl Component for ResultCallout {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let ink = theme.color.status_warn;
        let write = |weight, content| text(theme, Step::Base, weight, ink, content);
        let title = slot(rect(), "alert-title")
            .width(Size::fill())
            .child(write(Weight::Semibold, self.title.clone()));
        let lines = self
            .lines
            .iter()
            .map(|line| write(Weight::Normal, line.clone()).into_element());
        let body = slot(rect(), "alert-description")
            .width(Size::fill())
            .children(lines);
        // 원본은 왼쪽 선만 있는 둥근 테두리라 선이 모서리를 따라 가늘어지며 돈다. 그 안쪽 모서리는 가로 4, 세로 6의 타원이다.
        // Freya의 테두리는 안쪽 모서리를 반지름 4의 원으로 그려 선이 일찍 끊긴다. 그래서 선 색의 상자 위에 면을 겹친다.
        // 타원 대신 그 사이인 5의 원을 쓴다. 뒤 상자의 오른쪽 모서리는 더 둥글게 해 면 밖으로 비치지 않게 한다.
        let (radius, tucked) = (theme.radius.sm, theme.radius.lg);
        let bend = radius - line::QUOTE / 2.;
        let inside = rect()
            .width(Size::fill())
            .padding(space(3.))
            .spacing(space(1.))
            .background(theme.color.status_warn_soft)
            .corner_radius(CornerRadius::new(bend, radius, radius, bend))
            .child(title)
            .child(body);
        slot(rect(), "alert")
            .width(Size::fill())
            .background(ink)
            .corner_radius(CornerRadius::new(radius, tucked, tucked, radius))
            .padding(Gaps::new(0., 0., 0., line::QUOTE))
            .child(inside)
    }
}
