//! 방향 그래프. 같은 노드 목록으로 관계도와 접근 가능한 관계 목록을 만든다.
use super::data::{Column, Record, Table};
use super::*;
use crate::navigation::{NavLink, TabPanel, Tabs};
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
    peers: usize,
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
        // dagre는 같은 부모의 자식을 마지막 간선부터 배치한다.
        for &j in next[i].iter().rev() {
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
    for cell in &mut slots {
        cell.peers = lanes[cell.rank];
    }
    (slots, ranks, lanes.into_iter().max().unwrap_or(0))
}

#[derive(Clone, Copy)]
struct Geometry {
    width: f32,
    height: f32,
    dx: f32,
    dy: f32,
    left: f32,
    top: f32,
    lanes: usize,
    vertical: bool,
    zoom: f32,
}
impl Geometry {
    // graph-view.tsx NODE의 간격을 쓴다. 각 깊이의 노드 묶음을 화면 가운데에 놓는다.
    fn fit(
        direction: Layout,
        ranks: usize,
        lanes: usize,
        viewport: (f32, f32),
        level: Option<f32>,
    ) -> Self {
        let vertical = direction == Layout::TopToBottom;
        let width = space(44.);
        let height = space(15.);
        let dx = width + space(if vertical { 8. } else { 30. });
        let dy = height + space(if vertical { 18. } else { 8. });
        let (cols, rows) = if vertical {
            (lanes, ranks)
        } else {
            (ranks, lanes)
        };
        let w = width + dx * cols.saturating_sub(1) as f32;
        let h = height + dy * rows.saturating_sub(1) as f32;
        let fit = (viewport.0 / w).min(viewport.1 / h) / 1.15;
        let zoom = level.unwrap_or(fit).clamp(0.3, 2.);
        Self {
            width: width * zoom,
            height: height * zoom,
            dx: dx * zoom,
            dy: dy * zoom,
            left: ((viewport.0 - w * zoom) / 2.).max(space(4.)),
            top: ((viewport.1 - h * zoom) / 2.).max(space(4.)),
            lanes,
            vertical,
            zoom,
        }
    }
    fn placement(self, c: Cell) -> (f32, f32) {
        let lane = c.lane as f32 + self.lanes.saturating_sub(c.peers) as f32 / 2.;
        let (col, row) = if self.vertical {
            (lane, c.rank as f32)
        } else {
            (c.rank as f32, lane)
        };
        (self.left + col * self.dx, self.top + row * self.dy)
    }

