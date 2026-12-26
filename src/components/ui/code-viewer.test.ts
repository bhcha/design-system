import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { codeToTokens, createCssVariablesTheme } from "shiki";
import { describe, expect, it, vi } from "vitest";
import { CodeViewer, type CodeLanguage } from "./code-viewer";

type Props = ComponentProps<typeof CodeViewer>;
/** 문법을 기다리는 동안 멈추므로 다 그려질 때까지 기다린다. */
const settled = async (props: Props) =>
  new Response((await prerender(createElement(CodeViewer, props))).prelude).text();

const SQL = "-- 월 매출\nSELECT SUM(amount) AS revenue\nFROM orders WHERE paid = 'y';";

const SAMPLES: Record<Exclude<CodeLanguage, "text">, string> = {
  sql: SQL,
  python: "def total(items):\n    return sum(items)  # 합계",
  java: 'class A { String name = "a"; }',
  json: '{ "name": "a", "count": 1 }',
  typescript: 'const name: string = "a";',
  tsx: 'const view = <p className="a">글</p>;',
  javascript: 'const name = "a";',
  bash: 'echo "a" # 주석',
  yaml: 'name: revenue # 이름\nexpr: "SUM(amount)"',
  turtle: '@prefix ex: <http://example.com/> .\nex:a ex:label "매출"@ko .',
};

