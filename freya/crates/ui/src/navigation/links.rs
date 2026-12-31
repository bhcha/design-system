//! 경로, 문서 탐색, 쪽 번호. 이동을 요청하면 경로 ID를 on_navigate로 넘긴다.
use super::*;

#[derive(Clone, PartialEq, Default)]
pub struct Route {
    pub current: Option<State<String>>,
    pub on_navigate: Option<EventHandler<String>>,
}
impl Route {
    pub fn new(current: State<String>) -> Self {
        Self {
            current: Some(current),
            on_navigate: None,
        }
    }
    fn active(&self, id: &str) -> bool {
        self.current.is_some_and(|s| s.read().as_str() == id)
    }
    pub(super) fn go(&self, id: &str) {
        if let Some(mut state) = self.current {
            state.set_if_modified(id.to_owned())
        }
        if let Some(cb) = &self.on_navigate {
            cb.call(id.to_owned());
        }
    }
    pub(super) fn link(
        &self,
        slot: &'static str,
        item: &NavLink,
        content: impl IntoElement,
    ) -> Action {
        let id = item.id.clone();
        let route = self.clone();
        Action::new(slot, item.label.clone(), content, move |()| route.go(&id))
            .enabled(!item.disabled)
            .role(AccessibilityRole::Link)
            .selected(self.active(&item.id))
    }
    fn text(&self, t: &Theme, item: &NavLink, step: Step) -> Label {
        let active = self.active(&item.id);
        let ink = if item.disabled {
            t.color.mute
        } else if active {
            t.color.foreground
        } else {
            t.color.muted_foreground
        };
        text(
            t,
            step,
            if active {
                Weight::Semibold
            } else {
                Weight::Normal
            },
            ink,
            item.label.clone(),
        )
        .max_lines(1)
        .text_overflow(TextOverflow::Ellipsis)
    }
}

