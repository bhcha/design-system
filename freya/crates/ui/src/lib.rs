//! 디자인 시스템의 컴포넌트와 공통 조각.
//!
//! 공통 조각은 `text`, `slot`, `face`, `focus_ring`, `overlay`, `popup_list`(메뉴와 고르기 목록의 속), `tab_order`(겹침 면의 Tab 차례), `icon`, `key`, `still`, `text_area`다. 나머지는 컴포넌트다.
//! 조합 예시는 gallery 크레이트에서 실행한다.
//! 색과 픽셀 값은 `tokens`에서만 온다. `lint` 시험이 이것을 본다.

/// 접근성 상태 값의 타입(`Toggled`, `HasPopup`, `Live`). Freya가 내보내지 않아 여기서 내보낸다.
pub use accesskit;

pub mod button;
pub mod chat_composer;
pub mod dialog;
pub mod display;
pub mod dropdown_menu;
pub mod face;
pub mod focus_ring;
pub mod forms;
pub mod icon;
pub mod input;
pub mod key;
pub mod markdown;
pub mod navigation;
pub mod overlay;
pub mod parts;
mod popup_list;
pub mod scope;
pub mod select;
pub mod sidebar;
pub mod slot;
pub mod still;
pub mod switch;
pub mod tab_order;
pub mod text;
pub mod text_area;
pub mod video;

#[cfg(test)]
mod lint;
