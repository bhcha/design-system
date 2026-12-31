//! 창 위의 띠. 원본 `window-titlebar.tsx`에 화면이 제목을 가운데 놓은 모습(`controlsInset={false}`)이다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};

use crate::{slot::slot, text::text};

#[derive(Clone, Debug, PartialEq)]
pub struct WindowTitlebar {
    title: Cow<'static, str>,
}

impl WindowTitlebar {
    pub fn new(title: impl Into<Cow<'static, str>>) -> Self {
        Self {
            title: title.into(),
        }
    }
}

impl Component for WindowTitlebar {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let color = theme.color.foreground;
        slot(rect(), "window-titlebar")
            .center()
            .width(Size::fill())
            .height(Size::px(theme.control.sm))
            .padding(Gaps::new_symmetric(0., space(2.)))
            .child(text(theme, Step::Sm, Weight::Semibold, color, self.title.clone()).max_lines(1))
    }
}