    fn edge(self, t: &Theme, a: Cell, b: Cell, edge: &GraphEdge, important: bool) -> Rect {
        let (x, y) = self.placement(a);
        let (xx, yy) = self.placement(b);
        let (x0, y0, x1, y1) = if self.vertical {
            (
                x + self.width / 2.,
                y + self.height,
                xx + self.width / 2.,
                yy,
            )
        } else {
            (
                x + self.width,
                y + self.height / 2.,
                xx,
                yy + self.height / 2.,
            )
        };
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
        // SVG에는 숫자만 쓰고 사용자 입력인 관계 이름은 별도 텍스트로 그린다.
        let stroke = stroke * self.zoom;
        let left = x0.min(x1) - stroke;
        let top = y0.min(y1) - stroke;
        let w = (x1 - x0).abs() + stroke * 2.;
        let h = (y1 - y0).abs() + stroke * 2.;
        let (sx, sy, ex, ey) = (x0 - left, y0 - top, x1 - left, y1 - top);
        let (cx, cy, dx, dy) = if self.vertical {
            (sx, h / 2., ex, h / 2.)
        } else {
            (w / 2., sy, w / 2., ey)
        };
        let dash = if edge.unconfirmed {
            let unit = space(1.) * self.zoom;
            format!(r#"stroke-dasharray="{unit} {unit}""#)
        } else {
            String::new()
        };
        let svg = format!(
            r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">
                 <path d="M{sx} {sy} C{cx} {cy} {dx} {dy} {ex} {ey}" fill="none" stroke-width="{stroke}" {dash}/>
               </svg>"#
        );
        let wire = hidden(rect())
            .position(Position::new_absolute())
            .expanded()
            .interactive(false)
            .child(
                rect()
                    .position(Position::new_absolute().left(left).top(top))
                    .child(
                        SvgViewer::new(Bytes::from(svg))
                            .width(Size::px(w))
                            .height(Size::px(h))
                            .stroke(color)
                            .async_rasterization(false)
                            .show_loader(false),
                    ),
            );
        if edge.label.is_empty() {
            return wire;
        }
        let width = space(18.) * self.zoom;
        let left = center_x - width / 2.;
        let top = center_y - space(2.) * self.zoom;
        wire.child(
            rect()
                .position(Position::new_absolute().left(left).top(top))
                .width(Size::px(width))
                .layer(Layer::Relative(1))
                .center()
                .child(
                    rect()
                        .padding(Gaps::new_symmetric(0., space(1.)))
                        .background(t.color.background)
                        .child(
                            words(t, Step::Xs, t.color.charcoal, edge.label.clone())
                                .font_size(f32::from(t.text.get(Step::Xs).size) * self.zoom)
                                .max_lines(1)
                                .text_overflow(TextOverflow::Ellipsis),
                        ),
                ),
        )
    }
}

#[derive(Clone, PartialEq)]
struct Vertex {
    node: GraphNode,
    selected: bool,
    zoom: f32,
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
            (
                if hover() { c.accent } else { c.background },
                if self.node.unconfirmed {
                    c.hairline_strong
                } else {
                    c.border
                },
            )
        };
        let body = slot(rect(), "graph-node")
            .expanded()
            .corner_radius(t.radius.lg)
            .background(fill)
            .maybe(!self.node.unconfirmed || selected, |r| {
                r.border(
                    hairline(if selected { c.foreground } else { edge }).width(if selected {
                        line::QUOTE * self.zoom
                    } else {
                        line::HAIRLINE * self.zoom
                    }),
                )
            })
            .padding(Gaps::new_symmetric(0., space(3.) * self.zoom))
            .spacing(space(0.5) * self.zoom)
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
            .child({
                let label = |s: String| {
                    words(t, Step::Xs, c.muted_foreground, s)
                        .font_size(f32::from(t.text.get(Step::Xs).size) * self.zoom)
                        .max_lines(1)
                        .text_overflow(TextOverflow::Ellipsis)
                };
                let kind = if self.node.kind.is_empty() {
                    "노드"
                } else {
                    &self.node.kind
                };
                across(1.5 * self.zoom)
                    .child(label(kind.into()).width(Size::flex(1.)))
                    .maybe_child(self.node.unconfirmed.then(|| label("미확인".into())))
            })
            .child(
                crate::text::unshifted(
                    t,
                    Step::Sm,
                    Weight::Medium,
                    c.foreground,
                    self.node.label.clone(),
                )
                .font_size(f32::from(t.text.get(Step::Sm).size) * self.zoom)
                .max_lines(1)
                .text_overflow(TextOverflow::Ellipsis),
            );
        let frame = rect()
            .expanded()
            .child(body)
            .maybe(self.node.unconfirmed && !selected, |r| {
                let (w, h) = (space(44.), space(15.));
                let radius = t.radius.lg;
                let inset = line::HAIRLINE / 2.;
                let dash = space(0.75);
                let svg = format!(
                    r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">
                    <rect x="{inset}" y="{inset}" width="{}" height="{}" rx="{radius}"
                     fill="none" stroke-width="{}" stroke-dasharray="{dash} {dash}"/>
                   </svg>"#,
                    w - line::HAIRLINE,
                    h - line::HAIRLINE,
                    line::HAIRLINE
                );
                r.child(
                    hidden(rect())
                        .interactive(false)
                        .position(Position::new_absolute().left(0.).top(0.))
                        .child(
                            SvgViewer::new(Bytes::from(svg))
                                .width(Size::px(w * self.zoom))
                                .height(Size::px(h * self.zoom))
                                .stroke(edge)
                                .async_rasterization(false)
                                .show_loader(false),
                        ),
                )
            });
        focus_ring(
            shows_ring(focus(), false),
            t.radius.lg,
            in_group(frame, use_focus_group()),
        )
        .width(Size::fill())
        .height(Size::fill())
        .tab_stop(id, true)
    }
}

impl GraphView {
    fn on_path(&self, edge: &GraphEdge) -> bool {
        self.path.windows(2).any(|p| {
            (p[0] == edge.source && p[1] == edge.target)
                || (p[0] == edge.target && p[1] == edge.source)
        })
    }

