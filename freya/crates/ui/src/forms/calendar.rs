//! 시간대 변환이 없는 그레고리력. 오늘은 앱에서 해당 지역의 날짜를 구해 주입한다.
use super::*;
use crate::overlay::{Align, Overlay, Placement, TabKey};
use std::fmt::{Display, Formatter};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Date {
    year: u16,
    month: u8,
    day: u8,
}
impl Date {
    pub fn new(year: u16, month: u8, day: u8) -> Option<Self> {
        let date = Self { year, month, day };
        ((1..=9999).contains(&year)
            && (1..=12).contains(&month)
            && (1..=date.month_length()).contains(&day))
        .then_some(date)
    }
    pub fn parse(value: &str) -> Option<Self> {
        if !value.is_ascii()
            || value.len() != 10
            || value.as_bytes()[4] != b'-'
            || value.as_bytes()[7] != b'-'
            || !value
                .bytes()
                .enumerate()
                .all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
        {
            return None;
        }
        Self::new(
            value[..4].parse().ok()?,
            value[5..7].parse().ok()?,
            value[8..].parse().ok()?,
        )
    }
    fn month_length(self) -> u8 {
        match self.month {
            2 if self.year.is_multiple_of(400)
                || self.year.is_multiple_of(4) && !self.year.is_multiple_of(100) =>
            {
                29
            }
            2 => 28,
            4 | 6 | 9 | 11 => 30,
            _ => 31,
        }
    }
    fn first(self) -> Self {
        Self { day: 1, ..self }
    }
    fn last(self) -> Self {
        Self {
            day: self.month_length(),
            ..self
        }
    }
    fn month_shift(self, offset: i32) -> Option<Self> {
        let total = i32::from(self.year) * 12 + i32::from(self.month) - 1 + offset;
        let month = Self::new(
            (total / 12).try_into().ok()?,
            (total % 12 + 1).try_into().ok()?,
            1,
        )?;
        Some(Self {
            day: self.day.min(month.month_length()),
            ..month
        })
    }
    /// 일요일부터 센 요일(0..6).
    fn weekday(self) -> i32 {
        let y = i32::from(self.year) - i32::from(self.month < 3);
        let month_offset = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4][usize::from(self.month - 1)];
        (y + y / 4 - y / 100 + y / 400 + month_offset + i32::from(self.day)) % 7
    }
    fn shift(self, days: i32) -> Option<Self> {
        let mut day = i32::from(self.day) + days;
        let mut m = self.first();
        while day < 1 {
            m = m.month_shift(-1)?;
            day += i32::from(m.month_length());
        }
        while day > i32::from(m.month_length()) {
            day -= i32::from(m.month_length());
            m = m.month_shift(1)?;
        }
        Some(Self {
            day: day as u8,
            ..m
        })
    }
    fn next(self, key: &Key) -> Option<Self> {
        match key {
            Key::Named(NamedKey::ArrowLeft) => self.shift(-1),
            Key::Named(NamedKey::ArrowRight) => self.shift(1),
            Key::Named(NamedKey::ArrowUp) => self.shift(-7),
            Key::Named(NamedKey::ArrowDown) => self.shift(7),
            Key::Named(NamedKey::PageUp) => self.month_shift(-1),
            Key::Named(NamedKey::PageDown) => self.month_shift(1),
            Key::Named(NamedKey::Home) => self.shift(-self.weekday()),
            Key::Named(NamedKey::End) => self.shift(6 - self.weekday()),
            _ => None,
        }
    }
}
impl Display for Date {
    fn fmt(&self, f: &mut Formatter<'_>) -> std::fmt::Result {
        write!(f, "{:04}-{:02}-{:02}", self.year, self.month, self.day)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub struct DateRange {
    pub min: Option<Date>,
    pub max: Option<Date>,
}
impl DateRange {
    pub fn allows(self, date: Date) -> bool {
        self.min.is_none_or(|a| a <= date) && self.max.is_none_or(|b| date <= b)
    }
    fn nearest(self, date: Date) -> Date {
        if let Some(min) = self.min
            && date < min
        {
            return min;
        }
        if let Some(max) = self.max
            && date > max
        {
            return max;
        }
        date
    }
}

#[derive(Clone, PartialEq)]
pub struct Calendar {
    pub today: Date,
    pub selected: Option<Date>,
    pub range: DateRange,
    pub on_pick: EventHandler<Date>,
    pub auto_focus: bool,
    pub enabled: bool,
}
#[derive(PartialEq)]
struct CalendarDayButton {
    day: Date,
    today: Date,
    focus: State<Date>,
    selected: Option<Date>,
    outside: bool,
    range: DateRange,
    enabled: bool,
    request: State<bool>,
    on_pick: EventHandler<Date>,
}
impl Component for CalendarDayButton {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let date = self.day;
        let chosen = Some(date) == self.selected;
        let today = date == self.today;
        let range = self.range;
        let mut cursor = self.focus;
        let mut request = self.request;
        let enabled = self.enabled && range.allows(date);
        let mut hovered = use_state(|| false);
        let should_focus = enabled && cursor() == date && request();
        use_side_effect_with_deps(&should_focus, move |focus| {
            if *focus {
                id.request_focus();
                request.set(false);
            }
        });
        let color = if !enabled {
            t.color.mute
        } else if chosen {
            t.color.primary_foreground
        } else if self.outside {
            t.color.muted_foreground
        } else {
            t.color.foreground
        };
        let view = slot(rect(), "calendar-day-button")
            .center()
            .width(Size::px(t.control.touch))
            .height(Size::px(t.control.md))
            .corner_radius(t.radius.control)
            .background(if chosen {
                t.color.primary
            } else if enabled && hovered() {
                t.color.accent
            } else {
                Color::TRANSPARENT
            })
            .maybe(today && !chosen, |r| r.border(hairline(t.color.border)))
            .a11y_builder(move |n| {
                n.set_selected(chosen);
                if today {
                    n.set_aria_current(accesskit::AriaCurrent::Date);
                }
            })
            .on_pointer_enter(move |_| hovered.set_if_modified(true))
            .on_pointer_leave(move |_| hovered.set_if_modified(false))
            .child(text(
                t,
                Step::Sm,
                if chosen {
                    Weight::Medium
                } else {
                    Weight::Normal
                },
                color,
                date.day.to_string(),
            ));
        let mut press = Press::new(id, Role::Button, date.to_string(), t.radius.control);
        press.enabled = enabled;
        press.tab_stop = cursor() == date;
        press.on_key = Some(Callback::new(move |input: KeyInput| {
            if let Some(next) = date.next(&input.key) {
                if range.allows(next) {
                    cursor.set(next);
                    request.set(true);
                }
                return KeyPass::Stop;
            }
            KeyPass::Pass
        }));
        let pick = self.on_pick.clone();
        press.use_control(view, move || {
            let mut state = cursor;
            state.set(date);
            pick.call(date);
        })
    }
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.day.to_string())
    }
}
impl Component for Calendar {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let range = self.range;
        let initial = range.nearest(self.selected.unwrap_or(self.today));
        let mut focus = use_state(move || initial);
        let auto = self.auto_focus;
        let request = use_state(move || auto);
        let first = focus().first();
        let heading = format!("{}년 {}월", first.year, first.month);
        let nav = |offset: i32, label: &'static str, arrow: &'static str| {
            let target = first
                .month_shift(offset)
                .map(|d| range.nearest(d))
                .filter(|d| d.first() != first && range.allows(*d));
            small(arrow)
                .a11y_label(label)
                .enabled(self.enabled && target.is_some())
                .variant(ButtonVariant::Ghost)
                .on_press(move |_| {
                    if let Some(date) = target {
                        focus.set(date);
                    }
                })
        };
        let header = row()
            .width(Size::fill())
            .child(nav(-1, "이전 달", "‹"))
            .child(
                rect()
                    .width(Size::flex(1.))
                    .center()
                    .child(title(t, heading.clone())),
            )
            .child(nav(1, "다음 달", "›"));
        let mut weekdays = rect().horizontal();
        for name in ["일", "월", "화", "수", "목", "금", "토"] {
            weekdays = weekdays.child(
                rect()
                    .width(Size::px(t.control.touch))
                    .height(Size::px(t.control.sm))
                    .center()
                    .child(hint(t, name)),
            );
        }
        let total = t.control.touch * 7.;
        let mut month = slot(rect(), "calendar")
            .width(Size::px(total))
            .a11y_role(Role::Group)
            .a11y_alt(heading)
            .child(header)
            .child(weekdays);
        for week in 0..6 {
            let mut line = rect().horizontal();
            for column in 0..7 {
                let offset = week * 7 + column - first.weekday();
                line = if let Some(day) = first.shift(offset) {
                    line.child(CalendarDayButton {
                        day,
                        today: self.today,
                        focus,
                        selected: self.selected,
                        outside: day < first || day > first.last(),
                        range,
                        enabled: self.enabled,
                        request,
                        on_pick: self.on_pick.clone(),
                    })
                } else {
                    line.child(
                        rect()
                            .width(Size::px(t.control.touch))
                            .height(Size::px(t.control.md)),
                    )
                };
            }
            month = month.child(line);
        }
        month
    }
}
fn parse_time(value: &str) -> Option<u16> {
    if value.len() != 5
        || !value.is_ascii()
        || value.as_bytes()[2] != b':'
        || !value
            .bytes()
            .enumerate()
            .all(|(i, c)| i == 2 || c.is_ascii_digit())
    {
        return None;
    }
    let h = value[..2].parse::<u16>().ok()?;
    let m = value[3..].parse::<u16>().ok()?;
    (h < 24 && m < 60).then_some(h * 60 + m)
}
fn parse_value(value: &str) -> Option<(Date, Option<u16>)> {
    if let Some((date, time)) = value.split_once('T') {
        Some((Date::parse(date)?, Some(parse_time(time)?)))
    } else {
        Some((Date::parse(value)?, None))
    }
}
fn format_time(minutes: u16) -> String {
    format!("{:02}:{:02}", minutes / 60, minutes % 60)
}
#[derive(Clone, PartialEq)]
pub struct DatePicker {
    pub label: String,
    pub placeholder: String,
    pub value: State<String>,
    pub today: Date,
    pub range: DateRange,
    pub with_time: bool,
    pub default_time: u16,
    pub minute_step: u16,
    pub clearable: bool,
    pub read_only: bool,
    pub enabled: bool,
    pub on_change: Option<EventHandler<String>>,
}
impl Component for DatePicker {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut value = self.value;
        let parsed = parse_value(&value.read());
        let current = parsed.map(|(date, _)| date);
        let initial_time = parsed
            .and_then(|(_, time)| time)
            .unwrap_or(self.default_time.min(1439));
        let shown = current
            .map(|date| {
                if self.with_time {
                    format!("{date} {}", format_time(initial_time))
                } else {
                    date.to_string()
                }
            })
            .unwrap_or_else(|| self.placeholder.clone());
        let mut open = use_state(|| false);
        let mut draft = use_state(move || current);
        let mut time = use_state(move || initial_time);
        let id = use_a11y();
        let mut anchor = use_state(Area::default);
        let cb = self.on_change.clone();
        let set = EventHandler::new(move |next: String| {
            open.set(false);
            if *value.peek() != next {
                value.set(next.clone());
                if let Some(cb) = &cb {
                    cb.call(next);
                }
            }
        });
        let can_open = self.enabled && !self.read_only;
        let trigger = Button::new()
            .label(shown.clone())
            .a11y_label(format!("{} {shown}", self.label))
            .variant(ButtonVariant::Outline)
            .enabled(self.enabled)
            .a11y_id(id)
            .expanded(open())
            .on_sized(move |area| anchor.set_if_modified(area))
            .on_press(move |_| {
                if can_open {
                    draft.set(current);
                    time.set(initial_time);
                    open.set(true);
                }
            });
        let with_time = self.with_time;
        let pick = set.clone();
        let mut content = slot(rect(), "date-picker-content")
            .spacing(space(2.))
            .padding(space(3.))
            .background(t.color.popover)
            .corner_radius(t.radius.lg)
            .border(hairline(t.color.border))
            .a11y_role(Role::Dialog)
            .a11y_alt(self.label.clone())
            .child(Calendar {
                today: self.today,
                selected: draft(),
                range: self.range,
                auto_focus: true,
                enabled: can_open,
                on_pick: EventHandler::new(move |date: Date| {
                    if with_time {
                        draft.set(Some(date));
                    } else {
                        pick.call(date.to_string());
                    }
                }),
            });
        if with_time {
            let step = self.minute_step.clamp(1, 60);
            let apply = set.clone();
            let allowed = draft().is_some_and(|date| self.range.allows(date));
            let clock = row()
                .child(title(t, "시간"))
                .child(
                    small("−")
                        .a11y_label("시간 줄이기")
                        .on_press(move |_| time.set((time() + 1440 - step) % 1440)),
                )
                .child(title(t, format_time(time())))
                .child(
                    small("+")
                        .a11y_label("시간 늘리기")
                        .on_press(move |_| time.set((time() + step) % 1440)),
                )
                .child(small("설정").enabled(allowed).on_press(move |_| {
                    if let Some(day) = draft() {
                        apply.call(format!("{day}T{}", format_time(time())));
                    }
                }));
            content = content.child(clock);
        }
        if self.clearable && current.is_some() {
            content = content.child(small("지우기").on_press(move |_| set.call(String::new())));
        }
        let placement = Placement::Anchored {
            anchor: anchor(),
            align: Align::Start,
            gap: space(1.),
        };
        slot(rect(), "date-picker")
            .child(trigger)
            .maybe(open() && can_open, |r| {
                r.child(
                    Overlay::new(placement, move |_| open.set(false), content)
                        .return_to(id)
                        .tab(TabKey::Cycle),
                )
            })
    }
}
#[derive(PartialEq)]
struct DateSample(bool);
impl Component for DateSample {
    fn render(&self) -> impl IntoElement {
        let today = Date::new(2026, 12, 16).expect("valid date");
        let value = use_state(|| "2026-12-24T14:30".to_string());
        let mut selected = use_state(|| Date::new(2026, 12, 24));
        if self.0 {
            DatePicker {
                label: "알림 시각".into(),
                placeholder: "날짜 선택".into(),
                value,
                today,
                range: DateRange::default(),
                with_time: true,
                default_time: 540,
                minute_step: 15,
                clearable: true,
                read_only: false,
                enabled: true,
                on_change: None,
            }
            .into_element()
        } else {
            Calendar {
                today,
                selected: selected(),
                range: DateRange {
                    min: Date::new(2026, 12, 8),
                    max: None,
                },
                on_pick: EventHandler::new(move |day| selected.set(Some(day))),
                auto_focus: false,
                enabled: true,
            }
            .into_element()
        }
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    match item {
        "calendar" => Some(DateSample(false).into_element()),
        "date-picker" => Some(DateSample(true).into_element()),
        _ => None,
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_date_and_clock_before_showing() {
        assert!(parse_value("2026-02-29").is_none());
        assert!(parse_value("1900-02-29").is_none());
        assert!(parse_value("2000-02-29T23:59").is_some());
        assert!(parse_value("2000-02-29T24:00").is_none());
        assert!(parse_value("2000-01-01T00:00T00:00").is_none());
        assert!(parse_value("한글2026").is_none());
    }
    #[test]
    fn arrows_cross_years_and_pages_clamp_dates() {
        let next = Date::parse("2024-01-31").unwrap().month_shift(1).unwrap();
        assert_eq!(next.to_string(), "2024-02-29");
        let first = Date::parse("2026-01-01").unwrap();
        assert_eq!(first.weekday(), 4);
        assert_eq!(first.shift(-1).unwrap().to_string(), "2025-12-31");
        assert_eq!(
            first.next(&Key::Named(NamedKey::Home)).unwrap().to_string(),
            "2025-12-28"
        );
        assert_eq!(
            first.next(&Key::Named(NamedKey::End)).unwrap().to_string(),
            "2026-01-03"
        );
    }
}
