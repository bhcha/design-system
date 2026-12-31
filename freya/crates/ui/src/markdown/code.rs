//! 코드 블록. 머리 줄(언어 이름, 복사 버튼)과 가로로 스크롤하는 몸이다.
use std::time::Duration;

use freya::{clipboard::Clipboard, prelude::*};
use tokens::{Step, Theme, space};

use super::MarkdownLabels;
use crate::{
    accesskit::{Live, Role},
    button::{Button, ButtonSize, ButtonVariant},
    icon::Icon,
    overlay::{in_group, use_focus_group},
    slot::slot,
    still::use_still,
    tab_order::{TabRegion, use_tab_stop},
    text::mono,
};

/// 복사 버튼이 결과를 보이는 시간. 원본 `copy-button.tsx`와 같다.
const COPIED: Duration = Duration::from_secs(2);
/// CSS의 `tab-size` 기본값.
const TAB: usize = 8;

#[derive(PartialEq)]
pub struct CodeBlock {
    pub language: String,
    pub text: String,
    pub labels: MarkdownLabels,
}

impl Component for CodeBlock {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let color = &theme.color;
        let labels = &self.labels;
        let (shown, name) = if self.language.is_empty() {
            (labels.code.to_string(), labels.code.to_string())
        } else {
            (
                self.language.clone(),
                format!("{} {}", self.language, labels.code),
            )
        };
        let head = rect()
            .width(Size::fill())
            .horizontal()
            .content(Content::Flex)
            .cross_align(Alignment::Center)
            .spacing(space(2.))
            .padding(Gaps::new(space(1.), space(1.), space(1.), space(3.)))
            .child(
                slot(
                    mono(theme, Step::Xs, color.charcoal, shown)
                        .max_lines(1)
                        .text_overflow(TextOverflow::Ellipsis),
                    "markdown-code-language",
                )
                .width(Size::flex(1.)),
            )
            .child(CopyButton {
                value: self.text.clone(),
                name: format!("{name} {}", labels.copy),
                labels: labels.clone(),
            });
        // 줄마다 따로 그린다. 글 상자는 폭을 넘으면 줄을 바꾸는데 한 줄짜리만 바꾸지 않게 할 수 있다.
        let lines = self.text.split('\n').map(|line| {
            let line = if line.is_empty() {
                " ".to_string()
            } else {
                expand_tabs(line)
            };
            mono(theme, Step::Sm, color.foreground, line)
                .max_lines(1)
                .into_element()
        });
        let body = rect()
            .a11y_role(Role::Code)
            .padding(Gaps::new(0., space(3.), space(3.), space(3.)))
            .children(lines);
        slot(rect(), "markdown-code")
            .width(Size::fill())
            .background(color.muted)
            .corner_radius(theme.pick(theme.radius.xl, theme.radius.control))
            .overflow(Overflow::Clip)
            .child(head)
            .child(SideScroll {
                slot: "markdown-code-scroll",
                name,
                inset_ring: true,
                child: body.into_element(),
            })
    }
}

/// 탭을 다음 여덟 칸 자리까지의 빈칸으로 바꾼다.
fn expand_tabs(line: &str) -> String {
    let mut out = String::with_capacity(line.len());
    let mut column = 0;
    for letter in line.chars() {
        if letter == '\t' {
            let width = TAB - column % TAB;
            out.extend(std::iter::repeat_n(' ', width));
            column += width;
        } else {
            out.push(letter);
            column += 1;
        }
    }
    out
}

/// 넘치면 가로로 스크롤하는 상자. Tab으로 닿고 좌우 화살표로 민다.
#[derive(PartialEq)]
pub struct SideScroll {
    pub slot: &'static str,
    pub name: String,
    /// 포커스 테두리를 상자 안쪽 끝에 붙여 그린다. 아니면 부르는 쪽이 그린다.
    pub inset_ring: bool,
    pub child: Element,
}

impl Component for SideScroll {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let id = use_a11y();
        let focus = use_focus(id);
        let mut scroll = use_scroll_controller(ScrollConfig::default);
        let still = use_still();
        let keyboard = focus() == Focus::Keyboard;
        let view = ScrollView::new_controlled(scroll)
            .direction(Direction::Horizontal)
            .height(Size::Inner)
            .show_scrollbar(!still)
            .child(TabRegion {
                id,
                child: self.child.clone(),
            });
        let scroller = slot(rect(), self.slot)
            .width(Size::fill())
            .a11y_id(id)
            .a11y_focusable(true)
            .a11y_role(AccessibilityRole::Group)
            .a11y_alt(self.name.clone())
            .on_pointer_down(move |_| id.request_focus())
            .on_key_down(move |event: Event<KeyboardEventData>| {
                let step = match event.key {
                    Key::Named(NamedKey::ArrowLeft) => space(10.),
                    Key::Named(NamedKey::ArrowRight) => -space(10.),
                    _ => return,
                };
                let x = scroll.position().x + step;
                scroll.scroll_to_x(x as i32);
                event.prevent_default();
                event.stop_propagation();
            })
            // 겹친 상자는 내용에 맞춰지는 부모에서 크기를 잘못 받는다. 상자의 안쪽 테두리로 그린다.
            .maybe(self.inset_ring && keyboard, |scroller| {
                scroller.border(
                    Border::new()
                        .fill(theme.color.ring)
                        .width(theme.focus.width),
                )
            })
            .child(view);
        let scroller = use_tab_stop(id, true).track(in_group(scroller, use_focus_group()));
        if self.inset_ring {
            scroller.into_element()
        } else {
            crate::focus_ring::focus_ring(keyboard, theme.radius.inner, scroller)
                .width(Size::fill())
                .into_element()
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Copy {
    Idle,
    Copied,
    Failed,
}

/// 복사 버튼. 결과를 2초 동안 이름과 낭독 영역으로 알린다. 원본 `copy-button.tsx`다.
#[derive(PartialEq)]
struct CopyButton {
    value: String,
    name: String,
    labels: MarkdownLabels,
}

impl Component for CopyButton {
    fn render(&self) -> impl IntoElement {
        let mut state = use_state(|| Copy::Idle);
        let value = self.value.clone();
        let result = match state() {
            Copy::Idle => None,
            Copy::Copied => Some(self.labels.copied.to_string()),
            Copy::Failed => Some(self.labels.failed.to_string()),
        };
        let icon = if state() == Copy::Copied {
            Icon::Check
        } else {
            Icon::Copy
        };
        let button = Button::new()
            .variant(ButtonVariant::Ghost)
            .size(ButtonSize::IconSm)
            .icon_start(icon)
            .a11y_label(result.clone().unwrap_or_else(|| self.name.clone()))
            .on_press(move |()| {
                state.set(match Clipboard::set(value.clone()) {
                    Ok(()) => Copy::Copied,
                    Err(_) => Copy::Failed,
                });
                spawn(async move {
                    timer(COPIED).await;
                    state.set(Copy::Idle);
                });
            });
        let live = rect()
            .position(Position::new_absolute())
            .interactive(false)
            .a11y_builder(|node| node.set_live(Live::Polite))
            .map(result, |live, result| live.a11y_alt(result));
        rect().child(button).child(live)
    }
}

#[cfg(test)]
mod tests {
    use super::expand_tabs;

    #[test]
    fn tabs_stop_every_eight() {
        assert_eq!(expand_tabs("\ta"), "        a");
        assert_eq!(expand_tabs("ab\tc"), "ab      c");
        assert_eq!(expand_tabs("12345678\t|"), "12345678        |");
    }
}
