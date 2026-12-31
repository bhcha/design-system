//! 키 입력을 컴포넌트 밖에 물을 때 쓰는 값. `Callback<KeyInput, KeyPass>`로 주고받는다.
use std::{
    cell::RefCell,
    rc::Rc,
    time::{Duration, Instant},
};

use freya::prelude::*;

use crate::overlay::use_focus_group;

/// 눌린 키 하나.
#[derive(Clone, Debug, PartialEq)]
pub struct KeyInput {
    pub key: Key,
    pub modifiers: Modifiers,
    /// 글자를 조합하는 중에 눌렸는가. 글 칸만 참을 준다.
    pub composing: bool,
    /// 뗀 적 없이 다시 온 키인가. Freya의 이벤트에는 이 값이 없어 글 칸과 버튼이 `HeldKey`로 안다.
    /// 겹침 면은 늘 거짓을 준다.
    pub repeat: bool,
}

impl From<&KeyboardEventData> for KeyInput {
    fn from(event: &KeyboardEventData) -> Self {
        Self {
            key: event.key.clone(),
            modifiers: event.modifiers,
            composing: false,
            repeat: false,
        }
    }
}

impl KeyInput {
    /// 버튼을 누르는 키(Enter, 빈칸)인가.
    pub fn presses(&self) -> bool {
        is_press_key(&self.key)
    }
}

/// Shift, Ctrl, Alt, Meta인가.
pub fn is_modifier(key: &Key) -> bool {
    matches!(
        key,
        Key::Named(NamedKey::Shift | NamedKey::Control | NamedKey::Alt | NamedKey::Meta)
    )
}

/// 눌린 채인 키. key up이 오기 전에 다시 온 key down이 반복이다.
///
/// 글자 키는 기억하지 않는다. 입력기가 확정한 글은 key up 없이 오기 때문이다.
/// 맥은 조합 중에 key up을 보내지 않는다. 뗌을 놓쳐도 다음 누름을 반복으로 보지 않게,
/// 다른 키가 오면 앞의 키를 잊는다. 자판도 마지막에 누른 키만 되풀이한다.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct HeldKey(Option<Key>);

impl HeldKey {
    /// 눌린 키를 기억하고 반복인지 답한다.
    pub fn press(&mut self, key: &Key) -> bool {
        if is_modifier(key) {
            return false;
        }
        let watched = matches!(key, Key::Named(_)) || matches!(key, Key::Character(c) if c == " ");
        let repeat = watched && self.0.as_ref() == Some(key);
        self.0 = watched.then(|| key.clone());
        repeat
    }

    /// 뗀 키가 눌린 채이던 키일 때만 푼다. Shift를 먼저 떼도 Enter는 눌린 채다.
    pub fn release(&mut self, key: &Key) {
        if self.0.as_ref() == Some(key) {
            self.0 = None;
        }
    }

    /// 포커스를 잃었거나 새 조합이 시작됐다. key up을 듣지 못하므로 잊는다.
    pub fn forget(&mut self) {
        self.0 = None;
    }
}

/// 누르고 있는 Enter나 빈칸이 처음 눌린 조각. 뿌리 context에 하나를 두고 함께 쓴다.
#[derive(Clone, Default)]
struct PressOrigin(Rc<RefCell<Option<Origin>>>);

struct Origin {
    key: Key,
    id: AccessibilityId,
    last: Instant,
}

/// 되풀이되는 key down 사이의 가장 긴 틈. 이보다 오래 쉬었으면 뗌을 놓친 것으로 보고 새로 누른 것으로 친다.
///
/// 뗌을 놓쳤는지 알 길이 없어 시간으로 어림한 값이다. 잰 값이 아니다. OS가 처음 되풀이하기까지 기다리는 시간은
/// 사람이 바꿀 수 있고 대개 1초보다 짧다. 1초 넘게 늦춰 둔 사람에게는 넘어온 첫 되풀이가 새 누름이 된다.
/// 거꾸로, 뗌을 놓친 뒤 1초 안에 다른 조각에서 누른 것은 한 번 버려진다.
const LONGEST_REPEAT_GAP: Duration = Duration::from_secs(1);

