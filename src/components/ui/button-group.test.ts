import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buttonGroupVariants } from "./button-group";
import { RichTextEditor } from "./rich-text-editor";

const words = (value: string) => value.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(" ");
/** 그 역할을 가진 요소의 class. */
const classOf = (html: string, role: string) => {
  const tag = html.match(new RegExp(`<[a-z]+[^>]*role="${role}"[^>]*>`))?.[0] ?? "";
  return words(tag.match(/class="([^"]*)"/)?.[1] ?? "");
};

describe("이어 붙인 묶음의 곡률 (적용 차이 11)", () => {
  it("가로 묶음은 첫 조각의 왼쪽과 마지막 조각의 오른쪽이 같은 control 곡률이다", () => {
    const ends = words(buttonGroupVariants({ orientation: "horizontal" })).filter((word) => word.endsWith("!"));
    expect(ends).toEqual([
      "[&>[data-slot]:not([data-slot]~[data-slot])]:rounded-l-control!",
      "[&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-control!",
    ]);
  });

  it("본문 편집기의 도구 모음은 묶음의 곡률을 덮지 않고, 편집 영역은 Textarea 와 같은 곡률이다", () => {
    const html = renderToStaticMarkup(createElement(RichTextEditor, { "aria-label": "본문" }));
    const toolbar = classOf(html, "toolbar");
    expect(toolbar.some((word) => word.endsWith(":rounded-r-control!"))).toBe(true);
    expect(toolbar.some((word) => word.includes("rounded-r-full"))).toBe(false);
    const body = classOf(html, "textbox");
    expect(body).toContain("rounded-control");
    expect(body).not.toContain("rounded-lg");
  });
});
