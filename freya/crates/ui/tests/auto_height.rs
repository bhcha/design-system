//! 자동 높이. `docs/design.md`의 채팅 입력칸 "끝난 기준" 7이다.
mod support;

use freya::prelude::*;
use support::{Desk, Setup};
use tokens::Tone;
use ui::chat_composer::ComposerLayout;

const LINES: [usize; 6] = [1, 2, 3, 5, 8, 12];

fn lines(count: usize) -> String {
    vec!["Sample 한글 줄"; count].join("\n")
}

/// 톤마다 (글 줄의 높이, 아래 줄의 버튼 높이).
fn sizes(tone: Tone) -> (f32, f32) {
    match tone {
        Tone::Base => (24., 32.),
        Tone::App => (20., 28.),
    }
}

fn field_height(tone: Tone, count: usize, least: f32) -> f32 {
    (sizes(tone).0 * count as f32 + 16.).clamp(least, 160.)
}

#[test]
fn criterion_7_the_shell_grows_with_the_lines_and_stops() {
    for tone in [Tone::Base, Tone::App] {
        for count in LINES {
            let desk = Desk::new(Setup {
                tone,
                value: lines(count),
                ..Setup::default()
            });
            let expected = 1. + field_height(tone, count, 64.) + (6. + sizes(tone).1 + 8.) + 1.;
            let height = desk.area("input-group").height();
            assert_eq!(height, expected, "{tone:?} {count}줄");
        }
    }
}

#[test]
fn criterion_7_while_typing() {
    let mut desk = Desk::focused(Setup::default());
    let mut heights = vec![desk.area("input-group").height()];
    for _ in 1..12 {
        desk.write("줄");
        desk.press(NamedKey::Enter, Modifiers::SHIFT);
        heights.push(desk.area("input-group").height());
    }
    let expected: Vec<f32> = (1..=12)
        .map(|count| 44. + field_height(Tone::App, count, 64.))
        .collect();
    assert_eq!(heights, expected);
    desk.letters("a", Modifiers::ctrl_or_meta());
    desk.press(NamedKey::Backspace, Modifiers::empty());
    assert_eq!(desk.area("input-group").height(), heights[0]);
}

#[test]
fn an_empty_field_and_the_inline_shell() {
    for (tone, stacked, inline) in [(Tone::Base, 112., 38.), (Tone::App, 108., 40.)] {
        for (layout, expected) in [
            (ComposerLayout::Stacked, stacked),
            (ComposerLayout::Inline, inline),
        ] {
            let desk = Desk::new(Setup {
                tone,
                layout,
                ..Setup::default()
            });
            assert_eq!(
                desk.area("input-group").height(),
                expected,
                "{tone:?} {layout:?}"
            );
        }
    }
}

/// 커서가 있는 끝 줄이 보여야 한다.
#[test]
fn the_scroll_follows_the_cursor() {
    let mut desk = Desk::focused(Setup {
        value: lines(14),
        ..Setup::default()
    });
    // 끝 줄의 아래 끝은 문단의 끝에서 여백 8을 뺀 자리다. Chrome처럼 커서까지만 보이므로 줄의 끝 2px쯤은 가린다.
    let bottom_gap =
        |desk: &Desk| desk.paragraph_area().max_y() - 8. - desk.area("input-group-control").max_y();
    desk.press(NamedKey::End, Modifiers::ctrl_or_meta());
    assert!(
        (0. ..=3.).contains(&bottom_gap(&desk)),
        "{}",
        bottom_gap(&desk)
    );
    desk.press(NamedKey::Enter, Modifiers::SHIFT);
    desk.write("끝");
    assert!(
        (0. ..=3.).contains(&bottom_gap(&desk)),
        "{}",
        bottom_gap(&desk)
    );
    desk.press(NamedKey::Home, Modifiers::ctrl_or_meta());
    let top = desk.paragraph_area().min_y() - desk.area("input-group-control").min_y();
    assert!(top.abs() <= 1., "{top}");
    // 위를 보는 동안 밖에서 온 것이 없으면 스크롤이 그대로다.
    desk.write("처음");
    let top = desk.paragraph_area().min_y() - desk.area("input-group-control").min_y();
    assert!(top.abs() <= 1., "{top}");
}

/// 앱 톤 2배에서는 꾸밈 있는 문단의 줄이 0.5 높다. 값이 바뀌면 `docs/report.md`를 고친다.
#[test]
fn known_gap_at_two_times() {
    for (tone, extra) in [(Tone::Base, 0.), (Tone::App, 0.5)] {
        let desk = Desk::new(Setup {
            tone,
            scale: 2.,
            value: lines(5),
            ..Setup::default()
        });
        let expected = field_height(tone, 5, 64.) + extra * 5.;
        assert_eq!(desk.area("input-group-control").height(), expected);
    }
}
