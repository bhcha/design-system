//! 지연 로드 트리 및 여러 열을 가로지르는 계층 탐색.
use super::*;
use crate::focus_ring::{RingSide, focus_ring, shows_ring};
use crate::overlay::{in_group, use_focus_group};
use std::{
    collections::{HashMap, HashSet},
    rc::Rc,
    time::{Duration, Instant},
};

#[derive(Clone, PartialEq, Debug, Default)]
pub enum TreeStatus {
    #[default]
    Ready,
    Deferred,
    Loading,
    More,
    Error,
}

#[derive(Clone, PartialEq)]
pub struct TreeNode {
    pub link: NavLink,
    pub children: Vec<String>,
    pub icon: Option<Icon>,
    pub status: TreeStatus,
    pub actions: Option<Element>,
}
impl TreeNode {
    pub fn new(link: NavLink) -> Self {
        Self {
            link,
            children: Vec::new(),
            icon: None,
            status: TreeStatus::Ready,
            actions: None,
        }
    }
    pub fn children(mut self, ids: impl IntoIterator<Item = impl Into<String>>) -> Self {
        self.children = ids.into_iter().map(Into::into).collect();
        self
    }
    fn branch(&self) -> bool {
        !self.children.is_empty() || self.status != TreeStatus::Ready
    }
}
#[derive(Clone, PartialEq, Debug)]
struct TreeRow {
    id: String,
    parent: Option<usize>,
    level: usize,
    pos: usize,
    len: usize,
    tail: bool,
}
/// 재귀 호출 없이 순환 참조와 중복 ID를 건너뛴다. 꼬리 행은 실제 자식과 따로 구분한다.
fn flatten(
    roots: &[String],
    nodes: &HashMap<String, TreeNode>,
    open: &HashSet<String>,
) -> Vec<TreeRow> {
    let mut stack: Vec<_> = roots
        .iter()
        .enumerate()
        .rev()
        .map(|(i, id)| TreeRow {
            id: id.clone(),
            parent: None,
            level: 1,
            pos: i + 1,
            len: roots.len(),
            tail: false,
        })
        .collect();
    let mut rows = Vec::new();
    let mut visited = HashSet::new();
    while let Some(row) = stack.pop() {
        if row.tail {
            rows.push(row);
            continue;
        }
        let Some(node) = nodes.get(&row.id) else {
            continue;
        };
        if !visited.insert(row.id.clone()) {
            continue;
        }
        if open.contains(&row.id) && node.branch() {
            let index = rows.len();
            let tail = node.status != TreeStatus::Ready;
            let len = node.children.len() + usize::from(tail);
            let child = |id: &str, pos, tail| TreeRow {
                id: id.to_owned(),
                parent: Some(index),
                level: row.level + 1,
                pos,
                len,
                tail,
            };
            if tail {
                stack.push(child(&row.id, len, true));
            }
            for (i, id) in node.children.iter().enumerate().rev() {
                stack.push(child(id, i + 1, false));
            }
        }
        rows.push(row);
    }
    rows
}

