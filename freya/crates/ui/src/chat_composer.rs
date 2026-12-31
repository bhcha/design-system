//! 채팅 입력칸. 원본 `chat-composer.tsx`.
//!
//! 해부도: `chat-composer` → 껍데기(`input-group`) → 맥락 이름표와 첨부, 글 칸, 동작들과 버튼 하나.
//! 행이 없으면 목록을 그리지 않는다. 끌기 표시는 껍데기 위에만 놓인다.
//! 키보드·ARIA: 삭제 요청이 목록에 반영되면 다음 버튼이나 글 칸으로 이동하고 상태를 알린다.
//! 버튼은 보내기와 중지를 오간다. 같은 요소가 이름만 바꾼다. 낭독 영역(`chat-composer-status`)은 보이지 않는다.
//!
//! 값과 응답 상태와 실제 전송은 앱이 갖는다. 여기서는 키와 누름을 걸러 콜백을 부른다.
//! 판단은 Freya와 무관한 함수 셋(`sendability`, `key_action`, `submit_button`)이 한다.
use std::{borrow::Cow, cell::RefCell, rc::Rc};

use freya::prelude::*;
use tokens::{Step, Theme, Weight, fade, line, space};

use crate::{
    accesskit::Live,
    button::{Button, ButtonSize, ButtonVariant, RoundActions},
    face::{Edge, face},
    focus_ring::{focus_ring, shows_ring},
    forms::{Orientation, RovingFocus},
    icon::{Icon, icon},
    key::{KeyInput, KeyPass},
    slot::slot,
    text::text,
    text_area::TextArea,
};

/// 응답 상태.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ComposerStatus {
    #[default]
    Idle,
    /// 응답을 받는 중. `on_stop`이 있으면 버튼이 중지가 된다.
    Responding,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ComposerLayout {
    /// 글 칸 아래에 동작들과 버튼 줄.
    #[default]
    Stacked,
    /// 동작들, 글 칸, 아이콘 버튼이 한 줄. 좁은 자리에 쓴다.
    Inline,
}

/// Inline에서만 보내기 버튼을 껍데기 밖에 글자로 표시할 수 있다.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum ComposerSubmitDisplay {
    #[default]
    Icon,
    Label,
}

#[derive(Clone, PartialEq)]
pub struct ComposerAttachment {
    pub id: String,
    pub name: String,
    pub meta: Option<String>,
    pub media: Option<Element>,
    pub tile: bool,
    pub invalid: bool,
    pub invalid_reason: Option<String>,
}
impl ComposerAttachment {
    pub fn new(id: impl Into<String>, name: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
            meta: None,
            media: None,
            tile: false,
            invalid: false,
            invalid_reason: None,
        }
    }
    pub fn media(mut self, media: impl IntoElement, tile: bool) -> Self {
        self.media = Some(media.into_element());
        self.tile = tile;
        self
    }
    pub fn is_tile(&self) -> bool {
        self.tile && self.media.is_some() && !self.invalid
    }
    fn reason<'a>(&'a self, labels: &'a ComposerItemLabels) -> Option<&'a str> {
        self.invalid.then(|| {
            self.invalid_reason
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or(labels.invalid_attachment.as_ref())
        })
    }
    fn label(&self) -> String {
        match self.meta.as_ref().filter(|m| !m.is_empty()) {
            Some(meta) => format!("{}, {meta}", self.name),
            None => self.name.clone(),
        }
    }
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ComposerContextTag {
    pub id: String,
    pub label: String,
}
impl ComposerContextTag {
    pub fn new(id: impl Into<String>, label: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
        }
    }
}

/// 기존 ComposerLabels를 직접 만드는 앱도 필드를 추가할 필요가 없다.
#[derive(Clone, Debug, PartialEq)]
pub struct ComposerItemLabels {
    pub attachments: Cow<'static, str>,
    pub remove: Cow<'static, str>,
    pub removed: Cow<'static, str>,
    pub invalid_attachment: Cow<'static, str>,
    pub context_tags: Cow<'static, str>,
    pub remove_context_tag: Cow<'static, str>,
    pub context_tag_removed: Cow<'static, str>,
    pub drop_active: Cow<'static, str>,
}
impl Default for ComposerItemLabels {
    fn default() -> Self {
        Self {
            attachments: "첨부".into(),
            remove: "첨부 삭제".into(),
            removed: "첨부 삭제됨".into(),
            invalid_attachment: "보낼 수 없는 첨부".into(),
            context_tags: "맥락".into(),
            remove_context_tag: "맥락 삭제".into(),
            context_tag_removed: "맥락 삭제됨".into(),
            drop_active: "파일을 놓아 첨부할 수 있습니다".into(),
        }
    }
}

