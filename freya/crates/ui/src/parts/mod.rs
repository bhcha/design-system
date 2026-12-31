//! AI 설정 화면에만 쓰는 조각. 원본 컴포넌트 전체가 아니라 그 화면이 쓰는 모습 하나씩이다.
//!
//! 치수는 앱 톤의 것이다. 기본 톤의 모습은 만들지 않았다.
//!
//! ```ignore
//! Page::new("설정", "AI").section(
//!     Section::new("구독")
//!         .description("이미 쓰는 구독으로 연결합니다.")
//!         .aside(Label::new("실험 기능").control(switch).on_press(toggle))
//!         .row("notes", Item::new("Notes")
//!             .icon(Icon::SquareTerminal)
//!             .badge(Badge::warning("실험 기능"))
//!             .action(button)
//!             .footer(ResultCallout::warn("실험 기능").line("사용자 책임"))),
//! )
//! ```
mod badge;
mod callout;
mod card;
mod item;
mod label;
mod page;
pub(crate) mod scroller;
mod section;
mod separator;
mod titlebar;

pub use badge::Badge;
pub use callout::ResultCallout;
pub use card::Card;
pub use item::Item;
pub use label::Label;
pub use page::Page;
pub use section::Section;
pub use separator::{item_separator, vertical_separator};
pub use titlebar::WindowTitlebar;
