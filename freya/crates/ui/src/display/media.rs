//! 녹음 데이터와 재생 시간은 부모가 관리한다. 화면은 포인터 탐색 중의 임시 값만 가진다.
use super::*;

fn positive(n: f64) -> f64 {
    if n.is_finite() && n > 0. { n } else { 0. }
}
fn clock(seconds: f64, hours: bool) -> String {
    let n = positive(seconds).floor() as u64;
    let tail = format!("{:02}:{:02}", n / 60 % 60, n % 60);
    if n >= 3600 || hours {
        format!("{}:{tail}", n / 3600)
    } else {
        tail
    }
}

fn normalize(peak: f32) -> f32 {
    if peak.is_nan() {
        0.
    } else {
        peak.clamp(0., 100.)
    }
}
fn sample(peaks: &[f32], count: usize, recording: bool) -> Vec<f32> {
    if recording {
        let mut bars = vec![0.; count.saturating_sub(peaks.len())];
        bars.extend(
            peaks[peaks.len().saturating_sub(count)..]
                .iter()
                .copied()
                .map(normalize),
        );
        return bars;
    }
    if peaks.is_empty() {
        return vec![0.; count.min(32)];
    }
    let count = count.min(peaks.len());
    (0..count)
        .map(|i| {
            let range = (i * peaks.len() / count)..((i + 1) * peaks.len() / count);
            peaks[range]
                .iter()
                .copied()
                .map(normalize)
                .fold(0., f32::max)
        })
        .collect()
}

fn bars(
    t: &Theme,
    peaks: &[f32],
    width: f32,
    fraction: f32,
    paused: Option<bool>,
    dimmed: bool,
) -> Rect {
    let pitch = space(1.);
    let count = if width > 0. {
        ((width / pitch + 0.5).floor() as usize).max(1)
    } else {
        64
    };
    let values = sample(peaks, count, paused.is_some());
    let (strong, subtle) = if dimmed {
        (t.color.mute, t.color.border)
    } else {
        (
            t.color.foreground,
            if t.is_dark() {
                t.color.mute
            } else {
                t.color.muted_foreground
            },
        )
    };
    let bars = values.iter().enumerate().map(|(i, peak)| {
        let played = paused.map_or((i as f32 + 0.5) / values.len() as f32 <= fraction, |p| !p);
        slot(rect(), "audio-waveform-bar")
            .height(Size::percent(*peak))
            .min_height(Size::px(space(0.5)))
            .width(Size::px(space(0.5)))
            .corner_radius(t.radius.full)
            .background(if played { strong } else { subtle })
            .into_element()
    });
    let cursor = (width * fraction - line::HAIRLINE).clamp(0., (width - line::QUOTE).max(0.));
    let marker = paused.is_none().then(|| {
        rect()
            .position(Position::new_absolute().left(cursor).top(0.))
            .width(Size::px(line::QUOTE))
            .height(Size::fill())
            .background(strong)
    });
    hidden(slot(across(0.), "audio-waveform-bars"))
        .height(Size::px(space(6.)))
        .overflow(Overflow::Clip)
        .main_align(Alignment::SpaceBetween)
        .children(bars)
        .maybe_child(marker)
}
fn shell(t: &Theme, label: &str, plain: bool, left: bool, right: bool) -> Rect {
    let start = if left { space(1.) } else { space(3.) };
    let end = if right { space(1.) } else { space(3.) };
    slot(across(2.), "audio-waveform")
        .a11y_role(Role::Group)
        .a11y_alt(label.to_owned())
        .maybe(!plain, |r| {
            r.border(hairline(t.color.border))
                .corner_radius(t.radius.container)
                .padding(Gaps::new(
                    space(1.) + line::HAIRLINE,
                    end + line::HAIRLINE,
                    space(1.) + line::HAIRLINE,
                    start + line::HAIRLINE,
                ))
        })
}

fn seek_to(key: &Key, now: f64, end: f64, step: f64, jump: f64) -> Option<f64> {
    if positive(end) == 0. {
        return None;
    }
    let step = if positive(step) > 0. { step } else { 1. };
    let jump = if positive(jump) > 0. { jump } else { 5. };
    let new = match key {
        Key::Named(NamedKey::ArrowLeft | NamedKey::ArrowDown) => now - step,
        Key::Named(NamedKey::ArrowRight | NamedKey::ArrowUp) => now + step,
        Key::Named(NamedKey::PageUp) => now + jump,
        Key::Named(NamedKey::PageDown) => now - jump,
        Key::Named(NamedKey::Home) => 0.,
        Key::Named(NamedKey::End) => end,
        _ => return None,
    };
    Some(new.clamp(0., end))
}

