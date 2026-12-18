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

// ── 선택 도구 모음(SelectionToolbar) ─────────────────────────────────────

function selectionToolbar(page: Page) {
  return page.getByRole("toolbar", { name: "선택 도구" });
}

function stageItem(page: Page, id: string) {
  return page.locator(`[data-canvas-item="${id}"]`);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("요소가 그려지지 않았다");
  return box;
}

/** 도구 모음 사각형이 작업대 안에 있다(±1px). */
async function expectInsideStage(page: Page) {
  const [bar, stage] = await Promise.all([
    boxOf(selectionToolbar(page)),
    boxOf(page.getByTestId("stage")),
  ]);
  expect(bar.x).toBeGreaterThanOrEqual(stage.x - 1);
  expect(bar.y).toBeGreaterThanOrEqual(stage.y - 1);
  expect(bar.x + bar.width).toBeLessThanOrEqual(stage.x + stage.width + 1);
  expect(bar.y + bar.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
}

/** 도구 모음이 항목 위(가로 중심이 같고 아래 끝이 항목 위 끝보다 위)에 있다. */
async function expectAbove(page: Page, id: string) {
  const bar = selectionToolbar(page);
  await expect(bar).toHaveAttribute("data-side", "top");
  await expect
    .poll(async () => {
      const [b, item] = await Promise.all([boxOf(bar), boxOf(stageItem(page, id))]);
      return Math.abs(b.x + b.width / 2 - (item.x + item.width / 2)) <= 1 && b.y + b.height <= item.y;
    })
    .toBe(true);
}

/** 작업대 아래쪽의 빈 곳. */
async function emptyStagePoint(page: Page) {
  const stage = await boxOf(page.getByTestId("stage"));
  return { x: Math.round(stage.x + 16), y: Math.round(stage.y + stage.height - 16) };
}

const STORYBOARD_COMMANDS = ["크게 보기", "컷 분리", "내보내기", "잠금", "삭제"];

test("선택 도구 — 고른 항목 위에 뜨고 이동 · 확대 · 창 크기를 따라가며, 해제하면 사라진다", async ({ page }) => {
  const bar = selectionToolbar(page);
  await expect(bar).toHaveCount(0);

  await stageItem(page, "storyboard").click();
  await expect(page.getByTestId("selection")).toHaveText("스토리보드 3×3");
  await expect(bar.getByRole("button")).toHaveText(["크게 보기", "컷 분리", "더 보기", "삭제"]);
  await expectAbove(page, "storyboard");
  await expectInsideStage(page);

  // 캔버스를 위로 옮겨 위 자리가 없어지면 아래로 뒤집힌다.
  const area = page.getByTestId("canvas-area");
  await expect(area).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("pan")).toHaveText("0, -120");
  await expect(bar).toHaveAttribute("data-side", "bottom");
  const [below, item] = await Promise.all([boxOf(bar), boxOf(stageItem(page, "storyboard"))]);
  expect(below.y).toBeGreaterThanOrEqual(item.y + item.height);
  await expectInsideStage(page);

  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("pan")).toHaveText("0, 0");
  await expectAbove(page, "storyboard");

  await page.getByRole("button", { name: "확대" }).click();
  await expect(page.getByTestId("zoom")).toHaveText("125%");
  await expectAbove(page, "storyboard");

  // 작업대가 좁아지면 도구 모음은 안쪽으로 밀린다 — 여전히 항목 위이고 항목 가운데를 덮는다.
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(bar).toHaveAttribute("data-side", "top");
  await expect
    .poll(async () => {
      const [b, it] = await Promise.all([boxOf(bar), boxOf(stageItem(page, "storyboard"))]);
      const center = it.x + it.width / 2;
      return b.x <= center && center <= b.x + b.width && b.y + b.height <= it.y;
    })
    .toBe(true);
  await expectInsideStage(page);

  const empty = await emptyStagePoint(page);
  await page.mouse.click(empty.x, empty.y);
  await expect(bar).toHaveCount(0);
  await expect(page.getByTestId("selection")).toHaveText("없음");
  expect(problems).toEqual([]);
});

