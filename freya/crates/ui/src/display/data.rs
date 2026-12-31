//! 표와 목록. 헤더와 본문은 같은 열 정의를 사용한다.
use super::*;
use crate::markdown::code::SideScroll;

#[derive(Clone, PartialEq)]
pub struct BulletList {
    pub items: Vec<(String, Element)>,
    pub numbered: bool,
    pub compact: bool,
    pub label: Option<String>,
}
impl Component for BulletList {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        if self.items.is_empty() {
            return hidden(rect());
        }
        let marker =
            space(5.).max(self.items.len().to_string().len() as f32 * space(2.5) + space(1.));
        let list = self.items.iter().enumerate().map(|(i, (id, child))| {
            let mark = if self.numbered {
                format!("{}.", i + 1)
            } else {
                "•".into()
            };
            let start = words(t, Step::Base, t.color.charcoal, mark)
                .width(Size::px(marker))
                .text_align(TextAlign::End);
            across(1.)
                .key(id)
                .a11y_role(Role::ListItem)
                .cross_align(Alignment::Start)
                .child(rect().a11y_role(Role::ListMarker).child(start))
                .child(rect().width(Size::flex(1.)).child(child.clone()))
                .into_element()
        });
        slot(stack(if self.compact { 1. } else { 2. }), "bullet-list")
            .a11y_role(Role::List)
            .map(self.label.clone(), |r, l| r.a11y_alt(l))
            .children(list)
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct DefinitionItem {
    pub term: String,
    pub description: String,
    pub aside: Option<String>,
    pub missing: bool,
}
#[derive(Clone, PartialEq)]
pub struct DefinitionList {
    pub items: Vec<DefinitionItem>,
    pub inline: bool,
}
impl Component for DefinitionList {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let app = self.inline && t.is_app();
        let mut narrow = use_state(|| false);
        let across_labels = self.inline && !narrow();
        let items = self.items.iter().enumerate().map(|(i, def)| {
            let label_ink = if def.missing {
                c.status_warn
            } else if app {
                c.muted_foreground
            } else {
                c.charcoal
            };
            let label = text(
                t,
                if app { Step::Sm } else { Step::Xs },
                if app {
                    Weight::Normal
                } else {
                    Weight::Semibold
                },
                label_ink,
                def.term.clone(),
            );
            let term = rect()
                .a11y_role(Role::Term)
                .maybe(across_labels, |r| r.width(Size::px(space(32.))))
                .child(label);
            let value = if def.missing && def.description.is_empty() {
                "확인 필요".into()
            } else {
                def.description.clone()
            };
            let description = text(
                t,
                if app { Step::Sm } else { Step::Base },
                if app { Weight::Medium } else { Weight::Normal },
                c.foreground,
                value,
            );
            let value = rect()
                .a11y_role(Role::Definition)
                .width(if across_labels {
                    Size::flex(1.)
                } else {
                    Size::fill()
                })
                .child(description);
            let row = if across_labels {
                across(3.)
            } else {
                stack(0.5)
            };
            let row = row
                .maybe(def.missing, |r| {
                    r.background(c.status_warn_soft)
                        .corner_radius(t.radius.sm)
                        .border(hairline(c.status_warn).width(BorderWidth {
                            left: line::QUOTE,
                            ..Default::default()
                        }))
                        .padding(Gaps::new_symmetric(space(1.5), space(2.)))
                })
                .maybe(app, |r| {
                    r.padding(Gaps::new_symmetric(space(3.25), space(4.)))
                })
                .child(term)
                .child(value)
                .maybe_child(def.aside.clone().map(|s| words(t, Step::Xs, c.charcoal, s)));
            stack(0.)
                .maybe_child((app && i > 0).then(|| rule(t).background(c.background)))
                .child(row)
                .into_element()
        });
        slot(stack(if app { 0. } else { 2. }), "definition-list")
            .a11y_role(Role::DescriptionList)
            .on_sized(move |e: Event<SizedEventData>| {
                narrow.set_if_modified(e.area.width() < space(76.));
            })
            .children(items)
    }
}

