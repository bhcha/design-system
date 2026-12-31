//! 왼쪽 설명과 오른쪽 동작이 경쟁하는 상자에서는 설명만 남은 폭을 쓴다.
use super::atoms::{BadgeVariant, Status, badge};
use super::*;

#[derive(Clone, Copy, PartialEq, Default)]
pub enum PanelTone {
    #[default]
    Default,
    Dark,
    Flat,
    Muted,
}
#[derive(Clone, Copy, PartialEq, Default)]
pub enum CardSize {
    Small,
    #[default]
    Default,
    Large,
}
#[derive(Clone, PartialEq)]
pub struct CardMedia {
    pub cover: bool,
    pub child: Element,
}
impl Component for CardMedia {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut width = use_state(|| 0.);
        let ratio = if self.cover { 2. / 3. } else { 3. / 4. };
        slot(rect(), "card-media")
            .width(Size::fill())
            .background(t.color.muted)
            .on_sized(move |e: Event<SizedEventData>| {
                width.set_if_modified(e.visible_area.width());
            })
            .height(Size::px(width() * ratio))
            .overflow(Overflow::Clip)
            .corner_radius(if self.cover { 0. } else { t.radius.md })
            .child(self.child.clone())
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct Card {
    pub variant: PanelTone,
    pub size: CardSize,
    pub title: Option<String>,
    pub description: Option<String>,
    pub action: Option<Element>,
    pub media: Option<CardMedia>,
    pub content: Vec<Element>,
    pub footer: Option<Element>,
}
impl ChildrenExt for Card {
    fn children_mut(&mut self) -> &mut Vec<Element> {
        &mut self.content
    }
}

impl Card {
    pub fn new(title: impl Into<String>) -> Self {
        Self {
            title: Some(title.into()),
            ..Default::default()
        }
    }
    fn header(&self, t: &Theme, ink: Color, dim: Color) -> Rect {
        let size = if self.size == CardSize::Small {
            Step::Sm
        } else {
            Step::Base
        };
        let title = self
            .title
            .clone()
            .map(|s| slot(text(t, size, Weight::Medium, ink, s), "card-title"));
        let desc = self
            .description
            .clone()
            .map(|s| slot(words(t, Step::Sm, dim, s), "card-description"));
        slot(across(3.), "card-header")
            .cross_align(Alignment::Start)
            .child(
                stack(1.)
                    .width(Size::flex(1.))
                    .maybe_child(title)
                    .maybe_child(desc),
            )
            .maybe_child(
                self.action
                    .clone()
                    .map(|a| slot(rect(), "card-action").child(a)),
            )
    }
    fn footer(&self, t: &Theme, pad: f32) -> Option<Rect> {
        let edge = if self.variant == PanelTone::Dark {
            t.color.on_dark_border
        } else {
            t.color.border
        };
        self.footer.clone().map(|f| {
            slot(stack(0.), "card-footer")
                .child(rule(t).background(edge))
                .child(across(2.).padding(pad).child(f))
        })
    }

