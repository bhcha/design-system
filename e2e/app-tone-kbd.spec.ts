import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 앱 톤의 키 표시(Kbd, design.md 적용 차이 22) — 표본은 /design/tone-page 의 "키 표시" 묶음이다.
 * 면과 글자색은 토큰 값이 바뀌어도 맞도록, 같은 식을 준 임시 요소의 계산값과 비교한다.
 */

const SCREENS = [
  { name: "어두운", url: "/design/tone-page", surface: "color-mix(in oklab, var(--foreground) 8%, transparent)", inTooltip: "color-mix(in oklab, var(--background) 10%, transparent)" },
  { name: "밝은", url: "/design/tone-page?theme=light", surface: "var(--muted)", inTooltip: "color-mix(in oklab, var(--background) 20%, transparent)" },
] as const;

const keys = (page: Page) => page.getByTestId("keys").locator('[data-slot="kbd"]');

/** Kbd 옆에 놓은 임시 요소로 색 식을 계산한다. */
const resolved = (kbd: Locator, color: string) =>
  kbd.evaluate((node, value) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = value;
    node.parentElement!.append(probe);
    const result = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return result;
  }, color);

/** 글자가 놓인 줄의 수. 글꼴이 섞이면 한 줄에도 사각형이 여럿일 수 있어 서로 다른 위치로 센다. */
const lines = (kbd: Locator) =>
  kbd.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
  });

const height = async (kbd: Locator) => (await kbd.boundingBox())!.height;

async function expectBaseShape(kbd: Locator) {
  await expect(kbd).toHaveCSS("height", "20px");
  await expect(kbd).toHaveCSS("min-width", "20px");
  await expect(kbd).toHaveCSS("font-size", "12px");
  await expect(kbd).toHaveCSS("font-weight", "500");
  await expect(kbd).toHaveCSS("border-radius", "6px");
  await expect(kbd).toHaveCSS("padding-left", "4px");
  await expect(kbd).toHaveCSS("padding-right", "4px");
  await expect(kbd).toHaveCSS("white-space", "normal");
  await expect(kbd).not.toHaveCSS("font-family", /^ui-monospace/);
}

for (const { name, url, surface } of SCREENS) {
  test.describe(`${name} 화면`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(url);
    });

    test("키 표시는 높이 16 · 글자 12px 400 고정폭 · 좌우 6 · 곡률 4 다", async ({ page }) => {
      await expect(keys(page)).toHaveText(["⌘Z", "⇧⌘Z", "⌘+ / ⌘−", "Space + drag", "한/영", "⌘+", "⌘−"]);
      for (const kbd of await keys(page).all()) {
        expect(await height(kbd)).toBe(16);
        await expect(kbd).toHaveCSS("min-width", "16px");
        await expect(kbd).toHaveCSS("font-size", "12px");
        await expect(kbd).toHaveCSS("font-weight", "400");
        await expect(kbd).toHaveCSS("font-family", /^ui-monospace/);
        await expect(kbd).toHaveCSS("padding-left", "6px");
        await expect(kbd).toHaveCSS("padding-right", "6px");
        await expect(kbd).toHaveCSS("border-radius", "4px");
      }
    });

    test(`면은 ${name === "어두운" ? "전경의 8%" : "muted"} 이고 글자는 muted-foreground 다`, async ({ page }) => {
      const kbd = keys(page).first();
      const expected = await resolved(kbd, surface);
      if (name === "어두운") expect(expected).toMatch(/ \/ 0\.08\)$/);
      await expect(kbd).toHaveCSS("background-color", expected);
      await expect(kbd).toHaveCSS("color", await resolved(kbd, "var(--muted-foreground)"));
    });

    test("키 표시의 글자 대비가 모자라지 않는다", async ({ page }) => {
      const { violations, passes } = await new AxeBuilder({ page })
        .include('[data-testid="keys"]')
        .withRules(["color-contrast"])
        .analyze();
      expect(violations.flatMap(({ nodes }) => nodes.map((node) => node.target.join(" ")))).toEqual([]);
      expect(passes.flatMap(({ nodes }) => nodes).filter(({ html }) => html.includes('data-slot="kbd"'))).not.toEqual([]);
    });

    test("글과 기호가 섞인 키는 좁은 자리에서도 한 줄이다", async ({ page }) => {
      const narrow = page.getByTestId("key-narrow").locator('[data-slot="kbd"]');
      await expect(narrow).toHaveCSS("white-space", "nowrap");
      for (const kbd of [
        keys(page).getByText("Space + drag", { exact: true }),
        keys(page).getByText("⌘+ / ⌘−", { exact: true }),
        narrow,
      ]) {
        expect(await lines(kbd)).toBe(1);
        expect(await height(kbd)).toBe(16);
      }
    });

    test("묶음 안의 두 키는 한 줄에 나란히 놓인다", async ({ page }) => {
      const group = page.getByTestId("key-group").locator('[data-slot="kbd"]');
      await expect(group).toHaveCount(2);
      const first = (await group.nth(0).boundingBox())!;
      const second = (await group.nth(1).boundingBox())!;
      expect(second.y).toBe(first.y);
      expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
    });

    test("툴팁 안의 키 표시는 기본 톤 모양이다", async ({ page }) => {
      await page.getByRole("button", { name: "단축키 보기" }).focus();
      const kbd = page.locator('[data-slot="tooltip-content"] [data-slot="kbd"]');
      await expect(kbd).toBeVisible();
      await expectBaseShape(kbd);
      const surfaceInTooltip = SCREENS.find((screen) => screen.name === name)!.inTooltip;
      await expect(kbd).toHaveCSS("background-color", await resolved(kbd, surfaceInTooltip));
      await expect(kbd).toHaveCSS("color", await resolved(kbd, "var(--background)"));
    });
  });
}

test("기본 톤의 키 표시는 그대로다", async ({ page }) => {
  await page.goto("/design");
  const kbd = page.locator('[data-specimen*="kbd.tsx"] [data-slot="kbd"]').getByText("Esc", { exact: true });
  await expectBaseShape(kbd);
  await expect(kbd).toHaveCSS("background-color", await resolved(kbd, "var(--muted)"));
  await expect(kbd).toHaveCSS("color", await resolved(kbd, "var(--muted-foreground)"));
});
