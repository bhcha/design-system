//! 진행률, 순서 편집, 흐름과 체크 목록.
use super::atoms::{Status, lozenge};
use super::*;
use crate::markdown::code::SideScroll;

#[derive(Clone, PartialEq)]
pub struct Progress {
    pub label: String,
    pub value: Option<f64>,
    pub min: f64,
    pub max: f64,
}
impl Progress {
    pub fn percent(label: impl Into<String>, value: f64) -> Self {
        Self {
            label: label.into(),
            value: Some(value),
            min: 0.,
            max: 100.,
        }
    }
    fn bounded(&self) -> Option<(f64, f64)> {
        let v = self.value?;
        let span = self.max - self.min;
        if !v.is_finite() || !span.is_finite() || span <= 0. {
            return None;
        }
        let value = v.clamp(self.min, self.max);
        Some((value, 100. * ((value - self.min) / span)))
    }
}
pub fn progress_label(t: &Theme, label: &str) -> Label {
    slot(
        text(
            t,
            Step::Sm,
            Weight::Medium,
            t.color.foreground,
            label.to_owned(),
        ),
        "progress-label",
    )
}
pub fn progress_value(t: &Theme, pct: Option<f64>) -> Label {
    let value = pct.map_or_else(|| "진행 중".to_string(), |p| format!("{p:.0}%"));
    slot(
        words(t, Step::Sm, t.color.muted_foreground, value),
        "progress-value",
    )
}
pub fn progress_indicator(t: &Theme, pct: f32) -> Rect {
    slot(rect(), "progress-indicator")
        .width(Size::percent(pct.clamp(0., 100.)))
        .height(Size::fill())
        .background(t.color.primary)
}
pub fn progress_track(t: &Theme, pct: Option<f64>) -> Rect {
    slot(rect(), "progress-track")
        .width(Size::fill())
        .height(Size::px(space(1.)))
        .corner_radius(t.radius.full)
        .background(t.color.border)
        .overflow(Overflow::Clip)
        .maybe_child(pct.map(|p| progress_indicator(t, p as f32)))
}
impl Component for Progress {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let value = self.bounded();
        let pct = value.map(|p| p.1);
        let (lo, hi) = (self.min, self.max);
        slot(stack(3.), "progress")
            .a11y_role(Role::ProgressIndicator)
            .a11y_alt(self.label.clone())
            .a11y_builder(move |n| {
                if let Some((v, _)) = value {
                    n.set_min_numeric_value(lo);
                    n.set_max_numeric_value(hi);
                    n.set_numeric_value(v);
                }
            })
            .child(
                hidden(across(3.))
                    .child(progress_label(t, &self.label).width(Size::flex(1.)))
                    .child(progress_value(t, pct)),
            )
            .child(progress_track(t, pct))
    }
}

