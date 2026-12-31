//! 겹침 면 안의 Tab 차례. 화면에 놓인 자리로 정한다.
//!
//! Freya의 묶음 이동은 쓰지 않는다. 조각의 접근성 값이 바뀔 때마다 id를 묶음의 끝에 다시 넣어
//! (`freya-core`의 `AccessibilityState::update`) 글을 치거나 버튼이 열린 뒤에는 차례가 뒤섞이고 어떤 조각에는 닿지 못한다.
//! 나중에 생긴 조각도 늘 끝에 온다.
//!
//! 그래서 포커스 받는 조각이 `use_tab_stop`으로 자기 id와 자리와 잠김을 적고, 겹침 면이 그것으로 다음 조각을 고른다.
//! DOM의 차례가 아니라 자리의 차례다. 위에서 아래로, 같은 줄이면 왼쪽에서 오른쪽으로 간다.
//!
//! 스크롤 상자는 한 덩어리다. 안의 것은 가려져도 밀리기 전후의 자리를 알리므로 바깥의 것과 섞어 줄 세울 수 없다.
//! 바깥에서는 상자의 자리로 줄을 세우고, 안의 것은 안에서 따로 줄을 세워 그 자리에 통째로 끼운다.
//! Freya가 알리는 자리로는 스크롤 상자 안인지 알 수 없어 상자가 `TabRegion`이나 `TabGroup`으로 적는다.
use std::{cell::RefCell, rc::Rc};

use freya::prelude::*;

/// 포커스 받는 조각 하나.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Stop {
    id: AccessibilityId,
    /// 창 기준 자리. 아직 놓이지 않았으면 없다.
    area: Option<Area>,
    enabled: bool,
    /// 자리와 무관하게 맨 뒤에 온다.
    at_end: bool,
    /// 든 스크롤 상자. 상자도 `Stop`으로 적힌다. 스스로 포커스를 받지 않는 상자는 늘 잠긴 것으로 적는다.
    region: Option<AccessibilityId>,
}

#[derive(Default)]
struct Stops {
    all: Vec<Stop>,
    /// 마지막으로 포커스를 가졌던 조각. 잠기거나 사라져 포커스를 잃었을 때 그 자리에서 이어 간다.
    last: Option<AccessibilityId>,
    /// 그 조각이 사라졌으면, 사라지기 전의 차례. 남은 조각들의 자리는 곧 바뀌므로 자리로는 찾을 수 없다.
    trail: Vec<AccessibilityId>,
}

/// 겹침 면 하나에 든 조각들. 면이 context로 준다.
#[derive(Clone)]
pub(crate) struct TabOrder {
    stops: Rc<RefCell<Stops>>,
    /// 조각이 놓일 때마다 는다. 첫 포커스는 모두 놓인 뒤에 정한다.
    placed: State<u32>,
}

/// 자기 자리가 어디든 맨 뒤에 오는 조각들. 대화상자의 닫기 버튼은 DOM에서 맨 뒤에 있다.
#[derive(Clone, Copy)]
struct AtEnd;

#[derive(PartialEq)]
pub(crate) struct TabLast(pub Element);

impl Component for TabLast {
    fn render(&self) -> impl IntoElement {
        use_provide_context(|| AtEnd);
        self.0.clone()
    }
}

/// 스크롤 상자에 든 것. `id`는 상자가 `use_tab_stop`으로 적은 것이다.
/// 상자가 포커스를 받으면 DOM처럼 안의 첫 조각 바로 앞에 온다.
#[derive(PartialEq)]
pub(crate) struct TabRegion {
    pub id: AccessibilityId,
    pub child: Element,
}

#[derive(Clone, Copy)]
struct InRegion(AccessibilityId);

impl Component for TabRegion {
    fn render(&self) -> impl IntoElement {
        let id = self.id;
        use_provide_context(move || InRegion(id));
        self.child.clone()
    }
}

/// 앱이 넣은 Freya의 맨 `ScrollView`를 한 덩어리로 묶는다. 겹침 면 안에서만 뜻이 있다.
/// 싸지 않으면 가려진 조각이 스크롤 상자 밖의 조각과 섞여 Tab 차례가 어긋난다.
#[derive(PartialEq)]
pub struct TabGroup {
    child: Element,
    width: Size,
    height: Size,
}

impl TabGroup {
    /// 폭은 부모를 채우고 높이는 안의 것에 맞춘다.
    pub fn new(child: impl IntoElement) -> Self {
        Self {
            child: child.into_element(),
            width: Size::fill(),
            height: Size::Inner,
        }
    }

