//! 표본 앱과 장면 등록부.
//!
//! 비교 도구는 `app`을 창 없이 띄우고 `Request`를 넣어 장면 하나를 그린다. 실제 창(`main.rs`)도 같은 길을 쓴다.

pub mod scenes;

use std::{cell::RefCell, rc::Rc};

use freya::prelude::*;
use serde_json::Value;
use tokens::{Mode, Tone, space, theme};
/// 찍는 도구가 뿌리 context에 두면 글 커서와 스크롤 막대를 그리지 않는다.
pub use ui::still::Still;

/// 그릴 장면 하나.
#[derive(Clone, Debug, PartialEq)]
pub struct Request {
    pub component: String,
    pub tone: Tone,
    pub mode: Mode,
    pub props: Value,
    /// 여백 없이 창을 채운다. 전체 화면 장면에만 쓴다.
    pub bare: bool,
}

/// 불린 콜백의 기록. 장면이 `use_consume::<EventLog>()`으로 받아 적는다.
/// React 쪽 장면의 `log`와 같은 글자를 남겨야 한다. 예: `submit:안녕`
#[derive(Clone, Default)]
pub struct EventLog(Rc<RefCell<Vec<String>>>);

impl EventLog {
    pub fn log(&self, entry: impl Into<String>) {
        self.0.borrow_mut().push(entry.into());
    }

    /// 지금까지의 기록을 꺼내고 비운다.
    pub fn take(&self) -> Vec<String> {
        self.0.take()
    }
}

/// 뿌리. `State<Option<Request>>`와 `EventLog`를 뿌리 context로 받는다. 장면이 없으면 빈 화면이다.
pub fn app() -> impl IntoElement {
    let request = use_consume::<State<Option<Request>>>();
    let stage = request.read().clone().map(|request| Stage { request });
    rect().expanded().maybe_child(stage)
}

/// 장면의 틀. 여백 16의 상자 안 왼쪽 위에 조각을 놓는다.
#[derive(PartialEq)]
struct Stage {
    request: Request,
}

impl Component for Stage {
    fn render(&self) -> impl IntoElement {
        let Request {
            component,
            tone,
            mode,
            props,
            bare,
        } = &self.request;
        let theme = theme(*tone, *mode);
        use_provide_context(|| theme);
        rect()
            .expanded()
            .background(theme.color.background)
            .maybe(!bare, |root| root.padding(space(4.)))
            .child(
                scenes::scene(component, props).unwrap_or_else(|| panic!("표본 누락 {component}")),
            )
    }
}
