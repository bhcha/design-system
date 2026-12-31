import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_COLOR } from "./design-tokens";

const globals = readFileSync(
  join(process.cwd(), "src/app/globals.css"),
  "utf8",
);

/** 앱 톤이 걸리는 문서 뿌리(적용 차이 22). */
const TONE_ROOT = `:root:is([data-ui-tone="app"], :has([data-ui-tone="app"]))`;

function tokenValue(name: string): string | undefined {
  const match = new RegExp(`^\\s*${name}:\\s*([^;]+);`, "m").exec(globals);
  return match?.[1].trim();
}

describe("토큰 정본", () => {
  it("JS 미러의 theme-color 가 globals.css 와 어긋나지 않는다", () => {
    expect(THEME_COLOR).toBe(tokenValue("--background"));
  });

  it("타입 스케일이 design.md typography 원문(= Tailwind 기본 8단계)이다", () => {
    const expected: Record<string, [string, string]> = {
      xs: ["12px", "16px"], // caption-sm
      sm: ["14px", "20px"], // body-sm
      base: ["16px", "24px"], // body-md
      lg: ["18px", "28px"], // heading-sm
      xl: ["20px", "28px"], // heading-md
      "2xl": ["24px", "32px"], // heading-lg
      "3xl": ["30px", "36px"], // display-lg
      "4xl": ["36px", "40px"], // display-xl
    };
    for (const [name, [size, lineHeight]] of Object.entries(expected)) {
      expect(tokenValue(`--text-${name}`)).toBe(size);
      expect(tokenValue(`--text-${name}--line-height`)).toBe(lineHeight);
    }
    // 밀도 절이 같은 이름을 다시 정의한다 — 이름 집합만 본다(새 크기 이름이 생기지 않는다).
    const declared = [...new Set([...globals.matchAll(/^\s*--text-([a-z0-9]+):/gm)].map(([, n]) => n))];
    expect(declared.sort()).toEqual(Object.keys(expected).sort());
  });

  it("compact 밀도는 spacing 0.8배 · 타입 스케일 안의 값 · 최소 12px 이다 (이슈 #10)", () => {
    const start = globals.indexOf(`[data-ui-density="compact"]`);
    expect(start).toBeGreaterThan(-1);
    const block = globals.slice(start, globals.indexOf("}", start));
    const value = (name: string) =>
      new RegExp(`^\\s*${name}:\\s*([^;]+);`, "m").exec(block)?.[1].trim();
    expect(value("--spacing")).toBe("3.2px");
    const scale = new Set(["12px", "14px", "16px", "18px", "20px", "24px", "30px", "36px"]);
    for (const name of ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl"]) {
      const size = value(`--text-${name}`);
      expect(scale.has(size ?? ""), `--text-${name}: ${size}`).toBe(true);
      expect(Number.parseFloat(size ?? "0")).toBeGreaterThanOrEqual(12);
    }
    // 모바일(768px 미만)에서는 적용하지 않는다.
    expect(globals.lastIndexOf("@media (min-width: 768px) and (pointer: fine)", start)).toBeGreaterThan(-1);
  });

  it("spacing 이 4px 그리드에 결박돼 있다", () => {
    expect(tokenValue("--spacing")).toBe("4px");
  });

  it("곡률이 design.md rounded 원문이다", () => {
    expect(tokenValue("--radius-sm")).toBe("6px");
    expect(tokenValue("--radius-md")).toBe("8px");
    expect(tokenValue("--radius-lg")).toBe("12px");
    expect(tokenValue("--radius-full")).toBe("9999px");
  });

  it("shadcn 시맨틱 색이 design.md 값이다", () => {
    expect(tokenValue("--background")).toBe("#ffffff");
    expect(tokenValue("--foreground")).toBe("#000000");
    expect(tokenValue("--primary")).toBe("#000000");
    expect(tokenValue("--primary-active")).toBe("#090909");
    expect(tokenValue("--muted")).toBe("#fafafa");
    expect(tokenValue("--muted-foreground")).toBe("#737373");
    expect(tokenValue("--border")).toBe("#e5e5e5");
    expect(tokenValue("--ring")).toBe("#3b82f6");
  });

  it("Tailwind 기본 팔레트·타입 스케일이 비워져 있다", () => {
    for (const namespace of [
      "--color-*",
      "--text-*",
      "--radius-*",
      "--shadow-*",
      "--breakpoint-*",
      "--container-*",
    ]) {
      expect(globals).toContain(`${namespace}: initial;`);
    }
  });

  it("떠 있는 면만 전용 그림자 토큰을 갖는다", () => {
    const names = (css: string) => [...css.matchAll(/^\s*(--shadow-[a-z-]+):/gm)].map(([, name]) => name);
    // 앱 톤의 어두운 블록은 같은 두 이름을 한 번씩 다시 정한다(적용 차이 22). 그 밖의 선언은 @theme 의 둘뿐이다.
    const open = `${TONE_ROOT} [data-ui-theme="dark"] {`;
    const start = globals.indexOf(open);
    expect(start).toBeGreaterThan(-1);
    expect(globals.indexOf(open, start + 1)).toBe(-1);
    const end = globals.indexOf("}", start);
    expect(names(globals.slice(start, end))).toEqual(["--shadow-popover", "--shadow-dialog"]);
    expect(names(globals.slice(0, start) + globals.slice(end))).toEqual(["--shadow-popover", "--shadow-dialog"]);
    const card = readFileSync(join(process.cwd(), "src/components/ui/card.tsx"), "utf8");
    expect(card).not.toMatch(/shadow-(popover|dialog)/);
  });

  it("컨트롤·컨테이너 곡률과 크기가 간격 배율에 의존하지 않는다", () => {
    expect(tokenValue("--radius-control")).toBe("8px");
    expect(tokenValue("--radius-container")).toBe("12px");
    expect(tokenValue("--radius-inner")).toBe("4px");
    for (const [name, value] of Object.entries({xs: 24, sm: 32, md: 32, default: 36, lg: 40, touch: 44, icon: 16})) {
      expect(tokenValue(`--control-${name}`)).toBe(`${value}px`);
    }
  });
});

