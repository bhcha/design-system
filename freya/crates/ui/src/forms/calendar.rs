//! 시간대 변환이 없는 그레고리력. 오늘은 앱에서 해당 지역의 날짜를 구해 주입한다.
use super::*;
use crate::button::FieldTrigger;
use crate::overlay::{Align, Overlay, Placement, TabKey};
use crate::select::{Select, SelectOption, SelectSize};
use std::fmt::{Display, Formatter};

const WEEKDAYS: [&str; 7] = ["일", "월", "화", "수", "목", "금", "토"];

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
    fn display_date(self) -> String {
        let day = WEEKDAYS[self.weekday() as usize];
        format!("{}년 {}월 {}일 ({day})", self.year, self.month, self.day)
    }
    fn day_label(self) -> String {
        let day = WEEKDAYS[self.weekday() as usize];
        format!("{}년 {}월 {}일 {day}요일", self.year, self.month, self.day)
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
    // React DayPicker의 startMonth/endMonth 밖은 빈 칸으로 남긴다.
    // 경계 달 안에서만 min/max에 걸린 날짜를 비활성으로 보여 준다.
    fn shows_month(self, date: Date) -> bool {
        self.min.is_none_or(|min| min.first() <= date)
            && self.max.is_none_or(|max| date <= max.last())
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
        // React Calendar의 plainDayClass와 같은 순서로 상태를 적용한다.
        let color = if chosen {
            t.color.primary_foreground
        } else if !enabled {
            t.color.mute
        } else if today {
            t.color.status_info
        } else if date < self.today {
            t.color.muted_foreground
        } else if self.outside {
            t.color.charcoal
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
                t.pick(t.color.muted, t.color.accent)
            } else {
                Color::TRANSPARENT
            })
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
                if today {
                    Weight::Semibold
                } else if chosen {
                    Weight::Medium
                } else {
                    Weight::Normal
                },
                color,
                date.day.to_string(),
            ));
        let mut press = Press::new(id, Role::Button, date.day_label(), t.radius.control);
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
                .size(ButtonSize::IconMd)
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
            .spacing(space(1.))
            .padding(Gaps::new(0., 0., space(1.), space(4.)))
            .child(
                rect()
                    .width(Size::flex(1.))
                    .child(title(t, heading.clone())),
            )
            .child(nav(-1, "이전 달", "‹"))
            .child(nav(1, "다음 달", "›"));
        let mut weekdays = rect().horizontal();
        for name in WEEKDAYS {
            weekdays = weekdays.child(
                rect()
                    .width(Size::px(t.control.touch))
                    .height(Size::px(space(6.)))
                    .center()
                    .child(text(
                        t,
                        Step::Xs,
                        Weight::Normal,
                        t.color.muted_foreground,
                        name,
                    )),
            );
        }
        let total = t.control.touch * WEEKDAYS.len() as f32;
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
                line = if let Some(day) = first.shift(offset).filter(|d| range.shows_month(*d)) {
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
// React DatePicker와 같이 화면에는 12시간제, 값에는 ISO 24시간제를 쓴다.
fn display_time(minutes: u16) -> String {
    let period = if minutes < 720 { "오전" } else { "오후" };
    let hour = (minutes / 60 + 11) % 12 + 1;
    format!("{period} {hour:02}:{:02}", minutes % 60)
}
fn format_time(minutes: u16) -> String {
    format!("{:02}:{:02}", minutes / 60, minutes % 60)
}
// 단계와 어긋나는 기존 시간도 반올림하지 않고 제자리에 추가한다.
fn time_options(step: u16, current: u16) -> Vec<SelectOption> {
    let mut minutes: Vec<u16> = (0..1440).step_by(step.clamp(1, 60) as usize).collect();
    if let Err(index) = minutes.binary_search(&current) {
        minutes.insert(index, current);
    }
    minutes
        .into_iter()
        .map(|m| SelectOption::new(format_time(m), display_time(m)))
        .collect()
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
/// 폼 칸은 기본 Outline, 도구 모음은 Ghost를 쓴다.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum DatePickerVariant {
    #[default]
    Outline,
    Ghost,
}

/// 기존 DatePicker 구조체 리터럴을 그대로 쓰도록 버튼 설정을 분리한다.
#[derive(Clone, PartialEq)]
pub struct ConfiguredDatePicker {
    picker: DatePicker,
    variant: DatePickerVariant,
    size: ButtonSize,
    invalid: bool,
}
impl ConfiguredDatePicker {
    /// 날짜와 글자가 함께 보이는 크기만 쓴다. 나머지는 기본 크기로 표시한다.
    pub fn size(mut self, size: ButtonSize) -> Self {
        self.size = match size {
            ButtonSize::Sm | ButtonSize::Md | ButtonSize::Lg => size,
            _ => ButtonSize::Default,
        };
        self
    }
    pub fn invalid(mut self, invalid: bool) -> Self {
        self.invalid = invalid;
        self
    }
}
impl Component for ConfiguredDatePicker {
    fn render(&self) -> impl IntoElement {
        self.picker
            .render_picker(self.variant, self.size, self.invalid)
    }
}
impl Component for DatePicker {
    fn render(&self) -> impl IntoElement {
        self.render_picker(DatePickerVariant::Outline, ButtonSize::Default, false)
    }
}
impl DatePicker {
    pub fn variant(self, variant: DatePickerVariant) -> ConfiguredDatePicker {
        ConfiguredDatePicker {
            picker: self,
            variant,
            size: ButtonSize::Default,
            invalid: false,
        }
    }
    fn render_picker(&self, variant: DatePickerVariant, size: ButtonSize, invalid: bool) -> Rect {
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
                    format!("{} {}", date.display_date(), display_time(initial_time))
                } else {
                    date.display_date()
                }
            })
            .unwrap_or_else(|| self.placeholder.clone());
        let mut open = use_state(|| false);
        let mut draft = use_state(move || current);
        let mut time = use_state(move || Some(format_time(initial_time)));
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
        let mut trigger = Button::new()
            .label(shown.clone())
            .weight(Weight::Normal)
            .a11y_label(format!("{} {shown}", self.label))
            .variant(match variant {
                DatePickerVariant::Outline => ButtonVariant::Outline,
                DatePickerVariant::Ghost => ButtonVariant::Ghost,
            })
            .size(size)
            .field_trigger(FieldTrigger {
                placeholder: current.is_none(),
                invalid,
                read_only: self.read_only,
            })
            .enabled(self.enabled)
            .a11y_id(id)
            .expanded((!self.read_only).then_some(open() && can_open))
            .on_sized(move |area| anchor.set_if_modified(area))
            .on_press(move |_| {
                if can_open {
                    draft.set(current);
                    time.set(Some(format_time(initial_time)));
                    open.set(true);
                }
            });
        if !self.read_only {
            trigger = trigger
                .has_popup(crate::accesskit::HasPopup::Dialog)
                .icon_start(Icon::Calendar);
        }
        let with_time = self.with_time;
        let pick = set.clone();
        let surface = crate::face::floating(
            t.color.popover,
            t.color.border,
            t.shadow.popover,
            t.radius.container,
            rect(),
        );
        let mut content = slot(surface, "date-picker-content")
            .width(Size::px(
                t.control.touch * WEEKDAYS.len() as f32 + space(6.),
            ))
            .spacing(space(2.))
            .padding(space(3.))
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
        let can_clear = self.clearable && current.is_some();
        if open() && (with_time || can_clear) {
            let reset = set.clone();
            let clear = small("지우기")
                .size(ButtonSize::Md)
                .variant(ButtonVariant::Ghost)
                .on_press(move |_| reset.call(String::new()));
            let mut footer = row()
                .padding(Gaps::new(space(1.), 0., 0., 0.))
                .width(Size::fill());
            if with_time {
                let current_time = time
                    .read()
                    .as_deref()
                    .and_then(parse_time)
                    .unwrap_or(initial_time);
                let allowed = draft().is_some_and(|date| self.range.allows(date));
                let apply = Button::new()
                    .size(ButtonSize::Md)
                    .label("설정")
                    .enabled(allowed)
                    .on_press(move |_| {
                        if let Some(day) = draft() {
                            set.call(format!("{day}T{}", format_time(current_time)));
                        }
                    });
                footer = footer
                    .child(hint(t, "시간").margin(Gaps::new(0., 0., 0., space(1.))))
                    .child(
                        Select::new(time)
                            .label("시간")
                            .size(SelectSize::Md)
                            .align(Align::Start)
                            .items(time_options(self.minute_step, current_time)),
                    )
                    .child(rect().width(Size::flex(1.)))
                    .child(
                        row()
                            .spacing(space(1.))
                            .maybe_child(can_clear.then_some(clear))
                            .child(apply),
                    );
            } else {
                footer = footer.child(clear);
            }
            content = content
                .child(field_separator(t).margin(Gaps::new_symmetric(0., -space(3.))))
                .child(footer);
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
        let due = use_state(String::new);
        let invalid = use_state(String::new);
        let disabled = use_state(|| "2026-12-18".to_string());
        let read_only = use_state(|| "2026-12-19".to_string());
        if self.0 {
            let reminder = DatePicker {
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
            };
            let ghost = |label: &str, placeholder: &str, value, enabled, read_only| {
                DatePicker {
                    label: label.into(),
                    placeholder: placeholder.into(),
                    value,
                    today,
                    range: DateRange::default(),
                    with_time: false,
                    default_time: 540,
                    minute_step: 15,
                    clearable: true,
                    read_only,
                    enabled,
                    on_change: None,
                }
                .variant(DatePickerVariant::Ghost)
                .size(ButtonSize::Sm)
            };
            stack()
                .child(reminder)
                .child(
                    row()
                        .spacing(space(1.))
                        .child(ghost("도구 모음 기한", "기한 선택", due, true, false))
                        .child(
                            small("저장할 곳")
                                .variant(ButtonVariant::Ghost)
                                .weight(Weight::Normal),
                        ),
                )
                .child(ghost("오류 기한", "오류 확인", invalid, true, false).invalid(true))
                .child(ghost("비활성 기한", "날짜 선택", disabled, false, false))
                .child(ghost("읽기 전용 기한", "날짜 선택", read_only, true, true))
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
    fn local_display_preserves_wire_values() {
        let day = Date::parse("2026-12-24").unwrap();
        assert_eq!(day.display_date(), "2026년 12월 24일 (목)");
        assert_eq!(day.to_string(), "2026-12-24");
        assert_eq!(day.day_label(), "2026년 12월 24일 목요일");
        assert_eq!(display_time(0), "오전 12:00");
        assert_eq!(display_time(720), "오후 12:00");
        assert_eq!(display_time(870), "오후 02:30");
        assert_eq!(format_time(870), "14:30");
    }
    #[test]
    fn clock_keeps_minutes_between_steps() {
        let times = time_options(15, 9 * 60 + 7);
        assert_eq!(times.len(), 97);
        assert_eq!(times[36].value, "09:00");
        assert_eq!(times[37].value, "09:07");
        assert_eq!(times[38].value, "09:15");
        assert_eq!(time_options(15, 9 * 60).len(), 96);
    }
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
