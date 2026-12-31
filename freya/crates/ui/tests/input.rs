//! 입력칸. 한글 조합은 입력기 이벤트를 재생한다. 실제 입력기는 사람이 본다.
#[path = "support/bench.rs"]
mod bench;

use bench::{Bench, Log, NONE};
use freya::prelude::*;
use tokens::Tone;
use ui::{accesskit::Invalid, button::Button, input::Input};

const LONG: &str = "Design Desk와 Notes를 함께 쓰는 방법을 정리해 둔 아주 긴 이름이다";

fn enter() -> Key {
    Key::Named(NamedKey::Enter)
}

/// 값을 화면 밖에서 읽고 바꾼다.
fn value_of(index: usize) -> State<String> {
    use_consume::<[State<String>; 3]>()[index]
}

/// 입력칸 셋. 둘째는 보내면 잠기고, 셋째는 잘못된 값이다.
fn three() -> Element {
    use_provide_context(|| {
        [
            State::create(String::new()),
            State::create("가나다".to_string()),
            State::create(LONG.to_string()),
        ]
    });
    rect()
        .width(Size::fill())
        .spacing(8.)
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
        let mut locked = use_state(|| false);
        let index = self.index;
        let value = value_of(index);
        rect().width(Size::fill()).child(
            Input::new(value)
                .label("이름")
                .placeholder("이름을 적으세요")
                .enabled(!locked())
                .invalid(index == 2)
                .on_submit(move |text: String| {
                    log.log(format!("submit:{text}"));
                    locked.set(index == 1);
                }),
        )
    }

    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.index)
    }
}

fn bench() -> Bench {
    Bench::new(Tone::App, three)
}

/// 화면에 그려진 글과 밑줄. 안내 글도 나온다.
fn spans(bench: &Bench, index: usize) -> Vec<(String, bool)> {
    bench
        .test
        .find_many(|_, element| Paragraph::try_downcast(element))
        .remove(index)
        .spans
        .iter()
        .filter(|span| !span.text.is_empty())
        .map(|span| {
            let line = span.text_style_data.text_decoration == Some(TextDecoration::Underline);
            (span.text.to_string(), line)
        })
        .collect()
}

fn shown(bench: &Bench, index: usize) -> String {
    spans(bench, index)
        .into_iter()
        .map(|(text, _)| text)
        .collect()
}

/// 글 칸 안에서 글이 왼쪽으로 밀린 거리.
fn scrolled(bench: &Bench, index: usize) -> f32 {
    let paragraph = bench
        .test
        .find_many(|node, element| Paragraph::try_downcast(element).map(|_| node.layout().area))
        .remove(index);
    // 테두리 1과 앱 톤의 여백 12.
    bench.area("input", index).min_x() + 13. - paragraph.min_x()
}

#[test]
fn enter_submits_the_value_as_it_is() {
    let mut bench = bench();
    bench.click("input", 0);
    bench.press(enter(), NONE);
    bench.write(" 안녕 ");
    bench.press(enter(), NONE);
    bench.press(enter(), Modifiers::SHIFT);
    for modifiers in [Modifiers::CONTROL, Modifiers::ALT, Modifiers::META] {
        bench.press(enter(), modifiers);
    }
    assert_eq!(bench.log(), ["submit:", "submit: 안녕 ", "submit: 안녕 "]);
    assert_eq!(shown(&bench, 0), " 안녕 ", "줄이 바뀌지 않는다");
}

#[test]
fn hangul_composition() {
    let mut bench = bench();
    bench.click("input", 0);
    for text in ["ㅎ", "하", "한"] {
        bench.preedit(text);
        assert_eq!(spans(&bench, 0), [(text.to_string(), true)]);
    }
    bench.press(enter(), NONE);
    assert!(
        bench.log().is_empty(),
        "조합을 끝내는 Enter는 보내지 않는다"
    );
    bench.commit("한");
    assert_eq!(spans(&bench, 0), [("한".to_string(), false)]);
    for text in ["ㄱ", "그", "글"] {
        bench.preedit(text);
    }
    bench.commit("글");
    bench.press(enter(), NONE);
    assert_eq!(bench.log(), ["submit:한글"]);
    // 버린 조합은 남지 않는다.
    bench.preedit("ㅏ");
    bench.preedit("");
    assert_eq!(shown(&bench, 0), "한글");
}

#[test]
fn leaving_keeps_the_composing_text() {
    let mut bench = bench();
    bench.click("input", 0);
    bench.write("가");
    bench.preedit("나");
    bench.tab();
    assert!(bench.focused("input", 1));
    assert_eq!(spans(&bench, 0), [("가나".to_string(), false)]);
    assert_eq!(shown(&bench, 1), "가나다", "옆 칸에 새지 않는다");
}

#[test]
fn tab_selects_all_and_the_pointer_does_not() {
    let mut bench = bench();
    bench.tab();
    bench.tab();
    assert!(bench.focused("input", 1));
    bench.preedit("하");
    bench.commit("하");
    assert_eq!(shown(&bench, 1), "하", "고른 글을 조합 글이 대신한다");
    bench.click("input", 0);
    bench.click("input", 1);
    bench.write("나");
    assert_eq!(shown(&bench, 1), "하나");
}