#[derive(Clone, PartialEq)]
pub struct HistoryEntry {
    pub id: String,
    pub date_time: String,
    pub display_time: String,
    pub actor: Option<String>,
    pub content: Element,
}
#[derive(Clone, PartialEq)]
pub struct HistoryList {
    pub label: String,
    pub entries: Vec<HistoryEntry>,
}
impl Component for HistoryList {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let lines = self.entries.iter().map(|e| {
            let time = rect()
                .a11y_role(Role::Time)
                .a11y_alt(e.date_time.clone())
                .child(words(t, Step::Base, t.color.charcoal, &e.display_time));
            across(2.)
                .key(&e.id)
                .a11y_role(Role::ListItem)
                .cross_align(Alignment::Start)
                .child(time)
                .maybe_child(
                    e.actor
                        .clone()
                        .map(|s| text(t, Step::Base, Weight::Medium, t.color.foreground, s)),
                )
                .child(rect().width(Size::flex(1.)).child(e.content.clone()))
                .into_element()
        });
        slot(stack(1.), "history-list")
            .a11y_role(Role::List)
            .a11y_alt(self.label.clone())
            .children(lines)
    }
}

#[derive(Clone, PartialEq)]
pub struct Column {
    pub label: String,
    pub numeric: bool,
    pub row_header: bool,
    pub weight: f32,
}
impl Column {
    pub fn new(label: impl Into<String>) -> Self {
        Self {
            label: label.into(),
            numeric: false,
            row_header: false,
            weight: 1.,
        }
    }
    fn share(&self) -> f32 {
        if self.weight.is_finite() && self.weight > 0. {
            self.weight
        } else {
            1.
        }
    }
}
#[derive(Clone, PartialEq)]
pub struct Record {
    pub id: String,
    pub cells: Vec<String>,
    pub dim: bool,
}
impl Record {
    pub fn new<const N: usize>(id: impl Into<String>, cells: [&str; N]) -> Self {
        Self {
            id: id.into(),
            cells: cells.map(String::from).into(),
            dim: false,
        }
    }
    fn cell(&self, index: usize) -> String {
        self.cells.get(index).cloned().unwrap_or_default()
    }
}

pub fn table_head(t: &Theme, col: &Column, width: f32, detailed: bool) -> Rect {
    let step = if detailed { Step::Xs } else { Step::Sm };
    let ink = if detailed {
        t.color.charcoal
    } else {
        t.color.foreground
    };
    let label = text(
        t,
        step,
        if detailed {
            Weight::Semibold
        } else {
            Weight::Medium
        },
        ink,
        col.label.clone(),
    )
    .width(Size::fill())
    .maybe(col.numeric, |l| l.text_align(TextAlign::End));
    slot(rect(), "table-head")
        .a11y_role(Role::ColumnHeader)
        .width(Size::px(width))
        .maybe(!detailed, |r| r.min_height(Size::px(space(10.))))
        .main_align(if detailed {
            Alignment::End
        } else {
            Alignment::Center
        })
        .padding(space(2.))
        .child(label)
}
pub fn table_cell(t: &Theme, col: &Column, width: f32, value: &str, detailed: bool) -> Rect {
    let head = col.row_header && detailed;
    let weight = if head {
        Weight::Semibold
    } else {
        Weight::Normal
    };
    let step = if detailed { Step::Base } else { Step::Sm };
    let content = text(t, step, weight, t.color.foreground, value.to_owned())
        .width(Size::fill())
        .maybe(col.numeric, |l| l.text_align(TextAlign::End));
    slot(rect(), "table-cell")
        .a11y_role(if head { Role::RowHeader } else { Role::Cell })
        .width(Size::px(width))
        .padding(space(2.))
        .child(content)
}

pub fn table_row(t: &Theme, children: Vec<Element>, divider: bool) -> Rect {
    slot(rect(), "table-row")
        .a11y_role(Role::Row)
        .horizontal()
        .children(children)
        .maybe(divider, |r| {
            r.border(hairline(t.color.border).width(BorderWidth {
                bottom: line::HAIRLINE,
                ..Default::default()
            }))
        })
}
pub fn table_header(r: Rect) -> Rect {
    slot(rect(), "table-header")
        .a11y_role(Role::RowGroup)
        .child(r)
}
pub fn table_body(rows: impl IntoIterator<Item = Element>) -> Rect {
    slot(rect(), "table-body")
        .a11y_role(Role::RowGroup)
        .children(rows.into_iter())
}
pub fn table_footer(t: &Theme, r: Rect) -> Rect {
    slot(rect(), "table-footer")
        .a11y_role(Role::RowGroup)
        .background(t.color.muted)
        .child(r)
}
pub fn table_caption(t: &Theme, caption: &str) -> Rect {
    slot(rect(), "table-caption")
        .a11y_role(Role::Caption)
        .width(Size::fill())
        .cross_align(Alignment::Center)
        .padding(Gaps::new(space(4.), 0., 0., 0.))
        .child(words(t, Step::Sm, t.color.muted_foreground, caption))
}

