import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 google-sign-in-button 구역 — #21 의 Google 로그인 버튼을
 * Next 없는 빌드 산출물(dist)에서 실제 조작으로 본다(Playwright Chromium).
 * 색 기대값은 손으로 적은 Google 지침 값이다 — 토큰이나 탐침 요소의 계산 값과 견주지 않는다.
 * 로고는 계산된 background-image 의 주소에서 바이트(SHA-256)와 canvas 다섯 점의 색만 본다.
 * 로고의 모양 · 필터 · 강제 색상 모드에서 로고 안쪽이 그려지는지는 이 검사가 보지 못한다.
 * WKWebView(Tauri)는 이 검사가 보지 않는다.
 */

const LOGO_SHA256 = "a6b7524174e5143f771c3ad2923e24a19aa86e7a5823dd1be0e1494fea05b6a4";
const WHITE = "rgb(255, 255, 255)";
const STROKE = "rgb(116, 119, 117)";
const INK = "rgb(31, 31, 31)";
const NEUTRAL = "rgb(242, 242, 242)";

const problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems.length = 0;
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
});

function section(page: Page) {
  return page.locator('section[data-target="google-sign-in-button"]');
}

function google(page: Page) {
  return section(page).getByRole("button", { name: "Google 계정으로 로그인", exact: true });
}

function wide(page: Page) {
  return section(page).getByRole("button", { name: "Google 계정으로 계속하기", exact: true });
}

function control(page: Page, name: string) {
  return section(page).getByRole("button", { name, exact: true });
}

function count(page: Page, id: string) {
  return section(page).getByTestId(id);
}

function heading(page: Page) {
  return section(page).getByRole("heading", { name: "google-sign-in-button", exact: true });
}

async function style(locator: Locator, props: string[]) {
  return locator.evaluate((el, names) => {
    const cs = getComputedStyle(el);
    return Object.fromEntries(names.map((name) => [name, cs.getPropertyValue(name)]));
  }, props);
}

async function colors(locator: Locator) {
  return style(locator, ["background-color", "border-top-color", "color"]);
}

type Logo = { hash: string; px: Record<string, number[]> };

/** 계산된 background-image 의 주소 → 바이트의 SHA-256 과 20×20 canvas 다섯 점의 RGBA. */
async function logo(locator: Locator): Promise<Logo> {
  return locator.evaluate(async (el) => {
    const image = getComputedStyle(el).backgroundImage;
    if (!image.startsWith('url("data:image/svg+xml;base64,')) throw new Error(`로고 주소가 아니다: ${image.slice(0, 60)}`);
    const url = image.slice(5, -2);
    const bytes = await (await fetch(url)).arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const hash = [...digest].map((x) => x.toString(16).padStart(2, "0")).join("");
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 20;
    canvas.height = 20;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 20, 20);
    const at = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data);
    return {
      hash,
      px: { right: at(16, 11), top: at(10, 2), left: at(2, 10), bottom: at(10, 18), corner: at(0, 0) },
    };
  });
}

function expectNear(actual: number[], rgb: [number, number, number], name: string) {
  rgb.forEach((value, i) => expect(Math.abs(actual[i] - value), `${name} 채널 ${i}: ${actual}`).toBeLessThanOrEqual(8));
  expect(actual[3], `${name} 알파`).toBe(255);
}

function expectLogoPixels(px: Record<string, number[]>) {
  expectNear(px.right, [49, 134, 255], "오른쪽(파랑)");
  expectNear(px.top, [254, 70, 67], "위(빨강)");
  expectNear(px.left, [254, 208, 12], "왼쪽(노랑)");
  expectNear(px.bottom, [14, 188, 96], "아래(초록)");
  expect(px.corner[3], "모서리 알파").toBe(0);
}

/** 라벨 글자 범위와 버튼 가장자리 사이의 거리. */
async function labelBox(locator: Locator) {
  return locator.evaluate((el) => {
    const label = el.querySelector('[data-slot="button-label"]');
    if (!label) throw new Error("button-label 이 없다");
    const range = document.createRange();
    range.selectNodeContents(label);
    const text = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return { left: text.left - box.left, right: box.right - text.right };
  });
}

test("색 — 면 · 테두리 · 글자가 Google Light 테마 값이다", async ({ page }) => {
  for (const button of [google(page), wide(page)]) {
    expect(
      await style(button, ["background-color", "border-top-color", "border-top-width", "border-top-style", "color"]),
    ).toEqual({
      "background-color": WHITE,
      "border-top-color": STROKE,
      "border-top-width": "1px",
      "border-top-style": "solid",
      color: INK,
    });
  }
  expect(problems).toEqual([]);
});

