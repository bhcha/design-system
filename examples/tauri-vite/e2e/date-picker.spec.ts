import { expect, test, type Page } from "@playwright/test";

/** 앱 톤 화면(tone.html)의 날짜 고르기 — 받은 파일이 Next 없는 빌드에서 폭 520 창에 맞게 도는지 본다. */

const face = (page: Page) => page.locator('[data-slot="popover-content"]');
const cell = (page: Page, date: string) => face(page).locator(`td[data-day="${date}"] button`);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 800 });
  await page.goto("/tone.html");
  await page.evaluate(() => document.fonts.ready);
});

test("키보드로 날짜를 골라 폼 값에 싣고 버튼으로 돌아온다", async ({ page }) => {
  const trigger = page.getByRole("button", { name: /^기한/ });
  await trigger.press("Enter");
  await expect(cell(page, "2026-12-24")).toBeFocused();
  await expect
    .poll(async () => (await face(page).boundingBox())!.width)
    .toBe(332);
  const box = (await face(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(520);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(520);
  await page.keyboard.press("PageDown");
  await expect(cell(page, "2027-01-24")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(face(page)).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText("2027년 1월 25일 (월)");
  await expect(page.locator('input[name="due"]')).toHaveValue("2027-01-25");
});

test("시간은 목록에서 고르고 날짜를 골라야 설정할 수 있다", async ({ page }) => {
  await page.getByRole("button", { name: /^알림/ }).click();
  const apply = face(page).getByRole("button", { name: "설정" });
  await expect(apply).toBeDisabled();
  await cell(page, "2026-12-18").click();
  await face(page).getByRole("combobox", { name: "시간" }).click();
  await page.getByRole("option", { name: "오후 01:30" }).click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await apply.click();
  await expect(page.locator('input[name="remind"]')).toHaveValue("2026-12-18T13:30");
  await expect(page.locator('input[type="date"], input[type="time"]')).toHaveCount(0);
});