/// 보이거나 낭독하는 글.
#[derive(Clone, Debug, PartialEq)]
pub struct ComposerLabels {
    pub send: Cow<'static, str>,
    pub stop: Cow<'static, str>,
    pub to_stop: Cow<'static, str>,
    pub to_send: Cow<'static, str>,
    pub blocked: Cow<'static, str>,
}

impl Default for ComposerLabels {
    fn default() -> Self {
        Self {
            send: "보내기".into(),
            stop: "중지".into(),
            to_stop: "보내기 버튼이 중지로 바뀌었습니다".into(),
            to_send: "중지 버튼이 보내기로 바뀌었습니다".into(),
            blocked: "응답이 끝나면 보낼 수 있습니다".into(),
        }
    }
}

/// 지금 보낼 수 있는가와 그 까닭.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Sendability {
    Disabled,
    Empty,
    AppBlocked,
    Responding,
    Ok,
}

/// 앞의 까닭이 이긴다. `value`에는 조합 중인 글도 들어 있다.
fn sendability(
    value: &str,
    status: ComposerStatus,
    disabled: bool,
    send_blocked: bool,
    has_sendable_attachment: bool,
) -> Sendability {
    if disabled {
        Sendability::Disabled
    } else if value.trim().is_empty() && !has_sendable_attachment {
        Sendability::Empty
    } else if send_blocked {
        Sendability::AppBlocked
    } else if status == ComposerStatus::Responding {
        Sendability::Responding
    } else {
        Sendability::Ok
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum KeyAction {
    /// 손대지 않는다. 글 칸이 정한다.
    Pass,
    /// 삼킨다. 줄도 바꾸지 않는다.
    Swallow,
    /// 삼키고 지금은 보낼 수 없다고 알린다.
    Blocked,
    Send,
}

fn key_action(key: &KeyInput, sendability: Sendability) -> KeyAction {
    let modified = key
        .modifiers
        .intersects(Modifiers::SHIFT | Modifiers::ALT | Modifiers::CONTROL | Modifiers::META);
    if key.key != Key::Named(NamedKey::Enter) || key.composing || modified {
        return KeyAction::Pass;
    }
    match sendability {
        _ if key.repeat => KeyAction::Swallow,
        Sendability::Ok => KeyAction::Send,
        Sendability::Responding => KeyAction::Blocked,
        _ => KeyAction::Swallow,
    }
}

/// 버튼의 뜻.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Mode {
    Send,
    Stop,
}

/// 버튼의 뜻과 막혔는지.
fn submit_button(status: ComposerStatus, has_stop: bool, sendability: Sendability) -> (Mode, bool) {
    if status == ComposerStatus::Responding && has_stop {
        (Mode::Stop, false)
    } else {
        (Mode::Send, sendability != Sendability::Ok)
    }
}

/// 실제로 동작한 누름. `clicks`는 몇 번째 연속 누름인지이고 키보드는 0이다.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Press {
    mode: Mode,
    clicks: u8,
}

/// 연속 누름에서 뜻이 바뀐 바로 다음 누름을 버린다. 참이면 동작한다.
/// 보내기를 두 번 눌렀을 때 보내자마자 중지하지 않게 한다. 원본의 `chatComposerPressGuard`다.
fn press_guard(previous: Option<Press>, press: Press) -> bool {
    !previous.is_some_and(|previous| {
        press.clicks > 1 && press.clicks == previous.clicks + 1 && press.mode != previous.mode
    })
}

#[derive(Clone, PartialEq)]
pub struct ChatComposer {
    value: State<String>,
    label: Cow<'static, str>,
    placeholder: Option<Cow<'static, str>>,
    status: ComposerStatus,
    disabled: bool,
    send_blocked: bool,
    layout: ComposerLayout,
    submit_display: ComposerSubmitDisplay,
    attachments: Vec<ComposerAttachment>,
    context_tags: Vec<ComposerContextTag>,
    on_remove_attachment: Option<EventHandler<String>>,
    on_remove_context_tag: Option<EventHandler<String>>,
    allow_attachment_only: bool,
    drop_active: bool,
    item_labels: ComposerItemLabels,
    on_submit: Option<EventHandler<String>>,
    on_stop: Option<EventHandler<()>>,
    actions: Vec<Element>,
    labels: ComposerLabels,
}

