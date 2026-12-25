import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  SidePanel,
  clampSidePanelSize,
  dragSidePanelSize,
  keySidePanelSize,
  normalizeSidePanelSize,
} from "./side-panel";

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

describe("SidePanel 크기 조절 계산", () => {
  it("최소와 최대 사이로 자르고, 창이 최소보다 작으면 최대가 이긴다", () => {
    expect(clampSidePanelSize(400.4, 320, 800)).toBe(400);
    expect(clampSidePanelSize(100, 320, 800)).toBe(320);
    expect(clampSidePanelSize(900, 320, 800)).toBe(800);
    expect(clampSidePanelSize(400, 360, 300)).toBe(300);
  });

  it("포인터가 왼쪽 · 위로 간 만큼 커진다", () => {
    expect(dragSidePanelSize(384, 900, 860, 320, 800)).toBe(424);
    expect(dragSidePanelSize(384, 900, 940, 320, 800)).toBe(344);
    expect(dragSidePanelSize(384, 900, 0, 320, 800)).toBe(800);
    expect(dragSidePanelSize(384, 900, 1200, 320, 800)).toBe(320);
  });

  it("축에 맞는 화살표 · Home · End 만 다룬다", () => {
    expect(keySidePanelSize("width", "ArrowLeft", 400, 320, 800)).toBe(416);
    expect(keySidePanelSize("width", "ArrowRight", 400, 320, 800)).toBe(384);
    expect(keySidePanelSize("height", "ArrowUp", 400, 360, 800)).toBe(416);
    expect(keySidePanelSize("height", "ArrowDown", 400, 360, 800)).toBe(384);
    expect(keySidePanelSize("height", "ArrowDown", 365, 360, 800)).toBe(360);
    expect(keySidePanelSize("width", "Home", 400, 320, 800)).toBe(320);
    expect(keySidePanelSize("width", "End", 400, 320, 800)).toBe(800);
    expect(keySidePanelSize("width", "ArrowUp", 400, 320, 800)).toBeNull();
    expect(keySidePanelSize("height", "ArrowLeft", 400, 360, 800)).toBeNull();
    expect(keySidePanelSize("width", "a", 400, 320, 800)).toBeNull();
  });

  it("쓸 수 없는 값은 버리고 소수는 반올림한다", () => {
    expect(normalizeSidePanelSize()).toEqual({});
    expect(normalizeSidePanelSize({ width: 0, height: -1 })).toEqual({});
    expect(normalizeSidePanelSize({ width: NaN, height: Infinity })).toEqual({});
    expect(normalizeSidePanelSize({ width: 480.6 })).toEqual({ width: 481 });
  });
});

describe("SidePanel 크기 조절", () => {
  const props = { id: "chat", variant: "floating", title: "제목" } as const;
  const render = (extra: object) => renderToStaticMarkup(createElement(SidePanel, { ...props, ...extra }, "본문"));

  it("resizable 을 주지 않으면 aside 가 이전 그대로고, 레일은 resizable 을 무시한다", () => {
    expect(render({})).toContain(
      '<aside aria-labelledby="chat-title" class="flex w-full shrink-0 flex-col overflow-hidden rounded-container border border-border bg-background lg:fixed lg:right-3 lg:bottom-3 lg:z-20 lg:w-80 2xl:w-96 tone-app:rounded-panel tone-app:lg:right-4 tone-app:lg:bottom-4 tone-app:lg:w-83 tone-app:lg:shadow-[var(--shadow-dialog)] lg:top-17 tone-app:lg:top-auto tone-app:lg:h-[min(calc(var(--spacing)*180),calc(100dvh-var(--spacing)*22))]"><div',
    );
    expect(render({ resizable: false, defaultSize: { width: 500 } })).toBe(render({}));
    expect(render({ variant: "rail", resizable: true, defaultSize: { width: 500 } })).toBe(render({ variant: "rail" }));
  });

  it("손잡이 둘이 폭 · 높이 순서로 Card 앞에 있고, 재기 전에는 값이 없다", () => {
    const html = render({ resizable: true });
    const handles = html.match(/<div role="separator"[^>]*>/g) ?? [];
    expect(handles).toHaveLength(2);
    expect(handles[0]).toContain('aria-orientation="vertical" aria-label="패널 폭 조절" aria-controls="chat-panel"');
    expect(handles[1]).toContain('aria-orientation="horizontal" aria-label="패널 높이 조절" aria-controls="chat-panel"');
    for (const handle of handles) {
      expect(handle).toContain('tabindex="0"');
      expect(handle).not.toContain("aria-valuenow");
    }
    expect(html.lastIndexOf('role="separator"')).toBeLessThan(html.indexOf('data-slot="card"'));
    expect(html).not.toContain("style=");
  });

  it("처음 크기를 주면 변수로 내리고 기본 폭 · 높이 클래스를 갈아 끼운다", () => {
    const wide = render({ resizable: true, defaultSize: { width: 480 } });
    const aside = wide.match(/<aside[^>]*>/)![0];
    expect(aside).toContain('style="--side-panel-width:480px"');
    for (const gone of [" lg:w-80", " 2xl:w-96", " tone-app:lg:w-83"]) expect(aside).not.toContain(`${gone} `);
    expect(aside).toContain("lg:top-17");
    expect(wide.match(/^<div[^>]*>/)![0]).toContain("--side-panel-width:480px");
    expect(render({ resizable: true, spacer: "none", defaultSize: { width: 480 } }).startsWith("<aside ")).toBe(true);

    const tall = render({ resizable: true, defaultSize: { height: 500 } }).match(/<aside[^>]*>/)![0];
    expect(tall).toContain('style="--side-panel-height:500px"');
    expect(tall).not.toContain("lg:top-17");
    expect(tall).toContain(" lg:top-auto");
  });
});
