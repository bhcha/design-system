//! 견줄 조각의 이름.
use freya::prelude::AccessibilityExt;

/// 접근성 노드의 `class_name`에 이름을 단다. 이름은 React의 `data-slot` 값을 그대로 쓴다.
/// 비교 도구가 이 이름으로 두 쪽의 조각을 짝짓는다.
pub fn slot<T: AccessibilityExt>(element: T, name: &'static str) -> T {
    element.a11y_builder(|node| node.set_class_name(name))
}
