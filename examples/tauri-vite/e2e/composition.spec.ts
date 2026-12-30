import { expect, test } from "@playwright/test";

test("사진집에서 키보드로 보조 동작, 수치 설명, 사진 확대를 사용한다", async ({ page }) => {
  await page.goto("/");
  const frame = page.locator('[data-specimen="사진집 편집실"]');
  for (const name of ["어두운 화면", "측정선", "보조 동작"]) {
    const toggle = frame.getByRole("switch", { name });
    await toggle.press("Space");
    await expect(toggle).toBeChecked();
  }
  await expect(frame.locator("svg text")).toHaveText(["24", "32", "8", "32", "8"]);
  const action = frame.locator('[data-sidebar="menu-action"]').first();
  await action.press("Enter");
  await expect(page.getByText("사진집 정보", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(action).toBeFocused();
  await frame.getByRole("button", { name: "선별 완료 집계 기준" }).press("Enter");
  await expect(page.getByText(/아직 32장이 남았습니다/)).toBeVisible();
  await page.keyboard.press("Escape");
  await frame.getByRole("button", { name: "우도 해협 크게 보기" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "우도 해협" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "이전 사진" }).click();
  await expect(page.getByRole("dialog", { name: "차귀도 일몰" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "차귀도 일몰" })).toBeHidden();
});

test.describe("좁은 터치 화면", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("긴 이름과 배지 옆 보조 동작을 따로 누른다", async ({ page }) => {
    await page.goto("/");
    const frame = page.locator('[data-specimen="사진집 편집실"]');
    await frame.getByRole("switch", { name: "보조 동작" }).tap();
    const row = frame.locator('[data-sidebar="menu-item"]').last();
    const action = row.locator('[data-sidebar="menu-action"]');
    const [label, badge, button, more] = await Promise.all([
      row.locator('[data-sidebar="menu-button"] span'), row.locator('[data-sidebar="menu-badge"]'),
      row.locator('[data-sidebar="menu-button"]'), action,
    ].map((el) => el.boundingBox()));
    expect(label!.x + label!.width + 7).toBeLessThanOrEqual(badge!.x);
    expect(badge!.x + badge!.width + 3).toBeLessThanOrEqual(more!.x);
    expect(button!.x + button!.width).toBeLessThanOrEqual(more!.x);
    expect(more!.width).toBeGreaterThanOrEqual(44);
    await action.tap();
    await expect(page.getByText(/사진 원본 · 사진 12,345장/)).toBeVisible();
  });
});