/// 한글 음절과 호환 자모를 한 기준으로 바꾼다. 값의 종성 ㅄ은 ㅂ, ㅅ 두 낱자로 찾을 수 있다.
fn search_key(s: &str) -> String {
    let mut out = String::new();
    let final_sound = [
        "", "ㄱ", "ㄲ", "ㄱㅅ", "ㄴ", "ㄴㅈ", "ㄴㅎ", "ㄷ", "ㄹ", "ㄹㄱ", "ㄹㅁ", "ㄹㅂ", "ㄹㅅ",
        "ㄹㅌ", "ㄹㅍ", "ㄹㅎ", "ㅁ", "ㅂ", "ㅂㅅ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ",
        "ㅎ",
    ];
    for c in s.chars().flat_map(char::to_lowercase) {
        if ('가'..='힣').contains(&c) {
            let i = c as usize - '가' as usize;
            out.push(
                "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
                    .chars()
                    .nth(i / (21 * 28))
                    .unwrap(),
            );
            out.push(
                "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
                    .chars()
                    .nth(i / 28 % 21)
                    .unwrap(),
            );
            out.push_str(final_sound[i % 28]);
        } else {
            out.push(c);
        }
    }
    out
}
#[derive(Clone, PartialEq)]
pub struct TreeView {
    pub label: String,
    pub roots: Vec<String>,
    pub nodes: Rc<HashMap<String, TreeNode>>,
    pub expanded: State<HashSet<String>>,
    pub selected: State<String>,
    pub on_select: Option<EventHandler<String>>,
    pub on_load: Option<EventHandler<String>>,
    pub on_more: Option<EventHandler<String>>,
    pub on_menu: Option<EventHandler<String>>,
}
impl TreeView {
    pub fn new(
        label: impl Into<String>,
        roots: Vec<String>,
        nodes: impl IntoIterator<Item = TreeNode>,
        expanded: State<HashSet<String>>,
        selected: State<String>,
    ) -> Self {
        Self {
            label: label.into(),
            roots,
            nodes: Rc::new(
                nodes
                    .into_iter()
                    .map(|item| (item.link.id.clone(), item))
                    .collect(),
            ),
            expanded,
            selected,
            on_select: None,
            on_load: None,
            on_more: None,
            on_menu: None,
        }
    }
    fn toggle(&self, row: &TreeRow) {
        let node = &self.nodes[&row.id];
        let mut expanded = self.expanded;
        if !node.branch() || node.link.disabled {
            return;
        }
        if expanded.write().remove(&row.id) {
            return;
        }
        expanded.write().insert(row.id.clone());
        if node.status == TreeStatus::Deferred
            && let Some(cb) = &self.on_load
        {
            cb.call(row.id.clone());
        }
    }
    fn activate(&self, row: &TreeRow) {
        let node = &self.nodes[&row.id];
        if node.link.disabled {
            return;
        }
        if row.tail {
            let callback = match node.status {
                TreeStatus::More => &self.on_more,
                TreeStatus::Error | TreeStatus::Deferred => &self.on_load,
                _ => return,
            };
            if let Some(cb) = callback {
                cb.call(row.id.clone());
            }
        } else {
            let mut selected = self.selected;
            selected.set_if_modified(row.id.clone());
            if let Some(cb) = &self.on_select {
                cb.call(row.id.clone());
            }
        }
    }
}
#[derive(Clone, PartialEq)]
struct TreeWindow {
    tree: TreeView,
    rows: Rc<Vec<TreeRow>>,
    active: usize,
    focused: bool,
    selected: String,
    focus_id: AccessibilityId,
    active_id: AccessibilityId,
    move_to: EventHandler<usize>,
}
impl TreeWindow {
    fn row(&self, index: usize, height: f32, t: &'static Theme) -> Element {
        let row_data = &self.rows[index];
        let node = &self.tree.nodes[&row_data.id];
        let (open, branch, tail) = (
            self.tree.expanded.read().contains(&row_data.id),
            node.branch(),
            row_data.tail,
        );
        let current = index == self.active;
        let selected = row_data.id == self.selected && !tail;
        let left = (row_data.level - 1) as f32 * space(4.) + space(1.);
        let label = if tail {
            match node.status {
                TreeStatus::Loading => "읽는 중…",
                TreeStatus::Error => "다시 시도",
                TreeStatus::More => "더 보기",
                _ => "자식 읽기",
            }
            .into()
        } else {
            node.link.label.clone()
        };
        let ink = if tail && node.status == TreeStatus::Error {
            t.color.destructive
        } else if node.link.disabled {
            t.color.mute
        } else {
            t.color.foreground
        };
        let state = self.clone();
        let control = rect()
            .width(Size::px(t.control.icon))
            .center()
            .maybe(branch && !tail, |r| {
                r.rotate(if open { 0. } else { -90. })
                    .child(icon(Icon::ChevronDown, t.control.icon_sm, ink))
                    .on_pointer_press(move |e: Event<PointerEventData>| {
                        e.stop_propagation();
                        if e.data().is_primary() {
                            state.focus_id.request_focus();
                            state.move_to.call(index);
                            state.tree.toggle(&state.rows[index]);
                        }
                    })
            });
        let state = self.clone();
        let (level, pos, len) = (row_data.level, row_data.pos, row_data.len);
        let key = format!("{}:{}", row_data.id, tail);
        slot(row(), "tree-view-row")
            .key(&key)
            .width(Size::fill())
            .height(Size::px(height))
            .spacing(space(1.))
            .padding(Gaps::new(0., space(2.), 0., left))
            .background(if selected {
                t.color.selected
            } else {
                Color::TRANSPARENT
            })
            .corner_radius(t.radius.sm)
            .maybe(current, |r| r.a11y_id(self.active_id))
            .maybe(current && self.focused, |r| {
                r.border(hairline(t.color.ring))
            })
            .a11y_role(AccessibilityRole::TreeItem)
            .a11y_alt(label.clone())
            .a11y_enabled(!node.link.disabled)
            .a11y_builder(move |n| {
                n.set_level(level);
                n.set_size_of_set(len);
                n.set_position_in_set(pos);
                n.set_selected(selected);
                if branch && !tail {
                    n.set_expanded(open);
                }
            })
            .on_pointer_press(move |e: Event<PointerEventData>| {
                state.focus_id.request_focus();
                state.move_to.call(index);
                if e.data().is_primary() {
                    state.tree.activate(&state.rows[index]);
                } else if e.button() == Some(MouseButton::Right)
                    && let Some(cb) = &state.tree.on_menu
                {
                    cb.call(state.rows[index].id.clone());
                }
            })
            .child(control)
            .maybe_child(
                node.icon
                    .filter(|_| !tail)
                    .map(|v| icon(v, t.control.icon_sm, ink)),
            )
            .child(
                rect().width(Size::flex(1.)).child(
                    text(t, Step::Sm, Weight::Normal, ink, label)
                        .max_lines(1)
                        .text_overflow(TextOverflow::Ellipsis),
                ),
            )
            .maybe_child(
                node.link
                    .detail
                    .as_ref()
                    .filter(|_| !tail)
                    .map(|s| note(t, s)),
            )
            .maybe_child(
                node.link
                    .count
                    .filter(|_| !tail)
                    .map(|v| note(t, v.to_string())),
            )
            .maybe_child(node.actions.clone().filter(|_| current && !tail))
            .into_element()
    }
}
impl Component for TreeView {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let rows = Rc::new(flatten(&self.roots, &self.nodes, &self.expanded.read()));
        let id = use_a11y();
        let active_id = use_a11y();
        let focus = use_focus(id);
        let mut cursor = use_state(|| (self.selected.read().clone(), false));
        let active = rows
            .iter()
            .position(|r| r.id == cursor.read().0 && r.tail == cursor.read().1)
            .or_else(|| rows.iter().position(|r| r.id == cursor.read().0))
            .unwrap_or(0);
        let mut scroll = use_scroll_controller(ScrollConfig::default);
        let mut view = use_state(|| 0f32);
        let mut query = use_state(|| (String::new(), Instant::now()));
        let height = t.control.default;
        let move_to = EventHandler::new({
            let rows = rows.clone();
            move |i: usize| {
                if let Some(row) = rows.get(i) {
                    cursor.set_if_modified((row.id.clone(), row.tail));
                    let top = i as f32 * height;
                    let from = -scroll.position().y;
                    let visible = *view.peek();
                    if top < from {
                        scroll.scroll_to_y(-top.round() as i32);
                    } else if top + height > from + visible {
                        scroll.scroll_to_y(-(top + height - visible).max(0.).round() as i32);
                    }
                }
            }
        });
        let data = TreeWindow {
            tree: self.clone(),
            rows: rows.clone(),
            active,
            focused: focus() == Focus::Keyboard,
            selected: self.selected.read().clone(),
            focus_id: id,
            active_id,
            move_to: move_to.clone(),
        };
        let total = rows.len();
        let list = VirtualScrollView::new_with_data_controlled(
            data,
            move |item, data: &TreeWindow| data.row(item.index, item.size, t),
            scroll,
        )
        .item_size(height)
        .length(total)
        .scroll_with_arrows(false)
        .on_sized(move |e: Event<SizedEventData>| view.set_if_modified(e.visible_area.height()));
        let tree = self.clone();
        let container = slot(wide(), "tree-view")
            .height(Size::fill())
            .a11y_id(id)
            .a11y_role(AccessibilityRole::Tree)
            .a11y_alt(self.label.clone())
            .a11y_focusable(true)
            .a11y_builder(move |n| {
                if total > 0 {
                    n.set_active_descendant(active_id);
                }
            })
            .on_key_down(move |e: Event<KeyboardEventData>| {
                let Some(row) = rows.get(active) else {
                    return;
                };
                let is_open = !row.tail && tree.expanded.peek().contains(&row.id);
                let target = match &e.key {
                    Key::Named(NamedKey::Home) => Some(0),
                    Key::Named(NamedKey::End) => Some(total - 1),
                    Key::Named(NamedKey::ArrowUp) => Some(active.saturating_sub(1)),
                    Key::Named(NamedKey::ArrowDown) => Some((active + 1).min(total - 1)),
                    Key::Named(NamedKey::ArrowLeft) if !is_open => row.parent,
                    Key::Named(NamedKey::ArrowRight) if is_open => rows
                        .get(active + 1)
                        .filter(|v| v.parent == Some(active))
                        .map(|_| active + 1),
                    Key::Named(NamedKey::ArrowLeft | NamedKey::ArrowRight) => {
                        if !row.tail {
                            tree.toggle(row);
                        }
                        None
                    }
                    Key::Named(NamedKey::Enter) => {
                        tree.activate(row);
                        None
                    }
                    Key::Character(s) if s == " " => {
                        tree.activate(row);
                        None
                    }
                    Key::Named(NamedKey::ContextMenu | NamedKey::F10)
                        if e.key == Key::Named(NamedKey::ContextMenu)
                            || e.modifiers.contains(Modifiers::SHIFT) =>
                    {
                        if let Some(cb) = &tree.on_menu {
                            cb.call(row.id.clone());
                        }
                        None
                    }
                    Key::Character(s)
                        if !e
                            .modifiers
                            .intersects(Modifiers::META | Modifiers::CONTROL | Modifiers::ALT) =>
                    {
                        let mut q = query.write();
                        if q.1.elapsed() > Duration::from_millis(700) {
                            q.0.clear();
                        }
                        q.0.push_str(&search_key(s));
                        q.1 = Instant::now();
                        (1..=total).map(|n| (active + n) % total).find(|&i| {
                            !rows[i].tail
                                && search_key(&tree.nodes[&rows[i].id].link.label).starts_with(&q.0)
                        })
                    }
                    _ => return,
                };
                e.prevent_default();
                e.stop_propagation();
                if let Some(i) = target {
                    move_to.call(i);
                }
            })
            .child(list);
        focus_ring(
            shows_ring(focus(), false),
            t.radius.sm,
            in_group(container, use_focus_group()),
        )
        .side(RingSide::Inside)
        .tab_stop(id, true)
        .width(Size::fill())
        .height(Size::fill())
    }
}

