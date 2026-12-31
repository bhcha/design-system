//! 글꼴 파일과 이름. 파일의 출처와, `DS`로 시작하는 것을 어떻게 고쳤는지는 `assets/fonts/SOURCES.md`에 있다.
use crate::Weight;

/// 등록할 글꼴 파일 하나. 이름이 같은 파일은 이 차례대로 넣는다(latin 다음 latin-ext).
#[derive(Clone, Copy, Debug)]
pub struct FontFile {
    pub family: &'static str,
    pub file: &'static str,
    pub bytes: &'static [u8],
}

macro_rules! font {
    ($family:literal, $file:literal) => {
        FontFile {
            family: $family,
            file: $file,
            bytes: include_bytes!(concat!("../../../assets/fonts/", $file)),
        }
    };
}

pub static FONT_FILES: [FontFile; 11] = [
    font!("Inter Variable", "inter-latin-wght-normal.woff2"),
    font!("Inter Variable", "inter-latin-ext-wght-normal.woff2"),
    font!("Geist Variable", "geist-latin-wght-normal.woff2"),
    font!("Geist Variable", "geist-latin-ext-wght-normal.woff2"),
    font!("Pretendard Variable", "PretendardVariable.woff2"),
    font!("DS Hangul 400", "ds-hangul-400.woff2"),
    font!("DS Hangul 450", "ds-hangul-450.woff2"),
    font!("DS Hangul 500", "ds-hangul-500.woff2"),
    font!("DS Hangul 600", "ds-hangul-600.woff2"),
    font!("DS Geist Book", "ds-geist-book-latin.woff2"),
    font!("DS Geist Book", "ds-geist-book-latin-ext.woff2"),
];

/// Pretendard의 위와 아래 높이. 글자 크기의 배수다.
pub(crate) const HANGUL_ASCENT: f32 = 0.9524;
pub(crate) const HANGUL_DESCENT: f32 = 0.2412;

type Stack = &'static [&'static str];

/// 글꼴 이름 줄. 앞의 글꼴에 없는 글자를 뒤의 글꼴이 그린다.
#[derive(Clone, Debug, PartialEq)]
pub struct Fonts {
    normal: Stack,
    book: Stack,
    medium: Stack,
    semibold: Stack,
    /// 고정폭. 저장소에 싣지 않고 OS의 글꼴을 쓴다.
    pub mono: Stack,
}

impl Fonts {
    /// 굵기에 맞는 이름 줄. 앱 톤의 한글은 굵기마다 파일이 다르다.
    pub fn stack(&self, weight: Weight) -> Stack {
        match weight {
            Weight::Normal => self.normal,
            Weight::Book => self.book,
            Weight::Medium => self.medium,
            Weight::Semibold => self.semibold,
        }
    }
}

const MONO: Stack = &[
    "SFMono-Regular",
    "Menlo",
    "Monaco",
    "Consolas",
    "DejaVu Sans Mono",
];
/// 기본 톤의 450은 500으로 그려진다. 이 굵기를 쓰는 컴포넌트가 없어 파일을 따로 만들지 않았다.
const BASE_STACK: Stack = &["Inter Variable", "Pretendard Variable"];

pub(crate) const BASE: Fonts = Fonts {
    normal: BASE_STACK,
    book: BASE_STACK,
    medium: BASE_STACK,
    semibold: BASE_STACK,
    mono: MONO,
};

pub(crate) const APP: Fonts = Fonts {
    normal: &["Geist Variable", "DS Hangul 400", "Pretendard Variable"],
    book: &["DS Geist Book", "DS Hangul 450", "Pretendard Variable"],
    medium: &["Geist Variable", "DS Hangul 500", "Pretendard Variable"],
    semibold: &["Geist Variable", "DS Hangul 600", "Pretendard Variable"],
    mono: MONO,
};
