//! 글 칸. 채팅 입력칸(여러 줄)과 입력칸(한 줄)이 함께 쓴다.
//!
//! 해부도: 바깥 상자(포커스, 키, 조합, 포인터) → `ScrollView` → `paragraph`(글, 커서, 선택).
//! 면과 테두리와 포커스 테두리는 그리지 않는다. 껍데기가 그린다.
//!
//! - `value`에는 조합 중인 글도 들어 있다. React의 글 칸과 같다.
//! - 포커스를 잃으면 조합 글을 버리지 않고 보통 글로 굳힌다.
//! - 커서를 따라 스크롤하는 식과 포인터의 차례는 Freya 0.5.2의 `Input`(MIT,
//!   `freya-components/src/input.rs`)을 따랐다.
use std::{
    borrow::Cow,
    cell::RefCell,
    rc::Rc,
    time::{Duration, Instant},
};

use freya::{
    clipboard::Clipboard,
    elements::paragraph::{ParagraphCursorExt, ParagraphHolderInner},
    prelude::*,
    text_edit::{
        EditableConfig, EditableEvent, EditorLine, RopeEditor, TextEditor, TextSelection,
        use_editable,
    },
    winit::dpi::{LogicalPosition, LogicalSize},
};
use tokens::{Step, Theme, Weight, line};
use unicode_segmentation::UnicodeSegmentation;

use crate::{
    accesskit::{self, Invalid, TextPosition},
    key::{HeldKey, KeyInput, KeyPass, is_modifier, use_tab_from_here},
    overlay::{in_group, use_focus_group},
    slot::slot,
    still::use_still,
    tab_order::use_tab_stop,
    text::rich,
};

#[derive(Clone, PartialEq)]
pub struct TextArea {
    value: State<String>,
    multiline: bool,
    step: Step,
    placeholder: Option<Cow<'static, str>>,
    truncate_placeholder: bool,
    enabled: bool,
    invalid: bool,
    min_height: f32,
    max_height: Option<f32>,
    padding: Gaps,
    width: Size,
    a11y_id: Option<AccessibilityId>,
    label: Option<Cow<'static, str>>,
    on_key: Option<Callback<KeyInput, KeyPass>>,
    on_selection: Option<EventHandler<std::ops::Range<usize>>>,
    slot: Option<&'static str>,
}

impl TextArea {
    pub fn new(value: State<String>) -> Self {
        Self {
            value,
            multiline: false,
            step: Step::Base,
            placeholder: None,
            truncate_placeholder: false,
            enabled: true,
            invalid: false,
            min_height: 0.,
            max_height: None,
            padding: Gaps::default(),
            width: Size::fill(),
            a11y_id: None,
            label: None,
            on_key: None,
            on_selection: None,
            slot: None,
        }
    }

    pub fn multiline(mut self, multiline: bool) -> Self {
        self.multiline = multiline;
        self
    }