#[derive(Clone, PartialEq)]
pub struct ProgressSteps {
    pub current: usize,
    pub steps: usize,
    pub label: Option<String>,
}
impl Component for ProgressSteps {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        if self.steps == 0 {
            return hidden(rect());
        }
        let current = self.current.clamp(1, self.steps);
        let ink = t.pick(t.color.charcoal, t.color.muted_foreground);
        let bars = (1..=self.steps).map(|n| {
            let (width, color) = match n.cmp(&current) {
                std::cmp::Ordering::Less => (t.pick(space(3.), space(4.5)), t.color.charcoal),
                std::cmp::Ordering::Equal => (t.pick(space(6.), space(7.)), t.color.primary),
                std::cmp::Ordering::Greater => (
                    t.pick(space(3.), space(4.5)),
                    t.pick(t.color.mute, t.color.border),
                ),
            };
            slot(rect(), "progress-steps-bar")
                .height(Size::px(space(1.)))
                .width(Size::flex(width))
                .max_width(Size::px(width))
                .corner_radius(t.radius.full)
                .background(color)
                .into_element()
        });
        let gap = t.pick(space(1.), space(1.5));
        let width = (t.pick(space(3.), space(4.5)) + gap) * self.steps as f32 + space(3.) - gap;
        let track = slot(across(0.), "progress-steps-track")
            .width(Size::flex(1.))
            .max_width(Size::px(width))
            .spacing(gap)
            .children(bars);
        slot(rect(), "progress-steps")
            .width(Size::fill())
            .a11y_role(Role::Image)
            .a11y_alt(format!("{}단계 중 {current}단계", self.steps))
            .child(
                hidden(across(2.))
                    .maybe_child(self.label.clone().map(|s| words(t, Step::Xs, ink, s)))
                    .child(track),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct NumberedStep {
    pub id: String,
    pub title: String,
    pub child: Element,
    pub dim: bool,
}
#[derive(Clone, PartialEq)]
pub struct NumberedSteps(pub Vec<NumberedStep>);
impl Component for NumberedSteps {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let rows = self.0.iter().enumerate().map(|(i, item)| {
            let (bg, ink, title) = if item.dim {
                (c.border, c.charcoal, c.charcoal)
            } else {
                (c.primary, c.primary_foreground, c.foreground)
            };
            let number = hidden(rect())
                .center()
                .width(Size::px(space(8.)))
                .height(Size::px(space(8.)))
                .corner_radius(t.radius.full)
                .background(bg)
                .child(text(
                    t,
                    Step::Base,
                    Weight::Semibold,
                    ink,
                    (i + 1).to_string(),
                ));
            let body = stack(2.)
                .width(Size::flex(1.))
                .child(heading(t, &item.title, Step::Base, title, 3))
                .child(item.child.clone());
            stack(4.)
                .key(&item.id)
                .a11y_role(Role::ListItem)
                .maybe_child((i > 0).then(|| rule(t)))
                .child(
                    across(3.)
                        .cross_align(Alignment::Start)
                        .child(number)
                        .child(body),
                )
                .into_element()
        });
        slot(stack(4.), "numbered-steps")
            .padding(Gaps::new_symmetric(space(4.), 0.))
            .a11y_role(Role::List)
            .children(rows)
    }
}

#[derive(Clone, Copy, PartialEq, Default)]
pub enum FlowTone {
    #[default]
    Neutral,
    Current,
    Warn,
    Dim,
}
#[derive(Clone, PartialEq, Default)]
pub struct FlowStep {
    pub id: String,
    pub label: String,
    pub value: Option<String>,
    pub hint: Option<String>,
    pub tone: FlowTone,
    pub count: Option<usize>,
    pub on_open: Option<EventHandler<()>>,
}
#[derive(Clone, PartialEq)]
pub struct FlowSteps {
    pub label: String,
    pub steps: Vec<FlowStep>,
    pub compact: bool,
    pub separator: String,
}
impl Component for FlowSteps {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let steps = self.steps.iter().enumerate().map(|(i, item)| {
            let (fill, ink) = match item.tone {
                FlowTone::Current => (c.selected, c.primary),
                FlowTone::Warn => Status::Warn.palette(t),
                FlowTone::Dim => (c.muted, c.charcoal),
                FlowTone::Neutral => (c.muted, c.foreground),
            };
            let head = row(1.5)
                .child(text(t, Step::Xs, Weight::Semibold, ink, item.label.clone()))
                .maybe_child(item.count.map(|n| super::atoms::count_badge(t, n, "건")));
            let surface = rect()
                .spacing(space(0.5))
                .padding(Gaps::new_symmetric(space(2.), space(3.)))
                .corner_radius(t.radius.lg)
                .background(fill)
                .child(head)
                .maybe_child(
                    item.value
                        .clone()
                        .map(|v| text(t, Step::Base, Weight::Semibold, ink, v)),
                )
                .maybe_child(
                    item.hint
                        .clone()
                        .filter(|_| !self.compact)
                        .map(|s| words(t, Step::Xs, c.charcoal, s)),
                );
            let face = if let Some(click) = item.on_open.clone() {
                Pressable::new(surface, &item.label, click, t)
                    .link()
                    .current_page(item.tone == FlowTone::Current)
                    .compact()
                    .into_element()
            } else {
                surface
                    .maybe(item.tone == FlowTone::Current, |r| {
                        r.a11y_builder(|n| n.set_aria_current(crate::accesskit::AriaCurrent::Step))
                    })
                    .into_element()
            };
            row(2.)
                .key(&item.id)
                .a11y_role(Role::ListItem)
                .maybe_child((i > 0).then(|| {
                    hidden(rect()).child(words(t, Step::Base, c.charcoal, &self.separator))
                }))
                .child(face)
                .into_element()
        });
        SideScroll {
            slot: "flow-steps",
            name: self.label.clone(),
            inset_ring: true,
            child: row(2.)
                .padding(Gaps::new(0., 0., space(1.), 0.))
                .a11y_role(Role::List)
                .children(steps)
                .into_element(),
        }
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct StageCard {
    pub id: String,
    pub title: String,
    pub overline: Option<String>,
    pub statuses: Vec<(String, Status)>,
    pub content: Option<Element>,
    pub highlighted: bool,
}
#[derive(Clone, PartialEq)]
pub struct StageFlow {
    pub label: String,
    pub stages: Vec<StageCard>,
}
impl Component for StageFlow {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let cards = self.stages.iter().enumerate().map(|(i, stage)| {
            let (bg, edge) = if stage.highlighted {
                (c.selected, c.primary)
            } else {
                (c.background, c.border)
            };
            let statuses = stage
                .statuses
                .iter()
                .map(|(label, tone)| lozenge(t, label, *tone, None).into_element());
            let card = stack(1.5)
                .width(Size::px(space(56.)))
                .padding(space(3.))
                .corner_radius(t.radius.lg)
                .background(bg)
                .border(hairline(edge))
                .maybe_child(
                    stage
                        .overline
                        .as_ref()
                        .map(|v| text(t, Step::Xs, Weight::Medium, c.charcoal, v.to_uppercase())),
                )
                .child(heading(t, &stage.title, Step::Base, c.foreground, 3))
                .maybe_child((!stage.statuses.is_empty()).then(|| row(1.).children(statuses)))
                .maybe_child(stage.content.clone());
            row(2.)
                .key(&stage.id)
                .a11y_role(Role::ListItem)
                .maybe_child(
                    (i > 0).then(|| hidden(rect()).child(words(t, Step::Base, c.charcoal, "→"))),
                )
                .child(card)
                .into_element()
        });
        SideScroll {
            slot: "stage-flow",
            name: self.label.clone(),
            inset_ring: true,
            child: row(2.).a11y_role(Role::List).children(cards).into_element(),
        }
    }
}

#[derive(Clone, PartialEq)]
pub struct GapItem {
    pub id: String,
    pub label: String,
    pub hint: Option<String>,
    pub resolved: bool,
}
#[derive(Clone, PartialEq)]
pub struct GapChecklist {
    pub items: Vec<GapItem>,
    pub summary: Option<String>,
}
impl Component for GapChecklist {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        if self.items.is_empty() {
            return hidden(rect());
        }
        let items = self.items.iter().map(|item| {
            let (symbol, label, ink) = if item.resolved {
                ("✓", "해결", c.status_ok)
            } else {
                ("!", "확인 필요", c.status_warn)
            };
            let mark = rect()
                .a11y_role(Role::Image)
                .a11y_alt(label)
                .child(hidden(rect()).child(text(t, Step::Base, Weight::Semibold, ink, symbol)));
            let body = stack(1.)
                .width(Size::flex(1.))
                .child(text(
                    t,
                    Step::Base,
                    Weight::Medium,
                    if item.resolved {
                        c.charcoal
                    } else {
                        c.foreground
                    },
                    item.label.clone(),
                ))
                .maybe_child(item.hint.clone().map(|s| words(t, Step::Xs, c.charcoal, s)));
            across(2.)
                .key(&item.id)
                .a11y_role(Role::ListItem)
                .cross_align(Alignment::Start)
                .child(mark)
                .child(body)
                .into_element()
        });
        slot(stack(2.), "gap-checklist")
            .a11y_role(Role::List)
            .maybe_child(self.summary.clone().map(|s| {
                rect().a11y_role(Role::ListItem).child(text(
                    t,
                    Step::Xs,
                    Weight::Semibold,
                    c.charcoal,
                    s,
                ))
            }))
            .children(items)
    }
}

