import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 마크다운 편집기 표면(이슈 #104) — 카탈로그와 앱 톤 화면의 표본에 실제 CodeMirror 를 붙여,
 * 엔진이 실행 중에 넣는 스타일을 테마가 이기는지 계산된 값으로 본다.
 */

const MAIN = "문법 색 전부 · 찾은 곳 · 부모 높이 채움";

const surface = (page: Page, label: string) =>
  page.locator('[data-slot="markdown-editor"]').filter({ has: page.getByRole("textbox", { name: label, exact: true }) });

/** 엔진은 effect 에서 붙는다. 느린 기계에서는 그려진 뒤에도 잠시 비어 있다. */
async function visit(page: Page, url: string) {
  await page.goto(url);
  const surfaces = page.locator('[data-slot="markdown-editor"]');
  await expect(surfaces.locator(".cm-editor")).toHaveCount(await surfaces.count(), { timeout: 20_000 });
}

/** 토큰을 그 자리에서 푼 값 — 어두운 범위와 앱 톤을 물려받는다. */
const token = (at: Locator, value: string, property: "color" | "background-color" = "color") =>
  at.evaluate(
    (node, [text, name]) => {
      const probe = document.createElement("span");
      probe.style.setProperty(name, text);
      node.append(probe);
      const result = getComputedStyle(probe).getPropertyValue(name);
      probe.remove();
      return result;
    },
    [value, property],
  );

const SYNTAX: Record<string, string> = {
  link: "--color-syntax-keyword",
  url: "--color-syntax-keyword",
  string: "--color-syntax-string",
  label: "--color-syntax-function",
  quote: "--color-charcoal",
  task: "--color-syntax-keyword",
  escape: "--color-syntax-constant",
  entity: "--color-syntax-constant",
  meta: "--color-syntax-punctuation",
  code: "--color-syntax-constant",
  rule: "--color-syntax-comment",
  comment: "--color-syntax-comment",
  heading: "--color-syntax-comment", // 첫 조각은 표식(#)이라 mark 가 이긴다.
  mark: "--color-syntax-comment",
};

for (const [name, url, label] of [
  ["기본", "/design", "원문"],
  ["어두운 범위", "/design", "어두운 원문"],
  ["앱 톤 어두운 쪽", "/design/tone-page", "앱 톤 원문"],
  ["앱 톤 밝은 쪽", "/design/tone-page?theme=light", "앱 톤 원문"],
] as const) {
  test(`${name} — 문법 색과 찾은 곳이 그 자리의 토큰 값이다`, async ({ page }) => {
    await visit(page, url);
    const root = surface(page, label);
    await expect(root).toHaveCount(1);
    for (const [kind, value] of Object.entries(SYNTAX)) {
      await expect(root.locator(`.cm-md-${kind}`).first(), kind).toHaveCSS("color", await token(root, `var(${value})`));
    }
    await expect(root.locator(".cm-md-heading-1").last()).toHaveCSS("color", await token(root, "var(--foreground)"));
    await expect(root.locator(".cm-md-strong").nth(1)).toHaveCSS("font-weight", "600");
    await expect(root.locator(".cm-md-emphasis")).toHaveCSS("font-style", "italic");
    await expect(root.locator(".cm-md-strikethrough")).toHaveCSS("text-decoration-line", "line-through");
    const found = root.locator(".cm-searchMatch");
    await expect(found).toHaveCount(3);
    await expect(found.first()).toHaveClass(/cm-searchMatch-selected/);
    await expect(found.first()).toHaveCSS("background-color", await token(root, "var(--color-status-info-soft)", "background-color"));
    await expect(found.first()).toHaveCSS("outline-style", "solid");
    await expect(found.nth(1)).toHaveCSS("background-color", await token(root, "var(--color-status-warn-soft)", "background-color"));
    await expect(root.locator(".cm-specialChar")).toHaveCSS("color", await token(root, "var(--color-status-danger)"));
    await expect(root.locator(".cm-content")).toHaveCSS("caret-color", await token(root, "var(--foreground)"));
    await expect(root.locator(".cm-panels")).toBeHidden();
  });
}

test("서체와 여백이 토큰 값이고 줄에 margin 이 없다", async ({ page }) => {
  await visit(page, "/design");
  const root = surface(page, "원문");
  await expect(root.locator(".cm-scroller")).toHaveCSS("font-size", "14px");
  await expect(root.locator(".cm-scroller")).toHaveCSS("line-height", "20px");
  await expect(root.locator(".cm-content")).toHaveCSS("padding-top", "8px");
  const line = root.locator(".cm-line").first();
  await expect(line).toHaveCSS("padding-left", "16px");
  await expect(line).toHaveCSS("margin", "0px");
  await visit(page, "/design/tone-page");
  await expect(surface(page, "앱 톤 원문").locator(".cm-line").first()).toHaveCSS("padding-left", "12px");
  await expect(surface(page, "앱 톤 원문").locator(".cm-scroller")).toHaveCSS("font-size", "13px");
});

test("캐럿을 줄마다 옮겨도 줄 높이가 달라지지 않는다", async ({ page }) => {
  await visit(page, "/design");
  const root = surface(page, "어두운 원문");
  const heights = () =>
    root.locator(".cm-line").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
  await root.getByRole("textbox").focus();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowUp" : "Control+Home");
  const before = await heights();
  expect(before.length).toBeGreaterThan(15);
  // 문법 클래스가 붙은 줄도 줄 높이 토큰의 배수다(접힌 줄은 여러 배).
  expect(before.filter((height) => height % 20 !== 0)).toEqual([]);
  for (let index = 1; index < before.length; index += 1) {
    await page.keyboard.press("ArrowDown");
    expect(await heights()).toEqual(before);
  }
});

test("키보드로 들어가면 틀에만 포커스가 보이고 나가면 없어진다", async ({ page }) => {
  await visit(page, "/design");
  const root = surface(page, "원문");
  await expect(root).toHaveCSS("outline-style", "none");
  await root.getByRole("textbox").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(root).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(root.getByRole("textbox")).toBeFocused();
  await expect(root).toHaveCSS("outline-style", "solid");
  await expect(root).toHaveCSS("outline-width", "2px");
  await expect(root).toHaveCSS("outline-color", await token(root, "var(--ring)"));
  await expect(root.locator(".cm-editor")).toHaveCSS("outline-style", "none");
  await expect(root.locator(".cm-content")).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(root).toHaveCSS("outline-style", "none");
});

test("부모에 높이가 있으면 채우고 안에서 스크롤하며, 없으면 글 높이만큼이다", async ({ page }) => {
  await visit(page, "/design");
  const fit = (label: string) =>
    surface(page, label).evaluate((node) => {
      const scroller = node.querySelector(".cm-scroller")!;
      return {
        surface: node.getBoundingClientRect().height,
        parent: node.parentElement!.getBoundingClientRect().height,
        overflow: scroller.scrollHeight - scroller.clientHeight,
      };
    });
  const filled = await fit("원문");
  expect(filled.surface).toBe(320);
  expect(filled.parent).toBe(320);
  expect(filled.overflow).toBeGreaterThan(0);
  expect((await fit("읽기 전용 원문")).overflow).toBe(0);
  // 한 줄 20 + 위아래 여백 16 + 테두리 2.
  expect((await fit("빈 원문")).surface).toBe(38);
  await expect(surface(page, "빈 원문").locator(".cm-placeholder")).toHaveCSS(
    "color",
    await token(surface(page, "빈 원문"), "var(--muted-foreground)"),
  );
});

test("찾기 패널이 열려 있어도 고른 곳과 캐럿이 있는 줄이 보인다", async ({ page }) => {
  await visit(page, "/design");
  const root = surface(page, "원문");
  const lines = root.locator(".cm-line");
  const inside = (line: Locator) =>
    line.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const frame = node.closest(".cm-scroller")!.getBoundingClientRect();
      return box.top >= frame.top && box.bottom <= frame.bottom;
    });
  await expect(root.locator(".cm-panels")).toHaveCount(1);
  expect(await inside(root.locator(".cm-searchMatch-selected"))).toBe(true);
  await root.getByRole("textbox").focus();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
  await expect.poll(() => inside(lines.last())).toBe(true);
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowUp" : "Control+Home");
  await expect.poll(() => inside(lines.first())).toBe(true);
});

