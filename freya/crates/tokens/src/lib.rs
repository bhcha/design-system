//! 디자인 토큰. 색, 글자, 간격, 곡률, 크기, 그림자, 글꼴 파일을 한곳에 둔다.
//!
//! 값의 출처는 `src/app/globals.css`다. `freya/tools/tokens.mjs`가 Chrome에서 뽑은
//! `compare/reference/tokens.json`과 `tests/reference.rs`가 네 벌을 견준다.
//! 컴포넌트는 `use_consume::<&'static Theme>()`으로 받는다.

mod color;
mod font;
mod scale;

pub use color::{Colors, POINTER_SHIELD, fade, swatch};
pub use font::{FONT_FILES, FontFile, Fonts};
pub use scale::{
    APP_ICON_OPACITY, Controls, Focus, Marker, Motion, Radii, ShadowLayer, Shadows, Step,
    TypeScale, TypeSize, Weight, line, space,
};

/// 톤. 기본 톤은 문서와 웹, 앱 톤은 데스크톱 앱의 모습이다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Tone {
    Base,
    App,
}

/// 밝기.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode {
    Light,
    Dark,
}

/// 톤과 밝기를 고른 토큰 한 벌.
#[derive(Clone, Debug, PartialEq)]
pub struct Theme {
    pub tone: Tone,
    pub mode: Mode,
    pub color: Colors,
    pub text: TypeScale,
    pub radius: Radii,
    pub control: Controls,
    pub focus: Focus,
    pub marker: Marker,
    pub motion: Motion,
    pub shadow: Shadows,
    pub font: Fonts,
}

impl Theme {
    /// 문단(span)의 글이 CSS보다 아래에 놓이는 거리. 쓰는 쪽이 이만큼 올려 그린다.
    ///
    /// Freya는 span에 half-leading을 걸지 않는다. CSS는 줄의 남는 높이를 글자 위아래에 반씩 두는데,
    /// Skia는 글꼴의 높이를 줄 높이까지 비례로 늘린다. 그래서 기준선이 아래의 차만큼 낮다.
    ///
    /// ```text
    /// Skia  줄 × 위 ÷ (위 + 아래)
    /// CSS   크기 × 위 + (줄 − 크기 × (위 + 아래)) ÷ 2
    /// ```
    ///
    /// 위와 아래는 한글을 그리는 Pretendard의 값이다. 한글이 든 줄은 이 글꼴이 기준선을 정한다.
    pub fn span_drop(&self, step: Step) -> f32 {
        let TypeSize { size, line } = self.text.get(step);
        let (size, line) = (f32::from(size), f32::from(line));
        let height = font::HANGUL_ASCENT + font::HANGUL_DESCENT;
        let skia = line * font::HANGUL_ASCENT / height;
        let css = size * font::HANGUL_ASCENT + (line - size * height) / 2.;
        skia - css
    }

    pub fn is_app(&self) -> bool {
        self.tone == Tone::App
    }

    pub fn is_dark(&self) -> bool {
        self.mode == Mode::Dark
    }

    /// 톤에 따라 달라지는 값을 고른다. 컴포넌트 머리의 표에서 쓴다.
    pub fn pick<T>(&self, base: T, app: T) -> T {
        if self.is_app() { app } else { base }
    }
}

const fn build(tone: Tone, mode: Mode) -> Theme {
    let app = matches!(tone, Tone::App);
    macro_rules! pick {
        ($base:ident,$dark:ident,$light:ident,$app:ident) => {
            match (tone, mode) {
                (Tone::Base, Mode::Light) => scale::$base,
                (Tone::Base, Mode::Dark) => scale::$dark,
                (Tone::App, Mode::Light) => scale::$light,
                (Tone::App, Mode::Dark) => scale::$app,
            }
        };
    }
    Theme {
        tone,
        mode,
        color: match (tone, mode) {
            (Tone::Base, Mode::Light) => color::BASE_LIGHT,
            (Tone::Base, Mode::Dark) => color::BASE_DARK,
            (Tone::App, Mode::Light) => color::APP_LIGHT,
            (Tone::App, Mode::Dark) => color::APP_DARK,
        },
        text: pick!(
            BASE_LIGHT_TEXT,
            BASE_DARK_TEXT,
            APP_LIGHT_TEXT,
            APP_DARK_TEXT
        ),
        radius: pick!(
            BASE_LIGHT_RADII,
            BASE_DARK_RADII,
            APP_LIGHT_RADII,
            APP_DARK_RADII
        ),
        control: pick!(
            BASE_LIGHT_CONTROLS,
            BASE_DARK_CONTROLS,
            APP_LIGHT_CONTROLS,
            APP_DARK_CONTROLS
        ),
        focus: pick!(
            BASE_LIGHT_FOCUS,
            BASE_DARK_FOCUS,
            APP_LIGHT_FOCUS,
            APP_DARK_FOCUS
        ),
        motion: pick!(
            BASE_LIGHT_MOTION,
            BASE_DARK_MOTION,
            APP_LIGHT_MOTION,
            APP_DARK_MOTION
        ),
        shadow: pick!(
            BASE_LIGHT_SHADOWS,
            BASE_DARK_SHADOWS,
            APP_LIGHT_SHADOWS,
            APP_DARK_SHADOWS
        ),
        marker: if app {
            scale::APP_MARKER
        } else {
            scale::BASE_MARKER
        },
        font: if app { font::APP } else { font::BASE },
    }
}

static BASE_LIGHT: Theme = build(Tone::Base, Mode::Light);
static BASE_DARK: Theme = build(Tone::Base, Mode::Dark);
static APP_LIGHT: Theme = build(Tone::App, Mode::Light);
static APP_DARK: Theme = build(Tone::App, Mode::Dark);

/// 네 벌 가운데 하나.
pub fn theme(tone: Tone, mode: Mode) -> &'static Theme {
    match (tone, mode) {
        (Tone::Base, Mode::Light) => &BASE_LIGHT,
        (Tone::Base, Mode::Dark) => &BASE_DARK,
        (Tone::App, Mode::Light) => &APP_LIGHT,
        (Tone::App, Mode::Dark) => &APP_DARK,
    }
}

/// 좁은 창과 터치 환경에서는 기본 밀도를 유지한다.
pub fn compact(t: &'static Theme, width: f32, fine_pointer: bool) -> &'static Theme {
    if t.is_app() || !fine_pointer || width < scale::COMPACT_MIN {
        return t;
    }
    use std::sync::LazyLock;
    fn smaller(mode: Mode) -> Theme {
        let mut theme = build(Tone::Base, mode);
        theme.text = scale::COMPACT_TEXT;
        theme.control.default = scale::COMPACT_HEIGHT;
        theme
    }
    static LIGHT: LazyLock<Theme> = LazyLock::new(|| smaller(Mode::Light));
    static DARK: LazyLock<Theme> = LazyLock::new(|| smaller(Mode::Dark));
    if t.is_dark() { &DARK } else { &LIGHT }
}

impl Theme {
    pub fn space(&self, step: f32) -> f32 {
        if !self.is_app()
            && self.control.default == scale::COMPACT_HEIGHT
            && self.text == scale::COMPACT_TEXT
        {
            step * scale::COMPACT_SPACE
        } else {
            space(step)
        }
    }
}

#[cfg(feature = "window-fonts")]
pub mod window_fonts;
#[cfg(feature = "test-fonts")]
pub use window_fonts as test_fonts;
