import { expect, test, type Locator, type Page } from "@playwright/test";
import { hydrated } from "./settled";

/**
 * 이슈 #24 — 어두운 테마 범위(design.md 적용 차이 20)를 계산 값으로 본다.
 * /design 의 "어두운 테마 범위" 절에 ThemeScope 로 감싼 표본 넷이 있다.
 *
 * 기대값은 리터럴이 아니라 토큰에서 만든다 — 범위 안(또는 밖)에 탐침 요소를 넣고
 * `var(--토큰)` 의 계산 값을 읽는다. 색이 바뀌는 순간을 고정 대기로 기다리지 않는다(toHaveCSS · expect.poll).
 */

const specimen = (page: Page, state: string) =>
  page.locator(`[data-specimen="theme-scope.tsx"][data-specimen-state="${state}"]`);

const scopeOf = (root: Locator) => root.locator('[data-slot="theme-scope"]');

/** `node` 안에 탐침을 넣어 `var(token)` 의 계산 값을 읽는다. */
async function token(node: Locator, name: string, property = "background-color") {
  return node.evaluate(
    (element, [tokenName, prop]) => {
      const probe = document.createElement("div");
      probe.style.setProperty(prop, `var(${tokenName})`);
      element.appendChild(probe);
      const value = getComputedStyle(probe).getPropertyValue(prop);
      probe.remove();
      return value;
    },
    [name, property] as const,
  );
}

const css = (locator: Locator, property: string) =>
  locator.evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);

/**
 * root 아래 글자를 직접 가진 요소마다 (글자색, 가장 가까운 불투명 배경) 대비를 구한다.
 * 반투명 배경은 위로 올라가며 합성하고, 반투명 글자색은 그 배경 위에 합성한다.
 */
async function textContrasts(root: Locator) {
  return root.evaluate((rootNode) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top: number[], bottom: number[]) =>
      [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3]));
    const background = (node: Element): number[] => {
      const layers: [number, number, number, number][] = [];
      for (let el: Element | null = node; el; el = el.parentElement) {
        const c = rgba(getComputedStyle(el).backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] >= 1) break;
      }
      let base = [255, 255, 255];
      for (const layer of layers.reverse()) base = over(layer, base);
      return base;
    };
    const lum = ([r, g, b]: number[]) => {
      const ch = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
    };
    const results: { text: string; ratio: number }[] = [];
    for (const el of [rootNode, ...rootNode.querySelectorAll("*")]) {
      const own = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      if (!own) continue;
      const bg = background(el);
      const fg = over(rgba(getComputedStyle(el).color), bg);
      const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
      results.push({ text: own, ratio: (hi + 0.05) / (lo + 0.05) });
    }
    return results;
  });
}

/** 포털로 열린 요소를 감싼 가장 가까운 범위 — 값과, 그 범위가 카탈로그 표본 안에 있는지. */
const portalScope = (popup: Locator) =>
  popup.evaluate((node) => {
    const scope = node.closest("[data-ui-theme]");
    return scope
      ? { value: scope.getAttribute("data-ui-theme"), tag: scope.tagName.toLowerCase(), inSpecimen: Boolean(scope.closest("[data-specimen]")) }
      : null;
  });

test.beforeEach(async ({ page }) => {
  await page.goto("/design");
  await page.evaluate(() => document.fonts.ready);
});