#[derive(Clone, PartialEq)]
pub struct MillerItemBody(pub NavLink);
impl Component for MillerItemBody {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        wide()
            .padding(space(2.))
            .spacing(space(1.))
            .child(
                text(
                    t,
                    Step::Xs,
                    Weight::Semibold,
                    t.color.charcoal,
                    self.0.id.clone(),
                )
                .max_lines(1)
                .text_overflow(TextOverflow::Ellipsis),
            )
            .child(text(
                t,
                Step::Base,
                Weight::Normal,
                t.color.foreground,
                self.0.label.clone(),
            ))
            .maybe_child(
                self.0
                    .detail
                    .as_ref()
                    .map(|s| text(t, Step::Xs, Weight::Normal, t.color.charcoal, s.clone())),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct MillerColumns {
    pub label: String,
    pub columns: Vec<NavGroup>,
    pub selected: State<Vec<String>>,
    pub on_select: Option<EventHandler<(usize, String)>>,
}
impl MillerColumns {
    fn item_link(&self, t: &Theme, item: &NavLink, column: usize) -> Action {
        let mut selected = self.selected;
        let active = selected.read().get(column) == Some(&item.id);
        let id = item.id.clone();
        let change = self.on_select.clone();
        Action::new(
            "miller-item",
            item.label.clone(),
            wide()
                .padding(Gaps::new(0., 0., 0., line::QUOTE))
                .corner_radius(t.radius.lg)
                .border(
                    hairline(if active {
                        t.color.primary
                    } else {
                        t.color.border
                    })
                    .width(BorderWidth {
                        left: line::QUOTE,
                        ..Default::default()
                    }),
                )
                .child(MillerItemBody(item.clone())),
            move |()| {
                {
                    let mut selection = selected.write();
                    selection.resize(column + 1, String::new());
                    selection[column] = id.clone();
                }
                if let Some(cb) = &change {
                    cb.call((column, id.clone()));
                }
            },
        )
        .width(Size::fill())
        .enabled(!item.disabled)
        .role(AccessibilityRole::Link)
        .selected(active)
        .radius(t.radius.lg)
        .highlight(active)
    }
    fn columns(&self, t: &Theme, keyboard: bool) -> Rect {
        let keys: Vec<_> = self
            .columns
            .iter()
            .flat_map(|g| g.items.iter().map(|i| format!("{}:{}", g.title, i.id)))
            .collect();
        let ids = use_ids(keys.iter().map(String::as_str));
        let mut ids = ids.into_iter();
        let grid: Rc<Vec<Vec<_>>> = Rc::new(
            self.columns
                .iter()
                .map(|g| {
                    g.items
                        .iter()
                        .map(|i| (ids.next().unwrap(), !i.disabled))
                        .collect()
                })
                .collect(),
        );
        let count = grid.len();
        let window = Platform::get().current_window().root_size.read().width;
        let mut width = use_state(|| window);
        let mut sizes = use_state(Vec::<f32>::new);
        let mut heights = use_state(HashMap::<usize, f32>::new);
        let mut level = use_state(|| 0usize);
        let mut pending = use_state(|| None::<AccessibilityId>);
        use_side_effect_with_deps(&pending(), move |target| {
            if let Some(id) = target {
                id.request_focus();
                pending.set(None);
            }
        });
        let at = level().min(count.saturating_sub(1));
        let viewport = Platform::get().current_window().root_size.read().width;
        let desktop = viewport >= XL;
        let handles = keyboard && desktop && count > 1;
        let span = if desktop {
            count
        } else if viewport < MD {
            count.min(1)
        } else {
            count.min(3)
        };
        let start = at.saturating_sub(span / 2).min(count.saturating_sub(span));
        // 가장 긴 열에 높이를 맞추고 창보다 긴 목록에만 내부 스크롤을 쓴다.
        let header_height = f32::from(t.text.get(Step::Xs).line) + space(4.) + line::QUOTE;
        let max_height = (start..start + span)
            .filter_map(|i| heights.read().get(&i).copied())
            .reduce(f32::max)
            .map(|height| height + header_height + line::HAIRLINE * 2.);
        let width_left = (width() - space(2.) * count.saturating_sub(1) as f32).max(0.);
        let default_width = width_left / count.max(1) as f32;
        let widths = if sizes.read().len() == count {
            sizes.read().clone()
        } else {
            vec![default_width; count]
        };
        let preferred: Vec<_> = self
            .columns
            .iter()
            .enumerate()
            .map(|(i, group)| {
                let current = group
                    .items
                    .iter()
                    .position(|it| !it.disabled && self.selected.read().get(i) == Some(&it.id));
                current
                    .map(|j| grid[i][j].0)
                    .or_else(|| grid[i].iter().find(|p| p.1).map(|p| p.0))
            })
            .collect();
        let navigate = EventHandler::new(move |target: usize| {
            if let Some(id) = preferred.get(target) {
                level.set_if_modified(target);
                pending.set(*id);
            }
        });
        let mut columns = Vec::new();
        for c in start..start + span {
            let g = &self.columns[c];
            let links = g.items.iter().enumerate().map(|(i, item)| {
                let grid = grid.clone();
                let navigate = navigate.clone();
                let button =
                    self.item_link(t, item, c)
                        .id(grid[c][i].0)
                        .on_key(move |input: KeyInput| {
                            if !keyboard {
                                return KeyPass::Pass;
                            }
                            match input.key {
                                Key::Named(NamedKey::ArrowLeft) if c > 0 => navigate.call(c - 1),
                                Key::Named(NamedKey::ArrowRight) if c + 1 < count => {
                                    navigate.call(c + 1)
                                }
                                _ => {
                                    let enabled = grid[c].iter().map(|p| p.1).collect::<Vec<_>>();
                                    let Some(j) = next(&input.key, i, &enabled, true, true) else {
                                        return KeyPass::Pass;
                                    };
                                    grid[c][j].0.request_focus();
                                }
                            }
                            KeyPass::Stop
                        });
                wide().key(&item.id).child(button).into_element()
            });
            let head = row()
                .width(Size::fill())
                .spacing(space(2.))
                .padding(Gaps::new_symmetric(space(2.), space(3.)))
                .child(text(
                    t,
                    Step::Xs,
                    Weight::Semibold,
                    t.color.primary,
                    (c + 1).to_string(),
                ))
                .child(
                    rect()
                        .width(Size::flex(1.))
                        .a11y_role(AccessibilityRole::Heading)
                        .child(
                            text(
                                t,
                                Step::Xs,
                                Weight::Semibold,
                                t.color.charcoal,
                                g.title.clone(),
                            )
                            .max_lines(1)
                            .text_overflow(TextOverflow::Ellipsis),
                        ),
                )
                .child(text(
                    t,
                    Step::Xs,
                    Weight::Semibold,
                    t.color.charcoal,
                    g.items.len().to_string(),
                ));
            let items = wide()
                .padding(space(1.))
                .on_sized(move |event: Event<SizedEventData>| {
                    let height = event.area.height();
                    if heights.peek().get(&c) != Some(&height) {
                        heights.write().insert(c, height);
                    }
                })
                .children(links)
                .maybe_child(g.items.is_empty().then(|| muted(t, "항목이 없습니다.")));
            columns.push(
                slot(rect(), "miller-column")
                    .key(&g.title)
                    .width(if handles {
                        Size::px(widths[c])
                    } else {
                        Size::flex(1.)
                    })
                    .height(Size::fill())
                    .content(Content::Flex)
                    .border(hairline(t.color.border))
                    .corner_radius(t.radius.lg)
                    .padding(line::HAIRLINE)
                    .child(head)
                    .child(divider(t).height(Size::px(line::QUOTE)))
                    .child(wide().height(Size::flex(1.)).child(ScrollArea::new(items)))
                    .into_element(),
            );
            if handles && c + 1 < count {
                let pair = widths[c] + widths[c + 1];
                let low = space(48.).min(pair / 2.);
                let mut base = widths.clone();
                columns.push(
                    super::layout::ResizableHandle {
                        label: format!(
                            "{}와 {} 사이 크기 조절",
                            g.title,
                            self.columns[c + 1].title
                        ),
                        size: widths[c],
                        low,
                        high: pair - low,
                        on_toggle: None,
                        vertical: false,
                        disabled: low >= pair / 2.,
                        on_resize: EventHandler::new(move |new: f32| {
                            base[c] = new;
                            base[c + 1] = pair - new;
                            sizes.set_if_modified(base.clone());
                        }),
                    }
                    .into_element(),
                );
            }
        }
        let controls = if keyboard && !desktop && count > 0 {
            let previous = at.checked_sub(1).and_then(|index| self.columns.get(index));
            let next = self.columns.get(at + 1);
            let back = navigate.clone();
            Some(
                slot(row(), "miller-navigation")
                    .width(Size::fill())
                    .spacing(space(3.))
                    .padding(Gaps::new_symmetric(
                        space(2.) + line::HAIRLINE,
                        space(3.) + line::HAIRLINE,
                    ))
                    .border(hairline(t.color.border))
                    .corner_radius(t.radius.lg)
                    .a11y_role(AccessibilityRole::Navigation)
                    .a11y_alt("계층 단계 이동")
                    .child(
                        outline(
                            previous.map_or_else(|| "첫 단계".into(), |v| format!("‹ {}", v.title)),
                        )
                        .size(ButtonSize::Sm)
                        .enabled(previous.is_some())
                        .on_press(move |()| back.call(at.saturating_sub(1))),
                    )
                    .child(
                        rect().width(Size::flex(1.)).center().child(
                            rect()
                                .cross_align(Alignment::End)
                                .child(text(
                                    t,
                                    Step::Xs,
                                    Weight::Normal,
                                    t.color.charcoal,
                                    format!("{} / {count}", at + 1),
                                ))
                                .child(
                                    text(
                                        t,
                                        Step::Base,
                                        Weight::Semibold,
                                        t.color.foreground,
                                        self.columns[at].title.clone(),
                                    )
                                    .max_lines(1)
                                    .text_overflow(TextOverflow::Ellipsis),
                                ),
                        ),
                    )
                    .child(
                        outline(
                            next.map_or_else(|| "끝 단계".into(), |v| format!("{} ›", v.title)),
                        )
                        .size(ButtonSize::Sm)
                        .enabled(next.is_some())
                        .on_press(move |()| navigate.call(at + 1)),
                    )
                    .into_element(),
            )
        } else if handles {
            Some(
                outline("열 너비 초기화")
                    .size(ButtonSize::Sm)
                    .on_press(move |()| sizes.set(Vec::new()))
                    .into_element(),
            )
        } else {
            None
        };
        slot(wide(), "miller-columns")
            .height(Size::fill())
            .content(Content::Flex)
            .spacing(space(2.))
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt(self.label.clone())
            .on_sized(move |e: Event<SizedEventData>| {
                let available = e.area.width();
                if *width.peek() != available {
                    width.set(available);
                    sizes.set_if_modified(Vec::new());
                }
            })
            .maybe_child(controls)
            .child(
                row()
                    .width(Size::fill())
                    .height(Size::flex(1.))
                    .map(max_height, |r, height| r.max_height(Size::px(height)))
                    .maybe(!handles, |r| r.spacing(space(3.)))
                    .children(columns),
            )
    }
}
impl Component for MillerColumns {
    fn render(&self) -> impl IntoElement {
        self.columns(use_consume::<&'static Theme>(), false)
    }
}
#[derive(Clone, PartialEq)]
pub struct MillerNavigator(pub MillerColumns);
impl Component for MillerNavigator {
    fn render(&self) -> impl IntoElement {
        self.0.columns(use_consume::<&'static Theme>(), true)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cycles_and_incomplete_children_are_safe() {
        let root = TreeNode::new(NavLink::new("r", "root")).children(["a", "r", "missing"]);
        let mut a = TreeNode::new(NavLink::new("a", "child"));
        a.status = TreeStatus::More;
        let nodes = HashMap::from([("r".into(), root), ("a".into(), a)]);
        let rows = flatten(
            &["r".into()],
            &nodes,
            &HashSet::from(["r".into(), "a".into()]),
        );
        assert_eq!(rows.len(), 3);
        assert!(rows[2].tail);
        assert_eq!(rows[2].parent, Some(1));
        assert_eq!(flatten(&["r".into()], &nodes, &HashSet::new()).len(), 1);
    }
    #[test]
    fn korean_search_includes_partial_final_consonants() {
        assert!(search_key("값").starts_with("ㄱㅏㅂ"));
        assert!(search_key("가방").starts_with(&search_key("갑")));
        assert!(search_key("Sales").starts_with("sa"));
    }
}
