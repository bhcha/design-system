//! 한글 조합과 Enter. `docs/design.md`의 채팅 입력칸 "끝난 기준" 1부터 6이다.
//!
//! 입력기 이벤트를 재생한다. 실제 입력기는 사람이 본다.
mod support;

use freya::prelude::*;
use support::{Desk, Setup};
use ui::{accesskit::Node, chat_composer::ComposerStatus};

const NONE: Modifiers = Modifiers::empty();

fn compose(desk: &mut Desk) {
    for text in ["ㅎ", "하", "한"] {
        desk.preedit(text);
        assert_eq!(desk.value(), text);
        assert_eq!(desk.spans(), [(text.to_string(), true)]);
        assert!(!desk.disabled("chat-composer-submit"));
    }
}

#[test]
fn criterion_1_composing_text_is_in_the_value_with_an_underline() {
    let mut desk = Desk::focused(Setup::default());
    assert!(desk.disabled("chat-composer-submit"));
    compose(&mut desk);
}

#[test]
fn criterion_2_enter_while_composing_does_nothing() {
    let mut desk = Desk::focused(Setup::default());
    compose(&mut desk);
    desk.press(NamedKey::Enter, NONE);
    desk.press(NamedKey::Enter, Modifiers::SHIFT);
    assert_eq!(desk.log(), [""; 0]);
    assert_eq!(desk.value(), "한");
    assert_eq!(desk.spans(), [("한".to_string(), true)], "조합이 이어진다");
}

#[test]
fn criterion_3_the_button_sends_the_composing_text_once() {
    let mut desk = Desk::focused(Setup {
        value: "오늘은 ".into(),
        ..Setup::default()
    });
    desk.press(NamedKey::End, NONE);
    desk.preedit("한");
    desk.click("chat-composer-submit");
    assert_eq!(desk.log(), ["submit:오늘은 한"]);
    assert!(desk.focused_slot("chat-composer-submit"));
}

#[test]
fn criterion_4_a_commit_does_not_enter_twice() {
    let mut desk = Desk::focused(Setup::default());
    compose(&mut desk);
    desk.commit("한");
    assert_eq!(desk.value(), "한");
    assert_eq!(desk.spans(), [("한".to_string(), false)]);
    for text in ["ㄱ", "그", "글"] {
        desk.preedit(text);
        assert_eq!(desk.value(), format!("한{text}"));
    }
    desk.commit("글");
    assert_eq!(desk.value(), "한글");
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), ["submit:한글"]);
}

#[test]
fn criterion_5_losing_focus_keeps_the_composing_text() {
    let mut desk = Desk::focused(Setup::default());
    compose(&mut desk);
    desk.press(NamedKey::Tab, NONE);
    assert!(desk.focused_slot("action"));
    assert_eq!(desk.value(), "한");
    assert_eq!(desk.spans(), [("한".to_string(), false)]);
}

#[test]
fn criterion_6_enter_sends_once_and_shift_enter_breaks_the_line() {
    let mut desk = Desk::focused(Setup::default());
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), [""; 0], "빈 값");
    assert_eq!(desk.value(), "");
    desk.write("  ");
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), [""; 0], "빈칸뿐");
    assert_eq!(desk.value(), "  ");

    desk.write("첫 줄");
    desk.press(NamedKey::Enter, Modifiers::SHIFT);
    desk.write("둘째 줄 ");
    assert_eq!(desk.value(), "  첫 줄\n둘째 줄 ");
    for modifiers in [Modifiers::ALT, Modifiers::CONTROL, Modifiers::META] {
        desk.press(NamedKey::Enter, modifiers);
    }
    assert_eq!(desk.log(), [""; 0]);
    desk.down(NamedKey::Enter, NONE);
    desk.down(NamedKey::Enter, NONE);
    desk.down(NamedKey::Enter, NONE);
    desk.up(NamedKey::Enter);
    assert_eq!(desk.log(), ["submit:  첫 줄\n둘째 줄 "], "다듬지 않는다");
    assert_eq!(desk.value(), "  첫 줄\n둘째 줄 ");
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log().len(), 1, "뗀 뒤에는 다시 보낸다");
}

#[test]
fn a_cleared_value_empties_the_field_and_typing_goes_on() {
    let mut desk = Desk::focused(Setup {
        clear: true,
        ..Setup::default()
    });
    desk.write("안녕 👋");
    desk.press(NamedKey::Enter, NONE);
    assert_eq!((desk.value(), desk.log().len()), (String::new(), 1));
    desk.write("또");
    desk.write("왔다");
    assert_eq!(desk.value(), "또왔다");
}

