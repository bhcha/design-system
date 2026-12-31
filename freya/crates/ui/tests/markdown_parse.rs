//! 마크다운 읽기. 원본(`marked`)의 규칙과 맞는가.
use ui::markdown::{Align, Block, Inline, Item, Marks, parse, safe_link};

const PLAIN: Marks = Marks {
    strong: false,
    emphasis: false,
    strike: false,
};

fn text(content: &str) -> Inline {
    Inline::Text(content.into(), PLAIN)
}

fn paragraph(content: &str) -> Block {
    Block::Paragraph(vec![text(content)])
}

fn only(source: &str) -> Vec<Inline> {
    match parse(source).as_slice() {
        [Block::Paragraph(content)] => content.clone(),
        other => panic!("문단 하나가 아니다: {other:?}"),
    }
}

#[test]
fn html_stays_text() {
    let block = "<div onclick=\"x\">\n<script>alert(1)</script></div>";
    assert_eq!(
        parse(&format!("{block}\n\n다음")),
        [Block::Literal(block.into()), paragraph("다음")]
    );
    assert_eq!(
        only("앞 <b onclick=\"x\">굵게</b> <br> 뒤"),
        [text("앞 <b onclick=\"x\">굵게</b> <br> 뒤")]
    );
    assert_eq!(
        only("&lt;b&gt; &#54620; &amp;copy; &copy;"),
        [text("<b> 한 &copy; &copy;")]
    );
}

#[test]
fn images_are_not_fetched() {
    assert_eq!(
        only("![고양이 *사진*](https://a.com/cat.png) ![](x.png)"),
        [
            Inline::Image {
                href: "https://a.com/cat.png".into(),
                alt: "고양이 사진".into(),
                marks: PLAIN,
            },
            text(" "),
            Inline::Image {
                href: "x.png".into(),
                alt: String::new(),
                marks: PLAIN,
            },
        ]
    );
}

#[test]
fn one_tilde_is_not_a_strike() {
    assert_eq!(only("10~20명, 3~5개"), [text("10~20명, 3~5개")]);
    assert_eq!(only("~하나~ 둘"), [text("~하나~ 둘")]);
    let strike = Marks {
        strike: true,
        ..PLAIN
    };
    assert_eq!(
        only("~~지움~~ 끝"),
        [Inline::Text("지움".into(), strike), text(" 끝")]
    );
}

#[test]
fn only_safe_addresses_become_links() {
    for (href, expected) in [
        ("https://example.org", "https://example.org/"),
        (
            "HTTPS://Example.ORG/Docs?q=1#top",
            "https://example.org/Docs?q=1#top",
        ),
        ("http://a.com:80/x", "http://a.com/x"),
        ("http://127.0.0.1:3000", "http://127.0.0.1:3000/"),
        ("https://a.com?q=한", "https://a.com/?q=%ED%95%9C"),
        ("mailto:help@a.com", "mailto:help@a.com"),
        (" https://a.com/ ", "https://a.com/"),
    ] {
        assert_eq!(safe_link(href).as_deref(), Some(expected), "{href}");
    }
    for href in [
        "",
        "javascript:alert(1)",
        "JavaScript:alert(1)",
        "java\nscript:alert(1)",
        "data:text/html,x",
        "file:///etc/passwd",
        "/docs",
        "#top",
        "//a.com",
        "https:a.com",
        "https://",
        "https:///a.com",
        "https://user@a.com",
        "https://a.com:443@evil.com",
        "https://a.com\\@evil.com",
        "https://a.com/a b",
        "https://a.com/\u{1}",
        "https://a.com:99999/",
        "https://a.com:+80/",
        "https://999.1.1.1/",
        "https://1.2.3/",
        "https://0x7f000001/",
        "https://2130706433/",
        "https://[::1]/",
    ] {
        assert_eq!(safe_link(href), None, "{href}");
    }
}

#[test]
fn links_keep_their_marks_and_raw_address() {
    let strong = Marks {
        strong: true,
        ..PLAIN
    };
    assert_eq!(
        only("[**굵은** `코드`](javascript:alert(1)) <a@b.co>"),
        [
            Inline::Link {
                href: "javascript:alert(1)".into(),
                content: vec![
                    Inline::Text("굵은".into(), strong),
                    text(" "),
                    Inline::Code("코드".into(), PLAIN),
                ]
            },
            text(" "),
            Inline::Link {
                href: "mailto:a@b.co".into(),
                content: vec![text("a@b.co")]
            },
        ]
    );
}

#[test]
fn lines_and_breaks() {
    assert_eq!(only("한 줄\n이어진 줄"), [text("한 줄 이어진 줄")]);
    assert_eq!(
        only("한 줄  \n다음 줄"),
        [text("한 줄"), Inline::Break, text("다음 줄")]
    );
    assert_eq!(only("빈칸이   여럿"), [text("빈칸이 여럿")]);
    assert_eq!(parse("가\r\n\r\n나"), [paragraph("가"), paragraph("나")]);
    assert_eq!(parse(""), []);
}

