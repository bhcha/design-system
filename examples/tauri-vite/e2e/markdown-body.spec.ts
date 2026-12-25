import { expect, test, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 markdown-body 구역 — #66 의 대화 본문을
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
  await section(page).scrollIntoViewIfNeeded();
  await section(page).getByRole("button", { name: "끝까지" }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
  expect(outside).toEqual([]);
});

function section(page: Page) {
  return page.locator('section[data-target="markdown-body"]');
}

test("제목 · 표 · 코드 블록이 보이고 HTML 은 글자다", async ({ page }) => {
  await expect(section(page).getByRole("heading", { level: 4, name: "요약" })).toBeVisible();
  await expect(section(page).getByRole("columnheader")).toHaveText(["항목", "값"]);
  await expect(section(page).getByRole("cell")).toHaveText(["간격", "4"]);
  await expect(section(page).getByRole("button", { name: "ts 코드 복사" })).toBeVisible();
  await expect(section(page).getByText("<b>HTML</b> 은 글자로 보인다.")).toBeVisible();
  await expect(section(page).locator("b")).toHaveCount(0);
});

for (const button of ["left", "middle"] as const) {
  test(`링크를 누르면(${button}) 콜백으로만 오고 이동하지 않는다`, async ({ page, context }) => {
    await section(page).getByRole("link", { name: "문서" }).click({ button });
    await expect(section(page).getByTestId("markdown-link")).toHaveText("https://example.com/docs");
    await page.waitForTimeout(300);
    expect(context.pages()).toHaveLength(1);
    await expect(page).toHaveURL("/guarantee.html");
  });
}

test("글이 늘어도 코드 블록의 요소가 그대로 남는다", async ({ page }) => {
  await section(page).getByRole("button", { name: "처음부터" }).click();
  const body = section(page).locator('[data-slot="markdown-body"]');
  const code = section(page).locator('[data-slot="markdown-code"]');
  const more = section(page).getByRole("button", { name: "아홉 글자 더" });
  await expect(body).toHaveText("");
  let marked = false;
  for (let step = 0; step < 60 && (await body.getAttribute("data-streaming")) !== null; step++) {
    await more.click();
    if (!marked && (await code.count()) === 1) {
      await code.evaluate((node) => ((node as HTMLElement & { mark?: boolean }).mark = true));
      expect(await body.getAttribute("data-streaming")).toBe("");
      marked = true;
    }
  }
  expect(marked).toBe(true);
  await expect(body).not.toHaveAttribute("data-streaming");
  await expect(code.locator("code")).toHaveText("const ready = true;");
  expect(await code.evaluate((node) => (node as HTMLElement & { mark?: boolean }).mark)).toBe(true);
});
