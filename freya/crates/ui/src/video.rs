//! 영상 제어와 대화상자. 재생할 프레임은 호스트가 디코딩해 넘긴다.
//! 외부 HTML·스크립트를 실행하지 않는다. 음성 출력과 긴 영상의 스트리밍은 호스트의 책임이다.
use crate::{
    button::{Button, ButtonSize, ButtonVariant},
    dialog::Dialog,
    face::floating,
    forms::{Scale, Slider},
    icon::Icon,
    overlay::Page,
    slot::slot,
    text::text,
};
use freya::prelude::*;
use std::{rc::Rc, time::Duration};
use tokens::{Step, Theme, Weight, space};

#[derive(Clone, PartialEq)]
pub struct VideoPlayer {
    label: String,
    frames: Rc<[Bytes]>,
    fps: u32,
    step: u32,
    large_step: u32,
    on_seek: Option<EventHandler<Duration>>,
}
impl VideoPlayer {
    /// PNG 또는 JPEG 프레임을 시간 순서대로 전달한다. 프레임이 없으면 오류 상태다.
    pub fn new(label: impl Into<String>, frames: Rc<[Bytes]>, fps: u32) -> Self {
        let fps = fps.clamp(1, 120);
        Self {
            label: label.into(),
            frames,
            fps,
            step: 1,
            large_step: 5,
            on_seek: None,
        }
    }
    pub fn seek_step(mut self, seconds: u32) -> Self {
        self.step = seconds.max(1);
        self
    }
    pub fn seek_large_step(mut self, seconds: u32) -> Self {
        self.large_step = seconds.max(1);
        self
    }
    pub fn on_seek(mut self, callback: impl Into<EventHandler<Duration>>) -> Self {
        self.on_seek = Some(callback.into());
        self
    }
}
fn clock(seconds: usize, hours: bool) -> String {
    let time = format!("{:02}:{:02}", seconds / 60 % 60, seconds % 60);
    if hours {
        format!("{}:{time}", seconds / 3600)
    } else {
        time
    }
}
impl Component for VideoPlayer {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut index = use_state(|| 0usize);
        let mut playing = use_state(|| false);
        // 마지막 프레임의 시작과 영상 끝은 한 프레임만큼 다르다.
        // 끝에서는 마지막 이미지를 유지하되 시간과 콜백에는 전체 길이를 쓴다.
        let end = self.frames.len();
        let current = index().min(end);
        let fps = self.fps;
        let mut width = use_state(|| 0.0_f32);
        let length = end as f64 / fps as f64;
        let ended = current == end && end > 0;
        let position = current as f64 / fps as f64;
        let time = if self.frames.is_empty() {
            String::from("--:-- / --:--")
        } else {
            let hours = length >= 3600.;
            format!(
                "{} / {}",
                clock(position as usize, hours),
                clock(length as usize, hours)
            )
        };
        let on_seek = self.on_seek.clone();
        let toggle = move || {
            if !*playing.peek() && *index.peek() >= end {
                index.set(0)
            }
            let value = !*playing.peek();
            playing.set(value);
        };
        let seek = move |at: usize| {
            let at = at.min(end);
            if at == end {
                playing.set(false);
            }
            index.set(at);
            if let Some(cb) = &on_seek {
                cb.call(Duration::from_secs_f64(at as f64 / fps as f64));
            }
        };
        let mut drag = seek;
        let timeline = Slider {
            enabled: end > 0,
            scale: Scale {
                max: if end > 0 { length } else { 1. },
                step: self.step as f64,
                ..Scale::default()
            },
            ..Slider::single("재생 위치", position, move |seconds: f64| {
                drag((seconds * fps as f64).round() as usize)
            })
        }
        .with_large_step(self.large_step as f64)
        .with_value_text(time.clone());
        let running = playing();
        let generation = use_hook(|| Rc::new(std::cell::Cell::new(0usize)));
        let previous = use_hook(|| Rc::new(std::cell::Cell::new(false)));
        if previous.replace(running) != running {
            let epoch = generation.get().wrapping_add(1);
            generation.set(epoch);
            if running {
                spawn(async move {
                    while generation.get() == epoch && *playing.peek() {
                        timer(Duration::from_secs_f64(1. / fps as f64)).await;
                        if generation.get() != epoch || !*playing.peek() {
                            break;
                        }
                        let at = *index.peek();
                        if at + 1 >= end {
                            index.set(end);
                            playing.set(false);
                            break;
                        }
                        index.set(at + 1);
                    }
                });
            }
        }
        let mut action = toggle;
        let frame = self
            .frames
            .get(current.min(end.saturating_sub(1)))
            .cloned()
            .map(|bytes| {
                ImageViewer::new(bytes)
                    .image_cover(ImageCover::Center)
                    .width(Size::fill())
                    .height(Size::fill())
            });
        let (glyph, action_name) = if running {
            (Icon::Pause, "일시정지")
        } else if ended {
            (Icon::RotateCcw, "다시 재생")
        } else {
            (Icon::Play, "재생")
        };
        let controls = floating(
            t.color.popover,
            t.color.border,
            t.shadow.popover,
            t.radius.container,
            slot(rect(), "video-player-controls"),
        )
        .horizontal()
        .layer(Layer::Relative(1))
        .content(Content::Flex)
        .cross_align(Alignment::Center)
        .spacing(space(2.))
        .padding((space(1.), space(3.), space(1.), space(1.)))
        .width(Size::px((width() - space(4.)).max(0.)))
        .position(Position::new_absolute().left(space(2.)).bottom(space(2.)))
        .child(
            Button::new()
                .size(ButtonSize::IconSm)
                .variant(ButtonVariant::Ghost)
                .a11y_label(action_name)
                .icon_start(glyph)
                .slot("video-player-toggle")
                .enabled(end > 0)
                .on_press(move |()| action()),
        )
        .child(
            slot(rect(), "video-player-seek")
                .width(Size::flex(1.))
                .child(timeline),
        )
        .child(slot(rect(), "video-player-time").child(text(
            t,
            Step::Xs,
            Weight::Normal,
            t.color.charcoal,
            time,
        )));
        let height = width() * 9. / 16.;
        slot(rect(), "video-player")
            .a11y_role(AccessibilityRole::Group)
            .a11y_alt(self.label.clone())
            .width(Size::fill())
            .on_sized(move |event: Event<SizedEventData>| width.set_if_modified(event.area.width()))
            .height(Size::px(height.max(space(16.))))
            .center()
            .background(t.color.muted)
            .corner_radius(t.radius.container)
            .overflow(Overflow::Clip)
            .maybe_child(frame)
            .maybe(self.frames.is_empty(), |r| {
                r.child(text(
                    t,
                    Step::Sm,
                    Weight::Medium,
                    t.color.foreground,
                    "영상을 불러올 수 없습니다.",
                ))
            })
            .child(controls)
    }
}
#[derive(Clone, PartialEq)]
pub struct VideoDialog(pub VideoPlayer);
impl Component for VideoDialog {
    fn render(&self) -> impl IntoElement {
        let mut open = use_state(|| false);
        let id = use_a11y();
        rect()
            .expanded()
            .child(Page::new(
                Button::new()
                    .a11y_id(id)
                    .label(self.0.label.clone())
                    .on_press(move |()| open.set(true)),
            ))
            .maybe(open(), |r| {
                r.child(
                    Dialog::new(open)
                        .layout(crate::dialog::Layout::Video)
                        .title(self.0.label.clone())
                        .show_close(true)
                        .return_to(id)
                        .body(self.0.clone()),
                )
            })
    }
}
#[cfg(test)]
mod tests {
    #[test]
    fn minutes_and_seconds() {
        assert_eq!(super::clock(69, false), "01:09");
        assert_eq!(super::clock(3661, true), "1:01:01");
    }

