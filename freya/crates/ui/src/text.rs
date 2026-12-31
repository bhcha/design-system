//! 글자 상자. 글은 모두 여기서 만든다.
use freya::prelude::*;
use tokens::{Step, Theme, Weight};

/// 꾸밈 없는 글.
///
/// 줄 높이는 그대로 두고, CSS와 Skia의 기준선 반올림 차이만큼 위아래 여백을 서로 옮긴다.
/// 색, 글꼴, 굵기, 크기는 물려받게 두지 않고 늘 직접 준다. 비교 도구가 여기서 읽는다.
pub fn text(
    theme: &Theme,
    step: Step,
    weight: Weight,
    color: Color,
    content: impl Into<std::borrow::Cow<'static, str>>,
) -> Label {
    label_at(
        theme,
        step,
        theme.text.get(step),
        weight,
        color,
        content.into(),
    )
}

/// Label과 FieldLabel의 leading-none. 줄 높이가 바뀌면 기준선도 다시 계산한다.
pub(crate) fn tight_label(
    theme: &Theme,
    weight: Weight,
    color: Color,
    content: impl Into<std::borrow::Cow<'static, str>>,
) -> Label {
    let size = theme.text.get(Step::Sm).size;
    let tight = tokens::TypeSize { size, line: size };
    label_at(theme, Step::Sm, tight, weight, color, content.into())
}

fn label_at(
    theme: &Theme,
    step: Step,
    size: tokens::TypeSize,
    weight: Weight,
    color: Color,
    content: std::borrow::Cow<'static, str>,
) -> Label {
    let shift = theme.font.label_shift(size, &content);
    unshifted(theme, step, weight, color, content)
        .line_height(size.ratio())
        .padding(Gaps::new(shift, 0., -shift, 0.))
}

/// 글꼴 상자나 배율로 다시 배치되는 글에는 고정된 줄 높이의 보정을 적용하지 않는다.
pub(crate) fn unshifted(
    theme: &Theme,
    step: Step,
    weight: Weight,
    color: Color,
    content: impl Into<std::borrow::Cow<'static, str>>,
) -> Label {
    style(
        label()
            .text(content)
            .line_height(theme.text.get(step).ratio()),
        theme,
        step,
        weight,
        theme.font.stack(weight),
        color,
    )
}

/// 굵기나 링크 같은 span을 담을 문단. 글자마다의 half-leading이 걸리지 않아 줄 높이와 기준선이 CSS와 다를 수 있다.
/// 꾸밈이 없는 글에는 쓰지 않는다.
pub fn rich(theme: &Theme, step: Step, weight: Weight, color: Color) -> Paragraph {
    let size = theme.text.get(step);
    style(
        paragraph().line_height(size.ratio()),
        theme,
        step,
        weight,
        theme.font.stack(weight),
        color,
    )
}

/// 고정폭 글.
pub fn mono(
    theme: &Theme,
    step: Step,
    color: Color,
    content: impl Into<std::borrow::Cow<'static, str>>,
) -> Label {
    let size = theme.text.get(step);
    style(
        label().text(content).line_height(size.ratio()),
        theme,
        step,
        Weight::Normal,
        theme.font.mono,
        color,
    )
}

/// `rich`에 넣을 글. 앱 톤의 한글은 굵기마다 글꼴이 달라 이름 줄도 함께 준다.
pub fn span(
    theme: &Theme,
    weight: Weight,
    content: impl Into<std::borrow::Cow<'static, str>>,
) -> Span<'static> {
    theme
        .font
        .stack(weight)
        .iter()
        .fold(Span::new(content), |span, family| span.font_family(*family))
        .font_weight(weight.value())
}

/// 높이를 줄이 아니라 글꼴의 상자로 한다. CSS에서 글 안에 끼운 코드의 면과 링크의 상자가 이 높이다.
pub fn font_box(label: Label) -> Label {
    label
        .line_height(None)
        .text_height(TextHeightBehavior::DisableAll)
}

/// 굵기를 바꾼다. 글꼴 이름 줄은 그대로라 고정폭 글에만 쓴다.
pub fn mono_weight(label: Label, weight: Weight) -> Label {
    label.font_weight(weight.value())
}

/// 제목 자간을 준다. Freya의 자간은 픽셀이다.
pub fn heading_tracking<T: TextStyleExt>(element: T, theme: &Theme, step: Step) -> T {
    element.letter_spacing(f32::from(theme.text.get(step).size) * theme.text.tracking_heading)
}

fn style<T: TextStyleExt>(
    element: T,
    theme: &Theme,
    step: Step,
    weight: Weight,
    families: &'static [&'static str],
    color: Color,
) -> T {
    families
        .iter()
        .fold(element, |element, family| element.font_family(*family))
        .font_size(i32::from(theme.text.get(step).size))
        .font_weight(weight.value())
        .text_height(TextHeightBehavior::All)
        .color(color)
}

/// 코드 문단에서 등폭 글꼴과 행의 크기를 사용하고 구문 종류에 맞는 색만 바꾼다.
pub fn mono_span(theme: &Theme, step: Step, color: Color, content: String) -> Span<'static> {
    let span = Span::new(content)
        .color(color)
        .font_size(i32::from(theme.text.get(step).size));
    theme
        .font
        .mono
        .iter()
        .fold(span, |s, family| s.font_family(*family))
}
