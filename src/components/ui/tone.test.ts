import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Tone } from "./tone";

const globals = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
const ROOT = `:root:is([data-ui-tone="app"], :has([data-ui-tone="app"]))`;

describe("Tone", () => {
  it("서버 HTML 에 표시를 단다", () => {
    expect(renderToStaticMarkup(createElement(Tone, { value: "app" } as ComponentProps<typeof Tone>, "내용"))).toBe(
      '<div data-slot="tone" data-ui-tone="app" class="contents">내용</div>',
    );
  });

  it("globals.css 의 톤 규칙은 모두 톤 뿌리 아래에 있어 켜지 않은 문서에 걸리지 않는다", () => {
    const lines = globals.split("\n").filter((line) => /^[^*]*\[data-ui-tone/.test(line) && !line.includes("<html"));
    expect(lines.length).toBeGreaterThan(5);
    for (const line of lines) expect(line).toContain(ROOT);
    // 뿌리를 통째로 잃은 규칙은 위에서 보이지 않는다. 앱 톤 구획의 선택자를 하나씩 본다.
    const start = globals.indexOf("*/", globals.indexOf("앱 톤 — design.md 적용 차이 21")) + 2;
    const section = globals.slice(start, globals.indexOf("/* ====", start)).replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...section.matchAll(/([^{};]+)\{/g)]
      .map(([, prelude]) => prelude.trim())
      .filter((prelude) => !prelude.startsWith("@"))
      .flatMap((prelude) => {
        let list = prelude.replaceAll(ROOT, "<톤>");
        // 괄호 안의 쉼표는 선택자를 나누지 않는다.
        while (/\([^()]*\)/.test(list)) list = list.replace(/\([^()]*\)/g, "");
        return list.split(",").map((selector) => selector.trim());
      });
    expect(selectors.length).toBeGreaterThan(5);
    for (const selector of selectors) expect(selector).toMatch(/^<톤>/);
    expect(globals).toContain(`@custom-variant tone-app (&:is(${ROOT} *));`);
  });

  it("한글 글꼴은 요청 굵기보다 한 칸 굵은 파일을 가리킨다", () => {
    const faces = [...globals.matchAll(/font-family: "Pretendard App";\s*font-weight: (\d+);[^}]*Pretendard-(\w+)\.subset/g)];
    expect(faces.map(([, weight, file]) => [weight, file])).toEqual([
      ["400", "Regular"],
      ["450", "Medium"],
      ["500", "SemiBold"],
      ["600", "Bold"],
    ]);
  });
});