impl PressOrigin {
    fn shared() -> Self {
        try_consume_root_context().unwrap_or_else(|| provide_root_context(Self::default()))
    }

    /// 다른 조각에서 누른 채 넘어온 키인가.
    fn carried(&self, key: &Key, id: AccessibilityId) -> bool {
        let now = Instant::now();
        let mut origin = self.0.borrow_mut();
        let carried = origin.as_ref().and_then(|origin| {
            let same = origin.key == *key && now - origin.last < LONGEST_REPEAT_GAP;
            (same && origin.id != id).then_some(origin.id)
        });
        *origin = Some(Origin {
            key: key.clone(),
            id: carried.unwrap_or(id),
            last: now,
        });
        carried.is_some()
    }

    fn release(&self, key: &Key) {
        self.0.borrow_mut().take_if(|origin| origin.key == *key);
    }
}

/// 버튼처럼 누르는 조각의 Enter와 빈칸.
///
/// - Enter는 누를 때 실행하고 누르고 있으면 되풀이한다.
/// - 빈칸은 누르면 눌린 모양만 되고 같은 조각에서 뗄 때 한 번 실행한다. 포커스가 떠나면 없던 일이 된다.
/// - 다른 조각에서 누른 채 넘어온 키는 듣지 않는다. Enter로 연 대화상자가 누르고 있는 Enter로 닫히지 않는다.
#[derive(Clone, Copy, PartialEq)]
pub struct PressKeys {
    id: AccessibilityId,
    held: State<HeldKey>,
    armed: State<bool>,
}

pub fn use_press_keys(id: AccessibilityId) -> PressKeys {
    let mut held = use_state(HeldKey::default);
    let mut armed = use_state(|| false);
    // 포커스를 잃으면 key up을 듣지 못한다.
    use_side_effect(move || {
        if !id.is_focused() {
            held.write().forget();
            armed.set_if_modified(false);
        }
    });
    PressKeys { id, held, armed }
}

/// 어디에서 뗐든 처음 눌린 조각을 잊는다. 누르는 조각이 `on_global_key_up`으로 부른다.
/// 뗄 때 포커스가 글 칸이나 뿌리에 있으면 `PressKeys::up`이 불리지 않기 때문이다.
pub fn forget_press_origin(event: &KeyboardEventData) {
    PressOrigin::shared().release(&event.key);
}

/// key down 하나.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Stroke {
    /// 누르고 있어 되풀이된 것인가. 다른 조각에서 넘어온 것도 그렇다.
    pub repeat: bool,
    carried: bool,
}

impl PressKeys {
    /// 빈칸을 누르고 있는가. 눌린 모양을 그린다.
    pub fn armed(self) -> bool {
        *self.armed.read()
    }

    /// key down을 기억한다. 누르는 키가 아니어도 부른다.
    pub fn stroke(&mut self, event: &KeyboardEventData) -> Stroke {
        let held = self.held.write().press(&event.key);
        let carried =
            is_press_key(&event.key) && PressOrigin::shared().carried(&event.key, self.id);
        Stroke {
            repeat: held || carried,
            carried,
        }
    }

    /// 지금 실행할 것인가. 빈칸이면 뗄 때를 기다린다.
    pub fn down(&mut self, event: &KeyboardEventData, stroke: Stroke) -> bool {
        if stroke.carried || !event.is_press_event() {
            return false;
        }
        if event.key == Key::Named(NamedKey::Enter) {
            return true;
        }
        if !stroke.repeat {
            self.armed.set_if_modified(true);
        }
        false
    }

    /// 뗐다. 기다리던 빈칸이면 참이다.
    pub fn up(&mut self, event: &KeyboardEventData) -> bool {
        self.held.write().release(&event.key);
        PressOrigin::shared().release(&event.key);
        let fires = is_space(&event.key) && *self.armed.peek();
        if fires {
            self.armed.set(false);
        }
        fires
    }
}