impl ChatComposer {
    /// `value`에는 조합 중인 글도 들어간다.
    pub fn new(value: State<String>) -> Self {
        Self {
            value,
            label: Cow::default(),
            placeholder: None,
            status: ComposerStatus::default(),
            disabled: false,
            send_blocked: false,
            layout: ComposerLayout::default(),
            submit_display: ComposerSubmitDisplay::default(),
            attachments: vec![],
            context_tags: vec![],
            on_remove_attachment: None,
            on_remove_context_tag: None,
            allow_attachment_only: false,
            drop_active: false,
            item_labels: ComposerItemLabels::default(),
            on_submit: None,
            on_stop: None,
            actions: Vec::new(),
            labels: ComposerLabels::default(),
        }
    }

    /// 글 칸의 접근성 이름. 예: "메시지 입력"
    pub fn label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.label = label.into();
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<Cow<'static, str>>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn status(mut self, status: ComposerStatus) -> Self {
        self.status = status;
        self
    }

    pub fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// 앱이 보내기만 막는다. 글은 그대로 쓸 수 있고 중지는 막지 않는다.
    pub fn send_blocked(mut self, send_blocked: bool) -> Self {
        self.send_blocked = send_blocked;
        self
    }

    pub fn layout(mut self, layout: ComposerLayout) -> Self {
        self.layout = layout;
        self
    }

    pub fn submit_display(mut self, display: ComposerSubmitDisplay) -> Self {
        self.submit_display = display;
        self
    }
    /// 고유한 id를 쓴다. 실제 첨부 및 전송, 거부한 첨부의 전송 차단은 앱이 정한다.
    pub fn attachments(mut self, items: impl IntoIterator<Item = ComposerAttachment>) -> Self {
        self.attachments = items.into_iter().collect();
        self
    }
    pub fn context_tags(mut self, items: impl IntoIterator<Item = ComposerContextTag>) -> Self {
        self.context_tags = items.into_iter().collect();
        self
    }
    pub fn on_remove_attachment(mut self, remove: impl Into<EventHandler<String>>) -> Self {
        self.on_remove_attachment = Some(remove.into());
        self
    }
    pub fn on_remove_context_tag(mut self, remove: impl Into<EventHandler<String>>) -> Self {
        self.on_remove_context_tag = Some(remove.into());
        self
    }
    pub fn allow_attachment_only(mut self, allow: bool) -> Self {
        self.allow_attachment_only = allow;
        self
    }
    /// 파일 끌기 이벤트를 받은 앱이 표시 여부만 넘긴다.
    pub fn drop_active(mut self, active: bool) -> Self {
        self.drop_active = active;
        self
    }
    pub fn item_labels(mut self, labels: ComposerItemLabels) -> Self {
        self.item_labels = labels;
        self
    }

    /// 보낼 때 한 번. 값은 다듬지 않은 그대로다. 비우는 일은 앱이 한다.
    pub fn on_submit(mut self, on_submit: impl Into<EventHandler<String>>) -> Self {
        self.on_submit = Some(on_submit.into());
        self
    }

    /// 없으면 응답 중에도 버튼이 막힌 보내기로 남는다.
    pub fn on_stop(mut self, on_stop: impl Into<EventHandler<()>>) -> Self {
        self.on_stop = Some(on_stop.into());
        self
    }

    /// 앱의 버튼들. stacked는 아래 줄 왼쪽, inline은 글 칸 왼쪽이다.
    pub fn actions(mut self, actions: impl IntoIterator<Item = impl IntoElement>) -> Self {
        self.actions = actions.into_iter().map(IntoElement::into_element).collect();
        self
    }

    pub fn labels(mut self, labels: ComposerLabels) -> Self {
        self.labels = labels;
        self
    }
}

/// inline의 동작 자리. 앱 톤에서는 안의 버튼이 둥글고 옅은 면을 깐다.
#[derive(PartialEq)]
struct InlineActions {
    actions: Vec<Element>,
}

impl Component for InlineActions {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        use_provide_context(|| RoundActions(theme.is_app()));
        // 내용에 맞춰지는 상자에는 `min_height`를 줄 수 없어 폭이 0인 조각이 높이를 받친다.
        slot(rect(), "chat-composer-actions")
            .horizontal()
            .cross_align(Alignment::Center)
            .child(
                rect()
                    .width(Size::px(0.))
                    .height(Size::px(theme.control.sm)),
            )
            .child(action_buttons(&self.actions))
    }
}

fn action_buttons(actions: &[Element]) -> Rect {
    rect()
        .horizontal()
        .cross_align(Alignment::Center)
        .spacing(space(1.))
        .children(actions.to_vec())
}