    pub fn width(mut self, width: impl Into<Size>) -> Self {
        self.width = width.into();
        self
    }

    pub fn height(mut self, height: impl Into<Size>) -> Self {
        self.height = height.into();
        self
    }
}

impl Component for TabGroup {
    fn render(&self) -> impl IntoElement {
        let id = use_a11y();
        let frame = rect().width(self.width.clone()).height(self.height.clone());
        use_tab_stop(id, false).track(frame).child(TabRegion {
            id,
            child: self.child.clone(),
        })
    }
}

/// 가장 가까운 겹침 면의 차례. 겹침 면 밖이면 없다.
pub(crate) fn use_tab_order() -> Option<TabOrder> {
    use_try_consume::<TabOrder>()
}

/// 겹침 면이 자기 차례를 만들어 안에 준다.
pub(crate) fn use_provide_tab_order() -> TabOrder {
    let placed = use_state(|| 0);
    let order = use_provide_context(|| TabOrder {
        stops: Rc::default(),
        placed,
    });
    let watched = order.clone();
    use_side_effect(move || {
        let focused = *Platform::get()
            .current_window()
            .focused_accessibility_id
            .read();
        let mut stops = watched.stops.borrow_mut();
        if stops.all.iter().any(|stop| stop.id == focused) {
            stops.last = Some(focused);
            stops.trail.clear();
        }
    });
    order
}

/// 겹침 면의 Tab이 닿는 조각임을 적는다. 겹침 면 밖에서는 아무 일도 없다.
///
/// 디자인 시스템의 조각은 스스로 적는다. 앱이 Freya의 맨 조각을 겹침 면에 넣을 때 `in_group`과 함께 부르고
/// `TabStop::track`으로 자리를 알린다. 적지 않은 조각에는 Tab이 닿지 않는다.
pub fn use_tab_stop(id: AccessibilityId, enabled: bool) -> TabStop {
    use_optional_tab_stop(Some(id), enabled)
}

pub(crate) fn use_optional_tab_stop(id: Option<AccessibilityId>, enabled: bool) -> TabStop {
    let order = use_tab_order();
    let at_end = use_try_consume::<AtEnd>().is_some();
    let region = use_try_consume::<InRegion>().map(|InRegion(region)| region);
    let entry = order.zip(id);
    if let Some((order, id)) = &entry {
        order.update(Stop {
            id: *id,
            area: None,
            enabled,
            at_end,
            region,
        });
    }
    let leaving = entry.clone();
    use_drop(move || {
        if let Some((order, id)) = &leaving {
            order.remove(*id);
        }
    });
    TabStop(entry)
}

/// `use_tab_stop`이 주는 것.
#[derive(Clone)]
pub struct TabStop(Option<(TabOrder, AccessibilityId)>);

impl TabStop {
    /// 자리를 알린다. 이미 `on_sized`를 쓰는 조각이 그 안에서 부른다.
    pub fn place(&mut self, area: Area) {
        if let Some((order, id)) = &mut self.0 {
            order.place(*id, area);
        }
    }

    /// `on_sized`를 달아 자리를 알린다.
    pub fn track(self, element: Rect) -> Rect {
        let mut stop = self;
        element.on_sized(move |event: Event<SizedEventData>| stop.place(event.visible_area))
    }
}

impl TabOrder {
    /// 새 조각이면 적고, 있던 조각이면 잠김만 바꾼다.
    fn update(&self, new: Stop) {
        let mut stops = self.stops.borrow_mut();
        match stops.all.iter_mut().find(|stop| stop.id == new.id) {
            Some(stop) => stop.enabled = new.enabled,
            None => stops.all.push(new),
        }
    }

    fn place(&mut self, id: AccessibilityId, area: Area) {
        let mut stops = self.stops.borrow_mut();
        let Some(stop) = stops.all.iter_mut().find(|stop| stop.id == id) else {
            return;
        };
        let first = stop.area.replace(area).is_none();
        drop(stops);
        if first {
            *self.placed.write() += 1;
        }
    }

    fn remove(&self, id: AccessibilityId) {
        let mut stops = self.stops.borrow_mut();
        if stops.last == Some(id) {
            stops.trail = ids(&stops.all).collect();
        }
        stops.all.retain(|stop| stop.id != id);
    }