    fn diagram(&self, t: &Theme, viewport: (f32, f32), zoom: Option<f32>) -> (Rect, f32) {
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
        // 카드 폭 기준으로 맞춘 다음, 탭 콘텐츠의 좌우 여백만큼 원점을 옮긴다.
        let mut g = Geometry::fit(self.direction, ranks, lanes, viewport, zoom);
        g.left = (g.left - space(3.)).max(0.);
        let (left, top) = g.placement(Cell {
            rank: ranks.saturating_sub(1),
            lane: lanes.saturating_sub(1),
            peers: lanes,
        });
        let wires = edges.into_iter().map(|(edge, a, b)| {
            g.edge(t, layout[a], layout[b], edge, self.on_path(edge))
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
                    zoom: g.zoom,
                    selected: self.selected_id.as_ref() == Some(&node.id),
                    highlighted: self.path.contains(&node.id),
                    select: self.on_select.clone(),
                })
                .into_element()
        });
        let drawing = rect()
            .width(Size::px(left + g.width + g.left))
            .height(Size::px(top + g.height + g.top))
            .children(wires)
            .children(nodes);
        let horizontal = ScrollView::new()
            .direction(Direction::Horizontal)
            .height(Size::Inner)
            .show_scrollbar(!use_still())
            .child(drawing);
        let frame = stack(0.)
            .height(Size::fill())
            .overflow(Overflow::Clip)
            .child(
                ScrollView::new()
                    .show_scrollbar(!use_still())
                    .child(horizontal),
            );
        (frame, g.zoom)
    }
    fn list(&self) -> Rect {
        let status = |unconfirmed| if unconfirmed { "미확인" } else { "확인" };
        let path = |included| if included { "포함" } else { "—" };
        let nodes = self.nodes.iter().map(|node| {
            Record::new(
                &node.id,
                [
                    &node.label,
                    if node.kind.is_empty() {
                        "—"
                    } else {
                        &node.kind
                    },
                    status(node.unconfirmed),
                    path(self.path.contains(&node.id)),
                ],
            )
        });
        let labels = self
            .nodes
            .iter()
            .map(|n| (&n.id, n.label.as_str()))
            .collect::<HashMap<_, _>>();
        let edges = self.edges.iter().enumerate().map(|(i, edge)| {
            Record::new(
                format!("{}-{}-{i}", edge.source, edge.target),
                [
                    labels.get(&edge.source).copied().unwrap_or(&edge.source),
                    if edge.label.is_empty() {
                        "—"
                    } else {
                        &edge.label
                    },
                    labels.get(&edge.target).copied().unwrap_or(&edge.target),
                    status(edge.unconfirmed),
                    path(self.on_path(edge)),
                ],
            )
        });
        stack(4.)
            .padding(Gaps::new_symmetric(space(4.), space(1.)))
            .child(Table {
                caption: "노드".into(),
                caption_hidden: true,
                columns: ["노드", "유형", "상태", "경로"].map(Column::new).into(),
                rows: nodes.collect(),
                ..Default::default()
            })
            .child(Table {
                caption: "관계".into(),
                caption_hidden: true,
                columns: ["출발", "관계", "도착", "상태", "경로"]
                    .map(Column::new)
                    .into(),
                rows: edges.collect(),
                ..Default::default()
            })
    }
}

impl Component for GraphView {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let view = use_state(|| "graph".to_owned());
        let mut level = use_state(|| None::<f32>);
        let mut area = use_state(|| (space(96.), space(96.)));
        let card = slot(stack(0.), "graph-view")
            .a11y_role(Role::Region)
            .a11y_alt(self.label.clone())
            .background(t.color.card)
            .corner_radius(t.radius.lg)
            .border(hairline(t.color.border));
        if self.error.is_some() || self.nodes.is_empty() {
            let error = self.error.is_some();
            return card
                .padding(Gaps::new_symmetric(space(6.), space(4.)))
                .maybe(error, |r| r.a11y_role(Role::Alert))
                .child(words(
                    t,
                    Step::Sm,
                    if error {
                        t.color.status_danger
                    } else {
                        t.color.muted_foreground
                    },
                    self.error.clone().unwrap_or_else(|| {
                        format!(
                            "{} — 관계 데이터가 없다. 입력이 없으면 관계를 추정해 그리지 않는다.",
                            self.label
                        )
                    }),
                ));
        }