test("범위 안의 카드 · 주 버튼 · 보조 글자가 범위 토큰 값이고 범위 밖 값과 다르다", async ({ page }) => {
  const root = specimen(page, "면 · 글자 · 버튼 · 입력");
  const scope = scopeOf(root);
  const body = page.locator("body");
  const card = root.locator('[data-theme-sample="surface"]');
  const primary = root.locator('[data-theme-sample="primary"]');
  const charcoal = root.locator('[data-theme-sample="charcoal"]');
  const muted = root.locator('[data-theme-sample="muted"]');

  const pairs: [Locator, string, string, string][] = [
    [card, "background-color", "--card", "background-color"],
    [card, "color", "--card-foreground", "color"],
    [primary, "background-color", "--primary", "background-color"],
    [primary, "color", "--primary-foreground", "color"],
    [charcoal, "color", "--color-charcoal", "color"],
    [muted, "color", "--muted-foreground", "color"],
  ];
  for (const [locator, property, name, probeProperty] of pairs) {
    const inside = await token(scope, name, probeProperty);
    const outside = await token(body, name, probeProperty);
    expect(inside, name).not.toBe(outside);
    await expect(locator, name).toHaveCSS(property, inside);
  }
  // 카드 테두리는 ring(box-shadow)으로 그린다 — 범위의 --border 색이 들어 있어야 한다.
  const border = await token(scope, "--border", "color");
  expect(await css(card, "box-shadow")).toContain(border);
});

test("범위 안에서 색을 정하지 않은 글자는 범위의 foreground 를 따른다", async ({ page }) => {
  const root = specimen(page, "면 · 글자 · 버튼 · 입력");
  const scope = scopeOf(root);
  const inside = await token(scope, "--foreground", "color");
  // 표본은 밝은 Card(검은 글자) 안에 범위를 둔다 — 범위 요소 바로 아래의 맨 글자는 범위 규칙의 color 만 받는다.
  expect(inside).not.toBe(await css(root.locator('[data-slot="card"]').first(), "color"));
  const inherited = await scope.evaluate((node) => {
    const text = document.createElement("p");
    text.textContent = "탐침";
    node.appendChild(text);
    const color = getComputedStyle(text).color;
    text.remove();
    return color;
  });
  expect(inherited).toBe(inside);
  await expect(scope).toHaveCSS("color-scheme", "dark");
});

test("상태 색 · 오류 글자가 가장 가까운 불투명 배경과 4.5:1 이상이다", async ({ page }) => {
  const root = specimen(page, "상태 색 · 오류");
  const samples = ["lozenges", "callouts", "alert", "field-error"];
  for (const sample of samples) {
    const results = await textContrasts(root.locator(`[data-theme-sample="${sample}"]`));
    expect(results.length, sample).toBeGreaterThan(0);
    for (const { text, ratio } of results) {
      expect(ratio, `${sample}: ${text}`).toBeGreaterThanOrEqual(4.5);
    }
  }
  // 상태 표시 넷(ok · info · warn · danger)이 모두 있다.
  await expect(root.locator('[data-theme-sample="lozenges"] > *')).toHaveCount(5);
  await expect(root.locator('[data-theme-sample="callouts"] > *')).toHaveCount(4);
});

test("범위 안에서 연 Dialog · Popover · Select · DropdownMenu · Tooltip 의 면이 범위 값이고 포털이 data-ui-theme 을 단다", async ({ page }) => {
  const root = specimen(page, "포털");
  const scope = scopeOf(root);
  const popover = await token(scope, "--popover");
  const foreground = await token(scope, "--foreground");
  expect(popover).not.toBe(await token(page.locator("body"), "--popover"));

  const cases: [string, () => Promise<void>, string, string][] = [
    ["dialog", () => root.getByRole("button", { name: "어두운 Dialog", exact: true }).click(), '[data-slot="dialog-content"]', popover],
    ["popover", () => root.getByRole("button", { name: "어두운 Popover", exact: true }).click(), '[data-slot="popover-content"]', popover],
    ["select", () => root.getByRole("combobox", { name: "작업 상태 (어두운 범위)" }).click(), '[data-slot="select-content"]', popover],
    ["dropdown-menu", () => root.getByRole("button", { name: "어두운 작업 메뉴", exact: true }).click(), '[data-slot="dropdown-menu-content"]', popover],
    ["tooltip", () => root.getByRole("button", { name: "어두운 Tooltip", exact: true }).hover(), '[data-slot="tooltip-content"]', foreground],
  ];
  for (const [name, open, selector, expected] of cases) {
    await open();
    // 닫힌 뒤에도 DOM 에 남는 팝업(Select)이 있어 열린 것(data-open)만 센다.
    const popup = page.locator(`${selector}[data-open]`);
    await expect(popup, name).toHaveCount(1);
    await expect(popup, name).toHaveCSS("background-color", expected);
    expect(await portalScope(popup), name).toEqual({ value: "dark", tag: "div", inSpecimen: false });
    await page.keyboard.press("Escape");
    if (name === "tooltip") await page.mouse.move(0, 0);
    await expect(popup, name).toHaveCount(0);
  }
});

