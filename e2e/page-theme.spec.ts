import { expect, test, type Page } from "@playwright/test";

/**
 * 이슈 #32 — ThemeScope extent="page" 가 떠 있는 동안만 문서 전체가 어둡다.
 * 표본 화면은 /design/theme-page 이고, 카탈로그(/design)는 밝다.
 * 기대값은 토큰에서 만든다 — 범위 안에 탐침을 넣고 `var(--토큰)` 의 계산 값을 읽는다.
 */

const PAGE = "/design/theme-page";
const LIGHT = "rgb(255, 255, 255)";

/** 표본 화면의 범위 안에서 읽은 토큰 값. */
async function scopeToken(page: Page, name: string) {
  return page.locator('[data-slot="theme-scope"]').first().evaluate((node, token) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(${token})`;
    node.appendChild(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  }, name);
}

async function expectDocument(page: Page, background: string, scheme: "dark" | "light") {
  await expect(page.locator("body")).toHaveCSS("background-color", background);
  await expect(page.locator("html")).toHaveCSS("color-scheme", scheme);
  // 켜는 일은 CSS 가 한다 — <html> 의 속성은 건드리지 않는다.
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-theme");
}

test("바로 열면 첫 프레임부터 body 바탕이 어둡고 콘솔 오류가 없다", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.addInitScript(() => {
    const frames: string[] = [];
    Object.assign(window, { __frames: frames });
    const record = () => {
      if (document.body) frames.push(getComputedStyle(document.body).backgroundColor);
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
  const readFrames = () => page.evaluate(() => (window as unknown as { __frames: string[] }).__frames);

  await page.goto(PAGE);
  // 하이드레이션이 끝난 뒤까지 기록한다 — 대화상자가 열리면 끝난 것이다.
  await page.getByRole("button", { name: "대화상자 열기" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  const dark = await scopeToken(page, "--background");
  expect(dark).not.toBe(LIGHT);
  const frames = await readFrames();
  expect(frames.length).toBeGreaterThan(1);
  expect([...new Set(frames)]).toEqual([dark]);
  await expectDocument(page, dark, "dark");
  expect(problems).toEqual([]);
});

test.describe("JS 를 끈 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("서버 HTML 만으로 어둡다", async ({ page }) => {
    await page.goto(PAGE);
    await expectDocument(page, await scopeToken(page, "--background"), "dark");
  });
});

test("링크 · 뒤로 · 앞으로 이동할 때마다 맞는 바탕이고 전체를 다시 읽지 않는다", async ({ page }) => {
  await page.goto("/design");
  await expectDocument(page, LIGHT, "light");
  await page.evaluate(() => Object.assign(window, { __kept: true }));

  await page.getByRole("link", { name: "화면 전체를 어둡게 한 표본 열기" }).click();
  await expect(page).toHaveURL(PAGE);
  await expect(page.getByRole("heading", { level: 1, name: "화면 전체를 어둡게" })).toBeVisible();
  const dark = await scopeToken(page, "--background");
  expect(dark).not.toBe(LIGHT);
  await expectDocument(page, dark, "dark");

  await page.getByRole("link", { name: "카탈로그로 돌아가기" }).click();
  await expect(page).toHaveURL("/design");
  await expectDocument(page, LIGHT, "light");

  await page.goBack();
  await expect(page).toHaveURL(PAGE);
  await expectDocument(page, dark, "dark");

  await page.goForward();
  await expect(page).toHaveURL("/design");
  await expectDocument(page, LIGHT, "light");

  expect(await page.evaluate(() => "__kept" in window)).toBe(true);
});

test("body 에 직접 붙인 요소와 연 Dialog 의 면이 어둡다", async ({ page }) => {
  await page.goto(PAGE);
  const popover = await scopeToken(page, "--popover");
  expect(popover).not.toBe(LIGHT);
  const direct = await page.evaluate(() => {
    const node = document.createElement("div");
    node.style.backgroundColor = "var(--popover)";
    document.body.appendChild(node);
    const value = getComputedStyle(node).backgroundColor;
    node.remove();
    return value;
  });
  expect(direct).toBe(popover);

  await page.getByRole("button", { name: "대화상자 열기" }).click();
  await expect(page.locator('[data-slot="dialog-content"]')).toHaveCSS("background-color", popover);
});

test("표시가 둘이면 하나를 지워도 어둡고, 모두 지우면 밝다", async ({ page }) => {
  await page.goto(PAGE);
  const dark = await scopeToken(page, "--background");
  const marks = page.locator('[data-ui-theme-extent="page"]');
  await marks.evaluate((node) => document.body.appendChild(node.cloneNode(true)));
  await expect(marks).toHaveCount(2);
  await expectDocument(page, dark, "dark");

  await marks.first().evaluate((node) => node.remove());
  await expect(marks).toHaveCount(1);
  await expectDocument(page, dark, "dark");

  await marks.first().evaluate((node) => node.remove());
  await expect(marks).toHaveCount(0);
  await expectDocument(page, LIGHT, "light");
});

test("일부만 어둡게 한 범위가 넷 있는 카탈로그는 밝은 채로 있다", async ({ page }) => {
  await page.goto("/design");
  await expect(page.locator('[data-specimen="theme-scope.tsx"] [data-slot="theme-scope"]')).toHaveCount(4);
  await expectDocument(page, LIGHT, "light");
});