/* 어두운 테마 범위 — 이슈 #24 · design.md 적용 차이 20 ------------------------------------- */

/** 주석을 같은 길이의 공백으로 지운 글자 — 주석 속 `{rounded.lg}` 같은 중괄호가 깊이 계산을 흐리지 않게 한다. */
const code = globals.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));

const DARK_OPEN = `[data-ui-theme="dark"] {`;
const darkStart = code.indexOf(DARK_OPEN);
const darkBlock = darkStart < 0 ? "" : code.slice(darkStart, code.indexOf("}", darkStart));

/** 블록 글자에서 `--name: value;` 선언을 모은다. */
function declarations(block: string): Map<string, string> {
  return new Map(
    [...block.matchAll(/^\s*(--[a-z0-9-]+):\s*([^;]+);/gm)].map(([, name, value]) => [name, value.trim()]),
  );
}

/** `open` 으로 시작하는 블록마다 짝이 맞는 닫는 중괄호까지 자른다. */
function blocks(open: string): string[] {
  const found: string[] = [];
  let from = 0;
  for (;;) {
    const start = code.indexOf(open, from);
    if (start < 0) return found;
    let depth = 0;
    let end = start;
    for (let i = code.indexOf("{", start); i < code.length; i += 1) {
      if (code[i] === "{") depth += 1;
      if (code[i] === "}") depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
    found.push(code.slice(start, end));
    from = end;
  }
}

/** 밝은 쪽(:root 와 @theme 블록)에서 색 값을 가진 변수 이름. */
function lightColorNames(): Set<string> {
  const sources = [...blocks("\n:root {"), ...blocks("@theme {")];
  const names = new Set<string>();
  for (const block of sources) {
    for (const [name, value] of declarations(block)) {
      if (/^(#|rgba?\(|color-mix\()/.test(value)) names.add(name);
    }
  }
  return names;
}

/** 어두운 범위에서 다시 정하지 않는 색 토큰 — 설계의 명시 목록(적용 차이 19 · 20). */
const UNCHANGED_COLORS = [
  "--color-black",
  "--color-white",
  "--color-terminal-red",
  "--color-terminal-yellow",
  "--color-terminal-green",
  "--color-brand-google-fill",
  "--color-brand-google-stroke",
  "--color-brand-google-ink",
  "--color-brand-google-neutral",
  "--color-avatar-violet",
  "--color-avatar-violet-foreground",
];

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`불투명 6자리 hex 가 아니다: ${hex}`);
  const channel = (offset: number) => {
    const c = Number.parseInt(match[1].slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("어두운 테마 범위 (이슈 #24)", () => {
  const dark = declarations(darkBlock);
  const value = (name: string) => {
    const v = dark.get(name);
    if (!v) throw new Error(`어두운 블록에 ${name} 이 없다`);
    return v;
  };

  it("밝은 쪽의 색 토큰 가운데 명시 예외를 뺀 전부가 어두운 블록에 있다", () => {
    const light = lightColorNames();
    // 목록이 비어 있거나 크게 줄면 수집이 깨진 것이다(밝은 쪽 색 토큰은 쉰 개가 넘는다).
    expect(light.size).toBeGreaterThan(50);
    for (const name of UNCHANGED_COLORS) expect(light.has(name), name).toBe(true);
    const expected = [...light].filter((name) => !UNCHANGED_COLORS.includes(name)).sort();
    expect([...dark.keys()].sort()).toEqual(expected);
  });

  it("어두운 블록은 색 토큰만 다시 정한다(간격 · 곡률 · 글자 · 컨트롤 크기 없음)", () => {
    const light = lightColorNames();
    const extra = [...dark.keys()].filter((name) => !light.has(name));
    expect(extra).toEqual([]);
  });

  it("값 블록이 :root · 마지막 @theme 뒤에 있고 어떤 @layer 에도 들어 있지 않다", () => {
    expect(darkStart).toBeGreaterThan(code.indexOf("\n:root {"));
    expect(darkStart).toBeGreaterThan(code.lastIndexOf("@theme {"));
    let depth = 0;
    for (let i = 0; i < darkStart; i += 1) {
      if (code[i] === "{") depth += 1;
      if (code[i] === "}") depth -= 1;
    }
    expect(depth).toBe(0);
  });

  it("범위 요소의 color-scheme · color 는 @layer base 안에서 밝은 color-scheme 뒤에 정한다", () => {
    const rule = /@layer base \{\s*\[data-ui-theme="dark"\] \{([^}]*)\}/.exec(code);
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(/color-scheme:\s*dark;/);
    expect(rule![1]).toMatch(/color:\s*var\(--foreground\);/);
    expect(rule!.index).toBeGreaterThan(code.indexOf("color-scheme: light;"));
  });

  it("참고 파일 · design.md 에서 온 값이다", () => {
    expect(value("--background")).toBe("#171717"); // design.md surface-dark
    expect(value("--foreground")).toBe("#ffffff"); // design.md on-dark
    expect(value("--primary")).toBe("#ffffff"); // button-pill-on-dark
    expect(value("--destructive")).toBe("#ff9995"); // 참고
    expect(value("--border")).toBe("#2c2c2c"); // 참고
  });

  it("글자 대비가 4.5:1 이상이다", () => {
    const surfaces = ["--background", "--muted", "--accent", "--selected"];
    for (const text of ["--foreground", "--color-charcoal", "--muted-foreground"]) {
      for (const surface of surfaces) {
        expect(contrast(value(text), value(surface)), `${text} / ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(value("--primary-foreground"), value("--primary"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(value("--primary-foreground"), value("--primary-active"))).toBeGreaterThanOrEqual(4.5);
    for (const surface of ["--background", "--popover", "--color-status-danger-soft"]) {
      expect(contrast(value("--destructive"), value(surface)), `--destructive / ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const tone of ["ok", "info", "warn", "danger"]) {
      const text = value(`--color-status-${tone}`);
      for (const surface of [`--color-status-${tone}-soft`, "--background", "--muted"]) {
        expect(contrast(text, value(surface)), `status-${tone} / ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const syntax of ["keyword", "string", "constant", "function", "comment", "punctuation"]) {
      for (const surface of ["--muted", "--color-status-info-soft", "--color-status-warn-soft"]) {
        expect(contrast(value(`--color-syntax-${syntax}`), value(surface)), `syntax-${syntax} / ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("밝은 쪽의 구문 색도 코드 면과 찾은 곳 위에서 4.5:1 이상이다 (이슈 #104)", () => {
    for (const syntax of ["keyword", "string", "constant", "function", "comment", "punctuation"]) {
      for (const surface of ["--muted", "--color-status-info-soft", "--color-status-warn-soft"]) {
        const [text, face] = [`--color-syntax-${syntax}`, surface].map((name) => tokenValue(name)!);
        expect(contrast(text, face), `syntax-${syntax} / ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("포커스 링이 어두운 면에서 3:1 이상이다", () => {
    for (const surface of ["--background", "--popover", "--selected"]) {
      expect(contrast(value("--ring"), value(surface)), surface).toBeGreaterThanOrEqual(3);
    }
  });

  it("hover · 선택 · muted · hairline 면이 서로 다른 색이다", () => {
    const ladder = ["--muted", "--accent", "--border", "--selected"].map(value);
    expect(new Set(ladder).size).toBe(ladder.length);
  });

  it("Google 버튼의 비활성 글자 고정 값이 밝은 쪽 --color-mute 와 같다", () => {
    const start = code.indexOf("@utility ui-google-mark");
    expect(start).toBeGreaterThan(-1);
    const block = code.slice(start, code.indexOf("@utility", start + 1));
    const pinned = /^\s*--color-mute:\s*([^;]+);/m.exec(block)?.[1].trim();
    expect(pinned).toBeDefined();
    expect(pinned).toBe(tokenValue("--color-mute"));
  });

  it("dark: 변형이 data-ui-theme 범위를 보고 .dark 클래스는 보지 않는다", () => {
    const line = /^@custom-variant dark .*$/m.exec(code)?.[0] ?? "";
    expect(line).toContain(`[data-ui-theme="dark"]`);
    expect(line).not.toContain(".dark");
  });

  it("화면 전체(extent=page) 선택자가 세 곳에서 두 속성을 모두 요구하고, 변형은 :where 로 감싼다 (이슈 #32)", () => {
    const page = `:root:has([data-ui-theme="dark"][data-ui-theme-extent="page"])`;
    const line = /^@custom-variant dark .*$/m.exec(code)?.[0];
    expect(line).toBe(`@custom-variant dark (&:is([data-ui-theme="dark"] *, :where(${page}) *));`);
    expect(code).toContain(`\n${page},\n${DARK_OPEN}`);
    const rule = blocks(`\n  ${page} {`);
    expect(rule).toHaveLength(1);
    expect(rule[0]).toMatch(/color-scheme:\s*dark;/);
    expect(code.indexOf(rule[0])).toBeGreaterThan(code.indexOf("color-scheme: light;"));
    // 이 세 곳과, 앱 톤의 어두운 문서 선택자 하나 말고는 표시를 보는 선택자가 없다.
    expect(code).toContain(
      `\n${TONE_ROOT}:is([data-ui-theme="dark"], :has([data-ui-theme="dark"][data-ui-theme-extent="page"])),\n${TONE_ROOT} ${DARK_OPEN}`,
    );
    expect(code.split("data-ui-theme-extent").length - 1).toBe(4);
    // 톤의 선택자는 :root 와 :has 사이에 톤 조건이 끼어 page 글자와 겹치지 않는다. 그래서 셋 그대로다.
    expect(code.split(page).length - 1).toBe(3);
  });

  it("포털 파일마다 data-ui-density 를 단 자리에 data-ui-theme 도 단다", () => {
    const dir = join(process.cwd(), "src/components/ui");
    const portalFiles = readdirSync(dir).filter(
      (file) => file.endsWith(".tsx") && file !== "density.tsx" && file !== "theme-scope.tsx",
    );
    let withDensity = 0;
    for (const file of portalFiles) {
      const source = readFileSync(join(dir, file), "utf8");
      const density = source.split("data-ui-density={").length - 1;
      const theme = source.split("data-ui-theme={").length - 1;
      expect(theme, file).toBe(density);
      if (density > 0) withDensity += 1;
    }
    expect(withDensity).toBe(14);
  });
});

/* 제목 서체 — 이슈 #46 · design.md 적용 차이 21 --------------------------------------------- */

describe("제목 서체 (이슈 #46)", () => {
  const LANG_OPEN = "\n  [lang] {";
  const KO_OPEN = "\n  :root:lang(ko),\n  [lang]:lang(ko) {";
  const heading = (block: string | undefined) =>
    declarations(block ?? "").get("--font-heading")?.replace(/\s+/g, " ");

  it("--font-heading 을 @theme inline 에 두지 않는다(유틸리티에 값이 박히면 언어별 덮어쓰기가 죽는다)", () => {
    const inline = blocks("@theme inline {");
    expect(inline.length).toBeGreaterThan(0);
    for (const block of inline) expect(block).not.toContain("--font-heading");
  });

  it("@theme 의 기본값과 [lang] 규칙의 값이 같고 Nunito 가 먼저다", () => {
    const base = blocks("@theme {").map(heading).filter(Boolean);
    expect(base).toHaveLength(1);
    expect(base[0]).toMatch(/^var\(--font-nunito\), "Pretendard Variable",/);
    expect(blocks(LANG_OPEN)).toHaveLength(1);
    expect(heading(blocks(LANG_OPEN)[0])).toBe(base[0]);
  });

  it("한국어 범위의 값은 기본값에서 Nunito 만 뺀 것이다", () => {
    expect(blocks(KO_OPEN)).toHaveLength(1);
    const korean = heading(blocks(KO_OPEN)[0]);
    expect(korean).toMatch(/^"Pretendard Variable",/);
    expect(korean).not.toContain("--font-nunito");
    expect(korean).toBe(heading(blocks(LANG_OPEN)[0])?.replace("var(--font-nunito), ", ""));
  });

  it("두 규칙이 같은 @layer base 안에 있고 한국어 규칙이 뒤에 있다", () => {
    const layer = blocks("@layer base {").find((block) => block.includes(LANG_OPEN));
    expect(layer).toBeDefined();
    expect(layer!.indexOf(KO_OPEN)).toBeGreaterThan(layer!.indexOf(LANG_OPEN));
  });

  it("앱 톤은 뿌리와 lang 속성마다 기본값을 다시 정해 한국어 규칙을 덮는다(적용 차이 22)", () => {
    const tone = blocks(`\n${TONE_ROOT},\n${TONE_ROOT} [lang] {`);
    expect(tone).toHaveLength(1);
    expect(heading(tone[0])).toBe(heading(blocks(LANG_OPEN)[0]));
  });
});

/* 앱 톤의 값 — 이슈 #56 · #57 · #58 · design.md 적용 차이 22 ---------------------------------- */

describe("앱 톤의 값 (이슈 #56 · #57 · #58)", () => {
  /** `open` 으로 시작하는 블록이 하나뿐인지 보고 그 선언을 돌려준다. */
  const only = (open: string) => {
    const found = blocks(open);
    expect(found, open).toHaveLength(1);
    return declarations(found[0]);
  };
  const root = () => only(`\n${TONE_ROOT} {`);
  const dark = () => only(`\n${TONE_ROOT} ${DARK_OPEN}`);
  const white = (percent: string) => `oklch(98.5% 0 0 / ${percent})`;

  it("컨트롤 높이 32 는 :root 에 한 번만 있고 h-control-md 로 이어진다", () => {
    expect(only("\n:root {").get("--control-md")).toBe("32px");
    expect(code.match(/^\s*--control-md:/gm)).toHaveLength(1);
    expect(tokenValue("--spacing-control-md")).toBe("var(--control-md)");
  });

  it("어두운 쪽의 면 · 선 · 글자가 정한 불투명도다", () => {
    const values = dark();
    for (const [name, percent] of Object.entries({
      "--card": "6%",
      "--input": "10%",
      "--input-strong": "40%",
      "--color-hairline-strong": "10%",
      "--sidebar-accent": "15%",
      "--faint": "41.5%",
      // 그대로 두기로 한 값
      "--sidebar-foreground": "85%",
      "--secondary": "8%",
      "--muted": "4%",
      "--accent": "7.5%",
      "--border": "10%",
      "--muted-foreground": "55%",
    })) {
      expect(values.get(name), name).toBe(white(percent));
    }
    expect(values.get("--primary")).toBe("#d8d8d8");
    expect(values.get("--popover")).toBe("#262626");
  });

  it("밝은 쪽의 색이 정한 값이다", () => {
    const black = (percent: string) => `oklch(14.5% 0 0 / ${percent})`;
    const colors = [...root()].filter(([, value]) => /^(#|oklch\()/.test(value));
    expect(Object.fromEntries(colors)).toEqual({
      "--background": "#ffffff",
      "--foreground": "#0a0a0a",
      "--card": black("4%"),
      "--card-foreground": "#0a0a0a",
      "--popover": "#ffffff",
      "--popover-foreground": "#0a0a0a",
      "--primary": "#2f2f2f",
      "--primary-foreground": "#fafafa",
      "--primary-active": "#0a0a0a",
      "--secondary": black("6%"),
      "--secondary-foreground": black("85%"),
      "--muted": black("3%"),
      "--muted-foreground": black("62%"),
      "--accent": black("6%"),
      "--accent-foreground": "#0a0a0a",
      "--border": black("10%"),
      "--input": black("48%"),
      "--sidebar": "#ffffff",
      "--sidebar-foreground": black("85%"),
      "--sidebar-primary": "#2f2f2f",
      "--sidebar-primary-foreground": "#fafafa",
      "--sidebar-accent": black("12%"),
      "--sidebar-accent-foreground": "#0a0a0a",
      "--sidebar-border": black("10%"),
      "--color-charcoal": black("85%"),
      "--color-hairline-strong": black("15%"),
      "--sunken": "#f0f0f0",
      "--raised": black("10%"),
    });
  });

  it("옆 메뉴의 고른 면은 두 밝기 모두 올린 면의 두 배다", () => {
    const percent = (values: Map<string, string>, name: string) => Number(values.get(name)?.match(/\/ ([\d.]+)%/)?.[1]);
    for (const values of [root(), dark()]) {
      expect(percent(values, "--accent")).toBeGreaterThan(0);
      expect(percent(values, "--sidebar-accent")).toBe(percent(values, "--accent") * 2);
    }
  });

  it("곡률은 카드 14 · 검색 칸 12 이고 나머지는 그대로다", () => {
    expect(tokenValue("--radius-search")).toBe("8px");
    const values = root();
    for (const [name, value] of Object.entries({
      sm: 6, md: 8, control: 10, lg: 10, search: 12, container: 14, xl: 14, panel: 16, "2xl": 18,
    })) {
      expect(values.get(`--radius-${name}`), name).toBe(`${value}px`);
    }
  });

  it("글자 단계는 2xl 이 24/32 이고 3xl · 4xl 은 28/34 다", () => {
    const values = only(`\n${TONE_ROOT},\n${TONE_ROOT} [data-ui-density] {`);
    for (const [name, size, lineHeight] of [["2xl", 24, 32], ["3xl", 28, 34], ["4xl", 28, 34]]) {
      expect(values.get(`--text-${name}`)).toBe(`${size}px`);
      expect(values.get(`--text-${name}--line-height`)).toBe(`${lineHeight}px`);
    }
  });

  it("흐린 글자와 진한 입력 선은 값이 없는 곳에서 보조 글자 · 입력 테두리로 떨어진다", () => {
    const inline = blocks("@theme inline {").join("\n");
    expect(inline).toContain("--color-faint: var(--faint, var(--muted-foreground));");
    expect(inline).toContain("--color-input-strong: var(--input-strong, var(--input));");
    // 값은 앱 톤의 어두운 블록 하나만 정한다.
    for (const name of ["--faint", "--input-strong"]) {
      expect(code.match(new RegExp(`^\\s*${name}:`, "gm")), name).toHaveLength(1);
      expect(dark().has(name), name).toBe(true);
    }
  });

  it("글을 적는 칸은 진한 입력 선을 쓰고, 고르기 칸 · 토글은 입력 테두리 그대로다", () => {
    const classes = (file: string) =>
      readFileSync(join(process.cwd(), "src/components/ui", file), "utf8")
        .replaceAll(/\/\*[\s\S]*?\*\//g, "")
        .split(/[\s"'`]+/);
    for (const file of ["input.tsx", "textarea.tsx", "input-group.tsx", "secret-input.tsx", "combobox.tsx", "input-otp.tsx", "rich-text-editor.tsx"]) {
      expect(classes(file), file).toContain("border-input-strong");
      expect(classes(file), file).not.toContain("border-input");
    }
    for (const file of ["select.tsx", "native-select.tsx", "toggle.tsx"]) {
      expect(classes(file), file).toContain("border-input");
      expect(classes(file), file).not.toContain("border-input-strong");
    }
    // 껍데기의 테두리를 지우는 두 칸은 그대로 테두리가 없다.
    for (const file of ["search-input.tsx", "command.tsx"]) expect(classes(file), file).toContain("border-transparent");
  });

  it("아바타의 두 색은 @theme 에만 있다", () => {
    for (const [name, value] of [["--color-avatar-violet", "#4c2fa2"], ["--color-avatar-violet-foreground", "#ffffff"]]) {
      expect(tokenValue(name)).toBe(value);
      expect(code.match(new RegExp(`^\\s*${name}:`, "gm")), name).toHaveLength(1);
      expect(blocks("@theme {").some((block) => declarations(block).has(name)), name).toBe(true);
    }
  });
});
