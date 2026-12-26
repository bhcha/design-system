import { expect, test, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 audio-waveform 구역 — #125 의 파형 줄과 #130 의 녹음 줄을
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
  return page.locator('section[data-target="audio-waveform"]');
}

test("재생하고, 화살표와 누르기로 위치를 옮기고, 뺀다", async ({ page }) => {
  const root = section(page).getByRole("group", { name: "음성 메모" });
  await root.getByRole("button", { name: "재생" }).click();
  await expect(root.getByRole("button", { name: "일시정지" })).toBeFocused();
  const slider = root.getByRole("slider", { name: "재생 위치" });
  await page.keyboard.press("Tab");
  await expect(slider).toBeFocused();
  await expect(slider).toHaveAttribute("aria-valuetext", "00:10 / 01:00");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", "00:11 / 01:00");
  const box = (await root.locator('[data-slot="audio-waveform-control"]').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(slider).toHaveAttribute("aria-valuetext", /^00:(29|30) \/ 01:00$/);
  await root.getByRole("button", { name: "음성 메모 빼기" }).click();
  await expect(section(page).getByText("뺀 메모")).toBeVisible();
});

test("녹음 줄을 멈췄다 잇고, 재생 위치가 없다", async ({ page }) => {
  const root = section(page).getByRole("group", { name: "음성 녹음" });
  await expect(root.getByRole("slider")).toHaveCount(0);
  await expect(root.getByText("0:00:16 / 1:30:00")).toBeVisible();
  await root.getByRole("button", { name: "녹음 일시정지" }).click();
  await expect(root.getByRole("status")).toHaveText("녹음 일시정지됨");
  await root.getByRole("button", { name: "녹음 계속" }).click();
  await expect(root.getByRole("status")).toHaveText("녹음 중");
});
