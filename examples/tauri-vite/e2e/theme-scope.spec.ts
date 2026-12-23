import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * #24 — 어두운 테마 범위를 Next 없는 빌드 산출물(dist, theme-static 의 globals.css)에서 본다.
 * 보증 목록 화면(guarantee.html)의 `theme-scope` 구역을 쓴다.
 * 기대값은 토큰에서 만든다 — 범위 안(또는 밖)에 탐침을 넣고 `var(--토큰)` 의 계산 값을 읽는다.
 */

const problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`콘솔 오류: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`페이지 오류: ${error.message}`));
  await page.goto("/guarantee.html");
  await page.evaluate(() => document.fonts.ready);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

const section = (page: Page) => page.locator('section[data-target="theme-scope"]');
const scopeOf = (page: Page) => section(page).locator('[data-slot="theme-scope"]');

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

/** root 아래 글자를 직접 가진 요소마다 글자색과 가장 가까운 불투명 배경(반투명은 합성)의 대비. */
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

test("범위 안 카드의 면 · 글자가 범위 토큰 값이고 범위 밖 값과 다르다", async ({ page }) => {
  const scope = scopeOf(page);
  const body = page.locator("body");
  const card = section(page).locator('[data-theme-sample="surface"]');
  for (const [property, name] of [["background-color", "--card"], ["color", "--card-foreground"]] as const) {
    const inside = await token(scope, name, property);
    expect(inside, name).not.toBe(await token(body, name, property));
    await expect(card, name).toHaveCSS(property, inside);
  }
  await expect(card.locator("p").first()).toHaveCSS("color", await token(scope, "--foreground", "color"));
});

test("상태 표시 넷과 오류 글자가 가장 가까운 불투명 배경과 4.5:1 이상이다", async ({ page }) => {
  const status = section(page).locator('[data-theme-sample="status"]');
  await expect(status.locator("> *")).toHaveCount(4);
  for (const sample of ["status", "field-error"]) {
    const results = await textContrasts(section(page).locator(`[data-theme-sample="${sample}"]`));
    expect(results.length, sample).toBeGreaterThan(0);
    for (const { text, ratio } of results) expect(ratio, `${sample}: ${text}`).toBeGreaterThanOrEqual(4.5);
  }
});

test("범위 안에서 연 Dialog · Popover · Select · DropdownMenu 의 면이 범위의 popover 이고 포털이 data-ui-theme 을 단다", async ({ page }) => {
  const root = section(page);
  const popover = await token(scopeOf(page), "--popover");
  expect(popover).not.toBe(await token(page.locator("body"), "--popover"));
  const cases: [string, () => Promise<void>, string][] = [
    ["dialog", () => root.getByRole("button", { name: "어두운 대화상자" }).click(), '[data-slot="dialog-content"]'],
    ["popover", () => root.getByRole("button", { name: "어두운 팝오버" }).click(), '[data-slot="popover-content"]'],
    ["select", () => root.getByRole("combobox", { name: "실행 위치 (어두운 범위)" }).click(), '[data-slot="select-content"]'],
    ["dropdown-menu", () => root.getByRole("button", { name: "어두운 메뉴" }).click(), '[data-slot="dropdown-menu-content"]'],
  ];
  for (const [name, open, selector] of cases) {
    await open();
    // 닫힌 뒤에도 DOM 에 남는 팝업(Select)이 있어 열린 것(data-open)만 센다.
    const popup = page.locator(`${selector}[data-open]`);
    await expect(popup, name).toHaveCount(1);
    await expect(popup, name).toHaveCSS("background-color", popover);
    const scope = await popup.evaluate((node) => {
      const found = node.closest("[data-ui-theme]");
      return found ? { value: found.getAttribute("data-ui-theme"), inSection: Boolean(found.closest("section[data-target]")) } : null;
    });
    expect(scope, name).toEqual({ value: "dark", inSection: false });
    await page.keyboard.press("Escape");
    await expect(popup, name).toHaveCount(0);
  }
});

test("Google 버튼은 어두운 범위에서도 Google 구역(밝은 쪽)의 같은 상태와 면 · 글자 · 테두리가 같다", async ({ page }) => {
  const dark = section(page).locator('[data-theme-sample="google"] button');
  const light = page.locator('section[data-target="google-sign-in-button"]');
  const lightDefault = light.getByRole("button", { name: "Google 계정으로 로그인" }).first();
  const properties = ["background-color", "color", "border-top-color"];
  for (const property of properties) {
    await expect(dark.nth(0), `기본 ${property}`).toHaveCSS(property, await css(lightDefault, property));
  }
  await light.getByRole("button", { name: "Google 버튼 잠금" }).click();
  await expect(lightDefault).toBeDisabled();
  await expect(dark.nth(1)).toBeDisabled();
  // 잠근 버튼은 면 · 글자 · 테두리 색이 transition 으로 바뀐다 — 그 transition 이 모두 끝난 뒤 읽는다.
  await lightDefault.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  await expect(lightDefault).toHaveCSS(
    "background-color",
    await token(page.locator("body"), "--color-brand-google-neutral"),
  );
  for (const property of properties) {
    await expect(dark.nth(1), `비활성 ${property}`).toHaveCSS(property, await css(lightDefault, property));
  }
});

test("화면 전체 어둡게 — 누르면 <html> 에 범위가 켜져 body 바탕이 바뀌고, 다시 누르면 돌아온다", async ({ page }) => {
  const body = page.locator("body");
  const html = page.locator("html");
  const toggle = section(page).getByRole("button", { name: "화면 전체 어둡게" });
  const light = await css(body, "background-color");
  await expect(html).not.toHaveAttribute("data-ui-theme");

  await toggle.click();
  await expect(html).toHaveAttribute("data-ui-theme", "dark");
  const dark = await token(body, "--background");
  expect(dark).not.toBe(light);
  await expect(body).toHaveCSS("background-color", dark);
  await expect(html).toHaveCSS("color-scheme", "dark");

  await toggle.click();
  await expect(html).not.toHaveAttribute("data-ui-theme");
  await expect(body).toHaveCSS("background-color", light);
  await expect(html).toHaveCSS("color-scheme", "light");
});

test("이 화면만 어둡게 — 떠 있는 동안만 문서 전체가 어둡고, 숨기거나 빼면 돌아온다 (#32)", async ({ page }) => {
  const body = page.locator("body");
  const html = page.locator("html");
  const pageOnly = section(page).getByRole("button", { name: "이 화면만 어둡게" });
  const hide = section(page).getByRole("button", { name: "감춰 두기" });
  const whole = section(page).getByRole("button", { name: "화면 전체 어둡게" });
  const light = await css(body, "background-color");
  const dark = await token(scopeOf(page).first(), "--background");
  expect(dark).not.toBe(light);
  const expectDark = async (on: boolean, step: string) => {
    await expect(body, step).toHaveCSS("background-color", on ? dark : light);
    await expect(html, step).toHaveCSS("color-scheme", on ? "dark" : "light");
  };
  await expectDark(false, "처음");

  await pageOnly.click();
  await expectDark(true, "켬");
  await expect(html).not.toHaveAttribute("data-ui-theme");
  await pageOnly.click();
  await expectDark(false, "끔");

  // Activity 로 숨기면 요소는 DOM 에 남아도 문서는 돌아온다.
  await pageOnly.click();
  await hide.click();
  await expect(section(page).getByText("이 글이 떠 있는 동안")).toBeHidden();
  await expect(scopeOf(page)).toHaveCount(2);
  await expectDark(false, "숨김");
  await hide.click();
  await expectDark(true, "다시 보임");

  // <html> 과 함께 켠 뒤 하나씩 끈다 — 남은 하나가 있으면 어둡다.
  await whole.click();
  await expect(html).toHaveAttribute("data-ui-theme", "dark");
  await pageOnly.click();
  await expectDark(true, "html 만 남음");
  await pageOnly.click();
  await whole.click();
  await expect(html).not.toHaveAttribute("data-ui-theme");
  await expectDark(true, "화면만 남음");
  await pageOnly.click();
  await expectDark(false, "모두 끔");
});