#[derive(Clone)]
struct Removal {
    context: bool,
    id: String,
    name: String,
    index: usize,
    focus: AccessibilityId,
}
type Pending = Rc<RefCell<Vec<Removal>>>;

fn removal_button(
    pending: &Pending,
    removal: Removal,
    callback: &Option<EventHandler<String>>,
    labels: &ComposerItemLabels,
    disabled: bool,
) -> Option<Button> {
    let cb = callback.clone()?;
    let pending = pending.clone();
    let (slot_name, suffix) = if removal.context {
        ("chat-composer-context-remove", &labels.remove_context_tag)
    } else {
        ("chat-composer-remove", &labels.remove)
    };
    Some(
        Button::new()
            .slot(slot_name)
            .size(ButtonSize::IconXs)
            .variant(ButtonVariant::Ghost)
            .icon_start(Icon::X)
            .enabled(!disabled)
            .a11y_id(removal.focus)
            .a11y_label(format!("{} {suffix}", removal.name))
            .on_press(move |_| {
                pending
                    .borrow_mut()
                    .retain(|p| p.context != removal.context);
                pending.borrow_mut().push(removal.clone());
                cb.call(removal.id.clone());
            }),
    )
}

fn item_list(name: &'static str, label: &str) -> Rect {
    slot(rect(), name)
        .width(Size::fill())
        .spacing(space(1.5))
        .a11y_role(AccessibilityRole::List)
        .a11y_alt(label.to_owned())
}

fn attachment(
    t: &'static Theme,
    item: &ComposerAttachment,
    reason: Option<&str>,
    remove: Option<Button>,
) -> Rect {
    let tile = item.is_tile();
    let c = &t.color;
    let mut face = slot(rect(), "chat-composer-attachment")
        .key(&item.id)
        .a11y_role(AccessibilityRole::ListItem)
        .horizontal()
        .content(Content::Flex)
        .spacing(space(2.))
        .cross_align(Alignment::Center)
        .corner_radius(t.radius.lg);
    if tile {
        face = face
            .width(Size::px(space(16.)))
            .height(Size::px(space(16.)));
    } else {
        face = face
            .width(Size::fill())
            .padding(space(2.))
            .border(crate::face::hairline(if reason.is_some() {
                c.destructive
            } else {
                c.border
            }));
    }
    if let Some(media) = &item.media {
        let size = if tile { space(16.) } else { space(8.) };
        let preview = slot(
            rect(),
            if tile {
                "chat-composer-attachment-preview"
            } else {
                "chat-composer-attachment-media"
            },
        )
        .width(Size::px(size))
        .height(Size::px(size))
        .center()
        .corner_radius(t.radius.inner)
        .overflow(Overflow::Clip)
        .interactive(false)
        .child(media.clone());
        face = face.child(if tile {
            preview
                .a11y_role(AccessibilityRole::Image)
                .a11y_alt(item.label())
        } else {
            preview.a11y_builder(|n| n.set_hidden())
        });
    }
    if !tile {
        let mut words = rect().width(Size::flex(1.)).child(text(
            t,
            Step::Sm,
            Weight::Medium,
            c.foreground,
            item.name.clone(),
        ));
        if let Some(meta) = &item.meta {
            words = words.child(text(t, Step::Xs, Weight::Normal, c.charcoal, meta.clone()));
        }
        if let Some(reason) = reason {
            let reason = reason.to_owned();
            words = words.child(
                slot(rect(), "chat-composer-attachment-reason")
                    .horizontal()
                    .content(Content::Flex)
                    .width(Size::fill())
                    .spacing(space(1.))
                    .child(icon(Icon::Info, t.control.icon_sm, c.destructive))
                    .child(
                        text(t, Step::Xs, Weight::Normal, c.destructive, reason.clone())
                            .width(Size::flex(1.)),
                    ),
            );
            face = face.a11y_builder(move |n| {
                n.set_invalid(crate::accesskit::Invalid::True);
                n.set_description(reason);
            });
        }
        face = face.child(words);
    }
    if let Some(button) = remove {
        face = face.child(
            rect()
                .key("remove")
                .maybe(tile, |r| {
                    r.position(Position::new_absolute().right(0.).top(0.))
                        .corner_radius(t.radius.full)
                        .background(c.background)
                })
                .child(button),
        );
    }
    face
}