#[test]
fn composing_replaces_the_selection_and_cancelling_leaves_nothing() {
    let mut desk = Desk::focused(Setup {
        value: "가나다".into(),
        ..Setup::default()
    });
    desk.letters("a", Modifiers::ctrl_or_meta());
    desk.preedit("하");
    assert_eq!(desk.value(), "하");
    desk.preedit("");
    assert_eq!(desk.value(), "");
    assert!(desk.disabled("chat-composer-submit"));
}

#[test]
fn a_new_line_replaces_the_selection() {
    let mut desk = Desk::focused(Setup {
        value: "가나다".into(),
        ..Setup::default()
    });
    desk.letters("a", Modifiers::ctrl_or_meta());
    desk.press(NamedKey::Enter, Modifiers::SHIFT);
    assert_eq!(desk.value(), "\n");
}

#[test]
fn moving_the_cursor_settles_the_composing_text() {
    let mut desk = Desk::focused(Setup::default());
    desk.write("가");
    desk.preedit("나");
    desk.press(NamedKey::ArrowLeft, NONE);
    desk.write("다");
    assert_eq!(desk.value(), "가다나");
    assert_eq!(desk.spans(), [("가다나".to_string(), false)]);
    assert!(desk.focused_slot("input-group-control"));
}

#[test]
fn shift_does_not_break_the_composition() {
    let mut desk = Desk::focused(Setup::default());
    desk.preedit("이");
    desk.down(NamedKey::Shift, Modifiers::SHIFT);
    desk.preedit("있");
    desk.up(NamedKey::Shift);
    desk.commit("있");
    assert_eq!(desk.value(), "있");
}

#[test]
fn enter_while_responding_is_refused_and_announced() {
    let mut desk = Desk::focused(Setup {
        value: "글".into(),
        status: ComposerStatus::Responding,
        stop: true,
        ..Setup::default()
    });
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), [""; 0]);
    assert_eq!(desk.value(), "글");
    assert_eq!(desk.announced(), "응답이 끝나면 보낼 수 있습니다");
    desk.click("chat-composer-submit");
    assert_eq!(desk.log(), ["stop"]);
}

#[test]
fn the_button_keeps_focus_when_its_meaning_changes() {
    let mut desk = Desk::focused(Setup {
        value: "글".into(),
        stop: true,
        ..Setup::default()
    });
    desk.press(NamedKey::Tab, NONE);
    desk.press(NamedKey::Tab, NONE);
    assert!(desk.focused_slot("chat-composer-submit"));
    assert_eq!(desk.announced(), "");
    desk.down(NamedKey::Enter, NONE);
    let mut status = desk.status;
    desk.test.run_in(|| status.set(ComposerStatus::Responding));
    desk.settle();
    assert!(desk.focused_slot("chat-composer-submit"));
    assert_eq!(desk.announced(), "보내기 버튼이 중지로 바뀌었습니다");
    desk.down(NamedKey::Enter, NONE);
    desk.up(NamedKey::Enter);
    assert_eq!(desk.log(), ["submit:글"], "눌린 채 되풀이된 Enter");
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), ["stop"]);
}

#[test]
fn a_blocked_button_takes_focus_and_does_not_send() {
    let mut desk = Desk::focused(Setup {
        value: "글".into(),
        send_blocked: true,
        ..Setup::default()
    });
    desk.press(NamedKey::Enter, NONE);
    desk.click("chat-composer-submit");
    assert!(desk.focused_slot("chat-composer-submit"));
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), [""; 0]);
}

#[test]
fn a_press_outside_drops_the_focus() {
    let mut desk = Desk::focused(Setup::default());
    desk.preedit("한");
    desk.click_at((480., 380.));
    assert!(!desk.focused_slot("input-group-control"));
    assert_eq!(desk.value(), "한");
    assert_eq!(desk.spans(), [("한".to_string(), false)]);
}

