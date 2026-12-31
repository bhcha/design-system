//! 한 값과 범위 슬라이더. 포인터와 자판이 같은 반올림과 이웃 경계 검사를 통과한다.
use super::*;

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Scale {
    pub min: f64,
    pub max: f64,
    pub step: f64,
    pub gap_steps: u32,
}
impl Default for Scale {
    fn default() -> Self {
        Self {
            min: 0.,
            max: 100.,
            step: 1.,
            gap_steps: 0,
        }
    }
}
impl Scale {
    fn valid(self) -> bool {
        self.min.is_finite()
            && self.max.is_finite()
            && self.step.is_finite()
            && self.max > self.min
            && self.step > 0.
    }
    fn ratio(self, n: f64) -> f32 {
        ((n - self.min) / (self.max - self.min)).clamp(0., 1.) as f32
    }
    fn move_thumb(self, values: &[f64], at: usize, proposed: f64) -> Vec<f64> {
        let mut next = values.to_vec();
        if at >= values.len() || !self.valid() || !proposed.is_finite() {
            return next;
        }
        let gap = self.step * f64::from(self.gap_steps);
        let min = if at == 0 {
            self.min
        } else {
            values[at - 1] + gap
        };
        let max = values.get(at + 1).map_or(self.max, |b| b - gap);
        if min <= max {
            let step = ((proposed - self.min) / self.step).round();
            next[at] = (self.min + step * self.step).clamp(min, max);
        }
        next
    }
    fn key(self, current: f64, key: &Key) -> Option<f64> {
        Some(match key {
            Key::Named(NamedKey::Home) => self.min,
            Key::Named(NamedKey::End) => self.max,
            Key::Named(NamedKey::ArrowUp | NamedKey::ArrowRight) => current + self.step,
            Key::Named(NamedKey::ArrowDown | NamedKey::ArrowLeft) => current - self.step,
            Key::Named(NamedKey::PageUp) => current + self.step * 10.,
            Key::Named(NamedKey::PageDown) => current - self.step * 10.,
            _ => return None,
        })
    }
}

#[derive(Clone, PartialEq)]
pub struct Slider {
    pub labels: Vec<String>,
    pub values: Vec<f64>,
    pub scale: Scale,
    pub enabled: bool,
    pub vertical: bool,
    pub gradient: Option<LinearGradient>,
    pub on_change: EventHandler<Vec<f64>>,
    pub on_commit: Option<EventHandler<Vec<f64>>>,
}
impl Slider {
    pub fn single(
        label: impl Into<String>,
        value: f64,
        change: impl Into<EventHandler<f64>>,
    ) -> Self {
        let change = change.into();
        Self {
            labels: vec![label.into()],
            values: vec![value],
            scale: Scale::default(),
            enabled: true,
            vertical: false,
            gradient: None,
            on_change: EventHandler::new(move |values: Vec<f64>| change.call(values[0])),
            on_commit: None,
        }
    }
    fn move_to(&self, i: usize, proposed: f64, commit: bool) {
        let next = self.scale.move_thumb(&self.values, i, proposed);
        if next != self.values {
            self.on_change.call(next.clone());
        }
        if commit && let Some(callback) = &self.on_commit {
            callback.call(next);
        }
    }
}
#[derive(PartialEq)]
struct Thumb {
    slider: Slider,
    index: usize,
    id: AccessibilityId,
    offset: f32,
}