test("범위 밖에서 연 Dialog 는 밝은 면이고 포털에 data-ui-theme 이 없다", async ({ page }) => {
  const root = page.locator(
    '[data-specimen="dialog.tsx · alert-dialog.tsx · sheet.tsx · popover.tsx · tooltip.tsx"]',
  );
  const trigger = root.getByRole("button", { name: "Dialog", exact: true });
  await hydrated(trigger);
  await trigger.click();
  const popup = page.locator('[data-slot="dialog-content"]');
  await expect(popup).toHaveCSS("background-color", await token(page.locator("body"), "--popover"));
  expect(await portalScope(popup)).toBeNull();
});

test("<html> 에 켜면 body 바탕 · color-scheme 이 어둡고, 밝은 표본에서 연 Dialog 도 어두운 면이다", async ({ page }) => {
  const body = page.locator("body");
  const lightBackground = await css(body, "background-color");
  await page.evaluate(() => document.documentElement.setAttribute("data-ui-theme", "dark"));
  const darkBackground = await token(body, "--background");
  expect(darkBackground).not.toBe(lightBackground);
  await expect(body).toHaveCSS("background-color", darkBackground);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

  const root = page.locator(
    '[data-specimen="dialog.tsx · alert-dialog.tsx · sheet.tsx · popover.tsx · tooltip.tsx"]',
  );
  const trigger = root.getByRole("button", { name: "Dialog", exact: true });
  await hydrated(trigger);
  await trigger.click();
  const popup = page.locator('[data-slot="dialog-content"]');
  const darkPopover = await token(body, "--popover");
  await expect(popup).toHaveCSS("background-color", darkPopover);
  expect(await portalScope(popup)).toEqual({ value: "dark", tag: "html", inSpecimen: false });
});

test("Google 버튼은 어두운 범위에서도 밝은 표본의 같은 상태와 면 · 글자 · 테두리가 같다", async ({ page }) => {
  const dark = specimen(page, "반전 면 · Google 버튼 · 코드").locator('[data-theme-sample="google"] button');
  const light = page
    .locator('[data-specimen="google-sign-in-button.tsx"][data-specimen-state="기본 · 비활성 · 처리 중 · 계속하기"]')
    .locator("button");
  for (const [state, index] of [["기본", 0], ["비활성", 1]] as const) {
    const expected = light.nth(index);
    const actual = dark.nth(index);
    if (state === "비활성") await expect(actual).toBeDisabled();
    for (const property of ["background-color", "color", "border-top-color"]) {
      await expect(actual, `${state} ${property}`).toHaveCSS(property, await css(expected, property));
    }
  }
});

test("반전 면은 어두운 범위에서 바탕과 다른 면이고 그 위 글자가 4.5:1 이상이다", async ({ page }) => {
  const root = specimen(page, "반전 면 · Google 버튼 · 코드");
  const inverse = root.locator('[data-theme-sample="inverse"]');
  const background = await token(scopeOf(root), "--background");
  expect(await css(inverse, "background-color")).not.toBe(background);
  const results = await textContrasts(inverse);
  expect(results.map((r) => r.text)).toEqual(["반전 면 — 어두운 범위에서는 흰 면이 된다", "Get Max"]);
  for (const { text, ratio } of results) expect(ratio, text).toBeGreaterThanOrEqual(4.5);
});
