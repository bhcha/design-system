//! 여러 줄 글 칸을 낭독기 쪽 코드(`accesskit_consumer`)로 읽는다. macOS와 윈도우의 낭독기가 거치는 길이다.
//!
//! 줄마다의 글 범위가 잘못되면 그 코드가 끝나지 않는다. 앱이라면 멈춘다. 그래서 시험마다 시간 한도를 둔다.
//! 줄 자리는 손으로 주지 않고 실제로 놓인 문단에서 얻는다.
use std::{
    collections::{HashMap, HashSet},
    sync::mpsc,
    thread,
    time::Duration,
};

use accesskit_consumer::{NodeRef, Tree, TreeChangeHandler as ChangeHandler};
use freya::prelude::*;
use freya_testing::prelude::*;
use tokens::{Mode, Theme, Tone, test_fonts::UNPACKED, theme};
use ui::{
    accesskit::{Node, NodeId, Role, TreeId, TreeInfo, TreeUpdate},
    chat_composer::ChatComposer,
};

const NONE: Modifiers = Modifiers::empty();
/// 디버그 빌드에서 시험 하나가 걸리는 시간보다 넉넉하다.
const LIMIT: Duration = Duration::from_secs(60);

/// 한도 안에 끝나지 않으면 실패한다. 멈춘 스레드는 시험 프로그램이 끝날 때 함께 사라진다.
fn within_the_limit(run: impl FnOnce() + Send + 'static) {
    let (done, finished) = mpsc::channel();
    let worker = thread::spawn(move || {
        run();
        let _ = done.send(());
    });
    match finished.recv_timeout(LIMIT) {
        Err(mpsc::RecvTimeoutError::Timeout) => panic!("낭독기가 글을 읽다 멈췄다"),
        // 스레드가 죽었으면 그 까닭을 그대로 보인다.
        _ => worker
            .join()
            .unwrap_or_else(|why| std::panic::resume_unwind(why)),
    }
}

struct Quiet;

impl ChangeHandler for Quiet {
    fn node_added(&mut self, _: &NodeRef) {}
    fn node_updated(&mut self, _: &NodeRef, _: &NodeRef) {}
    fn focus_moved(&mut self, _: Option<&NodeRef>, _: Option<&NodeRef>) {}
    fn node_removed(&mut self, _: &NodeRef) {}
}

fn app() -> impl IntoElement {
    let shown = use_consume::<State<bool>>();
    let value = use_consume::<State<String>>();
    rect().expanded().maybe_child(shown().then(|| {
        ChatComposer::new(value)
            .label("메시지 입력")
            .placeholder("안내")
    }))
}

/// 창과, 그것을 읽는 낭독기.
struct Listener {
    test: TestingRunner,
    value: State<String>,
    tree: Tree,
}

/// 낭독기가 읽은 것.
#[derive(Debug, PartialEq)]
struct Heard {
    lines: Vec<String>,
    /// 커서가 있는 줄과 글의 처음부터의 자리(UTF-16).
    cursor: Option<(usize, usize)>,
}

