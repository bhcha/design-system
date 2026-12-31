//! 우리 토큰을 React에서 뽑은 값(`compare/reference/tokens.json`)과 견준다. 브라우저 없이 돈다.
use freya::prelude::Color;
use serde_json::Value;
use tokens::{Mode, ShadowLayer, Step, Theme, Tone, Weight, space, theme};

const THEMES: [(&str, Tone, Mode); 4] = [
    ("base-light", Tone::Base, Mode::Light),
    ("base-dark", Tone::Base, Mode::Dark),
    ("app-light", Tone::App, Mode::Light),
    ("app-dark", Tone::App, Mode::Dark),
];

fn each_theme(check: impl Fn(&str, &Theme, &Value)) {
    let text = include_str!("../../../compare/reference/tokens.json");
    let all: Value = serde_json::from_str(text).unwrap();
    assert_eq!(all["themes"].as_object().unwrap().len(), THEMES.len());
    for (name, tone, mode) in THEMES {
        check(name, theme(tone, mode), &all["themes"][name]);
    }
}

fn number(value: &Value) -> f64 {
    value.as_f64().unwrap()
}

/// 우리 이름과 값이 기준에 빠짐없이 있고 값이 같은가.
fn same_table(place: &str, ours: &[(&str, f32)], reference: &Value) {
    let reference = reference.as_object().unwrap();
    assert_eq!(ours.len(), reference.len(), "{place}: 이름의 수");
    for (name, value) in ours {
        let name = if *name == "xl2" { "2xl" } else { name };
        assert_eq!(
            f64::from(*value),
            number(&reference[name]),
            "{place} {name}"
        );
    }
}

/// 바탕 위에 섞은 값. Chrome의 캔버스와 같은 식이다.
fn over(color: Color, under: f64) -> [f64; 3] {
    let alpha = f64::from(color.a()) / 255.;
    [color.r(), color.g(), color.b()]
        .map(|channel| (f64::from(channel) * alpha + under * (1. - alpha)).round())
}

#[test]
fn colors_match_on_white_and_black() {
    each_theme(|place, theme, reference| {
        let ours = theme.color.named();
        let reference = reference["color"].as_object().unwrap();
        assert_eq!(ours.len(), reference.len(), "{place}: 색의 수");
        for (name, color) in ours {
            for (key, under) in [("white", 255.), ("black", 0.)] {
                let expected = &reference[name][key];
                for (channel, value) in over(color, under).into_iter().enumerate() {
                    let gap = (value - number(&expected[channel])).abs();
                    assert!(gap <= 1., "{place} {name} {key}: {value} 대 {expected}");
                }
            }
        }
    });
}

#[test]
fn type_scale_matches() {
    each_theme(|place, theme, reference| {
        assert_eq!(
            reference["text"].as_object().unwrap().len(),
            Step::ALL.len()
        );
        for (name, step) in Step::ALL {
            let ours = theme.text.get(step);
            let expected = &reference["text"][name];
            assert_eq!(f64::from(ours.size), number(&expected[0]), "{place} {name}");
            assert_eq!(f64::from(ours.line), number(&expected[1]), "{place} {name}");
        }
        for (name, weight) in Weight::ALL {
            let expected = number(&reference["weight"][name]);
            assert_eq!(f64::from(weight.value()), expected, "{place} {name}");
        }
        let gap = f64::from(theme.text.tracking_heading) - number(&reference["tracking_heading"]);
        assert!(gap.abs() < 1e-6, "{place} tracking_heading");
    });
}

#[test]
fn sizes_match() {
    each_theme(|place, theme, reference| {
        same_table(place, &theme.radius.named(), &reference["radius"]);
        same_table(place, &theme.control.named(), &reference["control"]);
        assert_eq!(f64::from(space(1.)), number(&reference["space"]));
        assert_eq!(f64::from(theme.focus.width), number(&reference["focus"][0]));
        assert_eq!(
            f64::from(theme.focus.offset),
            number(&reference["focus"][1])
        );
        let motion = [theme.motion.fast, theme.motion.medium, theme.motion.exit];
        for (index, ours) in motion.into_iter().enumerate() {
            assert_eq!(
                f64::from(ours),
                number(&reference["motion"][index]),
                "{place} motion"
            );
        }
    });
}

/// `box-shadow` 문자열에서 그림자 겹만 읽는다. 투명한 자리와 `ring`(퍼짐이 있는 겹)은 뺀다.
fn css_layers(css: &str) -> Vec<(f64, f64, f64)> {
    let mut layers = Vec::new();
    for layer in css.split("px, ") {
        let (color, sizes) = layer.split_once(") ").unwrap();
        let sizes: Vec<f64> = sizes
            .split(' ')
            .map(|size| size.trim_end_matches("px").parse().unwrap())
            .collect();
        let [x, y, blur, spread] = sizes[..] else {
            panic!("모르는 꼴: {layer}")
        };
        let Some(rgba) = color.strip_prefix("rgba(0, 0, 0, ") else {
            assert_eq!(spread, 1., "검정이 아닌 겹은 1px 테두리뿐이다: {layer}");
            continue;
        };
        if rgba == "0" {
            continue;
        }
        assert_eq!((x, spread), (0., 0.), "{layer}");
        layers.push((y, blur, rgba.parse().unwrap()));
    }
    layers
}

#[test]
fn shadows_match() {
    each_theme(|place, theme, reference| {
        let ours = [
            ("popover", theme.shadow.popover),
            ("dialog", theme.shadow.dialog),
        ];
        for (name, layers) in ours {
            let expected = css_layers(reference["shadow"][name].as_str().unwrap());
            assert_eq!(layers.len(), expected.len(), "{place} {name}");
            for (ShadowLayer { y, blur, color }, (css_y, css_blur, alpha)) in
                layers.iter().zip(expected)
            {
                assert_eq!((f64::from(*y), f64::from(*blur)), (css_y, css_blur));
                assert_eq!((color.r(), color.g(), color.b()), (0, 0, 0));
                let gap = f64::from(color.a()) / 255. - alpha;
                assert!(gap.abs() < 0.003, "{place} {name}: {gap}");
            }
        }
    });
}
