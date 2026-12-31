import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
});

for (const [tone, width] of [["default", 1280], ["app", 320]] as const) {
  test(`${tone} · ${width}px — 묶음의 양끝, 한 줄 안내, 메뉴 정렬`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    if (tone === "app") {
      await page.evaluate(() => {
        document.documentElement.dataset.uiTone = "app";
        document.documentElement.dataset.uiTheme = "dark";
      });
    }

    const groups = page.locator(':is([data-example="button-groups"], [data-example="button-toolbar"]) [data-slot="button-group"]');
    await expect(groups).toHaveCount(6);
    const corners = await groups.evaluateAll((rows) => rows.map((row) => {
      const buttons = [...row.querySelectorAll("button")];
      const radius = getComputedStyle(row).getPropertyValue("--radius-control").trim();
      return buttons.every((button, i) => {
        const style = getComputedStyle(button);
        const left = i === 0 ? radius : "0px";
        const right = i === buttons.length - 1 ? radius : "0px";
        return style.borderTopLeftRadius === left && style.borderBottomLeftRadius === left
          && style.borderTopRightRadius === right && style.borderBottomRightRadius === right;
      });
    }));
    expect(corners.every(Boolean)).toBe(true);
    const lastPage = groups.last().getByRole("button", { name: "8쪽" });
    await lastPage.press("Space");
    await expect(lastPage).toHaveAttribute("aria-current", "page");

    const alerts = page.locator('[data-example="inline-alerts"] [data-slot="alert"]');
    await expect(alerts).toHaveCount(5);
    expect(await alerts.evaluateAll((rows) => rows.every((row) => {
      const title = row.querySelector('[data-slot="alert-title"]')!.getClientRects()[0];
      const body = row.querySelector('[data-slot="alert-description"]')!.getClientRects()[0];
      return getComputedStyle(row).borderLeftWidth === "0px" && title.top === body.top
        && title.right < body.left && row.scrollWidth <= row.clientWidth;
    }))).toBe(true);

    const menu = page.locator('[data-example="spacious-sidebar"]');
    expect(await menu.evaluate((root) => {
      const get = (selector: string) => root.querySelector(selector)!;
      const box = (selector: string) => get(selector).getBoundingClientRect();
      const label = box("[data-sidebar=menu-button] > span");
      return {
        inset: getComputedStyle(get("[data-sidebar=group]")).paddingLeft,
        gap: getComputedStyle(get("[data-sidebar=menu]")).rowGap,
        height: box("[data-sidebar=menu-button]").height,
        iconGap: label.left - box("[data-sidebar=menu-button] > svg").right,
        indent: box("[data-sidebar=menu-sub-button] > span").left - label.left,
        badgeClear: box("[data-sidebar=menu-badge]").left > box("[data-sidebar=menu-item]:has([data-sidebar=menu-badge]) span").right,
      };
    })).toEqual({ inset: "16px", gap: "4px", height: 36, iconGap: 12, indent: 0, badgeClear: true });

    const disclosure = menu.getByRole("button", { name: "전시 자료" });
    await disclosure.press("Enter");
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await expect(menu.locator("[data-sidebar=menu-sub]")).toHaveCount(0);
    await disclosure.press("Enter");
    const item = menu.getByRole("button", { name: "공간 배치도" });
    await item.press("Space");
    await expect(item).toHaveAttribute("aria-current", "page");
  });
}

test("토스트 — 읽는 동안 멈추고 남은 시간 뒤 닫힌다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.install({ time: new Date("2026-12-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-01T00:00:01Z"));
  const show = page.locator('[data-example="timed-toast"] [data-show-toast]');
  const toast = page.locator('[data-sonner-toast] [data-slot="toast-notification"]');
  const remaining = toast.locator('[data-slot="toast-countdown"] [aria-hidden=true]');
  await show.press("Enter");
  await page.clock.runFor(100);
  await expect(remaining).toHaveText("5초 후 닫힘");
  await expect(toast).toBeInViewport({ ratio: 1 });
  await page.clock.fastForward(1000);
  await expect(remaining).toHaveText("4초 후 닫힘");
  await toast.hover();
  await page.clock.fastForward(6000);
  await expect(remaining).toHaveText("4초 후 닫힘");
  await toast.getByRole("button", { name: "알림 닫기" }).focus();
  await page.mouse.move(1, 1);
  await page.clock.fastForward(6000);
  await expect(remaining).toHaveText("4초 후 닫힘");
  await show.focus();
  await page.clock.fastForward(3000);
  await expect(remaining).toHaveText("1초 후 닫힘");
  await page.clock.fastForward(1000);
  await page.clock.resume();
  await expect(toast).toHaveCount(0);

  await show.press("Enter");
  await toast.getByRole("button", { name: "알림 닫기" }).press("Enter");
  await expect(toast).toHaveCount(0);
});
