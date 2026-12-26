import { expect, test, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 tabs · combobox · command · code-viewer 구역 — #103 의 상세 화면 넷을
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

function section(page: Page, name: string) {
  return page.locator(`section[data-target="${name}"]`);
}

test("tabs — 화살표로 포커스가 옮겨 가고 Enter 로 고르면 그 패널만 보인다", async ({ page }) => {
  const root = section(page, "tabs");
  const tab = (name: string) => root.getByRole("tab", { name, exact: true });
  await expect(root.getByRole("tablist", { name: "용어 상세" }).getByRole("tab")).toHaveCount(4);
  await expect(tab("정의")).toHaveAttribute("aria-selected", "true");
  await expect(root.getByText("주문 한 건의 결제 금액 합계다.")).toBeVisible();
  await tab("정의").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("필드")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tab("필드")).toHaveAttribute("aria-selected", "true");
  await expect(root.getByRole("tabpanel")).toHaveText("order_id · amount · paid_at");
  await expect(root.getByText("주문 한 건의 결제 금액 합계다.")).toBeHidden();
});

test("combobox — 2,000개에서 글자로 좁혀 Enter 로 고르고, limit 만큼만 그린다", async ({ page }) => {
  const input = section(page, "combobox").getByRole("combobox", { name: "컬럼 검색" });
  await input.click();
  await expect(page.getByRole("option")).toHaveCount(50);
  await input.fill("zzz");
  await expect(page.getByText("일치하는 컬럼이 없습니다.")).toBeVisible();
  await input.fill("1999");
  await expect(page.getByRole("option")).toHaveText(["column_1999"]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("combobox-value")).toHaveText("column_1999");
});

test("command — 글자로 거르고 Enter 로 실행한다", async ({ page }) => {
  const root = section(page, "command");
  const input = root.getByRole("combobox", { name: "용어 검색" });
  await expect(root.getByRole("option")).toHaveCount(5);
  await input.fill("없는말");
  await expect(root.getByText("결과가 없습니다.")).toBeVisible();
  await input.fill("환");
  await expect(root.getByRole("option")).toHaveText(["환불"]);
  await input.press("Enter");
  await expect(page.getByTestId("command-value")).toHaveText("환불");
});

test("code-viewer — SQL 이 색과 줄 번호와 함께 보이고 원문 그대로 복사된다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const root = section(page, "code-viewer");
  await expect(root.locator('[data-slot="code-viewer"] figcaption')).toHaveText("revenue.sql");
  await expect(root.locator("#guarantee-code-L2")).toHaveAttribute("data-highlighted", /.*/);
  // 줄 번호는 보이되 보조 기술에는 숨는다.
  await expect(root.locator('code [aria-hidden="true"]')).toHaveText(["1", "2", "3", "4"]);
  const keyword = root.locator("span", { hasText: /^SELECT$/ });
  const expected = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--color-syntax-keyword)";
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect(keyword).toHaveCSS("color", expected);
  await expect(root.getByRole("group", { name: "revenue.sql 코드", exact: true })).toBeVisible();
  await root.getByRole("button", { name: "revenue.sql 복사" }).click();
  await expect(root.locator('[data-slot="copy-button-result"]')).toHaveText("복사됨");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("-- 월 매출\nSELECT SUM(amount) AS revenue\nFROM orders\nWHERE paid_at >= DATE '2026-12-01';");
});

test("code-viewer — YAML · Turtle 은 고를 때 그 문법만 불러오고, 한 번 불러온 언어는 다시 기다리지 않는다", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => scripts.push(new URL(request.url()).pathname));
  await page.reload();
  const root = section(page, "code-viewer");
  await expect(root.locator("#guarantee-code-L2")).toBeVisible();
  expect(scripts.filter((path) => /\/sql-/.test(path))).toHaveLength(1);
  const others = /\/(python|java|json|typescript|tsx|javascript|bash|yaml|turtle)-/;
  expect(scripts.filter((path) => others.test(path))).toEqual([]);
  for (const [button, file, chunk] of [["YAML", "revenue.yaml", /\/yaml-/], ["Turtle", "revenue.ttl", /\/turtle-/]] as const) {
    await root.getByRole("button", { name: button, exact: true }).click();
    await expect(root.locator('[data-slot="code-viewer"] figcaption')).toHaveText(file);
    await expect(root.locator('[class*="text-syntax-"]').first()).toBeVisible();
    expect(scripts.filter((path) => chunk.test(path))).toHaveLength(1);
  }
  expect(scripts.filter((path) => others.test(path))).toHaveLength(2);
  const before = scripts.length;
  // 준비된 언어로 돌아가면 자리 표시(aria-busy)가 한 번도 끼어들지 않는다.
  await root.evaluate((node) => {
    const store = window as unknown as { __busy: number };
    store.__busy = 0;
    new MutationObserver((records) => {
      for (const { addedNodes } of records) {
        for (const added of addedNodes) {
          if (added instanceof Element && (added.matches("[aria-busy]") || added.querySelector("[aria-busy]"))) store.__busy += 1;
        }
      }
    }).observe(node, { childList: true, subtree: true });
  });
  await root.getByRole("button", { name: "SQL", exact: true }).click();
  await expect(root.locator('[data-slot="code-viewer"] figcaption')).toHaveText("revenue.sql");
  expect(scripts).toHaveLength(before);
  expect(await page.evaluate(() => (window as unknown as { __busy: number }).__busy)).toBe(0);
});

test("code-viewer — Response.bytes 가 없는 웹뷰(Safari 18 · Chrome 132 미만)에서도 구문 색이 나온다", async ({ page }) => {
  await page.addInitScript(() => {
    delete (Response.prototype as unknown as { bytes?: unknown }).bytes;
  });
  await page.reload();
  expect(await page.evaluate(() => "bytes" in Response.prototype)).toBe(false);
  const root = section(page, "code-viewer");
  for (const [button, file] of [["SQL", "revenue.sql"], ["YAML", "revenue.yaml"], ["Turtle", "revenue.ttl"]] as const) {
    await root.getByRole("button", { name: button, exact: true }).click();
    await expect(root.locator('[data-slot="code-viewer"] figcaption')).toHaveText(file);
    await expect(root.locator('[class*="text-syntax-"]').first()).toBeVisible();
  }
});