#[derive(Clone, PartialEq)]
pub struct OrderItem {
    pub id: String,
    pub label: String,
    pub seam: Option<(bool, String)>,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Move {
    Up,
    Down,
}
impl Move {
    pub fn destination(self, index: usize, len: usize) -> Option<usize> {
        if index >= len {
            return None;
        }
        match self {
            Self::Up => index.checked_sub(1),
            Self::Down => (index + 1 < len).then_some(index + 1),
        }
    }
}

/// 이동을 요청만 한다. 부모가 새 순서를 반영하며 식별자가 유지되면 기존 포커스도 이어진다.
#[derive(Clone, PartialEq)]
pub struct OrderList {
    pub items: Vec<OrderItem>,
    pub on_move: Option<EventHandler<(String, Move)>>,
}
impl Component for OrderList {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let items = self.items.iter().enumerate().map(|(i, item)| {
            let controls = self.on_move.clone().map(|on_move| {
                let control = |direction: Move, mark: &'static str, name: &str| {
                    let id = item.id.clone();
                    let request = on_move.clone();
                    Button::new()
                        .size(ButtonSize::IconSm)
                        .variant(ButtonVariant::Outline)
                        .enabled(direction.destination(i, self.items.len()).is_some())
                        .label(mark)
                        .a11y_label(format!("{}번째 항목을 {name}", i + 1))
                        .on_press(move |()| request.call((id.clone(), direction)))
                };
                row(1.).child(control(Move::Up, "↑", "위로")).child(control(
                    Move::Down,
                    "↓",
                    "아래로",
                ))
            });
            let line = across(2.)
                .padding(Gaps::new_symmetric(space(1.5), space(2.)))
                .background(c.muted)
                .corner_radius(t.radius.lg)
                .child(text(
                    t,
                    Step::Base,
                    Weight::Semibold,
                    c.primary,
                    (i + 1).to_string(),
                ))
                .child(
                    text(
                        t,
                        Step::Base,
                        Weight::Medium,
                        c.foreground,
                        item.label.clone(),
                    )
                    .width(Size::flex(1.)),
                )
                .maybe_child(controls);
            stack(1.)
                .key(&item.id)
                .a11y_role(Role::ListItem)
                .child(line)
                .maybe_child(item.seam.as_ref().map(|(ok, s)| {
                    words(
                        t,
                        Step::Xs,
                        if *ok { c.status_ok } else { c.status_warn },
                        format!("{} {s}", if *ok { "✓" } else { "!" }),
                    )
                }))
                .into_element()
        });
        slot(stack(1.), "order-list")
            .a11y_role(Role::List)
            .children(items)
    }
}

