//! 입력칸. 원본 `input.tsx`. 한 줄이다.
//!
//! 해부도: 껍데기(`input`: 면, 테두리, 포커스 테두리) → `TextArea`(한 줄).
//! 글, 조합, 선택은 `TextArea`가 맡는다. 여기에는 모양과 Enter만 있다.
use std::borrow::Cow;

use freya::prelude::*;
use tokens::{Step, Theme, fade, line};

use crate::{
    face::{Edge, face},
    focus_ring::{focus_ring, shows_ring},
    key::{KeyInput, KeyPass},
    slot::slot,
    text_area::TextArea,
};

const STEP: Step = Step::Base;

/// 면과 테두리의 색. 테두리는 면 위에 겹친다.
pub(crate) fn colors(theme: &Theme, enabled: bool, invalid: bool) -> (Color, Color) {
    let color = &theme.color;
    let fill = match (theme.is_dark(), enabled) {
        (false, true) => color.background,
        (false, false) => color.muted,
        (true, true) => theme.pick(fade(color.input, 30.), color.muted),
        (true, false) => theme.pick(fade(color.input, 80.), color.muted),
    };
    let edge = match (invalid, theme.is_dark()) {
        (false, _) => color.input_strong,
        (true, false) => color.destructive,
        (true, true) => fade(color.destructive, 50.),
    };
    (fill, edge)
}

/// 테두리를 제외한 입력칸의 좌우 여백.
pub(crate) fn inset(theme: &Theme) -> f32 {
    theme.pick(theme.space(4.), theme.space(3.))
}

#[derive(Clone, PartialEq)]
pub struct Input {
    value: State<String>,
    placeholder: Option<Cow<'static, str>>,
    enabled: bool,
    invalid: bool,
    label: Option<Cow<'static, str>>,
    a11y_id: Option<AccessibilityId>,
    on_submit: Option<EventHandler<String>>,
    key: DiffKey,
}

impl Input {
    /// `value`에는 조합 중인 글도 들어간다. 폭은 부모를 채운다.
    pub fn new(value: State<String>) -> Self {
        Self {
            value,
            placeholder: None,
            enabled: true,
            invalid: false,
            label: None,
            a11y_id: None,
            on_submit: None,
            key: DiffKey::None,
        }
    }

    pub fn placeholder(mut self, placeholder: impl Into<Cow<'static, str>>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }

    /// 값이 잘못되었다. 테두리와 접근성 상태만 바뀌고 글자 색은 그대로다.
    pub fn invalid(mut self, invalid: bool) -> Self {
        self.invalid = invalid;
        self
    }

    /// 접근성 이름.
    pub fn label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// 밖에서 포커스를 줄 때 쓴다.
    pub fn a11y_id(mut self, id: AccessibilityId) -> Self {
        self.a11y_id = Some(id);
        self
    }

    /// Enter를 누르면 값 그대로 부른다. 조합을 끝내는 Enter에는 부르지 않는다.
    pub fn on_submit(mut self, on_submit: impl Into<EventHandler<String>>) -> Self {
        self.on_submit = Some(on_submit.into());
        self
    }
}

impl KeyExt for Input {
    fn key_mut(&mut self) -> &mut DiffKey {
        &mut self.key
    }
}

impl Component for Input {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let own = use_a11y();
        let id = self.a11y_id.unwrap_or(own);
        let focus = use_focus(id);
        let value = self.value;

        let on_submit = self.on_submit.clone();
        let on_key = move |key: KeyInput| {
            // 브라우저의 폼처럼 Ctrl, Alt, Meta를 함께 누른 Enter는 보내지 않는다. Shift는 가리지 않는다.
            let command = Modifiers::CONTROL | Modifiers::ALT | Modifiers::META;
            let submits = key.key == Key::Named(NamedKey::Enter) && !key.composing;
            if !submits || key.modifiers.intersects(command) {
                return KeyPass::Pass;
            }
            // 앱이 콜백 안에서 값을 바꿀 수 있어 빌린 채로 부르지 않는다.
            let text = value.peek().clone();
            if let Some(on_submit) = &on_submit {
                on_submit.call(text);
            }
            KeyPass::Stop
        };

        // 글을 상자 가운데에 두고 남는 높이도 글 칸이 받는다. 껍데기의 어디를 눌러도 커서가 놓인다.
        let inside = theme.control.default - line::HAIRLINE - line::HAIRLINE;
        let above = (inside - f32::from(theme.text.get(STEP).line)) / 2.;
        let area = TextArea::new(value)
            .step(STEP)
            .a11y_id(id)
            .enabled(self.enabled)
            .invalid(self.invalid)
            .placeholder(self.placeholder.clone().unwrap_or_default())
            .padding(Gaps::new_symmetric(above, inset(theme)))
            .on_key(on_key);
        let area = match &self.label {
            Some(label) => area.label(label.clone()),
            None => area,
        };

        let (fill, edge) = colors(theme, self.enabled, self.invalid);
        let radius = theme.radius.control;
        let shell = slot(
            face(
                fill,
                Edge::Over(edge),
                radius,
                rect().expanded().child(area),
            ),
            "input",
        )
        .width(Size::fill())
        .height(Size::px(theme.control.default));
        focus_ring(shows_ring(focus(), true), radius, shell).width(Size::fill())
    }

    fn render_key(&self) -> DiffKey {
        self.key.clone().or(self.default_key())
    }
}
