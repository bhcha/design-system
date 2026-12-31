//! 테두리와 면. CSS의 `border`와 `background-clip`을 옮긴다.
//!
//! CSS의 테두리는 상자 크기 안에 들어가 내용을 밀고, Freya의 안쪽 테두리는 밀지 않는다.
//! 그래서 바깥 상자에 테두리 두께만큼 여백을 주고 그 안에 내용 상자를 둔다.
//! 내용 상자의 여백에는 CSS의 값을 그대로 쓴다.
use freya::prelude::*;
use tokens::line;

/// 1px 테두리의 모습.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Edge {
    /// 투명하다. 면이 1px 안쪽에서 시작한다(`border-transparent bg-clip-padding`).
    Clear,
    /// 테두리가 보이고 면은 그 안쪽에 있다(`bg-clip-padding`).
    Line(Color),
    /// 테두리가 면 위에 겹친다(`bg-clip-border`).
    Over(Color),
}

/// `inner`를 테두리와 면으로 감싼 바깥 상자를 준다.
/// 크기, 누름, 접근성, `slot`은 돌려받은 상자에 준다. 높이를 정했으면 `inner`는 `Size::fill()`로 채운다.
pub fn face(fill: Color, edge: Edge, radius: f32, inner: Rect) -> Rect {
    let outer = rect().padding(line::HAIRLINE).corner_radius(radius);
    let inside = (radius - line::HAIRLINE).max(0.);
    match edge {
        Edge::Clear => outer.child(inner.background(fill).corner_radius(inside)),
        Edge::Line(color) => outer
            .border(hairline(color))
            .child(inner.background(fill).corner_radius(inside)),
        Edge::Over(color) => outer.background(fill).border(hairline(color)).child(inner),
    }
}

/// 자리가 소수인 상자를 화면의 픽셀에 맞춘 것. 상자의 왼쪽 위에서 잰다. 폭과 높이는 맞춘 뒤의 것이다.
///
/// Freya는 상자를 걸친 채 그려 1px 선이 두 칸에 번진다. Chrome은 네 변을 저마다 가까운 픽셀에 맞춘다.
/// `area`는 `on_sized`의 `visible_area`다. 배치는 그대로 두고 칠하는 자리만 옮긴다.
/// 스크롤해도 걸친 만큼이 같으면 값이 같다. 이벤트 안에서 구해 상태에 두면 그때는 다시 그리지 않는다.
pub fn snap(area: Area) -> Area {
    let scale = *Platform::get().current_window().scale_factor.peek() as f32;
    let round = |side: f32| (side * scale).round() / scale;
    // 자리가 멀수록 커지는 소수의 오차를 버린다.
    let steady = |distance: f32| (distance * line::STEPS).round() / line::STEPS;
    let (left, top) = (round(area.min_x()), round(area.min_y()));
    Area::new(
        (steady(left - area.min_x()), steady(top - area.min_y())).into(),
        (
            steady(round(area.max_x()) - left),
            steady(round(area.max_y()) - top),
        )
            .into(),
    )
}

/// 면과 테두리를 `snap`이 준 자리에 칠한다. 상자의 첫 자식으로 둔다. `inset`은 그 상자의 안쪽 여백이다.
///
/// 상자를 알기 전의 한 프레임은 칠하지 않는다. 그때도 조각은 둔다. 나중에 끼우면 뒤의 조각이 새로 만들어진다.
pub fn painted(at: Option<Area>, inset: f32, surface: Rect) -> Rect {
    let shown = at.is_some();
    let at = at.unwrap_or_default();
    let (left, top) = (at.min_x() - inset, at.min_y() - inset);
    surface
        .position(Position::new_absolute().left(left).top(top))
        .width(Size::px(at.width()))
        .height(Size::px(at.height()))
        .opacity(if shown { 1. } else { 0. })
        // 층을 낮추지 않으면 안쪽 면과 글이 같은 층이 되어 글을 덮는다.
        .layer(Layer::Relative(-1))
}

/// 상자 안쪽에 그리는 1px 선.
pub fn hairline(color: Color) -> Border {
    Border::new().fill(color).width(line::HAIRLINE)
}

/// 상자 바깥에 그리는 1px 선. 떠 있는 면의 `ring-1`이다.
pub fn outline(color: Color) -> Border {
    hairline(color).alignment(BorderAlignment::Outer)
}

/// 테두리가 없는 툴팁에도 같은 토큰의 모든 그림자를 적용한다.
pub(crate) fn shadowed(shadow: &[tokens::ShadowLayer], surface: Rect) -> Rect {
    shadow
        .iter()
        .fold(surface, |surface, layer| surface.shadow(*layer))
}

/// 떠 있는 면. 바깥 1px 선과 그림자를 준다.
pub fn floating(
    fill: Color,
    border: Color,
    shadow: &[tokens::ShadowLayer],
    radius: f32,
    surface: Rect,
) -> Rect {
    shadowed(shadow, surface)
        .background(fill)
        .border(outline(border))
        .corner_radius(radius)
}
