//! 블록을 그린다.
use freya::prelude::*;
use tokens::{Step, Theme, Weight, line, space};

use super::{
    Block, Item, MarkdownLabels,
    code::CodeBlock,
    inline::{Ink, flatten},
    parse::plain_text,
    table::Table,
};
use crate::{face::hairline, slot::slot, text::mono, text::text};

/// 블록을 요소로 바꾸는 데 필요한 것.
#[derive(Clone, PartialEq)]
pub struct Painter {
    pub theme: &'static Theme,
    pub labels: MarkdownLabels,
    pub on_link_click: Option<EventHandler<String>>,
    pub heading_level: u8,
}

impl Painter {
    pub fn body(&self, blocks: &[Block]) -> Rect {
        let gap = self.theme.pick(space(3.), space(2.));
        slot(rect(), "markdown-body")
            .width(Size::fill())
            .spacing(gap)
            .children(self.blocks(blocks, self.theme.color.foreground))
    }

    fn blocks(&self, blocks: &[Block], color: Color) -> Vec<Element> {
        blocks
            .iter()
            .enumerate()
            .map(|(index, block)| self.block(block, index == 0, color))
            .collect()
    }

    fn block(&self, block: &Block, first: bool, color: Color) -> Element {
        let theme = self.theme;
        let body = Ink {
            step: Step::Base,
            weight: Weight::Normal,
            color,
        };
        match block {
            Block::Heading { level, content } => {
                let step = match level {
                    1 => Step::Xl,
                    2 => Step::Lg,
                    _ => Step::Base,
                };
                let ink = Ink {
                    step,
                    weight: Weight::Semibold,
                    color,
                };
                let depth = usize::from((self.heading_level + level - 1).min(6));
                let content = flatten(content, self);
                let heading = slot(rect(), "markdown-heading")
                    .width(Size::fill())
                    .margin(Gaps::new(if first { 0. } else { space(2.) }, 0., 0., 0.))
                    .a11y_role(AccessibilityRole::Heading)
                    .a11y_builder(|node| node.set_level(depth));
                // 끼운 요소가 있으면 문단의 글에 그 글이 빠진다. 이름을 따로 주고 한 겹 감싼다.
                heading
                    .a11y_alt(plain_text(&content))
                    .child(rect().child(ink.line(self, content)))
                    .into_element()
            }
            Block::Paragraph(content) => body.line(self, flatten(content, self)),
            Block::Literal(raw) => {
                text(theme, body.step, body.weight, color, raw.clone()).into_element()
            }
            Block::Code { language, text } => CodeBlock {
                language: language.clone(),
                text: text.clone(),
                labels: self.labels.clone(),
            }
            .into_element(),
            Block::Quote(blocks) => rect()
                .width(Size::fill())
                .a11y_role(AccessibilityRole::Blockquote)
                .border(hairline(theme.color.hairline_strong).width(BorderWidth {
                    left: line::QUOTE,
                    ..BorderWidth::default()
                }))
                .padding(Gaps::new(0., 0., 0., line::QUOTE + space(3.)))
                .spacing(space(2.))
                .children(self.blocks(blocks, theme.color.charcoal))
                .into_element(),
            Block::List { start, items } => rect()
                .width(Size::fill())
                .a11y_role(AccessibilityRole::List)
                .spacing(space(1.))
                .children(items.iter().enumerate().map(|(index, item)| {
                    let number = start.map(|start| start + index as u64);
                    self.item(item, number, color)
                }))
                .into_element(),
            Block::Table { align, head, rows } => Table {
                painter: self.clone(),
                align: align.clone(),
                head: head.clone(),
                rows: rows.clone(),
                color,
            }
            .into_element(),
            Block::Rule => rect()
                .width(Size::fill())
                .height(Size::px(line::HAIRLINE))
                .background(theme.color.border)
                .a11y_role(AccessibilityRole::Splitter)
                .into_element(),
        }
    }

    fn item(&self, item: &Item, number: Option<u64>, color: Color) -> Element {
        let theme = self.theme;
        let charcoal = theme.color.charcoal;
        let line_height = f32::from(theme.text.get(Step::Base).line);
        let gutter = rect()
            .width(Size::px(space(6.)))
            .height(Size::px(line_height));
        let marker = match (item.task, number) {
            // 할 일 항목에는 점이나 번호가 없다.
            (Some(_), _) => gutter,
            // 브라우저의 번호는 뒤에 빈칸 하나를 두고 글 앞에 붙는다.
            (None, Some(number)) => gutter.cross_align(Alignment::End).child(
                text(
                    theme,
                    Step::Base,
                    Weight::Normal,
                    charcoal,
                    format!("{number}.\u{a0}"),
                )
                .font_tabular()
                .max_lines(1),
            ),
            (None, None) => gutter
                .cross_align(Alignment::End)
                .padding(Gaps::new(theme.marker.top, theme.marker.gap, 0., 0.))
                .child(
                    rect()
                        .width(Size::px(theme.marker.size))
                        .height(Size::px(theme.marker.size))
                        .corner_radius(theme.radius.full)
                        .background(charcoal),
                ),
        }
        // 표식은 Chrome의 `ListMarker`처럼 견주지도 낭독하지도 않는다.
        .a11y_builder(|node| node.set_hidden());
        let task = item.task.map(|done| {
            let mark = if done { "[x]" } else { "[ ]" };
            rect().padding(Gaps::new(0., space(1.), 0., 0.)).child(mono(
                theme,
                Step::Sm,
                color,
                mark,
            ))
        });
        rect()
            .width(Size::fill())
            .horizontal()
            .a11y_role(AccessibilityRole::ListItem)
            .child(marker)
            .maybe_child(task)
            .child(
                // 남은 폭을 채운다. `Size::flex`는 자식을 두 번 재어 목록이 겹칠 때마다 시간이 곱절이 된다.
                rect()
                    .width(Size::fill())
                    .spacing(space(1.))
                    .children(self.blocks(&item.blocks, color)),
            )
            .into_element()
    }
}
