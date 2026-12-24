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
