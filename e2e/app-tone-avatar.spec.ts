import { expect, test, type Locator } from "@playwright/test";

/**
 * 아바타의 네모 모양 · 큰 크기 · 대체 글자(이슈 #63) — 앱 톤은 /design/tone-page, 기본 톤은 카탈로그(/design)에서 본다.
 */

const TONE_PAGE = "/design/tone-page";
const NEW_SPECIMEN = '[data-specimen="avatar.tsx"][data-specimen-state^="네모"]';

const slot = (scope: Locator, name: string) => scope.locator(`[data-slot="${name}"]`);

/** 변형(transform)과 상관없는 요소의 폭과 높이. */
const size = (target: Locator) =>
  target.evaluate((node: HTMLElement) => ({ width: node.offsetWidth, height: node.offsetHeight }));

const square = (side: number) => ({ width: side, height: side });

for (const { name, url, scope } of [
  { name: "앱 톤의 어두운 화면", url: TONE_PAGE, scope: '[data-testid="accounts"]' },
  { name: "앱 톤의 밝은 화면", url: `${TONE_PAGE}?theme=light`, scope: '[data-testid="accounts"]' },
  { name: "기본 톤", url: "/design", scope: NEW_SPECIMEN },
]) {
  test(`${name}에서 violet 은 #4c2fa2 면에 흰 글자이고 테두리 선이 없다`, async ({ page }) => {
    await page.goto(url);
    const avatar = page
      .locator(`${scope} [data-slot="avatar"][data-size="xl"]`)
      .filter({ has: page.locator('[data-tone="violet"]') })
      .first();
    const fallback = slot(avatar, "avatar-fallback");

    await expect(fallback).toHaveText("G");
    await expect(fallback).toHaveCSS("background-color", "rgb(76, 47, 162)");
    await expect(fallback).toHaveCSS("color", "rgb(255, 255, 255)");
    expect(await avatar.evaluate((node) => getComputedStyle(node, "::after").display)).toBe("none");
  });
}

test.describe("앱 톤", () => {
  test("네모 xl 은 56px 에 곡률 14px 이고 대체 글자는 28px 이다", async ({ page }) => {
    await page.goto(TONE_PAGE);
    const avatar = slot(page.getByTestId("accounts"), "avatar").first();
    const fallback = slot(avatar, "avatar-fallback");

    expect(await size(avatar)).toEqual(square(56));
    await expect(avatar).toHaveCSS("border-radius", "14px");
    await expect(fallback).toHaveText("G");
    expect(await size(fallback)).toEqual(square(56));
    await expect(fallback).toHaveCSS("border-radius", "14px");
    await expect(fallback).toHaveCSS("font-size", "28px");
  });

  test("네모 xl 의 사진은 뿌리와 같은 크기 · 곡률로 잘리고 대체 글자는 없다", async ({ page }) => {
    await page.goto(TONE_PAGE);
    const avatar = slot(page.getByTestId("accounts"), "avatar").nth(1);
    const image = slot(avatar, "avatar-image");

    await expect(image).toBeVisible();
    expect(await size(image)).toEqual(square(56));
    await expect(image).toHaveCSS("border-radius", "14px");
    await expect(image).toHaveCSS("object-fit", "cover");
    await expect(slot(avatar, "avatar-fallback")).toHaveCount(0);
  });

  test("네모 sm · default · lg 의 곡률은 톤의 곡률 토큰을 따른다", async ({ page }) => {
    await page.goto(TONE_PAGE);
    const cases = [
      { name: "sm", side: 24, token: "--radius-sm" },
      { name: "default", side: 32, token: "--radius-md" },
      { name: "lg", side: 40, token: "--radius-control" },
    ];
    for (const { name, side, token } of cases) {
      const avatar = page.getByTestId("avatars").locator(`[data-slot="avatar"][data-size="${name}"]`);
      const radius = await page.evaluate(
        (key) => getComputedStyle(document.documentElement).getPropertyValue(key).trim(),
        token,
      );
      expect(radius, token).toMatch(/^[1-9]\d*px$/);
      expect(await size(avatar), name).toEqual(square(side));
      await expect(avatar, name).toHaveCSS("border-radius", radius);
      await expect(slot(avatar, "avatar-fallback"), name).toHaveCSS("border-radius", radius);
      const ring = await avatar.evaluate((node) => getComputedStyle(node, "::after").borderRadius);
      expect(ring, `${name} 테두리 선`).toBe(radius);
    }
  });

  test("xl 뱃지는 16px 이고 아바타의 오른쪽 아래 모서리에 붙는다", async ({ page }) => {
    await page.goto(TONE_PAGE);
    const badge = slot(page.getByTestId("avatars"), "avatar-badge");
    expect(await size(badge)).toEqual(square(16));

    const gap = await badge.evaluate((node) => {
      const own = node.getBoundingClientRect();
      const parent = node.closest('[data-slot="avatar"]')!.getBoundingClientRect();
      return { right: parent.right - own.right, bottom: parent.bottom - own.bottom };
    });
    expect(gap.right).toBeCloseTo(0, 1);
    expect(gap.bottom).toBeCloseTo(0, 1);
  });

  test("네모 xl 묶음은 아바타마다 2px 링이 있고 수도 같은 크기 · 곡률이다", async ({ page }) => {
    await page.goto(TONE_PAGE);
    const group = slot(page.getByTestId("avatars"), "avatar-group");
    const avatars = slot(group, "avatar");
    await expect(avatars).toHaveCount(2);
    for (const avatar of await avatars.all()) {
      await expect(avatar).toHaveCSS("box-shadow", /0px 0px 0px 2px/);
      await expect(avatar).toHaveCSS("border-radius", "14px");
    }

    const count = slot(group, "avatar-group-count");
    expect(await size(count)).toEqual(square(56));
    await expect(count).toHaveCSS("border-radius", "14px");
  });
});