#[test]
fn lists() {
    let item = |task, blocks| Item { task, blocks };
    assert_eq!(
        parse("3. 셋\n4. 넷\n   - 안쪽\n"),
        [Block::List {
            start: Some(3),
            items: vec![
                item(None, vec![paragraph("셋")]),
                item(
                    None,
                    vec![
                        paragraph("넷"),
                        Block::List {
                            start: None,
                            items: vec![item(None, vec![paragraph("안쪽")])]
                        }
                    ]
                ),
            ]
        }]
    );
    for gap in ["", "\n"] {
        let source = format!("- [x] 끝\n{gap}  - [ ] 안쪽\n{gap}- [ ] 아직\n{gap}- 그냥\n");
        let blocks = parse(&source);
        let [Block::List { items, .. }] = blocks.as_slice() else {
            panic!("목록이 아니다");
        };
        let tasks: Vec<_> = items.iter().map(|item| item.task).collect();
        assert_eq!(tasks, [Some(true), Some(false), None], "{source}");
        assert_eq!(items[0].blocks[0], paragraph("끝"));
        let Block::List { items: inner, .. } = &items[0].blocks[1] else {
            panic!("안쪽 목록이 없다");
        };
        assert_eq!(inner[0].task, Some(false));
    }
}

#[test]
fn code_quote_rule_heading_and_table() {
    assert_eq!(
        parse("```rust title=x\nfn a() {}\n\n  b\n```\n> ## 인용\n\n---\n\n    들여쓴 코드\n"),
        [
            Block::Code {
                language: "rust".into(),
                text: "fn a() {}\n\n  b".into()
            },
            Block::Quote(vec![Block::Heading {
                level: 2,
                content: vec![text("인용")]
            }]),
            Block::Rule,
            Block::Code {
                language: String::new(),
                text: "들여쓴 코드".into()
            },
        ]
    );
    assert_eq!(
        parse("| 이름 | 값 | 뒤 |\n|---|:-:|--:|\n| 가 | 1 |\n"),
        [Block::Table {
            align: vec![Align::Start, Align::Center, Align::End],
            head: vec![vec![text("이름")], vec![text("값")], vec![text("뒤")]],
            rows: vec![vec![vec![text("가")], vec![text("1")], vec![]]],
        }]
    );
}

#[test]
fn a_block_that_is_too_deep_stays_text() {
    let list = |depth: usize| {
        (0..depth)
            .map(|level| format!("{}- 가\n", "  ".repeat(level)))
            .collect::<String>()
    };
    let deep = list(101);
    assert_eq!(
        parse(&format!("앞\n\n{deep}\n뒤")).len(),
        3,
        "앞뒤의 블록은 그대로다"
    );
    assert!(matches!(&parse(&deep)[..], [Block::Literal(raw)] if deep.starts_with(raw)));
    assert!(matches!(&parse(&list(90))[..], [Block::List { .. }]));
    let quotes = ">".repeat(5000) + " 글";
    assert_eq!(parse(&quotes), [Block::Literal(quotes)]);
}

/// 모자란 칸을 채우므로 짧은 글이 수만 칸이 된다.
#[test]
fn a_table_with_too_many_cells_stays_text() {
    let table = |columns: usize, rows: usize| {
        format!(
            "{}|\n{}|\n{}",
            "|a".repeat(columns),
            "|-".repeat(columns),
            "|b|\n".repeat(rows)
        )
    };
    let big = table(101, 100);
    assert_eq!(
        parse(&format!("앞\n\n{big}\n뒤")),
        [
            paragraph("앞"),
            Block::Literal(big.trim_end().into()),
            paragraph("뒤")
        ]
    );
    assert!(
        matches!(&parse(&table(100, 100))[..], [Block::Table { rows, .. }] if rows.len() == 100)
    );
    let quoted = format!("> {}", table(200, 100).trim_end().replace('\n', "\n> "));
    assert!(
        matches!(&parse(&quoted)[..], [Block::Quote(inner)] if matches!(inner[..], [Block::Literal(_)]))
    );
}

/// 조각이 많은 긴 글도 길이만큼의 시간에 읽는다. 붙일 때마다 다시 읽으면 여기서 몇 분이 걸린다.
#[test]
fn a_long_paragraph_is_read_in_time() {
    let started = std::time::Instant::now();
    let source = "가 &amp; ".repeat(100_000);
    let [Inline::Text(content, _)] = &only(&source)[..] else {
        panic!("한 덩이가 아니다");
    };
    assert_eq!(content.matches('&').count(), 100_000);
    assert!(started.elapsed().as_secs() < 10, "{:?}", started.elapsed());
}

#[test]
fn an_image_keeps_the_marks_around_it() {
    let strong = Marks {
        strong: true,
        ..PLAIN
    };
    assert!(
        matches!(&only("**![글](a.png)**")[..], [Inline::Image { marks, .. }] if *marks == strong)
    );
}