#[derive(Clone, PartialEq)]
pub struct Breadcrumb {
    pub label: String,
    pub items: Vec<NavLink>,
    pub route: Route,
    /// 왼쪽 첫 항목과 끝에서부터 남기는 항목 수를 합한 값.
    pub max_visible: Option<usize>,
}
impl Breadcrumb {
    pub fn new(items: impl IntoIterator<Item = NavLink>, route: Route) -> Self {
        Self {
            label: "탐색 경로".into(),
            items: items.into_iter().collect(),
            route,
            max_visible: None,
        }
    }
    fn trail(&self, t: &Theme, path: bool) -> Rect {
        let step = if path { Step::Xs } else { Step::Sm };
        let len = self.items.len();
        let skipped = len.saturating_sub(self.max_visible.unwrap_or(len).max(2));
        let mut list = slot(row(), "breadcrumb-list")
            .spacing(space(1.5))
            .a11y_role(AccessibilityRole::List);
        for (i, item) in self.items.iter().enumerate() {
            if i > 1 && i <= skipped {
                continue;
            }
            if i != 0 {
                let separator = slot(row(), "breadcrumb-separator")
                    .spacing(space(1.))
                    .a11y_builder(|n| n.set_hidden())
                    .child(note(t, if path { "/" } else { "›" }))
                    .maybe_child(if path {
                        item.detail.clone().map(|label| {
                            rect()
                                .padding(Gaps::new_symmetric(space(0.5), space(1.)))
                                .background(t.color.muted)
                                .corner_radius(t.radius.sm)
                                .child(note(t, label))
                        })
                    } else {
                        None
                    });
                list = list.child(separator);
            }
            let node = if i == 1 && skipped > 0 {
                slot(rect(), "breadcrumb-ellipsis")
                    .a11y_alt("생략")
                    .child(icon(
                        Icon::Ellipsis,
                        t.control.icon,
                        t.color.muted_foreground,
                    ))
                    .into_element()
            } else if i + 1 == len {
                slot(rect(), "breadcrumb-page")
                    .a11y_role(AccessibilityRole::Link)
                    .a11y_enabled(false)
                    .a11y_builder(|n| n.set_aria_current(accesskit::AriaCurrent::Page))
                    .child(text(
                        t,
                        step,
                        Weight::Medium,
                        t.color.foreground,
                        item.label.clone(),
                    ))
                    .into_element()
            } else {
                self.route
                    .link("breadcrumb-link", item, self.route.text(t, item, step))
                    .plain()
                    .into_element()
            };
            list = list.child(
                slot(rect(), "breadcrumb-item")
                    .key(&item.id)
                    .a11y_role(AccessibilityRole::ListItem)
                    .child(node),
            );
        }
        slot(rect(), "breadcrumb")
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt(self.label.clone())
            .child(list)
    }
}
impl Component for Breadcrumb {
    fn render(&self) -> impl IntoElement {
        self.trail(use_consume::<&'static Theme>(), false)
    }
}
/// 각 항목의 detail이 바로 앞 구분자에 붙는 관계 이름이다.
#[derive(Clone, PartialEq)]
pub struct PathBreadcrumb(pub Breadcrumb);
impl Component for PathBreadcrumb {
    fn render(&self) -> impl IntoElement {
        self.0.trail(use_consume::<&'static Theme>(), true)
    }
}

#[derive(Clone, PartialEq)]
pub struct Pagination {
    pub total: usize,
    pub page: State<usize>,
    pub on_change: Option<EventHandler<usize>>,
}
impl Pagination {
    pub fn new(total: usize, page: State<usize>) -> Self {
        Self {
            total,
            page,
            on_change: None,
        }
    }
    fn pages(total: usize, current: usize) -> Vec<Option<usize>> {
        if total <= 5 {
            return (1..=total).map(Some).collect();
        }
        let start = current.saturating_sub(1).max(1).min(total - 2);
        let end = start + 2;
        let mut pages = Vec::new();
        if start > 1 {
            pages.push(None);
        }
        pages.extend((start..=end).map(Some));
        if end < total {
            pages.push(None);
        }
        pages
    }
    fn link(
        &self,
        t: &Theme,
        page: usize,
        active: bool,
        label: String,
        kind: &'static str,
    ) -> Action {
        let mut state = self.page;
        let cb = self.on_change.clone();
        let disabled = page == 0 || page > self.total;
        let number = kind == "pagination-link";
        let surface = slot(rect(), "pagination-item")
            .center()
            .height(Size::px(t.control.default))
            .min_width(Size::px(t.control.default))
            .corner_radius(t.radius.full)
            .maybe(active, |r| r.border(hairline(t.color.hairline_strong)))
            .maybe(!number, |r| r.padding(Gaps::new_symmetric(0., space(3.))))
            .child(text(
                t,
                Step::Sm,
                Weight::Medium,
                if disabled {
                    t.color.mute
                } else {
                    t.color.foreground
                },
                label.clone(),
            ));
        Action::new(
            kind,
            if number {
                format!("{page}페이지")
            } else {
                label
            },
            surface,
            move |()| {
                state.set_if_modified(page);
                if let Some(cb) = &cb {
                    cb.call(page);
                }
            },
        )
        .radius(t.radius.full)
        .enabled(!disabled)
        .role(AccessibilityRole::Link)
        .selected(active)
    }
}
impl Component for Pagination {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        if self.total == 0 {
            return rect();
        }
        let active = (self.page)().clamp(1, self.total);
        let mut content = slot(row(), "pagination-content")
            .spacing(space(1.))
            .child(self.link(t, active - 1, false, "‹ 이전".into(), "pagination-previous"));
        for item in Self::pages(self.total, active) {
            content = match item {
                Some(n) => content.child(rect().key(n).child(self.link(
                    t,
                    n,
                    n == active,
                    n.to_string(),
                    "pagination-link",
                ))),
                None => content.child(
                    slot(rect(), "pagination-ellipsis")
                        .width(Size::px(t.control.default))
                        .center()
                        .a11y_alt("페이지 생략")
                        .child(icon(Icon::Ellipsis, t.control.icon, t.color.foreground)),
                ),
            };
        }
        slot(rect(), "pagination")
            .width(Size::fill())
            .center()
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt("페이지 이동")
            .child(content.child(self.link(
                t,
                active.checked_add(1).unwrap_or_default(),
                false,
                "다음 ›".into(),
                "pagination-next",
            )))
    }
}

#[derive(Clone, PartialEq)]
pub struct SideNav {
    pub title: String,
    pub groups: Vec<NavGroup>,
    pub route: Route,
    pub compact: bool,
    pub descriptions: bool,
}
impl SideNav {
    pub fn new(title: impl Into<String>, groups: Vec<NavGroup>, route: Route) -> Self {
        Self {
            title: title.into(),
            groups,
            route,
            compact: false,
            descriptions: true,
        }
    }
}
impl Component for SideNav {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let groups = self.groups.iter().map(|group| {
            let links = group.items.iter().map(|item| {
                let active = self.route.active(&item.id);
                let copy = rect()
                    .width(Size::flex(1.))
                    .child(self.route.text(t, item, Step::Sm))
                    .maybe_child(item.detail.as_ref().filter(|_| self.descriptions).map(|s| {
                        note(t, s)
                            .max_lines(1)
                            .text_overflow(TextOverflow::Ellipsis)
                    }));
                let panel = row()
                    .width(Size::fill())
                    .padding(Gaps::new_symmetric(
                        if self.compact { space(1.) } else { space(2.) },
                        space(2.),
                    ))
                    .min_height(Size::px(t.control.sm))
                    .child(copy)
                    .maybe_child(item.count.map(|n| note(t, n.to_string())));
                wide()
                    .key(&item.id)
                    .child(
                        self.route
                            .link("side-nav-link", item, panel)
                            .width(Size::fill())
                            .highlight(active),
                    )
                    .into_element()
            });
            wide()
                .key(&group.title)
                .spacing(space(1.))
                .child(note(t, &group.title))
                .children(links)
                .into_element()
        });
        slot(wide(), "side-nav")
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt(self.title.clone())
            .padding(space(2.))
            .spacing(space(3.))
            .child(heading(t, &self.title))
            .children(groups)
    }
}