    pub fn step(mut self, step: Step) -> Self {
        self.step = step;
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<Cow<'static, str>>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    /// 긴 안내 글을 한 줄로 줄인다.
    pub fn truncate_placeholder(mut self, truncate: bool) -> Self {
        self.truncate_placeholder = truncate;
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self
    }

    /// 값이 잘못되었다고 접근성 상태로 알린다. 모양은 껍데기가 바꾼다.
    pub fn invalid(mut self, invalid: bool) -> Self {
        self.invalid = invalid;
        self
    }

    /// 여백을 포함한 최소 높이.
    pub fn min_height(mut self, height: f32) -> Self {
        self.min_height = height;
        self
    }

    /// 여백을 포함한 최대 높이. 넘으면 안에서 스크롤한다.
    pub fn max_height(mut self, height: f32) -> Self {
        self.max_height = Some(height);
        self
    }

    pub fn padding(mut self, padding: Gaps) -> Self {
        self.padding = padding;
        self
    }

    /// 적지 않으면 부모를 채운다.
    pub fn width(mut self, width: Size) -> Self {
        self.width = width;
        self
    }

    pub fn a11y_id(mut self, id: AccessibilityId) -> Self {
        self.a11y_id = Some(id);
        self
    }

    /// 접근성 이름.
    pub fn label(mut self, label: impl Into<Cow<'static, str>>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// 편집기에 넘기기 전에 묻는다. `Stop`이면 편집기에 넘기지 않는다.
    pub fn on_key(mut self, on_key: impl Into<Callback<KeyInput, KeyPass>>) -> Self {
        self.on_key = Some(on_key.into());
        self
    }

    /// 포커스 중인 칸에서 선택이 달라지면 UTF-8 바이트 범위를 알린다.
    /// 커서만 있으면 빈 범위를 준다. 도구 모음으로 이동해도 마지막 범위는 남는다.
    pub fn on_selection(
        mut self,
        callback: impl Into<EventHandler<std::ops::Range<usize>>>,
    ) -> Self {
        self.on_selection = Some(callback.into());
        self
    }

    /// 비교 도구가 쓰는 조각 이름.
    pub fn slot(mut self, slot: &'static str) -> Self {
        self.slot = Some(slot);
        self
    }
}

/// 조합 글을 보통 글로 바꾸고 그 글을 준다. 되돌리기에도 남는다.
fn settle_preedit(editor: &mut RopeEditor) -> String {
    let (_, composing, _) = editor.preedit_text_segments();
    editor.clear_preedit();
    let at = editor.cursor_pos();
    let length = editor.insert(&composing, at);
    editor.move_cursor_to(at + length);
    composing
}

/// 입력기가 확정한 글인가.
///
/// Freya는 확정 글도 `Code::Unidentified`인 글자 키로 보내고 그때 눌린 수식 키를 함께 싣는다. 실제 자판의 키에는
/// 코드가 있다. 코드를 모르는 자판의 단축키(Ctrl과 "c")와는, 조합이 막 끝났거나 자판의 한 글자가 아닌 것으로 가른다.
fn is_commit(event: &KeyboardEventData, composition_ended: bool) -> bool {
    let Key::Character(letters) = &event.key else {
        return false;
    };
    event.code == Code::Unidentified
        && (composition_ended || !letters.is_ascii() || letters.len() > 1)
}

/// 고른 글을 화살표로 푼다. 브라우저처럼 왼쪽과 위는 앞 끝, 오른쪽과 아래는 뒤 끝으로 간다.
/// 편집기는 마지막으로 움직인 쪽에 커서를 둔다. 왼쪽과 오른쪽은 여기서 끝나고 참을 준다.
fn collapse_selection(editor: &mut RopeEditor, key: &Key, modifiers: Modifiers) -> bool {
    let (Key::Named(key), true) = (key, modifiers.is_empty()) else {
        return false;
    };
    let Some((start, end)) = editor.get_selection_range() else {
        return false;
    };
    let to = match key {
        NamedKey::ArrowLeft | NamedKey::ArrowUp => start,
        NamedKey::ArrowRight | NamedKey::ArrowDown => end,
        _ => return false,
    };
    *editor.selection_mut() = TextSelection::new_cursor(to);
    matches!(key, NamedKey::ArrowLeft | NamedKey::ArrowRight)
}

/// 고른 글을 지운다. 조합을 시작하면 브라우저처럼 고른 글이 조합 글로 바뀌어야 한다.
fn remove_selection(editor: &mut RopeEditor) {
    if let Some((start, end)) = editor.get_selection_range() {
        editor.remove(start..end);
        editor.clear_selection();
        editor.move_cursor_to(start);
    }
}

/// 보이는 줄의 끝으로 가는 자리.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct LineEdge {
    /// UTF-16으로 센 자리.
    at: usize,
    /// 저절로 넘어간 줄의 끝이다. 같은 자리가 다음 줄의 처음이기도 해서 따로 적는다.
    wrapped: bool,
}

const LINE_FEED: u16 = b'\n' as u16;
const CARRIAGE_RETURN: u16 = b'\r' as u16;

/// 문단이 줄을 바꾸는 글자인가. 줄바꿈과 세로 탭, 쪽 바꿈, 유니코드의 줄과 문단 나눔이다.
fn breaks_line(letter: u16) -> bool {
    matches!(letter, 0x0A..=0x0C | 0x2028 | 0x2029)
}

/// `cursor`가 놓인 보이는 줄의 처음(Home)이나 끝(End). `starts`는 줄마다의 첫 자리다.
/// `wrapped`면 커서가 넘어간 줄의 끝에 있다. 글과 줄이 맞지 않으면 없다. 글이 바뀌고 아직 다시 놓이지 않은 때다.
fn line_edge(
    text: &[u16],
    starts: &[usize],
    cursor: usize,
    wrapped: bool,
    home: bool,
) -> Option<LineEdge> {
    if starts.last().is_none_or(|start| *start > text.len()) || cursor > text.len() {
        return None;
    }
    let on = |start: &usize| *start < cursor || (*start == cursor && !wrapped);
    let line = starts.iter().rposition(on).unwrap_or(0);
    if home {
        return Some(LineEdge {
            at: starts[line],
            wrapped: false,
        });
    }
    Some(match starts.get(line + 1) {
        None => LineEdge {
            at: text.len(),
            wrapped: false,
        },
        Some(next) if breaks_line(text[next - 1]) => {
            let pair = text[..*next].ends_with(&[CARRIAGE_RETURN, LINE_FEED]);
            LineEdge {
                at: next - if pair { 2 } else { 1 },
                wrapped: false,
            }
        }
        Some(next) => LineEdge {
            at: *next,
            wrapped: true,
        },
    })
}

/// 화면에 놓인 줄 하나. 논리 픽셀이고 문단의 안쪽 왼쪽 위에서 잰다.
#[derive(Clone, Debug, PartialEq)]
struct SeenLine {
    /// 첫 글자의 자리(UTF-16).
    start: usize,
    /// 글이 차지한 상자.
    area: Area,
}

/// 문단이 놓은 줄들.
///
/// 글이 줄바꿈으로 끝나면 문단은 빈 마지막 줄의 처음을 글의 끝이 아니라 그 줄바꿈의 자리라고 한다.
/// 줄은 앞 줄의 줄바꿈 뒤에서 시작하므로 그보다 앞이면 바로잡는다.
fn seen_lines(inner: &ParagraphHolderInner) -> Vec<SeenLine> {
    let scale = 1. / inner.scale_factor as f32;
    let lines = inner.paragraph.get_line_metrics();
    let mut after_break = 0;
    lines
        .iter()
        .map(|line| {
            let corner = (line.left as f32, (line.baseline - line.ascent) as f32);
            let size = (line.width as f32, (line.ascent + line.descent) as f32);
            let start = line.start_index.max(after_break);
            if line.hard_break {
                after_break = line.end_including_newline;
            }
            SeenLine {
                start,
                area: Area::new(corner.into(), size.into()).scale(scale, scale),
            }
        })
        .collect()
}

/// 저절로 넘어간 줄의 끝에 있는 커서의 자리. 그 줄의 오른쪽 끝이고 폭은 0이다.
/// 폭이 바뀌어 `cursor`가 더는 어느 줄의 처음도 아니면 없다. 그때는 문단이 그린다.
fn wrapped_caret(lines: &[SeenLine], cursor: usize) -> Option<Area> {
    if !lines.iter().any(|line| line.start == cursor) {
        return None;
    }
    let area = lines.iter().rfind(|line| line.start < cursor)?.area;
    Some(Area::new(
        (area.max_x(), area.min_y()).into(),
        (0., area.height()).into(),
    ))
}

/// 글을 보이는 줄로 나눈다. 이으면 원래 글이다. 줄바꿈 글자는 앞 줄의 끝에 든다.
/// 글이 바뀌고 아직 다시 놓이지 않은 한 프레임에는 `starts`가 옛것이다. 그때도 글은 빠지지 않는다.
///
/// 빈 줄은 줄바꿈으로 끝난 글의 마지막에만 낸다. 가운데에 빈 글 범위가 있으면 `accesskit_consumer`가
/// 줄을 셀 때(`to_line_index`) 끝나지 않아, 낭독기를 켠 앱이 멈춘다.
fn split_lines<'a>(text: &'a str, starts: &[usize]) -> Vec<&'a str> {
    let mut cuts = starts.iter().copied().skip(1).peekable();
    let (mut out, mut from, mut seen) = (Vec::new(), 0, 0);
    for (byte, letter) in text.char_indices() {
        while cuts.next_if(|cut| *cut <= seen).is_some() {
            if from < byte {
                out.push(&text[from..byte]);
                from = byte;
            }
        }
        seen += letter.len_utf16();
    }
    // 줄바꿈으로 끝난 글의 빈 마지막 줄.
    if from < text.len() && cuts.next_if(|cut| *cut <= seen).is_some() {
        out.push(&text[from..]);
        from = text.len();
    }
    out.push(&text[from..]);
    out
}

