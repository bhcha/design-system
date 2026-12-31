//! 방향 그래프. 같은 노드 목록으로 관계도와 접근 가능한 관계 목록을 만든다.
use super::*;
use std::collections::{HashMap, VecDeque};

#[derive(Clone, PartialEq, Default)]
pub struct GraphNode {
    pub id: String,
    pub label: String,
    pub kind: String,
    pub unconfirmed: bool,
}
#[derive(Clone, PartialEq, Default)]
pub struct GraphEdge {
    pub source: String,
    pub target: String,
    pub label: String,
    pub unconfirmed: bool,
}
#[derive(Clone, Copy, PartialEq, Default)]
pub enum Layout {
    #[default]
    LeftToRight,
    TopToBottom,
}
#[derive(Clone, PartialEq, Default)]
pub struct GraphView {
    pub label: String,
    pub nodes: Vec<GraphNode>,
    pub edges: Vec<GraphEdge>,
    pub path: Vec<String>,
    pub selected_id: Option<String>,
    pub on_select: Option<EventHandler<String>>,
    pub direction: Layout,
    pub error: Option<String>,
    pub fill: bool,
}

#[derive(Clone, Copy, PartialEq, Default, Debug)]
struct Cell {
    rank: usize,
    lane: usize,
}
/// 위상 정렬을 따라 레벨을 매긴다. 순환은 남은 첫 노드에서 다시 시작한다.
fn layout(count: usize, links: &[(usize, usize)]) -> (Vec<Cell>, usize, usize) {
    let mut incoming = vec![0usize; count];
    let mut next = vec![vec![]; count];
    for &(from, to) in links {
        if from < count && to < count && from != to {
            incoming[to] += 1;
            next[from].push(to)
        }
    }
    let mut queue = (0..count)
        .filter(|i| incoming[*i] == 0)
        .collect::<VecDeque<_>>();
    let mut visited = vec![false; count];
    let mut slots = vec![Cell::default(); count];
    let mut lanes = vec![0; count];
    let mut ranks = 0;
    for _ in 0..count {
        let Some(i) = queue
            .pop_front()
            .or_else(|| visited.iter().position(|v| !*v))
        else {
            break;
        };
        visited[i] = true;
        let rank = slots[i].rank;
        ranks = ranks.max(rank + 1);
        slots[i].lane = lanes[rank];
        lanes[rank] += 1;
        for &j in &next[i] {
            if visited[j] {
                continue;
            }
            slots[j].rank = slots[j].rank.max(rank + 1);
            incoming[j] -= 1;
            if incoming[j] == 0 {
                queue.push_back(j)
            }
        }
    }
    (slots, ranks, lanes.into_iter().max().unwrap_or(0))
}

#[derive(Clone, Copy)]
struct Geometry {
    width: f32,
    height: f32,
    dx: f32,
    dy: f32,
    pad: f32,
    vertical: bool,
}
impl Geometry {
    fn new(direction: Layout, zoom: f32) -> Self {
        let width = space(44.) * zoom;
        let height = space(15.) * zoom;
        Self {
            width,
            height,
            dx: width + space(20.),
            dy: height + space(12.),
            pad: space(4.),
            vertical: direction == Layout::TopToBottom,
        }
    }
    fn placement(self, c: Cell) -> (f32, f32) {
        let (col, row) = if self.vertical {
            (c.lane, c.rank)
        } else {
            (c.rank, c.lane)
        };
        (
            self.pad + col as f32 * self.dx,
            self.pad + row as f32 * self.dy,
        )
    }

