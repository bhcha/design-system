import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { chatComposerNeedsHeightFallback } from "./chat-composer";
import { Textarea, textareaNeedsHeightFallback, type TextareaProps } from "./textarea";

const html = (props: TextareaProps = {}) => renderToStaticMarkup(createElement(Textarea, props));
const classes = (props?: TextareaProps) => html(props).match(/class="([^"]*)"/)![1].split(" ");

describe("Textarea", () => {
  it("variant 와 autoSize 를 주지 않으면 전과 같은 칸이다", () => {
    const markup = html({ "aria-label": "메모" });
    expect(markup).not.toMatch(/data-variant|style=|rows=/);
    expect(classes()).toEqual(expect.arrayContaining(["border-input-strong", "bg-background", "min-h-16", "dark:bg-input/30"]));
    expect(classes()).not.toContain("field-sizing-content");
  });

  it("plain 은 면과 테두리가 없고 포커스와 오류 표시는 남는다", () => {
    const plain = classes({ variant: "plain" });
    expect(html({ variant: "plain" })).toContain('data-variant="plain"');
    expect(plain).toEqual(expect.arrayContaining(["border-transparent", "bg-transparent", "ui-focus", "aria-invalid:border-destructive"]));
    expect(plain.filter((name) => /(^|:)bg-(?!transparent)|border-input/.test(name))).toEqual([]);
  });

  it("autoSize 는 한 줄에서 시작하고 rows 를 주면 그대로 둔다", () => {
    expect(html({ autoSize: true })).toContain('rows="1"');
    expect(html({ autoSize: true, rows: 3 })).toContain('rows="3"');
    const auto = classes({ autoSize: true, className: "max-h-48" });
    expect(auto).toEqual(expect.arrayContaining(["field-sizing-content", "resize-none", "max-h-48"]));
    expect(auto).not.toContain("min-h-16");
  });

  it("ChatComposer 와 같은 기준으로 높이를 잴지 정한다", () => {
    expect(chatComposerNeedsHeightFallback).toBe(textareaNeedsHeightFallback);
  });
});