#[derive(Clone, PartialEq, Default)]
pub struct Table {
    pub caption: String,
    pub caption_hidden: bool,
    pub columns: Vec<Column>,
    pub rows: Vec<Record>,
    pub footer: Option<Record>,
}
impl Table {
    fn view(&self, detailed: bool) -> Rect {
        let t = use_consume::<&'static Theme>();
        let mut measured = use_state(|| 0.0_f32);
        let available = measured();
        let unit = (available / self.columns.iter().map(Column::share).sum::<f32>().max(1.))
            .max(space(24.));
        let widths: Vec<_> = self
            .columns
            .iter()
            .map(|c| (unit * c.share()).max(space(20.)))
            .collect();
        let header = self
            .columns
            .iter()
            .zip(&widths)
            .map(|(c, &w)| table_head(t, c, w, detailed).into_element())
            .collect();
        let record = |record: &Record, divider: bool| {
            let cells = self
                .columns
                .iter()
                .zip(&widths)
                .enumerate()
                .map(|(i, (col, &width))| {
                    table_cell(t, col, width, &record.cell(i), detailed).into_element()
                })
                .collect();
            table_row(t, cells, divider).key(&record.id)
        };
        let body = self.rows.iter().enumerate().map(|(i, r)| {
            record(
                r,
                detailed || i + 1 < self.rows.len() || self.footer.is_some(),
            )
            .into_element()
        });
        let header = table_row(t, header, !detailed).maybe(detailed, |r| {
            r.border(hairline(t.color.border).width(BorderWidth {
                bottom: line::QUOTE,
                ..Default::default()
            }))
        });
        let table = slot(rect(), "table")
            .a11y_role(Role::Table)
            .a11y_alt(self.caption.clone())
            .maybe_child((detailed && !self.caption_hidden).then(|| {
                slot(rect(), "table-caption")
                    .a11y_role(Role::Caption)
                    .padding(Gaps::new(0., 0., space(2.), 0.))
                    .child(words(t, Step::Xs, t.color.charcoal, self.caption.clone()))
            }))
            .child(table_header(header))
            .child(table_body(body))
            .maybe_child(
                self.footer
                    .as_ref()
                    .map(|r| table_footer(t, record(r, false))),
            )
            .maybe_child(
                (!detailed && !self.caption_hidden).then(|| table_caption(t, &self.caption)),
            );
        stack(0.)
            .on_sized(move |e: Event<SizedEventData>| {
                measured.set_if_modified(e.area.width());
            })
            .child(SideScroll {
                slot: "table-container",
                name: self.caption.clone(),
                inset_ring: true,
                child: table.into_element(),
            })
    }
}
impl Component for Table {
    fn render(&self) -> impl IntoElement {
        self.view(false)
    }
}
#[derive(Clone, PartialEq)]
pub struct DataTable(pub Table);
impl Component for DataTable {
    fn render(&self) -> impl IntoElement {
        self.0.view(true)
    }
}

#[derive(Clone, PartialEq)]
pub struct Group {
    pub id: String,
    pub title: String,
    pub actions: Option<Element>,
    pub rows: Vec<Record>,
}

#[derive(Clone, PartialEq, Default)]
pub struct DataGrid {
    pub label: String,
    pub empty: Option<Element>,
    pub columns: Vec<Column>,
    pub rows: Vec<Record>,
    pub groups: Vec<Group>,
    pub selected_id: Option<String>,
    pub on_open: Option<EventHandler<String>>,
}

fn move_cursor(key: &Key, pos: usize, len: usize) -> Option<usize> {
    let last = len.checked_sub(1)?;
    Some(match key {
        Key::Named(NamedKey::ArrowUp) => pos.saturating_sub(1),
        Key::Named(NamedKey::ArrowDown) => pos.saturating_add(1).min(last),
        Key::Named(NamedKey::Home) => 0,
        Key::Named(NamedKey::End) => last,
        _ => return None,
    })
}