#[derive(PartialEq)]
struct Sample(String);
impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut current = use_state(|| 1usize);
        let mut order = use_state(|| vec!["자료 준비", "내용 확인", "배포"]);
        let labels = ["자료 준비", "내용 확인", "배포"];
        match self.0.as_str() {
            "progress" => stack(4.)
                .child(Progress::percent("내려받기 진행률", 40.))
                .child(ProgressSteps {
                    current: current(),
                    steps: 3,
                    label: Some(format!("{} / 3 단계", current())),
                })
                .child(
                    Button::new()
                        .size(ButtonSize::Sm)
                        .label("다음 단계로")
                        .enabled(current() < 3)
                        .on_press(move |()| {
                            let n = current();
                            current.set((n + 1).min(3));
                        }),
                )
                .into_element(),
            "gap-checklist" => GapChecklist {
                summary: Some("3개 중 2개 해결".into()),
                items: labels
                    .iter()
                    .enumerate()
                    .map(|(i, &s)| GapItem {
                        id: s.into(),
                        label: s.into(),
                        hint: Some(if i < 2 { "완료" } else { "승인 대기" }.into()),
                        resolved: i < 2,
                    })
                    .collect(),
            }
            .into_element(),
            "order-list" => OrderList {
                items: order
                    .read()
                    .iter()
                    .map(|&s| OrderItem {
                        id: s.into(),
                        label: s.into(),
                        seam: None,
                    })
                    .collect(),
                on_move: Some(EventHandler::from(move |(id, dir): (String, Move)| {
                    let mut list = order.read().clone();
                    if let Some(i) = list.iter().position(|s| *s == id)
                        && let Some(to) = dir.destination(i, list.len())
                    {
                        list.swap(i, to);
                        order.set(list);
                    }
                })),
            }
            .into_element(),
            "flow-steps" => FlowSteps {
                label: "작업 흐름".into(),
                compact: false,
                separator: "→".into(),
                steps: labels
                    .iter()
                    .enumerate()
                    .map(|(i, &s)| FlowStep {
                        id: s.into(),
                        label: s.into(),
                        count: Some([128, 45, 12][i]),
                        tone: if i == current() {
                            FlowTone::Current
                        } else {
                            FlowTone::Neutral
                        },
                        on_open: Some(EventHandler::from(move |()| current.set(i))),
                        ..Default::default()
                    })
                    .collect(),
            }
            .into_element(),
            "stage-flow" => StageFlow {
                label: "문서 검토".into(),
                stages: labels[..2]
                    .iter()
                    .enumerate()
                    .map(|(i, &s)| StageCard {
                        id: s.into(),
                        title: s.into(),
                        overline: Some(format!("단계 {}", i + 1)),
                        highlighted: i == 1,
                        statuses: vec![if i == 1 {
                            ("진행 중".into(), Status::Info)
                        } else {
                            ("완료".into(), Status::Ok)
                        }],
                        ..Default::default()
                    })
                    .collect(),
            }
            .into_element(),
            "numbered-steps" => NumberedSteps(
                labels
                    .iter()
                    .enumerate()
                    .map(|(i, &s)| NumberedStep {
                        id: s.into(),
                        title: s.into(),
                        dim: i > 1,
                        child: words(
                            t,
                            Step::Base,
                            t.color.charcoal,
                            [
                                "원본을 불러옵니다.",
                                "필수 항목을 점검합니다.",
                                "승인된 항목만 배포합니다.",
                            ][i],
                        )
                        .into_element(),
                    })
                    .collect(),
            )
            .into_element(),
            _ => unreachable!(),
        }
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    matches!(
        item,
        "progress"
            | "gap-checklist"
            | "order-list"
            | "flow-steps"
            | "stage-flow"
            | "numbered-steps"
    )
    .then(|| Sample(item.into()).into_element())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_progress_is_indeterminate_and_percentage_is_clamped() {
        assert_eq!(Progress::percent("작업", f64::NAN).bounded(), None);
        assert_eq!(
            Progress::percent("작업", 200.).bounded(),
            Some((100., 100.))
        );
        assert_eq!(
            Progress {
                min: 10.,
                max: 50.,
                ..Progress::percent("작업", 20.)
            }
            .bounded(),
            Some((20., 25.))
        );
        assert_eq!(
            Progress {
                min: 100.,
                ..Progress::percent("작업", 10.)
            }
            .bounded(),
            None
        );
    }
    #[test]
    fn order_does_not_wrap() {
        assert_eq!(Move::Up.destination(0, 3), None);
        assert_eq!(Move::Down.destination(2, 3), None);
        assert_eq!(Move::Down.destination(1, 3), Some(2));
        assert_eq!(Move::Up.destination(1, 3), Some(0));
        assert_eq!(Move::Down.destination(0, 0), None);
    }
}
