import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeScope } from "./theme-scope";

type Props = ComponentProps<typeof ThemeScope>;

/** children 은 createElement 의 셋째 인자로 준다(props 로 주면 lint 가 막는다). */
const html = (props: Omit<Props, "children">) =>
  renderToStaticMarkup(createElement(ThemeScope, props as Props, "내용"));

// 기대값은 손으로 적은 글자다.

describe("ThemeScope 의 서버 HTML", () => {
  it("extent 를 주지 않거나 content 면 이전 HTML 과 글자까지 같다", () => {
    const before = '<div data-slot="theme-scope" data-ui-theme="dark" class="contents">내용</div>';
    expect(html({ value: "dark" })).toBe(before);
    expect(html({ value: "dark", extent: "content" })).toBe(before);
  });

  it("extent=page 는 서버 HTML 에 표시를 단다", () => {
    expect(html({ value: "dark", extent: "page" })).toBe(
      '<div data-slot="theme-scope" data-ui-theme="dark" data-ui-theme-extent="page" class="contents">내용</div>',
    );
  });
});