    #[test]
    fn timeline_reports_seek_in_seconds() {
        use super::*;
        use freya_testing::prelude::*;
        let (mut test, logged) = TestingRunner::new(
            || {
                let log = use_consume::<Rc<std::cell::Cell<Duration>>>();
                let pixels = Bytes::from_static(include_bytes!("forms/google-mark.png"));
                VideoPlayer::new("표본", vec![pixels; 31].into(), 10)
                    .on_seek(move |at: Duration| log.set(at))
            },
            (640., 480.).into(),
            |r| {
                r.provide_root_context(|| tokens::theme(tokens::Tone::Base, tokens::Mode::Light));
                r.provide_root_context(|| Rc::new(std::cell::Cell::new(Duration::ZERO)))
            },
            1.,
        );
        let mut press = |key, code, expected_time: Option<&str>| {
            for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
                test.send_event(PlatformEvent::Keyboard {
                    name,
                    key: Key::Named(key),
                    code,
                    modifiers: Modifiers::empty(),
                });
                for _ in 0..5 {
                    test.handle_events_immediately();
                    test.sync_and_update();
                }
            }
            if let Some(expected) = expected_time {
                // 빌더가 아닌 최종 AccessKit 노드에서 이름과 표시값을 구분한다.
                test.run_in(|| {
                    let window = Platform::get().current_window();
                    let node = window.focused_accessibility_node.peek();
                    assert_eq!(node.role(), AccessibilityRole::Slider);
                    assert_eq!(node.label(), Some("재생 위치"));
                    assert_eq!(node.value(), Some(expected));
                });
            }
        };
        press(NamedKey::Tab, Code::Tab, None);
        press(NamedKey::Tab, Code::Tab, Some("00:00 / 00:03"));
        press(NamedKey::End, Code::End, Some("00:03 / 00:03"));
        assert_eq!(logged.get(), Duration::from_millis(3100));
        press(NamedKey::ArrowLeft, Code::ArrowLeft, Some("00:02 / 00:03"));
        assert_eq!(logged.get(), Duration::from_secs(2));
        press(NamedKey::Home, Code::Home, Some("00:00 / 00:03"));
        assert_eq!(logged.get(), Duration::ZERO);
    }
}
