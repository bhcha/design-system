import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Tauri · Vite 예제 — 빌드 산출물(dist)에서 디자인 시스템이 그대로 동작하는지 본다.
 * 개발 서버 없이 정적 파일만으로 스타일 · 서체 · 상태 · 키보드가 살아 있어야 한다.
 */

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
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

function chatPanel(page: Page) {
  return page.locator('aside[aria-labelledby="chat-title"]');
}

function sidebar(page: Page) {
  return page.locator("aside:not([aria-labelledby])");
}

async function style(locator: Locator, property: string) {
  return locator.evaluate(
    (node, prop) => getComputedStyle(node).getPropertyValue(prop),
    property,
  );
}

/** 토큰(CSS 변수)이 실제로 계산되는 색 — 기대값을 globals.css 에서 가져온다. */
async function tokenColor(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);
}

test("자급 — 외부 주소 없이 실패한 요청 · 콘솔 오류 없이 뜬다", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const resources = await page.evaluate(() => [
    location.origin,
    ...performance.getEntriesByType("resource").map((entry) => entry.name),
  ]);
  const [origin, ...urls] = resources;
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter((url) => !url.startsWith(origin))).toEqual([]);
  expect(problems).toEqual([]);
});

test("서체 — Inter(본문) · Nunito(제목) · Pretendard(한글)가 self-host 로 실린다", async ({ page }) => {
  const fonts = await page.evaluate(() => ({
    inter: document.fonts.check('16px "Inter Variable"'),
    nunito: document.fonts.check('600 24px "Nunito"'),
    loaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
  }));
  expect(fonts.inter).toBe(true);
  expect(fonts.nunito).toBe(true);
  expect(fonts.loaded.map((family) => family.replaceAll('"', ""))).toContain("Pretendard Variable");

  expect(await style(page.locator("body"), "font-family")).toMatch(/^"?Inter Variable"?,/);
  expect(await style(page.getByRole("heading", { level: 1 }), "font-family")).toMatch(/^"?Nunito"?,/);
});

test("토큰 — 사이드바 면 · 상단 띠 · 아이콘 버튼 · 곡률이 design.md 값이다", async ({ page }) => {
  expect(await style(sidebar(page), "background-color")).toBe("rgb(250, 250, 250)");

  const band = await page.locator('nav[aria-label="전역"] > div').first().boundingBox();
  expect(band?.height).toBe(56);

  const select = page.getByRole("button", { name: "선택" });
  const box = await select.boundingBox();
  expect([box?.width, box?.height]).toEqual([32, 32]);

  expect(await style(page.getByRole("textbox", { name: "메시지" }), "border-radius")).toBe("8px");

  await page.getByRole("button", { name: "도형" }).click();
  const popover = page.locator('[data-slot="popover-content"]');
  await expect(popover).toBeVisible();
  expect(await style(popover, "border-radius")).toBe("12px");
});

test("버튼 상태 — hover · 누름 · 비활성 · 키보드 포커스", async ({ page }) => {
  const select = page.getByRole("button", { name: "선택" });
  const idle = await style(select, "background-color");
  await select.hover();
  await expect.poll(() => style(select, "background-color")).not.toBe(idle);

  // 누르고 있는 동안 0.95 배율 — Tailwind v4 의 scale 속성이라 그려진 폭으로 잰다(32 → 30.4px).
  const width = async () => (await select.boundingBox())?.width ?? 0;
  await page.mouse.down();
  await expect.poll(width).toBeCloseTo(32 * 0.95, 1);
  await page.mouse.up();
  await expect.poll(width).toBe(32);

  const eraser = page.getByRole("button", { name: "지우기" });
  await expect(eraser).toBeDisabled();
  expect(await style(eraser, "background-color")).toBe(await tokenColor(page, "--muted"));
  expect(await style(eraser, "color")).toBe(await tokenColor(page, "--color-mute"));

  await page.mouse.move(0, 0);
  await page.getByRole("heading", { level: 1 }).click();
  await select.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(select).toBeFocused();
  expect(await style(select, "outline-width")).toBe("2px");
  expect(await style(select, "outline-style")).toBe("solid");
  expect(await style(select, "outline-color")).toBe("rgb(59, 130, 246)");
  expect(await style(select, "outline-offset")).toBe("2px");
});

test("메뉴 선택 — 앱 상태로 선택이 옮겨 가고 주소는 그대로다", async ({ page }) => {
  const url = page.url();
  const nav = page.getByRole("navigation", { name: "프로젝트" });
  const target = nav.getByRole("button", { name: "화면 설계" });

  await expect(nav.locator('[aria-current="page"]')).toHaveText("포스터 초안");
  await target.click();
  await expect(target).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(page.getByTestId("canvas-project")).toHaveText("화면 설계");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("화면 설계");
  expect(page.url()).toBe(url);

  await expect(nav.locator('[aria-disabled="true"]')).toHaveText("보관함");
});

