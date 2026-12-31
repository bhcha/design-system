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
        let route = Route::new(selected);
        let mut open = use_state(|| false);
        let mut feedback = use_state(String::new);
        let section = || DocsSection {
            title: "목차와 탐색".into(),
            id: None,
            body: muted(
                t,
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
                disclosure: Collapsible::new("작업 내역", muted(t, "마일스톤 2 · 검토 중"))
                    .opened(true),
            }
            .into_element(),
            "tabs" | "link-tabs" => {
                let tabs = Tabs::new(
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
            "window-titlebar" => WindowTitlebar::new(heading(t, "프로젝트 상세")).into_element(),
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
                        .on_press(move |()| feedback.set("시작".into()))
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
                        .child(heading(t, "왼쪽")),
                    wide()
                        .center()
                        .height(Size::fill())
                        .child(heading(t, "오른쪽")),
                ))
                .into_element(),
            "scroll-area" => rect()
                .width(Size::px(space(64.)))
                .height(Size::px(space(48.)))
                .border(hairline(t.color.border))
                .corner_radius(t.radius.control)
                .child(ScrollArea::new(
                    wide().padding(space(4.)).spacing(space(2.)).children(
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
                        muted(t, "작업 12건 · 리뷰 3건"),
                        move |()| hidden.set(true),
                    );
                    panel.overline = Some("마일스톤 2".into());
                    panel.floating = true;
                    panel
                        .resizable(wide().padding(space(4.)).child(heading(t, "작업 목록")))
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
                content: body(t, "완료한 작업의 비율입니다.").into_element(),
            }
            .into_element(),
            "hover-card" => HoverCard {
                trigger: ghost("Sample 웹 개편"),
                content: wide()
                    .spacing(space(1.))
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
        let (mut test, selected) = TestingRunner::new(
            || {
                let current = use_consume::<State<&'static str>>();
                rect()
                    .expanded()
                    .padding(16.)
                    .child(demo(current()).unwrap())
            },
            (720., 480.).into(),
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
    fn tabs_wrap_over_disabled_triggers() {
        let mut test = mount("tabs");
        let trigger = "tabs-trigger";
        press(&mut test, NamedKey::Tab);
        for next in [1, 0, 1] {
            press(&mut test, NamedKey::ArrowRight);
            assert_eq!(inspect(&test, trigger, next).is_selected(), Some(true));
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