test("읽기 전용은 테마마다 정한 면으로 바뀐다", async ({ page }) => {
  const expectFace = async (label: string, value: string) => {
    const root = surface(page, label);
    // 전환이 끝난 값을 본다.
    await expect(root).toHaveCSS("background-color", await token(root, value, "background-color"));
  };
  await visit(page, "/design");
  await expectFace("원문", "var(--background)");
  await expectFace("읽기 전용 원문", "var(--muted)");
  await expectFace("어두운 원문", "color-mix(in oklab, var(--input) 30%, transparent)");
  await expectFace("어두운 읽기 전용 원문", "var(--muted)");
  await visit(page, "/design/tone-page");
  await expectFace("앱 톤 원문", "var(--muted)");
  await expectFace("앱 톤 읽기 전용 원문", "color-mix(in oklab, var(--input) 80%, transparent)");
  await visit(page, "/design/tone-page?theme=light");
  await expectFace("앱 톤 원문", "var(--background)");
  await expectFace("앱 톤 읽기 전용 원문", "var(--muted)");
});

test("읽기 전용 면에서도 고른 글의 배경이 구분된다", async ({ page }) => {
  const contrast = (label: string) =>
    surface(page, label).evaluate((node) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      const paint = (color: string) => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((value) => {
          const channel = value / 255;
          return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const layers: string[] = [];
      for (let at: Element | null = node; at; at = at.parentElement) layers.unshift(getComputedStyle(at).backgroundColor);
      const face = layers.map(paint).at(-1)!;
      const selected = paint(getComputedStyle(node.querySelector(".cm-line")!, "::selection").backgroundColor);
      return (Math.max(face, selected) + 0.05) / (Math.min(face, selected) + 0.05);
    });
  for (const [url, label] of [
    ["/design", "읽기 전용 원문"],
    ["/design", "어두운 읽기 전용 원문"],
    ["/design/tone-page", "앱 톤 읽기 전용 원문"],
    ["/design/tone-page?theme=light", "앱 톤 읽기 전용 원문"],
  ]) {
    await visit(page, url);
    // 면이 바뀌는 전환이 끝난 값을 잰다.
    await expect.poll(() => surface(page, label).evaluate((node) => node.getAnimations().length)).toBe(0);
    await expect.poll(() => contrast(label), `${url} ${label}`).toBeGreaterThan(1.12);
  }
});

test("읽기 전용이 접근성 트리에 전달되고 Tab 으로 닿는다", async ({ page }) => {
  await visit(page, "/design");
  const root = surface(page, "읽기 전용 원문");
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send("Accessibility.getFullAXTree");
  const readOnly = (name: string) =>
    nodes
      .find((node) => node.role?.value === "textbox" && node.name?.value === name)
      ?.properties?.find((property) => property.name === "readonly")?.value.value;
  expect(readOnly("읽기 전용 원문")).toBe(true);
  expect(readOnly("원문")).not.toBe(true);
  await root.getByRole("textbox").focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(root.getByRole("textbox")).toBeFocused();
  await expect(root).toHaveCSS("outline-style", "solid");
});

test("편집기를 여럿 붙여도 테마의 스타일 규칙은 한 벌이다", async ({ page }) => {
  await visit(page, "/design");
  const count = await page.evaluate(
    () =>
      [...document.adoptedStyleSheets, ...document.styleSheets]
        .flatMap((sheet) => [...sheet.cssRules])
        .filter((rule) => rule instanceof CSSStyleRule && /\.cm-md-mark$/.test(rule.selectorText)).length,
  );
  expect(count).toBe(1);
});

test("compact 밀도에서는 글과 여백이 함께 줄어든다", async ({ page }) => {
  await visit(page, "/design");
  const root = surface(page, "원문");
  await root.evaluate((node) => node.parentElement!.setAttribute("data-ui-density", "compact"));
  await expect(root.locator(".cm-scroller")).toHaveCSS("font-size", "12px");
  await expect(root.locator(".cm-scroller")).toHaveCSS("line-height", "16px");
  await expect(root.locator(".cm-line").first()).toHaveCSS("padding-left", "12.8px");
});

test("글자 대비를 포함해 axe 위반이 없다", async ({ page }) => {
  await visit(page, "/design");
  await expect(surface(page, "어두운 읽기 전용 원문")).toHaveCount(1);
  const catalog = await new AxeBuilder({ page }).include('[data-specimen="markdown-editor.tsx"]').analyze();
  expect(catalog.violations).toEqual([]);
  for (const theme of ["", "?theme=light"]) {
    await visit(page, `/design/tone-page${theme}`);
    await expect(surface(page, "앱 톤 읽기 전용 원문")).toHaveCount(1);
    const tone = await new AxeBuilder({ page }).include('[data-slot="markdown-editor"]').analyze();
    expect(tone.violations).toEqual([]);
  }
});

test("강제 색상에서 찾은 곳이 외곽선으로 보이고 고른 것은 더 굵다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await visit(page, "/design");
  const found = surface(page, "원문").locator(".cm-searchMatch");
  await expect(found.nth(1)).toHaveCSS("outline-style", "solid");
  await expect(found.nth(1)).toHaveCSS("outline-width", "1px");
  await expect(found.first()).toHaveCSS("outline-width", "2px");
});

test("터치에서는 글자가 16px 이상이다", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 }, baseURL });
  const page = await context.newPage();
  for (const [url, label] of [["/design", "원문"], ["/design/tone-page", "앱 톤 원문"]]) {
    await visit(page, url);
    const size = await surface(page, label)
      .locator(".cm-scroller")
      .evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
  }
  await context.close();
});

test("표본에 문법 클래스 열일곱이 모두 있다", async ({ page }) => {
  await visit(page, "/design");
  const sample = page.locator(`[data-specimen-state="${MAIN}"]`);
  const kinds = await sample.locator("[class*='cm-md-']").evaluateAll((nodes) =>
    [...new Set(nodes.flatMap((node) => [...node.classList]))].filter((name) => name.startsWith("cm-md-") && !/-\d$/.test(name)),
  );
  expect(kinds).toHaveLength(17);
});
