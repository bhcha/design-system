//! 붙여넣기 전용 자격 증명과 한 개의 접근성 입력으로 작동하는 인증 코드.
use super::*;
use freya::clipboard::Clipboard;
use std::{cell::RefCell, rc::Rc};

/// 비밀은 그리기 경로와 접근성의 값에 절대 전달하지 않는다.
/// 핸들을 복제해도 문자열은 복사되지 않으며 take는 한 번만 값을 반환한다.
#[derive(Clone)]
pub struct SecretHandle {
    value: Rc<RefCell<String>>,
    len: State<usize>,
    message: State<&'static str>,
    id: AccessibilityId,
}
impl PartialEq for SecretHandle {
    fn eq(&self, other: &Self) -> bool {
        self.id == other.id
    }
}
impl SecretHandle {
    pub fn take(&self) -> String {
        let value = self.value.take();
        let mut len = self.len;
        len.set_if_modified(0);
        let mut message = self.message;
        message.set_if_modified("");
        value
    }
    pub fn clear(&self) {
        drop(self.take());
    }
    pub fn focus(&self) {
        self.id.request_focus();
    }
    fn paste(&self, raw: String) {
        let clean = raw.replace(['\r', '\n'], "");
        let mut message = self.message;
        if clean.is_empty() {
            message.set("붙여넣을 글자가 없습니다.");
            return;
        }
        let mut len = self.len;
        len.set(clean.encode_utf16().count());
        self.value.replace(clean);
        message.set_if_modified("");
    }
}
pub fn use_secret() -> SecretHandle {
    SecretHandle {
        value: use_hook(|| Rc::new(RefCell::new(String::new()))),
        len: use_state(|| 0),
        message: use_state(|| ""),
        id: use_a11y(),
    }
}
#[derive(Clone, PartialEq)]
pub struct SecretInput {
    pub handle: SecretHandle,
    pub label: String,
    pub placeholder: String,
    pub enabled: bool,
    pub notice: String,
    pub error: Option<String>,
    pub on_filled_change: Option<EventHandler<bool>>,
}
impl SecretInput {
    pub fn new(handle: SecretHandle, label: impl Into<String>) -> Self {
        Self {
            handle,
            label: label.into(),
            placeholder: "붙여넣기".into(),
            enabled: true,
            notice:
                "붙여넣기로만 넣을 수 있습니다. 값은 보관하지 않고, 제출하면 이 칸에서 지웁니다."
                    .into(),
            error: None,
            on_filled_change: None,
        }
    }
}
fn is_paste(e: &KeyboardEventData) -> bool {
    e.modifiers.intersects(Modifiers::META | Modifiers::CONTROL)
        && matches!(&e.key,Key::Character(s) if s.eq_ignore_ascii_case("v"))
        || e.modifiers.contains(Modifiers::SHIFT) && e.key == Key::Named(NamedKey::Insert)
}
impl Component for SecretInput {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let handle = self.handle.clone();
        let id = handle.id;
        let len = *handle.len.read();
        let mut message = handle.message;
        let focus = use_focus(id);
        let enabled = self.enabled;
        let on_change = self.on_filled_change.clone();
        let mut previous = use_state(|| false);
        use_side_effect_with_deps(&(len != 0), move |filled| {
            if *previous.peek() != *filled {
                previous.set(*filled);
                if let Some(cb) = &on_change {
                    cb.call(*filled);
                }
            }
        });
        use_side_effect_with_deps(&focus().is_focused(), move |active| {
            if !active {
                message.set_if_modified("");
            }
        });
        let mut cleanup = handle.clone();
        use_drop(move || {
            cleanup.value.take();
            if let Some(mut len) = cleanup.len.try_write() {
                *len = 0;
            }
            if let Some(mut message) = cleanup.message.try_write() {
                *message = "";
            }
        });
        let status = if !message().is_empty() {
            message().to_owned()
        } else if len != 0 {
            format!("붙여넣음 · {len}자")
        } else {
            String::new()
        };
        let invalid = self.error.is_some();
        let description = format!(
            "{} {} {}",
            self.error.as_deref().unwrap_or(""),
            self.notice,
            status
        );
        let control = slot(row(), "secret-input-control")
            .width(Size::fill())
            .height(Size::px(t.control.default))
            .padding(Gaps::new_symmetric(0., t.pick(space(4.), space(3.))))
            .background(if enabled {
                t.color.background
            } else {
                t.color.muted
            })
            .border(hairline(if invalid {
                t.color.destructive
            } else {
                t.color.input_strong
            }))
            .corner_radius(t.radius.control)
            .a11y_role(Role::PasswordInput)
            .a11y_id(id)
            .a11y_enabled(enabled)
            .a11y_focusable(enabled)
            .a11y_alt(self.label.clone())
            .a11y_builder(move |node| {
                node.set_description(description.clone());
                if invalid {
                    node.set_invalid(Invalid::True);
                }
            })
            .child(
                text(
                    t,
                    Step::Base,
                    Weight::Normal,
                    if len == 0 {
                        t.color.muted_foreground
                    } else {
                        t.color.foreground
                    },
                    if len == 0 {
                        self.placeholder.clone()
                    } else {
                        "•".repeat(len.min(24))
                    },
                )
                .max_lines(1)
                .a11y_builder(|n| n.set_hidden()),
            )
            .maybe(enabled, |r| {
                r.on_pointer_down(move |_| id.request_focus()).on_key_down(
                    move |e: Event<KeyboardEventData>| {
                        if is_paste(e.data()) {
                            handle.paste(Clipboard::get().unwrap_or_default());
                        } else if matches!(
                            e.key,
                            Key::Named(NamedKey::Backspace | NamedKey::Delete)
                        ) {
                            handle.clear();
                        } else if matches!(e.key, Key::Character(_))
                            && !e.modifiers.intersects(Modifiers::CONTROL | Modifiers::META)
                        {
                            message.set_if_modified("직접 입력할 수 없습니다. 붙여넣어 주세요.");
                        } else {
                            return;
                        }
                        e.prevent_default();
                        e.stop_propagation();
                    },
                )
            });
        let input = focus_ring(
            shows_ring(focus(), true),
            t.radius.control,
            in_group(control, use_focus_group()),
        )
        .width(Size::fill())
        .tab_stop(id, enabled);
        slot(stack(), "secret-input")
            .child(field_label(t, self.label.clone(), enabled.then_some(id)))
            .child(input)
            .maybe_child(self.error.clone().map(|s| field_error(t, s)))
            .child(field_description(t, self.notice.clone()))
            .child(
                hint(t, status)
                    .a11y_role(Role::Status)
                    .a11y_builder(|n| n.set_live(accesskit::Live::Polite)),
            )
    }
}