#[derive(Clone, Copy, PartialEq, Default)]
pub enum AudioStatus {
    #[default]
    Ready,
    Loading,
    Error,
}
#[derive(Clone, PartialEq)]
pub struct AudioWaveform {
    pub label: String,
    pub peaks: Vec<f32>,
    pub playing: bool,
    pub duration: f64,
    pub current_time: f64,
    pub status: AudioStatus,
    pub disabled: bool,
    pub plain: bool,
    pub seek_step: f64,
    pub seek_large_step: f64,
    pub on_playing_change: EventHandler<bool>,
    pub on_seek: Option<EventHandler<f64>>,
    pub on_seek_commit: Option<EventHandler<f64>>,
    pub on_remove: Option<EventHandler<()>>,
}
impl Component for AudioWaveform {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut area = use_state(Area::default);
        let mut held = use_state(|| None::<f64>);
        let id = use_a11y();
        let focus = use_focus(id);
        let end = positive(self.duration);
        let ready = self.status == AudioStatus::Ready && !self.disabled;
        let playing = self.playing && ready;
        let enabled = ready && end > 0. && self.on_seek.is_some();
        let button_id = use_a11y();
        use_side_effect(move || {
            if !enabled {
                held.set_if_modified(None);
                if ready && id.is_focused() {
                    button_id.request_focus();
                }
            }
        });
        let now = if enabled {
            held().unwrap_or(self.current_time)
        } else {
            self.current_time
        };
        let now = if now.is_nan() { 0. } else { now.clamp(0., end) };
        let progress = if end == 0. { 0. } else { (now / end) as f32 };
        let time = if end == 0. {
            "--:-- / --:--".into()
        } else {
            format!("{} / {}", clock(now, end >= 3600.), clock(end, false))
        };
        let change = self.on_playing_change.clone();
        let toggle = Button::new()
            .a11y_id(button_id)
            .size(ButtonSize::IconSm)
            .enabled(ready)
            .variant(ButtonVariant::Ghost)
            .icon_start(if playing { Icon::Pause } else { Icon::Play })
            .a11y_label(if playing { "일시정지" } else { "재생" })
            .on_press(move |()| change.call(!playing));
        let toggle = if self.status == AudioStatus::Loading {
            super::atoms::Spinner("소리를 불러오는 중".into()).into_element()
        } else {
            toggle.into_element()
        };
        let seek = self.on_seek.clone();
        let commit = self.on_seek_commit.clone();
        let step = self.seek_step;
        let jump = if positive(self.seek_large_step) > 0. {
            self.seek_large_step
        } else {
            5.
        };
        let width = area().width();
        let mut chart = rect()
            .width(Size::fill())
            .height(Size::px(t.control.sm))
            .main_align(Alignment::Center)
            .on_sized(move |e: Event<SizedEventData>| {
                area.set_if_modified(e.area);
            })
            .child(bars(t, &self.peaks, width, progress, None, !ready));
        if let Some(request) = seek {
            let spoken = if end == 0. {
                "길이 확인 전".into()
            } else {
                time.clone()
            };
            let keyboard = request.clone();
            let done = commit.clone();
            let down = request.clone();
            let position = move |x: f64| {
                (x / f64::from(area.peek().width().max(line::HAIRLINE))).clamp(0., 1.) * end
            };
            chart = chart
                .a11y_id(id)
                .a11y_role(Role::Slider)
                .a11y_focusable(enabled)
                .a11y_enabled(enabled)
                .a11y_alt("재생 위치")
                .a11y_builder(move |n| {
                    n.set_min_numeric_value(0.);
                    n.set_max_numeric_value(end);
                    n.set_numeric_value(now);
                    n.set_value(spoken.clone());
                })
                .maybe(enabled, |r| {
                    r.cursor(CursorIcon::Pointer)
                        .on_key_down(move |e: Event<KeyboardEventData>| {
                            let amount = if e.modifiers.contains(Modifiers::SHIFT) {
                                jump
                            } else {
                                step
                            };
                            if let Some(next) = seek_to(&e.key, now, end, amount, jump) {
                                e.prevent_default();
                                e.stop_propagation();
                                keyboard.call(next);
                                if let Some(done) = &done {
                                    done.call(next)
                                }
                            }
                        })
                        .on_pointer_down(move |e: Event<PointerEventData>| {
                            if !e.is_primary() {
                                return;
                            }
                            id.request_focus();
                            e.stop_propagation();
                            let value = position(e.element_location().x);
                            held.set(Some(value));
                            down.call(value);
                        })
                        .on_capture_global_pointer_move(move |e: Event<PointerEventData>| {
                            if held.peek().is_some() {
                                e.prevent_default();
                                let value = position(
                                    e.global_location().x - f64::from(area.peek().min_x()),
                                );
                                held.set(Some(value));
                                request.call(value);
                            }
                        })
                })
                .on_global_pointer_up(move |_| {
                    let value = *held.peek();
                    if let Some(value) = value {
                        held.set(None);
                        if enabled && let Some(commit) = &commit {
                            commit.call(value)
                        }
                    }
                });
        } else {
            chart = chart
                .a11y_role(Role::Image)
                .a11y_alt(format!("파형 {time}"))
        }
        let chart = focus_ring(
            enabled && shows_ring(focus(), false),
            t.radius.control,
            in_group(chart, use_focus_group()),
        )
        .tab_stop(id, enabled)
        .width(Size::flex(1.));
        let info = if self.status == AudioStatus::Error {
            rect()
                .a11y_role(Role::Status)
                .a11y_builder(|n| n.set_live(Live::Polite))
                .child(words(t, Step::Xs, t.color.destructive, "재생할 수 없음"))
        } else {
            slot(rect(), "audio-waveform-time").child(
                words(t, Step::Xs, t.color.charcoal, time)
                    .max_lines(1)
                    .text_overflow(TextOverflow::Ellipsis),
            )
        };
        shell(t, &self.label, self.plain, true, self.on_remove.is_some())
            .child(toggle)
            .child(chart)
            .child(info)
            .maybe_child(self.on_remove.clone().map(|remove| {
                Button::new()
                    .icon_start(Icon::X)
                    .a11y_label("빼기")
                    .variant(ButtonVariant::Ghost)
                    .size(ButtonSize::IconSm)
                    .enabled(!self.disabled)
                    .on_press(remove)
            }))
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct AudioWaveformRecording {
    pub label: String,
    pub peaks: Vec<f32>,
    pub elapsed: f64,
    pub limit: Option<f64>,
    pub paused: bool,
    pub on_paused_change: Option<EventHandler<bool>>,
    pub plain: bool,
}
impl Component for AudioWaveformRecording {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let cap = positive(self.limit.unwrap_or_default());
        let spent = positive(self.elapsed);
        let time = if cap > 0. {
            format!(
                "{} / {}",
                clock(spent.min(cap), cap >= 3600.),
                clock(cap, false)
            )
        } else {
            clock(spent, false)
        };
        let mut width = use_state(|| 0.);
        let paused = self.paused;
        let toggle = self.on_paused_change.clone().map(|cb| {
            Button::new()
                .size(ButtonSize::IconSm)
                .variant(ButtonVariant::Ghost)
                .icon_start(if paused { Icon::Play } else { Icon::Pause })
                .a11y_label(if paused {
                    "녹음 계속"
                } else {
                    "녹음 일시정지"
                })
                .on_press(move |()| cb.call(!paused))
        });
        let waveform = rect()
            .width(Size::flex(1.))
            .height(Size::px(t.control.sm))
            .main_align(Alignment::Center)
            .on_sized(move |e: Event<SizedEventData>| {
                width.set_if_modified(e.area.width());
            })
            .child(bars(t, &self.peaks, width(), 0., Some(paused), false));
        let status = slot(rect(), "audio-waveform-status")
            .position(Position::new_absolute())
            .a11y_role(Role::Status)
            .a11y_builder(|n| n.set_live(Live::Polite))
            .a11y_alt(if paused {
                "녹음 일시정지됨"
            } else {
                "녹음 중"
            });
        shell(t, &self.label, self.plain, toggle.is_some(), false)
            .maybe_child(toggle)
            .child(waveform)
            .child(status)
            .child(
                words(t, Step::Xs, t.color.charcoal, time)
                    .max_lines(1)
                    .text_overflow(TextOverflow::Ellipsis),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct Figure {
    pub alt: String,
    pub caption: String,
    pub source: ImageSource,
    pub svg: bool,
    pub width: u32,
    pub height: u32,
}
// SvgViewer는 빈 FontMgr를 사용하므로 도판의 text 요소를 그리지 못한다.
// 텍스트를 포함한 내장 도판은 시스템 폰트로 그리되 원본이나 크기가 바뀔 때만 갱신한다.
#[derive(PartialEq)]
struct FigureSvg {
    source: ImageSource,
    width: i32,
    height: i32,
}

impl FigureSvg {
    fn render_text(&self) -> Option<freya::elements::image::ImageHandle> {
        use freya::engine::prelude::{FontMgr, raster_n32_premul, svg};
        let ImageSource::Bytes(_, bytes) = &self.source else {
            return None;
        };
        if !bytes.windows(5).any(|tag| tag == b"<text") {
            return None;
        }
        let mut dom = svg::Dom::from_bytes(bytes, FontMgr::new()).ok()?;
        let size = (self.width, self.height);
        dom.set_container_size(size);
        let mut root = dom.root();
        root.set_width(svg::Length::new(self.width as f32, svg::LengthUnit::PX));
        root.set_height(svg::Length::new(self.height as f32, svg::LengthUnit::PX));
        let mut surface = raster_n32_premul(size)?;
        dom.render(surface.canvas());
        Some(freya::elements::image::ImageHandle::new(
            surface.image_snapshot(),
            Bytes::new(),
        ))
    }
}

impl Component for FigureSvg {
    fn render(&self) -> impl IntoElement {
        if let Some(handle) = self.render_text() {
            image(handle).expanded().snap_to_grid(true).into_element()
        } else {
            SvgViewer::new(self.source.clone())
                .expanded()
                .async_rasterization(false)
                .into_element()
        }
    }
}

impl Component for Figure {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut width = use_state(|| space(80.));
        let height = width() * self.height as f32 / self.width.max(1) as f32;
        let image = if self.svg {
            // 큰 도판도 종횡비를 유지하면서 한 변의 래스터 크기를 제한한다.
            let scale = (width().max(height) / 4096.).max(1.);
            FigureSvg {
                source: self.source.clone(),
                width: (width() / scale).round().max(1.) as i32,
                height: (height / scale).round().max(1.) as i32,
            }
            .into_element()
        } else {
            ImageViewer::new(self.source.clone())
                .expanded()
                .into_element()
        };
        let image = rect()
            .width(Size::fill())
            .height(Size::px(height))
            .overflow(Overflow::Clip)
            .corner_radius((t.radius.xl, t.radius.sm))
            .a11y_role(Role::Image)
            .a11y_alt(self.alt.clone())
            .on_sized(move |e: Event<SizedEventData>| {
                width.set_if_modified(e.area.width());
            })
            .child(image);
        slot(stack(2.), "figure")
            .padding(Gaps::new(0., space(3.), space(3.), space(3.)))
            .corner_radius(t.radius.lg)
            .border(hairline(t.color.border))
            .background(t.color.card)
            .a11y_role(Role::Figure)
            .child(image)
            .child(rect().a11y_role(Role::FigureCaption).child(words(
                t,
                Step::Xs,
                t.color.charcoal,
                &self.caption,
            )))
    }
}

fn masonry_layout(
    heights: impl IntoIterator<Item = f32>,
    columns: usize,
    gap: f32,
) -> (Vec<(usize, f32)>, f32) {
    let mut ends = vec![0_f32; columns.max(1)];
    let positions = heights
        .into_iter()
        .map(|height| {
            let index = (0..ends.len())
                .min_by(|&a, &b| ends[a].total_cmp(&ends[b]))
                .unwrap_or_default();
            let top = ends[index];
            ends[index] += height.max(0.) + gap;
            (index, top)
        })
        .collect();
    let height = ends.into_iter().fold(gap, f32::max) - gap;
    (positions, height)
}

/// 카드를 다른 부모로 옮기지 않고 절대 위치만 바꿔서 탭 순서와 편집 상태를 유지한다.
#[derive(Clone, PartialEq)]
pub struct Masonry(pub Vec<(String, Element)>);
impl Component for Masonry {
    fn render(&self) -> impl IntoElement {
        use std::collections::BTreeMap;
        let mut width = use_state(|| 0.);
        let mut sizes = use_state(BTreeMap::<String, f32>::new);
        let columns = if width() >= space(180.) { 3 } else { 1 };
        let gap = space(4.);
        let w = (width() - gap * (columns - 1) as f32).max(0.) / columns as f32;
        let heights = self
            .0
            .iter()
            .map(|(id, _)| sizes.read().get(id).copied().unwrap_or_default());
        let (positions, height) = masonry_layout(heights, columns, gap);
        let tiles = self
            .0
            .iter()
            .zip(positions)
            .map(|((id, child), (column, top))| {
                let k = id.clone();
                let tile = slot(rect(), "masonry-item")
                    .key(id)
                    .width(Size::px(w))
                    .position(
                        Position::new_absolute()
                            .top(top)
                            .left(column as f32 * (w + gap)),
                    )
                    .on_sized(move |e: Event<SizedEventData>| {
                        let h = e.area.height();
                        if sizes.peek().get(&k).copied() != Some(h) {
                            sizes.write().insert(k.clone(), h);
                        }
                    });
                tile.child(child.clone()).into_element()
            });
        slot(stack(0.), "masonry")
            .height(Size::px(height))
            .on_sized(move |e: Event<SizedEventData>| {
                width.set_if_modified(e.area.width());
            })
            .children(tiles)
    }
}

#[derive(PartialEq)]
struct AudioSample;
impl Component for AudioSample {
    fn render(&self) -> impl IntoElement {
        let mut playing = use_state(|| false);
        let mut paused = use_state(|| false);
        let mut position = use_state(|| 32.);
        let peaks: Vec<f32> = (0..180)
            .map(|i| ((i as f32 * 0.17).sin() * (i as f32 * 3.2).cos()).abs() * 100.)
            .collect();
        let play = AudioWaveform {
            label: "음성 메모".into(),
            peaks: peaks.clone(),
            playing: playing(),
            duration: 100.,
            current_time: position(),
            status: AudioStatus::Ready,
            disabled: false,
            plain: false,
            seek_step: 1.,
            seek_large_step: 10.,
            on_playing_change: EventHandler::from(move |state| playing.set(state)),
            on_seek: Some(EventHandler::from(move |secs| position.set(secs))),
            on_seek_commit: None,
            on_remove: None,
        };
        let recording = AudioWaveformRecording {
            label: "녹음".into(),
            peaks,
            elapsed: 18.,
            limit: Some(90.),
            paused: paused(),
            on_paused_change: Some(EventHandler::from(move |state| paused.set(state))),
            plain: false,
        };
        stack(3.).child(play).child(recording)
    }
}

pub(super) fn demo(item: &str) -> Option<Element> {
    Some(match item {
        "audio-waveform" => AudioSample.into_element(),
        "figure" => Figure {
            alt: "프로젝트에서 작업까지의 진행 단계와 검토 과정".into(),
            caption: "그림 1. 프로젝트의 구성과 승인 단계".into(),
            source: include_bytes!("../../../../../public/design-samples/figure-placeholder.svg")
                .into(),
            svg: true,
            width: 640,
            height: 360,
        }
        .into_element(),
        "masonry" => Masonry(
            ["자료실", "작업 중", "최근 항목"]
                .iter()
                .enumerate()
                .map(|(i, s)| {
                    let card = super::surfaces::Card {
                        description: Some(
                            [
                                "문서 128개",
                                "편집한 문서가 여기에 표시됩니다.",
                                "지난 일주일",
                            ][i]
                                .into(),
                        ),
                        ..super::surfaces::Card::new(*s)
                    };
                    ((*s).into(), card.into_element())
                })
                .collect(),
        )
        .into_element(),
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn peak_reduction_keeps_transients_and_recording_keeps_tail() {
        let peaks = [f32::NAN, 50., 101., -1.];
        assert_eq!(sample(&peaks, 2, false), [50., 100.]);
        assert_eq!(sample(&peaks, 2, true), [100., 0.]);
        assert_eq!(sample(&peaks[..2], 4, true), [0., 0., 0., 50.]);
        assert_eq!(sample(&[], 128, false), vec![0.; 32]);
        assert_eq!(clock(f64::INFINITY, false), "00:00");
        assert_eq!(clock(3661.7, false), "1:01:01");
    }
    #[test]
    fn seeks_are_bounded() {
        assert_eq!(
            seek_to(&Key::Named(NamedKey::PageUp), 95., 100., 1., 10.),
            Some(100.)
        );
        assert_eq!(
            seek_to(&Key::Named(NamedKey::ArrowLeft), 0., 100., 2., 10.),
            Some(0.)
        );
        assert_eq!(
            seek_to(&Key::Named(NamedKey::End), 1., f64::NAN, 1., 10.),
            None
        );
    }
    #[test]
    fn shortest_column_is_stable() {
        let (cells, h) = masonry_layout([4., 2., 6., 1.], 3, 1.);
        assert_eq!(cells, [(0, 0.), (1, 0.), (2, 0.), (1, 3.)]);
        assert_eq!(h, 6.);
        assert_eq!(masonry_layout([], 3, 2.).1, 0.);
    }
}
