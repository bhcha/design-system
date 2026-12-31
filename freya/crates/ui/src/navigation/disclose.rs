//! 아코디언·펼침·탭. 부제와 본문은 호출자가 조합하는 Freya 요소다.
use super::*;
use std::collections::BTreeSet;

#[derive(Clone, PartialEq)]
pub struct AccordionItem {
    pub link: NavLink,
    pub content: Element,
}
impl AccordionItem {
    pub fn new(link: NavLink, content: impl IntoElement) -> Self {
        Self {
            link,
            content: content.into_element(),
        }
    }
    fn trigger(&self, t: &Theme, open: bool) -> Rect {
        let ink = if self.link.disabled {
            t.color.mute
        } else {
            t.color.foreground
        };
        let glyph = icon(Icon::ChevronDown, t.control.icon, t.color.muted_foreground);
        row()
            .width(Size::fill())
            .padding(Gaps::new_symmetric(
                space(2.5) + line::HAIRLINE,
                line::HAIRLINE,
            ))
            .child(rect().width(Size::flex(1.)).child(text(
                t,
                Step::Sm,
                Weight::Medium,
                ink,
                self.link.label.clone(),
            )))
            .child(
                slot(rect(), "accordion-trigger-icon")
                    .rotate(if open { 180. } else { 0. })
                    .child(glyph),
            )
    }
    fn panel(&self) -> Rect {
        slot(wide(), "accordion-content")
            .padding(Gaps::new(0., 0., space(2.5), 0.))
            .a11y_alt(self.link.label.clone())
            .a11y_role(AccessibilityRole::Region)
            .child(self.content.clone())
    }
}

#[derive(PartialEq, Clone)]
pub struct Accordion {
    pub items: Vec<AccordionItem>,
    pub multiple: bool,
    pub expanded: Option<State<BTreeSet<String>>>,
    pub initial: BTreeSet<String>,
    pub on_change: Option<EventHandler<BTreeSet<String>>>,
    pub loop_focus: bool,
}
impl Accordion {
    pub fn new(items: impl IntoIterator<Item = AccordionItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            multiple: false,
            expanded: None,
            initial: BTreeSet::new(),
            on_change: None,
            loop_focus: true,
        }
    }
    pub fn opened(mut self, id: impl Into<String>) -> Self {
        if !self.multiple {
            self.initial.clear()
        }
        self.initial.insert(id.into());
        self
    }
}
fn toggle_open(selected: &mut BTreeSet<String>, id: &str, multiple: bool) {
    if selected.remove(id) {
        return;
    }
    if !multiple {
        selected.clear();
    }
    selected.insert(id.to_string());
}
impl Component for Accordion {
    fn render(&self) -> impl IntoElement {
        let t = use_consume::<&'static Theme>();
        let initial = use_state(|| self.initial.clone());
        let mut expanded = self.expanded.unwrap_or(initial);
        let ids = use_ids(self.items.iter().map(|v| v.link.id.as_str()));
        let enabled: Vec<_> = self.items.iter().map(|it| !it.link.disabled).collect();
        let (multiple, wrap) = (self.multiple, self.loop_focus);
        let rows = self.items.iter().enumerate().map(|(i, item)| {
            let id = item.link.id.clone();
            let open = expanded.read().contains(&id);
            let on_change = self.on_change.clone();
            let (ids, enabled) = (ids.clone(), enabled.clone());
            let trigger = Action::new(
                "accordion-trigger",
                item.link.label.clone(),
                item.trigger(t, open),
                move |()| {
                    toggle_open(&mut expanded.write(), &id, multiple);
                    if let Some(cb) = &on_change {
                        let value = expanded.peek().clone();
                        cb.call(value);
                    }
                },
            )
            .width(Size::fill())
            .expanded(open)
            .enabled(enabled[i])
            .id(ids[i])
            .radius(t.radius.lg)
            .on_key(move |input: KeyInput| {
                if let Some(n) = next(&input.key, i, &enabled, true, wrap) {
                    ids[n].request_focus();
                    KeyPass::Stop
                } else {
                    KeyPass::Pass
                }
            });
            slot(wide(), "accordion-item")
                .key(&item.link.id)
                .child(trigger)
                .maybe_child(open.then(|| item.panel()))
                .maybe_child((i + 1 < self.items.len()).then(|| divider(t)))
                .into_element()
        });
        slot(wide(), "accordion").children(rows)
    }
}

enum Summary<'a> {
    Standard,
    Tray(Option<&'a str>),
    Nav,
}

