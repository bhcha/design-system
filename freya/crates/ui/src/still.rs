//! 찍을 때 그리지 않는 것. 글 커서와 스크롤 막대다.
//!
//! Playwright는 둘을 그리지 않으므로 견줄 때 Freya 쪽도 감춘다. 실제 창에서는 그린다.
use freya::prelude::use_try_consume;

/// 뿌리 context에 두면 글 커서와 스크롤 막대를 그리지 않는다. 비교 도구가 둔다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Still;

/// 가만히 있는 그림을 찍는 중인가.
pub fn use_still() -> bool {
    use_try_consume::<Still>().is_some()
}
