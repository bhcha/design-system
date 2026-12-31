//! 마크다운 본문의 장면.
use freya::prelude::*;
use serde_json::Value;
use ui::markdown::MarkdownBody;

use crate::EventLog;

/// `text`가 없으면 여러 블록이 든 표본을 보인다. 실제 창으로 켤 때 쓴다.
const SAMPLE: &str = "# 마크다운 본문\n\n**굵게**, *기울임*, ~~지움~~, `코드`, [링크](https://example.org)가 한 줄에 있다.\n\n1. 첫째\n2. 둘째\n   - [x] 끝낸 일\n   - [ ] 남은 일\n\n> 인용한 글\n\n```rust\nfn main() {\n    println!(\"안녕\");\n}\n```\n\n| 이름 | 값 |\n|---|--:|\n| 가 | 1 |\n| 나 | 2 |\n";

pub fn scene(props: &Value) -> Option<Element> {
    let scene = Markdown {
        text: props["text"].as_str().unwrap_or(SAMPLE).to_string(),
        links: props["links"].as_bool().unwrap_or(true),
    };
    Some(scene.into_element())
}

#[derive(PartialEq)]
struct Markdown {
    text: String,
    links: bool,
}

impl Component for Markdown {
    fn render(&self) -> impl IntoElement {
        let log = use_consume::<EventLog>();
        let body = MarkdownBody::new(self.text.clone());
        if self.links {
            body.on_link_click(move |href: String| log.log(format!("link:{href}")))
        } else {
            body
        }
    }
}
