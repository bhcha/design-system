import { expect, test, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 markdown-editor 구역 — #104 의 편집기 표면을
 * Next 없는 빌드 산출물(dist)에서 실제 조작으로 본다.
 */

const problems: string[] = [];
const outside: string[] = [];

test.beforeEach(async ({ page }) => {
  problems.length = 0;
  outside.length = 0;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1") outside.push(request.url());
  });
  page.on("requestfailed", (request) => problems.push(`요청 실패: ${request.url()}`));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`콘솔 오류: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`페이지 오류: ${error.message}`));
  await page.goto("/guarantee.html");
  await page.evaluate(() => document.fonts.ready);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
  expect(outside).toEqual([]);
});

const section = (page: Page) => page.locator('section[data-target="markdown-editor"]');

/** 토큰을 구역 안에서 푼 값. 빌드에 변수가 없으면 물려받은 글자색이 나온다. */
const token = (page: Page, name: string, property: "color" | "backgroundColor" = "color") =>
  section(page).evaluate(
    (node, [value, key]) => {
      const probe = document.createElement("span");
      probe.style[key as "color"] = `var(${value})`;
      node.append(probe);
      const result = getComputedStyle(probe)[key as "color"];
      probe.remove();
      return result;
    },
    [name, property],
  );

test("문법 색 · 찾은 곳 · 서체가 토큰 값이고 엔진의 기본값이 남지 않는다", async ({ page }) => {
  const root = section(page);
  const label = root.locator(".cm-md-label");
  await expect(label).toHaveText("[참조]");
  const syntax = await token(page, "--color-syntax-function");
  expect(syntax).not.toBe(await token(page, "--foreground"));
  await expect(label).toHaveCSS("color", syntax);
  await expect(root.locator(".cm-searchMatch-selected")).toHaveCSS(
    "background-color",
    await token(page, "--color-status-info-soft", "backgroundColor"),
  );
  await expect(root.locator(".cm-scroller")).toHaveCSS("font-size", "14px");
  await expect(root.locator(".cm-panels")).toBeHidden();
});

test("Tab 으로 들어가면 틀에 포커스가 보이고 글을 고칠 수 있다", async ({ page }) => {
  const surface = section(page).locator('[data-slot="markdown-editor"]');
  const text = section(page).getByRole("textbox", { name: "마크다운 원문" });
  await expect(surface).toHaveCSS("outline-style", "none");
  await text.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(surface).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(text).toBeFocused();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
  await expect(surface).toHaveCSS("outline-style", "solid");
  await expect(surface).toHaveCSS("outline-width", "2px");
  await expect(section(page).locator(".cm-editor")).toHaveCSS("outline-style", "none");
  await page.keyboard.type(" 끝");
  await expect(text).toContainText("토큰을 고친다 끝");
});
