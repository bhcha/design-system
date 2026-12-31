//! 단계별 안내, 도움말과 알림. 강조할 자리는 화면 좌표로 받는다.
use super::*;
use crate::dialog::Dialog;
use std::time::{Duration, Instant};

#[derive(Clone, PartialEq)]
pub struct GuideItem {
    pub title: String,
    pub description: String,
    pub target: Option<Area>,
    pub content: Option<Element>,
    /// 수행할 일과 완료 상태. 행위의 성공 여부는 호출하는 앱에서 전달한다.
    pub task: Option<(String, bool)>,
}
impl GuideItem {
    pub fn new(
        title: impl Into<String>,
        description: impl Into<String>,
        target: Option<Area>,
    ) -> Self {
        Self {
            title: title.into(),
            description: description.into(),
            target,
            content: None,
            task: None,
        }
    }
    fn ready(&self) -> bool {
        self.task.as_ref().is_none_or(|(_, done)| *done)
    }
}
#[derive(Clone, PartialEq)]
pub struct GuidedTour {
    pub open: State<bool>,
    pub step: State<usize>,
    pub steps: Vec<GuideItem>,
    pub on_step: Option<EventHandler<usize>>,
    pub on_skip: Option<EventHandler<()>>,
    pub on_finish: Option<EventHandler<()>>,
}
impl GuidedTour {
    pub fn new(open: State<bool>, step: State<usize>, steps: Vec<GuideItem>) -> Self {
        Self {
            open,
            step,
            steps,
            on_step: None,
            on_skip: None,
            on_finish: None,
        }
    }
}
/// 해제 가능한 영역을 가리지 않도록 대상 위는 그리지 않고 네 변만 어둡게 한다.
fn highlights(target: Area, window: Size2D) -> [Area; 4] {
    let left = target.min_x().clamp(0., window.width);
    let right = target.max_x().clamp(left, window.width);
    let top = target.min_y().clamp(0., window.height);
    let bottom = target.max_y().clamp(top, window.height);
    let area = |x, y, w, h| Area::new(Point2D::new(x, y), Size2D::new(w, h));
    [
        area(0., 0., window.width, top),
        area(0., top, left, bottom - top),
        area(right, top, window.width - right, bottom - top),
        area(0., bottom, window.width, window.height - bottom),
    ]
}
impl Component for GuidedTour {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut open = self.open;
        let mut step = self.step;
        let mut measured = use_state(Size2D::zero);
        if !open() || self.steps.is_empty() {
            return rect();
        }
        let i = step().min(self.steps.len() - 1);
        let item = &self.steps[i];
        let last = i + 1 == self.steps.len();
        let window = *Platform::get().current_window().root_size.read();
        let mut overlay = slot(rect(), "guided-tour")
            .position(Position::new_global().left(0.).top(0.))
            .layer(Layer::Overlay);
        if let Some(target) = item.target {
            for shade in highlights(target, window) {
                overlay = overlay.child(
                    rect()
                        .position(
                            Position::new_global()
                                .left(shade.min_x())
                                .top(shade.min_y()),
                        )
                        .width(Size::px(shade.width()))
                        .height(Size::px(shade.height()))
                        .background(t.color.overlay)
                        .a11y_builder(|n| n.set_hidden()),
                );
            }
        }
        let skip = self.on_skip.clone();
        let escape = skip.clone();
        let finish = self.on_finish.clone();
        let previous = self.on_step.clone();
        let advance = previous.clone();
        let count = format!("{} / {}", i + 1, self.steps.len());
        let title = row()
            .width(Size::fill())
            .child(
                rect()
                    .width(Size::flex(1.))
                    .a11y_role(AccessibilityRole::Status)
                    .a11y_builder(|n| n.set_live(accesskit::Live::Polite))
                    .child(note(t, count)),
            )
            .child(ghost("건너뛰기").on_press(move |()| {
                open.set(false);
                if let Some(cb) = &skip {
                    cb.call(());
                }
            }));
        let controls = row()
            .spacing(space(2.))
            .width(Size::fill())
            .main_align(Alignment::End)
            .child(outline("이전").enabled(i > 0).on_press(move |()| {
                let to = i.saturating_sub(1);
                step.set(to);
                if let Some(cb) = &previous {
                    cb.call(to);
                }
            }))
            .child(
                Button::new()
                    .enabled(item.ready())
                    .label(if last { "완료" } else { "다음" })
                    .on_press(move |()| {
                        if last {
                            open.set(false);
                            if let Some(cb) = &finish {
                                cb.call(());
                            }
                        } else {
                            step.set(i + 1);
                            if let Some(cb) = &advance {
                                cb.call(i + 1);
                            }
                        }
                    }),
            );
        let placement = item
            .target
            .map(|anchor| crate::overlay::Placement::Anchored {
                anchor,
                align: crate::overlay::Align::Center,
                gap: space(3.),
            })
            .unwrap_or(crate::overlay::Placement::Centered);
        let (x, y) = placement.resolve(window, measured());
        let panel = slot(rect(), "guided-tour-panel")
            .a11y_role(AccessibilityRole::Dialog)
            .a11y_alt(item.title.clone())
            .position(Position::new_global().left(x).top(y))
            .width(Size::px((window.width - space(4.)).clamp(0., space(80.))))
            .padding(space(4.))
            .spacing(space(3.))
            .on_sized(move |e: Event<SizedEventData>| measured.set_if_modified(e.area.size))
            .on_global_key_down(move |e: Event<KeyboardEventData>| {
                if e.key == Key::Named(NamedKey::Escape) {
                    open.set(false);
                    if let Some(cb) = &escape {
                        cb.call(());
                    }
                }
            })
            .child(title)
            .child(heading(t, &item.title))
            .child(muted(t, &item.description))
            .maybe_child(item.content.clone())
            .maybe_child(item.task.as_ref().map(|(text, done)| {
                note(
                    t,
                    format!("{} · {text}", if *done { "완료" } else { "할 일" }),
                )
            }))
            .maybe_child(
                item.target
                    .is_none()
                    .then(|| note(t, "현재 화면에 대상이 없습니다.")),
            )
            .child(controls);
        overlay.child(floating(
            t.color.popover,
            t.color.border,
            t.shadow.popover,
            t.radius.container,
            panel,
        ))
    }
}