test("선택 도구 — 항목 종류마다 명령이 바뀐다", async ({ page }) => {
  const bar = selectionToolbar(page);
  await stageItem(page, "video").click();
  await expect(bar.getByRole("button", { name: "첫 프레임" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "마지막 프레임" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "컷 분리" })).toHaveCount(0);

  await stageItem(page, "image").click();
  await expect(bar.getByRole("button", { name: "생성" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "첫 프레임" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("선택 도구 — 빈 곳을 끌어 캔버스를 옮기면 다시 고른 항목의 새 위치에 뜬다", async ({ page }) => {
  await stageItem(page, "storyboard").click();
  const before = await boxOf(stageItem(page, "storyboard"));

  const start = await emptyStagePoint(page);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 30, start.y - 40, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId("pan")).toHaveText("30, -40");
  await expect(selectionToolbar(page)).toHaveCount(0);

  await stageItem(page, "storyboard").click();
  const after = await boxOf(stageItem(page, "storyboard"));
  expect(after.x - before.x).toBeCloseTo(30, 0);
  expect(after.y - before.y).toBeCloseTo(-40, 0);
  await expectAbove(page, "storyboard");
  expect(problems).toEqual([]);
});

test("선택 도구 — 좁은 작업 영역에서는 넘치는 명령이 더 보기 메뉴로 가고 키보드로 모두 닿는다", async ({ page }) => {
  const bar = selectionToolbar(page);
  await page.setViewportSize({ width: 900, height: 900 });
  await stageItem(page, "storyboard").click();
  await expectInsideStage(page);

  const more = bar.getByRole("button", { name: "더 보기" });
  await expect(more).toBeVisible();
  await expect(bar.getByRole("button", { name: "삭제" })).toBeVisible();
  const inBar = (await bar.getByRole("button").allTextContents()).map((t) => t.trim());
  expect(inBar.length).toBeLessThan(4);

  await page.keyboard.press("Alt+F10");
  await page.keyboard.press("Home");
  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  const menu = page.locator('[data-slot="selection-toolbar-menu"]');
  await expect(menu).toBeVisible();
  const inMenu = (await menu.getByRole("menuitem").allTextContents()).map((t) => t.trim());
  expect(inMenu).toEqual(expect.arrayContaining(["내보내기", "잠금"]));
  expect(
    [...inBar.filter((name) => name !== "더 보기"), ...inMenu].sort(),
  ).toEqual([...STORYBOARD_COMMANDS].sort());

  await page.keyboard.press("ArrowDown");
  const focused = (await menu.locator('[role="menuitem"]:focus').textContent())?.trim();
  expect(focused).toBeTruthy();
  expect(focused).not.toBe("잠금");
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(page.getByTestId("tool-command")).toHaveText(`${focused} → 스토리보드 3×3 · 1회`);
  expect(problems).toEqual([]);
});

test("선택 도구 — 도구를 눌러도 선택 · 이동 · 포커스가 그대로고 명령은 한 번씩만 실행된다", async ({ page }) => {
  const bar = selectionToolbar(page);
  const area = page.getByTestId("canvas-area");
  const command = page.getByTestId("tool-command");
  await stageItem(page, "storyboard").click();
  await expect(bar).toBeVisible();

  const presses = await page.getByTestId("canvas-presses").textContent();
  const pan = await page.getByTestId("pan").textContent();
  const requests = await page.getByTestId("menu-requests").textContent();
  async function expectCanvasUntouched() {
    await expect(page.getByTestId("selection")).toHaveText("스토리보드 3×3");
    await expect(page.getByTestId("canvas-presses")).toHaveText(presses!);
    await expect(page.getByTestId("pan")).toHaveText(pan!);
    await expect(page.getByTestId("menu-requests")).toHaveText(requests!);
  }

  const split = bar.getByRole("button", { name: "컷 분리" });
  await split.click();
  await expect(command).toHaveText("컷 분리 → 스토리보드 3×3 · 1회");
  await expectCanvasUntouched();
  await expect(area).toBeFocused();

  // 버튼 위에서 누른 채 끌어도 캔버스가 움직이지 않는다.
  const view = await boxOf(bar.getByRole("button", { name: "크게 보기" }));
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2);
  await page.mouse.down();
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2 + 60, { steps: 6 });
  await page.mouse.up();
  await expectCanvasUntouched();

  // 두 번 클릭 — 정확히 두 번 실행되고 캔버스 메뉴가 열리지 않는다.
  const splitBox = await boxOf(split);
  await page.mouse.dblclick(splitBox.x + splitBox.width / 2, splitBox.y + splitBox.height / 2);
  await expect(command).toHaveText("컷 분리 → 스토리보드 3×3 · 3회");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expectCanvasUntouched();

  // 우클릭 — 브라우저 기본 메뉴 · 캔버스 메뉴 없이 아무 일도 없다.
  const prevented = page.evaluate(() => new Promise<boolean>((resolve) => {
    window.addEventListener("contextmenu", (event) => resolve(event.defaultPrevented), { once: true, capture: true });
  }));
  await page.mouse.click(splitBox.x + splitBox.width / 2, splitBox.y + splitBox.height / 2, { button: "right" });
  await page.waitForTimeout(200);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(command).toHaveText("컷 분리 → 스토리보드 3×3 · 3회");
  await expectCanvasUntouched();
  // 캡처 단계 리스너는 전파 차단 전에 불린다 — 기본 동작은 루트에서 막힌다.
  await prevented;
  expect(
    await page.evaluate(() => {
      const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      document.querySelector('[data-slot="selection-toolbar-button"]')!.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(true);

  // 더 보기를 마우스로 열어 고르면 한 번만 실행된다.
  const more = bar.getByRole("button", { name: "더 보기" });
  await more.click();
  const menu = page.locator('[data-slot="selection-toolbar-menu"]');
  await menu.getByRole("menuitem", { name: "내보내기" }).click();
  await expect(menu).toHaveCount(0);
  await expect(command).toHaveText("내보내기 → 스토리보드 3×3 · 1회");
  await page.waitForTimeout(200);
  await expect(command).toHaveText("내보내기 → 스토리보드 3×3 · 1회");
  await expectCanvasUntouched();

  // 메뉴를 연 채 캔버스 빈 곳을 누르면 메뉴만 닫힌다.
  await more.click();
  await expect(menu).toBeVisible();
  const empty = await emptyStagePoint(page);
  await page.mouse.click(empty.x, empty.y);
  await expect(menu).toHaveCount(0);
  await expect(page.getByTestId("selection")).toHaveText("스토리보드 3×3");
  await expect(bar).toBeVisible();
  expect(problems).toEqual([]);
});

test("선택 도구 — 이름 · 비활성 구분, Alt+F10 으로 들어가 방향키 · Home · End 로 옮기고 Escape 로 돌아온다", async ({ page }) => {
  const bar = selectionToolbar(page);
  const area = page.getByTestId("canvas-area");
  const command = page.getByTestId("tool-command");
  await stageItem(page, "video").click();

  const names = ["재생", "첫 프레임", "마지막 프레임", "편집", "삭제"];
  for (const name of names) await expect(bar.getByRole("button", { name })).toBeVisible();
  const edit = bar.getByRole("button", { name: "편집" });
  await expect(edit).toHaveAttribute("aria-disabled", "true");
  await expect(edit).not.toHaveAttribute("disabled", /.*/);
  expect(await style(edit, "color")).toBe(await tokenColor(page, "--color-mute"));
  await expect(bar).toHaveAttribute("aria-keyshortcuts", "Alt+F10");

  await expect(area).toBeFocused();
  await page.keyboard.press("Alt+F10");
  await expect(bar.getByRole("button", { name: "재생" })).toBeFocused();
  for (const name of names.slice(1)) {
    await page.keyboard.press("ArrowRight");
    await expect(bar.getByRole("button", { name })).toBeFocused();
  }
  await page.keyboard.press("ArrowRight");
  await expect(bar.getByRole("button", { name: "재생" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(bar.getByRole("button", { name: "삭제" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(bar.getByRole("button", { name: "재생" })).toBeFocused();

  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect(edit).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press(" ");
  await expect(command).toHaveText("없음");

  await page.keyboard.press("Escape");
  await expect(area).toBeFocused();
  await expect(bar).toBeVisible();

  await page.keyboard.press("Alt+F10");
  await page.keyboard.press("End");
  await expect(bar.getByRole("button", { name: "삭제" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(bar).toHaveCount(0);
  await expect(command).toHaveText("삭제 → 영상 클립 · 1회");
  await expect(area).toBeFocused();
  expect(problems).toEqual([]);
});

test("선택 도구 — 패널 · 버튼 모양이 토큰에서 나온다", async ({ page }) => {
  const bar = selectionToolbar(page);
  await stageItem(page, "storyboard").click();
  await expect(bar).toBeVisible();

  expect(await style(bar, "background-color")).toBe(await tokenColor(page, "--popover"));
  expect(await style(bar, "border-radius")).toBe("12px");

  const split = bar.getByRole("button", { name: "컷 분리" });
  expect((await boxOf(split)).height).toBe(32);
  expect(await style(split, "border-radius")).toBe("8px");

  await page.keyboard.press("Alt+F10");
  const first = bar.getByRole("button", { name: "크게 보기" });
  await expect(first).toBeFocused();
  expect(await style(first, "outline-width")).toBe("2px");
  expect(await style(first, "outline-style")).toBe("solid");
  // transition-colors 가 outline 색도 옮기므로 끝난 값을 기다린다.
  await expect.poll(() => style(first, "outline-color")).toBe("rgb(59, 130, 246)");
  expect(problems).toEqual([]);
});
