//! /design 표본과 같은 콘텐츠를 쓰는 조작 가능한 예시.
use super::*;
use super::{
    disclose::Accordion,
    menus::ContextMenu,
    panels::{Side, Tooltip},
};
use std::collections::HashSet;

const ITEMS: &[&str] = &[
    "command",
    "context-menu",
    "navigation-menu",
    "selection-toolbar",
    "sonner",
    "guided-tour",
    "help-overlay",
    "accordion",
    "alert-dialog",
    "app-shell",
    "breadcrumb",
    "collapsible",
    "disclosure-tray",
    "docs-mobile-menu",
    "docs-navigation",
    "docs-pager",
    "docs-shell",
    "drawer",
    "faq-row",
    "floating-sticky-bar",
    "global-nav",
    "hover-card",
    "info-popover",
    "link-tabs",
    "miller-columns",
    "miller-navigator",
    "modal-dialog",
    "pagination",
    "path-breadcrumb",
    "popover",
    "resizable",
    "scroll-area",
    "sheet",
    "side-nav",
    "side-panel",
    "site-footer",
    "skip-link",
    "tabs",
    "tooltip",
    "tree-view",
    "window-titlebar",
];

pub fn demo(item: &str) -> Option<Element> {
    let name = *ITEMS.iter().find(|&&key| key == item)?;
    Some(
        wide()
            .key(name)
            .height(Size::fill())
            .child(Sample(name))
            .into_element(),
    )
}
#[derive(PartialEq)]
struct Sample(&'static str);

fn project_links() -> Vec<NavLink> {
    vec![
        NavLink::new("projects", "프로젝트"),
        NavLink::new("milestones", "마일스톤"),
        NavLink::new("reviews", "리뷰 요청").count(9),
    ]
}
fn docs() -> Vec<NavGroup> {
    vec![
        NavGroup::new(
            "문서 만들기",
            [
                NavLink::new("writing", "읽기 쉬운 문서 만들기"),
                NavLink::new("navigation", "정보 구조와 탐색"),
            ],
        ),
        NavGroup::new("함께 관리하기", [NavLink::new("review", "검토와 업데이트")]).collapsed(),
    ]
}
fn example_tree() -> TreeView {
    let expanded = use_state(|| HashSet::from(["main".to_string()]));
    let selected = use_state(String::new);
    let tree = use_state(|| {
        vec![
            TreeNode::new(NavLink::new("main", "운영 창고").detail("PostgreSQL"))
                .children(["public", "broken", "blank"]),
            TreeNode::new(NavLink::new("public", "public").count(2000))
                .children(["users", "prices"]),
            TreeNode::new(NavLink::new("users", "users")),
            TreeNode::new(NavLink::new("prices", "prices")),
            TreeNode::new(NavLink::new("broken", "broken")),
            TreeNode::new(NavLink::new("blank", "blank")),
            TreeNode::new(
                NavLink::new("old", "옛 창고")
                    .detail("연결 끊김")
                    .disabled(),
            ),
        ]
    });
    TreeView::new(
        "데이터베이스 카탈로그",
        vec!["main".into(), "old".into()],
        tree.read().clone(),
        expanded,
        selected,
    )
}
impl Component for Sample {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let selected = use_state(|| "writing".to_string());
        let mut open = use_state(|| false);
        let mut feedback = use_state(String::new);
        let route = if matches!(
            self.0,
            "breadcrumb" | "path-breadcrumb" | "docs-pager" | "site-footer"
        ) {
            Route {
                current: None,
                on_navigate: Some(EventHandler::new(move |id: String| {
                    feedback.set(format!("이동 경로 #{id}"))
                })),
            }
        } else {
            Route::new(selected)
        };
        let section = || DocsSection {
            title: "목차와 탐색".into(),
            id: None,
            body: text(
                t,
                Step::Base,
                Weight::Normal,
                t.color.muted_foreground,
                "문서의 구조와 제목을 검토한 뒤 필요한 내용을 빠르게 찾도록 정리합니다.",
            )
            .into_element(),
        };
        let document_nav = || DocsSideNav {
            title: "사용 가이드".into(),
            groups: docs(),
            route: route.clone(),
        };
        let content = match self.0 {
            "accordion" => wide()
                .max_width(Size::px(space(96.)))
                .child(
                    Accordion::new([
                        AccordionItem::new(
                            NavLink::new("scope", "마일스톤 2 범위"),
                            muted(t, "작업 12건 · 리뷰 3건 · 확인 필요 2건."),
                        ),
                        AccordionItem::new(
                            NavLink::new("review", "리뷰 기준"),
                            muted(t, "승인 전에 리뷰어 두 명이 검토한다."),
                        ),
                        AccordionItem::new(
                            NavLink::new("archive", "보관 정책 (비활성)").disabled(),
                            muted(t, "보관된 작업은 읽기 전용이다."),
                        ),
                    ])
                    .opened("scope"),
                )
                .into_element(),
            "collapsible" => Collapsible::new("상세 정보", muted(t, "작업 12건 · 리뷰 3건"))
                .opened(true)
                .into_element(),
            "disclosure-tray" => DisclosureTray {
                meta: Some("12건".into()),
                disclosure: Collapsible::new(
                    "작업 내역",
                    text(
                        t,
                        Step::Base,
                        Weight::Normal,
                        t.color.charcoal,
                        "마일스톤 2 · 검토 중",
                    ),
                )
                .opened(true),
            }
            .into_element(),
            "tabs" | "link-tabs" => {
                let mut tabs = Tabs::new(
                    "상세 보기",
                    [
                        TabPanel::new(NavLink::new("sql", "SQL"), body(t, "SELECT * FROM project")),
                        TabPanel::new(
                            NavLink::new("tree", "질의 트리"),
                            body(t, "프로젝트 → 마일스톤 → 작업"),
                        ),
                        TabPanel::new(
                            NavLink::new("review", "리뷰").disabled(),
                            body(t, "승인 대기"),
                        ),
                    ],
                );
                if self.0 == "link-tabs" {
                    // 웹 LinkTabs는 활성 링크만 받으며 비활성 탭은 Tabs에서 비교한다.
                    tabs.panels.retain(|tab| !tab.link.disabled);
                    LinkTabs(tabs).into_element()
                } else {
                    tabs.into_element()
                }
            }
            "breadcrumb" | "path-breadcrumb" => {
                let crumbs = Breadcrumb::new(
                    [
                        NavLink::new("all", "워크스페이스"),
                        NavLink::new("sample", "Sample"),
                        NavLink::new("web", "웹 개편").detail("구성 1:N"),
                    ],
                    route,
                );
                if self.0 == "path-breadcrumb" {
                    PathBreadcrumb(crumbs).into_element()
                } else {
                    crumbs.into_element()
                }
            }
            "pagination" => Pagination::new(13, use_state(|| 2)).into_element(),
            "docs-navigation" => wide()
                .horizontal()
                .child(rect().width(Size::px(space(64.))).child(document_nav()))
                .child(rect().width(Size::px(space(52.))).child(DocsToc {
                    title: "이 페이지에서".into(),
                    items: docs()[0].items.clone(),
                    route,
                }))
                .into_element(),
            "docs-pager" => DocsPager {
                previous: Some(NavLink::new("back", "문서 만들기")),
                next: Some(NavLink::new("forward", "정보 구조와 탐색")),
                route,
            }
            .into_element(),
            "docs-mobile-menu" => DocsMobileMenu {
                open,
                title: "문서 탐색".into(),
                groups: docs(),
                route,
            }
            .into_element(),
            "docs-shell" => DocsShell {
                title: "문서 읽기".into(),
                sidebar: Some(document_nav().into_element()),
                content: section().into_element(),
                toc: Some(
                    DocsToc {
                        title: "목차".into(),
                        items: project_links(),
                        route,
                    }
                    .into_element(),
                ),
            }
            .into_element(),
            "side-nav" | "app-shell" => {
                let side = SideNav::new(
                    "프로젝트",
                    vec![
                        NavGroup::new(
                            "탐색",
                            [
                                NavLink::new("writing", "프로젝트 구조")
                                    .detail("프로젝트에서 작업까지"),
                                NavLink::new("team", "팀 관점").detail("현재 프로젝트의 팀별 기여"),
                            ],
                        ),
                        NavGroup::new("리뷰", [NavLink::new("requests", "리뷰 요청").count(9)]),
                        NavGroup::new(
                            "계획",
                            [
                                NavLink::new("plan", "프로젝트 정의").count(1),
                                NavLink::new("mile", "마일스톤").count(2),
                                NavLink::new("task", "작업").count(0),
                                NavLink::new("release", "릴리스").count(2).disabled(),
                            ],
                        ),
                    ],
                    route,
                );
                if self.0 == "app-shell" {
                    AppShell::new(side, section()).into_element()
                } else {
                    rect()
                        .width(Size::px(space(64.)))
                        .child(side)
                        .into_element()
                }
            }
            "faq-row" => FaqList(vec![
                FaqRow::new(
                    "어떻게 시작하나요?",
                    body(t, "새 프로젝트를 만들고 함께할 멤버를 초대하세요."),
                ),
                FaqRow::new(
                    "누가 리뷰를 요청할 수 있나요?",
                    body(t, "편집 권한이 있는 멤버가 요청할 수 있습니다."),
                ),
            ])
            .into_element(),
            "window-titlebar" => {
                let mut bar = WindowTitlebar::new(body(t, "프로젝트 상세"));
                bar.actions.push(
                    ghost(if open() { "고정 해제" } else { "고정" })
                        .size(crate::button::ButtonSize::Xs)
                        .on_press(move |()| open.toggle())
                        .into_element(),
                );
                bar.into_element()
            }
            "floating-sticky-bar" => FloatingStickyBar {
                label: "선택한 작업".into(),
                summary: heading(t, "작업 3건 선택").into_element(),
                action: Button::new()
                    .label("리뷰 요청")
                    .on_press(move |()| feedback.set("리뷰를 요청했습니다.".into()))
                    .into_element(),
            }
            .into_element(),
            "site-footer" => SiteFooter {
                columns: docs(),
                legal: "© Sample".into(),
                route,
            }
            .into_element(),
            "global-nav" => GlobalNav {
                brand: "Sample".into(),
                items: project_links(),
                actions: vec![
                    outline("시작하기")
                        .on_press(move |()| feedback.set("시작했습니다.".into()))
                        .into_element(),
                ],
                route,
            }
            .into_element(),
            "skip-link" => {
                let target = use_a11y();
                wide()
                    .spacing(space(4.))
                    .child(SkipLink {
                        label: "본문 바로가기".into(),
                        target,
                    })
                    .child(GlobalNav {
                        brand: "Sample".into(),
                        items: project_links(),
                        actions: vec![],
                        route,
                    })
                    .child(heading(t, "프로젝트 본문"))
                    .child(
                        outline("작업 보기")
                            .a11y_id(target)
                            .on_press(move |()| feedback.set("작업 12건".into())),
                    )
                    .into_element()
            }
            "resizable" => wide()
                .height(Size::px(space(56.)))
                .child(ResizablePanelGroup::new(
                    wide()
                        .height(Size::fill())
                        .background(t.color.muted)
                        .center()
                        .child(text(
                            t,
                            Step::Base,
                            Weight::Semibold,
                            t.color.foreground,
                            "왼쪽",
                        )),
                    wide().center().height(Size::fill()).child(text(
                        t,
                        Step::Base,
                        Weight::Semibold,
                        t.color.foreground,
                        "오른쪽",
                    )),
                ))
                .into_element(),
            "scroll-area" => rect()
                .width(Size::px(space(64.)))
                .height(Size::px(space(48.)))
                .border(hairline(t.color.border))
                .corner_radius(t.radius.control)
                .child(ScrollArea::new(
                    // CSS의 border는 스크롤 내용의 시작점 안쪽에 한 줄을 차지한다.
                    wide()
                        .padding(space(4.) + line::HAIRLINE)
                        .spacing(space(2.))
                        .children(
                            (1..=35).map(|n| body(t, format!("마일스톤 {n}")).into_element()),
                        ),
                ))
                .into_element(),
            "tree-view" => rect()
                .width(Size::px(space(96.)))
                .height(Size::px(space(80.)))
                .child(example_tree())
                .into_element(),
            "miller-columns" | "miller-navigator" => {
                let current = use_state(|| vec!["PRJ-02".into(), "MS-02".into()]);
                let columns = MillerColumns {
                    label: "계층 탐색".into(),
                    columns: vec![
                        NavGroup::new(
                            "프로젝트",
                            [
                                NavLink::new("PRJ-01", "웹 대시보드 개편").detail("마일스톤 3"),
                                NavLink::new("PRJ-02", "온보딩 흐름 개선").detail("마일스톤 4"),
                                NavLink::new("PRJ-03", "알림 설정 통합"),
                            ],
                        ),
                        NavGroup::new(
                            "마일스톤",
                            [
                                NavLink::new("MS-01", "요구사항 정리"),
                                NavLink::new("MS-02", "시안 작성"),
                            ],
                        ),
                        NavGroup::new(
                            "작업",
                            [
                                NavLink::new("TSK-03", "홈 화면 시안"),
                                NavLink::new("TSK-04", "설정 화면 시안"),
                            ],
                        ),
                    ],
                    selected: current,
                    on_select: None,
                };
                if self.0 == "miller-navigator" {
                    MillerNavigator(columns).into_element()
                } else {
                    columns.into_element()
                }
            }
            "side-panel" => {
                let mut hidden = use_state(|| false);
                if hidden() {
                    outline("상세 열기")
                        .on_press(move |()| hidden.set(false))
                        .into_element()
                } else {
                    let mut panel = SidePanel::new(
                        "웹 개편",
                        text(
                            t,
                            Step::Base,
                            Weight::Normal,
                            t.color.foreground,
                            "작업 12건 · 리뷰 3건",
                        ),
                        move |()| hidden.set(true),
                    );
                    panel.overline = Some("마일스톤 2".into());
                    panel
                        .floating_resizable(
                            wide().padding(space(4.)).child(text(
                                t,
                                Step::Base,
                                Weight::Semibold,
                                t.color.foreground,
                                "작업 목록",
                            )),
                            false,
                        )
                        .into_element()
                }
            }
            "alert-dialog" => {
                let mut alert = AlertDialog::new(
                    outline("작업 삭제"),
                    "작업을 삭제할까요?",
                    "삭제한 작업은 복구할 수 없습니다.",
                    "삭제",
                    move |()| feedback.set("삭제했습니다.".into()),
                );
                alert.destructive = true;
                alert.into_element()
            }
            "drawer" | "sheet" => {
                let mut sheet = Sheet::new(
                    outline("작업 상세 열기"),
                    "리뷰 요청",
                    wide()
                        .padding(space(4.))
                        .child(muted(t, "상태 · 초안 → 검토 중")),
                );
                sheet.description =
                    Some("Sample 웹 개편 · 마일스톤 2 의 작업 3건을 리뷰어에게 보냅니다.".into());
                sheet.open = Some(open);
                sheet.footer = vec![
                    Button::new()
                        .label("요청 보내기")
                        .on_press(move |()| {
                            open.set(false);
                            feedback.set("전송됨".into());
                        })
                        .into_element(),
                    outline("취소")
                        .on_press(move |()| open.set(false))
                        .into_element(),
                ];
                if self.0 == "drawer" {
                    sheet.show_close = false;
                    Drawer(sheet.side(Side::Bottom)).into_element()
                } else {
                    sheet.into_element()
                }
            }
            "modal-dialog" => ModalDialog::new(
                outline("상세 보기"),
                "마일스톤 2",
                body(t, "작업 12건 · 리뷰 3건"),
            )
            .into_element(),
            "popover" => {
                let mut pop = Popover::new(outline("일정 보기"), "프로젝트 일정");
                pop.description = Some("승인 이후 다음 단계로 이동합니다.".into());
                pop.arrow = true;
                pop.into_element()
            }
            "info-popover" => InfoPopover {
                trigger: "진행률".into(),
                title: "진행률 계산".into(),
                content: text(
                    t,
                    Step::Base,
                    Weight::Normal,
                    t.color.charcoal,
                    "완료한 작업의 비율입니다.",
                )
                .into_element(),
            }
            .into_element(),
            "hover-card" => HoverCard {
                trigger: ghost("Sample 웹 개편"),
                content: wide()
                    .child(heading(t, "Sample 웹 개편"))
                    .child(muted(t, "마일스톤 2 · 검토 중 · 작업 12건"))
                    .into_element(),
            }
            .into_element(),
            "tooltip" => TooltipProvider {
                delay: TooltipDelay::default(),
                children: vec![
                    Tooltip::new(outline("저장"), "변경 내용을 저장합니다.").into_element(),
                ],
            }
            .into_element(),
            _ => self.overlay(t, feedback),
        };
        wide()
            .height(Size::fill())
            .spacing(space(2.))
            .child(content)
            .maybe_child((!feedback.read().is_empty()).then(|| muted(t, feedback.read().clone())))
    }
}
impl Sample {
    fn overlay(&self, t: &'static Theme, mut feedback: State<String>) -> Element {
        let go = EventHandler::new(move |id: String| feedback.set(id));
        let commands = vec![
            NavGroup::new(
                "이동",
                [
                    NavLink::new("project", "프로젝트").detail("⌘P"),
                    NavLink::new("milestone", "마일스톤").detail("⌘M"),
                ],
            ),
            NavGroup::new(
                "작업",
                [
                    NavLink::new("review", "리뷰 요청"),
                    NavLink::new("archive", "보관 (권한 없음)").disabled(),
                ],
            ),
        ];
        match self.0 {
            "command" => {
                let mut open = use_state(|| false);
                let palette = Command::new(commands.clone(), move |v| {
                    go.call(v);
                    open.set(false);
                });
                let inline = Command::new(commands, move |value| feedback.set(value));
                rect()
                    .width(Size::px(space(80.)))
                    .spacing(space(4.))
                    .child(inline)
                    .child(outline("명령 팔레트 열기").on_press(move |()| open.set(true)))
                    .child(palette.dialog(open))
                    .into_element()
            }
            "context-menu" => ContextMenuArea {
                menu: ContextMenu::new("작업 메뉴", commands, go),
                disabled: false,
                area: wide()
                    .height(Size::px(space(40.)))
                    .background(t.color.muted)
                    .corner_radius(t.radius.lg)
                    .center()
                    .child(muted(t, "오른쪽 클릭 또는 Shift + F10으로 작업 메뉴 열기"))
                    .into_element(),
            }
            .into_element(),
            "navigation-menu" => NavigationMenu {
                label: "Sample 탐색".into(),
                groups: vec![
                    NavGroup::new(
                        "프로젝트",
                        [
                            NavLink::new("web", "웹 개편"),
                            NavLink::new("app", "앱 개편"),
                        ],
                    ),
                    NavGroup::new(
                        "마일스톤",
                        [
                            NavLink::new("one", "마일스톤 1 · 승인"),
                            NavLink::new("two", "마일스톤 2 · 검토 중"),
                            NavLink::new("three", "마일스톤 3 · 초안"),
                        ],
                    ),
                ],
                route: Route {
                    current: Some(use_state(String::new)),
                    on_navigate: Some(go),
                },
            }
            .into_element(),
            "selection-toolbar" => {
                let mut anchor = use_state(|| None::<Area>);
                let target = wide().padding(space(12.)).center().child(
                    rect()
                        .background(t.color.selected)
                        .corner_radius(t.radius.sm)
                        .padding(space(2.))
                        .on_sized(move |e: Event<SizedEventData>| {
                            anchor.set_if_modified(Some(e.visible_area))
                        })
                        .child(body(t, "선택한 항목")),
                );
                wide()
                    .child(target)
                    .child(SelectionToolbar {
                        label: "선택 도구".into(),
                        commands: vec![
                            NavLink::new("copy", "복사"),
                            NavLink::new("link", "링크"),
                            NavLink::new("move", "이동"),
                            NavLink::new("remove", "삭제"),
                        ],
                        anchor: anchor(),
                        visible_limit: 3,
                        owner: None,
                        on_command: go,
                    })
                    .into_element()
            }
            "sonner" => {
                let mut sequence = use_state(|| 1usize);
                let mut queue = use_state(|| {
                    vec![ToastNotification::new(
                        "1",
                        "저장 완료",
                        "프로젝트 변경 사항을 저장했습니다.",
                    )]
                });
                rect()
                    .child(outline("알림 표시").on_press(move |()| {
                        *sequence.write() += 1;
                        queue.write().push(ToastNotification::new(
                            sequence.peek().to_string(),
                            "저장 완료",
                            "프로젝트 변경 사항을 저장했습니다.",
                        ));
                    }))
                    .child(Toaster { queue, visible: 3 })
                    .into_element()
            }
            "guided-tour" | "help-overlay" => {
                let mut open = use_state(|| true);
                let mut step = use_state(|| 0usize);
                let mut a = use_state(|| None::<Area>);
                let mut b = use_state(|| None::<Area>);
                let items = vec![
                    GuideItem::new(
                        "프로젝트 만들기",
                        "새 작업을 정리할 프로젝트를 만듭니다.",
                        a(),
                    ),
                    GuideItem::new("멤버 초대", "함께 일할 멤버를 초대합니다.", b()),
                ];
                let bar = row()
                    .spacing(space(2.))
                    .child(
                        outline("새 프로젝트")
                            .on_sized(move |at| a.set_if_modified(Some(at)))
                            .on_press(move |()| feedback.set("프로젝트를 만들었습니다.".into())),
                    )
                    .child(
                        outline("멤버 초대")
                            .on_sized(move |at| b.set_if_modified(Some(at)))
                            .on_press(move |()| feedback.set("멤버를 초대했습니다.".into())),
                    )
                    .child(ghost("안내 보기").on_press(move |()| {
                        step.set(0);
                        open.set(true);
                    }));
                let overlay = if self.0 == "guided-tour" {
                    GuidedTour::new(open, step, items).into_element()
                } else {
                    HelpOverlay {
                        title: "화면 도움말".into(),
                        open,
                        items,
                        on_restart: None,
                    }
                    .into_element()
                };
                wide().child(bar).child(overlay).into_element()
            }
            _ => unreachable!("설치 목록과 표본이 일치해야 합니다."),
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use freya_testing::{TestingNode, prelude::*};
    use std::collections::HashMap;
    use tokens::{Mode, Tone, test_fonts::UNPACKED, theme};

    fn settle(test: &mut TestingRunner) {
        for _ in 0..6 {
            test.handle_events_immediately();
            test.sync_and_update();
        }
    }
    fn gallery(item: &'static str) -> (TestingRunner, State<&'static str>) {
        gallery_at_width(item, 720.)
    }
    fn gallery_at_width(item: &'static str, width: f32) -> (TestingRunner, State<&'static str>) {
        let (mut test, selected) = TestingRunner::new(
            || {
                let current = use_consume::<State<&'static str>>();
                rect()
                    .expanded()
                    .padding(16.)
                    .child(demo(current()).unwrap())
            },
            (width, 480.).into(),
            |runner| {
                runner
                    .provide_root_context(|| -> &'static Theme { theme(Tone::Base, Mode::Light) });
                runner.provide_root_context(|| crate::still::Still);
                runner.provide_root_context(|| State::create(item))
            },
            1.,
        );
        for (family, bytes) in UNPACKED.iter() {
            test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        settle(&mut test);
        (test, selected)
    }
    fn mount(item: &'static str) -> TestingRunner {
        gallery(item).0
    }
    fn press(test: &mut TestingRunner, key: NamedKey) {
        for name in [KeyboardEventName::KeyDown, KeyboardEventName::KeyUp] {
            test.send_event(PlatformEvent::Keyboard {
                name,
                key: Key::Named(key),
                code: Code::Unidentified,
                modifiers: Modifiers::empty(),
            });
            settle(test);
        }
    }
    fn nodes(test: &TestingRunner, slot: &str) -> Vec<TestingNode> {
        test.find_many(|node, element| {
            (element.accessibility().builder.class_name() == Some(slot)).then_some(node)
        })
    }
    fn inspect(test: &TestingRunner, slot: &str, index: usize) -> accesskit::Node {
        nodes(test, slot)[index]
            .element()
            .accessibility()
            .builder
            .clone()
    }

    #[test]
    fn examples_mount_in_native_window() {
        let (mut test, mut selected) = gallery(ITEMS[0]);
        for &item in ITEMS {
            test.run_in(|| selected.set_if_modified(item));
            settle(&mut test);
            assert!(
                !test
                    .find_many(|node, element| {
                        element.accessibility().builder.class_name().map(|_| node)
                    })
                    .is_empty(),
                "{item}"
            );
        }
    }

    #[test]
    fn docs_pager_spaces_the_caption_and_title_and_stacks_at_small_widths() {
        let t = theme(Tone::Base, Mode::Light);
        let height = space(4.) * 2.
            + f32::from(t.text.get(Step::Xs).line)
            + space(2.)
            + f32::from(t.text.get(Step::Sm).line);
        for width in [space(180.), space(80.)] {
            let (test, _) = gallery_at_width("docs-pager", width);
            let cards = nodes(&test, "docs-pager-link");
            let prev = cards[0].layout().visible_area();
            let next = cards[1].layout().visible_area();
            assert_eq!(prev.height(), height);
            assert_eq!(next.height(), height);
            let label = |value: &str| {
                test.find(|node, el| {
                    (Label::try_downcast(el)?.text.as_ref() == value)
                        .then(|| node.layout().visible_area())
                })
                .unwrap()
            };
            let title = label("문서 만들기");
            assert_eq!(title.min_y(), label("이전 문서").max_y() + space(2.));
            assert_eq!(title.min_x(), prev.min_x() + space(4. + 4. + 2.));
            assert_eq!(
                label("정보 구조와 탐색").max_x(),
                next.max_x() - space(4. + 4. + 2.)
            );
            if width < SM {
                assert_eq!(next.min_y(), prev.max_y() + space(4.));
                assert_eq!(next.min_x(), prev.min_x());
            } else {
                assert_eq!(next.min_y(), prev.min_y());
                assert_eq!(next.min_x(), prev.max_x() + space(4.));
            }
        }
    }

    #[test]
    fn floating_side_panel_drags_both_edges_and_hides_grips_on_small_windows() {
        let (mut test, _) = gallery_at_width("side-panel", 960.);
        let grip = "side-panel-resize";
        let mut drag = |index: usize, dx: f64, dy: f64| {
            let at = nodes(&test, grip)[index].layout().area.center();
            let from = (f64::from(at.x), f64::from(at.y));
            let to = (from.0 + dx, from.1 + dy);
            for (name, cursor) in [
                (MouseEventName::MouseMove, from),
                (MouseEventName::MouseDown, from),
                (MouseEventName::MouseMove, to),
                (MouseEventName::MouseUp, to),
            ] {
                test.send_event(PlatformEvent::Mouse {
                    name,
                    cursor: cursor.into(),
                    button: Some(MouseButton::Left),
                });
                settle(&mut test);
            }
            inspect(&test, grip, index).numeric_value()
        };
        assert_eq!(drag(0, -64., 0.), Some(384.));
        assert_eq!(drag(1, 0., 40.), Some(416.));
        assert_eq!(drag(0, -400., 0.), Some(640.));
        assert_eq!(drag(1, 0., 300.), Some(360.));
        // 두 번 누른 축만 기본 크기로 되돌린다.
        assert_eq!(drag(0, 0., 0.), Some(640.));
        assert_eq!(drag(0, 0., 0.), Some(320.));
        assert_eq!(inspect(&test, grip, 1).numeric_value(), Some(360.));
        let (wide, _) = gallery_at_width("side-panel", XXL);
        assert_eq!(inspect(&wide, grip, 0).numeric_value(), Some(384.));
        let narrow = mount("side-panel");
        assert!(nodes(&narrow, grip).is_empty());
        assert_eq!(nodes(&narrow, "side-panel").len(), 1);
    }

    #[test]
    fn floating_side_panel_reports_only_committed_sizes_and_labels_each_grip() {
        let (mut test, changes) = TestingRunner::new(
            || {
                let mut log = use_consume::<State<Vec<SidePanelSize>>>();
                // 부모가 다시 그려져도 마운트 때 읽은 값과 이후 조절한 크기를 유지한다.
                let initial = if log.read().is_empty() {
                    SidePanelSize {
                        width: Some(480.6),
                        height: Some(700.),
                    }
                } else {
                    SidePanelSize {
                        width: Some(600.),
                        height: Some(400.),
                    }
                };
                SidePanel::new("상세", rect(), |()| {})
                    .floating_resizable(rect(), false)
                    .default_size(initial)
                    .resize_labels("상세 너비", "상세 높이")
                    .on_size_change(move |size| log.write().push(size))
            },
            (960., 480.).into(),
            |runner| {
                runner
                    .provide_root_context(|| -> &'static Theme { theme(Tone::Base, Mode::Light) });
                runner.provide_root_context(|| crate::still::Still);
                runner.provide_root_context(|| State::create(Vec::<SidePanelSize>::new()))
            },
            1.,
        );
        for (family, bytes) in UNPACKED.iter() {
            test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        settle(&mut test);
        let grip = "side-panel-resize";
        let panel = nodes(&test, "side-panel")[0]
            .element()
            .accessibility()
            .a11y_id
            .unwrap();
        for (index, name, direction, min, now, max) in [
            (
                0,
                "상세 너비",
                accesskit::Orientation::Vertical,
                320.,
                481.,
                640.,
            ),
            (
                1,
                "상세 높이",
                accesskit::Orientation::Horizontal,
                360.,
                456.,
                456.,
            ),
        ] {
            let node = inspect(&test, grip, index);
            assert_eq!(node.role(), accesskit::Role::Splitter);
            assert_eq!(node.controls(), &[panel]);
            assert_eq!(node.label(), Some(name));
            assert_eq!(node.orientation(), Some(direction));
            assert_eq!(node.min_numeric_value(), Some(min));
            assert_eq!(node.numeric_value(), Some(now));
            assert_eq!(node.max_numeric_value(), Some(max));
        }
        let log = |test: &TestingRunner| test.run_in(|| changes.peek().clone());
        assert!(log(&test).is_empty());
        for (window_height, shown) in [(340., 316.), (800., 700.), (480., 456.)] {
            test.run_in(|| {
                let mut viewport = Platform::get().current_window().root_size;
                viewport.set((960., window_height).into());
            });
            settle(&mut test);
            assert_eq!(inspect(&test, grip, 1).numeric_value(), Some(shown));
            assert!(log(&test).is_empty());
        }
        press(&mut test, NamedKey::Tab);
        press(&mut test, NamedKey::ArrowLeft);
        assert_eq!(inspect(&test, grip, 0).numeric_value(), Some(497.));
        for key in [
            NamedKey::Enter,
            NamedKey::Enter,
            NamedKey::Home,
            NamedKey::Tab,
            NamedKey::End,
            NamedKey::ArrowDown,
            NamedKey::Enter,
        ] {
            press(&mut test, key);
        }
        assert_eq!(inspect(&test, grip, 0).numeric_value(), Some(320.));
        assert_eq!(inspect(&test, grip, 1).numeric_value(), Some(456.));
        // 폭을 바꿀 때는 창에 잘린 높이가 아닌 원래 요청한 높이를 돌려준다.
        let mut expected = vec![
            SidePanelSize {
                width: Some(497.),
                height: Some(700.),
            },
            SidePanelSize {
                width: None,
                height: Some(700.),
            },
            SidePanelSize {
                width: None,
                height: Some(440.),
            },
            SidePanelSize::default(),
        ];
        assert_eq!(log(&test), expected);
        let at = nodes(&test, grip)[0].layout().area.center();
        let mouse = |test: &mut TestingRunner, name, dx: f64| {
            test.send_event(PlatformEvent::Mouse {
                name,
                cursor: (f64::from(at.x) + dx, f64::from(at.y)).into(),
                button: Some(MouseButton::Left),
            });
            settle(test);
        };
        use MouseEventName::{MouseDown, MouseMove, MouseUp};
        mouse(&mut test, MouseMove, 0.);
        mouse(&mut test, MouseDown, 0.);
        mouse(&mut test, MouseMove, -32.);
        mouse(&mut test, MouseMove, -64.);
        press(&mut test, NamedKey::ArrowDown);
        assert_eq!(inspect(&test, grip, 0).numeric_value(), Some(384.));
        assert_eq!(inspect(&test, grip, 1).numeric_value(), Some(456.));
        assert_eq!(log(&test), expected);
        mouse(&mut test, MouseUp, -64.);
        expected.push(SidePanelSize {
            width: Some(384.),
            height: None,
        });
        assert_eq!(log(&test), expected);
        mouse(&mut test, MouseDown, -64.);
        mouse(&mut test, MouseMove, 0.);
        mouse(&mut test, MouseMove, -64.);
        mouse(&mut test, MouseUp, -64.);
        assert_eq!(log(&test), expected);
    }

    #[test]
    fn accordion_moves_focus_and_closes_the_previous_panel() {
        let mut test = mount("accordion");
        let row = "accordion-trigger";
        assert_eq!(inspect(&test, row, 0).is_expanded(), Some(true));
        press(&mut test, NamedKey::Tab);
        press(&mut test, NamedKey::ArrowDown);
        press(&mut test, NamedKey::Enter);
        assert_eq!(inspect(&test, row, 0).is_expanded(), Some(false));
        assert_eq!(inspect(&test, row, 1).is_expanded(), Some(true));
        assert_eq!(nodes(&test, "accordion-content").len(), 1);
    }
    #[test]
    fn tabs_focus_disabled_triggers_without_activating_them() {
        let mut test = mount("tabs");
        let trigger = "tabs-trigger";
        press(&mut test, NamedKey::Tab);
        for (key, focused, active) in [
            (NamedKey::ArrowRight, 1, 1),
            (NamedKey::ArrowRight, 2, 1),
            (NamedKey::Enter, 2, 1),
            (NamedKey::ArrowRight, 0, 0),
            (NamedKey::ArrowLeft, 2, 0),
            (NamedKey::ArrowLeft, 1, 1),
            (NamedKey::Home, 0, 0),
            (NamedKey::End, 2, 0),
        ] {
            press(&mut test, key);
            let id = nodes(&test, trigger)[focused]
                .element()
                .accessibility()
                .a11y_id
                .unwrap();
            assert!(test.run_in(|| id.is_focused()));
            assert_eq!(inspect(&test, trigger, active).is_selected(), Some(true));
            assert_eq!(inspect(&test, trigger, 2).is_selected(), Some(false));
        }
    }
    #[test]
    fn alert_escape_restores_the_trigger() {
        let mut test = mount("alert-dialog");
        press(&mut test, NamedKey::Tab);
        press(&mut test, NamedKey::Enter);
        assert_eq!(nodes(&test, "alert-dialog-content").len(), 1);
        press(&mut test, NamedKey::Escape);
        assert!(nodes(&test, "alert-dialog-content").is_empty());
        press(&mut test, NamedKey::Enter);
        assert_eq!(nodes(&test, "alert-dialog-content").len(), 1);
    }
    #[test]
    fn keyboard_context_menu_opens_at_the_focused_area_and_closes() {
        let mut test = mount("context-menu");
        press(&mut test, NamedKey::Tab);
        press(&mut test, NamedKey::ContextMenu);
        assert_eq!(nodes(&test, "context-menu-item").len(), 4);
        press(&mut test, NamedKey::ArrowDown);
        press(&mut test, NamedKey::Enter);
        assert!(nodes(&test, "context-menu-item").is_empty());
    }
    #[test]
    fn resizing_respects_keyboard_bounds() {
        let mut test = mount("resizable");
        press(&mut test, NamedKey::Tab);
        let handle = "resizable-handle";
        let low = inspect(&test, handle, 0).min_numeric_value().unwrap();
        press(&mut test, NamedKey::Home);
        assert_eq!(inspect(&test, handle, 0).numeric_value(), Some(low));
        press(&mut test, NamedKey::ArrowRight);
        assert_eq!(
            inspect(&test, handle, 0).numeric_value(),
            Some(low + f64::from(space(4.)))
        );
    }
    #[test]
    fn tree_opens_branch_and_activates_leaf() {
        let mut test = mount("tree-view");
        press(&mut test, NamedKey::Tab);
        press(&mut test, NamedKey::ArrowDown);
        press(&mut test, NamedKey::ArrowRight);
        let row = "tree-view-row";
        assert_eq!(inspect(&test, row, 1).is_expanded(), Some(true));
        press(&mut test, NamedKey::ArrowRight);
        press(&mut test, NamedKey::Enter);
        assert_eq!(inspect(&test, row, 2).is_selected(), Some(true));
    }

    #[test]
    fn global_nav_wraps_and_keeps_every_link_reachable_at_320px() {
        let (mut test, selected) = TestingRunner::new(
            || {
                let mut items = project_links();
                items.extend([
                    NavLink::new("members", "구성원 관리"),
                    NavLink::new("settings", "환경 설정"),
                    NavLink::new(
                        "archive",
                        "보관된 프로젝트와 마일스톤의 모든 활동 기록 확인하기",
                    ),
                ]);
                wide().padding(space(4.)).child(GlobalNav {
                    brand: "Sample".into(),
                    items,
                    actions: vec![],
                    route: Route::new(use_consume::<State<String>>()),
                })
            },
            (320., 480.).into(),
            |runner| {
                runner
                    .provide_root_context(|| -> &'static Theme { theme(Tone::Base, Mode::Light) });
                runner.provide_root_context(|| State::create(String::new()))
            },
            1.,
        );
        for (family, bytes) in UNPACKED.iter() {
            test.set_fonts(HashMap::from([(*family, bytes.as_slice())]));
        }
        settle(&mut test);
        press(&mut test, NamedKey::Tab);
        press(&mut test, NamedKey::Enter);
        let ids = [
            "projects",
            "milestones",
            "reviews",
            "members",
            "settings",
            "archive",
        ];
        let links = nodes(&test, "global-nav-link");
        assert_eq!(links.len(), ids.len());
        let tray = nodes(&test, "collapsible-content")[0].layout().area;
        let trigger = nodes(&test, "collapsible-trigger")[0].layout().area;
        assert_eq!(trigger.width(), 320. - 2. * space(4.));
        assert_eq!(trigger.height(), space(9.));
        assert_eq!(trigger.max_y(), tray.min_y());
        let first = links[0].layout().area;
        let titles = test.find_many(|node, element| {
            Label::try_downcast(element)
                .filter(|label| label.text == "메뉴")
                .map(|_| node.layout().area)
        });
        assert_eq!(titles.len(), 1);
        assert_eq!(titles[0].min_x(), first.min_x());
        assert_eq!(titles[0].center().y, trigger.center().y);
        for link in &links {
            let area = link.layout().area;
            assert!(
                area.width() >= first.width()
                    && tray.contains_rect(&area)
                    && area.min_x() >= tray.min_x() + space(6.)
                    && area.max_x() <= tray.max_x() - space(6.),
                "{area:?} in {tray:?}"
            );
        }
        assert_eq!(links[1].layout().area.min_x(), first.max_x() + space(6.));
        assert!(links[3].layout().area.min_y() >= first.max_y() + space(4.));
        for id in ids {
            press(&mut test, NamedKey::Tab);
            press(&mut test, NamedKey::Enter);
            test.run_in(|| assert_eq!(selected.read().as_str(), id));
        }
    }

    #[test]
    fn nav_visibility_follows_web_window_breakpoints() {
        // 여백을 뺀 내용 폭이 아니라 뷰포트 폭이 경계값에 도달하는 순간 바뀐다.
        for (width, count) in [(767., 1), (768., 3)] {
            let (test, _) = gallery_at_width("miller-columns", width);
            assert_eq!(nodes(&test, "miller-column").len(), count);
        }
        for (width, compact) in [(849., true), (850., false)] {
            let (test, _) = gallery_at_width("global-nav", width);
            assert_eq!(!nodes(&test, "collapsible-trigger").is_empty(), compact);
            assert_eq!(nodes(&test, "global-nav-link").is_empty(), compact);
        }
        for (width, sidebar, toc) in [
            (1023., false, false),
            (1024., true, false),
            (1279., true, false),
            (1280., true, true),
        ] {
            let (test, _) = gallery_at_width("docs-shell", width);
            assert_eq!(!nodes(&test, "docs-side-nav").is_empty(), sidebar);
            assert_eq!(!nodes(&test, "docs-toc").is_empty(), toc);
        }
    }

    #[test]
    fn hover_previews_open_and_close_after_pointer_exit() {
        use std::time::Duration;
        for item in ["tooltip", "hover-card"] {
            let mut test = mount(item);
            let trigger = nodes(&test, &format!("{item}-trigger"))[0]
                .layout()
                .area
                .center();
            let content = format!("{item}-content");
            assert!(nodes(&test, &content).is_empty());
            for (cursor, open) in [
                ((f64::from(trigger.x), f64::from(trigger.y)), true),
                ((650., 450.), false),
            ] {
                test.send_event(PlatformEvent::Mouse {
                    name: MouseEventName::MouseMove,
                    cursor: cursor.into(),
                    button: None,
                });
                settle(&mut test);
                test.poll_n(Duration::from_millis(16), if open { 40 } else { 20 });
                settle(&mut test);
                assert_eq!(!nodes(&test, &content).is_empty(), open, "{item}");
            }
        }
    }

    #[test]
    fn open_sheet_and_drawer_switch_sides_without_remounting() {
        for (drawer, slot) in [(false, "sheet-content"), (true, "drawer-popup")] {
            let (mut test, mut side) = TestingRunner::new(
                || {
                    let side = use_consume::<State<Side>>();
                    let sheet = Sheet::new(outline("열기"), "제목", wide().height(Size::px(120.)))
                        .side(side());
                    if use_consume::<bool>() {
                        Drawer(sheet).into_element()
                    } else {
                        sheet.into_element()
                    }
                },
                (560., 480.).into(),
                |runner| {
                    runner.provide_root_context(|| -> &'static Theme {
                        theme(Tone::Base, Mode::Light)
                    });
                    runner.provide_root_context(|| crate::still::Still);
                    runner.provide_root_context(|| drawer);
                    runner.provide_root_context(|| State::create(Side::Bottom))
                },
                1.,
            );
            settle(&mut test);
            press(&mut test, NamedKey::Tab);
            press(&mut test, NamedKey::Enter);
            // 처음 열린 노드의 핸들로 전환 뒤에도 같은 패널인지 확인한다.
            let panel = nodes(&test, slot).pop().unwrap();
            let bottom = panel.layout().area;
            assert_eq!(bottom.width(), 560.);
            assert_eq!(bottom.max_y(), 480.);
            assert!(bottom.height() < 480.);
            test.run_in(|| side.set(Side::Right));
            settle(&mut test);
            let right = panel.layout().area;
            assert_eq!(right.height(), 480.);
            assert_eq!(right.width(), 420.);
            assert_eq!(right.max_x(), 560.);
            assert_eq!(nodes(&test, "scroll-area").len(), 1);
            test.run_in(|| side.set(Side::Bottom));
            settle(&mut test);
            assert_eq!(panel.layout().area, bottom);
            assert!(nodes(&test, "scroll-area").is_empty());
            press(&mut test, NamedKey::Escape);
            assert!(nodes(&test, slot).is_empty());
        }
    }

    #[test]
    fn drawer_content_accepts_touch_swipes_but_not_mouse_drags() {
        for show_handle in [false, true] {
            let (mut test, changes) = TestingRunner::new(
                || {
                    let mut changes = use_consume::<State<Vec<bool>>>();
                    let mut sheet = Sheet::new(
                        outline("열기"),
                        "제목",
                        slot(wide().height(Size::px(120.)), "test-body"),
                    )
                    .side(Side::Right);
                    sheet.footer = vec![outline("작업").slot("test-action").into_element()];
                    sheet.on_change =
                        Some(EventHandler::new(move |open| changes.write().push(open)));
                    Drawer(sheet).show_swipe_handle(use_consume::<bool>())
                },
                (560., 480.).into(),
                |runner| {
                    runner.provide_root_context(|| -> &'static Theme {
                        theme(Tone::Base, Mode::Light)
                    });
                    runner.provide_root_context(|| crate::still::Still);
                    runner.provide_root_context(|| show_handle);
                    runner.provide_root_context(|| State::create(Vec::<bool>::new()))
                },
                1.,
            );
            settle(&mut test);
            press(&mut test, NamedKey::Tab);
            press(&mut test, NamedKey::Enter);
            let points = |test: &TestingRunner, slot: &str| {
                let center = nodes(test, slot)[0].layout().area.center();
                let (x, y) = (f64::from(center.x), f64::from(center.y));
                ((x, y), (x + 64., y))
            };
            for slot in ["test-body", "drawer-header", "test-action"] {
                let (start, end) = points(&test, slot);
                test.move_cursor(start);
                test.press_cursor(start);
                test.move_cursor(end);
                test.release_cursor(end);
                settle(&mut test);
                test.run_in(|| assert_eq!(changes.read().as_slice(), &[true], "{slot}"));
                assert_eq!(nodes(&test, "drawer-popup").len(), 1, "{slot}");
            }
            let (start, end) = points(&test, "test-body");
            test.press_touch(start);
            test.move_touch(end);
            test.release_touch(end);
            settle(&mut test);
            test.run_in(|| assert_eq!(changes.read().as_slice(), &[true, false]));
            assert!(nodes(&test, "drawer-popup").is_empty());
        }
    }

    #[test]
    fn drawer_handle_faces_the_content_and_swipes_toward_the_window_edge() {
        for side in [Side::Left, Side::Right, Side::Top, Side::Bottom] {
            let (mut test, ()) = TestingRunner::new(
                || {
                    let side = use_consume::<Side>();
                    let sheet = Sheet::new(outline("열기"), "제목", wide().height(Size::px(630.)))
                        .side(side);
                    Drawer(sheet).show_swipe_handle(true)
                },
                (560., 480.).into(),
                |runner| {
                    runner.provide_root_context(|| -> &'static Theme {
                        theme(Tone::Base, Mode::Light)
                    });
                    runner.provide_root_context(|| crate::still::Still);
                    runner.provide_root_context(|| side);
                },
                1.,
            );
            settle(&mut test);
            press(&mut test, NamedKey::Tab);
            press(&mut test, NamedKey::Enter);
            let handle = nodes(&test, "drawer-swipe-handle")[0].layout().area;
            let panel = nodes(&test, "drawer-popup")[0].layout().area;
            let (dx, dy, distance) = match side {
                Side::Left => (-64., 0., panel.max_x() - handle.max_x()),
                Side::Right => (64., 0., handle.min_x() - panel.min_x()),
                Side::Top => (0., -64., panel.max_y() - handle.max_y()),
                Side::Bottom => (0., 64., handle.min_y() - panel.min_y()),
            };
            assert!(
                (distance - 1.).abs() < 0.01,
                "{side:?}: {panel:?}, {handle:?}"
            );
            if matches!(side, Side::Left | Side::Right) {
                assert_eq!(panel.width(), 420.);
                assert_eq!(handle.width(), 12.);
            } else {
                assert_eq!(panel.height(), 384.);
                assert_eq!(handle.height(), 12.);
            }
            if side == Side::Bottom {
                // 긴 내용에서 위로 스크롤한 뒤 아래로 되돌려도 드로어를 닫지 않는다.
                let top =
                    |test: &TestingRunner| nodes(test, "drawer-content")[0].layout().area.min_y();
                let initial = top(&test);
                let at = (f64::from(panel.center().x), f64::from(panel.center().y));
                for distance in [-80., 64.] {
                    let before = top(&test);
                    test.press_touch(at);
                    test.move_touch((at.0, at.1 + distance));
                    settle(&mut test);
                    test.release_touch((at.0, at.1 + distance));
                    settle(&mut test);
                    assert_eq!(nodes(&test, "drawer-popup").len(), 1);
                    assert!((top(&test) - before) * (distance as f32) > 0.);
                }
                assert!(top(&test) < initial);
            }
            let (x, y) = (f64::from(handle.center().x), f64::from(handle.center().y));
            for (name, cursor) in [
                (MouseEventName::MouseMove, (x, y)),
                (MouseEventName::MouseDown, (x, y)),
                (MouseEventName::MouseMove, (x + dx, y + dy)),
                (MouseEventName::MouseUp, (x + dx, y + dy)),
            ] {
                test.send_event(PlatformEvent::Mouse {
                    name,
                    cursor: cursor.into(),
                    button: Some(MouseButton::Left),
                });
                settle(&mut test);
            }
            assert!(nodes(&test, "drawer-popup").is_empty(), "{side:?}");
        }
    }

    #[test]
    fn footer_columns_share_horizontal_space() {
        let test = mount("site-footer");
        let cols = nodes(&test, "site-footer-column");
        assert_eq!(cols.len(), 2);
        let a = cols[0].layout().area;
        let b = cols[1].layout().area;
        assert!(a.width() > 0. && (b.width() - a.width()).abs() < 1.);
        assert!(b.min_x() >= a.max_x() && b.max_x() <= 720.);
    }
}
