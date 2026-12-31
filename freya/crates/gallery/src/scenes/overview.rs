//! 두 구현에서 같은 입력과 같은 간격으로 조립하는 화면.
use freya::prelude::*;
use tokens::{Step, Theme, Weight, space};
use ui::{
    button::{Button, ButtonVariant},
    forms::Checkbox,
    input::Input,
    switch::Switch,
    text::text,
};

#[derive(PartialEq)]
pub struct Overview;
impl Component for Overview {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut name = use_state(|| String::from("디자인 시스템"));
        let mut email = use_state(|| true);
        let mut digest = use_state(|| false);
        let mut saved = use_state(|| (String::from("디자인 시스템"), true, false));
        let mut done = use_state(|| false);
        let c = &t.color;
        let title = |s| text(t, Step::Base, Weight::Medium, c.foreground, s);
        let note = |s| text(t, Step::Sm, Weight::Normal, c.muted_foreground, s);
        let row = |heading, description, control: Element| {
            rect()
                .horizontal()
                .width(Size::fill())
                .content(Content::Flex)
                .cross_align(Alignment::Center)
                .child(
                    rect()
                        .width(Size::flex(1.))
                        .spacing(space(1.))
                        .child(title(heading))
                        .child(note(description)),
                )
                .child(control)
        };
        let original = saved.read().clone();
        let unchanged = original == (name.read().clone(), email(), digest());
        let label = if done() && unchanged {
            "저장됨"
        } else {
            "저장하기"
        };
        rect()
            .expanded()
            .padding(Gaps::new_symmetric(space(10.), space(16.)))
            .spacing(space(6.))
            .child(
                rect()
                    .spacing(space(1.))
                    .child(text(
                        t,
                        Step::Xl2,
                        Weight::Semibold,
                        c.foreground,
                        "알림 설정",
                    ))
                    .child(note("작업 공간의 소식을 받을 방법을 선택하세요.")),
            )
            .child(
                rect()
                    .width(Size::fill())
                    .spacing(space(2.))
                    .child(title("작업 공간"))
                    .child(Input::new(name).label("작업 공간")),
            )
            .child(row(
                "이메일 알림",
                "새 댓글과 멘션을 메일로 받습니다.",
                Switch::new(email())
                    .label("이메일 알림")
                    .on_change(move |v| email.set(v))
                    .into_element(),
            ))
            .child(row(
                "주간 요약",
                "매주 월요일에 지난주 변경 내용을 받습니다.",
                Checkbox::new(digest())
                    .label("주간 요약")
                    .on_change(move |v| digest.set(v))
                    .into_element(),
            ))
            .child(
                rect()
                    .horizontal()
                    .main_align(Alignment::End)
                    .width(Size::fill())
                    .spacing(space(2.))
                    .child(
                        Button::new()
                            .variant(ButtonVariant::Outline)
                            .label("취소")
                            .on_press(move |()| {
                                let (n, e, d) = saved.read().clone();
                                name.set(n);
                                email.set(e);
                                digest.set(d);
                                done.set(false);
                            }),
                    )
                    .child(
                        Button::new()
                            .label(label)
                            .enabled(!name.read().clone().trim().is_empty())
                            .on_press(move |()| {
                                saved.set((name.read().clone(), email(), digest()));
                                done.set(true);
                            }),
                    ),
            )
    }
}
