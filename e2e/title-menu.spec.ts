import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * 떠 있는 패널의 제목에 둔 메뉴(#123).
 * axe 는 화면의 다섯 점(가로 · 세로 12.5% · 87.5% 와 가운데)에서 배경막을 찾아 모달인지 짐작한다.
 * 제목 버튼이 그 점을 덮은 넓은 창에서만 포커스 가드가 위반으로 나왔으므로, 덮고 있는지도 함께 본다.
 */

const panel = (page: Page) => page.getByRole("complementary", { name: /^여름 휴가/ });
const trigger = (page: Page) => panel(page).getByRole("button", { name: /^여름 휴가/ });
const guards = (page: Page) => page.locator("[data-base-ui-focus-guard]");

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/design/tone-page", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "제목 메뉴 패널 열기" }).click();
  await expect(trigger(page)).toBeVisible();
}

for (const width of [1280, 800]) {
  for (const how of ["클릭", "Enter"] as const) {
    test(`폭 ${width} · ${how} 로 연 제목 메뉴에 접근성 위반이 없다`, async ({ page }) => {
      await open(page, width);
      const before = (await trigger(page).boundingBox())!;
      if (width === 1280) {
        expect(before.x).toBeLessThan(1120);
        expect(before.x + before.width).toBeGreaterThan(1120);
        expect(before.y).toBeLessThan(100);
        expect(before.y + before.height).toBeGreaterThan(100);
      }
      if (how === "클릭") await trigger(page).click();
      else await trigger(page).press("Enter");
      await expect(page.getByRole("menu")).toBeVisible();
      await page.getByRole("menu").evaluate((node) => Promise.all(node.getAnimations().map((a) => a.finished)));

      // 가드를 지우거나 바꿔서 통과한 것이 아니다.
      await expect(guards(page)).toHaveCount(6);
      for (const guard of await guards(page).all()) {
        await expect(guard).toHaveAttribute("aria-hidden", "true");
        await expect(guard).toHaveAttribute("tabindex", "0");
      }
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);
      expect(await trigger(page).boundingBox()).toEqual(before);
    });
  }

  test(`폭 ${width} — 키보드로 열고, 옮기고, 닫고, 나간다`, async ({ page }) => {
    await open(page, width);
    const items = page.getByRole("menuitem");
    for (const key of ["Enter", "Space"]) {
      await trigger(page).press(key);
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(items.nth(1)).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expect(trigger(page)).toBeFocused();
      await expect(guards(page)).toHaveCount(0);
    }
    await trigger(page).press("Enter");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(panel(page).getByRole("button", { name: "패널 닫기" })).toBeFocused();
    await trigger(page).press("Enter");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
  });
}
