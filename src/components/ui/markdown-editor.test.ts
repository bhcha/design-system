import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { MarkdownEditorSurface, markdownEditorTheme } from "./markdown-editor";

const source = readFileSync("src/components/ui/markdown-editor.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** 규칙을 [선택자, 속성, 값] 으로 편다. */
const rules = Object.entries(markdownEditorTheme).flatMap(([selector, body]) =>
  Object.entries(body).flatMap(([key, value]): [string, string, string][] =>
    typeof value === "string"
      ? [[selector, key, value]]
      : Object.entries(value as Record<string, string>).map(([property, inner]) => [`${selector} ${key}`, property, inner]),
  ),
);
const selectors = Object.keys(markdownEditorTheme);

describe("markdownEditorTheme", () => {
  it("값이 토큰 변수와 키워드뿐이다", () => {
    for (const [selector, property, value] of rules) {
      expect(value, `${selector} ${property}`).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|\d(?:px|rem|em)\b/i);
    }
  });

  it("쓰는 변수가 모두 선언돼 있고 @theme inline 의 이름은 쓰지 않는다", () => {
    const inline = [...css.matchAll(/@theme inline\s*\{([^}]*)\}/g)].map(([, body]) => body).join("\n");
    expect(inline).toContain("--color-foreground:");
    const used = new Set(rules.flatMap(([, , value]) => [...value.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name)));
    expect(used.size).toBeGreaterThan(15);
    for (const name of used) {
      if (name === "--markdown-editor-inset") {
        expect(source).toContain(`[${name}:--spacing(4)]`);
        continue;
      }
      expect(css, name).toMatch(new RegExp(`^\\s*${name}:`, "m"));
      expect(inline, name).not.toMatch(new RegExp(`^\\s*${name}:`, "m"));
    }
  });

  it("줄 높이를 흔들 선언이 없다", () => {
    expect(Object.keys(markdownEditorTheme[".cm-line"])).toEqual(["padding"]);
    expect(rules.filter(([, property]) => property.startsWith("margin"))).toEqual([]);
    expect(selectors.filter((selector) => /activeLine/.test(selector))).toEqual([]);
    const allowed = new Set(["color", "fontWeight", "fontStyle", "textDecoration"]);
    for (const [selector, property] of rules) {
      if (selector.startsWith(".cm-md-")) expect(allowed.has(property), `${selector} ${property}`).toBe(true);
    }
  });

  it("이슈가 적은 문법 클래스를 모두 칠하고, 겹칠 때 이길 차례를 지킨다", () => {
    const names = [
      "heading", "strong", "emphasis", "strikethrough", "code", "link", "url", "quote", "rule", "mark",
      "label", "string", "escape", "entity", "comment", "task", "meta",
    ];
    for (const name of names) expect(selectors).toContain(`.cm-md-${name}`);
    const at = (name: string) => selectors.indexOf(name);
    expect(at(".cm-md-link")).toBeLessThan(at(".cm-md-url"));
    expect(at(".cm-searchMatch")).toBeLessThan(at(".cm-searchMatch-selected"));
    expect(selectors.filter((selector) => selector.startsWith(".cm-md-")).at(-1)).toBe(".cm-md-mark");
  });

  it("패널을 display 로 없애지 않는다 — 엔진이 그 자리로 스크롤 여유를 잰다", () => {
    expect(rules.filter(([, property]) => property === "display")).toEqual([]);
  });

  it("EditorView.theme 에 그대로 넘길 수 있다", () => {
    expect(() => EditorView.theme(markdownEditorTheme)).not.toThrow();
  });
});

describe("MarkdownEditorSurface", () => {
  it("틀의 모양과 포커스 표시가 있고 나머지 prop 이 넘어간다", () => {
    const html = renderToStaticMarkup(createElement(MarkdownEditorSurface, { id: "source", className: "h-80" }));
    expect(html).toMatch(/^<div data-slot="markdown-editor" class="[^"]*" id="source"><\/div>$/);
    for (const name of ["rounded-control", "border-input-strong", "ui-group-focus", "h-80"]) expect(html).toContain(name);
    expect(html).not.toContain("h-full");
  });

  it("CodeMirror 를 import 하지 않는다", () => {
    expect(source).not.toMatch(/from "@codemirror/);
  });

  it("포커스 표시가 엔진의 글 칸을 본다", () => {
    const block = css.slice(css.indexOf("@utility ui-group-focus"));
    expect(block.slice(0, block.indexOf("outline-offset"))).toContain("&:has(.cm-content:focus-visible)");
  });
});