    /// 적힌 조각이 모두 놓였는가. 부르는 효과는 조각이 놓일 때마다 다시 돈다.
    pub fn settled(&self) -> bool {
        self.placed.read();
        self.stops
            .borrow()
            .all
            .iter()
            .all(|stop| stop.area.is_some())
    }

    pub fn has(&self, id: AccessibilityId) -> bool {
        self.stops.borrow().all.iter().any(|stop| stop.id == id)
    }

    /// 첫 조각이나 마지막 조각.
    pub fn end(&self, first: bool) -> Option<AccessibilityId> {
        let stops = self.stops.borrow();
        next(&stops.all, ids(&stops.all), None, first)
    }

    /// `from`의 다음이나 앞 조각. 끝에서는 돈다. 갈 수 있는 조각이 적혀 있지 않으면 없다.
    /// `from`이 적힌 조각이 아니면 마지막으로 포커스를 가졌던 자리에서 간다.
    pub fn beside(&self, from: AccessibilityId, forward: bool) -> Option<AccessibilityId> {
        let stops = self.stops.borrow();
        let own = stops.all.iter().any(|stop| stop.id == from);
        let from = if own { Some(from) } else { stops.last };
        if stops.trail.is_empty() || own {
            next(&stops.all, ids(&stops.all), from, forward)
        } else {
            next(&stops.all, stops.trail.iter().copied(), from, forward)
        }
    }
}

/// 화면의 차례대로의 id.
fn ids(all: &[Stop]) -> impl Iterator<Item = AccessibilityId> + use<> {
    in_reading_order(all.to_vec())
        .into_iter()
        .map(|stop| stop.id)
}

/// `order`의 차례로 `from`에서 갈 수 있는 조각까지 간다. 끝에서는 돈다. `from`과 `order`에는 사라진 조각이 있어도 된다.
fn next(
    all: &[Stop],
    order: impl Iterator<Item = AccessibilityId>,
    from: Option<AccessibilityId>,
    forward: bool,
) -> Option<AccessibilityId> {
    let mut order: Vec<_> = order.collect();
    if !forward {
        order.reverse();
    }
    if let Some(at) = order.iter().position(|id| Some(*id) == from) {
        order.rotate_left(at + 1);
    }
    order
        .into_iter()
        .find(|id| all.iter().any(|stop| stop.id == *id && stop.enabled))
}

/// 화면의 차례. 스크롤 상자 바로 뒤에 그 안의 것이 온다.
fn in_reading_order(stops: Vec<Stop>) -> Vec<Stop> {
    // 상자가 적혀 있지 않으면 안의 것을 바깥의 것으로 본다. 빠뜨리면 Tab이 닿지 않는다.
    let known = |region: AccessibilityId| stops.iter().any(|stop| stop.id == region);
    let holder = |stop: &Stop| stop.region.filter(|region| known(*region));
    let within = |region: Option<AccessibilityId>| {
        by_rows(
            stops
                .iter()
                .filter(|stop| holder(stop) == region)
                .copied()
                .collect(),
        )
    };
    let mut out = Vec::with_capacity(stops.len());
    // 다음에 볼 것이 끝에 있다.
    let mut waiting = within(None);
    waiting.reverse();
    while let Some(stop) = waiting.pop() {
        out.push(stop);
        waiting.extend(within(Some(stop.id)).into_iter().rev());
    }
    out
}

