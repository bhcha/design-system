//! 글자 단계, 간격, 곡률, 컨트롤 크기, 포커스, 모션, 그림자.
use freya::prelude::{Color, Shadow};

/// 간격 눈금. Tailwind의 `gap-2`는 `space(2.)`다.
pub const fn space(step: f32) -> f32 {
    SPACE * step
}

/// 선의 두께.
pub mod line {
    /// CSS의 `border`.
    pub const HAIRLINE: f32 = 1.;
    /// CSS의 `border-l-2`. 인용의 왼쪽 선이다.
    pub const QUOTE: f32 = 2.;
    /// 글 커서의 폭. Freya의 문단이 그리는 커서와 같다.
    pub const CARET: f32 = 2.;
    /// 긴 한 줄 글의 끝에서 글 커서가 설 자리. 커서의 폭 1에 소수의 몫을 더했다.
    pub const CARET_ROOM: f32 = 2.;
    /// 픽셀에 맞출 때 1px을 나누는 눈금. 이보다 작은 차이는 소수의 오차로 본다.
    pub const STEPS: f32 = 256.;
}

/// 목록 점의 크기와 자리. CSS에는 값이 없고 브라우저가 글꼴의 높이에서 정한다.
/// Chrome이 그린 `markdown.list` 장면의 그림에서 재었다.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Marker {
    /// 점의 지름.
    pub size: f32,
    /// 첫 줄의 위 끝에서 점까지.
    pub top: f32,
    /// 점의 오른쪽 끝에서 글까지.
    pub gap: f32,
}

pub(crate) const BASE_MARKER: Marker = Marker {
    size: 5.,
    top: 11.,
    gap: 12.,
};
pub(crate) const APP_MARKER: Marker = Marker {
    size: 5.,
    top: 8.,
    gap: 11.,
};

/// 앱 톤 버튼의 아이콘 불투명도. 원본 `button-variants.ts`의 `tone-app:[&_svg]:opacity-70`이다.
pub const APP_ICON_OPACITY: f32 = 0.7;

/// 글자 단계.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Step {
    Xs,
    Sm,
    Base,
    Lg,
    Xl,
    Xl2,
    Xl3,
    Xl4,
}

impl Step {
    pub const ALL: [(&'static str, Step); 8] = [
        ("xs", Step::Xs),
        ("sm", Step::Sm),
        ("base", Step::Base),
        ("lg", Step::Lg),
        ("xl", Step::Xl),
        ("2xl", Step::Xl2),
        ("3xl", Step::Xl3),
        ("4xl", Step::Xl4),
    ];
}

/// 굵기.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Weight {
    Normal,
    Book,
    Medium,
    Semibold,
}

impl Weight {
    pub const ALL: [(&'static str, Weight); 4] = [
        ("normal", Weight::Normal),
        ("book", Weight::Book),
        ("medium", Weight::Medium),
        ("semibold", Weight::Semibold),
    ];

    pub const fn value(self) -> i32 {
        WEIGHTS[self as usize]
    }
}

/// 글자 크기와 줄 높이(픽셀). Freya의 글자 크기는 정수다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TypeSize {
    pub size: u16,
    pub line: u16,
}

impl TypeSize {
    /// Freya에 주는 줄 높이. 글자 크기의 배수다.
    pub fn ratio(self) -> f32 {
        f32::from(self.line) / f32::from(self.size)
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct TypeScale {
    sizes: [TypeSize; 8],
    /// 제목 자간. 글자 크기의 배수다.
    pub tracking_heading: f32,
}

impl TypeScale {
    pub fn get(&self, step: Step) -> TypeSize {
        self.sizes[step as usize]
    }
}

const fn type_scale(sizes: [(u16, u16); 8], tracking_heading: f32) -> TypeScale {
    let mut out = [TypeSize { size: 0, line: 0 }; 8];
    let mut i = 0;
    while i < out.len() {
        out[i] = TypeSize {
            size: sizes[i].0,
            line: sizes[i].1,
        };
        i += 1;
    }
    TypeScale {
        sizes: out,
        tracking_heading,
    }
}

macro_rules! sizes {
    ($(#[$doc:meta])* $type:ident { $($name:ident),* $(,)? }) => {
        $(#[$doc])*
        #[derive(Clone, Debug, PartialEq)]
        pub struct $type { $(pub $name: f32,)* }

        impl $type {
            /// 이름과 값.
            pub fn named(&self) -> Vec<(&'static str, f32)> {
                vec![$((stringify!($name), self.$name),)*]
            }
        }
    };
}

sizes!(
    /// 곡률. 이름은 원본의 `--radius-*`이고 2xl만 `xl2`로 적는다.
    Radii {
        sm,
        md,
        lg,
        xl,
        xl2,
        control,
        container,
        inner,
        search,
        panel,
        full,
        menu_item
    }
);
sizes!(
    /// 컨트롤 높이와 아이콘 크기.
    Controls {
        xs,
        sm,
        md,
        default,
        lg,
        touch,
        icon,
        icon_sm
    }
);

/// 포커스 테두리의 두께와 요소에서 떨어진 거리.
#[derive(Clone, Debug, PartialEq)]
pub struct Focus {
    pub width: f32,
    pub offset: f32,
}

impl Focus {
    /// 요소 밖으로 나가는 폭.
    pub const fn clearance(&self) -> f32 {
        self.width + self.offset
    }
}

/// 전환 시간(밀리초). 값만 두고 전환은 만들지 않는다.
#[derive(Clone, Debug, PartialEq)]
pub struct Motion {
    pub fast: u32,
    pub medium: u32,
    pub exit: u32,
}

/// 그림자 한 겹. 가로 이동과 퍼짐은 늘 0이다.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ShadowLayer {
    pub y: f32,
    pub blur: f32,
    pub color: Color,
}

impl From<ShadowLayer> for Shadow {
    fn from(layer: ShadowLayer) -> Self {
        Shadow::new().y(layer.y).blur(layer.blur).color(layer.color)
    }
}

/// 떠 있는 면의 그림자. 겹마다 `.shadow()`로 더한다.
#[derive(Clone, Debug, PartialEq)]
pub struct Shadows {
    pub popover: &'static [ShadowLayer],
    pub dialog: &'static [ShadowLayer],
}

const fn layer(y: f32, blur: f32, percent: f32) -> ShadowLayer {
    ShadowLayer {
        y,
        blur,
        color: crate::color::tint(0, percent),
    }
}

include!("scale.in");