    fn edge(self, t: &Theme, a: Cell, b: Cell, edge: &GraphEdge, important: bool) -> Rect {
        let (x, y) = self.placement(a);
        let (xx, yy) = self.placement(b);
        let (x0, y0) = (x + self.width / 2., y + self.height / 2.);
        let (x1, y1) = (xx + self.width / 2., yy + self.height / 2.);
        let color = if important {
            t.color.foreground
        } else {
            t.color.hairline_strong
        };
        let stroke = if important {
            line::QUOTE
        } else {
            line::HAIRLINE
        };
        let center_x = (x0 + x1) / 2.;
        let center_y = (y0 + y1) / 2.;
        let mut wire = hidden(rect())
            .position(Position::new_absolute())
            .expanded()
            .interactive(false);
        let lines = if self.vertical {
            [
                (x0, y0, x0, center_y),
                (x0, center_y, x1, center_y),
                (x1, center_y, x1, y1),
            ]
        } else {
            [
                (x0, y0, center_x, y0),
                (center_x, y0, center_x, y1),
                (center_x, y1, x1, y1),
            ]
        };
        for (x, y, xx, yy) in lines {
            let vertical = x == xx;
            let dist = (xx - x).abs() + (yy - y).abs();
            if dist == 0. {
                continue;
            }
            let interval = if edge.unconfirmed { space(2.) } else { dist };
            let mut p = 0.;
            while p < dist {
                let segment = (dist - p).min(if edge.unconfirmed { space(1.) } else { dist });
                let left = x.min(xx) + if vertical { 0. } else { p };
                let top = y.min(yy) + if vertical { p } else { 0. };
                let (w, h) = if vertical {
                    (stroke, segment)
                } else {
                    (segment, stroke)
                };
                wire = wire.child(
                    rect()
                        .position(Position::new_absolute().left(left).top(top))
                        .width(Size::px(w))
                        .height(Size::px(h))
                        .background(color),
                );
                p += interval;
            }
        }
        let arrow = if self.vertical {
            if y0 < y1 { "↓" } else { "↑" }
        } else if x0 < x1 {
            "→"
        } else {
            "←"
        };
        let width = space(18.);
        let left = center_x - width / 2.;
        let top = center_y - space(2.);
        wire.child(
            rect()
                .position(Position::new_absolute().left(left).top(top))
                .width(Size::px(width))
                .center()
                .background(t.color.background)
                .child(
                    words(
                        t,
                        Step::Xs,
                        t.color.charcoal,
                        format!("{} {arrow}", edge.label),
                    )
                    .max_lines(1)
                    .text_overflow(TextOverflow::Ellipsis),
                ),
        )
    }
}

#[derive(Clone, PartialEq)]
struct Vertex {
    node: GraphNode,
    selected: bool,
    highlighted: bool,
    select: Option<EventHandler<String>>,
}
impl Component for Vertex {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let id = use_a11y();
        let focus = use_focus(id);
        let node_id = self.node.id.clone();
        let on_select = self.select.clone();
        let selected = self.selected;
        let mut hover = use_state(|| false);
        let mut details = vec![self.node.kind.as_str()];
        if self.node.unconfirmed {
            details.push("미확인")
        }
        if self.highlighted {
            details.push("경로에 포함")
        }
        let detail = details
            .into_iter()
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join(", ");
        let name = if detail.is_empty() {
            self.node.label.clone()
        } else {
            format!("{}, {detail}", self.node.label)
        };
        let (fill, edge) = if self.highlighted {
            (c.status_info_soft, c.status_info)
        } else {
            (if hover() { c.accent } else { c.background }, c.border)
        };
        let body = slot(rect(), "graph-node")
            .expanded()
            .corner_radius(t.radius.lg)
            .background(fill)
            .border(
                hairline(if selected { c.foreground } else { edge }).width(if selected {
                    line::QUOTE
                } else {
                    line::HAIRLINE
                }),
            )
            .padding(Gaps::new_symmetric(0., space(3.)))
            .main_align(Alignment::Center)
            .a11y_id(id)
            .a11y_role(Role::Button)
            .a11y_focusable(true)
            .a11y_alt(name)
            .a11y_builder(move |n| n.set_toggled(selected.into()))
            .cursor(CursorIcon::Pointer)
            .on_pointer_down(move |_| id.request_focus())
            .on_pointer_enter(move |_| hover.set(true))
            .on_pointer_leave(move |_| hover.set(false))
            .on_press(move |_| {
                if let Some(cb) = &on_select {
                    cb.call(node_id.clone())
                }
            })
            .child(
                text(
                    t,
                    Step::Sm,
                    Weight::Medium,
                    c.foreground,
                    self.node.label.clone(),
                )
                .max_lines(1)
                .text_overflow(TextOverflow::Ellipsis),
            )
            .child(
                words(t, Step::Xs, c.muted_foreground, detail)
                    .max_lines(1)
                    .text_overflow(TextOverflow::Ellipsis),
            );
        focus_ring(
            shows_ring(focus(), false),
            t.radius.lg,
            in_group(body, use_focus_group()),
        )
        .width(Size::fill())
        .height(Size::fill())
        .tab_stop(id, true)
    }
}

