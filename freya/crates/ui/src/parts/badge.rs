//! 이름표. 원본 `badge.tsx`, `badge-variants.ts`의 `warning`과 `danger`다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, line, space};

use crate::{
    face::{painted, snap},
    slot::slot,
    text::text,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Kind {
    Warning,
    Danger,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Badge {
    kind: Kind,
    label: Cow<'static, str>,
}

impl Badge {
    pub fn warning(label: impl Into<Cow<'static, str>>) -> Self {
        Self {
            kind: Kind::Warning,
            label: label.into(),
        }
    }

    pub fn danger(label: impl Into<Cow<'static, str>>) -> Self {
        Self {
            kind: Kind::Danger,
            label: label.into(),
        }
    }
}

impl Component for Badge {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let color = &theme.color;
        let mut place = use_state(|| None::<Area>);
        let (fill, ink) = match self.kind {
            Kind::Warning => (color.status_warn_soft, color.status_warn),
            Kind::Danger => (color.status_danger_soft, color.status_danger),
        };
        // 테두리는 투명하지만 면은 그 밑까지 간다. 글 옆에 놓여 자리가 소수라 픽셀에 맞춰 칠한다.
        let surface = rect().background(fill).corner_radius(theme.radius.full);
        slot(rect(), "badge")
            .height(Size::px(space(5.)))
            .on_sized(move |event: Event<SizedEventData>| {
                place.set_if_modified(Some(snap(event.visible_area)));
            })
            .child(painted(place(), 0., surface))
            .child(
                rect()
                    .center()
                    .height(Size::fill())
                    .padding(Gaps::new_symmetric(0., space(2.) + line::HAIRLINE))
                    .child(
                        text(theme, Step::Xs, Weight::Medium, ink, self.label.clone()).max_lines(1),
                    ),
            )
    }
}