fn cells(t: &Theme, columns: &[Column], data: Option<&Record>, selected: bool) -> Rect {
    let header = data.is_none();
    let cells = columns.iter().enumerate().map(|(i, col)| {
        let (step, weight, ink) = if header {
            (Step::Xs, Weight::Semibold, t.color.charcoal)
        } else {
            (
                Step::Base,
                if selected {
                    Weight::Medium
                } else {
                    Weight::Normal
                },
                t.color.foreground,
            )
        };
        let v = data.map(|r| r.cell(i)).unwrap_or_else(|| col.label.clone());
        text(t, step, weight, ink, v)
            .width(Size::flex(col.share()))
            .max_lines(2)
            .text_overflow(TextOverflow::Ellipsis)
            .maybe(col.numeric, |l| l.text_align(TextAlign::End))
            .into_element()
    });
    let panel = across(3.)
        .padding(Gaps::new(
            if header { space(1.) } else { space(1.5) },
            space(2.),
            if header { space(1.) } else { space(1.5) },
            space(2.) + line::QUOTE,
        ))
        .children(cells);
    if header {
        hidden(panel).border(hairline(t.color.border).width(BorderWidth {
            bottom: line::QUOTE,
            ..Default::default()
        }))
    } else {
        panel.min_height(Size::px(space(9.)))
    }
}

#[derive(Clone, PartialEq)]
struct OptionRow {
    row: Record,
    columns: Vec<Column>,
    selected: bool,
    focused: bool,
    interactive: bool,
    index: usize,
    names: std::rc::Rc<Vec<String>>,
    keys: std::rc::Rc<Vec<AccessibilityId>>,
    cursor: State<String>,
    on_choose: Option<EventHandler<String>>,
}
impl Component for OptionRow {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let id = self.keys[self.index];
        let focus = use_focus(id);
        let mut hover = use_state(|| false);
        let selected = self.selected;
        let enabled = self.on_choose.is_some();
        let tab = enabled && (!self.interactive || self.focused);
        let mut cursor = self.cursor;
        let pos = self.index;
        let keys = self.keys.clone();
        let next = self.row.id.clone();
        let on_choose = self.on_choose.clone();
        let select_on_down = self.interactive;
        let bg = if selected {
            c.selected
        } else if hover() && enabled {
            c.accent
        } else if self.row.dim {
            c.muted
        } else {
            Color::TRANSPARENT
        };
        let r = cells(t, &self.columns, Some(&self.row), selected)
            .a11y_id(id)
            .a11y_focusable(tab)
            .a11y_role(Role::ListBoxOption)
            .a11y_alt(self.row.cells.join(", "))
            .a11y_builder(move |n| n.set_selected(selected))
            .background(bg)
            .maybe(selected, |r| {
                r.border(hairline(c.primary).width(BorderWidth {
                    left: line::QUOTE,
                    ..Default::default()
                }))
            })
            .maybe(enabled, |r| {
                r.cursor(CursorIcon::Pointer)
                    .on_pointer_enter(move |_| hover.set(true))
                    .on_pointer_leave(move |_| hover.set(false))
                    .on_pointer_down({
                        let value = self.row.id.clone();
                        let select = on_choose.clone();
                        move |ev: Event<PointerEventData>| {
                            if ev.is_primary() {
                                cursor.set(value.clone());
                                id.request_focus();
                                // 마우스로 누른 채 행 밖에서 놓아도 처음 고른 행이 유지된다.
                                if select_on_down
                                    && matches!(&*ev, PointerEventData::Mouse(_))
                                    && let Some(handler) = &select
                                {
                                    handler.call(value.clone());
                                }
                            }
                        }
                    })
                    .on_press(move |ev: Event<PressEventData>| {
                        if select_on_down && matches!(&*ev, PressEventData::Mouse(_)) {
                            return;
                        }
                        if let Some(handler) = &on_choose {
                            handler.call(next.clone());
                        }
                    })
            });
        let r = r.maybe(self.interactive, |r| {
            let rows = self.keys.len();
            let mut cursor = self.cursor;
            let ids = self.keys.clone();
            let values = self.names.clone();
            let selected = self.on_choose.clone();
            r.on_key_down(move |e: Event<KeyboardEventData>| {
                if let Some(to) = move_cursor(&e.key, pos, rows) {
                    e.prevent_default();
                    e.stop_propagation();
                    cursor.set(values[to].clone());
                    keys[to].request_focus();
                } else if e.is_press_event() {
                    e.prevent_default();
                    e.stop_propagation();
                    cursor.set(values[pos].clone());
                    ids[pos].request_focus();
                    if let Some(on_select) = &selected {
                        on_select.call(values[pos].clone());
                    }
                }
            })
        });
        focus_ring(
            shows_ring(focus(), false),
            t.radius.inner,
            in_group(r, use_focus_group()),
        )
        .width(Size::fill())
        .tab_stop(id, tab)
        .side(RingSide::Inside)
    }
}

