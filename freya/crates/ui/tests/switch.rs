//! 스위치의 키, 잠김, 접근성.
#[path = "support/bench.rs"]
mod bench;

use bench::{Bench, Log, NONE};
use freya::prelude::*;
use tokens::Tone;
use ui::{
    accesskit::{Role, Toggled},
    switch::{Switch, SwitchSize},
};

fn space() -> Key {
    Key::Character(" ".into())
}

/// 스위치 셋. 가운데 것은 바꾸면 잠긴다. 셋째는 작다.
fn three() -> Element {
    rect()
        .children((0..3).map(|index| One { index }.into_element()))
        .into_element()
}

#[derive(PartialEq)]
struct One {
    index: usize,
}

impl Component for One {
    fn render(&self) -> impl IntoElement {
        let log = use_consume::<Log>();
        let mut checked = use_state(|| false);
        let mut locked = use_state(|| false);
        let index = self.index;
        Switch::new(checked())
            .size(if index == 2 {
                SwitchSize::Sm
            } else {
                SwitchSize::Default
            })
            .enabled(!locked())
            .label("알림")
            .on_change(move |on: bool| {
                log.log(format!("{index}:{on}"));
                checked.set(on);
                locked.set(index == 1);
            })
    }

    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.index)
    }
}

#[test]
fn space_enter_and_the_pointer_toggle() {
    let mut bench = Bench::new(Tone::App, three);
    bench.tab();
    bench.press(space(), NONE);
    bench.press(Key::Named(NamedKey::Enter), NONE);
    bench.click("switch", 0);
    assert_eq!(bench.log(), ["0:true", "0:false", "0:true"]);
    let node = bench.a11y("switch", 0);
    assert_eq!(node.role(), Role::Switch);
    assert_eq!(node.toggled(), Some(Toggled::True));
    assert_eq!(node.label(), Some("알림"));
}

#[test]
fn a_held_space_toggles_once() {
    let mut bench = Bench::new(Tone::App, three);
    bench.tab();
    bench.down(space(), NONE);
    bench.down(space(), NONE);
    bench.up(Key::Named(NamedKey::Shift));
    assert!(bench.log().is_empty(), "빈칸은 뗄 때 바꾼다");
    bench.up(space());
    assert_eq!(bench.log(), ["0:true"]);
    // 누른 채 떠났다 돌아온다. 뗌은 다른 곳이 듣는다.
    bench.down(space(), NONE);
    bench.back();
    bench.up(space());
    bench.tab();
    assert!(bench.focused("switch", 0));
    assert!(bench.log().is_empty(), "떠나면 없던 일이 된다");
    bench.press(space(), NONE);
    assert_eq!(bench.log(), ["0:false"]);
}

/// 원본은 네이티브 단추가 아니라 잠겨도 포커스가 남는다.
#[test]
fn locking_keeps_the_focus_until_it_moves() {
    let mut bench = Bench::new(Tone::App, three);
    bench.tab();
    bench.tab();
    bench.press(space(), NONE);
    bench.press(space(), NONE);
    bench.click("switch", 1);
    assert_eq!(bench.log(), ["1:true"]);
    assert!(bench.focused("switch", 1));
    assert!(bench.a11y("switch", 1).is_disabled());
    bench.tab();
    assert!(bench.focused("switch", 2));
    bench.back();
    assert!(bench.focused("switch", 0), "떠난 뒤에는 건너뛴다");
}

#[test]
fn the_thumb_moves_to_the_other_end() {
    let mut bench = Bench::new(Tone::Base, three);
    for (index, travel) in [(0, 16.), (2, 12.)] {
        let before = bench.area("switch-thumb", index).min_x();
        bench.click("switch", index);
        assert_eq!(bench.area("switch-thumb", index).min_x() - before, travel);
    }
}
