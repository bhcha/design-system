//! 마크다운 본문. 원본 `markdown-body.tsx`. 끝난 글만 그린다.
//!
//! 해부도: `markdown-body` → 제목, 문단, 목록, 인용, 가로줄, 코드 블록(`markdown-code`), 표(`markdown-table`).
//! 글 안: 굵게, 기울임, 지움, 코드(`markdown-inline-code`), 링크(`markdown-link`).
//!
//! 글은 믿을 수 없는 입력이다. HTML은 글자로 보이고, 그림은 부르지 않으며, 링크는 `on_link_click`으로만 알린다.
//! `parse`가 글을 값으로 바꾸고 `view`가 그린다. `link`가 주소를 거른다.
pub(crate) mod code;
mod inline;
mod link;
mod parse;
mod table;
mod view;

use std::{borrow::Cow, rc::Rc};

use freya::prelude::*;

pub use link::safe_link;
pub use parse::{Align, Block, Inline, Item, Marks, parse};

/// 보이거나 이름으로 쓰는 글.
#[derive(Clone, Debug, PartialEq)]
pub struct MarkdownLabels {
    /// 언어가 없는 코드 블록의 이름이자, 코드 상자 이름의 뒷말.
    pub code: Cow<'static, str>,
    /// 복사 버튼 이름의 뒷말. "{언어} {code} {copy}"
    pub copy: Cow<'static, str>,
    pub copied: Cow<'static, str>,
    pub failed: Cow<'static, str>,
    /// 표 상자의 이름.
    pub table: Cow<'static, str>,
    /// 대체 글자가 없는 그림 자리에 보이는 글자.
    pub image: Cow<'static, str>,
}

impl Default for MarkdownLabels {
    fn default() -> Self {
        Self {
            code: "코드".into(),
            copy: "복사".into(),
            copied: "복사됨".into(),
            failed: "복사 실패".into(),
            table: "표".into(),
            image: "그림".into(),
        }
    }
}

#[derive(Clone, PartialEq)]
pub struct MarkdownBody {
    text: Cow<'static, str>,
    on_link_click: Option<EventHandler<String>>,
    heading_level: u8,
    labels: MarkdownLabels,
}

impl MarkdownBody {
    pub fn new(text: impl Into<Cow<'static, str>>) -> Self {
        Self {
            text: text.into(),
            on_link_click: None,
            heading_level: 3,
            labels: MarkdownLabels::default(),
        }
    }

    /// 링크를 눌렀을 때. 스스로 열지 않는다. 없으면 링크는 글자다.
    pub fn on_link_click(mut self, on_link_click: impl Into<EventHandler<String>>) -> Self {
        self.on_link_click = Some(on_link_click.into());
        self
    }

    /// 글의 `#`이 될 제목 단계. `##`은 그다음 단계이고 6에서 멈춘다.
    pub fn heading_level(mut self, level: u8) -> Self {
        self.heading_level = level;
        self
    }

    pub fn labels(mut self, labels: MarkdownLabels) -> Self {
        self.labels = labels;
        self
    }
}

impl Component for MarkdownBody {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume();
        let text = use_reactive(&self.text);
        let blocks = use_memo(move || Rc::new(parse(&text.read())));
        let painter = view::Painter {
            theme,
            labels: self.labels.clone(),
            on_link_click: self.on_link_click.clone(),
            heading_level: self.heading_level,
        };
        painter.body(&blocks.read())
    }
}