/// UTF-16 자리를 (줄, 그 줄의 몇 번째 글자)로 바꾼다. `wrapped`면 줄의 처음이 아니라 앞 줄의 끝으로 본다.
fn place_in(lines: &[&str], at: usize, wrapped: bool) -> (usize, usize) {
    let mut rest = at;
    for (index, line) in lines.iter().enumerate() {
        let length = line.encode_utf16().count();
        let last = index + 1 == lines.len();
        if rest < length || (rest == length && (last || wrapped)) {
            let mut before = 0;
            let letters = line.graphemes(true).take_while(|letter| {
                before += letter.encode_utf16().count();
                before <= rest
            });
            return (index, letters.count());
        }
        rest = rest.saturating_sub(length);
    }
    (0, 0)
}

/// 낭독기가 한 번에 옮겨 가는 글자마다의 바이트 수. 합은 글의 길이와 같다.
/// 편집기의 커서처럼 눈에 보이는 글자(이모지 묶음도 하나)로 센다.
fn character_lengths(text: &str) -> Vec<u8> {
    let mut out = Vec::new();
    for seen in text.graphemes(true) {
        match u8::try_from(seen.len()) {
            Ok(length) => out.push(length),
            // 한 글자에 부호를 수십 개 붙인 글이다. 낱자로 나눈다.
            Err(_) => out.extend(seen.chars().map(|letter| letter.len_utf8() as u8)),
        }
    }
    out
}

/// 키가 글 칸에서 하는 일.
#[derive(Debug, PartialEq)]
enum Edit {
    /// 하지 않고 바깥으로 넘긴다.
    Leave,
    /// 하지 않고 여기서 끝낸다.
    Drop,
    Paste,
    /// 편집기에 이 키를 넘긴다.
    Send(Key, Modifiers),
}

fn edit_for(input: &KeyInput, multiline: bool) -> Edit {
    let KeyInput {
        key,
        modifiers,
        composing,
        ..
    } = input;
    match key {
        Key::Named(NamedKey::Tab | NamedKey::Escape) => Edit::Leave,
        // 조합을 끝내는 Enter다. 확정한 글은 입력기가 따로 보낸다.
        Key::Named(NamedKey::Enter) if *composing => Edit::Drop,
        Key::Named(NamedKey::Enter)
            if !multiline
                || modifiers.intersects(Modifiers::ALT | Modifiers::CONTROL | Modifiers::META) =>
        {
            Edit::Drop
        }
        // 편집기의 Enter는 고른 글을 지우지 않는다. 글자로 넣으면 지운다.
        Key::Named(NamedKey::Enter) => Edit::Send(Key::Character("\n".into()), Modifiers::empty()),
        Key::Character(letters) if modifiers.intersects(Modifiers::CONTROL | Modifiers::META) => {
            // 맥의 Ctrl이나 리눅스의 Super처럼 편집에 쓰지 않는 수식 키다.
            if !modifiers.contains(Modifiers::ctrl_or_meta()) {
                return Edit::Leave;
            }
            let shift = modifiers.contains(Modifiers::SHIFT);
            // 편집기는 모르는 단축키의 글자를 그대로 넣는다. 아는 것만 넘긴다.
            match (letters.to_lowercase().as_str(), shift) {
                ("v", _) => Edit::Paste,
                ("z", true) => Edit::Send(Key::Character("y".into()), *modifiers),
                (letter @ ("a" | "c" | "x" | "z" | "y"), _) => {
                    Edit::Send(Key::Character(letter.into()), *modifiers)
                }
                _ => Edit::Leave,
            }
        }
        _ => Edit::Send(key.clone(), *modifiers),
    }
}

/// 조합 중에 오면 조합 글을 먼저 굳혀야 하는 키. Shift 같은 수식 키는 조합을 이어 간다.
fn interrupts_composition(key: &Key) -> bool {
    matches!(
        key,
        Key::Character(_)
            | Key::Named(
                NamedKey::ArrowUp
                    | NamedKey::ArrowDown
                    | NamedKey::ArrowLeft
                    | NamedKey::ArrowRight
                    | NamedKey::Home
                    | NamedKey::End
                    | NamedKey::Backspace
                    | NamedKey::Delete
            )
    )
}

/// 입력기의 후보 창이 글 커서 곁에 뜨게 한다. Freya는 글 칸 상자 전체를 알린다.
/// Freya가 알린 뒤에 덮어써야 하므로, 다음 차례에 도는 창의 일로 넘긴다. 창 없는 시험에서는 아무 일도 없다.
fn place_input_method(x: f32, y: f32, height: f32) {
    Platform::get().with_window(Platform::window_id(), move |window| {
        window.set_ime_cursor_area(
            LogicalPosition::new(x, y),
            LogicalSize::new(line::HAIRLINE, height),
        );
    });
}

/// 붙여 넣을 글의 줄 끝을 맞춘다. 한 줄 글 칸은 Chromium처럼 끝의 줄바꿈을 버리고 가운데 것은 빈칸으로 바꾼다.
fn pasted(text: &str, multiline: bool) -> String {
    let text = text.replace("\r\n", "\n").replace('\r', "\n");
    if multiline {
        text
    } else {
        text.trim_end_matches('\n').replace('\n', " ")
    }
}

