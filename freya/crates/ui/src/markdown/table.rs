//! 표. 넘치면 표만 가로로 스크롤한다.
//!
//! 열의 폭은 고르게 나눈다. HTML의 표는 내용을 재어 나누는데 그 계산은 옮기지 않았다.
use freya::prelude::*;
use tokens::{Step, Weight, line, space};

use super::{
    Align, Inline,
    code::SideScroll,
    inline::{Ink, flatten},
    parse::plain_text,
    view::Painter,
};
use crate::{face::hairline, slot::slot};

#[derive(PartialEq)]
pub struct Table {
    pub painter: Painter,
    pub align: Vec<Align>,
    pub head: Vec<Vec<Inline>>,
    pub rows: Vec<Vec<Vec<Inline>>>,
    pub color: Color,
}

impl Table {
    /// `ruled`면 아래에 선이 있는 줄이라 칸이 그만큼 높다. 선은 다음 줄의 맨 위에 그린다(`over`).
    /// Chrome이 `border-collapse`의 1px 선을 두 줄의 경계 바로 아래에 그리기 때문이다.
    fn row(&self, cells: &[Vec<Inline>], width: f32, head: bool, ruled: bool, over: bool) -> Rect {
        let theme = self.painter.theme;
        let ink = Ink {
            step: Step::Sm,
            weight: if head { Weight::Medium } else { Weight::Normal },
            color: if head {
                theme.color.foreground
            } else {
                self.color
            },
        };
        let cells = cells.iter().enumerate().map(|(index, cell)| {
            let align = self.align.get(index).copied().unwrap_or_default();
            let align = match align {
                Align::Start => TextAlign::Start,
                Align::Center => TextAlign::Center,
                Align::End => TextAlign::End,
            };
            let content = flatten(cell, &self.painter);
            // 링크가 든 칸도 이름이 남게 이름을 따로 주고 글을 한 겹 감싼다.
            let cell = rect()
                .width(Size::px(width))
                .a11y_alt(plain_text(&content))
                .child(
                    rect()
                        .width(Size::fill())
                        .child(ink.cell(&self.painter, content, align)),
                );
            let cell = if head {
                slot(cell, "table-head")
                    .a11y_role(AccessibilityRole::ColumnHeader)
                    .height(Size::px(space(10.)))
                    .main_align(Alignment::Center)
                    .padding(Gaps::new_symmetric(0., space(2.)))
            } else {
                // border-collapse에서 위아래 경계선은 각각 절반씩 이 행에 속한다.
                // 맨 마지막 본문 행에는 윗선만 있다.
                let bottom = space(2.)
                    + if ruled {
                        line::HAIRLINE
                    } else {
                        line::HAIRLINE / 2.
                    };
                slot(cell, "table-cell")
                    .a11y_role(AccessibilityRole::Cell)
                    .padding(Gaps::new(space(2.), space(2.), bottom, space(2.)))
            };
            cell.into_element()
        });
        slot(rect(), "table-row")
            .a11y_role(AccessibilityRole::Row)
            .horizontal()
            .maybe(over, |row| {
                row.border(hairline(theme.color.border).width(BorderWidth {
                    top: line::HAIRLINE,
                    ..BorderWidth::default()
                }))
            })
            .children(cells)
    }
}

impl Component for Table {
    fn render(&self) -> impl IntoElement {
        let mut room = use_state(|| 0.);
        let columns = self.head.len().max(1) as f32;
        let column = (room() / columns).max(space(24.));
        let last = self.rows.len().saturating_sub(1);
        let body = self.rows.iter().enumerate().map(|(index, cells)| {
            self.row(cells, column, false, index < last, true)
                .into_element()
        });
        let table = rect()
            .a11y_role(AccessibilityRole::Table)
            .child(
                // Chrome의 접근성 트리에는 머리만 묶음으로 나온다.
                rect()
                    .a11y_role(AccessibilityRole::RowGroup)
                    .child(self.row(&self.head, column, true, true, false)),
            )
            // 줄이 없는 표도 머리 아래에 선이 있다.
            .maybe_child(self.rows.is_empty().then(|| {
                rect()
                    .width(Size::fill())
                    .height(Size::px(line::HAIRLINE))
                    .background(self.painter.theme.color.border)
            }))
            .children(body);
        rect()
            .width(Size::fill())
            .on_sized(move |event: Event<SizedEventData>| {
                room.set_if_modified(event.area.width());
            })
            .child(SideScroll {
                slot: "markdown-table",
                name: self.painter.labels.table.to_string(),
                inset_ring: false,
                child: table.into_element(),
            })
    }
}
