import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SidePanel } from "./side-panel";

describe("SidePanel 자리 지킴", () => {
  it.each([
    ["rail", "hidden shrink-0 lg:block lg:w-74 2xl:w-90", []],
    ["floating", "hidden shrink-0 lg:block lg:w-77 2xl:w-93", ["tone-app:lg:w-81"]],
  ] as const)("spacer 를 주지 않은 %s 는 padded 와 같고 스페이서의 클래스가 이전 그대로다", (variant, spacer, tone) => {
    const props = { id: "chat", variant, title: "제목" };
    const html = renderToStaticMarkup(createElement(SidePanel, props, "본문"));

    expect(html).toBe(
      renderToStaticMarkup(createElement(SidePanel, { ...props, spacer: "padded" }, "본문")),
    );
    // 앱 톤(design.md 적용 차이 22)의 폭은 이전 클래스 뒤에 정확히 이만큼만 붙는다.
    expect(html.startsWith(`<div aria-hidden="true" class="${[spacer, ...tone].join(" ")}"></div><aside `)).toBe(true);
  });

  it.each(["rail", "floating"] as const)('spacer="none" 인 %s 는 스페이서만 없고 패널은 같다', (variant) => {
    const props = { id: "chat", variant, title: "제목" };
    const padded = renderToStaticMarkup(createElement(SidePanel, props, "본문"));
    const none = renderToStaticMarkup(createElement(SidePanel, { ...props, spacer: "none" }, "본문"));

    expect(none.startsWith("<aside ")).toBe(true);
    expect(none).toBe(padded.replace(/^<div aria-hidden="true"[^>]*><\/div>/, ""));
  });
});

describe("SidePanel 제목", () => {
  it("titleOverflow 를 주지 않으면 wrap 과 같고 h2 의 클래스가 이전 그대로다", () => {
    const props = { id: "chat", overline: "대화", title: "제목", onClose: () => {} };
    const html = renderToStaticMarkup(createElement(SidePanel, props, "본문"));

    expect(html).toBe(
      renderToStaticMarkup(createElement(SidePanel, { ...props, titleOverflow: "wrap" }, "본문")),
    );
    expect(html).toContain(
      '<h2 id="chat-title" class="text-base font-semibold break-words text-foreground">제목</h2>',
    );
  });

  // title 이 HTML 속성 title?: string 과 다시 교차되면 이 호출이 typecheck 에서 걸린다.
  it("title 에 요소를 넘기면 h2 안에 그려지고 aside 에 title 속성이 생기지 않는다", () => {
    const html = renderToStaticMarkup(
      createElement(SidePanel, { id: "chat", title: createElement("span", null, "요소 제목") }),
    );

    expect(html).toMatch(/<h2 id="chat-title"[^>]*><span>요소 제목<\/span><\/h2>/);
    const aside = html.match(/<aside[^>]*>/)?.[0];
    expect(aside).toContain('aria-labelledby="chat-title"');
    expect(aside).not.toMatch(/\stitle=/);
  });
});