/// 우리가 먼저 굳히거나 버린 조합 글. 입력기는 그것을 모르고 같은 글을 늦게 확정해 보낸다.
/// 새 조합 없이 온 같은 확정을 한 번만 버린다.
///
/// 조합하던 칸을 떠나면 늦은 확정은 새로 포커스를 받은 칸에 온다. 그래서 뿌리 context에 하나를 두고 함께 쓴다.
///
/// 끝내 오지 않을 수도 있다. 오래 남겨 두면 한참 뒤에 새로 적은 같은 글을 버리므로 잠깐만 기다린다.
#[derive(Clone, Default)]
struct LateCommit(Rc<RefCell<Option<(String, Instant)>>>);

/// 늦은 확정을 기다리는 시간. 입력기는 포커스가 바뀌면 바로 보낸다.
const LATE_COMMIT_WAIT: Duration = Duration::from_secs(1);

impl LateCommit {
    fn shared() -> Self {
        try_consume_root_context().unwrap_or_else(|| provide_root_context(Self::default()))
    }

    fn expect(&self, text: String) {
        *self.0.borrow_mut() = Some((text, Instant::now()));
    }

    fn expected(&self) -> bool {
        let waiting = self.0.borrow();
        waiting
            .as_ref()
            .is_some_and(|(_, since)| since.elapsed() < LATE_COMMIT_WAIT)
    }

    fn take(&self) -> Option<String> {
        let (text, since) = self.0.take()?;
        (since.elapsed() < LATE_COMMIT_WAIT).then_some(text)
    }
}

impl Component for TextArea {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let own = use_a11y();
        let id = self.a11y_id.unwrap_or(own);
        let focused = use_focus(id)().is_focused();
        let lock = use_tab_from_here(id, self.enabled);
        let tab = use_tab_stop(id, self.enabled);
        let still = use_still();
        let mut value = self.value;
        let holder = use_state(ParagraphHolder::default);
        let mut content = use_state(Area::zero);
        let mut viewport = use_state(Area::zero);
        let mut scroll = use_scroll_controller(ScrollConfig::default);
        let mut editable = use_editable(|| value.peek().clone(), EditableConfig::new);
        let mut held = use_state(HeldKey::default);
        let mut dragging = use_state(|| false);
        // 글이 바뀌면 문단이 다시 놓인 뒤에 커서를 따라간다. 그전의 문단에는 새 글자가 없다.
        let mut follow = use_state(|| false);
        let late = use_hook(LateCommit::shared);
        // End로 간, 저절로 넘어간 줄의 끝. 자리로는 다음 줄의 처음과 같아 편집기는 가리지 못한다.
        let mut line_end = use_state(|| None::<usize>);
        let mut lines = use_state(Vec::<SeenLine>::new);
        // 낭독기에 내는 줄마다의 id. 늘기만 하고 줄의 차례대로 쓴다.
        let run_ids = use_hook(|| Rc::new(RefCell::new(Vec::<AccessibilityId>::new())));
        // 빈 조합 글이 와서 조합이 막 끝났다. 다음 글자는 확정 글이다.
        let mut ended = use_state(|| false);

        // 밖에서 값을 바꿨다. 조합하던 글은 버려지고 커서는 끝으로 간다.
        if *editable.editor().read().rope() != value.read().as_str() {
            let mut editor = editable.editor_mut().write();
            if editor.has_preedit() {
                late.expect(editor.preedit_text_segments().1);
                editor.clear_preedit();
            }
            editor.set(&value.read());
            editor.editor_history_mut().clear();
            editor.clear_selection();
            let end = editor.len_utf16_cu();
            editor.move_cursor_to(end);
            follow.set(true);
        }

        let late_after_leaving = late.clone();
        use_side_effect(move || {
            if id.is_focused() {
                return;
            }
            held.write().forget();
            ended.set_if_modified(false);
            editable.process_event(EditableEvent::KeyUp {
                key: &Key::Named(NamedKey::Shift),
            });
            if editable.editor().peek().has_preedit() {
                let left = settle_preedit(&mut editable.editor_mut().write());
                late_after_leaving.expect(left);
            }
        });

        // 조합하던 칸이 통째로 사라져도 늦은 확정은 다음에 포커스를 받은 칸에 온다.
        // 사라질 때는 편집기의 상태도 창도 읽을 수 없을 수 있어 그릴 때마다 조합 글을 따로 적어 둔다.
        let composing = use_hook(|| Rc::new(RefCell::new(None::<String>)));
        composing.replace({
            let editor = editable.editor().read();
            editor
                .has_preedit()
                .then(|| editor.preedit_text_segments().1)
        });
        let late_after_removal = late.clone();
        use_drop(move || {
            if let Some(text) = composing.take() {
                late_after_removal.expect(text);
            }
        });

