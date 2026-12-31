//! 컨트롤 옆 글. 원본 `label.tsx`에 화면이 보통 굵기와 옅은 색을 준 모습이다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Theme, Weight, space};

use crate::{slot::slot, text::tight_label};

/// 컨트롤과 그 글. 글을 눌러도 `on_press`가 불린다. 컨트롤을 누른 것은 컨트롤만 받는다.
///
/// 브라우저는 글을 눌러도 컨트롤에 포커스를 준다. 그러려면 `on_press` 안에서 컨트롤의 id에 `request_focus()`를 부른다.
/// 컨트롤의 접근성 이름은 컨트롤에 따로 준다. 원본 화면도 `aria-label`을 준다.
#[derive(Clone, PartialEq)]
pub struct Label {
    label: Cow<'static, str>,
    control: Option<Element>,
    on_press: Option<EventHandler<()>>,
}

impl Label {
    pub fn new(label: impl Into<Cow<'static, str>>) -> Self {
        Self {
            label: label.into(),
            control: None,
            on_press: None,
        }
    }

    /// 글 앞에 놓을 스위치.
    pub fn control(mut self, control: impl IntoElement) -> Self {
        self.control = Some(control.into_element());
        self
    }

    pub fn on_press(mut self, on_press: impl Into<EventHandler<()>>) -> Self {
        self.on_press = Some(on_press.into());
        self
    }
}

impl Component for Label {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let content = tight_label(
            theme,
            Weight::Normal,
            theme.color.muted_foreground,
            self.label.clone(),
        )
        .max_lines(1);
        let control = self.control.clone().map(|control| {
            rect()
                .on_pointer_press(|event: Event<PointerEventData>| event.stop_propagation())
                .child(control)
        });
        slot(rect(), "label")
            .horizontal()
            .cross_align(Alignment::Center)
            .spacing(space(2.))
            .map(self.on_press.clone(), |row, on_press| {
                row.on_pointer_press(move |event: Event<PointerEventData>| {
                    let left = match event.data() {
                        PointerEventData::Mouse(mouse) => mouse.button == Some(MouseButton::Left),
                        PointerEventData::Touch(_) => true,
                    };
                    if left {
                        on_press.call(());
                    }
                })
            })
            .maybe_child(control)
            .child(content)
    }
}
