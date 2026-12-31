//! 폼에 쓰는 기본 조각과 조합. 상태와 제출할 값은 창이 소유한다.
//! `demo`는 독립 표본에서만 쓰며 컨트롤은 단독으로도 조립할 수 있다.
use crate::{
    accesskit::{Invalid, Role, Toggled},
    button::{Button, ButtonSize, ButtonVariant},
    face::hairline,
    focus_ring::{FocusRing, focus_ring, shows_ring},
    icon::{Icon, icon},
    key::{KeyInput, KeyPass, forget_press_origin, use_press_keys},
    overlay::{in_group, use_focus_group},
    slot::slot,
    text::text,
    text_area::TextArea,
};
use freya::prelude::*;
use tokens::{Step, Theme, Weight, line, space};

mod activation;
use activation::Press;
pub use activation::{FocusRestorer, Orientation, RovingFocus};
mod actions;
pub use actions::{
    ButtonGroup, ButtonLink, ConfirmSubmit, CopyButton, GoogleAction, GoogleSignInButton,
    GroupPart, ThumbnailButton, icon_button,
};
mod entry;
pub use entry::{
    FormField, Format, HiddenField, InputGroup, RichTextEditor, SearchInput, field_content,
    field_description, field_error, field_group, field_label, field_legend, field_separator,
    field_set, field_title, input_addon, input_button, input_text, markdown_editor_surface,
};
mod secure;
pub use secure::{InputOtp, SecretHandle, SecretInput, use_secret};
mod combo;
pub use combo::{Combobox, NativeSelect, OptionGroup};
mod number;
pub use number::{ColorPicker, ConfiguredSlider, Hsva, Scale, Slider};
mod calendar;
pub use calendar::{
    Calendar, ConfiguredDatePicker, Date, DatePicker, DatePickerVariant, DateRange,
};
mod choice;
pub use choice::{Checkbox, Choice, ChoiceControl, ChoiceKind, ChoiceList, chip};

fn row() -> Rect {
    rect()
        .horizontal()
        .content(Content::Flex)
        .cross_align(Alignment::Center)
        .spacing(space(2.))
}
fn stack() -> Rect {
    rect().width(Size::fill()).spacing(space(2.))
}
fn title(t: &'static Theme, s: impl Into<String>) -> Label {
    text(t, Step::Sm, Weight::Medium, t.color.foreground, s.into())
}
fn hint(t: &'static Theme, s: impl Into<String>) -> Label {
    text(t, Step::Sm, Weight::Normal, t.color.charcoal, s.into())
}
fn small(s: impl Into<String>) -> Button {
    Button::new()
        .size(ButtonSize::Sm)
        .variant(ButtonVariant::Outline)
        .label(s.into())
}

pub fn demo(item: &str) -> Option<Element> {
    calendar::demo(item)
        .or_else(|| number::demo(item))
        .or_else(|| combo::demo(item))
        .or_else(|| secure::demo(item))
        .or_else(|| entry::demo(item))
        .or_else(|| choice::demo(item))
        .or_else(|| actions::demo(item))
}

#[cfg(test)]
mod tests;