#[derive(Clone, PartialEq)]
pub struct DocsSideNav {
    pub title: String,
    pub groups: Vec<NavGroup>,
    pub route: Route,
}
impl Component for DocsSideNav {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let groups = self.groups.iter().map(|g| {
            let entries = g.items.iter().map(|item| {
                wide()
                    .key(&item.id)
                    .child(
                        self.route
                            .link(
                                "docs-link",
                                item,
                                wide()
                                    .padding(Gaps::new_symmetric(space(1.5), 0.))
                                    .child(self.route.text(t, item, Step::Sm)),
                            )
                            .width(Size::fill())
                            .plain(),
                    )
                    .into_element()
            });
            let links = wide()
                .border(hairline(t.color.border).width(BorderWidth {
                    left: line::HAIRLINE,
                    ..Default::default()
                }))
                .padding(Gaps::new(0., 0., 0., space(2.5)))
                .children(entries);
            wide()
                .key(&g.title)
                .child(Collapsible::new(&g.title, links).opened(!g.collapsed))
                .into_element()
        });
        slot(wide(), "docs-side-nav")
            .padding(space(4.))
            .spacing(space(3.))
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt(self.title.clone())
            .child(heading(t, &self.title))
            .children(groups)
    }
}
#[derive(Clone, PartialEq)]
pub struct DocsToc {
    pub title: String,
    pub items: Vec<NavLink>,
    pub route: Route,
}
impl Component for DocsToc {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let items = self.items.iter().map(|entry| {
            let color = if self.route.active(&entry.id) {
                t.color.primary
            } else {
                t.color.border
            };
            let panel = wide()
                .border(hairline(color).width(BorderWidth {
                    left: line::QUOTE,
                    ..Default::default()
                }))
                .padding(Gaps::new_symmetric(space(1.), space(3.)))
                .child(self.route.text(t, entry, Step::Xs));
            wide()
                .key(&entry.id)
                .child(
                    self.route
                        .link("docs-toc-link", entry, panel)
                        .width(Size::fill()),
                )
                .into_element()
        });
        slot(wide(), "docs-toc")
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt(self.title.clone())
            .padding(space(4.))
            .spacing(space(1.))
            .child(heading(t, &self.title))
            .children(items)
    }
}