impl Listener {
    fn new(text: &str) -> Self {
        let text = text.to_string();
        let (mut test, (mut shown, value)) = TestingRunner::new(
            app,
            (300., 400.).into(),
            |runner| {
                runner.provide_root_context(|| -> &'static Theme { theme(Tone::App, Mode::Light) });
                let shown = runner.provide_root_context(|| State::create(false));
                (shown, runner.provide_root_context(|| State::create(text)))
            },
            1.,
        );
        for (family, bytes) in UNPACKED.iter() {
            test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        test.sync_and_update();
        // 나중에 붙여야 노드가 모두 갱신에 실려 온다.
        test.run_in(|| shown.set(true));
        let mut nodes = HashMap::new();
        for _ in 0..6 {
            test.handle_events_immediately();
            nodes.extend(test.sync_and_update().nodes);
        }
        let mut listener = Self {
            test,
            value,
            tree: whole(nodes),
        };
        listener.key(NamedKey::Tab, NONE);
        listener
    }

    fn send(&mut self, event: PlatformEvent) {
        self.test.send_event(event);
        for _ in 0..6 {
            self.test.handle_events_immediately();
            let update = self.test.sync_and_update();
            self.tree.update_and_process_changes(update, &mut Quiet);
            // 중간 프레임에도 OS가 물을 수 있다.
            self.hear();
        }
    }

    fn press(&mut self, key: Key, modifiers: Modifiers) {
        for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
            self.send(PlatformEvent::Keyboard {
                name,
                key: key.clone(),
                code: Code::Unidentified,
                modifiers,
            });
        }
    }

    fn key(&mut self, key: NamedKey, modifiers: Modifiers) {
        self.press(Key::Named(key), modifiers);
    }

    fn write(&mut self, text: &str) {
        self.press(Key::Character(text.into()), NONE);
    }

    fn preedit(&mut self, text: &str) {
        self.send(PlatformEvent::ImePreedit {
            name: ImeEventName::Preedit,
            text: text.into(),
            cursor: None,
        });
    }

    fn text(&self) -> String {
        self.test.run_in(|| self.value.peek().clone())
    }

    /// 줄을 세고, 줄마다 읽고, 커서의 줄을 묻는다.
    fn hear(&self) -> Heard {
        let field = find(self.tree.state().root(), Role::MultilineTextInput).unwrap();
        if !field.supports_text_ranges() {
            let cursor = None;
            return Heard {
                lines: Vec::new(),
                cursor,
            };
        }
        let last = field.document_range().end().to_line_index();
        let lines: Vec<String> = (0..=last)
            .map(|index| {
                field
                    .line_range_from_index(index)
                    .expect("줄이 있다")
                    .text()
            })
            .collect();
        assert_eq!(lines.concat(), field.document_range().text());
        let cursor = field.text_selection_focus();
        Heard {
            lines,
            cursor: cursor.map(|at| (at.to_line_index(), at.to_global_utf16_index())),
        }
    }

    #[track_caller]
    fn expect(&self, lines: &[&str], cursor: (usize, usize)) {
        let lines: Vec<String> = lines.iter().map(|line| line.to_string()).collect();
        assert_eq!(self.text(), lines.concat());
        let cursor = Some(cursor);
        assert_eq!(self.hear(), Heard { lines, cursor });
    }
}

fn whole(mut nodes: HashMap<NodeId, Node>) -> Tree {
    const WINDOW: NodeId = NodeId(0);
    let inside: HashSet<NodeId> = nodes
        .values()
        .flat_map(|node| node.children().to_vec())
        .collect();
    let tops: Vec<NodeId> = nodes
        .keys()
        .filter(|id| !inside.contains(id))
        .copied()
        .collect();
    nodes.entry(WINDOW).or_insert_with(|| {
        let mut window = Node::new(Role::Window);
        window.set_children(tops);
        window
    });
    let update = TreeUpdate {
        nodes: nodes.into_iter().collect(),
        tree: Some(TreeInfo::new(WINDOW)),
        tree_id: TreeId::ROOT,
        focus: WINDOW,
    };
    Tree::new(update, true)
}

fn find(node: NodeRef, role: Role) -> Option<NodeRef> {
    if node.role() == role {
        return Some(node);
    }
    node.children().find_map(|child| find(child, role))
}

#[test]
fn a_text_that_ends_with_a_break_has_an_empty_last_line() {
    within_the_limit(|| {
        for (text, lines) in [
            ("\n", &["\n", ""][..]),
            ("가\n", &["가\n", ""]),
            ("가\n\n", &["가\n", "\n", ""]),
            ("\n\n\n", &["\n", "\n", "\n", ""]),
            ("가\n\n\n나", &["가\n", "\n", "\n", "나"]),
            ("👍\n", &["👍\n", ""]),
            ("가\r\n", &["가\r\n", ""]),
            ("가\r\n\r\n나\r\n", &["가\r\n", "\r\n", "나\r\n", ""]),
            ("가\u{2028}", &["가\u{2028}", ""]),
        ] {
            let mut listener = Listener::new(text);
            listener.key(NamedKey::End, Modifiers::ctrl_or_meta());
            listener.expect(lines, (lines.len() - 1, text.encode_utf16().count()));
        }
    });
}

#[test]
fn breaking_lines_and_composing_and_clearing() {
    within_the_limit(|| {
        let mut listener = Listener::new("");
        assert_eq!(listener.hear().lines, [""; 0]);
        listener.key(NamedKey::Enter, Modifiers::SHIFT);
        listener.expect(&["\n", ""], (1, 1));
        listener.preedit("하");
        listener.expect(&["\n", "하"], (1, 2));
        listener.preedit("");
        listener.expect(&["\n", ""], (1, 1));
        listener.preedit("한");
        listener.preedit("");
        listener.write("한");
        listener.key(NamedKey::Enter, Modifiers::SHIFT);
        listener.key(NamedKey::Enter, Modifiers::SHIFT);
        listener.expect(&["\n", "한\n", "\n", ""], (3, 4));
        for (lines, cursor) in [
            (&["\n", "한\n", ""][..], (2, 3)),
            (&["\n", "한"], (1, 2)),
            (&["\n", ""], (1, 1)),
        ] {
            listener.key(NamedKey::Backspace, NONE);
            listener.expect(lines, cursor);
        }
        listener.key(NamedKey::Backspace, NONE);
        assert_eq!(
            listener.hear(),
            Heard {
                lines: Vec::new(),
                cursor: None
            }
        );
        // 여러 줄을 한 번에 지운다.
        listener.write("가\n나\n");
        listener.expect(&["가\n", "나\n", ""], (2, 4));
        listener.press(Key::Character("a".into()), Modifiers::ctrl_or_meta());
        listener.key(NamedKey::Delete, NONE);
        assert_eq!(listener.text(), "");
        assert_eq!(listener.hear().lines, [""; 0]);
    });
}

#[test]
fn an_empty_line_after_a_wrapped_one() {
    within_the_limit(|| {
        let long = "Design Desk와 Notes를 함께 쓰는 방법을 정리해 줘. 표로 나눠 줘";
        let mut listener = Listener::new(long);
        listener.key(NamedKey::End, Modifiers::ctrl_or_meta());
        let before = listener.hear().lines;
        assert!(before.len() > 1, "저절로 넘어가야 시험이 뜻이 있다");
        for breaks in 1..=2 {
            listener.key(NamedKey::Enter, Modifiers::SHIFT);
            let heard = listener.hear();
            assert_eq!(heard.lines.len(), before.len() + breaks);
            assert_eq!(heard.lines.last().unwrap(), "");
            assert_eq!(heard.cursor.unwrap().0, before.len() + breaks - 1);
        }
    });
}

/// 빈 마지막 줄의 Home은 그 줄에 머문다. 앞 줄의 끝으로 가면 다음 글자가 앞 줄에 들어간다.
#[test]
fn home_and_end_stay_on_an_empty_last_line() {
    within_the_limit(|| {
        for key in [NamedKey::Home, NamedKey::End] {
            for modifiers in [NONE, Modifiers::SHIFT] {
                let mut listener = Listener::new("");
                listener.write("가");
                listener.key(NamedKey::Enter, Modifiers::SHIFT);
                listener.key(key, modifiers);
                listener.write("X");
                listener.expect(&["가\n", "X"], (1, 3));
            }
        }
        // 줄바꿈이 두 글자여도 End는 그 앞으로 간다.
        let mut listener = Listener::new("가\r\n나");
        listener.key(NamedKey::Home, Modifiers::ctrl_or_meta());
        listener.key(NamedKey::End, NONE);
        listener.write("X");
        listener.expect(&["가X\r\n", "나"], (0, 2));
    });
}