/// 폭과 높이를 얻은 뒤 껍데기 위에만 그린다. 배치와 히트 테스트에는 참여하지 않는다.
#[derive(PartialEq)]
struct DropIndicator(f32);
impl Component for DropIndicator {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut bounds = use_state(Area::zero);
        let (w, h) = (bounds().width(), bounds().height());
        let stroke = line::QUOTE;
        let inset = stroke / 2.;
        let dash = space(1.5);
        let r = self.0;
        let overlay = slot(rect(), "chat-composer-drop-indicator")
            .position(Position::new_absolute().left(0.).top(0.))
            .expanded()
            .interactive(false)
            .a11y_builder(|n| n.set_hidden())
            .on_sized(move |e: Event<SizedEventData>| bounds.set_if_modified(e.area));
        overlay.maybe(w > stroke && h > stroke, |root| {
            let svg = format!(
                r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">
                    <rect x="{inset}" y="{inset}" width="{}" height="{}" rx="{r}"
                      fill="none" stroke-width="{stroke}" stroke-dasharray="{dash} {dash}"/>
                </svg>"#,
                w - stroke,
                h - stroke
            );
            root.child(
                SvgViewer::new(Bytes::from(svg))
                    .width(Size::px(w))
                    .height(Size::px(h))
                    .stroke(t.color.primary)
                    .async_rasterization(false)
                    .show_loader(false),
            )
        })
    }
}