#[derive(Clone, PartialEq)]
pub struct DocsPager {
    pub previous: Option<NavLink>,
    pub next: Option<NavLink>,
    pub route: Route,
}
impl Component for DocsPager {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        if self.previous.is_none() && self.next.is_none() {
            return rect();
        }
        let narrow = Platform::get().current_window().root_size.read().width < SM;
        let cards = [(&self.previous, false), (&self.next, true)]
            .into_iter()
            .filter(|(item, _)| !narrow || item.is_some())
            .map(|(item, is_next)| {
                let cell = rect().width(if narrow { Size::fill() } else { Size::flex(1.) });
                let Some(entry) = item else {
                    return cell.into_element();
                };
                let ink = t.color.card_foreground;
                let caption = if is_next {
                    "다음 문서"
                } else {
                    "이전 문서"
                };
                let arrow = || {
                    rect().rotate(if is_next { 90. } else { -90. }).child(icon(
                        Icon::ArrowUp,
                        t.space(4.),
                        ink,
                    ))
                };
                let title = text(t, Step::Sm, Weight::Medium, ink, entry.label.clone())
                    .width(Size::flex(1.))
                    .maybe(is_next, |l| l.text_align(TextAlign::End));
                let content = wide()
                    .spacing(t.space(2.))
                    .padding(t.space(4.))
                    .maybe(is_next, |r| r.cross_align(Alignment::End))
                    .child(note(t, caption))
                    .child(
                        row()
                            .width(Size::fill())
                            .spacing(t.space(2.))
                            .maybe(!is_next, |r| r.child(arrow()))
                            .child(title)
                            .maybe(is_next, |r| r.child(arrow())),
                    );
                cell.background(t.color.card)
                    .corner_radius(t.radius.xl)
                    .border(crate::face::outline(t.color.border))
                    .child(
                        self.route
                            .link("docs-pager-link", entry, content)
                            .outside_ring()
                            .width(Size::fill())
                            .radius(t.radius.xl),
                    )
                    .into_element()
            });
        slot(wide(), "docs-pager")
            .maybe(!narrow, |r| r.horizontal().content(Content::Flex))
            .spacing(t.space(4.))
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt("문서 이동")
            .children(cards)
    }
}

#[derive(Clone, PartialEq)]
pub struct GlobalNav {
    pub brand: String,
    pub items: Vec<NavLink>,
    pub actions: Vec<Element>,
    pub route: Route,
}
impl Component for GlobalNav {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let width = Platform::get().current_window().root_size.read().width;
        let compact = width < LG;
        let mut tray_width = use_state(|| width - space(12.));
        let link_padding = Gaps::new_symmetric(0., t.pick(0., space(3.)));
        let mut links = row().spacing(space(6.)).maybe(compact, |r| {
            r.width(Size::fill())
                .content(Content::wrap_spacing(space(4.)))
                .padding(Gaps::new(0., 0., space(4.), 0.))
                .on_sized(move |e: Event<SizedEventData>| {
                    tray_width.set_if_modified(e.area.width())
                })
        });
        for item in &self.items {
            // 접힌 메뉴에서는 남은 폭에 먼저 말줄임하면 줄바꿈에 필요한 너비를 잃는다.
            let label = text(
                t,
                t.pick(Step::Sm, Step::Base),
                Weight::Medium,
                if item.disabled {
                    t.color.mute
                } else {
                    t.color.foreground
                },
                item.label.clone(),
            )
            .max_lines(1)
            .text_overflow(TextOverflow::Ellipsis)
            .maybe(self.route.active(&item.id), |label| {
                label.text_decoration(TextDecoration::Underline)
            })
            .maybe(compact, |label| {
                label
                    .text_overflow(TextOverflow::Clip)
                    .overflow(Overflow::Clip)
                    .max_width(Size::px((tray_width() - link_padding.horizontal()).max(0.)))
            });
            links = links.child(
                rect().key(&item.id).child(
                    self.route
                        .link(
                            "global-nav-link",
                            item,
                            rect()
                                .height(Size::px(space(6.)))
                                .main_align(Alignment::Center)
                                .padding(link_padding)
                                .child(label),
                        )
                        .plain(),
                ),
            );
        }
        let brand = text(
            t,
            Step::Sm,
            Weight::Semibold,
            t.color.foreground,
            self.brand.clone(),
        );
        slot(wide(), "global-nav")
            .a11y_role(AccessibilityRole::Navigation)
            .a11y_alt("전체 메뉴")
            .child(
                row()
                    .width(Size::fill())
                    .height(Size::px(space(14.) - line::HAIRLINE))
                    .padding(Gaps::new_symmetric(0., space(6.)))
                    .spacing(space(6.))
                    .child(brand)
                    .child(
                        rect()
                            .width(Size::flex(1.))
                            .maybe_child((!compact).then(|| links.clone())),
                    )
                    .children(self.actions.clone()),
            )
            .child(divider(t))
            .maybe_child((compact && !self.items.is_empty()).then(|| {
                super::disclose::NavMenu(Collapsible::new(
                    "메뉴",
                    wide()
                        .padding(Gaps::new_symmetric(0., space(6.)))
                        .child(links),
                ))
            }))
    }
}