#[derive(Clone, PartialEq)]
struct ListBox {
    pub grid: DataGrid,
    pub interactive: bool,
}
impl Component for ListBox {
    fn render(&self) -> impl IntoElement {
        use std::{
            cell::RefCell,
            collections::{HashMap, HashSet},
            rc::Rc,
        };
        let t = use_consume::<&'static Theme>();
        let g = &self.grid;
        let rows: Vec<_> = if g.groups.is_empty() {
            g.rows.iter().collect()
        } else {
            g.groups
                .iter()
                .flat_map(|group| group.rows.iter())
                .collect()
        };
        let names = Rc::new(rows.iter().map(|r| r.id.clone()).collect::<Vec<_>>());
        let known = use_hook(|| Rc::new(RefCell::new(HashMap::<String, AccessibilityId>::new())));
        let mut known = known.borrow_mut();
        let current: HashSet<_> = names.iter().collect();
        known.retain(|k, _| current.contains(k));
        let keys = Rc::new(
            names
                .iter()
                .map(|n| {
                    *known
                        .entry(n.clone())
                        .or_insert_with(AccessibilityId::new_unique)
                })
                .collect::<Vec<_>>(),
        );
        let cursor = use_state(|| g.selected_id.clone().unwrap_or_default());
        let active = names
            .iter()
            .position(|n| n == &*cursor.read())
            .unwrap_or_default();
        if rows.is_empty() && g.groups.is_empty() {
            return g.empty.clone().unwrap_or_else(|| {
                words(t, Step::Sm, t.color.charcoal, "표시할 항목이 없습니다.").into_element()
            });
        }
        let mut index = 0;
        let mut list = |title: &str, rows: &[Record]| {
            let options = rows.iter().map(|rec| {
                let pos = index;
                index += 1;
                let option = OptionRow {
                    row: rec.clone(),
                    columns: g.columns.clone(),
                    selected: g.selected_id.as_deref() == Some(&rec.id),
                    interactive: self.interactive,
                    focused: pos == active,
                    index: pos,
                    names: names.clone(),
                    keys: keys.clone(),
                    cursor,
                    on_choose: g.on_open.clone(),
                };
                stack(0.).key(&rec.id).child(option).into_element()
            });
            stack(0.)
                .a11y_role(Role::ListBox)
                .a11y_alt(title.to_owned())
                .children(options)
        };
        let root = slot(stack(0.), "data-grid").child(cells(t, &g.columns, None, false));
        if g.groups.is_empty() {
            root.child(list(&g.label, &g.rows)).into_element()
        } else {
            let sections =
                g.groups.iter().map(|group| {
                    let title = across(2.)
                        .padding(Gaps::new(space(3.), space(2.), space(1.), space(2.)))
                        .child(
                            text(
                                t,
                                Step::Xs,
                                Weight::Semibold,
                                t.color.charcoal,
                                group.title.clone(),
                            )
                            .width(Size::flex(1.)),
                        )
                        .maybe_child(group.actions.clone());
                    stack(0.)
                        .key(&group.id)
                        .child(title)
                        .child(list(&group.title, &group.rows))
                        .maybe_child(group.rows.is_empty().then(|| {
                            words(t, Step::Xs, t.color.charcoal, "표시할 항목이 없습니다.")
                        }))
                        .into_element()
                });
            root.children(sections).into_element()
        }
    }
}
impl Component for DataGrid {
    fn render(&self) -> impl IntoElement {
        ListBox {
            grid: self.clone(),
            interactive: false,
        }
    }
}

