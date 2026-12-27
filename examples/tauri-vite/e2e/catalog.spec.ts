import { expect, test } from "@playwright/test";

test("카탈로그를 열면 첫 화면이 유지되고 명령을 키보드로 고를 수 있다", async ({ page }) => {
  await page.goto("/");
  const command = page.locator('[data-specimen="command.tsx"]');
  const selected = command.locator('[cmdk-item][aria-selected="true"]');
  await expect(selected).toContainText("프로젝트");
  await expect(page.locator(".cm-searchMatch-selected").first()).toHaveText("토큰");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  const input = command.getByRole("combobox");
  await input.click();
  await input.press("ArrowDown");
  await expect(selected).toContainText("마일스톤");
  await input.fill("리뷰");
  await expect(selected).toContainText("리뷰 요청");
});