/// 위에서 아래로, 같은 줄이면 왼쪽에서 오른쪽으로. 높이가 다른 조각이 가운데를 맞춰 늘어선 것도 한 줄이다.
/// 스크롤 상자가 아닌 것으로 여러 단을 나눈 배치는 단이 아니라 줄로 읽는다.
fn by_rows(mut stops: Vec<Stop>) -> Vec<Stop> {
    let area = |stop: &Stop| stop.area.unwrap_or_default();
    let key = |stop: &Stop| (area(stop).min_y(), area(stop).min_x());
    stops.sort_by(|a, b| {
        let ends = a.at_end.cmp(&b.at_end);
        let ((ay, ax), (by, bx)) = (key(a), key(b));
        ends.then(ay.total_cmp(&by)).then(ax.total_cmp(&bx))
    });
    let mut out: Vec<Stop> = Vec::with_capacity(stops.len());
    let mut row: Vec<Stop> = Vec::new();
    let flush = |row: &mut Vec<Stop>, out: &mut Vec<Stop>| {
        row.sort_by(|a, b| area(a).min_x().total_cmp(&area(b).min_x()));
        out.append(row);
    };
    for stop in stops {
        let same_row = row.first().is_some_and(|head| {
            let (head_area, own) = (area(head), area(&stop));
            let holds = |outer: Area, inner: Area| {
                let middle = inner.center().y;
                outer.min_y() <= middle && middle < outer.max_y()
            };
            head.at_end == stop.at_end && (holds(head_area, own) || holds(own, head_area))
        });
        if !same_row {
            flush(&mut row, &mut out);
        }
        row.push(stop);
    }
    flush(&mut row, &mut out);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn stop(id: u64, x: f32, y: f32, height: f32) -> Stop {
        Stop {
            id: accesskit::NodeId(id),
            area: Some(Area::new((x, y).into(), (50., height).into())),
            enabled: true,
            at_end: false,
            region: None,
        }
    }

    fn walk(stops: &[Stop], from: Option<Stop>, forward: bool) -> Option<u64> {
        next(stops, ids(stops), from.map(|stop| stop.id), forward).map(|id| id.0)
    }

    #[test]
    fn reads_rows_from_the_top() {
        // 적힌 차례는 화면과 다르다. 1과 2는 높이가 다른 한 줄이다.
        let stops = [
            stop(4, 60., 80., 36.),
            stop(3, 0., 80., 36.),
            stop(2, 60., 0., 36.),
            stop(1, 0., 6., 24.),
            Stop {
                at_end: true,
                ..stop(5, 300., -10., 32.)
            },
        ];
        let ids: Vec<u64> = in_reading_order(stops.to_vec())
            .iter()
            .map(|stop| stop.id.0)
            .collect();
        assert_eq!(ids, [1, 2, 3, 4, 5]);
        assert_eq!(walk(&stops, None, true), Some(1));
        assert_eq!(walk(&stops, None, false), Some(5));
        assert_eq!(walk(&stops, Some(stops[4]), true), Some(1), "끝에서 돈다");
    }

    /// 2와 3은 오른쪽과 왼쪽에 있는 두 줄이다. 구역(1)의 높이로 묶이면 차례가 바뀐다.
    #[test]
    fn a_region_comes_right_before_what_it_holds() {
        let within = |stop: Stop, region: u64| Stop {
            region: Some(accesskit::NodeId(region)),
            ..stop
        };
        for scrolled in [0., 60., 140., -200.] {
            let stops = [
                stop(5, 0., 300., 20.),
                stop(1, 0., 40., 200.),
                within(stop(3, 0., 100. - scrolled, 20.), 1),
                within(stop(2, 200., 60. - scrolled, 20.), 1),
                within(stop(4, 90., 150. - scrolled, 20.), 1),
                stop(0, 0., 0., 20.),
            ];
            let order: Vec<u64> = ids(&stops).map(|id| id.0).collect();
            assert_eq!(order, [0, 1, 2, 3, 4, 5], "{scrolled}");
        }
        // 적히지 않은 상자에 든 것도 빠지지 않는다.
        let orphan = [stop(1, 0., 0., 20.), within(stop(2, 0., 30., 20.), 9)];
        assert_eq!(ids(&orphan).count(), 2);
        // 구역 안의 구역.
        let nested = [
            stop(1, 0., 0., 200.),
            within(stop(2, 0., 10., 100.), 1),
            within(stop(3, 0., 20., 20.), 2),
            within(stop(4, 0., 120., 20.), 1),
        ];
        let order: Vec<u64> = ids(&nested).map(|id| id.0).collect();
        assert_eq!(order, [1, 2, 3, 4]);
    }

    #[test]
    fn skips_the_locked_and_goes_on_from_the_lost() {
        let mut stops = vec![
            stop(1, 0., 0., 20.),
            stop(2, 0., 30., 20.),
            stop(3, 0., 60., 20.),
        ];
        let lost = stops[1];
        stops[1].enabled = false;
        assert_eq!(walk(&stops, Some(stops[0]), true), Some(3));
        assert_eq!(walk(&stops, Some(lost), true), Some(3), "잠긴 자리에서");
        assert_eq!(walk(&stops, Some(lost), false), Some(1));
        let trail: Vec<_> = ids(&stops).collect();
        stops.remove(1);
        for (forward, expected) in [(true, 3), (false, 1)] {
            let found = next(&stops, trail.iter().copied(), Some(lost.id), forward);
            assert_eq!(found.map(|id| id.0), Some(expected), "사라진 자리에서");
        }
        for stop in &mut stops {
            stop.enabled = false;
        }
        assert_eq!(walk(&stops, None, true), None);
    }
}