describe("CodeViewer", () => {
  it("서버와 브라우저에서 함께 쓰는 한 파일이고 언어 전체 묶음을 import 하지 않는다", () => {
    const source = readFileSync("src/components/ui/code-viewer.tsx", "utf8");
    expect(source).not.toMatch(/^"use client"/m);
    expect(source).not.toContain("async function CodeViewer");
    expect(source).not.toMatch(/from "shiki"/);
  });

  it.each(Object.entries(SAMPLES) as [Exclude<CodeLanguage, "text">, string][])(
    "%s 의 글자와 색이 shiki 의 전체 묶음이 내는 것과 같다",
    async (language, code) => {
      const html = await settled({ code, language });
      const spans = [...html.matchAll(/<span class="(text-(?:syntax-\w+|foreground)(?: italic)?)">([^<]*)<\/span>/g)].map(
        ([, name, text]) => [name.replace(" italic", ""), text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&amp;", "&")],
      );
      const theme = createCssVariablesTheme({ name: "expected", variablePrefix: "--shiki-" });
      const { tokens } = await codeToTokens(code, { lang: language, theme });
      const kind = (color?: string) => {
        const name = color?.match(/--shiki-token-([a-z-]+)/)?.[1];
        // parameter 는 따로 칠하지 않는다(전과 같다).
        if (!name || name === "parameter") return "text-foreground";
        return `text-syntax-${{ "string-expression": "string", link: "keyword" }[name] ?? name}`;
      };
      expect(spans).toEqual(tokens.flat().map((token) => [kind(token.color), token.content]));
      expect(html).toContain("text-syntax-");
    },
  );

  it("줄 번호는 읽히지 않고, 줄마다 id 가 있으며, 고른 줄만 강조한다", async () => {
    const html = await settled({ code: SQL, language: "sql", highlight: [2] });
    expect(html).toMatch(/text-syntax-keyword">SELECT/);
    for (const line of [1, 2, 3]) expect(html).toContain(`id="code-L${line}"`);
    expect(html.match(/data-highlighted/g)).toHaveLength(1);
    expect(html).toMatch(/id="code-L2"[^>]*data-highlighted|data-highlighted[^>]*id="code-L2"/);
  });

  it("YAML 과 Turtle 의 언어 이름이 배지에 보인다", async () => {
    expect(await settled({ code: SAMPLES.yaml, language: "yaml", filename: "a.yaml" })).toContain(">YAML<");
    expect(await settled({ code: SAMPLES.turtle, language: "turtle", filename: "a.ttl" })).toContain(">Turtle<");
  });

  it("text · 빈 값 · 오류는 멈추지 않고 바로 그려진다", () => {
    const now = (props: Props) => renderToStaticMarkup(createElement(CodeViewer, props));
    expect(now({ code: "그냥 글", language: "text" })).toContain("그냥 글");
    expect(now({ code: "", language: "sql" })).toContain("표시할 코드가 없다.");
    const failed = now({ code: SQL, language: "sql", error: "읽지 못했습니다" });
    expect(failed).toContain('role="alert"');
    expect(failed).not.toContain("복사");
  });

  it("언어가 준비되면 코드가 바뀌어도 멈추지 않고 바로 색이 있다", async () => {
    await settled({ code: SQL, language: "sql" });
    // 멈추면 renderToStaticMarkup 은 내용을 내지 못한다.
    const now = renderToStaticMarkup(createElement(CodeViewer, { code: "SELECT 1", language: "sql" }));
    expect(now).toMatch(/text-syntax-keyword">SELECT/);
  });

  it("문법을 불러오지 못하면 색 없이 원문을 보이고, 다시 그려도 새로 불러오지 않는다", async () => {
    vi.resetModules();
    let calls = 0;
    vi.doMock("shiki/langs/java.mjs", () => {
      calls += 1;
      throw new Error("조각 없음");
    });
    const report = vi.spyOn(console, "error").mockImplementation(() => {});
    const { CodeViewer: Fresh } = await import("./code-viewer");
    const props: Props = { code: SAMPLES.java, language: "java" };
    const html = await new Response((await prerender(createElement(Fresh, props))).prelude).text();
    expect(html).toContain("class A { String name = &quot;a&quot;; }");
    expect(html).not.toContain("text-syntax-");
    expect(renderToStaticMarkup(createElement(Fresh, props))).toContain("class A {");
    expect(calls).toBe(1);
    expect(report).toHaveBeenCalledTimes(1);
    report.mockRestore();
    vi.doUnmock("shiki/langs/java.mjs");
  });

  describe("labels", () => {
    const now = (props: Partial<Props>) =>
      renderToStaticMarkup(createElement(CodeViewer, { code: "a", language: "text", filename: "top.sql", ...props }));
    const ENGLISH = { code: "{title} code", copy: "Copy {title}", copied: "Copied", failed: "Copy failed", empty: "No code to show." };

    it("주지 않은 키 · 빈 글자 · 공백은 한글 기본값이다", () => {
      const plain = now({});
      expect(plain).toMatch(/role="group"[^>]*aria-label="top.sql 코드"/);
      expect(plain).toContain('aria-label="top.sql 복사"');
      expect(now({ labels: {} })).toBe(plain);
      expect(now({ labels: { code: "", copy: "  ", copied: undefined } })).toBe(plain);
      expect(now({ code: "", labels: { empty: " " } })).toContain("표시할 코드가 없다.");
    });

    it("{title} 이 파일 이름으로, 없으면 언어 이름으로 바뀐다", () => {
      const html = now({ labels: ENGLISH });
      expect(html).toContain('aria-label="top.sql code"');
      expect(html).toContain('aria-label="Copy top.sql"');
      expect(html).not.toMatch(/[가-힣]/);
      expect(html.match(/<button/g)).toHaveLength(1);
      expect(now({ labels: ENGLISH, filename: undefined })).toContain('aria-label="Copy Text"');
      const empty = now({ code: "", labels: ENGLISH });
      expect(empty).toContain("No code to show.");
      expect(empty).not.toContain("<button");
    });

    it("파일 이름의 $& · {title} 은 글자 그대로 들어간다", () => {
      expect(now({ labels: ENGLISH, filename: "a$&.sql" })).toContain('aria-label="Copy a$&amp;.sql"');
      expect(now({ labels: ENGLISH, filename: "{title}.sql" })).toContain('aria-label="Copy {title}.sql"');
      expect(now({ labels: { copy: "Copy" } })).toContain('aria-label="Copy"');
    });
  });
});