        let empty = editable.editor().read().len_chars() == 0;
        let drop = theme.span_drop(self.step);
        let multiline = self.multiline;
        // 한 줄이면 좌우 여백을 스크롤 밖에 둔다. 긴 글이 여백까지 나오지 않고 잘린다.
        // 오른쪽에는 글 끝의 커서가 잘리지 않을 만큼만 안에 남긴다.
        let (left, right) = if multiline {
            (self.padding.left(), self.padding.right())
        } else {
            (0., line::CARET_ROOM)
        };
        let padding = Gaps::new(
            self.padding.top() - drop,
            right,
            self.padding.bottom() + drop,
            left,
        );
        let outside = Gaps::new(
            0.,
            self.padding.right() - padding.right(),
            0.,
            self.padding.left() - padding.left(),
        );
        let mut follow_cursor = move || {
            let holder = holder.peek();
            let holder = holder.0.borrow();
            let window = *viewport.peek();
            let (Some(inner), true) = (holder.as_ref(), window.width() > 0.) else {
                return;
            };
            let editor = editable.editor().peek();
            let scale = inner.scale_factor as f32;
            let at_line_end = *line_end.peek() == Some(editor.cursor_pos());
            let wrapped = at_line_end
                .then(|| wrapped_caret(&lines.peek(), editor.cursor_pos()))
                .flatten();
            let cursor = wrapped
                .map(|area| area.scale(scale, scale))
                .unwrap_or_else(|| {
                    let cursor = inner.paragraph.cursor_rect(
                        &editor.rope().to_string(),
                        editor.cursor_pos(),
                        TextAlign::default(),
                    );
                    Area::new(
                        (cursor.left, cursor.top).into(),
                        (0., cursor.bottom - cursor.top).into(),
                    )
                });
            let (cursor_top, cursor_bottom) = (cursor.min_y(), cursor.max_y());
            let left = cursor.min_x() / scale;
            let origin = content.peek().min();
            place_input_method(
                origin.x + padding.left() + left,
                origin.y + padding.top() + cursor_top / scale,
                cursor.height() / scale,
            );
            // 위로는 줄의 위 끝까지, 아래로는 커서의 아래 끝까지 보인다. Chrome이 미는 만큼이다.
            let (mut top, mut next) = (0., 0.);
            let bottom = cursor_bottom / scale;
            for line in inner.paragraph.get_line_metrics() {
                (top, next) = (next, next + line.height as f32 / scale);
                if cursor_top / scale < next {
                    break;
                }
            }
            let start_x = window.min_x() - content.peek().min_x();
            let start_y = window.min_y() - content.peek().min_y();
            if multiline {
                if top + padding.top() < start_y {
                    scroll.scroll_to_y(-top as i32);
                } else if bottom + padding.top() > start_y + window.height() {
                    let hidden = bottom + padding.top() - window.height();
                    scroll.scroll_to_y(-hidden.ceil() as i32);
                }
            } else if left + padding.left() < start_x {
                scroll.scroll_to_x(-left as i32);
            } else if left + padding.horizontal() > start_x + window.width() {
                let hidden = left + padding.horizontal() - window.width();
                scroll.scroll_to_x(-hidden as i32);
            }
        };

        // Tab으로 들어온 한 줄 글 칸은 브라우저처럼 글을 모두 고르고 앞에서부터 보인다. 나가면 앞으로 되감는다.
        // 참인 것은 Tab을 누르고 있는 동안뿐이다. 남으면 나중에 포인터로 들어와도 글을 모두 고른다.
        let mut by_tab = use_state(|| false);
        use_side_effect(move || {
            let focused = id.is_focused();
            let entered = focused && *by_tab.peek();
            if entered {
                by_tab.set(false);
            }
            match (focused, multiline) {
                (true, false) if entered => {
                    let mut editor = editable.editor_mut().write();
                    let end = editor.len_utf16_cu();
                    *editor.selection_mut() = TextSelection::new_range((0, end));
                }
                (true, _) => follow_cursor(),
                (false, false) => {
                    scroll.scroll_to_x(0);
                }
                (false, true) => {}
            }
        });

        // 편집기의 글을 값에 옮긴다. 조합 글도 함께 간다.
        let mut publish = move || {
            let changed = *editable.editor().peek().rope() != value.peek().as_str();
            if changed {
                value.set(editable.editor().peek().rope().to_string());
                follow.set(true);
            }
            changed
        };

        let on_key = self.on_key.clone();
        let (late_key, late_press) = (late.clone(), late.clone());
        let on_key_down = move |event: Event<KeyboardEventData>| {
            let commit = is_commit(event.data(), *ended.peek());
            if !is_modifier(&event.key) {
                ended.set_if_modified(false);
                let late = late_key.take();
                if commit && late.is_some_and(|late| event.key == Key::Character(late)) {
                    event.prevent_default();
                    event.stop_propagation();
                    return;
                }
            }
            let input = KeyInput {
                composing: editable.editor().peek().has_preedit(),
                // 확정 글은 누른 키가 아니다. 눌린 채인 Enter를 잊게 하지 않는다.
                repeat: !commit && held.write().press(&event.key),
                ..KeyInput::from(event.data())
            };
            let answer = on_key
                .as_ref()
                .map_or(KeyPass::Pass, |ask| ask.call(input.clone()));
            let edit = match answer {
                KeyPass::Stop => Edit::Drop,
                // 확정 글은 수식 키가 눌려 있어도 단축키가 아니다.
                KeyPass::Pass if commit => Edit::Send(event.key.clone(), Modifiers::empty()),
                KeyPass::Pass => edit_for(&input, multiline),
            };
            let (key, modifiers) = match edit {
                Edit::Leave => return,
                Edit::Drop => {
                    event.prevent_default();
                    event.stop_propagation();
                    return;
                }
                Edit::Paste => match Clipboard::get() {
                    Ok(text) => (Key::Character(pasted(&text, multiline)), Modifiers::empty()),
                    Err(_) => return,
                },
                Edit::Send(key, modifiers) => (key, modifiers),
            };
            // 화살표가 Freya의 묶음 이동으로 새지 않게 한다.
            event.prevent_default();
            event.stop_propagation();
            if input.composing && commit {
                // 빈 조합 글 없이 온 확정이다. 조합 글을 대신한다.
                editable.editor_mut().write().clear_preedit();
            } else if input.composing && interrupts_composition(&key) {
                late_key.expect(settle_preedit(&mut editable.editor_mut().write()));
            }
            // Shift의 key down은 따로 온다. 수식 키만 눌러서는 커서가 움직이지 않는다.
            let before = editable.editor().peek().cursor_pos();
            let wrapped = !is_modifier(&event.key) && line_end.write().take() == Some(before);
            let edge = match &key {
                Key::Named(named @ (NamedKey::Home | NamedKey::End))
                    if multiline && !modifiers.contains(Modifiers::ctrl_or_meta()) =>
                {
                    let editor = editable.editor().peek();
                    let text: Vec<u16> = editor.rope().to_string().encode_utf16().collect();
                    let starts: Vec<usize> = lines.peek().iter().map(|line| line.start).collect();
                    let home = *named == NamedKey::Home;
                    line_edge(&text, &starts, before, wrapped, home)
                }
                _ => None,
            };
            if let Some(edge) = edge {
                let mut editor = editable.editor_mut().write();
                let selection = editor.selection_mut();
                if modifiers.contains(Modifiers::SHIFT) {
                    selection.set_as_range();
                } else {
                    selection.set_as_cursor();
                }
                selection.move_to(edge.at);
                line_end.set(edge.wrapped.then_some(edge.at));
            } else if !collapse_selection(&mut editable.editor_mut().write(), &key, modifiers) {
                {
                    let mut editor = editable.editor_mut().write();
                    // 편집기는 커서를 다음 줄의 처음으로 본다. 넘어간 줄 안으로 물려 놓고 옮긴다.
                    // 고른 글을 위쪽 화살표로 풀었으면 커서가 이미 다른 데 있다.
                    if wrapped
                        && editor.cursor_pos() == before
                        && matches!(key, Key::Named(NamedKey::ArrowUp | NamedKey::ArrowDown))
                    {
                        let inside = editor.grapheme_cluster_at(before - 1).start;
                        if modifiers.contains(Modifiers::SHIFT) {
                            // 고르기는 물리기 전의 자리에서 시작한다.
                            editor.selection_mut().set_as_range();
                        }
                        editor.selection_mut().move_to(inside);
                    }
                }
                editable.process_event(EditableEvent::KeyDown {
                    key: &key,
                    modifiers,
                    editor_line: Some(EditorLine::SingleParagraph),
                    holder: Some(&holder.read()),
                });
            }
            if !publish() {
                follow_cursor();
            }
        };

