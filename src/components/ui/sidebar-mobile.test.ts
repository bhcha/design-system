import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sidebar, SidebarProvider, type SidebarMobileLabels } from "./sidebar";

/**
 * #112 — 좁은 창 서랍의 이름과 설명을 밖에서 바꾼다.
 * 서버 렌더는 늘 넓은 창이고 Sheet 는 포털이라, 폭 판정과 Sheet 부품을 대신해 넘긴 글자와 props 만 본다.
 * 실제 접근 이름은 e2e 가 본다.
 */
const sheet = vi.hoisted(() => ({ props: [] as Record<string, unknown>[] }));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/components/ui/sheet", async () => {
  const { createElement } = await import("react");
  const part = (slot: string) =>
    function Part({ children }: { children?: React.ReactNode }) {
      return createElement("div", { "data-slot": slot }, children);
    };
  return {
    Sheet: ({ children, ...props }: { children?: React.ReactNode }) => {
      sheet.props.push(props);
      return children;
    },
    SheetContent: part("content"),
    SheetHeader: part("header"),
    SheetTitle: part("title"),
    SheetDescription: part("description"),
  };
});

describe("좁은 창 Sidebar 의 labels", () => {
  beforeEach(() => {
    sheet.props.length = 0;
  });

  const render = (labels?: Partial<SidebarMobileLabels>) =>
    renderToStaticMarkup(createElement(SidebarProvider, null, createElement(Sidebar, { labels })));
  const text = (html: string, slot: string) => html.match(new RegExp(`data-slot="${slot}">([^<]*)<`))![1];

  it("주지 않으면 한글 기본값이다", () => {
    const html = render();
    expect(text(html, "title")).toBe("사이드바");
    expect(text(html, "description")).toBe("모바일 사이드바를 표시합니다.");
  });

  it("준 글자로 바뀌고 labels 는 Sheet 로 새지 않는다", () => {
    const html = render({ mobileTitle: "Settings menu", mobileDescription: "Choose a settings page." });
    expect(text(html, "title")).toBe("Settings menu");
    expect(text(html, "description")).toBe("Choose a settings page.");
    expect(sheet.props).toHaveLength(1);
    expect(sheet.props[0]).not.toHaveProperty("labels");
  });

  it("하나만 주면 나머지는 기본값이다", () => {
    const html = render({ mobileTitle: "설정" });
    expect(text(html, "title")).toBe("설정");
    expect(text(html, "description")).toBe("모바일 사이드바를 표시합니다.");
  });

  it.each<[string, Partial<SidebarMobileLabels>]>([
    ["없는 키", {}],
    ["undefined", { mobileTitle: undefined, mobileDescription: undefined }],
    ["빈 글자", { mobileTitle: "", mobileDescription: "" }],
    ["공백뿐인 글자", { mobileTitle: "  ", mobileDescription: "  " }],
  ])("%s 는 주지 않은 것과 같다", (_, labels) => {
    expect(render(labels)).toBe(render());
  });
});