test("패널 — 닫기와 상단 버튼으로 여닫고 캔버스는 main 안에 남는다", async ({ page }) => {
  const canvas = page.getByTestId("canvas");
  const main = page.locator("main");

  async function canvasFits() {
    const [c, m] = await Promise.all([canvas.boundingBox(), main.boundingBox()]);
    expect(c && m).toBeTruthy();
    expect(c!.x).toBeGreaterThanOrEqual(m!.x);
    expect(c!.x + c!.width).toBeLessThanOrEqual(m!.x + m!.width);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  }

  await expect(chatPanel(page)).toBeVisible();
  await expect(main.getByTestId("canvas")).toBeVisible();
  await canvasFits();

  await page.getByRole("button", { name: "패널 닫기" }).click();
  await expect(chatPanel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "대화 패널" })).toHaveAttribute("aria-pressed", "false");
  await canvasFits();

  await page.getByRole("button", { name: "대화 패널" }).click();
  await expect(chatPanel(page)).toBeVisible();
  await canvasFits();
});

test("키보드 — 도구 줄을 Tab 으로 지나고, 팝오버를 Esc 로 닫으면 포커스가 돌아온다", async ({ page }) => {
  const select = page.getByRole("button", { name: "선택" });
  const shape = page.getByRole("button", { name: "도형" });
  const popover = page.locator('[data-slot="popover-content"]');

  await select.focus();
  await page.keyboard.press("Tab");
  await expect(shape).toBeFocused();
  await page.keyboard.press("Tab");
  // 비활성 "지우기"는 건너뛰고 다음 정지점(캔버스 작업 영역 → 패널 닫기)으로 간다.
  await expect(page.getByRole("button", { name: "지우기" })).not.toBeFocused();
  await expect(page.getByTestId("canvas-area")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "패널 닫기" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");

  await page.keyboard.press("Shift+Tab");
  await expect(shape).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(popover).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await expect(shape).toBeFocused();
});

test("입력 — 메시지 칸에 쓸 수 있고 글자가 16px 이상이다", async ({ page }) => {
  const message = page.getByRole("textbox", { name: "메시지" });
  await message.fill("캔버스 색을 바꿔 줘");
  await expect(message).toHaveValue("캔버스 색을 바꿔 줘");
  expect(Number.parseFloat(await style(message, "font-size"))).toBeGreaterThanOrEqual(16);
});

// ── 캔버스 메뉴(ContextMenu) ──────────────────────────────────────────────

function canvasMenu(page: Page) {
  return page.getByRole("menu", { name: "캔버스 메뉴" });
}

/** 열리는 애니메이션(zoom-in)이 끝난 뒤의 사각형. */
async function settledBox(locator: Locator) {
  await expect(locator).toBeVisible();
  await locator.evaluate((node) =>
    Promise.all(node.getAnimations({ subtree: true }).map((a) => a.finished)),
  );
  const box = await locator.boundingBox();
  if (!box) throw new Error("메뉴가 그려지지 않았다");
  return box;
}

/** 캔버스 안 빈 곳의 좌표 — 안내 글자 · 기존 항목과 겹치지 않는 오른쪽 아래 쪽. */
async function emptyCanvasPoint(page: Page, fx = 0.6, fy = 0.7) {
  const box = await page.getByTestId("canvas").boundingBox();
  if (!box) throw new Error("캔버스가 그려지지 않았다");
  return { x: Math.round(box.x + box.width * fx), y: Math.round(box.y + box.height * fy) };
}

test("캔버스 메뉴 — 빈 곳을 우클릭한 지점에 열리고 항목 추가 목록이 보인다", async ({ page }) => {
  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });

  const menu = canvasMenu(page);
  const box = await settledBox(menu);
  expect(Math.abs(box.x - x)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.y - y)).toBeLessThanOrEqual(1);
  await expect(menu.getByRole("menuitem")).toHaveText([
    "메모",
    "이미지",
    "영상",
    "참고 자료 불러오기…",
  ]);
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 기존 항목을 우클릭하면 다른 목록이 열린다", async ({ page }) => {
  await page.getByText("기존 항목", { exact: true }).click({ button: "right" });
  const menu = canvasMenu(page);
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem")).toHaveText(["편집", "복제", "붙여넣기", "삭제"]);
  await expect(menu.getByRole("menuitem", { name: "메모" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 오른쪽 아래 모서리에서는 안쪽으로 펼쳐지고, 명령은 처음 누른 좌표를 받는다", async ({ page }) => {
  await page.getByRole("button", { name: "패널 닫기" }).click();
  const canvas = await page.getByTestId("canvas").boundingBox();
  if (!canvas) throw new Error("캔버스가 그려지지 않았다");
  // 뷰포트 아래 끝이 캔버스 중간을 자르게 줄인다.
  const height = Math.round(canvas.y + canvas.height / 2);
  await page.setViewportSize({ width: 1280, height });
  const x = Math.round(canvas.x + canvas.width - 6);
  const y = height - 6;

  await page.mouse.click(x, y, { button: "right" });
  const menu = canvasMenu(page);
  const box = await settledBox(menu);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  expect(box.x).toBeLessThan(x);
  expect(box.y).toBeLessThan(y);

  await menu.getByRole("menuitem", { name: "메모" }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByTestId("last-command")).toHaveText("메모");
  await expect(page.getByTestId("last-point")).toHaveText(`${x}, ${y}`);
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 그룹 · 구분선 · 비활성 항목, 비활성은 실행되지 않는다", async ({ page }) => {
  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });
  let menu = canvasMenu(page);
  await expect(menu.getByRole("group")).toHaveCount(1);
  await expect(menu.getByRole("group")).toContainText("항목 추가");
  await expect(menu.getByRole("separator")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  await page.getByText("기존 항목", { exact: true }).click({ button: "right" });
  menu = canvasMenu(page);
  const paste = menu.getByRole("menuitem", { name: "붙여넣기" });
  await expect(paste).toHaveAttribute("aria-disabled", "true");
  expect(await style(paste, "color")).toBe(await tokenColor(page, "--color-mute"));

  await paste.click({ force: true });
  await expect(menu).toBeVisible();
  await expect(page.getByTestId("last-command")).toHaveText("없음");

  // 편집 → 복제 → 붙여넣기 로 옮긴 뒤 Enter.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(paste).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await expect(page.getByTestId("last-command")).toHaveText("없음");
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 키보드로 열고 실행하며, Escape 는 작업 영역으로 포커스를 돌린다", async ({ page }) => {
  const area = page.getByTestId("canvas-area");
  const menu = canvasMenu(page);

  await area.focus();
  await page.keyboard.press("Shift+F10");
  await expect(menu).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitem", { name: "메모" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(page.getByTestId("last-command")).toHaveText("메모");
  await expect(area).toBeFocused();

  await page.keyboard.press("Shift+F10");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(area).toBeFocused();

  await page.keyboard.press("Shift+F10");
  await expect(menu).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(area).toBeFocused();
  await expect(page.getByTestId("last-command")).toHaveText("메모");
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 바깥 클릭은 명령 없이 닫기만 한다", async ({ page }) => {
  const shape = page.getByRole("button", { name: "도형" });
  const shapeBox = await shape.boundingBox();
  if (!shapeBox) throw new Error("도형 버튼이 그려지지 않았다");

  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });
  await expect(canvasMenu(page)).toBeVisible();

  await page.mouse.click(shapeBox.x + shapeBox.width / 2, shapeBox.y + shapeBox.height / 2);
  await expect(canvasMenu(page)).toHaveCount(0);
  await expect(page.getByTestId("last-command")).toHaveText("없음");
  await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 두 번 클릭에 한 번만 열리고, 다시 우클릭해도 하나다", async ({ page }) => {
  const requests = page.getByTestId("menu-requests");
  await expect(requests).toHaveText("0");

  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.dblclick(x, y);
  await expect(page.getByRole("menu")).toHaveCount(1);
  await expect(requests).toHaveText("1");
  await page.waitForTimeout(700);
  await expect(page.getByRole("menu")).toHaveCount(1);
  await expect(requests).toHaveText("1");

  // 열린 채 떨어진 빈 곳을 우클릭 — 메뉴는 하나 이하(Chromium 은 새 지점으로 옮겨 간다).
  const other = await emptyCanvasPoint(page, 0.3, 0.85);
  await page.mouse.click(other.x, other.y, { button: "right" });
  await page.waitForTimeout(300);
  expect(await page.getByRole("menu").count()).toBeLessThanOrEqual(1);
  await expect(page.getByTestId("last-command")).toHaveText("없음");
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 열린 채 캔버스 바깥을 우클릭하면 기본 메뉴 없이 닫힌다", async ({ page }) => {
  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });
  await expect(canvasMenu(page)).toBeVisible();
  const prevented = page.evaluate(() => new Promise<boolean>((resolve) => {
    window.addEventListener("contextmenu", (event) => resolve(event.defaultPrevented), { once: true });
  }));
  await page.mouse.click(5, 5, { button: "right" });
  expect(await prevented).toBe(true);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByTestId("last-command")).toHaveText("없음");
  expect(problems).toEqual([]);
});

test("캔버스 메뉴 — 패널 · 항목 모양이 토큰에서 나온다", async ({ page }) => {
  const area = page.getByTestId("canvas-area");
  await area.focus();
  await page.keyboard.press("Shift+F10");
  const menu = canvasMenu(page);
  await settledBox(menu);

  expect(await style(menu, "background-color")).toBe(await tokenColor(page, "--popover"));
  expect(await style(menu, "border-radius")).toBe("12px");

  await page.keyboard.press("ArrowDown");
  const note = menu.getByRole("menuitem", { name: "메모" });
  await expect(note).toBeFocused();
  await expect.poll(() => style(note, "background-color")).toBe(await tokenColor(page, "--accent"));
  expect(problems).toEqual([]);
});
