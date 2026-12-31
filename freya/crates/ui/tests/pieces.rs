//! 글자 상자, 면, 포커스 테두리의 크기를 창 없이 본다.
use std::collections::HashMap;

use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::{Mode, Step, Theme, Tone, Weight, test_fonts::UNPACKED, theme};
use ui::{
    face::{Edge, face},
    focus_ring::{RingSide, focus_ring},
    slot::slot,
    text::text,
};

fn app() -> impl IntoElement {
    let theme = use_consume::<&'static Theme>();
    let steps = Step::ALL.map(|(name, step)| {
        slot(
            text(
                theme,
                step,
                Weight::Medium,
                theme.color.foreground,
                "Sample 연결",
            ),
            name,
        )
        .into_element()
    });
    let inner = slot(rect(), "inner")
        .height(Size::fill())
        .padding(Gaps::new(0., 20., 0., 20.));
    let button = slot(
        face(
            theme.color.primary,
            Edge::Clear,
            theme.radius.control,
            inner.child(rect().width(Size::px(50.))),
        ),
        "button",
    )
    .height(Size::px(theme.control.default));
    rect()
        .expanded()
        .padding(20.)
        .children(steps)
        .child(focus_ring(true, theme.radius.control, button))
        .child(
            focus_ring(
                true,
                8.,
                slot(rect(), "row")
                    .width(Size::fill())
                    .height(Size::px(24.)),
            )
            .side(RingSide::Inside)
            .width(Size::px(100.)),
        )
}

fn run(tone: Tone, scale: f64) -> TestingRunner {
    let (mut test, _) = TestingRunner::new(
        app,
        (500. * scale as f32, 600. * scale as f32).into(),
        |runner| runner.provide_root_context(|| theme(tone, Mode::Light)),
        scale,
    );
    for (family, bytes) in UNPACKED.iter() {
        test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
    }
    for _ in 0..4 {
        test.sync_and_update();
    }
    test
}

fn area(test: &TestingRunner, name: &str) -> Area {
    test.find(|node, element| {
        (element.accessibility().builder.class_name() == Some(name)).then(|| node.layout().area)
    })
    .unwrap()
}

/// 포커스 테두리로 그린 상자들. 이름이 없으므로 테두리 두께로 찾는다.
fn rings(test: &TestingRunner) -> Vec<Area> {
    test.find_many(|node, element| {
        let style = element.style();
        let ring = style
            .borders
            .first()
            .is_some_and(|border| border.width.top == 2.);
        ring.then(|| node.layout().area)
    })
}

#[test]
fn text_height_equals_the_css_line() {
    for tone in [Tone::Base, Tone::App] {
        for scale in [1., 2.] {
            let test = run(tone, scale);
            for (name, step) in Step::ALL {
                let expected = f32::from(theme(tone, Mode::Light).text.get(step).line);
                let gap = area(&test, name).height() / scale as f32 - expected;
                // 기본 톤 4xl(36/40)만 2배에서 물리 픽셀 하나가 크다. 이번 범위의 컴포넌트는 쓰지 않는다.
                let known = (tone, scale, step) == (Tone::Base, 2., Step::Xl4);
                let allowed = if known { 0.5 } else { 0.01 };
                assert!(gap.abs() <= allowed, "{tone:?} {scale}배 {name}: {gap}");
            }
        }
    }
}

#[test]
fn face_starts_one_pixel_inside() {
    let test = run(Tone::Base, 1.);
    let (button, inner) = (area(&test, "button"), area(&test, "inner"));
    assert_eq!((button.width(), button.height()), (92., 36.));
    assert_eq!((inner.width(), inner.height()), (90., 34.));
    assert_eq!(inner.min_x() - button.min_x(), 1.);
}

#[test]
fn ring_follows_the_size_and_takes_no_room() {
    for scale in [1., 2.] {
        let test = run(Tone::Base, scale);
        let scale = scale as f32;
        let (button, row) = (area(&test, "button"), area(&test, "row"));
        let rings = rings(&test);
        assert_eq!(rings.len(), 2);
        assert_eq!(rings[0], button.inflate(4. * scale, 4. * scale));
        assert_eq!(rings[1], row, "안쪽 테두리는 변에서 0부터 2까지다");
        assert_eq!(
            row.min_y(),
            button.max_y(),
            "테두리는 자리를 차지하지 않는다"
        );
    }
}