/// Tab을 누른 적이 있어도 포인터로 들어온 칸은 글을 고르지 않는다. 고르면 다음 글자가 값을 지운다.
#[test]
fn an_old_tab_does_not_select_what_the_pointer_enters() {
    // Tab이 이 칸을 떠났다가, 포인터가 돌아온다.
    let mut bench = bench();
    bench.tab();
    bench.write("A");
    bench.tab();
    bench.click("input", 0);
    bench.write("Y");
    assert_eq!(shown(&bench, 0), "AY");

    // Tab이 버튼으로 갔다. key up을 놓쳐도 같다.
    for released in [true, false] {
        let mut bench = Bench::new(Tone::App, button_then_field);
        let tab = Key::Named(NamedKey::Tab);
        bench.down(tab.clone(), NONE);
        if released {
            bench.up(tab);
        }
        assert!(bench.focused("button", 0));
        bench.click("input", 0);
        bench.write("X");
        assert_eq!(shown(&bench, 0), "가나다X");
    }
}

fn button_then_field() -> Element {
    let value = use_state(|| "가나다".to_string());
    rect()
        .width(Size::fill())
        .spacing(8.)
        .child(Button::new().label("앞"))
        .child(Input::new(value))
        .into_element()
}

/// 조합하던 칸을 떠나면 입력기의 늦은 확정이 새 칸에 온다. 이미 앞 칸에 남긴 글이다.
#[test]
fn a_late_commit_does_not_enter_the_next_field() {
    let mut bench = bench();
    bench.click("input", 0);
    bench.preedit("한");
    bench.click("input", 1);
    bench.commit("한");
    assert_eq!(shown(&bench, 0), "한");
    assert_eq!(shown(&bench, 1), "가나다");
    // 한 번만 버린다. 새 조합은 제대로 들어간다.
    bench.preedit("한");
    bench.commit("한");
    assert_eq!(shown(&bench, 1), "가나다한");
}

#[test]
fn long_text_follows_the_cursor_and_rewinds() {
    let mut bench = bench();
    bench.tab();
    bench.back();
    assert!(bench.focused("input", 2));
    assert_eq!(
        scrolled(&bench, 2),
        0.,
        "Tab으로 들어오면 앞에서부터 보인다"
    );
    bench.press(Key::Named(NamedKey::End), NONE);
    let end = scrolled(&bench, 2);
    assert!(end > 0.);
    bench.write(" 끝에 더 적는다");
    assert!(scrolled(&bench, 2) > end + 10., "넣은 글까지 민다");
    bench.press(Key::Named(NamedKey::Home), NONE);
    assert_eq!(scrolled(&bench, 2), 0.);
    bench.press(Key::Named(NamedKey::End), NONE);
    bench.tab();
    assert_eq!(scrolled(&bench, 2), 0., "나가면 앞으로 되감는다");
}

#[test]
fn a_field_that_locked_on_submit_lets_tab_go_on() {
    let mut bench = bench();
    bench.click("input", 1);
    bench.press(enter(), NONE);
    bench.write("더");
    assert_eq!(shown(&bench, 1), "가나다");
    bench.tab();
    assert!(bench.focused("input", 2));
}

/// 값은 글 칸에 적지 않는다. 적으면 Freya가 이름을 덮는다. 낭독기는 안의 글 범위에서 읽는다.
#[test]
fn accessibility() {
    let bench = bench();
    let fields = bench.test.find_many(|_, element| {
        let node = &element.accessibility().builder;
        (node.role() == AccessibilityRole::TextInput).then(|| node.clone())
    });
    assert_eq!(fields.len(), 3);
    assert_eq!(fields[0].label(), Some("이름"));
    assert_eq!(fields[0].placeholder(), Some("이름을 적으세요"));
    assert_eq!(fields[0].invalid(), None);
    for field in &fields {
        assert_eq!(field.label(), Some("이름"));
        assert_eq!((field.value(), field.description()), (None, None));
    }
    let runs = bench.test.find_many(|_, element| {
        let node = &element.accessibility().builder;
        let lengths = || node.character_lengths().len();
        (node.role() == AccessibilityRole::TextRun).then(lengths)
    });
    assert_eq!(runs, [3, LONG.chars().count()], "안내 글은 범위가 아니다");
    assert_eq!(fields[2].invalid(), Some(Invalid::True));
}

/// 둘째 칸에 포인터를 올리면 첫 칸이 통째로 사라진다. 조합 중에도 앱이 화면을 바꿀 수 있다.
fn vanishing() -> Element {
    use_provide_context(|| [0; 3].map(|_| State::create(String::new())));
    let mut there = use_state(|| true);
    rect()
        .width(Size::fill())
        .spacing(8.)
        .maybe_child(there().then(|| Input::new(value_of(0)).label("첫 칸")))
        .child(
            rect()
                .key("second")
                .width(Size::fill())
                .on_pointer_enter(move |_| there.set(false))
                .child(Input::new(value_of(1)).label("둘째 칸")),
        )
        .into_element()
}

#[test]
fn a_late_commit_from_a_removed_field_is_dropped() {
    let mut bench = Bench::new(Tone::App, vanishing);
    bench.click("input", 0);
    bench.preedit("한");
    bench.click("input", 1);
    let left = bench
        .test
        .find_many(|_, element| Paragraph::try_downcast(element));
    assert_eq!(left.len(), 1, "첫 칸이 사라졌다");
    bench.click("input", 0);
    bench.commit("한");
    assert!(spans(&bench, 0).iter().all(|(text, _)| text != "한"));
    bench.commit("글");
    assert_eq!(shown(&bench, 0), "글");
}

/// 끝내 오지 않은 확정을 오래 기다리지 않는다. 한참 뒤에 새로 적은 같은 글은 남는다.
#[test]
fn a_commit_that_never_came_is_forgotten() {
    let mut bench = bench();
    bench.click("input", 0);
    bench.preedit("한");
    bench.click("input", 1);
    std::thread::sleep(std::time::Duration::from_millis(1100));
    bench.commit("한");
    assert_eq!(shown(&bench, 1), "가나다한");
}
