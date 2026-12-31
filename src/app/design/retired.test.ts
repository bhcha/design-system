import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Specimen } from "./_catalog";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

/** 이슈 #86 의 묶음 가 · 나 열둘과, 소유자 댓글로 더해진 묶음 다 둘. code-viewer 는 쓰는 제품이 생겨 #103 에서 뺐다. 끝의 셋은 #84 · #85 가 표시한 것이다(#150). */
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
  "resizable",
  "text-input",
  "side-nav",
  "app-shell",
];

const retiredTable = read("README.md").split("### 새 화면에서 쓰지 않는 컴포넌트")[1].split("\n### ")[0];

/** 카탈로그가 실제로 거는 액자들. */
const SECTIONS = readdirSync(join(process.cwd(), "src/app/design/_sections"))
  .map((file) => read(`src/app/design/_sections/${file}`))
  .join("\n");

const title = (name: string) =>
  [...renderToStaticMarkup(createElement(Specimen, { name } as ComponentProps<typeof Specimen>)).matchAll(/data-specimen-retired="([^"]*)"[^>]*>([^<]*)</g)].map(
    ([, file, text]) => ({ file, text }),
  );

describe("새 화면에서 쓰지 않는 컴포넌트", () => {
  it("머리 주석에 표시가 있는 파일과 README 표의 행이 같다", () => {
    const marked = readdirSync(join(process.cwd(), "src/components/ui"))
      .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
      .filter((file) => read(`src/components/ui/${file}`).includes("새 화면에서 쓰지 않는다"))
      .map((file) => file.replace(/\.tsx$/, ""));
    const rows = [...retiredTable.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map(([, file]) => file);
    expect(rows.toSorted()).toEqual(marked.toSorted());
    expect(RETIRED.toSorted()).toEqual(marked.toSorted());
  });

  it.each(RETIRED)("%s 는 머리 주석 첫 줄 · README · 카탈로그 제목에 표시가 있다", (file) => {
    const [, first] = read(`src/components/ui/${file}.tsx`).match(/\/\*\*\n \* (.+)/) ?? [];
    expect(first).toContain("새 화면에서 쓰지 않는다. ");
    expect(retiredTable).toContain(`| \`${file}\` |`);

    // data-grid-selectable 은 data-grid 액자 안에 그려지고, 그 액자의 표시가 이름을 함께 적는다.
    const frame = file === "data-grid-selectable" ? "data-grid" : file;
    expect(SECTIONS).toMatch(new RegExp(`name="([^"]* )?${frame}\\.tsx[" ]`));
    const [mark] = title(`${frame}.tsx`);
    expect(mark).toEqual({ file: frame, text: expect.stringMatching(/^새 화면에서 쓰지 않음 · /) });
    if (frame !== file) expect(mark.text).toContain(file);
  });

  it("함께 건 액자는 해당하는 파일만 이름과 함께 적는다", () => {
    expect(title("checkbox.tsx · radio-group.tsx")).toEqual([
      { file: "radio-group", text: "radio-group: 새 화면에서 쓰지 않음 · radio-list · radio-card" },
    ]);
  });

  it.each(["thumbnail-button", "code-viewer", "badge"])("사용 중인 %s 는 머리 주석 · README · 카탈로그 제목에 표시가 없다", (file) => {
    expect(read(`src/components/ui/${file}.tsx`)).not.toContain("새 화면에서 쓰지 않는다");
    expect(retiredTable).not.toContain(`| \`${file}\` |`);
    expect(title(`${file}.tsx`)).toEqual([]);
  });

  it("design.md 22번이 앱 톤 조정 대상에서 뺀다고 적고, 표시한 파일에는 tone-app: 이 없다", () => {
    expect(read("design.md")).toMatch(/새 화면에서 쓰지 않는다"고 표시한 컴포넌트[^\n]*조정 대상에서 뺀다/);
    for (const file of RETIRED) expect(read(`src/components/ui/${file}.tsx`), file).not.toContain("tone-app:");
  });
});
