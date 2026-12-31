//! 데이터가 들어오기 전에도 모든 화면 폭에서 빈 계층 탐색기를 표시할 수 있다.
use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::{Mode, Theme, Tone, theme};
use ui::navigation::{MillerColumns, MillerNavigator};

fn empty_navigator() -> Element {
    let selected = use_state(Vec::new);
    rect()
        .expanded()
        .child(MillerNavigator(MillerColumns {
            label: "계층 탐색".into(),
            columns: vec![],
            selected,
            on_select: None,
        }))
        .into_element()
}

#[test]
fn empty_navigator_has_no_columns_or_step_controls_at_any_breakpoint() {
    for width in [360., 900., 1280.] {
        let (mut test, ()) = TestingRunner::new(
            empty_navigator,
            (width, 480.).into(),
            |runner| {
                runner
                    .provide_root_context(|| -> &'static Theme { theme(Tone::Base, Mode::Light) });
            },
            1.,
        );
        for _ in 0..6 {
            test.handle_events_immediately();
            test.sync_and_update();
        }
        let present = |name: &str| {
            test.find(|node, element| {
                (element.accessibility().builder.class_name() == Some(name)).then_some(node)
            })
            .is_some()
        };
        assert!(present("miller-columns"), "width={width}");
        for slot in ["miller-column", "miller-navigation", "resizable-handle"] {
            assert!(!present(slot), "width={width}, slot={slot}");
        }
    }
}
