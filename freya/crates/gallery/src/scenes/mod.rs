//! 장면 등록부. 이름과 `props`를 받아 요소를 돌려준다.
//!
//! 장면 하나는 `props`를 받는 함수다. 상태가 필요하면 안에서 `Component`를 만들어 돌려준다.
//! 아직 만들지 않은 장면은 `None`을 주고, 찍는 도구는 그것을 실패로 본다.
use freya::prelude::{Element, IntoElement};
use serde_json::json;
mod native;
mod overview;
use serde_json::Value;

type Scene = fn(&Value) -> Option<Element>;

macro_rules! scenes {
    ($($name:ident),* $(,)?) => {
        $(mod $name;)*

        fn find(component: &str) -> Option<Scene> {
            match component {
                $(stringify!($name) => Some($name::scene),)*
                _ => None,
            }
        }
    };
}

scenes!(
    button, composer, dialog, dropdown, input, markdown, select, sidebar, switch, tokens,
);

pub const NAMES: &[&str] = include!("../items.in");

/// 설치 이름을 받는다. 루트와 복합 슬롯은 하나의 조합에서 동작한다.
pub fn scene(component: &str, props: &Value) -> Option<Element> {
    match component {
        "overview" => return Some(overview::Overview.into_element()),
        "selection" => return Some(native::Selection(props.clone()).into_element()),
        "chat-composer" => {
            return composer::scene(&defaults(
                props,
                json!({"placeholder":"메시지를 입력하세요","actions":1}),
            ));
        }
        "input" => {
            return input::scene(&defaults(props, json!({"placeholder":"이름을 입력하세요"})));
        }
        "dialog" => {
            return dialog::scene(&defaults(
                props,
                json!({"title":"변경 사항","description":"저장하시겠습니까?","showClose":true,"footer":true}),
            ));
        }
        "markdown-body" => return markdown::scene(props),
        "sidebar" => {
            return sidebar::scene(&defaults(
                props,
                json!({"pick":true,"label":"더 보기","full":true}),
            ));
        }
        "select" => {
            return select::scene(&defaults(
                props,
                json!({"placeholder":"항목 선택","options":[{"label":"첫 번째","value":"a"},{"label":"두 번째","value":"b"}]}),
            ));
        }
        "dropdown-menu" => {
            return dropdown::scene(&defaults(
                props,
                json!({"entries":[{"label":"편집"},{"label":"복사","shortcut":"Ctrl+C"},{"kind":"sub","label":"보기","items":[{"label":"도구 모음","kind":"checkbox","checked":true},{"label":"작게","kind":"radio","checked":false},{"label":"보통","kind":"radio","checked":true}]},{"kind":"separator"},{"label":"삭제","destructive":true}]}),
            ));
        }
        _ => {}
    }
    if let Some(render) = find(component) {
        return render(props);
    }
    native::demo(component)
        .or_else(|| ui::display::demo(component))
        .or_else(|| ui::forms::demo(component))
        .or_else(|| ui::navigation::demo(component))
}

fn defaults(props: &Value, fallback: Value) -> Value {
    if props.as_object().is_some_and(|o| !o.is_empty()) {
        props.clone()
    } else {
        fallback
    }
}

/// 혼합 표시는 화면에서 bool 값을 알 수 없어 선택값을 별도로 측정한다.
#[derive(Clone, Default)]
pub struct SelectionValue(pub std::rc::Rc<std::cell::Cell<bool>>);