#[derive(Clone, PartialEq)]
pub struct HelpOverlay {
    pub open: State<bool>,
    pub title: String,
    pub items: Vec<GuideItem>,
    pub on_restart: Option<EventHandler<()>>,
}
impl Component for HelpOverlay {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut open = self.open;
        if !open() {
            return rect();
        }
        let badge = |index: usize| {
            rect()
                .width(Size::px(t.control.xs))
                .height(Size::px(t.control.xs))
                .background(t.color.primary)
                .corner_radius(t.radius.full)
                .center()
                .child(text(
                    t,
                    Step::Xs,
                    Weight::Semibold,
                    t.color.primary_foreground,
                    (index + 1).to_string(),
                ))
        };
        let mut list = wide().spacing(space(3.)).a11y_role(AccessibilityRole::List);
        let mut markers = rect()
            .layer(Layer::Overlay)
            .position(Position::new_global().top(0.).left(0.))
            .a11y_builder(|n| n.set_hidden());
        for (index, item) in self.items.iter().enumerate() {
            if let Some(target) = item.target {
                markers = markers.child(
                    rect()
                        .position(
                            Position::new_global()
                                .left(target.min_x())
                                .top(target.min_y()),
                        )
                        .width(Size::px(target.width()))
                        .height(Size::px(target.height()))
                        .corner_radius(t.radius.control)
                        .border(hairline(t.color.ring))
                        .child(badge(index)),
                );
            }
            let detail = rect()
                .width(Size::flex(1.))
                .spacing(space(1.))
                .child(heading(t, &item.title))
                .child(muted(t, &item.description))
                .maybe_child(item.target.is_none().then(|| note(t, "지금 화면에 없음")));
            list = list.child(
                row()
                    .a11y_role(AccessibilityRole::ListItem)
                    .spacing(space(3.))
                    .width(Size::fill())
                    .child(badge(index))
                    .child(detail),
            );
        }
        let mut footer = Vec::new();
        if let Some(cb) = self.on_restart.clone() {
            footer.push(outline("투어 다시 보기").on_press(move |()| {
                open.set(false);
                cb.call(());
            }));
        }
        footer.push(
            Button::new()
                .label("닫기")
                .on_press(move |()| open.set(false)),
        );
        let dialog = Dialog::new(open)
            .title(self.title.clone())
            .description("번호별로 각 기능을 확인하세요.")
            .body(list)
            .footer(footer);
        slot(rect(), "help-overlay").child(dialog).child(markers)
    }
}