        let graph = view.read().as_str() == "graph";
        let mut zoom = None;
        let (width, height) = area();
        let header = t.control.sm + space(4.) + line::HAIRLINE;
        let legend = f32::from(t.text.get(Step::Xs).line) + space(4.);
        let canvas = if self.fill {
            (height - header - legend).max(0.)
        } else {
            space(96.) - line::HAIRLINE
        };
        let mut figure = stack(0.);
        let mut list = stack(0.);
        if graph {
            let (drawing, scale) = self.diagram(t, (width, canvas), level());
            zoom = Some(scale);
            figure = figure
                .child(rule(t))
                .child(stack(0.).height(Size::px(canvas)).child(drawing))
                .child(
                    rect()
                        .padding(Gaps::new_symmetric(space(2.), space(1.)))
                        .child(words(
                            t,
                            Step::Xs,
                            t.color.muted_foreground,
                            "굵은 선 = 강조 경로 · 점선 = 미확인 · 노드를 누르면 선택한다",
                        )),
                );
        } else {
            list = list.child(rule(t));
            if self.fill {
                list = list.child(
                    ScrollView::new()
                        .height(Size::px((height - header).max(0.)))
                        .show_scrollbar(!use_still())
                        .child(self.list()),
                );
            } else {
                list = list.child(self.list());
            }
        }
        let mut tabs = Tabs::new(
            format!("{} 보기 방식", self.label),
            [
                TabPanel::new(NavLink::new("graph", "그래프"), figure),
                TabPanel::new(NavLink::new("list", "목록"), list),
            ],
        );
        tabs.selected = Some(view);
        tabs.activate_on_focus = false;
        card.maybe(self.fill, |r| r.height(Size::fill()))
            .on_sized(move |e: Event<SizedEventData>| {
                area.set_if_modified((e.area.width(), e.area.height()));
            })
            .padding(Gaps::new(space(2.), space(3.), 0., space(3.)))
            .child(tabs)
            .maybe_child(zoom.map(|zoom| {
                let control = |mark: &'static str, label: &'static str| {
                    Button::new()
                        .variant(ButtonVariant::Ghost)
                        .size(ButtonSize::IconSm)
                        .label(mark)
                        .a11y_label(label)
                };
                row(1.)
                    .position(Position::new_absolute().right(0.).top(0.))
                    .child(control("+", "확대").on_press(move |_| level.set(Some(zoom * 1.2))))
                    .child(control("−", "축소").on_press(move |_| level.set(Some(zoom / 1.2))))
                    .child(control("⛶", "처음 위치로").on_press(move |_| level.set(None)))
            }))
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
    fn fit_centers_each_rank_and_preserves_the_zoom_bounds() {
        let (cells, ranks, lanes) = layout(3, &[(0, 1), (0, 2)]);
        assert!(cells[2].lane < cells[1].lane);
        for direction in [Layout::LeftToRight, Layout::TopToBottom] {
            let viewport = (space(166.), space(96.));
            let g = Geometry::fit(direction, ranks, lanes, viewport, None);
            let axis = |i: usize| {
                let (x, y) = g.placement(cells[i]);
                assert!(x >= 0. && x + g.width <= viewport.0);
                assert!(y >= 0. && y + g.height <= viewport.1);
                if g.vertical { x } else { y }
            };
            assert!((axis(0) - (axis(1) + axis(2)) / 2.).abs() < 0.001);
            assert_eq!(
                Geometry::fit(direction, ranks, lanes, viewport, Some(0.)).zoom,
                0.3
            );
            assert_eq!(
                Geometry::fit(direction, ranks, lanes, viewport, Some(10.)).zoom,
                2.
            );
        }
    }

    #[test]
    fn path_highlights_adjacent_nodes_in_either_direction() {
        let diagram = GraphView {
            path: vec!["A".into(), "B".into(), "C".into()],
            ..Default::default()
        };
        for (source, target, expected) in [("A", "B", true), ("C", "B", true), ("A", "C", false)] {
            assert_eq!(
                diagram.on_path(&GraphEdge {
                    source: source.into(),
                    target: target.into(),
                    ..Default::default()
                }),
                expected
            );
        }
    }

    #[test]
    fn cycles_and_isolated_nodes_get_distinct_cells() {
        let (cells, _, _) = layout(8, &[(0, 1), (0, 2), (1, 3), (2, 3), (4, 5), (5, 4), (7, 7)]);
        assert!(cells[3].rank > cells[1].rank && cells[3].rank > cells[2].rank);
        for (i, cell) in cells.iter().enumerate() {
            assert!(!cells[..i].contains(cell))
        }
    }
}
