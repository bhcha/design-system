//! 아이콘. lucide 1.57.0의 SVG 원문을 `icons/`에 실었다.
use freya::prelude::*;

macro_rules! icons {
    ($($name:ident = $file:literal),* $(,)?) => {
        #[derive(Clone, Copy, Debug, PartialEq, Eq)]
        pub enum Icon { $($name,)* }

        impl Icon {
            pub const ALL: &'static [Icon] = &[$(Icon::$name,)*];

            fn source(self) -> (&'static str, &'static [u8]) {
                match self {
                    $(Icon::$name => ($file, include_bytes!(concat!("../icons/", $file, ".svg"))),)*
                }
            }
        }
    };
}

icons!(
    ArrowUp = "arrow-up",
    Square = "square",
    X = "x",
    ChevronDown = "chevron-down",
    Check = "check",
    Copy = "copy",
    Ellipsis = "ellipsis",
    HardDrive = "hard-drive",
    KeyRound = "key-round",
    Link2 = "link-2",
    SquareTerminal = "square-terminal",
    Info = "info",
    User = "user",
    Sparkle = "sparkle",
    Calendar = "calendar",
    PanelLeft = "panel-left",
    Play = "play",
    Pause = "pause",
    RotateCcw = "rotate-ccw",
);

/// 정사각 아이콘. 뜻은 곁의 글이나 버튼의 이름이 전하므로 접근성 트리에서 숨긴다.
pub fn icon(icon: Icon, size: f32, color: Color) -> SvgViewer {
    SvgViewer::new(icon.source())
        .width(Size::px(size))
        .height(Size::px(size))
        .color(color)
        .a11y_builder(|node| node.set_hidden())
}
