//! 네이티브 범위, 미디어, 공통 선택 장면.
use crate::EventLog;
use freya::prelude::*;
use serde_json::Value;
use std::{process::Command, rc::Rc};
use tokens::{Mode, Step, Theme, Weight, space};
use ui::{
    button::Button,
    forms::Checkbox,
    scope::{Density, ThemeScope, Tone},
    switch::{Switch, SwitchSize},
    text::text,
    video::{VideoDialog, VideoPlayer},
};

#[derive(PartialEq)]
pub struct Selection(pub Value);
impl Component for Selection {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let s = &self.0;
        let props = &s["props"];
        let initial = props["checked"]
            .as_bool()
            .or_else(|| props["defaultChecked"].as_bool())
            .unwrap_or(false);
        let mut value = use_state(|| initial);
        use_consume::<super::SelectionValue>().0.set(value());
        let fixed = s["mode"] == "fixed";
        let name = s["name"].as_str().unwrap_or_default().to_owned();
        let enabled = props["disabled"] != true;
        let locked = props["readOnly"] == true;
        let log = use_consume::<EventLog>();
        let change = move |v: bool| {
            log.log(v.to_string());
            if !fixed {
                value.set(v);
            }
        };
        let control = if s["component"] == "checkbox/Checkbox" {
            Checkbox::new(value())
                .label(name.clone())
                .enabled(enabled)
                .read_only(locked)
                .indeterminate(props["indeterminate"] == true)
                .on_change(change)
                .into_element()
        } else {
            let size = if props["size"] == "sm" {
                SwitchSize::Sm
            } else {
                SwitchSize::Default
            };
            Switch::new(value())
                .label(name.clone())
                .enabled(enabled)
                .read_only(locked)
                .size(size)
                .on_change(change)
                .into_element()
        };
        rect()
            .horizontal()
            .spacing(space(2.))
            .cross_align(Alignment::Center)
            .child(control)
            .child(text(t, Step::Sm, Weight::Normal, t.color.foreground, name))
    }
}

/// 예제만 고정된 무음 WebM을 디코딩한다. 사용자 주소를 프로세스 인자로 전달하지 않는다.
fn frames() -> Rc<[Bytes]> {
    thread_local! {
        static FRAMES:Rc<[Bytes]>={
            let input=concat!(env!("CARGO_MANIFEST_DIR"),"/../../../public/design-samples/sample-clip.webm");
            let out=Command::new("ffmpeg").args(["-nostdin","-v","error","-threads","1","-i",input,
                "-an","-c:v","mjpeg","-threads","1","-f","image2pipe","-"]).output().expect("예제 영상에는 ffmpeg가 필요합니다");
            assert!(out.status.success(),"{}",String::from_utf8_lossy(&out.stderr));
            let mut first=0;
            let bytes=Bytes::from(out.stdout);
            let mut frames=Vec::new();
            for (i,w) in bytes.windows(2).enumerate() {
                if w==[255,217] {frames.push(bytes.slice(first..i+2));first=i+2;}
            }
            assert!(frames.len()>1,"영상 디코딩 실패");
            frames.into()
        };
    }
    FRAMES.with(Clone::clone)
}

pub fn demo(item: &str) -> Option<Element> {
    let example = || Button::new().label("저장하기");
    let node = match item {
        "theme-scope" => ThemeScope::new(Mode::Dark).child(example()).into_element(),
        "tone" => Tone::app().child(example()).into_element(),
        "density" => ThemeScope::default()
            .density(Density::Compact { fine_pointer: true })
            .child(example())
            .into_element(),
        "video-player" => VideoPlayer::new("예제 영상", frames(), 10).into_element(),
        "video-dialog" => {
            VideoDialog(VideoPlayer::new("예제 영상 열기", frames(), 10)).into_element()
        }
        _ => return None,
    };
    Some(node)
}