test.describe("기본 톤", () => {
  test("네모 xl 은 56px 에 곡률 12px 이고 대체 글자는 30px 이다", async ({ page }) => {
    await page.goto("/design");
    const avatar = page.locator(`${NEW_SPECIMEN} [data-slot="avatar"][data-shape="square"][data-size="xl"]`).first();

    expect(await size(avatar)).toEqual(square(56));
    await expect(avatar).toHaveCSS("border-radius", "12px");
    await expect(slot(avatar, "avatar-fallback")).toHaveCSS("border-radius", "12px");
    await expect(slot(avatar, "avatar-fallback")).toHaveCSS("font-size", "30px");
  });

  test("원형 xl 은 사진도 원으로 잘린다", async ({ page }) => {
    await page.goto("/design");
    const avatar = page
      .locator(`${NEW_SPECIMEN} [data-slot="avatar"][data-shape="circle"]`)
      .filter({ has: page.locator("img") });

    expect(await size(avatar)).toEqual(square(56));
    await expect(avatar).toHaveCSS("border-radius", "9999px");
    await expect(slot(avatar, "avatar-image")).toHaveCSS("border-radius", "9999px");
  });

  test("값을 주지 않은 아바타는 전처럼 32px 원 · 흐린 면 · 14px 글자 · 1px 테두리다", async ({ page }) => {
    await page.goto("/design");
    const avatar = page.locator('[data-specimen="badge.tsx · avatar.tsx · kbd.tsx"] [data-slot="avatar"]');
    const fallback = slot(avatar, "avatar-fallback");
    const muted = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.className = "bg-muted";
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    });
    expect(muted).not.toBe("rgba(0, 0, 0, 0)");

    expect(await size(avatar)).toEqual(square(32));
    await expect(avatar).toHaveCSS("border-radius", "9999px");
    await expect(fallback).toHaveText("AT");
    await expect(fallback).toHaveCSS("border-radius", "9999px");
    await expect(fallback).toHaveCSS("background-color", muted);
    await expect(fallback).toHaveCSS("font-size", "14px");

    const line = await avatar.evaluate((node) => {
      const style = getComputedStyle(node, "::after");
      return { display: style.display, width: style.borderTopWidth, radius: style.borderTopLeftRadius };
    });
    expect(line).toEqual({ display: "block", width: "1px", radius: "9999px" });
  });
});
