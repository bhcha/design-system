import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SidebarSeparator } from "./sidebar";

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