fn along(mut r: Rect, vertical: bool, length: f32, thickness: f32, start: f32, side: f32) -> Rect {
    let (w, h, x, y) = if vertical {
        (thickness, length, side, start)
    } else {
        (length, thickness, start, side)
    };
    r = r.width(Size::px(w)).height(Size::px(h));
    r.position(Position::new_absolute().left(x).top(y))
}
impl Component for Thumb {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = self.id;
        let focus = use_focus(id);
        let i = self.index;
        let slider = self.slider.clone();
        let scale = slider.scale;
        let shown = slider.values[i];
        let size = space(4.);
        let enabled = slider.enabled;
        let label = slider
            .labels
            .get(i)
            .cloned()
            .unwrap_or_else(|| format!("값 {}", i + 1));
        let diameter = space(4.);
        let mut thumb = slot(rect(), "slider-thumb")
            .width(Size::px(size))
            .height(Size::px(size))
            .corner_radius(t.radius.full)
            .background(t.color.background)
            .border(hairline(if enabled {
                t.color.primary
            } else {
                t.color.mute
            }))
            .a11y_role(Role::Slider)
            .a11y_id(id)
            .a11y_alt(label)
            .a11y_focusable(enabled)
            .a11y_enabled(enabled)
            .a11y_builder(move |n| {
                n.set_numeric_value(shown);
                n.set_min_numeric_value(scale.min);
                n.set_max_numeric_value(scale.max);
                n.set_numeric_value_step(scale.step);
            });
        if enabled {
            thumb = thumb.on_key_down(move |e: Event<KeyboardEventData>| {
                if let Some(n) = scale.key(shown, &e.key) {
                    slider.move_to(i, n, true);
                    e.prevent_default();
                    e.stop_propagation();
                }
            });
        }
        let body = focus_ring(
            enabled && shows_ring(focus(), false),
            size / 2.,
            in_group(thumb, use_focus_group()),
        )
        .tab_stop(id, enabled);
        along(
            rect(),
            self.slider.vertical,
            size,
            size,
            self.offset,
            (t.control.xs - diameter) / 2.,
        )
        .child(body)
    }
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.index)
    }
}
impl Component for Slider {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut bounds = use_state(Area::default);
        let mut dragging = use_state(|| None::<usize>);
        let vertical = self.vertical;
        let scale = self.scale;
        let values = &self.values;
        let ids =
            RovingFocus::use_items(Orientation::Both, (0..values.len()).map(|i| i.to_string()));
        if !scale.valid() || values.is_empty() || values.iter().any(|v| !v.is_finite()) {
            return field_error(t, "범위와 값을 확인해 주세요.").into_element();
        }
        let size = space(4.);
        let track = space(1.);
        let side = (t.control.xs - track) / 2.;
        let axis = move |v: Area| if vertical { v.height() } else { v.width() };
        let length = axis(bounds());
        let travel = (length - size).max(0.);
        let position = |n: f64| {
            if vertical {
                (1. - scale.ratio(n)) * travel
            } else {
                scale.ratio(n) * travel
            }
        };
        let start = position(if values.len() > 1 {
            values[0]
        } else {
            scale.min
        }) + size / 2.;
        let end = position(values[values.len() - 1]) + size / 2.;
        let mut band = along(
            slot(rect(), "slider-track"),
            vertical,
            length,
            track,
            0.,
            side,
        )
        .corner_radius(t.radius.full)
        .background(t.color.border);
        if let Some(gradient) = &self.gradient {
            band = band.background(gradient.clone());
        }
        // 채운 범위는 트랙을 기준으로 놓아 형제의 그리기 순서와 무관하게 항상 트랙 위에 보인다.
        if self.gradient.is_none() {
            band = band.child(
                along(
                    slot(rect(), "slider-range"),
                    vertical,
                    (end - start).abs(),
                    track,
                    start.min(end),
                    0.,
                )
                .corner_radius(t.radius.full)
                .background(if self.enabled {
                    t.color.primary
                } else {
                    t.color.mute
                }),
            );
        }
        let mut body = slot(rect(), "slider")
            .a11y_role(Role::Group)
            .width(if vertical {
                Size::px(t.control.xs)
            } else {
                Size::fill()
            })
            .height(if vertical {
                Size::px(space(40.))
            } else {
                Size::px(t.control.xs)
            })
            .on_sized(move |e: Event<SizedEventData>| bounds.set_if_modified(e.area))
            .child(band);
        for (index, value) in values.iter().enumerate() {
            body = body.child(Thumb {
                slider: self.clone(),
                index,
                id: ids.items[index].1,
                offset: position(*value),
            });
        }
        let locate = move |point: (f64, f64)| {
            let b = *bounds.peek();
            let distance = if vertical {
                b.max_y() - point.1 as f32
            } else {
                point.0 as f32 - b.min_x()
            };
            let ratio =
                ((distance - size / 2.) / (axis(b) - size).max(line::HAIRLINE)).clamp(0., 1.);
            scale.min + (scale.max - scale.min) * f64::from(ratio)
        };
        let down = self.clone();
        let moving = self.clone();
        let done = self.clone();
        body.maybe(self.enabled, |r| {
            r.on_pointer_down(move |e: Event<PointerEventData>| {
                if !e.data().is_primary() {
                    return;
                }
                e.stop_propagation();
                let p = e.global_location();
                let n = locate((p.x, p.y));
                if let Some((i, _)) = down
                    .values
                    .iter()
                    .enumerate()
                    .min_by(|(_, a), (_, b)| (*a - n).abs().total_cmp(&(*b - n).abs()))
                {
                    ids.items[i].1.request_focus();
                    dragging.set(Some(i));
                    down.move_to(i, n, false);
                }
            })
            .on_capture_global_pointer_move(move |e: Event<PointerEventData>| {
                if let Some(i) = *dragging.peek() {
                    let p = e.global_location();
                    moving.move_to(i, locate((p.x, p.y)), false);
                    e.prevent_default();
                }
            })
            .on_global_pointer_up(move |_: Event<PointerEventData>| {
                let active = *dragging.peek();
                if active.is_some() {
                    dragging.set(None);
                    if let Some(cb) = &done.on_commit {
                        cb.call(done.values.clone());
                    }
                }
            })
        })
        .into_element()
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Hsva {
    pub hue: f64,
    pub saturation: f64,
    pub brightness: f64,
    pub opacity: f64,
}
impl Hsva {
    pub fn parse(hex: &str) -> Option<Self> {
        let raw = hex.strip_prefix('#')?;
        if !matches!(raw.len(), 6 | 8) || !raw.bytes().all(|b| b.is_ascii_hexdigit()) {
            return None;
        }
        let byte = |i| f64::from(u8::from_str_radix(&raw[i..i + 2], 16).unwrap()) / 255.;
        let (r, g, b) = (byte(0), byte(2), byte(4));
        let high = r.max(g).max(b);
        let delta = high - r.min(g).min(b);
        let sector = if delta == 0. {
            0.
        } else if r == high {
            (g - b) / delta
        } else if g == high {
            2. + (b - r) / delta
        } else {
            4. + (r - g) / delta
        };
        Some(Self {
            hue: (sector * 60.).rem_euclid(360.),
            saturation: if high > 0. { 100. * delta / high } else { 0. },
            brightness: 100. * high,
            opacity: if raw.len() == 8 { 100. * byte(6) } else { 100. },
        })
    }
    fn rgb(self) -> [u8; 3] {
        [5., 3., 1.].map(|offset| {
            let k = (offset + self.hue / 60.).rem_euclid(6.);
            let value = self.brightness / 100.
                * (1. - self.saturation / 100. * k.min(4. - k).clamp(0., 1.));
            (value * 255.).round() as u8
        })
    }
    pub fn hex(self) -> String {
        let [r, g, b] = self.rgb();
        let mut code = format!("#{r:02x}{g:02x}{b:02x}");
        let a = (self.opacity * 255. / 100.).round() as u8;
        if a != 255 {
            code.push_str(&format!("{a:02x}"));
        }
        code
    }
    fn paint(self) -> Color {
        tokens::fade(tokens::swatch(self.rgb()), self.opacity as f32)
    }
    fn channel(mut self, index: usize, value: f64) -> Self {
        match index {
            0 => self.hue = value,
            1 => self.saturation = value,
            2 => self.brightness = value,
            _ => self.opacity = value,
        }
        self
    }
    fn gradient(self, index: usize) -> LinearGradient {
        let base = if index == 0 {
            Self {
                hue: 0.,
                saturation: 100.,
                brightness: 100.,
                opacity: 100.,
            }
        } else {
            Self {
                opacity: 100.,
                ..self
            }
        };
        let mut fill = LinearGradient::new().angle(270.);
        if index == 0 {
            for step in 0..=6 {
                fill = fill.stop((
                    base.channel(index, f64::from(step) * 60.).paint(),
                    100. * step as f32 / 6.,
                ));
            }
        } else {
            fill = fill
                .stop((base.channel(index, 0.).paint(), 0.))
                .stop((base.channel(index, 100.).paint(), 100.));
        }
        fill
    }
}
fn palette() -> Vec<(&'static str, Hsva)> {
    let mut values = vec![];
    for (label, hue) in [
        ("빨강", 0.),
        ("주황", 30.),
        ("노랑", 50.),
        ("초록", 135.),
        ("청록", 175.),
        ("파랑", 215.),
        ("보라", 265.),
        ("분홍", 325.),
    ] {
        values.push((
            label,
            Hsva {
                hue,
                saturation: 80.,
                brightness: 90.,
                opacity: 100.,
            },
        ));
    }
    for (label, brightness) in [
        ("검정", 0.),
        ("진회색", 35.),
        ("연회색", 75.),
        ("흰색", 100.),
    ] {
        values.push((
            label,
            Hsva {
                hue: 0.,
                saturation: 0.,
                brightness,
                opacity: 100.,
            },
        ));
    }
    values
}
#[derive(PartialEq)]
struct Swatch {
    label: &'static str,
    color: Hsva,
    selected: bool,
    enabled: bool,
    pick: EventHandler<Hsva>,
}
impl Component for Swatch {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let on = self.selected;
        let color = self.color;
        let view = slot(rect(), "color-swatch")
            .center()
            .width(Size::fill())
            .height(Size::px(t.control.default))
            .corner_radius(t.radius.control)
            .border(hairline(t.color.border))
            .background(color.paint())
            .a11y_builder(move |n| n.set_toggled(on.into()))
            .maybe(on, |r| {
                r.child(
                    rect()
                        .background(t.color.background)
                        .corner_radius(t.radius.full)
                        .child(icon(Icon::Check, t.control.icon, t.color.foreground)),
                )
            });
        let mut press = Press::new(
            id,
            Role::Button,
            format!("{} {}", self.label, color.hex()),
            t.radius.control,
        );
        press.enabled = self.enabled;
        let pick = self.pick.clone();
        press
            .use_control(view, move || pick.call(color))
            .width(Size::flex(1.))
    }
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&self.label)
    }
}
/// value에는 유효한 색만 기록한다. HEX 편집 중에는 이전 값을 보관하고 Esc로 복구한다.
#[derive(Clone, PartialEq)]
pub struct ColorPicker {
    pub label: String,
    pub value: State<String>,
    pub enabled: bool,
    pub on_change: Option<EventHandler<String>>,
}
impl Component for ColorPicker {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut value = self.value;
        let start = value.peek().clone();
        let mut draft = use_state(move || start);
        let mut exact = use_state(|| None::<Hsva>);
        let parsed = Hsva::parse(&draft.read());
        let current = exact()
            .filter(|v| Some(v.hex()) == parsed.map(Hsva::hex))
            .or(parsed)
            .unwrap_or_else(|| palette()[5].1);
        let cb = self.on_change.clone();
        let edited = cb.clone();
        use_side_effect_with_deps(&value.read().clone(), move |canonical| {
            draft.set_if_modified(canonical.clone())
        });
        use_side_effect_with_deps(&draft.read().clone(), move |s| {
            if let Some(color) = Hsva::parse(s) {
                let canonical = color.hex();
                if !value.peek().eq_ignore_ascii_case(&canonical) {
                    value.set(canonical.clone());
                    if let Some(cb) = &edited {
                        cb.call(canonical);
                    }
                }
            }
        });
        let pick = EventHandler::new(move |color: Hsva| {
            exact.set(Some(color));
            draft.set(color.hex());
            if *value.peek() != color.hex() {
                value.set(color.hex());
                if let Some(cb) = &cb {
                    cb.call(color.hex());
                }
            }
        });
        let mut input =
            InputGroup::new(draft, format!("{} HEX", self.label)).on_key(move |key: KeyInput| {
                if key.key == Key::Named(NamedKey::Escape) {
                    draft.set(value.peek().clone());
                    KeyPass::Stop
                } else {
                    KeyPass::Pass
                }
            });
        input.enabled = self.enabled;
        input.invalid = parsed.is_none();
        let preview = rect()
            .background(if parsed.is_some() {
                current.paint()
            } else {
                t.color.muted
            })
            .width(Size::px(t.control.default))
            .height(Size::px(t.control.default))
            .border(hairline(t.color.input_strong))
            .corner_radius(t.radius.control);
        let mut root = slot(stack(), "color-picker")
            .a11y_role(Role::Group)
            .a11y_alt(self.label.clone())
            .child(title(t, self.label.clone()))
            .child(
                row()
                    .width(Size::fill())
                    .child(preview)
                    .child(rect().width(Size::flex(1.)).child(input)),
            )
            .maybe(parsed.is_none(), |r| {
                r.child(field_error(t, "HEX 색상을 확인하세요."))
            });
        for swatches in palette().chunks(6) {
            let mut chips = row().width(Size::fill());
            for &(label, color) in swatches {
                chips = chips.child(Swatch {
                    label,
                    color,
                    selected: parsed.is_some_and(|v| v.hex() == color.hex()),
                    enabled: self.enabled,
                    pick: pick.clone(),
                });
            }
            root = root.child(chips);
        }
        for (i, (name, n, max)) in [
            ("색조", current.hue, 360.),
            ("채도", current.saturation, 100.),
            ("명도", current.brightness, 100.),
            ("불투명도", current.opacity, 100.),
        ]
        .into_iter()
        .enumerate()
        {
            let set = pick.clone();
            let mut slider = Slider::single(format!("{} {name}", self.label), n, move |v| {
                set.call(current.channel(i, v))
            });
            slider.scale.max = max;
            slider.enabled = self.enabled;
            slider.gradient = Some(current.gradient(i));
            let unit = if i == 0 { "°" } else { "%" };
            root = root.child(
                row()
                    .width(Size::fill())
                    .child(hint(t, name).width(Size::px(space(14.))))
                    .child(rect().width(Size::flex(1.)).child(slider))
                    .child(title(t, format!("{n:.0}{unit}")).width(Size::px(space(12.)))),
            );
        }
        root
    }
}
#[derive(PartialEq)]
struct NumberSample(bool);
impl Component for NumberSample {
    fn render(&self) -> impl IntoElement {
        let color = use_state(|| palette()[5].1.hex());
        let mut range = use_state(|| vec![20., 80.]);
        let mut progress = use_state(|| 60.);
        if self.0 {
            return ColorPicker {
                label: "행사 표시 색상".into(),
                value: color,
                enabled: true,
                on_change: None,
            }
            .into_element();
        }
        let mut disabled = Slider::single("우선순위 (비활성)", 40., |_| {});
        disabled.enabled = false;
        stack()
            .max_width(Size::px(space(80.)))
            .spacing(space(6.))
            .child(Slider::single("검토 진행률", progress(), move |v| {
                progress.set(v)
            }))
            .child(Slider {
                labels: vec!["기간 시작".into(), "기간 끝".into()],
                values: range.read().clone(),
                scale: Scale {
                    gap_steps: 1,
                    ..Scale::default()
                },
                enabled: true,
                vertical: false,
                gradient: None,
                on_change: EventHandler::new(move |next| range.set(next)),
                on_commit: None,
            })
            .child(disabled)
            .into_element()
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    match item {
        "slider" => Some(NumberSample(false).into_element()),
        "color-picker" => Some(NumberSample(true).into_element()),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn alpha_roundtrip_with_equal_channels_and_non_ascii() {
        for hex in [
            "#000000",
            "#ffffff",
            "#ff2d4595",
            "#01ed8c00",
            "#808080",
            "#808080fe",
        ] {
            assert_eq!(Hsva::parse(hex).unwrap().hex(), hex);
        }
        for bad in ["#ffffffz", "%123456", "#ff가a", "#123", "#aaaaaaa"] {
            assert!(Hsva::parse(bad).is_none());
        }
        assert_eq!(Hsva::parse("#FFCCAAff").unwrap().hex(), "#ffccaa");
    }
    #[test]
    fn clamp_snap_and_leave_a_gap() {
        let s = Scale {
            min: 10.,
            max: 60.,
            step: 5.,
            gap_steps: 2,
        };
        assert_eq!(s.move_thumb(&[15., 35.], 0, 40.), [25., 35.]);
        assert_eq!(s.move_thumb(&[15., 35.], 1, 7.), [15., 25.]);
        assert_eq!(s.move_thumb(&[15., 35.], 0, 22.), [20., 35.]);
        assert_eq!(s.key(15., &Key::Named(NamedKey::Home)), Some(10.));
    }
}
