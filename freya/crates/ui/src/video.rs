//! 영상 제어와 대화상자. 재생할 프레임은 호스트가 디코딩해 넘긴다.
//! 외부 HTML·스크립트를 실행하지 않는다. 음성 출력과 긴 영상의 스트리밍은 호스트의 책임이다.
use crate::{
    button::{Button, ButtonSize, ButtonVariant},
    dialog::Dialog,
    forms::{Scale, Slider},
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
    step: usize,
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
            step: fps as usize * 5,
            on_seek: None,
        }
    }
    pub fn seek_step(mut self, seconds: u32) -> Self {
        self.step = (seconds.max(1) as usize).saturating_mul(self.fps as usize);
        self
    }
    pub fn on_seek(mut self, callback: impl Into<EventHandler<Duration>>) -> Self {
        self.on_seek = Some(callback.into());
        self
    }
}
fn clock(seconds: usize) -> String {
    format!("{}:{:02}", seconds / 60, seconds % 60)
}
impl Component for VideoPlayer {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut index = use_state(|| 0usize);
        let mut playing = use_state(|| false);
        let last = self.frames.len().saturating_sub(1);
        let current = index().min(last);
        let fps = self.fps;
        let step = self.step;
        let on_seek = self.on_seek.clone();
        let toggle = move || {
            if !*playing.peek() && *index.peek() >= last {
                index.set(0)
            }
            let value = !*playing.peek();
            playing.set(value);
        };
        let seek = move |at: usize| {
            let at = at.min(last);
            index.set(at);
            if let Some(cb) = &on_seek {
                cb.call(Duration::from_secs_f64(at as f64 / fps as f64));
            }
        };
        let mut prev = seek.clone();
        let mut next = seek.clone();
        let mut jump = seek.clone();
        let mut drag = seek;
        let timeline = Slider {
            enabled: last > 0,
            scale: Scale {
                max: last.max(1) as f64,
                ..Scale::default()
            },
            ..Slider::single("영상 재생 위치", current as f64, move |frame: f64| {
                drag(frame.round() as usize)
            })
        };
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
                        if at >= last {
                            playing.set(false);
                            break;
                        }
                        index.set(at + 1);
                    }
                });
            }
        }
        let mut action = toggle;
        let frame = self.frames.get(current).cloned().map(|bytes| {
            ImageViewer::new(bytes)
                .image_cover(ImageCover::Center)
                .width(Size::fill())
                .height(Size::fill())
        });
        let button = |s| {
            Button::new()
                .size(ButtonSize::Sm)
                .variant(ButtonVariant::Outline)
                .label(s)
        };
        slot(rect(), "video-player")
            .a11y_role(AccessibilityRole::Group)
            .a11y_alt(self.label.clone())
            .width(Size::fill())
            .spacing(space(2.))
            .on_key_down(move |e: Event<KeyboardEventData>| {
                let key = match e.key {
                    Key::Named(k) => k,
                    _ => return,
                };
                let amount = if e.modifiers.contains(Modifiers::SHIFT) {
                    step.saturating_mul(2)
                } else {
                    step
                };
                match key {
                    NamedKey::ArrowLeft => jump(current.saturating_sub(amount)),
                    NamedKey::ArrowRight => jump(current.saturating_add(amount)),
                    NamedKey::Home => jump(0),
                    NamedKey::End => jump(last),
                    _ => return,
                }
                e.prevent_default();
                e.stop_propagation();
            })
            .child(
                rect()
                    .width(Size::fill())
                    .height(Size::px(space(54.)))
                    .center()
                    .background(t.color.black)
                    .corner_radius(t.radius.container)
                    .overflow(Overflow::Clip)
                    .maybe_child(frame)
                    .maybe(self.frames.is_empty(), |r| {
                        r.child(text(
                            t,
                            Step::Sm,
                            Weight::Medium,
                            t.color.white,
                            "영상을 불러올 수 없습니다.",
                        ))
                    }),
            )
            .child(timeline)
            .child(
                rect()
                    .horizontal()
                    .cross_align(Alignment::Center)
                    .spacing(space(2.))
                    .child(
                        button(if running {
                            "일시 정지"
                        } else if current == last && last > 0 {
                            "다시 재생"
                        } else {
                            "재생"
                        })
                        .enabled(last > 0)
                        .on_press(move |()| action()),
                    )
                    .child(
                        button("이전")
                            .enabled(current > 0)
                            .on_press(move |()| prev(current.saturating_sub(step))),
                    )
                    .child(
                        button("다음")
                            .enabled(current < last)
                            .on_press(move |()| next(current.saturating_add(step))),
                    )
                    .child(text(
                        t,
                        Step::Sm,
                        Weight::Normal,
                        t.color.foreground,
                        format!(
                            "{} / {}",
                            clock(current / fps as usize),
                            clock(self.frames.len().div_ceil(fps as usize))
                        ),
                    )),
            )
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
        assert_eq!(super::clock(69), "1:09");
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
        let mut press = |key, code| {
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
        };
        press(NamedKey::Tab, Code::Tab);
        press(NamedKey::End, Code::End);
        assert_eq!(logged.get(), Duration::from_secs(3));
        press(NamedKey::ArrowLeft, Code::ArrowLeft);
        assert_eq!(logged.get(), Duration::from_millis(2900));
        press(NamedKey::Home, Code::Home);
        assert_eq!(logged.get(), Duration::ZERO);
    }
}