#[derive(Clone, PartialEq)]
pub struct Collapsible {
    pub title: String,
    pub content: Element,
    pub open: Option<State<bool>>,
    pub default_open: bool,
    pub disabled: bool,
    pub on_open: Option<EventHandler<bool>>,
}
impl Collapsible {
    pub fn new(title: impl Into<String>, content: impl IntoElement) -> Self {
        Self {
            title: title.into(),
            content: content.into_element(),
            open: None,
            default_open: false,
            disabled: false,
            on_open: None,
        }
    }
    pub fn opened(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }
    fn disclosure(&self, t: &Theme, summary: Summary<'_>) -> Rect {
        let tray = matches!(summary, Summary::Tray(_));
        let nav = matches!(summary, Summary::Nav);
        let local = use_state(|| self.default_open);
        let mut open = self.open.unwrap_or(local);
        let expanded = open();
        let on_open = self.on_open.clone();
        let ink = if self.disabled {
            t.color.mute
        } else {
            t.color.foreground
        };
        let trigger = match summary {
            Summary::Nav => row()
                .width(Size::fill())
                .height(Size::px(space(9.)))
                .padding(Gaps::new_symmetric(0., space(6.)))
                .child(text(
                    t,
                    Step::Sm,
                    Weight::Medium,
                    t.color.charcoal,
                    self.title.clone(),
                )),
            Summary::Tray(meta) => row()
                .width(Size::fill())
                .spacing(space(2.))
                .padding(space(3.))
                .child(
                    rect()
                        .rotate(if expanded { 90. } else { 0. })
                        .a11y_builder(|n| n.set_hidden())
                        .child(text(t, Step::Xs, Weight::Normal, t.color.charcoal, "▶")),
                )
                .child(rect().width(Size::flex(1.)).child(text(
                    t,
                    Step::Base,
                    Weight::Medium,
                    ink,
                    self.title.clone(),
                )))
                .maybe_child(
                    meta.map(|v| text(t, Step::Xs, Weight::Normal, t.color.charcoal, v.to_owned())),
                ),
            Summary::Standard => row()
                .width(Size::fill())
                .spacing(space(2.))
                .padding(space(1.))
                .child(rect().rotate(if expanded { 0. } else { -90. }).child(icon(
                    Icon::ChevronDown,
                    t.control.icon_sm,
                    ink,
                )))
                .child(rect().width(Size::flex(1.)).child(text(
                    t,
                    Step::Sm,
                    Weight::Medium,
                    ink,
                    self.title.clone(),
                ))),
        };
        let button = Action::new(
            "collapsible-trigger",
            self.title.clone(),
            trigger,
            move |()| {
                let value = !*open.peek();
                open.set(value);
                if let Some(cb) = &on_open {
                    cb.call(value);
                }
            },
        )
        .expanded(expanded)
        .enabled(!self.disabled)
        .width(Size::fill());
        slot(
            wide(),
            if tray {
                "disclosure-tray"
            } else {
                "collapsible"
            },
        )
        .maybe(tray, |r| {
            r.background(t.color.background)
                .border(hairline(t.color.border))
                .padding(line::HAIRLINE)
                .corner_radius(t.radius.lg)
        })
        .maybe_child(nav.then(|| divider(t)))
        .child(button)
        .maybe_child((tray && expanded).then(|| divider(t)))
        .maybe_child(expanded.then(|| {
            slot(wide(), "collapsible-content")
                .maybe(tray, |r| r.padding(space(3.)))
                .child(self.content.clone())
        }))
    }
}
impl Component for Collapsible {
    fn render(&self) -> impl IntoElement {
        self.disclosure(use_consume::<&'static Theme>(), Summary::Standard)
    }
}
#[derive(Clone, PartialEq)]
pub(super) struct NavMenu(pub Collapsible);
impl Component for NavMenu {
    fn render(&self) -> impl IntoElement {
        self.0
            .disclosure(use_consume::<&'static Theme>(), Summary::Nav)
    }
}
#[derive(Clone, PartialEq)]
pub struct DisclosureTray {
    pub disclosure: Collapsible,
    pub meta: Option<String>,
}
impl Component for DisclosureTray {
    fn render(&self) -> impl IntoElement {
        self.disclosure.disclosure(
            use_consume::<&'static Theme>(),
            Summary::Tray(self.meta.as_deref()),
        )
    }
}

#[derive(Clone, PartialEq)]
pub struct TabPanel {
    pub link: NavLink,
    pub content: Element,
}
impl TabPanel {
    pub fn new(link: NavLink, content: impl IntoElement) -> Self {
        Self {
            link,
            content: content.into_element(),
        }
    }
    fn panel(&self) -> Rect {
        slot(wide(), "tabs-content")
            .key(&self.link.id)
            .a11y_role(AccessibilityRole::TabPanel)
            .a11y_alt(self.link.label.clone())
            .child(self.content.clone())
    }
}

#[derive(Clone, PartialEq)]
pub struct Tabs {
    pub label: String,
    pub panels: Vec<TabPanel>,
    pub selected: Option<State<String>>,
    pub on_change: Option<EventHandler<String>>,
    pub line: bool,
    pub vertical: bool,
    pub activate_on_focus: bool,
    pub loop_focus: bool,
}
impl Tabs {
    pub fn new(label: impl Into<String>, panels: impl IntoIterator<Item = TabPanel>) -> Self {
        Self {
            label: label.into(),
            panels: panels.into_iter().collect(),
            selected: None,
            on_change: None,
            line: false,
            vertical: false,
            activate_on_focus: true,
            loop_focus: true,
        }
    }
    fn list(&self, t: &Theme, links: bool) -> Rect {
        let local = use_state(String::new);
        let mut selected = self.selected.unwrap_or(local);
        let mut focused = use_state(String::new);
        let ids = use_ids(self.panels.iter().map(|p| p.link.id.as_str()));
        let keys: Vec<_> = self.panels.iter().map(|p| p.link.id.clone()).collect();
        let enabled: Vec<_> = self.panels.iter().map(|p| !p.link.disabled).collect();
        let locate = |id: &String| {
            keys.iter()
                .enumerate()
                .position(|(i, v)| enabled[i] && v == id)
        };
        let active = locate(&selected.read()).or_else(|| enabled.iter().position(|v| *v));
        let focus_index = keys.iter().position(|id| id == &*focused.read()).or(active);
        // 비활성 탭도 포커스는 받지만 클릭이나 키로 선택되지는 않는다.
        let focusable = vec![true; self.panels.len()];
        let (vertical, wrap, activate) = (self.vertical, self.loop_focus, self.activate_on_focus);
        let line = links || self.line;
        let select = {
            let change = self.on_change.clone();
            move |id: String| {
                selected.set_if_modified(id.clone());
                focused.set_if_modified(id.clone());
                if let Some(cb) = &change {
                    cb.call(id);
                }
            }
        };
        let buttons = self.panels.iter().enumerate().map(|(i, p)| {
            let live = active == Some(i);
            let ink = if p.link.disabled {
                t.color.mute
            } else if live {
                t.color.foreground
            } else {
                t.color.muted_foreground
            };
            let label = rect()
                .center()
                .padding(Gaps::new_symmetric(0., space(2.)))
                .height(Size::px(if line {
                    t.control.sm
                } else {
                    t.control.sm - space(2.)
                }))
                .maybe(line && live, |r| {
                    r.border(hairline(t.color.foreground).width(if vertical {
                        BorderWidth {
                            right: line::QUOTE,
                            ..Default::default()
                        }
                    } else {
                        BorderWidth {
                            bottom: line::QUOTE,
                            ..Default::default()
                        }
                    }))
                })
                .maybe(!line && live, |r| {
                    r.background(t.pick(t.color.background, t.color.raised))
                        .corner_radius(t.radius.sm)
                })
                .child(text(t, Step::Sm, Weight::Medium, ink, p.link.label.clone()));
            let (mut click, mut keyboard) = (select.clone(), select.clone());
            let (ids, enabled, keys) = (ids.clone(), enabled.clone(), keys.clone());
            let focusable = focusable.clone();
            let key = keys[i].clone();
            let id = ids[i];
            let btn = Action::new("tabs-trigger", p.link.label.clone(), label, move |()| {
                click(key.clone());
                if !links {
                    id.request_focus();
                }
            })
            .id(id)
            .enabled(enabled[i])
            .tabstop(links || focus_index == Some(i))
            .selected(live)
            .role(if links {
                AccessibilityRole::Link
            } else {
                AccessibilityRole::Tab
            })
            .on_key(move |input: KeyInput| {
                if !links && let Some(n) = next(&input.key, i, &focusable, vertical, wrap) {
                    focused.set_if_modified(keys[n].clone());
                    if activate && enabled[n] {
                        keyboard(keys[n].clone());
                    }
                    ids[n].request_focus();
                    KeyPass::Stop
                } else {
                    KeyPass::Pass
                }
            });
            rect().key(&p.link.id).child(btn).into_element()
        });
        let list = slot(rect(), "tabs-list")
            .a11y_alt(self.label.clone())
            .a11y_role(if links {
                AccessibilityRole::Navigation
            } else {
                AccessibilityRole::TabList
            })
            .maybe(!vertical, |r| r.horizontal())
            .padding(space(1.))
            .maybe(!line, |r| {
                r.background(t.color.muted).corner_radius(t.radius.control)
            })
            .maybe(line, |r| r.spacing(space(1.)))
            .children(buttons);
        slot(wide(), if links { "link-tabs" } else { "tabs" })
            .maybe(vertical, |r| r.horizontal())
            .spacing(space(2.))
            .child(list)
            .maybe_child((line && !vertical).then(|| divider(t)))
            .maybe_child(active.map(|i| self.panels[i].panel()))
    }
}
impl Component for Tabs {
    fn render(&self) -> impl IntoElement {
        self.list(use_consume::<&'static Theme>(), false)
    }
}
/// 주소 유지와 뒤로 가기 처리는 호출자가 `Tabs::on_change`에서 하고 복원한 주소를 selected로 준다.
#[derive(Clone, PartialEq)]
pub struct LinkTabs(pub Tabs);
impl Component for LinkTabs {
    fn render(&self) -> impl IntoElement {
        self.0.list(use_consume::<&'static Theme>(), true)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn single_and_multiple_modes() {
        let mut open = BTreeSet::new();
        toggle_open(&mut open, "first", false);
        toggle_open(&mut open, "second", false);
        assert_eq!(open, BTreeSet::from(["second".into()]));
        toggle_open(&mut open, "first", true);
        assert_eq!(open.len(), 2);
        toggle_open(&mut open, "second", true);
        assert_eq!(open, BTreeSet::from(["first".into()]));
    }
}
