import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/** 닫힌 Select 의 글자 · 여백(앱 톤, design.md 적용 차이 22)과 긴 값의 줄임표(두 톤 공통). */

const PAGE = "/design/tone-page";
const trigger = (scope: Page | Locator, name: string) => scope.getByRole("combobox", { name, exact: true });
const value = (select: Locator) => select.locator('[data-slot="select-value"]');
const valueText = (select: Locator) => select.locator('[data-slot="select-value-text"]');

/** 글자가 상자를 넘치고 … 로 줄었다. */
async function expectEllipsis(select: Locator) {
  const text = valueText(select);
  await expect(text).toHaveCount(1);
  await expect(text).toHaveCSS("display", "block");
  await expect(text).toHaveCSS("text-overflow", "ellipsis");
  await expect(text).toHaveCSS("overflow-x", "hidden");
  await expect(text).toHaveCSS("white-space", "nowrap");
  const { scroll, client } = await text.evaluate((node) => ({ scroll: node.scrollWidth, client: node.clientWidth }));
  expect(client).toBeGreaterThan(0);
  expect(scroll).toBeGreaterThan(client);
}

/** 트리거는 준 폭 그대로이고, 글자 · 화살표가 겹치지 않으며 화살표는 안쪽 여백 안에 있다. */
async function expectArrowInPlace(select: Locator, width: number) {
  const box = await select.evaluate((node) => {
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const arrow = node.querySelector(":scope > svg")!.getBoundingClientRect();
    const text = node.querySelector('[data-slot="select-value-text"]')!.getBoundingClientRect();
    return {
      width: rect.width,
      inner: rect.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
      arrowLeft: arrow.left,
      arrowRight: arrow.right,
      arrowWidth: arrow.width,
      textRight: text.right,
    };
  });
  expect(box.width).toBeCloseTo(width, 1);
  expect(box.arrowWidth).toBeGreaterThan(0);
  expect(box.arrowRight).toBeLessThanOrEqual(box.inner + 0.1);
  expect(box.textRight).toBeLessThanOrEqual(box.arrowLeft + 0.1);
}

test("앱 톤의 글자는 단추와 같은 14px 500 이고 여백은 왼쪽 10 · 오른쪽 12 다", async ({ page }) => {
  await page.goto(PAGE);
  const button = page.getByRole("button", { name: "계속", exact: true });
  const font = (locator: Locator) =>
    locator.evaluate((node) => {
      const { fontSize, fontWeight } = getComputedStyle(node);
      return { fontSize, fontWeight };
    });
  expect(await font(button)).toEqual({ fontSize: "14px", fontWeight: "500" });
  for (const name of ["저장할 곳", "긴 영문 값", "긴 자리표시 글"]) {
    const select = trigger(page, name);
    expect(await font(select)).toEqual(await font(button));
    expect(await font(valueText(select))).toEqual(await font(button));
    await expect(select).toHaveCSS("padding-left", "10px");
    await expect(select).toHaveCSS("padding-right", "12px");
  }
});

test("앱 톤의 긴 값 · 자리표시 글은 … 로 줄고 화살표가 밀려나지 않는다", async ({ page }) => {
  await page.goto(PAGE);
  await page.evaluate(() => document.fonts.ready);
  await expect(value(trigger(page, "긴 영문 값"))).toHaveText("All cuts on one sheet");
  for (const name of ["긴 영문 값", "긴 한글 값", "아이콘과 긴 값", "긴 자리표시 글"]) {
    await test.step(name, async () => {
      await expectEllipsis(trigger(page, name));
      await expectArrowInPlace(trigger(page, name), 176);
    });
  }

  const icon = trigger(page, "아이콘과 긴 값").locator('[data-slot="select-value"] > svg');
  expect((await icon.boundingBox())!.width).toBeCloseTo(14, 1);

  const muted = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--muted-foreground)";
    document.querySelector("main")!.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  await expect(valueText(trigger(page, "긴 자리표시 글"))).toHaveCSS("color", muted);
});

