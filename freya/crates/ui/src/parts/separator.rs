//! 구분선. 원본 `separator.tsx`와 `item.tsx`의 `ItemSeparator`다.
use freya::prelude::*;
use tokens::{Theme, line};

use crate::slot::slot;

/// 옆 메뉴와 본문 사이의 세로선. 부모의 높이를 채운다.
/// 비교 도구가 React 쪽에서 폭이 1인 조각을 재지 않아 조각 이름은 달지 않는다.
pub fn vertical_separator(theme: &Theme) -> Rect {
    rect()
        .width(Size::px(line::HAIRLINE))
        .height(Size::fill())
        .background(theme.color.border)
        .a11y_role(AccessibilityRole::Splitter)
}

/// 카드 안 줄 사이의 선. 장식이라 낭독기에는 숨긴다.
pub fn item_separator(theme: &Theme) -> Rect {
    slot(rect(), "item-separator")
        .width(Size::fill())
        .height(Size::px(line::HAIRLINE))
        .background(theme.color.background)
        .a11y_builder(|node| node.set_hidden())
}