/// Freya는 확정 글에 그때 눌린 수식 키를 함께 싣는다. 단축키로 읽으면 글자를 잃는다.
#[test]
fn a_commit_with_a_held_modifier_is_not_a_shortcut() {
    for modifiers in [Modifiers::CONTROL, Modifiers::META, Modifiers::ALT] {
        let mut desk = Desk::focused(Setup::default());
        desk.preedit("한");
        desk.preedit("");
        desk.letters("한", modifiers);
        assert_eq!(desk.value(), "한", "{modifiers:?}");
        // 영문 한 글자를 확정해도 조합 바로 뒤면 글이다.
        desk.preedit("a");
        desk.preedit("");
        desk.letters("a", modifiers);
        assert_eq!(desk.value(), "한a", "{modifiers:?}");
        assert!(desk.spans().iter().all(|(_, underline)| !underline));
    }
}

#[test]
fn a_shortcut_that_is_not_ours_types_nothing() {
    let mut desk = Desk::focused(Setup::default());
    desk.write("가");
    for modifiers in [Modifiers::CONTROL, Modifiers::META] {
        desk.letters("s", modifiers);
        desk.letters(" ", modifiers);
    }
    assert_eq!(desk.value(), "가");
}

/// 우리가 굳힌 뒤 입력기가 같은 글을 늦게 확정해 보낸다.
#[test]
fn a_late_commit_of_the_settled_text_is_dropped_once() {
    let click = |desk: &mut Desk| desk.click("input-group-control");
    let arrow = |desk: &mut Desk| desk.press(NamedKey::ArrowRight, NONE);
    for (settle, empty_first) in [
        (&click as &dyn Fn(&mut Desk), true),
        (&click, false),
        (&arrow, true),
        (&arrow, false),
    ] {
        let mut desk = Desk::focused(Setup::default());
        desk.write("가");
        desk.preedit("한");
        settle(&mut desk);
        assert_eq!(desk.value(), "가한");
        if empty_first {
            desk.preedit("");
        }
        desk.write("한");
        assert_eq!(desk.value(), "가한", "늦은 확정");
        desk.preedit("한");
        desk.commit("한");
        assert_eq!(desk.value(), "가한한", "새로 조합한 같은 글자");
        desk.write("한");
        assert_eq!(desk.value(), "가한한한", "한 번만 버린다");
    }
}

#[test]
fn typing_the_same_letter_again_is_kept() {
    let mut desk = Desk::focused(Setup::default());
    desk.preedit("ㅏ");
    desk.click("input-group-control");
    desk.typed("ㅏ", Code::KeyK);
    assert_eq!(desk.value(), "ㅏㅏ", "자판에서 친 글자");
    desk.preedit("a");
    desk.click("input-group-control");
    desk.typed("a", Code::KeyA);
    assert_eq!(desk.value(), "ㅏㅏaa");
    // 곧바로 세 번째로 누르면 줄 전체를 고른다. 새 무대에서 본다.
    let mut desk = Desk::focused(Setup::default());
    desk.preedit("하");
    desk.click("input-group-control");
    desk.preedit("하");
    desk.commit("하");
    assert_eq!(desk.value(), "하하", "새 조합");
}

/// 앱이 조합 중에 값을 비웠다. 늦게 온 확정이 빈 칸에 들어가지 않는다.
#[test]
fn a_late_commit_does_not_return_after_the_app_clears_the_value() {
    let mut desk = Desk::focused(Setup::default());
    desk.preedit("한");
    let mut value = desk.value;
    desk.test.run_in(|| value.set(String::new()));
    desk.settle();
    assert_eq!(desk.value(), "");
    desk.commit("한");
    assert_eq!(desk.value(), "");
    desk.commit("글");
    assert_eq!(desk.value(), "글");
}

/// 버튼으로 보내면 버튼이 포커스를 가져간다. 그때 온 확정은 글 칸에 닿지 않는다.
#[test]
fn a_late_commit_after_the_button_goes_nowhere() {
    let mut desk = Desk::focused(Setup {
        clear: true,
        ..Setup::default()
    });
    desk.preedit("한");
    desk.click("chat-composer-submit");
    desk.commit("한");
    assert_eq!(desk.log(), ["submit:한"]);
    assert_eq!(desk.value(), "");
}

/// 빈 조합 글 없이 확정이 와도 조합 글을 대신한다.
#[test]
fn a_commit_without_the_empty_preedit_replaces_the_composition() {
    let mut desk = Desk::focused(Setup::default());
    desk.preedit("한");
    desk.write("한");
    assert_eq!(desk.value(), "한");
}