    fn surface(&self, t: &Theme, in_group: bool) -> Rect {
        let c = &t.color;
        let (bg, ink, dim) = match self.variant {
            PanelTone::Default | PanelTone::Flat => (c.card, c.card_foreground, c.muted_foreground),
            PanelTone::Muted => (c.muted, c.foreground, c.muted_foreground),
            PanelTone::Dark => (c.surface_dark, c.on_dark, c.on_dark_mute),
        };
        let pad = match self.size {
            CardSize::Small => space(3.),
            CardSize::Default => space(4.),
            CardSize::Large => space(8.),
        };
        let cover = self.media.as_ref().is_some_and(|m| m.cover);
        let top = self.title.is_some() || self.description.is_some() || self.action.is_some();
        let inset = Gaps::new_symmetric(0., pad);
        let border = !in_group && matches!(self.variant, PanelTone::Default | PanelTone::Dark);
        slot(rect(), "card")
            .width(Size::fill())
            .spacing(pad)
            .background(bg)
            .overflow(Overflow::Clip)
            .corner_radius(if in_group { 0. } else { t.radius.xl })
            .padding(Gaps::new(
                if cover { 0. } else { pad },
                0.,
                if self.footer.is_some() { 0. } else { pad },
                0.,
            ))
            .maybe(border, |r| {
                r.border(hairline(if self.variant == PanelTone::Dark {
                    bg
                } else {
                    c.border
                }))
            })
            .maybe_child(
                self.media
                    .clone()
                    .map(|m| stack(0.).maybe(!cover, |r| r.padding(inset)).child(m)),
            )
            .maybe_child(top.then(|| self.header(t, ink, dim).padding(inset)))
            .maybe_child((!self.content.is_empty()).then(|| {
                slot(stack(3.), "card-content")
                    .padding(inset)
                    .children(self.content.clone())
            }))
            .maybe_child(self.footer(t, pad))
    }
}
impl Component for Card {
    fn render(&self) -> impl IntoElement {
        self.surface(use_consume::<&'static Theme>(), false)
    }
}

#[derive(Clone, PartialEq)]
pub struct CardGroup(pub Vec<Card>);
impl Component for CardGroup {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut wide = use_state(|| false);
        let horizontal = wide();
        let mut group = slot(stack(0.), "card-group")
            .overflow(Overflow::Clip)
            .corner_radius(t.radius.xl)
            .border(hairline(t.color.border))
            .a11y_role(Role::Group)
            .on_sized(move |e: Event<SizedEventData>| {
                wide.set_if_modified(e.visible_area.width() >= space(180.));
            })
            .maybe(horizontal, |r| r.horizontal().content(Content::Flex));
        // 앱 톤의 반투명 카드 뒤로 구분선 색이 비치지 않게 경계만 그린다.
        for (index, card) in self.0.iter().enumerate() {
            if index > 0 {
                group = group.child(atoms::separator(t, horizontal));
            }
            group = group.child(
                card.surface(t, true)
                    .maybe(horizontal, |r| r.width(Size::flex(1.))),
            );
        }
        group
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct SectionPanel {
    pub title: String,
    pub description: Option<String>,
    pub meta: Option<String>,
    pub actions: Option<Element>,
    pub children: Vec<Element>,
    pub note: Option<String>,
}
impl ChildrenExt for SectionPanel {
    fn children_mut(&mut self) -> &mut Vec<Element> {
        &mut self.children
    }
}
impl Component for SectionPanel {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let small = |v: String| words(t, Step::Xs, t.color.charcoal, v);
        let title = across(3.)
            .child(heading(t, &self.title, Step::Base, t.color.foreground, 2))
            .maybe_child(self.meta.clone().map(|m| small(m).width(Size::flex(1.))));
        let header = stack(1.)
            .width(Size::flex(1.))
            .child(title)
            .maybe_child(self.description.clone().map(small));
        slot(stack(3.), "section-panel")
            .a11y_role(Role::Section)
            .a11y_alt(self.title.clone())
            .background(t.color.card)
            .border(hairline(t.color.border))
            .corner_radius(t.radius.xl)
            .padding(space(4.))
            .child(across(3.).child(header).maybe_child(self.actions.clone()))
            .children(self.children.clone())
            .maybe_child(self.note.clone().map(small))
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct PageHeader {
    pub title: String,
    pub eyebrow: Option<String>,
    pub description: Option<String>,
    pub actions: Option<Element>,
}
impl Component for PageHeader {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut narrow = use_state(|| false);
        let heading = stack(1.)
            .maybe(!narrow(), |r| r.width(Size::flex(1.)))
            .maybe_child(self.eyebrow.as_ref().map(|v| {
                text(
                    t,
                    Step::Xs,
                    Weight::Medium,
                    t.color.charcoal,
                    v.to_uppercase(),
                )
            }))
            .child(heading(t, &self.title, Step::Xl, t.color.foreground, 1))
            .maybe_child(
                self.description
                    .clone()
                    .map(|v| words(t, Step::Base, t.color.charcoal, v)),
            );
        let r = if narrow() {
            stack(3.)
        } else {
            across(6.).cross_align(Alignment::Start)
        };
        slot(r, "page-header")
            .a11y_role(Role::Header)
            .on_sized(move |e: Event<SizedEventData>| {
                narrow.set_if_modified(e.visible_area.width() < space(112.));
            })
            .child(heading)
            .maybe_child(self.actions.clone())
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct ActionFooter {
    pub sticky: bool,
    pub actions: Vec<Element>,
}
impl ChildrenExt for ActionFooter {
    fn children_mut(&mut self) -> &mut Vec<Element> {
        &mut self.actions
    }
}
impl Component for ActionFooter {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        slot(stack(0.), "action-footer")
            .a11y_role(Role::Footer)
            .maybe(self.sticky, |r| {
                r.position(Position::new_absolute().bottom(0.).left(0.))
                    .layer(Layer::Relative(1))
                    .background(t.color.background)
            })
            .child(rule(t))
            .child(
                row(2.)
                    .padding(if self.sticky {
                        Gaps::new_symmetric(space(3.), space(4.))
                    } else {
                        Gaps::new(space(3.), 0., 0., 0.)
                    })
                    .children(self.actions.clone()),
            )
    }
}

#[derive(Clone, Copy, PartialEq, Default)]
pub enum ItemSize {
    Xs,
    Sm,
    #[default]
    Default,
}
#[derive(Clone, Copy, PartialEq, Default)]
pub enum ItemVariant {
    #[default]
    Default,
    Outline,
    Muted,
}

#[derive(Clone, PartialEq, Default)]
pub struct Item {
    pub title: String,
    pub description: Option<String>,
    pub media: Option<Element>,
    pub actions: Vec<Element>,
    pub header: Option<Element>,
    pub footer: Option<Element>,
    pub size: ItemSize,
    pub variant: ItemVariant,
}
impl Item {
    fn content(&self, t: &Theme) -> Rect {
        let step = if self.size == ItemSize::Xs {
            Step::Xs
        } else {
            Step::Sm
        };
        slot(stack(1.), "item-content")
            .width(Size::flex(1.))
            .child(slot(
                text(
                    t,
                    step,
                    Weight::Medium,
                    t.color.foreground,
                    self.title.clone(),
                ),
                "item-title",
            ))
            .maybe_child(self.description.clone().map(|s| {
                slot(
                    words(
                        t,
                        if self.size == ItemSize::Default {
                            Step::Sm
                        } else {
                            Step::Xs
                        },
                        t.color.muted_foreground,
                        s,
                    ),
                    "item-description",
                )
            }))
    }
    fn row(&self, t: &Theme) -> Rect {
        across(if self.size == ItemSize::Xs { 2. } else { 2.5 })
            .maybe_child(
                self.media
                    .clone()
                    .map(|m| slot(rect(), "item-media").child(m)),
            )
            .child(self.content(t))
            .maybe_child(
                (!self.actions.is_empty())
                    .then(|| slot(row(2.), "item-actions").children(self.actions.clone())),
            )
    }
    fn surface(&self, t: &Theme) -> Rect {
        let pad = match self.size {
            ItemSize::Xs => Gaps::new_symmetric(space(1.5), space(2.)),
            ItemSize::Default if t.is_app() => Gaps::new_symmetric(space(2.25), space(3.75)),
            _ => Gaps::new_symmetric(space(2.5), space(3.)),
        };
        slot(stack(2.), "item")
            .corner_radius(t.radius.lg)
            .padding(pad)
            .maybe(self.variant == ItemVariant::Outline, |r| {
                r.border(hairline(t.color.border))
            })
            .maybe(self.variant == ItemVariant::Muted, |r| {
                r.background(if t.is_app() {
                    t.color.muted
                } else {
                    fade(t.color.muted, 50.)
                })
            })
            .maybe_child(
                self.header
                    .clone()
                    .map(|h| slot(across(2.), "item-header").child(h)),
            )
            .child(self.row(t))
            .maybe_child(
                self.footer
                    .clone()
                    .map(|f| slot(across(2.), "item-footer").child(f)),
            )
    }
}
impl Component for Item {
    fn render(&self) -> impl IntoElement {
        self.surface(use_consume::<&'static Theme>())
    }
}

#[derive(Clone, PartialEq)]
pub struct ItemButton {
    pub item: Item,
    pub on_press: EventHandler<()>,
    pub disabled: bool,
}
impl Component for ItemButton {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut item = self.item.clone();
        item.actions.clear();
        let name = item.title.clone();
        let surface = item.surface(t);
        if self.disabled {
            return surface
                .a11y_role(Role::Button)
                .a11y_enabled(false)
                .opacity(0.5)
                .into_element();
        }
        Pressable::new(surface, name, self.on_press.clone(), t).into_element()
    }
}

pub fn item_separator(t: &Theme, vertical: bool) -> Rect {
    slot(super::atoms::separator(t, vertical), "item-separator")
}

#[derive(Clone, PartialEq, Default)]
pub struct ItemGroup {
    pub rows: Vec<(String, Element)>,
    pub divided: bool,
}
impl Component for ItemGroup {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        slot(stack(if self.divided { 0. } else { 4. }), "item-group")
            .a11y_role(Role::List)
            .children(self.rows.iter().enumerate().map(|(i, (id, child))| {
                stack(0.)
                    .key(id)
                    .a11y_role(Role::ListItem)
                    .maybe_child((self.divided && i > 0).then(|| item_separator(t, false)))
                    .child(stack(0.).key("row").child(child.clone()))
                    .into_element()
            }))
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct Alert {
    pub title: String,
    pub description: Option<String>,
    pub icon: Option<Icon>,
    pub action: Option<Element>,
    pub destructive: bool,
}
impl Component for Alert {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let (bg, ink, edge, dim) = if self.destructive {
            let fill = if t.is_app() {
                c.status_danger_soft
            } else {
                c.card
            };
            (
                fill,
                c.destructive,
                if t.is_app() {
                    fade(c.status_danger, 35.)
                } else {
                    c.border
                },
                fade(c.destructive, 90.),
            )
        } else {
            (c.card, c.card_foreground, c.border, c.muted_foreground)
        };
        let title = slot(
            text(t, Step::Sm, Weight::Medium, ink, self.title.clone()),
            "alert-title",
        );
        let description = self
            .description
            .clone()
            .map(|s| slot(words(t, Step::Sm, dim, s), "alert-description"));
        let action = self
            .action
            .clone()
            .map(|a| slot(rect(), "alert-action").child(a));
        // 제목과 설명을 함께 쓸 때 동작은 설명 다음 줄에 놓는다.
        let mut narrow = use_state(|| false);
        let below = self.description.is_some() || narrow();
        let copy = stack(0.5).child(title).maybe_child(description);
        let body = if below {
            stack(2.).child(copy).maybe_child(action)
        } else {
            across(3.)
                .child(copy.width(Size::flex(1.)))
                .maybe_child(action)
        };
        slot(across(2.), "alert")
            .on_sized(move |e: Event<SizedEventData>| {
                narrow.set_if_modified(e.area.width() < space(96.));
            })
            .cross_align(Alignment::Start)
            .a11y_role(Role::Alert)
            .background(bg)
            .border(hairline(edge))
            .corner_radius(t.radius.lg)
            .padding(Gaps::new_symmetric(
                space(2.) + line::HAIRLINE,
                space(2.5) + line::HAIRLINE,
            ))
            .maybe_child(self.icon.map(|i| {
                rect()
                    .padding(Gaps::new(space(0.5), 0., 0., 0.))
                    .child(icon(i, space(4.), ink))
            }))
            .child(body.width(Size::flex(1.)))
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct ResultCallout {
    pub title: Option<String>,
    pub message: String,
    pub tone: Status,
    pub inline: bool,
    pub live: bool,
}
impl Component for ResultCallout {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let (bg, ink) = self.tone.palette(t);
        let edge = if self.tone == Status::Neutral {
            t.color.border
        } else {
            ink
        };
        let body = if self.inline {
            let mut line = crate::text::rich(t, Step::Base, Weight::Normal, ink);
            if let Some(title) = &self.title {
                line = line.span(crate::text::span(t, Weight::Semibold, format!("{title} ")));
            }
            stack(0.)
                .padding(space(4.))
                .child(line.span(crate::text::span(t, Weight::Normal, self.message.clone())))
        } else {
            stack(1.)
                .padding(space(3.))
                .maybe_child(
                    self.title
                        .clone()
                        .map(|s| text(t, Step::Base, Weight::Semibold, ink, s)),
                )
                .child(words(t, Step::Base, ink, &self.message))
        };
        let r = slot(stack(0.), "alert").maybe(self.live, |r| {
            r.a11y_role(Role::Status)
                .a11y_builder(|n| n.set_live(Live::Polite))
        });
        if self.inline {
            r.corner_radius(t.radius.control).background(bg).child(body)
        } else {
            r.background(edge)
                .corner_radius(t.radius.sm)
                .padding(Gaps::new(0., 0., 0., line::QUOTE))
                .child(body.background(bg).corner_radius(CornerRadius::new(
                    t.radius.inner,
                    t.radius.sm,
                    t.radius.sm,
                    t.radius.inner,
                )))
        }
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct PromoBanner {
    pub ad: bool,
    pub title: Option<String>,
    pub description: Option<String>,
    pub media: Option<Element>,
    pub action: Option<Element>,
    pub on_close: Option<EventHandler<()>>,
    pub reserve_lines: usize,
    pub heading_level: usize,
}
impl Component for PromoBanner {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut narrow = use_state(|| false);
        let label = if self.ad { "광고" } else { "안내" };
        let reserved = self.reserve_lines.clamp(0, 2);
        let text_height = (1 + reserved) as f32 * f32::from(t.text.get(Step::Sm).line);
        let reserve = space(6.)
            + if narrow() {
                text_height + space(2.) + t.control.sm
            } else {
                text_height.max(t.control.sm)
            };
        let container = slot(rect(), "promo-banner")
            .width(Size::fill())
            .on_sized(move |e: Event<SizedEventData>| {
                narrow.set_if_modified(e.area.width() < space(192.));
            })
            .maybe(reserved != 0, |r| r.min_height(Size::px(reserve)));
        let Some(title) = self.title.as_deref().filter(|v| !v.trim().is_empty()) else {
            return hidden(container);
        };
        let badge_variant = if self.ad {
            BadgeVariant::Outline
        } else {
            BadgeVariant::Secondary
        };
        let line = across(2.)
            .cross_align(Alignment::Start)
            .child(badge(t, label, badge_variant))
            .child(
                rect()
                    .width(Size::flex(1.))
                    .maybe((2..=6).contains(&self.heading_level), |r| {
                        let level = self.heading_level;
                        r.a11y_role(Role::Heading)
                            .a11y_builder(move |n| n.set_level(level))
                    })
                    .child(text(
                        t,
                        Step::Sm,
                        Weight::Semibold,
                        t.color.foreground,
                        title.to_owned(),
                    )),
            );
        let content = stack(0.)
            .width(if narrow() {
                Size::fill()
            } else {
                Size::flex(1.)
            })
            .child(line)
            .maybe_child(self.description.clone().map(|s| {
                slot(
                    words(t, Step::Sm, t.color.muted_foreground, s),
                    "promo-banner-description",
                )
            }));
        let main = slot(
            if narrow() { stack(2.) } else { across(3.) },
            "promo-banner-main",
        );
        container
            .a11y_role(Role::Region)
            .a11y_alt(format!("{label} {title}"))
            .padding(space(3.))
            .background(t.color.card)
            .corner_radius(t.radius.lg)
            .border(hairline(t.color.border))
            .child(
                across(3.)
                    .maybe(narrow(), |r| r.cross_align(Alignment::Start))
                    .maybe_child(self.media.clone().map(|m| {
                        rect()
                            .width(Size::px(space(15.)))
                            .height(Size::px(space(10.)))
                            .corner_radius(t.radius.sm)
                            .overflow(Overflow::Clip)
                            .child(m)
                    }))
                    .child(
                        main.width(Size::flex(1.)).child(content).maybe_child(
                            self.action
                                .clone()
                                .map(|a| slot(rect(), "promo-banner-action").child(a)),
                        ),
                    )
                    .maybe_child(self.on_close.clone().map(|close| {
                        Button::new()
                            .size(ButtonSize::IconSm)
                            .variant(ButtonVariant::Ghost)
                            .a11y_label("닫기")
                            .icon_start(Icon::X)
                            .on_press(close)
                    })),
            )
    }
}

#[derive(Clone, PartialEq, Default)]
pub struct Empty {
    pub title: String,
    pub description: String,
    pub media: Option<Element>,
    pub content: Vec<Element>,
}
impl ChildrenExt for Empty {
    fn children_mut(&mut self) -> &mut Vec<Element> {
        &mut self.content
    }
}
impl Component for Empty {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let header = slot(stack(if t.is_app() { 1.5 } else { 2. }), "empty-header")
            .cross_align(Alignment::Center)
            .maybe_child(self.media.clone().map(|m| {
                slot(rect(), "empty-media")
                    .padding(Gaps::new(0., 0., space(2.), 0.))
                    .child(m)
            }))
            .child(slot(
                text(
                    t,
                    if t.is_app() { Step::Xl } else { Step::Sm },
                    if t.is_app() {
                        Weight::Semibold
                    } else {
                        Weight::Medium
                    },
                    t.color.foreground,
                    self.title.clone(),
                ),
                "empty-title",
            ))
            .child(slot(
                words(
                    t,
                    if t.is_app() { Step::Xs } else { Step::Sm },
                    t.color.muted_foreground,
                    &self.description,
                ),
                "empty-description",
            ));
        slot(stack(4.), "empty")
            .padding(space(6.))
            .cross_align(Alignment::Center)
            .child(header)
            .maybe_child(
                (!self.content.is_empty())
                    .then(|| slot(row(2.), "empty-content").children(self.content.clone())),
            )
    }
}

#[derive(Clone, Copy, PartialEq, Default)]
pub enum EmptyTone {
    #[default]
    Neutral,
    Error,
    Note,
}
#[derive(Clone, PartialEq, Default)]
pub struct EmptyState {
    pub title: Option<String>,
    pub description: String,
    pub tone: EmptyTone,
    pub action: Option<Element>,
}
impl Component for EmptyState {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let (ink, bg, edge) = match self.tone {
            EmptyTone::Neutral => (c.foreground, c.muted, c.border),
            EmptyTone::Error => (c.status_danger, c.status_danger_soft, c.status_danger),
            EmptyTone::Note => {
                return stack(0.).child(words(t, Step::Xs, c.charcoal, &self.description));
            }
        };
        slot(stack(2.), "empty")
            .padding(space(4.))
            .background(bg)
            .corner_radius(t.radius.lg)
            .border(hairline(edge))
            .maybe_child(
                self.title
                    .clone()
                    .map(|s| text(t, Step::Base, Weight::Semibold, ink, s)),
            )
            .child(words(t, Step::Base, c.charcoal, &self.description))
            .maybe_child(self.action.clone())
    }
}

pub fn cta_strip_dark(t: &Theme, title: &str, action: Option<Element>) -> Rect {
    slot(across(4.), "cta-strip")
        .background(t.color.surface_dark)
        .corner_radius(t.radius.lg)
        .padding(Gaps::new_symmetric(space(6.), space(8.)))
        .child(heading(t, title, Step::Xl2, t.color.on_dark, 2).width(Size::flex(1.)))
        .maybe_child(action)
}

pub fn feature_bullet(t: &Theme, feature: &str, dark: bool) -> Rect {
    let (ink, dim) = if dark {
        (t.color.on_dark, t.color.on_dark_mute)
    } else {
        (t.color.foreground, t.color.charcoal)
    };
    across(2.)
        .a11y_role(Role::ListItem)
        .child(icon(Icon::Check, space(4.), ink))
        .child(words(t, Step::Sm, dim, feature).width(Size::flex(1.)))
}

#[derive(Clone, PartialEq, Default)]
pub struct PricingCard {
    pub name: String,
    pub price: String,
    pub period: Option<String>,
    pub tagline: Option<String>,
    pub icon: Option<Icon>,
    pub features: Vec<String>,
    pub action: Option<Element>,
    pub dark: bool,
}
impl Component for PricingCard {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let c = &t.color;
        let (bg, edge, ink, secondary) = if self.dark {
            (c.surface_dark, c.surface_dark, c.on_dark, c.on_dark_mute)
        } else {
            (c.background, c.border, c.foreground, c.charcoal)
        };
        let price = row(1.)
            .child(text(t, Step::Xl3, Weight::Medium, ink, self.price.clone()))
            .maybe_child(
                self.period
                    .clone()
                    .map(|p| words(t, Step::Sm, secondary, p)),
            );
        let header = stack(2.)
            .child(
                rect()
                    .a11y_role(Role::Heading)
                    .a11y_builder(|n| n.set_level(3))
                    .child(text(t, Step::Xl, Weight::Medium, ink, self.name.clone())),
            )
            .maybe_child(
                self.tagline
                    .clone()
                    .map(|s| words(t, Step::Sm, secondary, s)),
            );
        let features = (!self.features.is_empty()).then(|| {
            stack(2.).a11y_role(Role::List).children(
                self.features
                    .iter()
                    .map(|f| feature_bullet(t, f, self.dark).into_element()),
            )
        });
        slot(stack(4.), "pricing-card")
            .a11y_role(Role::Article)
            .a11y_alt(self.name.clone())
            .padding(space(8.) + line::HAIRLINE)
            .corner_radius(t.radius.lg)
            .border(hairline(edge))
            .background(bg)
            .maybe_child(self.icon.map(|i| icon(i, space(5.), ink)))
            .child(header)
            .child(price)
            .maybe_child(self.action.clone().map(crate::button::FillButtonWidth))
            .maybe_child(features.is_some().then(|| {
                rule(t).background(if self.dark {
                    c.on_dark_border
                } else {
                    c.border
                })
            }))
            .maybe_child(features)
    }
}

pub fn quote_block(t: &Theme, body: &str, source: &str, plain: bool) -> Rect {
    let block = stack(1.)
        .a11y_role(Role::Figure)
        .child(rect().a11y_role(Role::Blockquote).child(words(
            t,
            Step::Base,
            t.color.foreground,
            body,
        )))
        .child(
            row(0.)
                .a11y_role(Role::FigureCaption)
                .maybe_child(
                    plain.then(|| hidden(rect().child(words(t, Step::Xs, t.color.charcoal, "— ")))),
                )
                .child(words(t, Step::Xs, t.color.charcoal, source)),
        );
    if plain {
        block
    } else {
        block
            .background(t.color.muted)
            .corner_radius(t.radius.sm)
            .border(hairline(t.color.primary).width(BorderWidth {
                left: line::QUOTE,
                ..Default::default()
            }))
            .padding(Gaps::new(
                space(2.),
                space(3.),
                space(2.),
                space(3.) + line::QUOTE,
            ))
    }
}

#[derive(PartialEq)]
struct Sample(String);
impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let mut closed = use_state(|| false);
        let mut active = use_state(|| false);
        let action = Action("저장", "저장됨").into_element();
        let body = words(
            t,
            Step::Base,
            t.color.foreground,
            "기본 설정은 다음에 열 때도 유지됩니다.",
        );
        match self.0.as_str() {
            "card" => CardGroup(vec![
                Card {
                    description: Some("현재 선택한 언어".into()),
                    action: Some(badge(t, "기본", BadgeVariant::Secondary).into_element()),
                    ..Card::new("언어")
                }
                .child(words(t, Step::Sm, t.color.foreground, "한국어")),
                Card {
                    description: Some("검색과 표시에 사용".into()),
                    ..Card::new("시간대")
                }
                .child(words(t, Step::Sm, t.color.foreground, "서울")),
            ])
            .into_element(),
            "section-panel" => SectionPanel {
                title: "일반 설정".into(),
                actions: Some(action),
                description: Some("개인 환경에 적용됩니다.".into()),
                meta: Some("3개 항목".into()),
                note: Some("언제든지 변경할 수 있습니다.".into()),
                ..Default::default()
            }
            .child(body)
            .into_element(),
            "page-header" => PageHeader {
                title: "작업 기록".into(),
                eyebrow: Some("HISTORY".into()),
                description: Some("최근 30일 동안의 변경 내용입니다.".into()),
                actions: Some(Action("내보내기", "내보냄").into_element()),
            }
            .into_element(),
            "action-footer" => ActionFooter::default()
                .child(
                    Button::new()
                        .variant(ButtonVariant::Outline)
                        .label("취소")
                        .on_press(move |()| closed.toggle()),
                )
                .child(action)
                .maybe_child(closed().then(|| words(t, Step::Sm, t.color.charcoal, "취소됨")))
                .into_element(),
            "item" => ItemGroup {
                divided: true,
                rows: vec![
                    (
                        "location".into(),
                        Item {
                            title: "저장 공간".into(),
                            description: Some("사용 중인 공간을 확인합니다.".into()),
                            media: Some(
                                icon(Icon::HardDrive, t.control.icon, t.color.foreground)
                                    .into_element(),
                            ),
                            actions: vec![
                                badge(t, "128 MB", BadgeVariant::Secondary).into_element(),
                            ],
                            ..Default::default()
                        }
                        .into_element(),
                    ),
                    (
                        "toggle".into(),
                        ItemButton {
                            item: Item {
                                title: if active() {
                                    "자동 저장 켜짐"
                                } else {
                                    "자동 저장 꺼짐"
                                }
                                .into(),
                                variant: ItemVariant::Muted,
                                ..Default::default()
                            },
                            disabled: false,
                            on_press: EventHandler::from(move |()| active.toggle()),
                        }
                        .into_element(),
                    ),
                ],
            }
            .into_element(),
            "alert" => Alert {
                title: "파일을 저장할 수 없습니다.".into(),
                description: Some("저장할 공간을 확인하세요.".into()),
                icon: Some(Icon::Info),
                action: Some(Action("다시 시도", "저장됨").into_element()),
                destructive: true,
            }
            .into_element(),
            "result-callout" => ResultCallout {
                tone: Status::Ok,
                title: Some("저장 완료".into()),
                message: "변경 사항 3건을 반영했습니다.".into(),
                ..Default::default()
            }
            .into_element(),
            "promo-banner" if closed() => Button::new()
                .label("다시 보기")
                .on_press(move |()| closed.set(false))
                .into_element(),
            "promo-banner" => PromoBanner {
                title: Some("새 기능을 확인해 보세요".into()),
                description: Some("최근 작업을 한눈에 볼 수 있습니다.".into()),
                action: Some(Action("확인", "확인함").into_element()),
                on_close: Some(EventHandler::from(move |()| closed.set(true))),
                ..Default::default()
            }
            .into_element(),
            "empty" => Empty {
                title: "새로운 작업".into(),
                description: "첫 작업을 추가해 보세요.".into(),
                media: Some(
                    rect()
                        .width(Size::px(space(8.)))
                        .height(Size::px(space(8.)))
                        .background(t.color.muted)
                        .corner_radius(t.radius.lg)
                        .center()
                        .child(icon(Icon::Sparkle, space(4.), t.color.foreground))
                        .into_element(),
                ),
                ..Default::default()
            }
            .child(Action("작업 추가", "추가됨"))
            .into_element(),
            "empty-state" => EmptyState {
                title: Some("검색 결과가 없습니다.".into()),
                description: "다른 단어로 검색하거나 필터를 지워 보세요.".into(),
                action: Some(Action("필터 지우기", "필터 없음").into_element()),
                ..Default::default()
            }
            .into_element(),
            "cta-strip" => cta_strip_dark(
                t,
                "첫 번째 작업을 시작해 보세요.",
                Some(Action("시작하기", "시작됨").into_element()),
            )
            .into_element(),
            "pricing-card" => PricingCard {
                name: "개인".into(),
                price: "무료".into(),
                period: Some("매월".into()),
                tagline: Some("개인 작업을 위한 기본 도구".into()),
                features: vec!["문서 100개".into(), "버전 기록 30일".into()],
                action: Some(Action("선택", "선택됨").into_element()),
                ..Default::default()
            }
            .into_element(),
            "quote-block" => quote_block(
                t,
                "같은 단계의 정보는 같은 위치에서 시작합니다.",
                "화면 구성 원칙",
                false,
            )
            .into_element(),
            _ => unreachable!(),
        }
    }
}
pub(super) fn demo(item: &str) -> Option<Element> {
    matches!(
        item,
        "card"
            | "section-panel"
            | "page-header"
            | "action-footer"
            | "item"
            | "alert"
            | "result-callout"
            | "promo-banner"
            | "empty"
            | "empty-state"
            | "cta-strip"
            | "pricing-card"
            | "quote-block"
    )
    .then(|| Sample(item.into()).into_element())
}