fn is_space(key: &Key) -> bool {
    matches!(key, Key::Character(letter) if letter == " ")
}

fn is_press_key(key: &Key) -> bool {
    *key == Key::Named(NamedKey::Enter) || is_space(key)
}

/// 포커스를 가진 채 잠긴 조각에서 Tab을 이어 준다. 조각의 `enabled`를 준다.
///
/// 잠긴 조각은 포커스를 잃고, Freya의 다음 Tab은 화면의 첫 조각으로 간다. 브라우저는 잠긴 자리의 다음으로 간다.
/// 그래서 그 Tab을 가로채, 이 조각에 잠깐 포커스를 두었다가 한 칸 옮긴다. 겹침 면 안에서는 면이 Tab을 맡는다.
pub fn use_tab_from_here(id: AccessibilityId, enabled: bool) -> TabFromHere {
    let inside_overlay = use_focus_group().is_some();
    let mut focused = use_state(|| false);
    let mut lost = use_state(|| false);
    let mut step = use_state(|| None::<bool>);
    use_side_effect_with_deps(&enabled, move |enabled| {
        lost.set_if_modified(!*enabled && *focused.peek() && !inside_overlay);
        step.set_if_modified(None);
    });
    // 포커스를 받을 수 있게 그려진 뒤에 부른다.
    use_side_effect_with_deps(&step().is_some(), move |stepping| {
        if *stepping {
            id.request_focus();
        }
    });
    use_side_effect(move || {
        let now = *Platform::get()
            .current_window()
            .focused_accessibility_id
            .read();
        let here = now == id;
        focused.set_if_modified(here);
        if here && let Some(forward) = *step.peek() {
            move_outside(forward);
        } else if !here && now != ROOT {
            // 닿았다. 옮겨 가기 전에 풀면 포커스가 먼저 뿌리로 돌아간다.
            lost.set_if_modified(false);
            step.set_if_modified(None);
        }
    });
    TabFromHere { lost, step }
}

/// 창의 뿌리 노드. `freya_core`의 `ACCESSIBILITY_ROOT_ID`와 같다.
const ROOT: AccessibilityId = accesskit::NodeId(0);

/// 묶음 밖의 Tab 차례로 한 칸 옮긴다.
fn move_outside(forward: bool) {
    let movement = AccessibilityFocusMovement::OutsideGroup;
    let strategy = if forward {
        AccessibilityFocusStrategy::Forward(movement)
    } else {
        AccessibilityFocusStrategy::Backward(movement)
    };
    Platform::get()
        .current_window()
        .send(UserEvent::FocusAccessibilityNode(strategy));
}

/// `use_tab_from_here`가 주는 것.
#[derive(Clone, Copy, PartialEq)]
pub struct TabFromHere {
    /// 포커스를 가진 채 잠겼고 포커스가 아직 아무 데도 가지 않았다.
    lost: State<bool>,
    /// 가로챈 Tab의 방향. 참이면 앞으로 간다.
    step: State<Option<bool>>,
}

impl TabFromHere {
    /// 포커스를 잠깐 거쳐 가는 중인가. 참이면 잠겨 있어도 포커스를 받게 한다.
    pub fn stepping(self) -> bool {
        self.step.read().is_some()
    }

    /// 잠긴 동안의 Tab을 듣게 한다.
    pub fn listen(mut self, element: Rect) -> Rect {
        element.maybe(*self.lost.read(), |element| {
            element.on_global_key_down(move |event: Event<KeyboardEventData>| {
                if event.key == Key::Named(NamedKey::Tab) {
                    event.prevent_default();
                    let back = event.modifiers.contains(Modifiers::SHIFT);
                    self.step.set(Some(!back));
                }
            })
        })
    }
}

/// 물음의 답.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum KeyPass {
    /// 하던 일을 이어서 한다.
    Pass,
    /// 여기서 끝낸다. 키를 받은 조각은 더 하지 않는다.
    Stop,
}