#[derive(Clone, PartialEq)]
pub struct InputOtp {
    pub value: State<String>,
    pub label: String,
    pub max_length: usize,
    pub group_size: usize,
    pub enabled: bool,
    pub invalid: bool,
    pub on_complete: Option<EventHandler<String>>,
}
fn insert_digits(s: &str, at: usize, raw: &str, max: usize) -> (String, usize) {
    let mut buffer = s
        .bytes()
        .filter(u8::is_ascii_digit)
        .take(max)
        .collect::<Vec<_>>();
    let mut cursor = at.min(buffer.len());
    for byte in raw.bytes().filter(u8::is_ascii_digit) {
        if cursor >= max {
            break;
        }
        if cursor == buffer.len() {
            buffer.push(byte);
        } else {
            buffer[cursor] = byte;
        }
        cursor += 1;
    }
    (String::from_utf8(buffer).expect("ASCII digits"), cursor)
}
fn otp_separator(t: &'static Theme) -> Rect {
    slot(rect(), "input-otp-separator")
        .width(Size::px(space(3.)))
        .height(Size::px(line::QUOTE))
        .background(t.color.muted_foreground)
        .a11y_role(Role::Splitter)
}
fn otp_slot(
    t: &'static Theme,
    ch: char,
    active: bool,
    invalid: bool,
    enabled: bool,
    first: bool,
    last: bool,
) -> Rect {
    let l = if first { t.radius.control } else { 0. };
    let r = if last { t.radius.control } else { 0. };
    let stroke = if invalid {
        t.color.destructive
    } else if active {
        t.color.ring
    } else {
        t.color.input_strong
    };
    let ink = if enabled {
        t.color.foreground
    } else {
        t.color.mute
    };
    slot(rect(), "input-otp-slot")
        .width(Size::px(t.control.lg))
        .height(Size::px(t.control.lg))
        .center()
        .corner_radius((l, r, r, l))
        .background(if enabled {
            t.color.background
        } else {
            t.color.muted
        })
        .border(Border::new().fill(stroke).width(if active {
            t.focus.width
        } else {
            line::HAIRLINE
        }))
        .child(
            text(t, Step::Base, Weight::Normal, ink, ch.to_string())
                .a11y_builder(|n| n.set_hidden()),
        )
}
impl Component for InputOtp {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let id = use_a11y();
        let focus = use_focus(id);
        let max = self.max_length;
        let enabled = self.enabled && max > 0;
        let group_size = if self.group_size == 0 {
            max.max(1)
        } else {
            self.group_size
        };
        let mut value = self.value;
        let initial = value.read().clone().len();
        let mut cursor = use_state(move || initial);
        let code = insert_digits("", 0, &value.read().clone(), max).0;
        let index = cursor().min(code.len()).min(max.saturating_sub(1));
        let mut root = slot(row(), "input-otp")
            .a11y_id(id)
            .a11y_role(Role::TextInput)
            .a11y_alt(self.label.clone())
            .a11y_focusable(enabled)
            .a11y_enabled(enabled);
        let chars = code.as_bytes();
        for start in (0..max).step_by(group_size) {
            if start > 0 {
                root = root.child(otp_separator(t));
            }
            let mut group = slot(rect().horizontal(), "input-otp-group");
            let end = (start + group_size).min(max);
            for i in start..end {
                let letter = chars.get(i).copied().unwrap_or(b' ') as char;
                let cell = otp_slot(
                    t,
                    letter,
                    focus().is_focused() && i == index,
                    self.invalid,
                    enabled,
                    i == start,
                    i + 1 == end,
                )
                .maybe(enabled, |r| {
                    r.on_pointer_down(move |_| {
                        cursor.set(i.min(value.peek().len()));
                        id.request_focus();
                    })
                });
                group = group.child(cell);
            }
            root = root.child(group);
        }
        let complete = self.on_complete.clone();
        let invalid = self.invalid;
        let root = root
            .a11y_builder(move |n| {
                n.set_value(code.clone());
                if invalid {
                    n.set_invalid(Invalid::True);
                }
            })
            .maybe(enabled, |r| {
                r.on_key_down(move |e: Event<KeyboardEventData>| {
                    let mut old = insert_digits("", 0, &value.peek(), max).0;
                    let at = (*cursor.peek()).min(old.len());
                    let (out, next) = if is_paste(e.data()) {
                        let paste = Clipboard::get().unwrap_or_default();
                        let digits = paste.bytes().filter(u8::is_ascii_digit).count();
                        if digits >= max {
                            insert_digits("", 0, &paste, max)
                        } else {
                            insert_digits(&old, at, &paste, max)
                        }
                    } else {
                        match &e.key {
                            Key::Named(NamedKey::ArrowLeft) => (old, at.saturating_sub(1)),
                            Key::Named(NamedKey::ArrowRight) => {
                                let n = (at + 1).min(old.len());
                                (old, n)
                            }
                            Key::Named(NamedKey::Home) => (old, 0),
                            Key::Named(NamedKey::End) => {
                                let n = old.len();
                                (old, n)
                            }
                            Key::Named(NamedKey::Backspace) if at > 0 => {
                                old.remove(at - 1);
                                (old, at - 1)
                            }
                            Key::Named(NamedKey::Delete) if at < old.len() => {
                                old.remove(at);
                                (old, at)
                            }
                            Key::Character(s)
                                if !e
                                    .modifiers
                                    .intersects(Modifiers::CONTROL | Modifiers::META) =>
                            {
                                insert_digits(&old, at, s, max)
                            }
                            _ => return,
                        }
                    };
                    e.stop_propagation();
                    e.prevent_default();
                    cursor.set(next);
                    if *value.peek() != out {
                        value.set(out.clone());
                        if out.len() == max
                            && let Some(done) = &complete
                        {
                            done.call(out);
                        }
                    }
                })
            });
        focus_ring(false, t.radius.control, in_group(root, use_focus_group())).tab_stop(id, enabled)
    }
}
#[derive(PartialEq)]
struct SecureSample(bool);
impl Component for SecureSample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let value = use_state(String::new);
        let disabled = use_state(String::new);
        let mut result = use_state(String::new);
        let handle = use_secret();
        if self.0 {
            let field = SecretInput::new(handle.clone(), "인증 키");
            return stack()
                .child(field)
                .child(small("입력 확인").on_press(move |_| {
                    result.set(
                        if handle.take().is_empty() {
                            "키를 붙여넣으세요."
                        } else {
                            "키를 받아 입력칸을 비웠습니다."
                        }
                        .to_string(),
                    );
                }))
                .child(hint(t, result.read().clone()))
                .into_element();
        }
        stack()
            .spacing(space(3.))
            .child(InputOtp {
                value,
                label: "인증 코드".into(),
                max_length: 6,
                group_size: 3,
                enabled: true,
                invalid: false,
                on_complete: Some(EventHandler::new(move |_| {
                    result.set("입력을 마쳤습니다.".to_string())
                })),
            })
            .child(InputOtp {
                value: disabled,
                label: "인증 코드 (비활성)".into(),
                max_length: 4,
                group_size: 4,
                enabled: false,
                invalid: false,
                on_complete: None,
            })
            .child(hint(t, result.read().clone()))
            .into_element()
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    match item {
        "secret-input" => Some(SecureSample(true).into_element()),
        "input-otp" => Some(SecureSample(false).into_element()),
        _ => None,
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn otp_limits_paste_and_overwrites_at_cursor() {
        assert_eq!(insert_digits("12", 2, "3-456 7", 6), ("123456".into(), 6));
        assert_eq!(insert_digits("1234", 1, "9", 4), ("1934".into(), 2));
        assert_eq!(insert_digits("가1", 99, "a２", 4), ("1".into(), 1));
    }
}
