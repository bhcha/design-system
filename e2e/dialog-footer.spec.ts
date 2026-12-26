import { expect, test, type Page } from "@playwright/test";
import { expectUnclippedFocusRing } from "./unclipped-focus-ring";
import { animationsSettled } from "./settled";

/**
 * #111 — 버튼 줄이 창의 여백을 음수 여백으로 덮어도 창이 가로로 스크롤되지 않는다.
 * 옛 WebKit(Safari 17–18)은 스크롤되는 grid 창의 넓이를 셀 때 바로 아래 자식의 음수 여백을 0 으로 치고
 * 창의 안쪽 여백을 더한다. Chromium 은 그렇게 세지 않으므로 같은 셈을 직접 해서 0 인지 본다.
 */
const CASES = [
  { page: "/design", open: "AlertDialog", role: "alertdialog", band: true },
  { page: "/design", open: "닫기가 둘인 대화상자", role: "dialog", band: true },
  { page: "/design/tone-page", open: "대화상자 열기", role: "dialog", band: false },
  { page: "/design/tone-page", open: "확인 창 열기", role: "alertdialog", band: false },
] as const;

async function openDialog(page: Page, target: (typeof CASES)[number]) {
  await page.goto(target.page, { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: target.open, exact: true });
  // 하이드레이션 전에 누르면 창이 열리지 않는다.
  await expect
    .poll(() => trigger.evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))))
    .toBe(true);
  await trigger.click();
  const dialog = page.getByRole(target.role);
  await expect(dialog).toBeVisible();
  await animationsSettled(page);
  return dialog;
}

for (const target of CASES) {
  test(`${target.page} ${target.open} — 버튼 줄이 창 끝에 닿고 가로로 밀리지 않는다`, async ({ page }) => {
    const dialog = await openDialog(page, target);
    const layout = await dialog.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const footer = node.querySelector('[data-slot$="dialog-footer"]')!;
      const row = footer.getBoundingClientRect();
      const paddingRight = parseFloat(getComputedStyle(node).paddingRight);
      const legacyOverflow = [...node.children]
        .filter((child) => !["absolute", "fixed"].includes(getComputedStyle(child).position))
        .map((child) => {
          const marginRight = Math.max(0, parseFloat(getComputedStyle(child).marginRight));
          return child.getBoundingClientRect().right + marginRight + paddingRight - box.right;
        });
      node.scrollLeft = 999;
      const style = getComputedStyle(footer);
      return {
        legacyOverflow: Math.max(...legacyOverflow),
        overflow: node.scrollWidth - node.clientWidth,
        scrollLeft: node.scrollLeft,
        edges: [row.left - box.left, box.right - row.right, box.bottom - row.bottom],
        borderTop: style.borderTopWidth,
        background: style.backgroundColor,
      };
    });
    expect(layout.legacyOverflow).toBeLessThanOrEqual(0.5);
    expect(layout.overflow).toBe(0);
    expect(layout.scrollLeft).toBe(0);
    for (const edge of layout.edges) expect(Math.abs(edge)).toBeLessThanOrEqual(0.5);
    expect(layout.borderTop).toBe(target.band ? "1px" : "0px");
    if (target.band) expect(layout.background).not.toBe("rgba(0, 0, 0, 0)");
    else expect(layout.background).toBe("rgba(0, 0, 0, 0)");
  });

  test(`${target.page} ${target.open} — 창에 높이를 줘도 버튼 줄이 창의 아래 끝에 닿는다`, async ({ page }) => {
    const dialog = await openDialog(page, target);
    for (const property of ["height", "min-height"]) {
      const layout = await dialog.evaluate((node, name) => {
        const natural = node.getBoundingClientRect().height;
        node.style.setProperty(name, "80dvh");
        const box = node.getBoundingClientRect();
        const row = node.querySelector('[data-slot$="dialog-footer"]')!.getBoundingClientRect();
        node.style.removeProperty(name);
        return { grown: box.height - natural, gap: box.bottom - row.bottom };
      }, property);
      expect(layout.grown, property).toBeGreaterThan(100);
      expect(Math.abs(layout.gap), property).toBeLessThanOrEqual(0.5);
    }
  });

  test(`${target.page} ${target.open} — 낮은 창에서 세로로만 스크롤되고 포커스 테두리가 잘리지 않는다`, async ({ page }) => {
    const dialog = await openDialog(page, target);
    const buttons = dialog.getByRole("button");
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
      await page.keyboard.press("Tab");
      await expectUnclippedFocusRing(dialog.locator(":focus"));
    }

    await page.setViewportSize({ width: 1280, height: 120 });
    // 창 크기가 바뀐 뒤의 배치를 기다린다.
    await expect.poll(() => dialog.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeGreaterThan(0);
    await dialog.evaluate((node) => node.scrollTo(0, 0));
    await dialog.hover({ position: { x: 20, y: 20 } });
    await page.mouse.wheel(0, 400);
    await expect.poll(() => dialog.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    expect(await dialog.evaluate((node) => node.scrollLeft)).toBe(0);
  });
}
