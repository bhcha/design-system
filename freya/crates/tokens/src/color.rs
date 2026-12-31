//! 색. 칸 이름은 원본 `globals.css`의 이름에서 `--`와 `color-`를 떼고 `-`를 `_`로 바꾼 것이다.
//!
//! 토큰 동기화 때 CSS의 색을 8비트 채널로 변환한다. `tests/reference.rs`가 Chrome이 실제로 칠한 색과 견준다.
use freya::prelude::Color;

macro_rules! colors {
    ($($name:ident),* $(,)?) => {
        /// 색 한 벌.
        #[derive(Clone, Debug, PartialEq)]
        pub struct Colors { $(pub $name: Color,)* }

        impl Colors {
            /// 이름과 값.
            pub fn named(&self) -> Vec<(&'static str, Color)> {
                vec![$((stringify!($name), self.$name),)*]
            }
        }
    };
}

include!("palette.in");

/// 색상 선택기의 사용자 입력을 화면 색으로 변환한다.
pub fn swatch([r, g, b]: [u8; 3]) -> Color {
    Color::from_argb(255, r, g, b)
}

pub(crate) const fn tint(rgb: u32, percent: f32) -> Color {
    let [_, r, g, b] = rgb.to_be_bytes();
    Color::from_argb(alpha(255., percent), r, g, b)
}

/// 알파에 `percent`%를 곱한다. `Color::from_af32rgb`는 버림이라 쓰지 않는다.
const fn alpha(of: f32, percent: f32) -> u8 {
    (of * percent / 100.).round() as u8
}

/// 보이지 않지만 포인터를 막는 색. Freya는 바탕이 `Color::TRANSPARENT`와 같은 요소 뒤로 포인터를 보낸다.
/// 알파가 0이라 칠해지지는 않는다.
pub const POINTER_SHIELD: Color = Color::from_argb(0, 1, 1, 1);

/// 색은 그대로 두고 알파에 `percent`%를 곱한다. CSS의 `bg-input/30`이다.
pub fn fade(color: Color, percent: f32) -> Color {
    Color::from_argb(
        alpha(f32::from(color.a()), percent),
        color.r(),
        color.g(),
        color.b(),
    )
}