        let on_key_up = move |event: Event<KeyboardEventData>| {
            held.write().release(&event.key);
            editable.process_event(EditableEvent::KeyUp { key: &event.key });
        };

        let on_ime_preedit = move |event: Event<ImePreeditEventData>| {
            {
                let mut editor = editable.editor_mut().write();
                if event.text.is_empty() {
                    ended.set(editor.has_preedit() || late.expected());
                    editor.clear_preedit();
                } else {
                    // 새 조합이다. 뒤에 오는 확정은 이 조합의 것이다.
                    late.take();
                    ended.set_if_modified(false);
                    if !editor.has_preedit() {
                        held.write().forget();
                        remove_selection(&mut editor);
                    }
                    editor.set_preedit(&event.text);
                }
            }
            publish();
        };

        let on_focus_press = move |event: Event<FocusPressEventData>| {
            event.stop_propagation();
            event.prevent_default();
            dragging.set(true);
            line_end.set_if_modified(None);
            by_tab.set_if_modified(false);
            id.request_focus();
            if editable.editor().peek().has_preedit() {
                late_press.expect(settle_preedit(&mut editable.editor_mut().write()));
            }
            if editable.editor().peek().len_chars() > 0 {
                let origin = content.peek().to_f64().min();
                editable.process_event(EditableEvent::Down {
                    location: (event.global_location() - origin).to_point(),
                    editor_line: EditorLine::SingleParagraph,
                    holder: &holder.read(),
                });
            }
        };

        let on_global_pointer_move = move |event: Event<PointerEventData>| {
            if dragging() && editable.editor().peek().len_chars() > 0 {
                let origin = content.peek().to_f64().min();
                editable.process_event(EditableEvent::Move {
                    location: (event.global_location() - origin).to_point(),
                    editor_line: EditorLine::SingleParagraph,
                    holder: &holder.read(),
                });
                follow_cursor();
            }
        };

        let on_global_pointer_up = move |_: Event<PointerEventData>| {
            if dragging() {
                editable.process_event(EditableEvent::Release);
                dragging.set(false);
            } else {
                // 글 칸 밖을 눌렀다 뗐다. 브라우저처럼 포커스를 놓는다.
                id.request_unfocus();
            }
        };

        let on_paragraph_sized = move |event: Event<SizedEventData>| {
            content.set_if_modified(event.area);
            if let Some(inner) = holder.peek().0.borrow().as_ref() {
                lines.set_if_modified(seen_lines(inner));
            }
            if !multiline {
                // 스크롤 상자는 늘어난 폭을 한 박자 늦게 안다. 알리지 않으면 끝에 넣은 글까지 밀리지 않는다.
                scroll.apply_layout(event.area.size, viewport.peek().size);
            }
            if *follow.peek() {
                follow.set(false);
                if id.is_focused() {
                    follow_cursor();
                }
            }
        };

        let color = &theme.color;
        let ink = match (empty, self.enabled) {
            (true, _) => color.muted_foreground,
            (false, true) => color.foreground,
            (false, false) => color.mute,
        };
        let editor = editable.editor().read();
        let edits = focused && self.enabled;
        let shows_cursor = edits && !still;
        let cursor = editor.cursor_pos();
        let on_selection = self.on_selection.clone();
        let selection = (edits && on_selection.is_some()).then(|| {
            let (from, to) = editor.get_selection_range().unwrap_or((cursor, cursor));
            let rope = editor.rope();
            let byte = |at| rope.char_to_byte(rope.utf16_cu_to_char(at));
            byte(from)..byte(to)
        });
        use_side_effect_with_deps(&selection, move |selected| {
            if let (Some(callback), Some(range)) = (&on_selection, selected) {
                callback.call(range.clone());
            }
        });
        // 줄이 다시 놓이면 다시 그린다.
        let lines = lines.read();
        let at_line_end = *line_end.read() == Some(cursor);
        let wrapped = at_line_end.then(|| wrapped_caret(&lines, cursor)).flatten();
        let caret = wrapped.filter(|_| shows_cursor);

