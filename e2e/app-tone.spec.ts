import { expect, test, type Page } from "@playwright/test";

/**
 * 앱 톤(design.md 적용 차이 21) — 표본 화면은 /design/tone-page 이고 카탈로그(/design)는 기본 톤이다.
 * 기대값은 손으로 적은 톤의 값이다.
 */

const PAGE = "/design/tone-page";
const LIGHT = "/design/tone-page?theme=light";

/** 문서 뿌리에서 읽은 토큰 값. */
const rootToken = (page: Page, name: string) =>
  page.evaluate((token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(), name);

test("표본 화면은 문서 전체가 톤이고, 카탈로그로 가면 돌아온다", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));

  await page.goto(PAGE);
  expect(await rootToken(page, "--text-sm")).toBe("13px");
  expect(await rootToken(page, "--spacing")).toBe("4px");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(23, 23, 23)");
  await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("background-color", "rgb(216, 216, 216)");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-weight", "450");
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-tone");

  await page.getByRole("link", { name: "카탈로그로 돌아가기" }).click();
  await expect(page).toHaveURL("/design");
  await expect.poll(() => rootToken(page, "--text-sm")).toBe("14px");
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-tone");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");

  await page.goBack();
  await expect(page).toHaveURL(PAGE);
  await expect.poll(() => rootToken(page, "--text-sm")).toBe("13px");
  expect(problems).toEqual([]);
});

test("밝은 화면은 밝은 값을 받는다", async ({ page }) => {
  await page.goto(LIGHT);
  expect(await rootToken(page, "--text-sm")).toBe("13px");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("background-color", "rgb(47, 47, 47)");
});

test.describe("JS 를 끈 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("서버 HTML 만으로 톤이 걸린다", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("background-color", "rgb(216, 216, 216)");
    await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("border-radius", "10px");
  });
});

test("영문은 Geist, 한글은 Pretendard App 으로 그린다. 기본 톤 화면은 두 글꼴을 받지 않는다", async ({ page }) => {
  const loaded = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family.replaceAll('"', ""));
    });
  await page.goto(PAGE);
  const family = await page.getByRole("heading", { level: 1 }).evaluate((node) => getComputedStyle(node).fontFamily);
  // next/font 가 끼우는 Geist Fallback(Arial)에는 한글이 없어 한글은 그다음 Pretendard App 이 그린다.
  expect(family).toMatch(/^"?Geist"?, ("?Geist Fallback"?, )?"?Pretendard App"?, /);
  await expect.poll(loaded).toContain("Geist");
  await expect.poll(loaded).toContain("Pretendard App");

  await page.goto("/design");
  const names = await loaded();
  expect(names).toContain("Inter");
  expect(names).not.toContain("Geist");
  expect(names).not.toContain("Pretendard App");
});

test("대화상자 · 메뉴 · 팝오버 · 선택 목록이 톤의 면 · 곡률 · 그림자를 쓴다", async ({ page }) => {
  await page.goto(PAGE);
  const surface = "rgb(38, 38, 38)";
  const small = /rgba\(0, 0, 0, 0\.4\) 0px 4px 12px 0px/;
  const cases = [
    { open: page.getByRole("button", { name: "메뉴 열기" }), slot: "dropdown-menu-content", radius: "14px", shadow: small },
    { open: page.getByRole("button", { name: "팝오버 열기" }), slot: "popover-content", radius: "14px", shadow: small },
    { open: page.getByRole("combobox", { name: "저장할 곳" }), slot: "select-content", radius: "14px", shadow: small },
    {
      open: page.getByRole("button", { name: "대화상자 열기" }),
      slot: "dialog-content",
      radius: "14px",
      shadow: /rgba\(0, 0, 0, 0\.5\) 0px 16px 40px 0px/,
    },
  ];
  for (const { open, slot, radius, shadow } of cases) {
    await open.click();
    const popup = page.locator(`[data-slot="${slot}"]`);
    await expect(popup).toBeVisible();
    await expect(popup, slot).toHaveCSS("background-color", surface);
    await expect(popup, slot).toHaveCSS("border-radius", radius);
    await expect(popup, slot).toHaveCSS("box-shadow", shadow);
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
  }
});
