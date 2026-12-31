//! 카드. 원본 `card.tsx`의 `variant="flat"`에 위아래 여백을 없앤 모습(`gap-0 py-0`)이다.
use freya::prelude::*;
use tokens::Theme;

use crate::slot::slot;

/// 줄을 담는 면. 폭은 부모를 채운다.
#[derive(Clone, Default, PartialEq)]
pub struct Card {
    children: Vec<Element>,
}

impl Card {
    pub fn new() -> Self {
        Self::default()
    }
}

impl ChildrenExt for Card {
    fn children_mut(&mut self) -> &mut Vec<Element> {
        &mut self.children
    }
}

impl Component for Card {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        slot(rect(), "card")
            .width(Size::fill())
            .background(theme.color.card)
            .corner_radius(theme.radius.xl)
            .overflow(Overflow::Clip)
            .children(self.children.clone())
    }
}