        // 낭독기가 읽는 글 범위. 보이는 줄마다 하나씩 낸다(AccessKit의 규칙).
        // 한 줄 글 칸에서는 문단이, 여러 줄이면 줄마다 겹친 빈 상자가 그 노드다.
        let text = editor.rope().to_string();
        let runs = if multiline {
            let starts: Vec<usize> = lines.iter().map(|line| line.start).collect();
            split_lines(&text, &starts)
        } else {
            vec![text.as_str()]
        };
        let ids: Vec<AccessibilityId> = {
            let mut ids = run_ids.borrow_mut();
            while ids.len() < runs.len() {
                ids.push(AccessibilityId::new_unique());
            }
            ids[..runs.len()].to_vec()
        };
        // 가리키는 노드가 늘 함께 있어야 한다. 없으면 `accesskit_consumer`가 죽는다.
        let selected = (edits && !empty).then(|| {
            let position = |at: usize| {
                let (line, character_index) =
                    place_in(&runs, at, wrapped.is_some() && at == cursor);
                TextPosition {
                    node: ids[line],
                    character_index,
                }
            };
            let selection = editor.selection();
            let anchor = if selection.is_range() {
                selection.start()
            } else {
                cursor
            };
            accesskit::TextSelection {
                anchor: position(anchor),
                focus: position(cursor),
            }
        });
        let body = rich(theme, self.step, Weight::Normal, ink)
            .holder(holder.read().clone())
            .on_sized(on_paragraph_sized)
            .min_width(Size::percent(100.))
            .min_height(Size::px(self.min_height))
            .padding(padding)
            .cursor_color(color.foreground)
            .cursor_index((shows_cursor && caret.is_none()).then_some(cursor))
            .highlight_color(color.selected)
            .highlights(
                edits
                    .then(|| editor.get_visible_selection(EditorLine::SingleParagraph))
                    .flatten()
                    .map(|range| vec![range]),
            )
            .maybe(multiline, |body| body.max_width(Size::percent(100.)))
            .maybe(!multiline, |body| body.max_lines(1));
        // 안내 글은 글이 아니므로 숨긴다. `placeholder`로 따로 전한다.
        let body = if empty || multiline {
            body.a11y_builder(|node| node.set_hidden())
        } else {
            let lengths = character_lengths(&text);
            body.a11y_id(ids[0])
                .a11y_role(AccessibilityRole::TextRun)
                .a11y_builder(move |node| node.set_character_lengths(lengths))
        };
        let body = if empty {
            let placeholder = self.placeholder.clone().unwrap_or_default();
            body.maybe(self.truncate_placeholder, |body| {
                body.max_lines(1).text_overflow(TextOverflow::Ellipsis)
            })
            .span(Span::new(placeholder))
        } else if editor.has_preedit() {
            let (before, composing, after) = editor.preedit_text_segments();
            body.span(Span::new(before))
                .span(Span::new(composing).text_decoration(TextDecoration::Underline))
                .span(Span::new(after))
        } else {
            body.span(Span::new(text.clone()))
        };

        // 한 줄 글 칸에는 넘어간 줄이 없다. 여러 줄일 때만 커서를 따로 겹친다.
        let body = if multiline {
            let shown = if empty { &[][..] } else { &runs[..] };
            let runs = shown
                .iter()
                .zip(&ids)
                .enumerate()
                .map(|(index, (run, id))| {
                    let area = lines.get(index).map_or(Area::zero(), |line| line.area);
                    let (run, lengths) = (run.to_string(), character_lengths(run));
                    rect()
                        .key(index)
                        .a11y_id(*id)
                        .a11y_role(AccessibilityRole::TextRun)
                        .a11y_builder(move |node| {
                            node.set_value(run);
                            node.set_character_lengths(lengths);
                        })
                        .position(
                            Position::new_absolute()
                                .left(area.min_x() + padding.left())
                                .top(area.min_y() + padding.top()),
                        )
                        .width(Size::px(area.width()))
                        .height(Size::px(area.height()))
                        .interactive(false)
                        .into_element()
                });
            rect()
                .width(Size::fill())
                .child(body)
                .children(runs)
                .maybe_child(caret.map(|at| {
                    rect()
                        .position(
                            Position::new_absolute()
                                .left(at.min_x() + padding.left())
                                .top(at.min_y() + padding.top()),
                        )
                        .width(Size::px(line::CARET))
                        .height(Size::px(at.height()))
                        .background(color.foreground)
                        .interactive(false)
                }))
                .into_element()
        } else {
            body.into_element()
        };

        let placeholder = self.placeholder.clone();
        let invalid = self.invalid;
        let view = ScrollView::new_controlled(scroll)
            .height(Size::Inner)
            .map_max_height(self.max_height)
            .direction(if multiline {
                Direction::Vertical
            } else {
                Direction::Horizontal
            })
            .show_scrollbar(multiline && !still)
            .on_sized(move |event: Event<SizedEventData>| viewport.set_if_modified(event.area))
            .child(body);
        let field = rect()
            .width(self.width.clone())
            .padding(outside)
            .a11y_id(id)
            .a11y_role(if multiline {
                AccessibilityRole::MultilineTextInput
            } else {
                AccessibilityRole::TextInput
            })
            .a11y_enabled(self.enabled)
            .a11y_focusable(self.enabled || lock.stepping())
            .map(self.label.clone(), |field, label| field.a11y_alt(label))
            .a11y_builder(move |node| {
                if let Some(placeholder) = placeholder {
                    node.set_placeholder(placeholder);
                }
                if invalid {
                    node.set_invalid(Invalid::True);
                }
                if let Some(selected) = selected {
                    node.set_text_selection(selected);
                }
                // 값은 적지 않는다. 적으면 Freya가 이름을 값으로 덮는다. 낭독기는 안의 글 범위에서 값을 읽는다.
            })
            .cursor(if self.enabled {
                CursorIcon::Text
            } else {
                CursorIcon::NotAllowed
            })
            .maybe(self.enabled, |field| {
                field
                    .on_key_down(on_key_down)
                    .on_key_up(on_key_up)
                    .on_ime_preedit(on_ime_preedit)
                    .on_focus_press(on_focus_press)
                    .on_global_pointer_move(on_global_pointer_move)
                    .on_global_pointer_up(on_global_pointer_up)
                    .maybe(!multiline, |field| {
                        field
                            .on_global_key_down(move |event: Event<KeyboardEventData>| {
                                by_tab.set_if_modified(event.key == Key::Named(NamedKey::Tab));
                            })
                            .on_global_key_up(move |event: Event<KeyboardEventData>| {
                                if event.key == Key::Named(NamedKey::Tab) {
                                    by_tab.set_if_modified(false);
                                }
                            })
                            .on_global_pointer_down(move |_| by_tab.set_if_modified(false))
                    })
            })
            .map(self.slot, slot)
            .child(view);
        tab.track(in_group(lock.listen(field), use_focus_group()))
    }
}

trait MaxHeight: Sized {
    fn map_max_height(self, height: Option<f32>) -> Self;
}