#[test]
fn letting_go_of_shift_does_not_let_a_held_enter_send() {
    let mut desk = Desk::focused(Setup::default());
    desk.write("글");
    desk.down(NamedKey::Shift, Modifiers::SHIFT);
    desk.down(NamedKey::Enter, Modifiers::SHIFT);
    desk.up(NamedKey::Shift);
    desk.down(NamedKey::Enter, NONE);
    desk.down(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), [""; 0]);
    assert_eq!(desk.value(), "글\n");
    desk.up(NamedKey::Enter);
    desk.press(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), ["submit:글\n"]);
}

#[test]
fn a_double_click_on_send_does_not_stop() {
    let mut desk = Desk::focused(Setup {
        value: "글".into(),
        stop: true,
        ..Setup::default()
    });
    // 이름이 바뀌면 버튼의 폭도 바뀐다. 사람처럼 같은 자리를 누른다.
    let center = desk.area("chat-composer-submit").center();
    let at = (f64::from(center.x), f64::from(center.y));
    desk.click_at(at);
    let mut status = desk.status;
    desk.test.run_in(|| status.set(ComposerStatus::Responding));
    desk.settle();
    desk.click_at(at);
    assert_eq!(desk.log(), ["submit:글"], "두 번째 누름은 버린다");
    std::thread::sleep(std::time::Duration::from_millis(600));
    desk.click_at(at);
    assert_eq!(desk.log(), ["stop"]);
}

#[test]
fn an_arrow_leaves_the_selection_at_its_own_end() {
    for (key, expected) in [
        (NamedKey::ArrowLeft, "X가나다"),
        (NamedKey::ArrowUp, "X가나다"),
        (NamedKey::ArrowRight, "가나다X"),
        (NamedKey::ArrowDown, "가나다X"),
    ] {
        let mut desk = Desk::focused(Setup {
            value: "가나다".into(),
            ..Setup::default()
        });
        desk.letters("a", Modifiers::ctrl_or_meta());
        desk.press(key, NONE);
        desk.write("X");
        assert_eq!(desk.value(), expected);
    }
}

/// 낭독기가 읽는 줄들. 화면의 차례다.
fn runs(desk: &Desk) -> Vec<Node> {
    desk.test.find_many(|_, element| {
        let node = element.accessibility().builder.clone();
        (node.role() == AccessibilityRole::TextRun).then_some(node)
    })
}

/// 낭독기가 아는 고른 자리. (줄, 글자)의 시작과 커서다.
fn selected(desk: &Desk) -> Option<[(usize, usize); 2]> {
    let ids: Vec<AccessibilityId> = desk.test.find_many(|_, element| {
        let node = element.accessibility();
        (node.builder.role() == AccessibilityRole::TextRun).then(|| node.a11y_id.unwrap())
    });
    let field = desk.node("input-group-control").element();
    let selection = *field.accessibility().builder.text_selection()?;
    Some([selection.anchor, selection.focus].map(|at| {
        let line = ids.iter().position(|id| *id == at.node);
        (
            line.expect("없는 노드를 가리키면 낭독기 쪽이 죽는다"),
            at.character_index,
        )
    }))
}

#[test]
fn the_reader_follows_the_cursor_line_by_line() {
    let line = "Design Desk와 Notes를 함께 쓰는 방법을 정리해 줘. ";
    let text = format!("{}\n끝", line.repeat(2).trim_end());
    let mut desk = Desk::focused(Setup {
        value: text.clone(),
        ..Setup::default()
    });
    desk.press(NamedKey::Home, Modifiers::ctrl_or_meta());
    let lines: Vec<String> = runs(&desk)
        .iter()
        .map(|run| run.value().unwrap().into())
        .collect();
    assert_eq!(lines.concat(), text);
    assert!(lines.len() > 2, "저절로 넘어간 줄도 줄이다");
    assert!(lines[lines.len() - 2].ends_with('\n'));
    assert_eq!(lines.last().unwrap(), "끝");
    let length = |index: usize| lines[index].chars().count();

    assert_eq!(selected(&desk), Some([(0, 0); 2]));
    desk.press(NamedKey::ArrowRight, NONE);
    assert_eq!(selected(&desk), Some([(0, 1); 2]));
    desk.press(NamedKey::End, NONE);
    assert_eq!(selected(&desk), Some([(0, length(0)); 2]), "넘어간 줄의 끝");
    desk.press(NamedKey::Home, Modifiers::SHIFT);
    assert_eq!(selected(&desk), Some([(1, 0), (0, 0)]));
    desk.press(NamedKey::End, Modifiers::ctrl_or_meta());
    assert_eq!(selected(&desk), Some([(lines.len() - 1, 1); 2]));
    // 줄이 줄면 가리키는 노드도 함께 준다.
    desk.letters("a", Modifiers::ctrl_or_meta());
    desk.write("가");
    assert_eq!((runs(&desk).len(), selected(&desk)), (1, Some([(0, 1); 2])));
    desk.press(NamedKey::Backspace, NONE);
    assert_eq!((runs(&desk).len(), selected(&desk)), (0, None));
    desk.write("나");
    desk.press(NamedKey::Tab, NONE);
    assert_eq!(selected(&desk), None);
}

