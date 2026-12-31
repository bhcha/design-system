//! 마크다운 본문의 링크, 이름, 복사 버튼을 창 없이 본다.
use std::{cell::RefCell, collections::HashMap, rc::Rc};

use freya::prelude::*;
use freya_testing::{TestingNode, prelude::*};
use tokens::{Mode, Theme, Tone, test_fonts::UNPACKED, theme};
use ui::{accesskit::Role, markdown::MarkdownBody};

type Log = Rc<RefCell<Vec<String>>>;

struct Page {
    test: TestingRunner,
    log: Log,
}

impl Page {
    fn new(source: &'static str, linked: bool) -> Self {
        let log = Log::default();
        let given = log.clone();
        let app = move || {
            let log = use_consume::<Log>();
            let body = MarkdownBody::new(source);
            rect().expanded().padding(16.).child(if linked {
                body.on_link_click(move |href: String| log.borrow_mut().push(href))
            } else {
                body
            })
        };
        let (test, ()) = TestingRunner::new(
            app,
            (400., 600.).into(),
            |runner| {
                runner.provide_root_context(|| -> &'static Theme { theme(Tone::App, Mode::Light) });
                runner.provide_root_context(|| given);
            },
            1.,
        );
        let mut page = Self { test, log };
        for (family, bytes) in UNPACKED.iter() {
            page.test
                .set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        page.settle();
        page
    }

    fn settle(&mut self) {
        for _ in 0..6 {
            self.test.handle_events_immediately();
            self.test.sync_and_update();
        }
    }

    fn slots(&self, slot: &str) -> Vec<TestingNode> {
        self.test.find_many(|node, element| {
            (element.accessibility().builder.class_name() == Some(slot)).then_some(node)
        })
    }

    fn roles(&self, role: Role) -> usize {
        self.test
            .find_many(|_, element| (element.accessibility().builder.role() == role).then_some(()))
            .len()
    }

    fn key(&mut self, key: Key) {
        for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
            self.test.send_event(PlatformEvent::Keyboard {
                name,
                key: key.clone(),
                code: Code::Unidentified,
                modifiers: Modifiers::empty(),
            });
            self.settle();
        }
    }

    fn click(&mut self, node: &TestingNode) {
        let center = node.layout().visible_area().center();
        self.test
            .click_cursor((f64::from(center.x), f64::from(center.y)));
        self.settle();
    }
}

fn name(node: &TestingNode) -> String {
    let element = node.element();
    let label = element.accessibility().builder.label().map(String::from);
    label.unwrap_or_default()
}

#[test]
fn a_link_reports_its_address_once_and_only_for_enter() {
    let mut page = Page::new("앞 [**Example** 문서](https://example.org/docs) 뒤", true);
    let link = page.slots("markdown-link").remove(0);
    assert_eq!(name(&link), "Example 문서");
    page.click(&link);
    assert_eq!(page.log.take(), ["https://example.org/docs"]);
    page.key(Key::Named(NamedKey::Enter));
    assert_eq!(page.log.take(), ["https://example.org/docs"]);
    page.key(Key::Character(" ".into()));
    assert_eq!(page.log.take(), [""; 0]);
}

#[test]
fn unsafe_or_unhandled_links_are_text() {
    assert!(
        Page::new("[누르지 마](javascript:alert(1))", true)
            .slots("markdown-link")
            .is_empty()
    );
    assert!(
        Page::new("[문서](https://example.org)", false)
            .slots("markdown-link")
            .is_empty()
    );
}

#[test]
fn an_image_is_a_named_link_and_a_nameless_link_shows_its_address() {
    let page = Page::new("![](https://a.com/x.png) [\u{200b}](https://a.com/y)", true);
    let names: Vec<_> = page.slots("markdown-link").iter().map(name).collect();
    assert_eq!(names, ["그림", "https://a.com/y"]);
}

/// 한 줄보다 긴 링크가 화면 밖으로 나가지 않는다.
#[test]
fn a_long_link_stays_inside_the_body() {
    let page = Page::new(
        "[이 링크는 한 줄보다 훨씬 길어서 자기 상자 안에서 줄을 바꾸어야 한다. 그래도 화면 밖으로 나가지 않는다](https://example.org)",
        true,
    );
    let body = page.slots("markdown-body")[0].layout().area;
    let link = page.slots("markdown-link")[0].layout().area;
    assert!(link.max_x() <= body.max_x() + 1., "{link:?} {body:?}");
    assert!(
        link.height() >= 30. && link.max_y() <= body.max_y() + 1.,
        "{link:?} {body:?}"
    );
}

#[test]
fn headings_stop_at_six_and_keep_the_code_in_their_names() {
    let page = Page::new("# 제목 `코드`\n\n###### 끝", true);
    let headings = page.slots("markdown-heading");
    let levels: Vec<_> = headings
        .iter()
        .map(|node| node.element().accessibility().builder.level())
        .collect();
    assert_eq!(levels, [Some(3), Some(6)]);
    assert_eq!(name(&headings[0]), "제목 코드");
}

#[test]
fn structure_reaches_the_accessibility_tree() {
    let page = Page::new(
        "- 하나\n- 둘\n\n> 인용\n\n```js\na\n```\n\n| 가 | 나 |\n|---|---|\n| 1 | 2 |\n",
        true,
    );
    for (role, count) in [
        (Role::List, 1),
        (Role::ListItem, 2),
        (Role::Blockquote, 1),
        (Role::Code, 1),
        (Role::Table, 1),
        (Role::Row, 2),
        (Role::ColumnHeader, 2),
        (Role::Cell, 2),
    ] {
        assert_eq!(page.roles(role), count, "{role:?}");
    }
    assert_eq!(name(&page.slots("markdown-code-scroll")[0]), "js 코드");
    assert_eq!(name(&page.slots("markdown-table")[0]), "표");
}

#[test]
fn last_markdown_row_shares_its_top_border_with_the_previous_row() {
    let page = Page::new("| 가 | 나 |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |\n", true);
    let rows = page.slots("table-row");
    assert_eq!(rows.len(), 3);
    let height = |i: usize| rows[i].layout().area.height();
    assert_eq!(height(1) - height(2), tokens::line::HAIRLINE / 2.);
    assert_eq!(
        page.slots("markdown-table")[0].layout().area.height(),
        113.5
    );
}

/// 포커스 테두리는 코드 상자의 크기 그대로다. 견주는 도구가 재지 않아 여기서 본다.
#[test]
fn the_ring_of_a_code_block_has_its_size() {
    let mut page = Page::new("```js\nlet a = 1;\n```", true);
    let rings = |page: &Page| {
        page.test.find_many(|node, element| {
            let style = element.style();
            let ring = style.borders.iter().any(|border| border.width.top == 2.);
            ring.then(|| node.layout().area)
        })
    };
    assert!(rings(&page).is_empty());
    let scroll = page.slots("markdown-code-scroll").remove(0);
    page.test.run_in(|| {
        let mut mode = Platform::get().current_window().navigation_mode;
        mode.set(NavigationMode::Keyboard);
    });
    page.key(Key::Named(NamedKey::Tab));
    page.key(Key::Named(NamedKey::Tab));
    assert_eq!(rings(&page), [scroll.layout().area]);
}

/// 누르면 결과를 이름으로 알리고 2초 뒤 돌아온다. 클립보드가 없는 곳에서는 실패를 알린다.
#[test]
fn copying_announces_the_result() {
    let mut page = Page::new("```js\nlet a = 1;\n```", true);
    let button = page.slots("button").remove(0);
    assert_eq!(name(&button), "js 코드 복사");
    page.click(&button);
    let shown = name(&page.slots("button")[0]);
    assert!(["복사됨", "복사 실패"].contains(&shown.as_str()), "{shown}");
    page.test.poll(
        std::time::Duration::from_millis(20),
        std::time::Duration::from_millis(2300),
    );
    assert_eq!(name(&page.slots("button")[0]), "js 코드 복사");
}

/// 상한 바로 아래의 깊은 글이 죽지 않고 곧 그려진다. 앱의 주 스레드처럼 스택을 8MB로 둔다.
/// 목록 칸에 `Size::flex`를 쓰면 겹칠 때마다 재는 시간이 곱절이 되어 여기서 끝나지 않는다.
#[test]
fn the_deepest_blocks_are_drawn_without_a_crash() {
    let list: String = (0..99)
        .map(|level| format!("{}- 가\n", "  ".repeat(level)))
        .collect();
    let quote = format!("{} 글", ">".repeat(199));
    for (source, role, count) in [(list, Role::ListItem, 99), (quote, Role::Blockquote, 199)] {
        std::thread::Builder::new()
            .stack_size(8 << 20)
            .spawn(move || {
                let mut page = Page::new(String::leak(source), true);
                assert_eq!(page.roles(role), count);
                page.test.render();
            })
            .unwrap()
            .join()
            .unwrap();
    }
}

/// 링크 글 안의 억지 줄바꿈이 남는다. 꾸밈이 섞인 링크도 같다.
#[test]
fn a_break_inside_a_link_stays() {
    for source in ["[가  \n나](https://a.com)", "[**가**  \n나](https://a.com)"] {
        let page = Page::new(source, true);
        let height = page.slots("markdown-link")[0].layout().area.height();
        assert!(height >= 30., "{source}: {height}");
    }
}

/// 상한 바로 아래의 표를 그리는 데 걸린 시간을 적는다. 느린 기계에서도 끝나는지만 본다.
#[test]
fn the_largest_table_is_drawn() {
    let table = format!(
        "{}|\n{}|\n{}",
        "|a".repeat(100),
        "|-".repeat(100),
        "|b|\n".repeat(99)
    );
    let started = std::time::Instant::now();
    let mut page = Page::new(String::leak(table), true);
    page.test.render();
    println!("칸 1만: {:?}", started.elapsed());
    assert_eq!(page.roles(Role::Cell), 9_900);
}
