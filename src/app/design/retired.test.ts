import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Specimen } from "./_catalog";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

/** 이슈 #86 의 묶음 가 · 나 열둘과, 소유자 댓글로 더해진 묶음 다 셋. */
const RETIRED = [
  "lozenge",
  "radio-group",
  "drawer",
  "order-list",
  "history-list",
  "gap-checklist",
  "flow-steps",
  "stage-flow",
  "miller-columns",
  "miller-navigator",
  "data-grid",
  "data-grid-selectable",
  "graph-view",
  "code-viewer",
  "resizable",
];

const title = (name: string) =>
  [...renderToStaticMarkup(createElement(Specimen, { name } as ComponentProps<typeof Specimen>)).matchAll(/data-specimen-retired="([^"]*)"[^>]*>([^<]*)</g)].map(
    ([, file, text]) => ({ file, text }),
  );

describe("새 화면에서 쓰지 않는 컴포넌트", () => {
  it.each(RETIRED)("%s 는 머리 주석 첫 줄 · README · 카탈로그 제목에 표시가 있다", (file) => {
    const [, first] = read(`src/components/ui/${file}.tsx`).match(/\/\*\*\n \* (.+)/) ?? [];
    expect(first).toContain("새 화면에서 쓰지 않는다. ");
    const section = read("README.md").split("### 새 화면에서 쓰지 않는 컴포넌트")[1].split("\n### ")[0];
    expect(section).toContain(`| \`${file}\` |`);
    expect(title(`${file}.tsx`)).toEqual([{ file, text: expect.stringMatching(/^새 화면에서 쓰지 않음 · /) }]);
  });

  it("함께 건 액자는 해당하는 파일만 이름과 함께 적는다", () => {
    expect(title("checkbox.tsx · radio-group.tsx")).toEqual([
      { file: "radio-group", text: "radio-group: 새 화면에서 쓰지 않음 · radio-list · radio-card" },
    ]);
  });

  it("답을 받지 않은 thumbnail-button 과 쓰는 컴포넌트에는 표시가 없다", () => {
    expect(title("thumbnail-button.tsx")).toEqual([]);
    expect(title("badge.tsx")).toEqual([]);
    expect(read("src/components/ui/thumbnail-button.tsx")).not.toContain("새 화면에서 쓰지 않는다");
  });

  it("design.md 22번이 앱 톤 조정 대상에서 뺀다고 적고, 표시한 파일에는 tone-app: 이 없다", () => {
    expect(read("design.md")).toMatch(/새 화면에서 쓰지 않는다"고 표시한 컴포넌트[^\n]*조정 대상에서 뺀다/);
    for (const file of RETIRED) expect(read(`src/components/ui/${file}.tsx`), file).not.toContain("tone-app:");
  });
});
