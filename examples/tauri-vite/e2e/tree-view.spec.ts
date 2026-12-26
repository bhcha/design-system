import { expect, test, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 tree-view 구역 — #102 의 트리를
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

function section(page: Page) {
  return page.locator('section[data-target="tree-view"]');
}

test("화살표로 펼치면 한 번 읽고, 더 보기로 이어 읽은 뒤 Enter 로 고른다", async ({ page }) => {
  const tree = section(page).getByRole("tree", { name: "창고" });
  const items = tree.getByRole("treeitem");
  await expect(items).toHaveCount(1);
  await tree.focus();
  await page.keyboard.press("ArrowRight");
  await expect(items).toHaveText(["운영 창고", "orders", "customers", "refunds", "더 보기"]);
  await expect(page.getByTestId("tree-loads")).toHaveText("1");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(items).toHaveText(["운영 창고", "orders", "customers", "refunds", "stock", "events"]);
  // 더 보기 자리에 온 첫 새 줄이 활성이다.
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("tree-value")).toHaveText("stock");
  await expect(tree.getByRole("treeitem", { name: "stock" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(items).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  await expect(items).toHaveCount(6);
  await expect(page.getByTestId("tree-loads")).toHaveText("2");
});
