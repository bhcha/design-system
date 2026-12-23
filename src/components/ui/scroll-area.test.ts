import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScrollArea } from "./scroll-area";

const VIEWPORT = "size-full rounded-[inherit] transition-[color,box-shadow] ui-focus";

function render(scrollbarGutter?: "overlay" | "stable") {
  return renderToStaticMarkup(createElement(ScrollArea, { scrollbarGutter }, "본문"));
}

function viewportClass(html: string) {
  const viewport = html.match(/<div[^>]*data-slot="scroll-area-viewport"[^>]*>/)?.[0];
  return viewport?.match(/class="([^"]*)"/)?.[1];
}

describe("ScrollArea 막대 자리", () => {
  it("scrollbarGutter 를 주지 않으면 overlay 와 같고 뷰포트의 클래스가 이전 그대로다. stable 만 자리를 비운다", () => {
    const html = render();
    const stable = render("stable");

    expect(html).toBe(render("overlay"));
    // 뒤의 클래스는 Base UI 가 붙인다.
    expect(viewportClass(html)).toBe(`${VIEWPORT} base-ui-disable-scrollbar`);
    expect(viewportClass(stable)).toBe(`${VIEWPORT} pe-2.5 base-ui-disable-scrollbar`);
    for (const markup of [html, stable]) expect(markup).not.toMatch(/scrollbarGutter/i);
  });
});