#[derive(Clone, PartialEq)]
pub struct ToastNotification {
    pub id: String,
    pub title: String,
    pub description: String,
    pub duration: Option<Duration>,
    pub paused: bool,
    pub action: Option<Button>,
    pub on_dismiss: Option<EventHandler<String>>,
}
impl ToastNotification {
    pub fn new(
        id: impl Into<String>,
        title: impl Into<String>,
        description: impl Into<String>,
    ) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: description.into(),
            duration: Some(Duration::from_secs(5)),
            paused: false,
            action: None,
            on_dismiss: None,
        }
    }
}
impl Component for ToastNotification {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut dismissed = use_state(|| false);
        let mut hover = use_state(|| false);
        let mut remaining = use_state(|| self.duration);
        let focused = use_a11y();
        let mut paused = use_state(|| false);
        use_side_effect_with_deps(
            &(self.paused || hover() || focused.is_focused()),
            move |now| paused.set_if_modified(*now),
        );
        let close = EventHandler::new({
            let id = self.id.clone();
            let callback = self.on_dismiss.clone();
            move |()| {
                if *dismissed.peek() {
                    return;
                }
                dismissed.set(true);
                if let Some(cb) = &callback {
                    cb.call(id.clone());
                }
            }
        });
        let timeout = close.clone();
        let still = crate::still::use_still();
        use_hook(move || {
            if !still && remaining.peek().is_some() {
                spawn(async move {
                    let mut then = Instant::now();
                    while !*dismissed.peek() {
                        timer(Duration::from_millis(100)).await;
                        let now = Instant::now();
                        let elapsed = now.duration_since(then);
                        then = now;
                        if *paused.peek() {
                            continue;
                        }
                        let left = remaining.peek().unwrap_or_default().saturating_sub(elapsed);
                        remaining.set_if_modified(Some(left));
                        if left.is_zero() {
                            timeout.call(());
                            break;
                        }
                    }
                });
            }
        });
        if dismissed() {
            return rect();
        }
        let heading = row()
            .width(Size::fill())
            .spacing(space(2.))
            .child(icon(Icon::Info, t.control.icon, t.color.foreground))
            .child(rect().width(Size::flex(1.)).child(heading(t, &self.title)))
            .maybe_child(
                remaining().map(|v| note(t, format!("{}초", v.as_secs_f64().ceil() as u64))),
            )
            .child(close_button("알림 닫기").a11y_id(focused).on_press(close));
        let panel = slot(wide(), "toast-notification")
            .a11y_role(AccessibilityRole::Status)
            .a11y_builder(|n| n.set_live(accesskit::Live::Polite))
            .padding(space(3.))
            .spacing(space(1.))
            .child(heading)
            .child(muted(t, &self.description))
            .maybe_child(self.action.clone())
            .on_pointer_enter(move |_| hover.set_if_modified(true))
            .on_pointer_leave(move |_| hover.set_if_modified(false));
        floating(
            t.color.popover,
            t.color.border,
            t.shadow.popover,
            t.radius.container,
            panel,
        )
    }
}

#[derive(Clone, PartialEq)]
pub struct Toaster {
    pub queue: State<Vec<ToastNotification>>,
    pub visible: usize,
}
impl Component for Toaster {
    fn render(&self) -> impl IntoElement {
        let mut queue = self.queue;
        let items = queue.read().clone();
        let start = items.len().saturating_sub(self.visible);
        let entries = items.into_iter().skip(start).map(|mut n| {
            let cb = n.on_dismiss.take();
            n.on_dismiss = Some(EventHandler::new(move |id: String| {
                queue.write().retain(|entry| entry.id != id);
                if let Some(cb) = &cb {
                    cb.call(id);
                }
            }));
            wide().key(&n.id).child(n).into_element()
        });
        let width = Platform::get().current_window().root_size.read().width;
        let gap = space(4.);
        let available = (width - gap * 2.).clamp(0., space(88.));
        slot(rect(), "toaster")
            .layer(Layer::Overlay)
            .position(Position::new_global().bottom(gap).right(gap))
            .a11y_alt("알림")
            .a11y_role(AccessibilityRole::Region)
            .width(Size::px(available))
            .spacing(space(3.))
            .children(entries)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn spotlight_crops_to_the_window() {
        let window = Size2D::new(600., 400.);
        let target = Area::new(Point2D::new(-10., 20.), Size2D::new(40., 50.));
        let shades = highlights(target, window);
        assert_eq!(
            shades.iter().map(|r| r.width() * r.height()).sum::<f32>(),
            600. * 400. - 30. * 50.
        );
    }
    #[test]
    fn required_action_blocks_next_until_done() {
        let mut item = GuideItem::new("액션", "확인", None);
        assert!(item.ready());
        item.task = Some(("검증".into(), false));
        assert!(!item.ready());
        item.task.as_mut().unwrap().1 = true;
        assert!(item.ready());
    }
}
