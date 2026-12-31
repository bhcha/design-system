//! 토큰 표본.
use freya::prelude::*;
use serde_json::Value;
use tokens::{Step, Theme, Weight, space};
use ui::{
    face::floating,
    slot::slot,
    text::{heading_tracking, text},
};

pub fn scene(props: &Value) -> Option<Element> {
    let view = match props["view"].as_str() {
        Some("colors") | None => View::Colors,
        Some("type") => View::Type,
        Some("shape") => View::Shape,
        Some(_) => return None,
    };
    Some(TokenSheet { view }.into_element())
}

#[derive(Clone, Copy, PartialEq)]
enum View {
    Colors,
    Type,
    Shape,
}

#[derive(PartialEq)]
struct TokenSheet {
    view: View,
}

impl Component for TokenSheet {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        match self.view {
            View::Colors => colors(theme),
            View::Type => type_scale(theme),
            View::Shape => shape(theme),
        }
    }
}

/// 조각 이름. 표본은 토큰의 수만큼만 있으므로 한 번 만들어 두고 계속 쓴다.
fn name(prefix: &str, token: &str) -> &'static str {
    let token = if token == "xl2" { "2xl" } else { token };
    Box::leak(format!("{prefix}-{token}").into_boxed_str())
}

/// 폭 360에 넘치면 다음 줄로 가는 상자. CSS의 `flex w-90 flex-wrap`이다.
fn wrap(gap: f32) -> Rect {
    rect()
        .horizontal()
        .content(Content::wrap_spacing(gap))
        .spacing(gap)
        .width(Size::px(space(90.)))
}

fn square(size: f32) -> Rect {
    rect().width(Size::px(size)).height(Size::px(size))
}

fn colors(theme: &Theme) -> Rect {
    let swatch = |(token, color)| {
        slot(square(space(8.)).background(color), name("color", token)).into_element()
    };
    wrap(space(2.)).children(theme.color.named().into_iter().map(swatch))
}

fn type_scale(theme: &Theme) -> Rect {
    let ink = theme.color.foreground;
    let steps = Step::ALL.map(|(token, step)| {
        slot(
            text(theme, step, Weight::Normal, ink, "Sample 연결 2026"),
            name("type", token),
        )
        .into_element()
    });
    let weights = Weight::ALL.map(|(token, weight)| {
        slot(
            text(theme, Step::Base, weight, ink, "Weight 굵기 450"),
            name("weight", token),
        )
        .into_element()
    });
    let heading = text(theme, Step::Xl, Weight::Semibold, ink, "Heading 제목");
    rect()
        .spacing(space(2.))
        .children(steps)
        .children(weights)
        // 앱 톤에서 이 기호들이 어느 글꼴로 그려지는지 본다.
        .child(slot(
            text(theme, Step::Base, Weight::Normal, ink, "→ ※ ①"),
            "symbols",
        ))
        .child(slot(
            heading_tracking(heading, theme, Step::Xl),
            "tracking-heading",
        ))
}

fn shape(theme: &Theme) -> Rect {
    let ink = theme.color.foreground;
    let radius = |(token, radius)| {
        let sample = square(space(12.)).background(ink).corner_radius(radius);
        slot(sample, name("radius", token)).into_element()
    };
    let control = |(token, height)| {
        let sample = rect()
            .width(Size::px(space(8.)))
            .height(Size::px(height))
            .background(ink);
        slot(sample, name("control", token)).into_element()
    };
    let shadow = |(token, layers)| {
        let sample = floating(
            theme.color.popover,
            theme.color.border,
            layers,
            theme.radius.container,
            square(space(24.)),
        );
        slot(sample, name("shadow", token)).into_element()
    };
    let layers = [
        ("popover", theme.shadow.popover),
        ("dialog", theme.shadow.dialog),
    ];
    rect()
        .spacing(space(6.))
        .child(wrap(space(4.)).children(theme.radius.named().into_iter().map(radius)))
        .child(
            rect()
                .horizontal()
                .spacing(space(2.))
                .children(theme.control.named().into_iter().map(control)),
        )
        .child(
            rect()
                .horizontal()
                .spacing(space(10.))
                .padding(space(6.))
                .children(layers.map(shadow)),
        )
}
