//! 자식이 사용할 테마를 부분 트리에만 제공한다. 다른 창의 전역 토큰은 바꾸지 않는다.
use freya::prelude::*;
use tokens::{Mode, Theme, Tone as Palette, compact, theme};

#[derive(Clone, Copy, PartialEq)]
pub enum Density {
    Default,
    Compact { fine_pointer: bool },
}
#[derive(Clone, PartialEq)]
pub struct ThemeScope {
    tone: Option<Palette>,
    mode: Option<Mode>,
    density: Option<Density>,
    children: Vec<Element>,
}

pub struct Tone;
impl Tone {
    pub fn app() -> ThemeScope {
        ThemeScope::default().tone(Palette::App)
    }
}

impl Default for ThemeScope {
    fn default() -> Self {
        Self {
            tone: None,
            mode: None,
            density: None,
            children: vec![],
        }
    }
}
impl ThemeScope {
    pub fn new(mode: Mode) -> Self {
        Self {
            mode: Some(mode),
            ..Self::default()
        }
    }
    pub fn tone(mut self, tone: Palette) -> Self {
        self.tone = Some(tone);
        self
    }
    pub fn density(mut self, value: Density) -> Self {
        self.density = Some(value);
        self
    }
}
impl ChildrenExt for ThemeScope {
    fn children_mut(&mut self) -> &mut Vec<Element> {
        &mut self.children
    }
}
impl Component for ThemeScope {
    fn render(&self) -> impl IntoElement {
        let parent =
            use_try_consume::<&'static Theme>().unwrap_or(theme(Palette::Base, Mode::Light));
        let t = theme(
            self.tone.unwrap_or(parent.tone),
            self.mode.unwrap_or(parent.mode),
        );
        let width = Platform::get().current_window().root_size.read().width;
        let scope = match self.density {
            Some(Density::Compact { fine_pointer }) => compact(t, width, fine_pointer),
            Some(Density::Default) => t,
            None if parent.space(1.) != tokens::space(1.) => compact(t, width, true),
            None => t,
        };
        ScopeBody(scope, self.children.clone())
    }
}
#[derive(PartialEq)]
struct ScopeBody(&'static Theme, Vec<Element>);
impl Component for ScopeBody {
    fn render(&self) -> impl IntoElement {
        use_provide_context(|| self.0);
        rect()
            .width(Size::fill())
            .background(self.0.color.background)
            .children(self.1.clone())
    }
    fn render_key(&self) -> DiffKey {
        DiffKey::from(&(
            self.0.is_app(),
            self.0.is_dark(),
            self.0.space(1.).to_bits(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn compact_is_local_to_wide_fine_pointer() {
        let base = theme(Palette::Base, Mode::Light);
        let small = compact(base, 1024., true);
        assert!(small.space(2.) < base.space(2.));
        assert!(small.control.default < base.control.default);
        assert_eq!(compact(base, 720., true), base);
        assert_eq!(compact(base, 1024., false), base);
        let app = theme(Palette::App, Mode::Light);
        assert_eq!(compact(app, 1024., true), app);
    }
}
