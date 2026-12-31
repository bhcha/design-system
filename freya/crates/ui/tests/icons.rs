//! 실은 아이콘이 모두 준 색으로 그려지는가. 그림은 시험의 임시 폴더에 남긴다.
use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::{Mode, Tone, theme};
use ui::icon::{Icon, icon};

const GAP: f32 = 8.;
const ICON: f32 = 48.;

fn sheet() -> impl IntoElement {
    let theme = theme(Tone::App, Mode::Light);
    rect().horizontal().spacing(GAP).padding(GAP).children(
        Icon::ALL
            .iter()
            .map(|one| icon(*one, ICON, theme.color.ring).into_element()),
    )
}

fn blank() -> impl IntoElement {
    rect()
}

#[test]
fn icons_are_drawn_and_hidden_from_readers() {
    let size = Size2D::new(GAP + (ICON + GAP) * Icon::ALL.len() as f32, ICON + GAP * 2.);
    let (mut test, ()) = TestingRunner::new(sheet, size, |_| {}, 1.);
    test.sync_and_update();
    let hidden = test.find_many(|_, element| {
        let builder = element.accessibility().builder.clone();
        (builder.role() == AccessibilityRole::SvgRoot).then(|| builder.is_hidden())
    });
    assert_eq!(hidden, vec![true; Icon::ALL.len()]);
    let (mut empty, ()) = TestingRunner::new(blank, size, |_| {}, 1.);
    assert_ne!(test.render().as_bytes(), empty.render().as_bytes());
    test.render_to_file(std::path::Path::new(env!("CARGO_TARGET_TMPDIR")).join("icons.png"));
}