impl MaxHeight for ScrollView {
    fn map_max_height(self, height: Option<f32>) -> Self {
        match height {
            Some(height) => self.max_height(Size::px(height)),
            None => self,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(key: Key, modifiers: Modifiers, composing: bool) -> KeyInput {
        KeyInput {
            key,
            modifiers,
            composing,
            repeat: false,
        }
    }

    fn enter(modifiers: Modifiers, composing: bool) -> KeyInput {
        input(Key::Named(NamedKey::Enter), modifiers, composing)
    }

    fn letter(letter: &str, modifiers: Modifiers) -> Edit {
        let key = Key::Character(letter.into());
        edit_for(&input(key, modifiers, false), true)
    }

    #[test]
    fn enter_breaks_the_line_only_alone_or_with_shift() {
        let newline = Edit::Send(Key::Character("\n".into()), Modifiers::empty());
        assert_eq!(edit_for(&enter(Modifiers::empty(), false), true), newline);
        assert_eq!(edit_for(&enter(Modifiers::SHIFT, false), true), newline);
        for modifiers in [Modifiers::ALT, Modifiers::CONTROL, Modifiers::META] {
            assert_eq!(edit_for(&enter(modifiers, false), true), Edit::Drop);
        }
        assert_eq!(edit_for(&enter(Modifiers::SHIFT, true), true), Edit::Drop);
        assert_eq!(
            edit_for(&enter(Modifiers::empty(), false), false),
            Edit::Drop
        );
    }

    #[test]
    fn unknown_shortcuts_do_not_type_letters() {
        let command = Modifiers::ctrl_or_meta();
        assert_eq!(letter("s", command), Edit::Leave);
        assert_eq!(letter("V", command), Edit::Paste);
        let redo = command | Modifiers::SHIFT;
        assert_eq!(
            letter("Z", redo),
            Edit::Send(Key::Character("y".into()), redo)
        );
        assert_eq!(
            letter("한", Modifiers::empty()),
            Edit::Send(Key::Character("한".into()), Modifiers::empty())
        );
    }

    /// "가나 다라 / 마바" 뒤에 줄바꿈과 "사". 첫 줄은 저절로, 둘째 줄은 줄바꿈으로 끝난다.
    #[test]
    fn edges_of_the_lines_we_see() {
        let text: Vec<u16> = "가나 다라 마바\n사".encode_utf16().collect();
        let starts = [0, 6, 9];
        let edge = |cursor, wrapped, home| {
            let edge = line_edge(&text, &starts, cursor, wrapped, home).unwrap();
            (edge.at, edge.wrapped)
        };
        assert_eq!(edge(3, false, true), (0, false));
        assert_eq!(edge(3, false, false), (6, true));
        // 같은 자리 6이 첫 줄의 끝이기도 하고 둘째 줄의 처음이기도 하다.
        assert_eq!(edge(6, true, true), (0, false));
        assert_eq!(edge(6, true, false), (6, true));
        assert_eq!(edge(6, false, true), (6, false));
        assert_eq!(edge(6, false, false), (8, false), "줄바꿈 앞");
        assert_eq!(edge(9, false, false), (10, false));
        assert_eq!(line_edge(&text[..4], &starts, 0, false, false), None);
        assert_eq!(line_edge(&[], &[], 0, false, true), None);
    }

    #[test]
    fn runs_join_back_to_the_text() {
        let text = "가나 👍다\n\n라\n";
        let starts = [0, 3, 7, 8, 10];
        let lines = split_lines(text, &starts);
        assert_eq!(lines, ["가나 ", "👍다\n", "\n", "라\n", ""]);
        // 자리 3은 둘째 줄의 처음이거나, 넘어간 첫 줄의 끝이다.
        assert_eq!(place_in(&lines, 3, false), (1, 0));
        assert_eq!(place_in(&lines, 3, true), (0, 3));
        assert_eq!(place_in(&lines, 5, false), (1, 1), "이모지는 한 글자다");
        assert_eq!(place_in(&lines, 7, false), (2, 0));
        assert_eq!(place_in(&lines, 10, false), (4, 0));
        // 옛 줄 자리나 글자 가운데를 가리키는 자리여도 글이 빠지지 않고 줄 수도 넘지 않는다.
        for starts in [
            &[][..],
            &[0],
            &[0, 4, 90],
            &[0, 2, 2, 5],
            &[0, 0, 0],
            &[0, 10, 10],
        ] {
            let lines = split_lines(text, starts);
            assert_eq!(lines.concat(), text, "{starts:?}");
            let (_, inner) = lines.split_last().unwrap();
            assert!(inner.iter().all(|line| !line.is_empty()), "{starts:?}");
            for at in 0..12 {
                assert!(place_in(&lines, at, false).0 < lines.len());
            }
        }
    }

    #[test]
    fn a_caret_leaves_the_line_end_when_the_width_changes() {
        let line = |start: usize, y: f32| SeenLine {
            start,
            area: Area::new((0., y).into(), (50., 20.).into()),
        };
        let lines = [line(0, 0.), line(6, 20.)];
        let caret = wrapped_caret(&lines, 6).unwrap();
        assert_eq!((caret.min_x(), caret.min_y()), (50., 0.));
        assert_eq!(wrapped_caret(&[line(0, 0.), line(9, 20.)], 6), None);
        assert_eq!(wrapped_caret(&lines, 0), None);
    }

    #[test]
    fn characters_as_the_reader_steps() {
        assert_eq!(character_lengths("a한 👨‍👩‍👧"), [1, 3, 1, 18]);
        assert_eq!(character_lengths(""), [0; 0]);
        let odd = format!("a{}", "\u{301}".repeat(200));
        let sum: usize = character_lengths(&odd)
            .iter()
            .map(|one| usize::from(*one))
            .sum();
        assert_eq!(sum, odd.len());
    }

    #[test]
    fn pasted_lines() {
        assert_eq!(pasted("a\r\nb\rc", true), "a\nb\nc");
        assert_eq!(pasted("a\r\nb\rc", false), "a b c");
        assert_eq!(pasted("a\nb\n\n", false), "a b");
        assert_eq!(pasted("\na\n\nb", false), " a  b");
    }
}