test("넘치지 않는 값은 줄지 않고 트리거가 내용에 맞는다", async ({ page }) => {
  await page.goto(PAGE);
  await page.evaluate(() => document.fonts.ready);
  const select = trigger(page, "짧은 값");
  await expect(value(select)).toHaveText("한 장");
  const box = await select.evaluate((node) => {
    const text = node.querySelector<HTMLElement>('[data-slot="select-value-text"]')!;
    const range = document.createRange();
    range.selectNodeContents(text);
    return {
      scroll: text.scrollWidth,
      client: text.clientWidth,
      trigger: node.getBoundingClientRect().width,
      glyphs: range.getBoundingClientRect().width,
    };
  });
  expect(box.scroll).toBe(box.client);
  // 테두리 2 + 여백 22 + 사이 6 + 화살표 14
  expect(Math.abs(box.trigger - box.glyphs - 44)).toBeLessThanOrEqual(1);
});

test("기본 톤에서도 줄고, 기본 톤의 글자와 여백은 그대로다", async ({ page }) => {
  await page.goto("/design");
  await page.evaluate(() => document.fonts.ready);
  const specimen = page.locator('[data-specimen="select.tsx"][data-specimen-state="긴 값 줄임"]');
  for (const name of ["긴 값", "아이콘과 긴 값", "긴 자리표시 글"]) {
    await test.step(name, async () => {
      const select = trigger(specimen, name);
      await expectEllipsis(select);
      await expectArrowInPlace(select, 160);
      await expect(select).toHaveCSS("font-size", "14px");
      await expect(select).toHaveCSS("font-weight", "400");
      await expect(select).toHaveCSS("padding-left", "16px");
      await expect(select).toHaveCSS("padding-right", "12px");
    });
  }
});

test("앱 톤의 높이는 md 32 · default 36 · sm 28 이다", async ({ page }) => {
  await page.goto(PAGE, { waitUntil: "networkidle" });
  await expect(trigger(page, "긴 영문 값")).toHaveCSS("height", "32px");
  const select = trigger(page, "긴 한글 값");
  await expect(select).toHaveCSS("height", "36px");
  // 표본에 없는 크기는 같은 트리거의 data-size 만 바꿔 잰다.
  await select.evaluate((node) => node.setAttribute("data-size", "sm"));
  await expect(select).toHaveCSS("height", "28px");
});

test("어두운 앱 톤의 면은 카드 위에서 #2b2b2b 이고 비활성은 muted 다", async ({ page }) => {
  await page.goto(PAGE, { waitUntil: "networkidle" });
  const select = trigger(page, "긴 영문 값");
  await select.locator("..").evaluate((node) => node.classList.add("bg-card"));
  // 반투명 면을 문서 바탕부터 차례로 칠한 화소. bg-muted 였다면 #2d2d2d 라 1 단계까지만 허용한다.
  const off = () =>
    select.evaluate((node) => {
      const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const colors: string[] = [];
      for (let at: Element | null = node; at; at = at.parentElement) colors.unshift(getComputedStyle(at).backgroundColor);
      for (const color of colors) {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
      }
      return Math.max(...[...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((value) => Math.abs(value - 0x2b)));
    });
  await expect.poll(off).toBeLessThanOrEqual(1);

  const muted = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.className = "bg-muted";
    document.querySelector("main")!.append(probe);
    const { backgroundColor } = getComputedStyle(probe);
    probe.remove();
    return backgroundColor;
  });
  await select.evaluate((node: HTMLButtonElement) => {
    node.disabled = true;
  });
  await expect(select).toHaveCSS("background-color", muted);
});

test("터치 화면에서는 앱 톤의 글자도 16px, 높이 44px 이다", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(PAGE);
  const select = trigger(page, "긴 영문 값");
  await expect(select).toHaveCSS("font-size", "16px");
  await expect(select).toHaveCSS("height", "44px");
  await expectEllipsis(select);
  await context.close();
});

test("마우스와 키보드로 고르면 닫힌 칸의 글이 바뀐다", async ({ page }) => {
  await page.goto(PAGE, { waitUntil: "networkidle" });
  const select = trigger(page, "긴 영문 값");
  await select.click();
  await page.getByRole("option", { name: "한 장", exact: true }).click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(value(select)).toHaveText("한 장");

  await select.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "한 장", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("option", { name: "컷마다 한 장씩 나누어 저장하기" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(value(select)).toHaveText("컷마다 한 장씩 나누어 저장하기");
  await expectEllipsis(select);
});

for (const [name, url] of [["어두운", PAGE], ["밝은", `${PAGE}?theme=light`]] as const) {
  test(`${name} 앱 톤 표본에 접근성 위반이 없다`, async ({ page }) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}