#[derive(Clone, PartialEq)]
pub struct SelectableDataGrid(pub DataGrid);
impl Component for SelectableDataGrid {
    fn render(&self) -> impl IntoElement {
        let mut g = self.0.clone();
        let mut selection = use_state(|| g.selected_id.clone());
        let call = g.on_open.take();
        g.selected_id = selection.read().clone();
        g.on_open = Some(EventHandler::from(move |id: String| {
            selection.set(Some(id.clone()));
            if let Some(handler) = &call {
                handler.call(id);
            }
        }));
        ListBox {
            grid: g,
            interactive: true,
        }
    }
}

#[derive(PartialEq)]
struct Sample(String);
impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let mut selected = use_state(|| Some("b".to_string()));
        let columns = vec![
            Column {
                row_header: true,
                weight: 2.,
                ..Column::new("항목")
            },
            Column::new("상태"),
            Column {
                numeric: true,
                ..Column::new("수량")
            },
        ];
        let rows = vec![
            Record::new("a", ["기본 구성 요소", "완료", "128"]),
            Record::new("b", ["자료 목록", "검토 중", "36"]),
            Record::new("c", ["설정", "대기", "5"]),
        ];
        match self.0.as_str() {
            "table" | "data-table" => {
                let mut table = Table {
                    caption: "항목별 현황".into(),
                    rows,
                    columns,
                    ..Default::default()
                };
                if self.0 == "table" {
                    table.footer = Some(Record::new("total", ["전체", "", "169"]));
                    table.into_element()
                } else {
                    DataTable(table).into_element()
                }
            }
            "data-grid" | "data-grid-selectable" => {
                let grid = DataGrid {
                    columns,
                    rows,
                    label: "항목별 현황".into(),
                    selected_id: selected.read().clone(),
                    on_open: Some(EventHandler::from(move |id: String| selected.set(Some(id)))),
                    ..Default::default()
                };
                if self.0 == "data-grid" {
                    grid.into_element()
                } else {
                    SelectableDataGrid(grid).into_element()
                }
            }
            "history-list" => HistoryList {
                label: "최근 작업".into(),
                entries: [
                    ("15:45", "문서 128개를 추가했습니다."),
                    ("14:20", "폴더 이름을 바꿨습니다."),
                ]
                .into_iter()
                .map(|(time, event)| HistoryEntry {
                    id: time.into(),
                    date_time: format!("2026-01-01T{time}:00+09:00"),
                    display_time: time.into(),
                    actor: Some("작성자".into()),
                    content: words(t, Step::Base, c.charcoal, event).into_element(),
                })
                .collect(),
            }
            .into_element(),
            "definition-list" => DefinitionList {
                inline: true,
                items: vec![
                    DefinitionItem {
                        term: "대상".into(),
                        description: "기본 구성 요소".into(),
                        aside: Some("128개".into()),
                        ..Default::default()
                    },
                    DefinitionItem {
                        term: "완료 기준".into(),
                        description: "확인 필요".into(),
                        missing: true,
                        ..Default::default()
                    },
                ],
            }
            .into_element(),
            "bullet-list" => BulletList {
                label: Some("확인 목록".into()),
                compact: false,
                numbered: false,
                items: [
                    "저장할 위치를 확인합니다.",
                    "이름이 같은 항목을 구분합니다.",
                    "완료 후 목록에서 결과를 확인합니다.",
                ]
                .into_iter()
                .map(|s| (s.into(), words(t, Step::Base, c.charcoal, s).into_element()))
                .collect(),
            }
            .into_element(),
            _ => unreachable!(),
        }
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    matches!(
        item,
        "data-table"
            | "table"
            | "data-grid"
            | "data-grid-selectable"
            | "history-list"
            | "definition-list"
            | "bullet-list"
    )
    .then(|| Sample(item.into()).into_element())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn keyboard_moves_focus_without_wrapping_or_choosing() {
        assert_eq!(move_cursor(&Key::Named(NamedKey::ArrowUp), 0, 3), Some(0));
        assert_eq!(move_cursor(&Key::Named(NamedKey::ArrowDown), 1, 3), Some(2));
        assert_eq!(move_cursor(&Key::Named(NamedKey::Home), 2, 3), Some(0));
        assert_eq!(move_cursor(&Key::Named(NamedKey::End), 0, 3), Some(2));
        assert_eq!(move_cursor(&Key::Named(NamedKey::Enter), 0, 3), None);
        assert_eq!(move_cursor(&Key::Named(NamedKey::End), 0, 0), None);
    }
}