test("로고 — Google 이 내준 자산 그대로 그려진다", async ({ page }) => {
  const mark = await logo(google(page));
  expect(mark.hash).toBe(LOGO_SHA256);
  expectLogoPixels(mark.px);
  expect(await style(google(page), ["background-repeat"])).toEqual({ "background-repeat": "no-repeat" });
  // 로고는 요소가 아니라 배경이다.
  await expect(google(page).locator("img, svg")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("치수 — 로고 20px, 왼쪽 12 · 사이 10 · 오른쪽 12, 높이 40", async ({ page }) => {
  const button = google(page);
  const box = await button.boundingBox();
  expect(box?.height).toBe(40);
  expect(
    await style(button, [
      "background-size",
      "background-position",
      "background-origin",
      "font-size",
      "line-height",
      "font-weight",
      "border-top-left-radius",
    ]),
  ).toEqual({
    "background-size": "20px 20px",
    "background-position": "12px 50%",
    "background-origin": "border-box",
    "font-size": "14px",
    "line-height": "20px",
    "font-weight": "500",
    "border-top-left-radius": "8px",
  });
  const label = await labelBox(button);
  expect(Math.abs(label.left - 42), `left ${label.left}`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(label.right - 12), `right ${label.right}`).toBeLessThanOrEqual(0.5);

  const wideBox = await wide(page).boundingBox();
  expect(wideBox?.width).toBe(320);
  expect(await style(wide(page), ["background-position"])).toEqual({ "background-position": "12px 50%" });
  expect((await labelBox(wide(page))).left).toBeGreaterThan(42.5);
  expect(problems).toEqual([]);
});

test("이름 — 문구가 이름이고 로고는 이름에 없다", async ({ page }) => {
  await expect(google(page)).toHaveCount(1);
  await expect(wide(page)).toHaveCount(1);
  const attrs = await google(page).evaluate((el) => ({
    tag: el.tagName,
    type: el.getAttribute("type"),
    brand: el.getAttribute("data-brand"),
    ariaLabel: el.getAttribute("aria-label"),
  }));
  expect(attrs).toEqual({ tag: "BUTTON", type: "button", brand: "google", ariaLabel: null });
  await expect(section(page).getByRole("img")).toHaveCount(0);
  await expect(google(page)).toHaveText("Google 계정으로 로그인");
  await expect(google(page)).not.toHaveText("Google");
  expect(problems).toEqual([]);
});

test("비중 — 옆의 일반 버튼과 높이 · 글자 크기가 같다", async ({ page }) => {
  const email = control(page, "이메일로 로그인");
  const [a, b] = [await google(page).boundingBox(), await email.boundingBox()];
  expect(a?.height).toBe(40);
  expect(b?.height).toBe(40);
  expect(a?.y).toBe(b?.y);
  expect(await style(google(page), ["font-size"])).toEqual({ "font-size": "14px" });
  expect(await style(email, ["font-size"])).toEqual({ "font-size": "14px" });
  expect(problems).toEqual([]);
});

test("hover — 면만 Neutral 로 바뀐다", async ({ page }) => {
  const button = google(page);
  await button.hover();
  await expect.poll(() => colors(button)).toEqual({
    "background-color": NEUTRAL,
    "border-top-color": STROKE,
    color: INK,
  });
  expect((await logo(button)).hash).toBe(LOGO_SHA256);
  await page.mouse.down();
  await expect.poll(async () => (await colors(button))["background-color"]).toBe(NEUTRAL);
  await page.mouse.up();
  // 대조 — hover 가 아니면 흰 면이다. 누름이 처리 중을 켰으므로 끝내고 본다.
  await control(page, "로그인 완료 처리").click();
  await heading(page).hover();
  await expect.poll(async () => (await colors(button))["background-color"]).toBe(WHITE);
  expect(problems).toEqual([]);
});

test("키보드 — Tab 으로 닿고 Enter · Space 로 누른다", async ({ page }) => {
  const button = google(page);
  await heading(page).click();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  // 색 전환(duration-fast)이 끝날 때까지 기다린다 — 시간 값이 아니라 결과를 본다.
  await expect.poll(() => style(button, ["outline-style", "outline-width", "outline-color", "outline-offset"])).toEqual({
    "outline-style": "solid",
    "outline-width": "2px",
    "outline-color": "rgb(59, 130, 246)",
    "outline-offset": "2px",
  });
  await page.keyboard.press("Enter");
  await expect(count(page, "google-attempts")).toHaveText("1");
  await expect(count(page, "google-phase")).toHaveText("pending");
  await control(page, "로그인 완료 처리").click();
  await expect(count(page, "google-phase")).toHaveText("signed-in");
  await button.focus();
  await page.keyboard.press("Space");
  await expect(count(page, "google-attempts")).toHaveText("2");
  expect(problems).toEqual([]);
});

test("처리 중 — 로고와 자리 · 포커스 · 이름이 남고 다시 실행되지 않는다", async ({ page }) => {
  const button = google(page);
  const before = await button.boundingBox();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(button).toHaveAttribute("aria-disabled", "true");
  await expect(button).toHaveAttribute("data-loading", /.*/);
  await expect(button).toBeFocused();
  const after = await button.boundingBox();
  expect(after?.width).toBe(before?.width);
  expect(after?.height).toBe(before?.height);
  const c = await colors(button);
  expect(c["background-color"]).toBe(WHITE);
  expect(c["border-top-color"]).toBe(STROKE);
  expect((await logo(button)).hash).toBe(LOGO_SHA256);
  expect(await style(button.locator('[data-slot="button-label"]'), ["opacity"])).toEqual({ opacity: "0" });
  await expect(button.locator('[data-slot="button-spinner"]')).toHaveCount(1);
  await expect(button).toHaveCount(1);
  await expect(button).toHaveAccessibleDescription("처리 중");

  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await button.click({ force: true });
  await expect(count(page, "google-attempts")).toHaveText("1");

  await page.keyboard.press("Tab");
  await expect(button).not.toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(button).toBeFocused();

  await control(page, "로그인 실패 처리").click();
  await expect(button).not.toHaveAttribute("aria-busy");
  await expect(count(page, "google-phase")).toHaveText("failed");
  // 대조 — 끝나면 다시 눌린다.
  await button.click();
  await expect(count(page, "google-attempts")).toHaveText("2");
  expect(problems).toEqual([]);
});

test("비활성 — Neutral 면 · 테두리 없음 · 로고는 그대로, 눌리지 않고 Tab 이 건너뛴다", async ({ page }) => {
  const button = google(page);
  const normal = await logo(button);
  const lock = control(page, "Google 버튼 잠금");
  await lock.click();
  await expect(lock).toHaveAttribute("aria-pressed", "true");
  await expect(button).toBeDisabled();
  await expect.poll(() => style(button, ["background-color", "border-top-color", "color", "opacity", "filter"])).toEqual({
    "background-color": NEUTRAL,
    "border-top-color": "rgba(0, 0, 0, 0)",
    color: "rgb(163, 163, 163)",
    opacity: "1",
    filter: "none",
  });
  const disabled = await logo(button);
  expect(disabled.hash).toBe(LOGO_SHA256);
  expect(disabled.hash).toBe(normal.hash);
  expectLogoPixels(disabled.px);
  expect(disabled.px).toEqual(normal.px);

  await button.click({ force: true });
  await expect(count(page, "google-attempts")).toHaveText("0");

  // 잠금 버튼에서 거꾸로 구역을 벗어날 때까지 — Google 버튼이 포커스를 받지 않는다.
  await lock.focus();
  const focusable = await section(page).locator("button:not([disabled]), [tabindex]:not([tabindex='-1'])").count();
  for (let i = 0; i < focusable; i += 1) {
    await page.keyboard.press("Shift+Tab");
    await expect(button).not.toBeFocused();
  }

  await lock.click();
  await expect(button).toBeEnabled();
  await expect.poll(async () => (await colors(button))["background-color"]).toBe(WHITE);
  await button.click();
  await expect(count(page, "google-attempts")).toHaveText("1");
  expect(problems).toEqual([]);
});

test("계속하기 — action 이 문구를 고른다", async ({ page }) => {
  await expect(wide(page)).toHaveText("Google 계정으로 계속하기");
  expect(await colors(wide(page))).toEqual(await colors(google(page)));
  expect((await logo(wide(page))).hash).toBe((await logo(google(page))).hash);
  expect((await logo(wide(page))).hash).toBe(LOGO_SHA256);
  expect(problems).toEqual([]);
});

test("강제 색상 — 브랜드 색을 유지하고 포커스는 시스템 색이다", async ({ page }) => {
  // 로고 안쪽이 그려지는지는 이 검사가 보지 못한다(계산 값만 본다).
  await page.emulateMedia({ forcedColors: "active" });
  const button = google(page);
  expect(await style(button, ["forced-color-adjust", "background-color", "border-top-color", "color"])).toEqual({
    "forced-color-adjust": "none",
    "background-color": WHITE,
    "border-top-color": STROKE,
    color: INK,
  });
  // 대조 — 에뮬레이션이 걸렸다는 증명.
  expect((await style(control(page, "이메일로 로그인"), ["forced-color-adjust"]))["forced-color-adjust"]).not.toBe(
    "none",
  );
  await heading(page).click();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  await expect.poll(() => style(button, ["outline-width"])).toEqual({ "outline-width": "2px" });
  expect(problems).toEqual([]);
});