/// 실제 자판처럼 Shift를 먼저 누르고 나중에 뗀다.
#[test]
fn shift_pressed_on_its_own_keeps_the_line_end() {
    let line = "Design Desk와 Notes를 함께 쓰는 방법을 정리해 줘. ";
    let start = || {
        let mut desk = Desk::focused(Setup {
            value: line.repeat(3).trim_end().into(),
            ..Setup::default()
        });
        desk.press(NamedKey::Home, Modifiers::ctrl_or_meta());
        desk.press(NamedKey::End, NONE);
        desk
    };
    let shifted = |desk: &mut Desk, key: NamedKey| {
        desk.down(NamedKey::Shift, Modifiers::SHIFT);
        desk.press(key, Modifiers::SHIFT);
        desk.up(NamedKey::Shift);
    };
    let end = runs(&start())[0].character_lengths().len();
    let mut desk = start();
    desk.down(NamedKey::Shift, Modifiers::SHIFT);
    assert_eq!(selected(&desk), Some([(0, end); 2]), "커서가 튀지 않는다");
    desk.up(NamedKey::Shift);
    shifted(&mut desk, NamedKey::Home);
    assert_eq!(
        selected(&desk),
        Some([(1, 0), (0, 0)]),
        "첫 줄을 모두 고른다"
    );

    let mut desk = start();
    shifted(&mut desk, NamedKey::ArrowDown);
    let [anchor, focus] = selected(&desk).unwrap();
    assert_eq!(anchor, (1, 0), "고르기는 End로 간 자리에서 시작한다");
    assert_eq!(focus.0, 1);
    assert!(focus.1 > 0);

    // Shift+End로 고른 것을 위쪽 화살표로 풀면 커서는 글의 처음이다.
    let mut desk = start();
    desk.press(NamedKey::Home, NONE);
    shifted(&mut desk, NamedKey::End);
    desk.press(NamedKey::ArrowUp, NONE);
    assert_eq!(selected(&desk), Some([(0, 0); 2]));
}

/// 값을 적으면 이름이 덮인다. 이름만 적고 값은 안의 글 범위로 전한다.
#[test]
fn a_filled_field_keeps_its_name() {
    let mut desk = Desk::focused(Setup::default());
    let read = |desk: &Desk| {
        let field = desk.node("input-group-control").element();
        let field = field.accessibility().builder.clone();
        assert_eq!(field.label(), Some("메시지 입력"));
        assert_eq!((field.value(), field.description()), (None, None));
        assert!(desk.paragraph().accessibility.builder.is_hidden());
        let lengths = |run: &Node| run.character_lengths().to_vec();
        runs(desk).iter().map(lengths).collect::<Vec<_>>()
    };
    assert!(read(&desk).is_empty(), "안내 글은 값이 아니다");
    desk.write("글a");
    assert_eq!(read(&desk), [[3, 1]]);
    desk.preedit("한");
    assert_eq!(read(&desk), [[3, 1, 3]], "조합 중인 글도 든다");
    desk.commit("한");
    desk.press(NamedKey::Enter, Modifiers::SHIFT);
    desk.write("👨‍👩‍👧");
    assert_eq!(read(&desk), [vec![3, 1, 3, 1], vec![18]]);
}

/// 맥은 조합 중에 누른 키의 뗌을 보내지 않는다. 그래도 다음 Enter는 새로 누른 것이다.
#[test]
fn a_lost_key_up_does_not_swallow_the_next_enter() {
    for composes_next in [true, false] {
        let mut desk = Desk::focused(Setup::default());
        desk.preedit("안");
        desk.down(NamedKey::Enter, NONE);
        desk.commit("안");
        if composes_next {
            desk.preedit("네");
            desk.commit("네");
        } else {
            desk.write(".");
        }
        desk.press(NamedKey::Enter, NONE);
        let sent = format!("submit:{}", desk.value());
        assert_eq!(desk.log(), [sent], "이어서 조합한다: {composes_next}");
    }
}

