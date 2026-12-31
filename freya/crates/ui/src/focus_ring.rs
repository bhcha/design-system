//! 포커스 테두리. 원본의 `ui-focus`(두께 2, 간격 2)다.
use freya::prelude::*;
use tokens::Theme;

use crate::{face::snap, overlay::use_focus_group, tab_order::use_optional_tab_stop};

/// 테두리가 자리하는 쪽.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum RingSide {
    /// 요소 밖으로 간격만큼 떨어진다.
    #[default]
    Outside,
    /// 요소의 변에 바깥쪽을 붙여 안으로 그린다. 원본의 `-outline-offset-2`다.
    Inside,
}

/// 옆 요소의 속보다 위인 층. `Layer::Overlay`와 달리 바깥 상자의 자르기를 물려받는다.
const ABOVE_SIBLINGS: Layer = Layer::Relative(16);

/// 스크롤 상자 안이라는 표시. 테두리가 상자 밖으로 나가지 않고 안의 것과 함께 잘린다.
#[derive(PartialEq)]
pub(crate) struct Clipped(pub Element);

#[derive(Clone, Copy)]
struct InsideScroll;

impl Component for Clipped {
    fn render(&self) -> impl IntoElement {
        use_provide_context(|| InsideScroll);
        self.0.clone()
    }
}

/// `child`를 감싸고, `visible`일 때 그 크기에 맞춘 테두리를 겹쳐 그린다. 자리를 차지하지 않는다.
///
/// 크기는 `on_sized`로 기억한다. `Size::func`는 내용에 맞춰지는 상자에서 크기를 잘못 준다.
#[derive(PartialEq)]
pub struct FocusRing {
    child: Element,
    visible: bool,
    radius: f32,
    side: RingSide,
    layer: Layer,
    width: Size,
    height: Size,
    snapped: bool,
    stop: Option<(AccessibilityId, bool)>,
    key: DiffKey,
}

/// `radius`는 요소의 곡률이다. 테두리의 곡률은 여기서 넓힌다.
pub fn focus_ring(visible: bool, radius: f32, child: impl IntoElement) -> FocusRing {
    FocusRing {
        child: child.into_element(),
        visible,
        radius,
        side: RingSide::Outside,
        layer: Layer::Overlay,
        width: Size::Inner,
        height: Size::Inner,
        snapped: false,
        stop: None,
        key: DiffKey::None,
    }
}

impl FocusRing {
    pub fn side(mut self, side: RingSide) -> Self {
        self.side = side;
        self
    }

    /// 스크롤 상자나 둥근 면이 자르는 자리에서 테두리도 함께 잘린다. 원본의 `overflow` 안 `outline`과 같다.
    pub fn clipped(mut self) -> Self {
        self.layer = ABOVE_SIBLINGS;
        self
    }

    /// 뒤에 오는 형제의 면이 테두리를 덮게 한다. CSS에서 `relative`인 형제가 붙어 있는 목록의 모습이다.
    pub fn below_siblings(mut self) -> Self {
        self.layer = Layer::Relative(-1);
        self
    }

    /// 겹침 면의 Tab이 닿는 조각임을 적는다. 조각의 id와 포커스를 받을 수 있는지를 준다.
    pub fn tab_stop(mut self, id: AccessibilityId, enabled: bool) -> Self {
        self.stop = Some((id, enabled));
        self
    }

    /// 감싸는 상자의 폭. 요소가 부모를 채우면 `Size::fill()`을 준다.
    pub fn width(mut self, width: impl Into<Size>) -> Self {
        self.width = width.into();
        self
    }

    pub fn height(mut self, height: impl Into<Size>) -> Self {
        self.height = height.into();
        self
    }

    /// 화면의 픽셀에 맞춰 그린다. 면도 `face::snap`으로 맞춰 칠하는 요소만 쓴다. 한쪽만 맞추면 둘 사이가 어긋난다.
    pub fn snapped(mut self) -> Self {
        self.snapped = true;
        self
    }
}

impl KeyExt for FocusRing {
    fn key_mut(&mut self) -> &mut DiffKey {
        &mut self.key
    }
}

impl Component for FocusRing {
    fn render(&self) -> impl IntoElement {
        let theme = use_consume::<&'static Theme>();
        let mut around = use_state(Area::zero);
        let snapped = self.snapped;
        let (id, enabled) = self.stop.unzip();
        let mut stop = use_optional_tab_stop(id, enabled.unwrap_or(false));
        let clips = use_focus_group().is_some() || use_try_consume::<InsideScroll>().is_some();
        let grow = match self.side {
            RingSide::Outside => theme.focus.clearance(),
            RingSide::Inside => theme.focus.width - theme.focus.offset,
        };
        let ring = self.visible.then(|| {
            let around = around();
            rect()
                .position(
                    Position::new_absolute()
                        .top(around.min_y() - grow)
                        .left(around.min_x() - grow),
                )
                .width(Size::px(around.width() + grow + grow))
                .height(Size::px(around.height() + grow + grow))
                .corner_radius((self.radius + grow).max(0.))
                .border(
                    Border::new()
                        .fill(theme.color.ring)
                        .width(theme.focus.width),
                )
                .layer(match self.layer {
                    // 겹침 면과 스크롤 상자는 안에 든 것을 자른다. 스크롤된 버튼의 테두리가 밖으로 나가지 않게 한다.
                    Layer::Overlay if clips => ABOVE_SIBLINGS,
                    layer => layer,
                })
                .interactive(false)
        });
        rect()
            .width(self.width.clone())
            .height(self.height.clone())
            .on_sized(move |event: Event<SizedEventData>| {
                stop.place(event.visible_area);
                around.set_if_modified(if snapped {
                    snap(event.visible_area)
                } else {
                    Area::from_size(event.area.size)
                });
            })
            .child(self.child.clone())
            .maybe_child(ring)
    }

    fn render_key(&self) -> DiffKey {
        self.key.clone().or(self.default_key())
    }
}

/// 포커스 테두리를 그릴 때인가. 원본의 `:focus-visible`이다.
/// 글 칸은 포인터로 얻은 포커스에도 그린다(`text`가 참).
pub fn shows_ring(focus: Focus, text: bool) -> bool {
    match focus {
        Focus::Keyboard => true,
        Focus::Pointer => text,
        Focus::Not => false,
    }
}
