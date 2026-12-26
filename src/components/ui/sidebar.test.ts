import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  Sidebar,
  SidebarMenuButton,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  type SidebarLabels,
} from "./sidebar";

/** #35 — Separator 의 폭 100% 가 남으면 좌우 여백만큼 사이드바 밖으로 나간다. */
describe("SidebarSeparator", () => {
  const classes = (orientation: "horizontal" | "vertical") => {
    const html = renderToStaticMarkup(createElement(SidebarSeparator, { orientation }));
    return html.match(/class="([^"]*)"/)![1].split(" ");
  };

  it("가로 구분선은 폭 100% 대신 auto 를 쓰고, 세로 구분선은 1px 폭을 지킨다", () => {
    const horizontal = classes("horizontal");
    expect(horizontal).toContain("data-horizontal:w-auto");
    expect(horizontal).not.toContain("data-horizontal:w-full");
    expect(classes("vertical")).toContain("data-vertical:w-px");
  });
});

/** #47 — 여닫는 버튼의 글자를 밖에서 바꾼다. */
describe("SidebarTrigger · SidebarRail labels", () => {
  const inProvider = (node: React.ReactNode) =>
    renderToStaticMarkup(createElement(SidebarProvider, null, node));
  const trigger = (props: React.ComponentProps<typeof SidebarTrigger> = {}) =>
    inProvider(createElement(SidebarTrigger, props));
  const rail = (props: React.ComponentProps<typeof SidebarRail> = {}) =>
    inProvider(createElement(SidebarRail, props));
  const buttonTag = (html: string) => html.match(/<button[^>]*>/)![0];

  it("Trigger 는 기본 숨은 글자만 갖고 aria-label · title 을 달지 않는다", () => {
    const html = trigger();
    expect(html).toContain('<span class="sr-only">사이드바 열기·닫기</span>');
    expect(buttonTag(html)).not.toContain("aria-label=");
    expect(buttonTag(html)).not.toContain("title=");
  });

  it("Trigger 의 숨은 글자가 labels.toggle 로 바뀌고 labels 는 DOM 으로 새지 않는다", () => {
    const html = trigger({ labels: { toggle: "Toggle sidebar" } });
    expect(html).toContain('<span class="sr-only">Toggle sidebar</span>');
    expect(html).not.toMatch(/[가-힣]/);
    expect(html).not.toContain("labels=");
  });

  it("Trigger 에 준 aria-label 은 버튼에 붙고 숨은 글자는 labels.toggle 이며 children 은 그려지지 않는다", () => {
    const html = trigger({
      "aria-label": "메뉴",
      labels: { toggle: "Toggle sidebar" },
      children: "무시되는 자식",
    });
    expect(buttonTag(html)).toContain('aria-label="메뉴"');
    expect(html).toContain('<span class="sr-only">Toggle sidebar</span>');
    expect(html).not.toContain("무시되는 자식");
  });

  it("Rail 은 기본 글자를 aria-label · title 에 쓴다", () => {
    const tag = buttonTag(rail());
    expect(tag).toContain('aria-label="사이드바 열기·닫기"');
    expect(tag).toContain('title="사이드바 열기·닫기"');
  });

  it("Rail 의 aria-label · title 이 labels.toggle 로 바뀌고 labels 는 DOM 으로 새지 않는다", () => {
    const html = rail({ labels: { toggle: "Toggle sidebar" } });
    expect(buttonTag(html)).toContain('aria-label="Toggle sidebar"');
    expect(buttonTag(html)).toContain('title="Toggle sidebar"');
    expect(html).not.toMatch(/[가-힣]/);
    expect(html).not.toContain("labels=");
  });

  it("Rail 에 준 aria-label · title 이 labels.toggle 을 이긴다", () => {
    const html = rail({ "aria-label": "A", title: "T", labels: { toggle: "Toggle sidebar" } });
    expect(buttonTag(html)).toContain('aria-label="A"');
    expect(buttonTag(html)).toContain('title="T"');
    expect(html).not.toContain("Toggle sidebar");
  });

  it.each<[string, Partial<SidebarLabels>]>([
    ["없는 키", {}],
    ["undefined", { toggle: undefined }],
    ["빈 글자", { toggle: "" }],
    ["공백뿐인 글자", { toggle: "  " }],
  ])("%s 는 labels 를 주지 않은 것과 마크업이 같다", (_, labels) => {
    expect(trigger({ labels })).toBe(trigger());
    expect(rail({ labels })).toBe(rail());
  });
});