impl GraphView {
    fn diagram(&self, t: &Theme, zoom: f32) -> Rect {
        let index = self
            .nodes
            .iter()
            .enumerate()
            .map(|(i, n)| (n.id.as_str(), i))
            .collect::<HashMap<_, _>>();
        let edges = self
            .edges
            .iter()
            .filter_map(|edge| {
                Some((
                    edge,
                    *index.get(edge.source.as_str())?,
                    *index.get(edge.target.as_str())?,
                ))
            })
            .collect::<Vec<_>>();
        let links = edges.iter().map(|(_, a, b)| (*a, *b)).collect::<Vec<_>>();
        let (layout, ranks, lanes) = layout(self.nodes.len(), &links);
        let g = Geometry::new(self.direction, zoom);
        let (left, top) = g.placement(Cell {
            rank: ranks.saturating_sub(1),
            lane: lanes.saturating_sub(1),
        });
        let wires = edges.into_iter().map(|(edge, a, b)| {
            let important = self
                .path
                .windows(2)
                .any(|pair| pair[0] == edge.source && pair[1] == edge.target);
            g.edge(t, layout[a], layout[b], edge, important)
                .into_element()
        });
        let nodes = self.nodes.iter().zip(&layout).map(|(node, cell)| {
            let (left, top) = g.placement(*cell);
            rect()
                .key(&node.id)
                .width(Size::px(g.width))
                .height(Size::px(g.height))
                .position(Position::new_absolute().left(left).top(top))
                .child(Vertex {
                    node: node.clone(),
                    selected: self.selected_id.as_ref() == Some(&node.id),
                    highlighted: self.path.contains(&node.id),
                    select: self.on_select.clone(),
                })
                .into_element()
        });
        let drawing = rect()
            .width(Size::px(left + g.width + g.pad))
            .height(Size::px(top + g.height + g.pad))
            .children(wires)
            .children(nodes);
        let horizontal = ScrollView::new()
            .direction(Direction::Horizontal)
            .height(Size::Inner)
            .show_scrollbar(!use_still())
            .child(drawing);
        stack(0.)
            .height(Size::fill())
            .overflow(Overflow::Clip)
            .child(
                ScrollView::new()
                    .show_scrollbar(!use_still())
                    .child(horizontal),
            )
    }
    fn list(&self, t: &Theme) -> Rect {
        let c = &t.color;
        let nodes = self.nodes.iter().map(|node| {
            let state = if node.unconfirmed {
                "미확인"
            } else {
                "확인"
            };
            let path = if self.path.contains(&node.id) {
                " · 경로에 포함"
            } else {
                ""
            };
            let name = format!("{} · {} · {state}{path}", node.label, node.kind);
            let id = node.id.clone();
            let on_select = self.on_select.clone();
            let button = Button::new()
                .size(ButtonSize::Sm)
                .label(name)
                .variant(if self.selected_id.as_ref() == Some(&id) {
                    ButtonVariant::Secondary
                } else {
                    ButtonVariant::Ghost
                })
                .on_press(move |_| {
                    if let Some(cb) = &on_select {
                        cb.call(id.clone())
                    }
                });
            rect()
                .key(&node.id)
                .a11y_role(Role::ListItem)
                .child(button)
                .into_element()
        });
        let lookup = |id: &String| {
            self.nodes
                .iter()
                .find(|n| n.id == *id)
                .map(|n| n.label.clone())
                .unwrap_or_else(|| id.clone())
        };
        let edges = self.edges.iter().map(|e| {
            let status = if e.unconfirmed { "미확인" } else { "확인" };
            let relation = format!(
                "{} → {} · {} · {status}",
                lookup(&e.source),
                lookup(&e.target),
                e.label
            );
            rect()
                .a11y_role(Role::ListItem)
                .child(words(t, Step::Sm, c.charcoal, relation))
                .into_element()
        });
        stack(0.).height(Size::fill()).child(
            ScrollView::new().show_scrollbar(!use_still()).child(
                stack(2.)
                    .padding(space(3.))
                    .child(
                        stack(1.)
                            .a11y_role(Role::List)
                            .a11y_alt("노드")
                            .children(nodes),
                    )
                    .child(rule(t))
                    .child(
                        stack(1.)
                            .a11y_role(Role::List)
                            .a11y_alt("관계")
                            .children(edges),
                    ),
            ),
        )
    }
}