impl Component for ChatComposer {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let color = &theme.color;
        let value = self.value;
        let field = use_a11y();
        let button = use_a11y();
        let field_focus = use_focus(field);
        let mut message = use_state(Cow::<'static, str>::default);

        let sendability = sendability(
            &value.read(),
            self.status,
            self.disabled,
            self.send_blocked,
            self.allow_attachment_only && !self.attachments.is_empty(),
        );
        let show_drop = self.drop_active && !self.disabled;
        let mut previous_drop = use_state(move || show_drop);
        let drop_label = self.item_labels.drop_active.clone();
        use_side_effect_with_deps(&show_drop, move |active| {
            if *active && !*previous_drop.peek() {
                message.set(drop_label.clone());
            }
            previous_drop.set_if_modified(*active);
        });
        let invalid: Vec<_> = self
            .attachments
            .iter()
            .filter_map(|file| {
                file.reason(&self.item_labels)
                    .map(|reason| (file.id.clone(), format!("{} {reason}", file.name)))
            })
            .collect();
        let mut previous_invalid = use_state(|| invalid.clone());
        use_side_effect_with_deps(&invalid, move |current| {
            let added = current
                .iter()
                .filter(|(id, _)| !previous_invalid.peek().iter().any(|(old, _)| old == id))
                .map(|(_, name)| name.clone())
                .collect::<Vec<_>>();
            previous_invalid.set_if_modified(current.clone());
            if !added.is_empty() {
                message.set(added.join(", ").into());
            }
        });
        let pending: Pending = use_hook(|| Rc::new(RefCell::new(Vec::new())));
        let files = RovingFocus::use_items(
            Orientation::Both,
            self.attachments.iter().map(|item| item.id.clone()),
        );
        let tags = RovingFocus::use_items(
            Orientation::Both,
            self.context_tags.iter().map(|item| item.id.clone()),
        );
        let labels = self.item_labels.clone();
        let removals = pending.clone();
        let disabled = self.disabled;
        let has_buttons = [
            self.on_remove_attachment.is_some(),
            self.on_remove_context_tag.is_some(),
        ];
        // 앱이 삭제를 반영한 뒤 낭독한다. 대기 중 사용자가 다른 곳으로 옮겼다면 포커스를 빼앗지 않는다.
        use_side_effect_with_deps(
            &(
                [files.items.clone(), tags.items.clone()],
                disabled,
                has_buttons,
            ),
            move |(lists, disabled, has_buttons)| {
                let mut removed = None;
                removals.borrow_mut().retain(|pending| {
                    let present = lists[usize::from(pending.context)]
                        .iter()
                        .any(|(id, _)| *id == pending.id);
                    if !present {
                        removed = Some(pending.clone());
                    }
                    present
                });
                if let Some(item) = removed {
                    let suffix = if item.context {
                        &labels.context_tag_removed
                    } else {
                        &labels.removed
                    };
                    message.set(format!("{} {suffix}", item.name).into());
                    if !*disabled && (item.focus.is_focused() || AccessibilityId(0).is_focused()) {
                        let list = &lists[usize::from(item.context)];
                        let next = list
                            .get(item.index)
                            .or_else(|| list.last())
                            .filter(|_| has_buttons[usize::from(item.context)]);
                        next.map_or(field, |(_, id)| *id).request_focus();
                    }
                }
            },
        );

        let (mode, blocked) = submit_button(self.status, self.on_stop.is_some(), sendability);

        // 뜻이 바뀐 때에만 낭독한다. 처음 그릴 때는 낭독하지 않는다.
        let mut previous = use_state(|| mode);
        let labels = self.labels.clone();
        use_side_effect_with_deps(&mode, move |mode| {
            if *previous.peek() != *mode {
                previous.set(*mode);
                message.set(match mode {
                    Mode::Stop => labels.to_stop.clone(),
                    Mode::Send => labels.to_send.clone(),
                });
            }
        });

        let submit = {
            let on_submit = self.on_submit.clone();
            move || {
                // 앱이 콜백 안에서 값을 비우므로 빌린 채로 부르지 않는다.
                let text = value.peek().clone();
                if let Some(on_submit) = &on_submit {
                    on_submit.call(text);
                }
            }
        };
        let submit_by_key = submit.clone();
        let blocked_label = self.labels.blocked.clone();
        let on_key = move |key: KeyInput| match key_action(&key, sendability) {
            KeyAction::Pass => KeyPass::Pass,
            KeyAction::Swallow => KeyPass::Stop,
            KeyAction::Blocked => {
                message.set(blocked_label.clone());
                KeyPass::Stop
            }
            KeyAction::Send => {
                submit_by_key();
                KeyPass::Stop
            }
        };

        let mut last_press = use_state(|| None::<Press>);

        let inline = self.layout == ComposerLayout::Inline;
        let inline_app = inline && theme.is_app();
        let labeled = inline && self.submit_display == ComposerSubmitDisplay::Label;
        let on_stop = self.on_stop.clone();
        let (variant, glyph, name) = match mode {
            Mode::Send => (
                ButtonVariant::Default,
                Icon::ArrowUp,
                self.labels.send.clone(),
            ),
            Mode::Stop => (
                ButtonVariant::Outline,
                Icon::Square,
                self.labels.stop.clone(),
            ),
        };
        let submit = Button::new()
            .slot("chat-composer-submit")
            .a11y_id(button)
            .variant(variant)
            .icon_start(glyph)
            .enabled(!self.disabled)
            .soft_disabled(blocked)
            .round(inline_app)
            .blocked_colors(inline_app.then_some((color.secondary, color.muted_foreground)))
            // 눌린 채 되풀이해 오는 Enter가 보내고 곧바로 중지하지 않게 한다.
            .on_key(|key: KeyInput| {
                if key.repeat && key.presses() {
                    KeyPass::Stop
                } else {
                    KeyPass::Pass
                }
            })
            .on_clicks(move |clicks: u8| {
                let press = Press { mode, clicks };
                let acts = press_guard(*last_press.peek(), press);
                last_press.set(acts.then_some(press));
                if acts { KeyPass::Pass } else { KeyPass::Stop }
            })
            .on_press(move |()| match mode {
                Mode::Send => submit(),
                Mode::Stop => {
                    if let Some(on_stop) = &on_stop {
                        on_stop.call(());
                    }
                }
            });

        let area = TextArea::new(value)
            .slot("input-group-control")
            .multiline(true)
            .a11y_id(field)
            .label(self.label.clone())
            .placeholder(self.placeholder.clone().unwrap_or_default())
            .enabled(!self.disabled)
            .max_height(space(40.))
            .on_key(on_key);

        let external_submit =
            labeled.then(|| submit.clone().size(ButtonSize::Sm).label(name.clone()));
        let content = if inline {
            let pad = theme.pick(space(0.5), space(1.25));
            let has_actions = !self.actions.is_empty();
            let left = if has_actions { space(2.) } else { space(3.5) };
            rect()
                .width(Size::fill())
                .horizontal()
                .content(Content::Flex)
                .cross_align(Alignment::End)
                .padding(pad)
                .maybe_child(has_actions.then(|| InlineActions {
                    actions: self.actions.clone(),
                }))
                .child(
                    area.width(Size::flex(1.))
                        .truncate_placeholder(true)
                        .padding(Gaps::new(space(1.), space(2.), space(1.), left)),
                )
                .maybe_child((!labeled).then(|| submit.size(ButtonSize::IconSm).a11y_label(name)))
        } else {
            let bar = slot(rect(), "input-group-addon")
                .a11y_role(AccessibilityRole::Group)
                .width(Size::fill())
                .horizontal()
                .main_align(Alignment::SpaceBetween)
                .cross_align(Alignment::Center)
                .padding(Gaps::new(space(1.5), space(2.5), space(2.), space(2.5)))
                .child(slot(action_buttons(&self.actions), "chat-composer-actions"))
                .child(submit.size(ButtonSize::Sm).label(name));
            rect()
                .width(Size::fill())
                .child(
                    area.min_height(space(16.))
                        .padding(Gaps::new_symmetric(space(2.), space(4.))),
                )
                .child(bar)
        };

        let mut contents = rect().width(Size::fill());
        if !self.context_tags.is_empty() {
            let mut group = item_list("chat-composer-context-tags", &self.item_labels.context_tags);
            for (index, tag) in self.context_tags.iter().enumerate() {
                let remove = removal_button(
                    &pending,
                    Removal {
                        context: true,
                        id: tag.id.clone(),
                        name: tag.label.clone(),
                        index,
                        focus: tags.items[index].1,
                    },
                    &self.on_remove_context_tag,
                    &self.item_labels,
                    self.disabled,
                );
                let label = slot(
                    text(
                        theme,
                        Step::Xs,
                        Weight::Medium,
                        color.foreground,
                        tag.label.clone(),
                    ),
                    "chat-composer-context-label",
                )
                .width(Size::flex(1.))
                .max_lines(1)
                .text_overflow(TextOverflow::Ellipsis);
                group = group.child(
                    slot(rect(), "chat-composer-context-tag")
                        .key(&tag.id)
                        .a11y_role(AccessibilityRole::ListItem)
                        .width(Size::fill())
                        .height(Size::px(theme.control.xs))
                        .horizontal()
                        .content(Content::Flex)
                        .cross_align(Alignment::Center)
                        .background(color.secondary)
                        .corner_radius(theme.radius.full)
                        .padding(Gaps::new_symmetric(0., space(2.)))
                        .child(label)
                        .maybe_child(remove),
                );
            }
            contents = contents.child(
                slot(rect(), "chat-composer-context-row")
                    .key("tags")
                    .width(Size::fill())
                    .padding(Gaps::new(space(2.), space(3.), 0., space(3.)))
                    .child(group),
            );
        }
        if !self.attachments.is_empty() {
            let mut group = item_list("chat-composer-attachments", &self.item_labels.attachments);
            for (index, file) in self.attachments.iter().enumerate() {
                let remove = removal_button(
                    &pending,
                    Removal {
                        context: false,
                        id: file.id.clone(),
                        name: file.name.clone(),
                        index,
                        focus: files.items[index].1,
                    },
                    &self.on_remove_attachment,
                    &self.item_labels,
                    self.disabled,
                );
                group = group.child(attachment(
                    theme,
                    file,
                    file.reason(&self.item_labels),
                    remove,
                ));
            }
            contents = contents.child(
                slot(rect(), "chat-composer-attachments-row")
                    .key("files")
                    .width(Size::fill())
                    .padding(Gaps::new(space(2.), space(3.), 0., space(3.)))
                    .child(group),
            );
        }
        let content = contents.child(content.key("editor"));
        let fill = match (theme.is_dark(), self.disabled) {
            (false, true) => color.muted,
            (true, true) => theme.pick(fade(color.input, 80.), color.muted),
            _ if inline_app => color.card,
            (false, false) => color.background,
            (true, false) => fade(color.input, 30.),
        };
        let radius = if inline_app {
            space(5.)
        } else {
            theme.radius.control
        };
        let shell = slot(
            face(fill, Edge::Over(color.input_strong), radius, content),
            "input-group",
        )
        .a11y_role(AccessibilityRole::Group)
        .width(Size::fill())
        .maybe_child(show_drop.then_some(DropIndicator(radius)));

        let announced = message.read().to_string();
        let status = slot(rect(), "chat-composer-status")
            .position(Position::new_absolute())
            .width(Size::px(line::HAIRLINE))
            .height(Size::px(line::HAIRLINE))
            .interactive(false)
            .a11y_role(AccessibilityRole::Status)
            .a11y_builder(|node| node.set_live(Live::Polite))
            .maybe(!announced.is_empty(), |status| status.a11y_alt(announced));

        slot(rect(), "chat-composer")
            .width(Size::fill())
            .maybe(labeled, |r| {
                r.horizontal()
                    .content(Content::Flex)
                    .cross_align(Alignment::End)
                    .spacing(space(2.))
            })
            .child(
                focus_ring(shows_ring(field_focus(), true), radius, shell).width(if labeled {
                    Size::flex(1.)
                } else {
                    Size::fill()
                }),
            )
            .maybe_child(external_submit)
            .child(status)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_first_reason_wins() {
        use ComposerStatus::{Idle, Responding};
        for (value, status, disabled, blocked, expected) in [
            ("글", Idle, false, false, Sendability::Ok),
            ("글", Idle, true, true, Sendability::Disabled),
            (" \n\t", Responding, false, true, Sendability::Empty),
            ("", Idle, false, false, Sendability::Empty),
            ("글", Responding, false, true, Sendability::AppBlocked),
            ("글", Responding, false, false, Sendability::Responding),
        ] {
            assert_eq!(
                sendability(value, status, disabled, blocked, false),
                expected
            );
        }
    }

    #[test]
    fn attachments_only_still_honour_blocking_and_status() {
        use ComposerStatus::{Idle, Responding};
        assert_eq!(sendability("  ", Idle, false, false, true), Sendability::Ok);
        assert_eq!(
            sendability("", Idle, false, true, true),
            Sendability::AppBlocked
        );
        assert_eq!(
            sendability("", Idle, true, false, true),
            Sendability::Disabled
        );
        assert_eq!(
            sendability("", Responding, false, false, true),
            Sendability::Responding
        );
    }
    #[test]
    fn invalid_files_always_show_a_reason_and_fall_back_to_rows() {
        let labels = ComposerItemLabels::default();
        let mut file = ComposerAttachment::new("a", "도면");
        file.tile = true;
        assert!(!file.is_tile());
        file.meta = Some("1 MB".into());
        assert_eq!(file.label(), "도면, 1 MB");
        assert_eq!(file.reason(&labels), None);
        file.invalid = true;
        file.invalid_reason = Some("   ".into());
        assert_eq!(file.reason(&labels), Some("보낼 수 없는 첨부"));
        file.invalid_reason = Some("용량 초과".into());
        assert_eq!(file.reason(&labels), Some("용량 초과"));
    }
    #[test]
    fn enter_table() {
        let enter = KeyInput {
            key: Key::Named(NamedKey::Enter),
            modifiers: Modifiers::empty(),
            composing: false,
            repeat: false,
        };
        let with = |modifiers| KeyInput {
            modifiers,
            ..enter.clone()
        };
        let ok = Sendability::Ok;
        assert_eq!(key_action(&enter, ok), KeyAction::Send);
        for modifiers in [
            Modifiers::SHIFT,
            Modifiers::ALT,
            Modifiers::CONTROL,
            Modifiers::META,
        ] {
            assert_eq!(key_action(&with(modifiers), ok), KeyAction::Pass);
        }
        let composing = KeyInput {
            composing: true,
            repeat: true,
            ..enter.clone()
        };
        assert_eq!(key_action(&composing, ok), KeyAction::Pass);
        let repeat = KeyInput {
            repeat: true,
            ..enter.clone()
        };
        assert_eq!(key_action(&repeat, ok), KeyAction::Swallow);
        assert_eq!(
            key_action(&repeat, Sendability::Responding),
            KeyAction::Swallow
        );
        assert_eq!(
            key_action(&enter, Sendability::Responding),
            KeyAction::Blocked
        );
        for closed in [
            Sendability::Empty,
            Sendability::Disabled,
            Sendability::AppBlocked,
        ] {
            assert_eq!(key_action(&enter, closed), KeyAction::Swallow);
        }
        let letter = KeyInput {
            key: Key::Character("a".into()),
            ..enter
        };
        assert_eq!(key_action(&letter, ok), KeyAction::Pass);
    }

    #[test]
    fn the_second_click_does_not_stop_what_the_first_sent() {
        let press = |mode, clicks| Press { mode, clicks };
        let sent = Some(press(Mode::Send, 1));
        assert!(press_guard(None, press(Mode::Send, 1)));
        assert!(!press_guard(sent, press(Mode::Stop, 2)));
        assert!(press_guard(sent, press(Mode::Stop, 1)), "따로 누른 것");
        assert!(press_guard(sent, press(Mode::Stop, 0)), "키보드");
        assert!(press_guard(sent, press(Mode::Send, 2)), "뜻이 같다");
        assert!(press_guard(None, press(Mode::Stop, 3)), "버린 다음");
    }

    #[test]
    fn the_button_turns_into_stop() {
        use ComposerStatus::{Idle, Responding};
        let button = submit_button;
        assert_eq!(button(Idle, true, Sendability::Ok), (Mode::Send, false));
        assert_eq!(button(Idle, true, Sendability::Empty), (Mode::Send, true));
        assert_eq!(
            button(Responding, true, Sendability::Empty),
            (Mode::Stop, false)
        );
        assert_eq!(
            button(Responding, false, Sendability::Responding),
            (Mode::Send, true)
        );
    }
}