/** #112 — 서랍의 글자는 넓은 창의 두 갈래에 나가지 않는다. 서랍 자체는 sidebar-mobile.test.ts 가 본다. */
describe("Sidebar labels", () => {
  it.each(["none", "offcanvas"] as const)("collapsible=%s 의 마크업은 labels 를 줘도 같다", (collapsible) => {
    const render = (props: React.ComponentProps<typeof Sidebar>) =>
      renderToStaticMarkup(createElement(SidebarProvider, null, createElement(Sidebar, { collapsible, ...props })));
    expect(render({ labels: { mobileTitle: "Settings menu", mobileDescription: "Choose a page." } })).toBe(render({}));
  });

  it("버튼 글자의 타입은 toggle 하나 그대로다", () => {
    const keys: Record<keyof SidebarLabels, string> = { toggle: "x" };
    expect(Object.keys(keys)).toEqual(["toggle"]);
  });
});

/** #85 — offcanvas 로 접히면 안의 컨트롤이 숨고 레일만 남는다. 실제 동작은 e2e 가 본다. */
describe("Sidebar offcanvas 접힘", () => {
  const html = renderToStaticMarkup(
    createElement(
      SidebarProvider,
      { defaultOpen: false },
      createElement(Sidebar, null, createElement(SidebarRail)),
    ),
  );
  const classes = (slot: string) =>
    html
      .match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))![0]
      .match(/class="([^"]*)"/)![1]
      .split(" ");

  it("컨테이너는 미끄러진 뒤 숨고, 레일은 보인다", () => {
    expect(classes("sidebar-container")).toContain("group-data-[collapsible=offcanvas]:invisible");
    expect(classes("sidebar-container")).toContain("transition-[left,right,width,visibility]");
    expect(classes("sidebar-rail")).toContain("group-data-[collapsible=offcanvas]:visible");
  });
});

/** #60 — 치수는 size 로, 색은 앱 톤 전체에. */
describe("Sidebar size · SidebarMenuButton 의 고른 행", () => {
  const inProvider = (node: React.ReactNode) =>
    renderToStaticMarkup(createElement(SidebarProvider, null, node));
  const rootTag = (props: React.ComponentProps<typeof Sidebar>) =>
    inProvider(createElement(Sidebar, props)).match(/<div[^>]*data-slot="sidebar"[^>]*>/)![0];
  const button = (props: React.ComponentProps<typeof SidebarMenuButton>) =>
    inProvider(createElement(SidebarMenuButton, props)).match(/<button[^>]*>/)![0];

  it.each(["none", "offcanvas"] as const)("collapsible=%s 의 뿌리가 size 를 data-size 로 알린다", (collapsible) => {
    expect(rootTag({ collapsible })).toContain('data-size="default"');
    const md = rootTag({ collapsible, size: "md" });
    expect(md).toContain('data-size="md"');
    expect(md).toMatch(/class="[^"]*\bgroup\/sidebar[ "]/);
  });

  it("md 의 클래스는 모두 앱 톤에서만 듣는다", () => {
    const source = readFileSync(new URL("./sidebar.tsx", import.meta.url), "utf8");
    const classes = source.split(/[\s"`]+/).filter((name) => name.includes("group-data-[size=md]/sidebar:"));
    expect(classes.length).toBeGreaterThan(0);
    expect(classes.filter((name) => !name.startsWith("tone-app:"))).toEqual([]);
  });

  it("isActive 는 모양만 바꾸고 aria-current 는 호출자가 준 값 그대로다", () => {
    const active = button({ isActive: true });
    expect(active).toMatch(/ data-active=/);
    expect(button({})).not.toMatch(/ data-active=/);
    expect(active).not.toContain("aria-current");
    expect(button({ isActive: true, "aria-current": "page" })).toContain('aria-current="page"');
  });

  it("고른 행에 안쪽 테두리 클래스가 없다", () => {
    expect(button({ isActive: true })).not.toContain("inset-ring");
  });
});