/// 조합 중에 누른 Enter를 떼지 않고 있으면, 확정된 뒤에 되풀이되어도 보내지 않는다.
#[test]
fn an_enter_held_through_the_commit_does_not_send() {
    let mut desk = Desk::focused(Setup::default());
    desk.preedit("안");
    desk.down(NamedKey::Enter, NONE);
    desk.commit("안");
    desk.down(NamedKey::Enter, NONE);
    desk.down(NamedKey::Shift, Modifiers::SHIFT);
    desk.down(NamedKey::Enter, NONE);
    assert_eq!(desk.log(), [""; 0]);
    assert_eq!(desk.value(), "안");
}

/// 저절로 넘어간 줄에서 Home과 End는 보이는 줄의 끝으로 간다.
#[test]
fn home_and_end_stay_on_the_line_we_see() {
    let line = "Design Desk와 Notes를 함께 쓰는 방법을 정리해 줘. ";
    let start = || {
        let mut desk = Desk::focused(Setup {
            value: line.repeat(3).trim_end().into(),
            ..Setup::default()
        });
        desk.press(NamedKey::Home, Modifiers::ctrl_or_meta());
        desk
    };
    let split = |keys: &[(NamedKey, Modifiers)]| {
        let mut desk = start();
        for (key, modifiers) in keys {
            desk.press(*key, *modifiers);
        }
        desk.write("|");
        let value = desk.value();
        value.find('|').map(|at| value[..at].chars().count())
    };
    use NamedKey::{ArrowDown, ArrowLeft, ArrowUp, End, Home};
    let one = split(&[(End, NONE)]).unwrap();
    let whole = line.repeat(3).trim_end().chars().count();
    assert!(one > 0 && one < whole);
    assert_eq!(
        split(&[(End, NONE), (End, NONE)]),
        Some(one),
        "그 줄에 머문다"
    );
    assert_eq!(split(&[(End, NONE), (Home, NONE)]), Some(0));
    assert_eq!(split(&[(ArrowDown, NONE), (Home, NONE)]), Some(one));
    assert_eq!(split(&[(End, NONE), (ArrowLeft, NONE)]), Some(one - 1));
    let below = split(&[(End, NONE), (ArrowDown, NONE)]).unwrap();
    assert!(below > one && below <= split(&[(ArrowDown, NONE), (End, NONE)]).unwrap());
    let above = split(&[(ArrowDown, NONE), (End, NONE), (ArrowUp, NONE)]).unwrap();
    assert!(above > 0 && above <= one);
    // Shift와 함께면 보이는 줄만 고른다.
    let mut desk = start();
    desk.press(End, Modifiers::SHIFT);
    desk.write("X");
    assert_eq!(desk.value().chars().count(), whole - one + 1);
}

/// 넘어간 줄의 끝에서는 커서도 그 줄에 그린다. 문단에 맡기면 다음 줄의 처음에 보인다.
#[test]
fn the_caret_is_drawn_at_the_end_of_the_wrapped_line() {
    let mut desk = Desk::focused(Setup {
        value: "Design Desk와 Notes를 함께 쓰는 방법을 정리해 줘. ".repeat(3),
        ..Setup::default()
    });
    desk.press(NamedKey::Home, Modifiers::ctrl_or_meta());
    assert!(desk.paragraph().cursor_index.is_some());
    desk.press(NamedKey::End, NONE);
    assert_eq!(desk.paragraph().cursor_index, None);
    let text = desk.paragraph_area();
    let carets = desk.test.find_many(|node, _| {
        let area = node.layout().area;
        (area.width() == 2.).then_some(area)
    });
    assert_eq!(carets.len(), 1);
    assert!(carets[0].min_y() < text.min_y() + 20., "첫 줄이다");
    assert!(carets[0].min_x() > text.center().x, "줄의 끝이다");
    // 조합하다 버리면 같은 자리로 돌아온다. 조합 중의 줄로 그리면 밀려 보인다.
    desk.preedit("하");
    desk.preedit("");
    let again = desk.test.find_many(|node, _| {
        let area = node.layout().area;
        (area.width() == 2.).then_some(area)
    });
    assert_eq!(again, carets);
    desk.press(NamedKey::ArrowRight, NONE);
    assert!(desk.paragraph().cursor_index.is_some());
}
