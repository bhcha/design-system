import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { animationsSettled } from "./settled";

/** #143 — 버튼에서 여는 달력(DatePicker)과 Calendar 의 plain. 표본의 오늘은 2026-12-16 이다. */

const face = (page: Page) => page.locator('[data-slot="popover-content"]');
const picker = (page: Page, name: string) => page.locator(`[data-slot="date-picker"][aria-label="${name}"]`);
const cell = (root: Page | Locator, date: string) => root.locator(`td[data-day="${date}"] button`);

async function visit(page: Page, url = "/design") {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
}

async function open(page: Page, name: string) {
  const trigger = picker(page, name);
  // 화면이 준비되기 전의 누름은 사라진다.
  await expect
    .poll(() => trigger.evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))), { timeout: 15_000 })
    .toBe(true);
  await trigger.click();
  await expect(face(page)).toBeVisible({ timeout: 15_000 });
  await animationsSettled(page);
  return trigger;
}

/** 토큰이 그 자리에서 계산되는 글자색. */
const token = (page: Page, name: string) =>
  face(page).evaluate((root, name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    root.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

test("열면 고른 날, 없으면 오늘에 포커스가 가고 키보드로 고른 뒤 버튼으로 돌아온다", async ({ page }) => {
  await visit(page);
  const trigger = await open(page, "기한");
  await expect(cell(face(page), "2026-12-16")).toBeFocused();
  for (const [key, date] of [
    ["ArrowRight", "2026-12-17"],
    ["ArrowDown", "2026-12-24"],
    ["PageDown", "2027-01-24"],
    ["PageUp", "2026-12-24"],
    ["Home", "2026-12-20"],
    ["End", "2026-12-26"],
  ]) {
    await page.keyboard.press(key);
    await expect(cell(face(page), date), key).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(face(page)).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveText("2026년 12월 26일 (토)");
  await expect(trigger).toHaveAccessibleDescription("2026년 12월 26일 (토)");

  await page.keyboard.press("Enter");
  await expect(cell(face(page), "2026-12-26")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(face(page)).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("지우기는 값을 비우고 닫으며, 빈 값에는 지우기가 없다", async ({ page }) => {
  await visit(page);
  const trigger = await open(page, "시작하는 날");
  await face(page).getByRole("button", { name: "지우기" }).click();
  await expect(face(page)).toHaveCount(0);
  await expect(trigger).toHaveText("날짜 선택");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(cell(face(page), "2026-12-16")).toBeFocused();
  await expect(face(page).getByRole("button", { name: "지우기" })).toHaveCount(0);
});

test("시간이 있으면 설정을 눌러야 정해지고, Esc 는 고르던 것을 버린다", async ({ page }) => {
  await visit(page);
  const trigger = await open(page, "알림 시각");
  const before = "2026년 12월 24일 (목) 오후 02:30";
  await cell(face(page), "2026-12-26").click();
  await expect(cell(face(page), "2026-12-26")).toBeFocused();
  await expect(trigger).toHaveText(before);

  const time = face(page).getByRole("combobox", { name: "시간" });
  await time.click();
  await expect(page.locator('[data-slot="select-content"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-slot="select-content"]')).toBeHidden();
  await expect(face(page)).toBeVisible();
  await time.click();
  await page.getByRole("option", { name: "오후 03:00" }).click();
  await expect(time).toContainText("오후 03:00");
  await page.keyboard.press("Escape");
  await expect(face(page)).toHaveCount(0);
  await expect(trigger).toHaveText(before);

  await trigger.click();
  await expect(cell(face(page), "2026-12-24")).toBeFocused();
  await expect(time).toContainText("오후 02:30");
  await cell(face(page), "2026-12-27").click();
  await face(page).getByRole("button", { name: "설정" }).click();
  await expect(trigger).toHaveText("2026년 12월 27일 (일) 오후 02:30");
  await expect(trigger).toBeFocused();
});

test("disablePast 는 지난 날을 막고 지난 달로 가지 못하게 한다", async ({ page }) => {
  await visit(page);
  await open(page, "새 기한");
  await expect(cell(face(page), "2026-12-15")).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(cell(face(page), "2026-12-16")).toBeFocused();
  await expect(face(page).getByRole("button", { name: "이전 달로 이동" })).toHaveAttribute("aria-disabled", "true");
});

test("읽기 전용은 열리지 않고 포커스를 받는다. 오류는 라벨의 칸에 이어진다", async ({ page }) => {
  await visit(page);
  await picker(page, "읽기 전용 날짜").focus();
  await page.keyboard.press("Enter");
  await expect(picker(page, "읽기 전용 날짜")).toBeFocused();
  await expect(face(page)).toHaveCount(0);
  await expect(picker(page, "비활성 날짜")).toBeDisabled();
  const due = page.getByRole("button", { name: /^마감일 필수/ });
  await expect(due).toHaveAttribute("aria-invalid", "true");
  await expect(due).toHaveAccessibleDescription(/마감일을 고르세요\./);
  await expect(page.locator('input[type="hidden"][name="due"]')).toHaveValue("");
});

for (const [title, url, name] of [
  ["기본 톤", "/design", "시작하는 날"],
  ["어두운 앱 톤", "/design/tone-page", "앱 톤 알림"],
  ["밝은 앱 톤", "/design/tone-page?theme=light", "앱 톤 알림"],
]) {
  test(`${title} — 폭 332 · 줄 32 이고 날짜의 밝기 단계 · 오늘 · 고른 날이 구분된다`, async ({ page }) => {
    await visit(page, url);
    await open(page, name);
    expect((await face(page).boundingBox())!.width).toBe(332);
    const day = (date: string) => cell(face(page), date);
    expect(await day("2026-12-17").boundingBox()).toMatchObject({ width: 44, height: 32 });
    const steps = { "2026-12-17": "--foreground", "2027-01-01": "--color-charcoal", "2026-12-01": "--muted-foreground", "2026-12-16": "--color-status-info", "2026-12-24": "--primary-foreground" };
    const colors = new Set<string>();
    for (const [date, name] of Object.entries(steps)) {
      const color = await token(page, name);
      await expect(day(date), date).toHaveCSS("color", color);
      colors.add(color);
    }
    expect(colors.size).toBe(5);
    await expect(day("2026-12-16")).toHaveCSS("font-weight", "600");
    await expect(day("2026-12-16")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(day("2026-12-24")).toHaveCSS("background-color", await token(page, "--primary"));
    const { violations } = await new AxeBuilder({ page }).include('[data-slot="popover-content"]').analyze();
    expect(violations).toEqual([]);
  });
}

/** #162 — 도구 모음의 ghost. 바로 옆 Button ghost 를 기준으로 견준다. */
const CLEAR = "rgba(0, 0, 0, 0)";

const look = (button: Locator) =>
  button.evaluate((node) => {
    const { color, backgroundColor, borderTopColor, outlineColor, outlineStyle, outlineWidth, outlineOffset, height } = getComputedStyle(node);
    return { color, backgroundColor, borderTopColor, outlineColor, outlineStyle, outlineWidth, outlineOffset, height };
  });

for (const [title, url, prefix] of [
  ["기본 톤", "/design", ""],
  ["어두운 앱 톤", "/design/tone-page", "앱 톤 "],
  ["밝은 앱 톤", "/design/tone-page?theme=light", "앱 톤 "],
]) {
  test(`ghost ${title} — 평소 · 가리킴 · 포커스 · 펼침이 옆의 Button ghost 와 같다`, async ({ page }) => {
    await visit(page, url);
    const empty = picker(page, `${prefix}도구 모음 기한`);
    const filled = picker(page, `${prefix}도구 모음 고른 기한`);
    const button = filled.locator("xpath=following-sibling::button[1]");
    await expect(button).toHaveText("저장할 곳");
    const text = (trigger: Locator) => trigger.locator("span").evaluate((node) => getComputedStyle(node).color);

    const rest = await look(button);
    expect(rest).toMatchObject({ backgroundColor: CLEAR, borderTopColor: CLEAR });
    await button.hover();
    await animationsSettled(page);
    const hover = await look(button);
    expect(hover.backgroundColor).not.toBe(CLEAR);
    await page.mouse.move(0, 0);
    await filled.focus();
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();
    await animationsSettled(page);
    const focus = await look(button);
    expect(focus.outlineStyle).toBe("solid");
    await button.blur();
    await animationsSettled(page);

    for (const trigger of [empty, filled]) {
      expect(await look(trigger)).toEqual(rest);
      await trigger.hover();
      await animationsSettled(page);
      expect(await look(trigger)).toEqual(hover);
      if (prefix || trigger === filled) expect(await text(trigger)).toBe(hover.color);
      await page.mouse.move(0, 0);
      await button.focus();
      await page.keyboard.press("Shift+Tab");
      if (trigger === empty) await page.keyboard.press("Shift+Tab");
      await expect(trigger).toBeFocused();
      await animationsSettled(page);
      expect(await look(trigger)).toEqual(focus);
      if (prefix || trigger === filled) expect(await text(trigger)).toBe(focus.color);

      await page.keyboard.press("Enter");
      await expect(face(page)).toBeVisible();
      await animationsSettled(page);
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      const { color, backgroundColor, borderTopColor } = await look(trigger);
      expect({ color, backgroundColor, borderTopColor }).toEqual({
        color: hover.color,
        backgroundColor: hover.backgroundColor,
        borderTopColor: hover.borderTopColor,
      });
      await page.keyboard.press("Escape");
      await expect(face(page)).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await trigger.blur();
      await animationsSettled(page);
    }
  });
}

test("ghost 도 고르기 · 지우기 · 오류 · 비활성 · 읽기 전용이 같고, 주지 않으면 outline 이다", async ({ page }) => {
  await visit(page);
  const trigger = await open(page, "도구 모음 기한");
  await cell(face(page), "2026-12-18").click();
  await expect(face(page)).toHaveCount(0);
  await expect(trigger).toHaveText("2026년 12월 18일 (금)");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await face(page).getByRole("button", { name: "지우기" }).click();
  await expect(face(page)).toHaveCount(0);
  await expect(trigger).toHaveText("날짜 선택");
  await expect(trigger).toBeFocused();

  const color = (name: string) =>
    page.evaluate((name) => {
      const probe = document.createElement("i");
      probe.style.color = `var(${name})`;
      document.body.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    }, name);
  await expect(picker(page, "ghost 오류 날짜")).toHaveCSS("border-top-color", await color("--destructive"));
  await expect(picker(page, "ghost 비활성 날짜")).toBeDisabled();
  await expect(picker(page, "ghost 비활성 날짜")).toHaveCSS("background-color", await color("--muted"));
  await picker(page, "ghost 읽기 전용 날짜").focus();
  await page.keyboard.press("Enter");
  await expect(picker(page, "ghost 읽기 전용 날짜")).toBeFocused();
  await expect(face(page)).toHaveCount(0);
  await expect(picker(page, "시작하는 날")).toHaveCSS("border-top-color", await color("--color-hairline-strong"));
});

test("폭 520 창에서 잘리지 않고, 낮은 창에서는 팝오버 안에서만 스크롤한다", async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 720 });
  await visit(page, "/design/tone-page");
  for (const name of ["앱 톤 기한", "앱 톤 알림"]) {
    await open(page, name);
    const box = (await face(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(520);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(720);
    expect(await face(page).evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(520);
    await page.keyboard.press("Escape");
    await expect(face(page)).toHaveCount(0);
  }
  await page.setViewportSize({ width: 520, height: 300 });
  await open(page, "앱 톤 알림");
  const box = (await face(page).boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(300);
  await face(page).getByRole("button", { name: "설정" }).click();
  await expect(face(page)).toHaveCount(0);
});

test.describe("터치", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 520, height: 800 } });
  test("날짜 칸이 44 × 44 이고 폭은 그대로다", async ({ page }) => {
    await visit(page, "/design/tone-page");
    await open(page, "앱 톤 기한");
    expect(await cell(face(page), "2026-12-17").boundingBox()).toMatchObject({ width: 44, height: 44 });
    expect((await face(page).boundingBox())!.width).toBe(332);
  });
});