impl Component for GraphView {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut list = use_state(|| false);
        let mut level = use_state(|| 100i32);
        if let Some(error) = &self.error {
            return rect().a11y_role(Role::Alert).child(words(
                t,
                Step::Sm,
                t.color.status_danger,
                error,
            ));
        }
        if self.nodes.is_empty() {
            return rect().child(words(
                t,
                Step::Sm,
                t.color.charcoal,
                "표시할 관계가 없습니다.",
            ));
        }
        let button = |v: &'static str| {
            Button::new()
                .variant(ButtonVariant::Outline)
                .size(ButtonSize::Sm)
                .label(v)
        };
        let zoom = level();
        let controls = across(1.)
            .child(
                text(
                    t,
                    Step::Base,
                    Weight::Medium,
                    t.color.foreground,
                    self.label.clone(),
                )
                .width(Size::flex(1.)),
            )
            .maybe(!list(), |r| {
                r.child(
                    button("−")
                        .a11y_label("축소")
                        .enabled(zoom > 80)
                        .on_press(move |_| level.set(zoom - 10)),
                )
                .child(
                    button("처음")
                        .a11y_label("처음 위치로")
                        .on_press(move |_| level.set(100)),
                )
                .child(
                    button("+")
                        .a11y_label("확대")
                        .enabled(zoom < 180)
                        .on_press(move |_| level.set(zoom + 10)),
                )
            })
            .child(button(if list() { "그래프" } else { "목록" }).on_press(move |_| list.toggle()));
        let content = if list() {
            self.list(t)
        } else {
            self.diagram(t, zoom as f32 / 100.)
        };
        slot(stack(2.), "graph-view")
            .a11y_role(Role::Region)
            .a11y_alt(self.label.clone())
            .height(if self.fill {
                Size::fill()
            } else {
                Size::px(space(96.))
            })
            .content(Content::Flex)
            .child(controls)
            .child(
                rect()
                    .width(Size::fill())
                    .height(Size::flex(1.))
                    .border(hairline(t.color.border))
                    .corner_radius(t.radius.lg)
                    .overflow(Overflow::Clip)
                    .child(content),
            )
    }
}

#[derive(PartialEq)]
struct Sample;
impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let mut selected = use_state(|| Some("자료".to_string()));
        let nodes = ["문서", "자료", "태그"]
            .into_iter()
            .map(|name| GraphNode {
                id: name.into(),
                label: name.into(),
                kind: "테이블".into(),
                unconfirmed: name == "태그",
            })
            .collect();
        let edges = ["자료", "태그"]
            .into_iter()
            .map(|name| GraphEdge {
                source: "문서".into(),
                target: name.into(),
                label: "참조".into(),
                unconfirmed: name == "태그",
            })
            .collect();
        GraphView {
            label: "문서 관계".into(),
            nodes,
            edges,
            path: vec!["문서".into(), "자료".into()],
            selected_id: selected.read().clone(),
            on_select: Some(EventHandler::from(move |id| selected.set(Some(id)))),
            ..Default::default()
        }
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    (item == "graph-view").then(|| Sample.into_element())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cycles_and_isolated_nodes_get_distinct_cells() {
        let (cells, _, _) = layout(8, &[(0, 1), (0, 2), (1, 3), (2, 3), (4, 5), (5, 4), (7, 7)]);
        assert!(cells[3].rank > cells[1].rank && cells[3].rank > cells[2].rank);
        for (i, cell) in cells.iter().enumerate() {
            assert!(!cells[..i].contains(cell))
        }
    }
}