#[derive(Clone, PartialEq)]
pub struct SiteFooter {
    pub columns: Vec<NavGroup>,
    pub legal: String,
    pub route: Route,
}
impl Component for SiteFooter {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let narrow = Platform::get().current_window().root_size.read().width
            < space(40.) * self.columns.len() as f32 + space(16.);
        let columns = self.columns.iter().map(|group| {
            let links = group.items.iter().map(|item| {
                rect()
                    .key(&item.id)
                    .child(
                        self.route
                            .link("footer-link", item, self.route.text(t, item, Step::Sm))
                            .plain(),
                    )
                    .into_element()
            });
            slot(rect(), "site-footer-column")
                .key(&group.title)
                .width(if narrow { Size::fill() } else { Size::flex(1.) })
                .spacing(space(2.))
                .child(heading(t, &group.title))
                .children(links)
                .into_element()
        });
        slot(wide(), "site-footer")
            .a11y_role(AccessibilityRole::ContentInfo)
            .spacing(space(4.))
            .padding(space(4.))
            .maybe_child((!self.columns.is_empty()).then(|| {
                wide()
                    .maybe(!narrow, |r| r.horizontal().content(Content::Flex))
                    .spacing(space(4.))
                    .children(columns)
            }))
            .child(divider(t))
            .child(note(t, &self.legal))
    }
}

#[derive(Clone, PartialEq)]
pub struct SkipLink {
    pub target: AccessibilityId,
    pub label: String,
}
impl Component for SkipLink {
    fn render(&self) -> impl IntoElement {
        let id = use_a11y();
        let target = self.target;
        let focus = use_focus(id);
        let visible = focus() == Focus::Keyboard;
        slot(rect(), "skip-link")
            .position(Position::new_absolute().top(space(1.)).left(space(1.)))
            .layer(Layer::Overlay)
            .opacity(if visible { 1. } else { 0. })
            .maybe(!visible, |r| {
                r.width(Size::px(0.))
                    .height(Size::px(0.))
                    .overflow(Overflow::Clip)
            })
            .child(
                Button::new()
                    .a11y_id(id)
                    .size(ButtonSize::Sm)
                    .label(self.label.clone())
                    .on_press(move |()| target.request_focus()),
            )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pagination_keeps_the_current_page_visible() {
        assert_eq!(Pagination::pages(0, 0), Vec::<Option<usize>>::new());
        assert_eq!(
            Pagination::pages(13, 2),
            vec![Some(1), Some(2), Some(3), None]
        );
        assert_eq!(
            Pagination::pages(13, 6),
            vec![None, Some(5), Some(6), Some(7), None]
        );
        assert_eq!(
            Pagination::pages(13, 13),
            vec![None, Some(11), Some(12), Some(13)]
        );
    }
}
