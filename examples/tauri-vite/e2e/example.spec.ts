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
  await page.goto("/canvas.html");
  await page.evaluate(() => document.fonts.ready);
});

function chatPanel(page: Page) {
  return page.locator('aside[aria-labelledby="chat-title"]');
}

function sidebar(page: Page) {
  return page.locator('[data-slot="sidebar-inner"]');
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

/** 글자를 실제로 그린 글꼴(CDP). computed font-family 는 후보 목록일 뿐이다. */
async function renderedFonts(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    return fonts.map((font) => ({ family: font.familyName.split(" ")[0], custom: font.isCustomFont, glyphs: font.glyphCount }));
  } finally {
    await cdp.detach();
  }
}

test("서체 — Inter(본문) · Pretendard(한글 문서의 제목) · Nunito(영문 범위의 제목)가 self-host 로 실린다", async ({ page }) => {
  const nunitoFiles = () =>
    page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => /nunito/i.test(name)));
  const plant = (name: string, lang: string | null, text: string) =>
    page.evaluate(
      ([probe, value, content]) => {
        const node = document.createElement("p");
        node.dataset.headingProbe = probe!;
        if (value !== null) node.lang = value;
        node.className = "font-heading text-2xl font-semibold";
        node.textContent = content;
        document.body.append(node);
      },
      [name, lang, text] as const,
    );

  const fonts = await page.evaluate(() => ({
    inter: document.fonts.check('16px "Inter Variable"'),
    loaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
  }));
  expect(fonts.inter).toBe(true);
  expect(fonts.loaded.map((family) => family.replaceAll('"', ""))).toContain("Pretendard Variable");
  expect(await style(page.locator("body"), "font-family")).toMatch(/^"?Inter Variable"?,/);

  // 한글 문서(<html lang="ko">) — 제목은 Pretendard 가 먼저이고 영문 · 숫자 · 한글을 한 글꼴이 그린다.
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  const title = await style(page.getByRole("heading", { level: 1 }), "font-family");
  expect(title).toMatch(/^"?Pretendard Variable"?,/);
  expect(title).not.toContain("Nunito");
  await plant("ko", null, "Claude Code 연결 2026");
  await expect.poll(() => renderedFonts(page, '[data-heading-probe="ko"]')).toEqual([{ family: "Pretendard", custom: true, glyphs: 19 }]);
  // 한글 화면만으로는 Nunito 파일을 내려받지 않는다.
  expect(await nunitoFiles()).toEqual([]);

  // 영문 범위 — Nunito 가 self-host 파일에서 실려 실제로 그린다.
  await plant("en", "en", "Choose your AI 2026");
  expect(await style(page.locator('[data-heading-probe="en"]'), "font-family")).toMatch(/^"?Nunito"?,/);
  await expect.poll(() => renderedFonts(page, '[data-heading-probe="en"]')).toEqual([{ family: "Nunito", custom: true, glyphs: 19 }]);
  expect(await page.evaluate(() => document.fonts.check('600 24px "Nunito"'))).toBe(true);
  const files = await nunitoFiles();
  expect(files.length).toBeGreaterThan(0);
  expect(files.filter((url) => !url.startsWith(new URL(page.url()).origin))).toEqual([]);
  expect(problems).toEqual([]);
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

test("옆 메뉴 — 상단 띠 아래에서 창 바닥까지 놓이고, 개수는 버튼 이름에 섞이지 않는다", async ({ page }) => {
  const box = (await sidebar(page).boundingBox())!;
  expect(box.x).toBe(0);
  expect(box.y).toBe(56);
  expect(box.y + box.height).toBe(page.viewportSize()!.height);

  const nav = page.getByRole("navigation", { name: "프로젝트" });
  await expect(nav.locator('[data-slot="sidebar-menu-badge"]')).toHaveText(["3", "12", "0"]);
  await expect(nav.getByRole("button", { name: "포스터 초안", exact: true })).toBeVisible();
});

test("옆 메뉴 — 상단 버튼과 Ctrl+B 로 접고 펴면 작업 영역이 넓어졌다 돌아온다", async ({ page }) => {
  const shell = page.locator('[data-slot="sidebar"]');
  const left = () => page.locator("main").evaluate((node) => node.getBoundingClientRect().left);
  await expect(shell).toHaveAttribute("data-state", "expanded");
  await expect.poll(left).toBe(240);

  await page.getByRole("button", { name: "사이드바 열기·닫기" }).click();
  await expect(shell).toHaveAttribute("data-state", "collapsed");
  await expect.poll(left).toBe(0);

  await page.keyboard.press("Control+b");
  await expect(shell).toHaveAttribute("data-state", "expanded");
  await expect.poll(left).toBe(240);
});

test("옆 메뉴 — 접으면 포커스가 상단 버튼으로 옮겨 가고, Tab 은 화면 밖의 메뉴를 건너뛴다", async ({ page }) => {
  const toggle = page.getByRole("button", { name: "사이드바 열기·닫기" });
  const chat = page.getByRole("button", { name: "대화 패널" });

  await page.getByRole("button", { name: "화면 설계" }).focus();
  await page.keyboard.press("Control+b");
  await expect(toggle).toBeFocused();
  await expect(sidebar(page).locator('[data-slot="sidebar-menu-button"]').first()).toHaveCSS("visibility", "hidden");
  await expect(page.getByRole("navigation", { name: "프로젝트" })).toHaveCount(0);

  await chat.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "선택", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(chat).toBeFocused();

  await page.keyboard.press("Control+b");
  await expect(page.getByRole("button", { name: "포스터 초안" })).toBeVisible();
  await expect(chat).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "포스터 초안" })).toBeFocused();
});

test.describe("옆 메뉴 — 768px 보다 좁은 창", () => {
  test.use({ viewport: { width: 600, height: 900 } });

  test("서랍으로 열리고, 프로젝트를 고르면 닫히며 연 버튼으로 포커스가 돌아온다", async ({ page }) => {
    const toggle = page.getByRole("button", { name: "사이드바 열기·닫기" });
    const drawer = page.getByRole("dialog", { name: "사이드바" });
    await expect(page.locator('[data-slot="sidebar-container"]')).toHaveCount(0);
    expect((await page.locator("main").boundingBox())!.x).toBe(0);

    await toggle.click();
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("data-mobile", "true");
    await expect(drawer.locator('[data-slot="sidebar-menu-badge"]')).toHaveText(["3", "12", "0"]);

    const archive = drawer.getByRole("button", { name: "보관함" });
    await expect(archive).toBeDisabled();
    await archive.click({ force: true });
    await expect(drawer).toBeVisible();

    await drawer.getByRole("button", { name: "화면 설계" }).click();
    await expect(drawer).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("화면 설계");
    await expect(toggle).toBeFocused();

    await toggle.click();
    await expect(drawer.locator('[aria-current="page"]')).toHaveText("화면 설계");
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  });
});

for (const width of [768, 849]) {
  test.describe(`옆 메뉴 — ${width}px 창`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("작업 영역 옆에 놓이고, 상단 버튼은 서랍 대신 접는다", async ({ page }) => {
      const container = page.locator('[data-slot="sidebar-container"]');
      const main = page.locator("main");
      const left = () => main.evaluate((node) => node.getBoundingClientRect().left);

      const menuBox = (await container.boundingBox())!;
      expect([menuBox.x, menuBox.y, menuBox.width]).toEqual([0, 56, 240]);
      const mainBox = (await main.boundingBox())!;
      expect([mainBox.x, mainBox.x + mainBox.width]).toEqual([240, width]);

      const canvas = (await page.getByTestId("canvas").boundingBox())!;
      const chat = (await chatPanel(page).boundingBox())!;
      for (const box of [canvas, chat]) {
        expect(box.x).toBeGreaterThanOrEqual(mainBox.x);
        expect(box.x + box.width).toBeLessThanOrEqual(mainBox.x + mainBox.width);
      }
      expect(chat.y).toBeGreaterThanOrEqual(canvas.y + canvas.height);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBe(0);

      await page.getByRole("button", { name: "사이드바 열기·닫기" }).click();
      await expect.poll(left).toBe(0);
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await page.setViewportSize({ width: 767, height: 900 });
      await expect(container).toHaveCount(0);
    });
  });
}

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

  // 영상 길이를 알아야 탐색 막대가 활성(Tab 정지점)이 된다.
  await expect(videoPlayer(page).locator('[data-slot="video-player-time"]')).toHaveText("00:00 / 00:15");

  await select.focus();
  await page.keyboard.press("Tab");
  await expect(shape).toBeFocused();
  await page.keyboard.press("Tab");
  // 비활성 "지우기"는 건너뛰고 다음 정지점(캔버스 작업 영역 → 영상 플레이어 → 스토리보드 컷 → 패널 닫기)으로 간다.
  await expect(page.getByRole("button", { name: "지우기" })).not.toBeFocused();
  await expect(page.getByTestId("canvas-area")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(videoPlayer(page).getByRole("button", { name: "재생" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(videoPlayer(page).getByRole("slider", { name: "재생 위치" })).toBeFocused();
  for (const name of ["컷 01", "컷 02", "컷 03"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name, exact: true })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "패널 닫기" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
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

// 클릭 전에 리스너 등록을 끝낸다. 전파를 막는 도구는 캡처 때 이벤트를 받아
// 실제 클릭 처리가 끝난 뒤 기본 메뉴가 차단됐는지 읽는다.
async function expectBlockedContextMenu(page: Page, x: number, y: number, capture = false) {
  const observed = await page.evaluateHandle((capture) => {
    const result: { event?: MouseEvent } = {};
    window.addEventListener("contextmenu", (event) => { result.event = event; }, { once: true, capture });
    return result;
  }, capture);
  try {
    await page.mouse.click(x, y, { button: "right" });
    await expect.poll(() => observed.evaluate(({ event }) => event?.defaultPrevented)).toBe(true);
  } finally {
    await observed.dispose();
  }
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
  const other = await emptyCanvasPoint(page, 0.9, 0.6);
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
  await expectBlockedContextMenu(page, 5, 5);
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
  await expectBlockedContextMenu(page, splitBox.x + splitBox.width / 2, splitBox.y + splitBox.height / 2, true);
  await page.waitForTimeout(200);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(command).toHaveText("컷 분리 → 스토리보드 3×3 · 3회");
  await expectCanvasUntouched();
  // 직접 전달한 이벤트에서도 기본 동작을 막는다.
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

// ── 영상 플레이어(VideoPlayer) ───────────────────────────────────────────

/** 작업대 왼쪽 아래의 플레이어. 도구 모음의 "재생" 버튼과 이름이 같으므로 이 안에서 찾는다. */
function videoPlayer(page: Page) {
  return page.getByRole("group", { name: "영상 클립 미리보기" });
}

function playerParts(page: Page) {
  const root = videoPlayer(page);
  return {
    root,
    video: root.locator("video"),
    controls: root.locator('[data-slot="video-player-controls"]'),
    toggle: root.locator('[data-slot="video-player-toggle"]'),
    seek: root.getByRole("slider", { name: "재생 위치" }),
    track: root.locator('[data-slot="slider-track"]'),
    thumb: root.locator('[data-slot="slider-thumb"]'),
    time: root.locator('[data-slot="video-player-time"]'),
  };
}

/** 실제 영상 요소의 상태. */
async function mediaState(page: Page) {
  return playerParts(page).video.evaluate((node) => {
    const video = node as HTMLVideoElement;
    return { paused: video.paused, ended: video.ended, currentTime: video.currentTime, duration: video.duration };
  });
}

/** floor(초) → mm:ss — 컴포넌트와 따로 계산해 화면 글자와 맞춰 본다. */
function mmss(seconds: number) {
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** 캔버스가 받은 것 — 누름 수 · 이동 · 메뉴 요청 · 선택. */
async function canvasState(page: Page) {
  return Promise.all(
    ["canvas-presses", "pan", "menu-requests", "selection"].map((id) => page.getByTestId(id).textContent()),
  );
}

/** 탐색 막대 트랙의 비율 지점(세로 가운데). */
async function trackPoint(page: Page, fraction: number) {
  const box = await boxOf(playerParts(page).track);
  return { x: box.x + box.width * fraction, y: box.y + box.height / 2 };
}

async function center(locator: Locator) {
  const box = await boxOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** 플레이어 밖이면서 다른 처리기가 없는 곳 — 제목 글자 위. */
async function outsidePlayer(page: Page) {
  return center(page.getByRole("heading", { level: 1 }));
}

test("영상 — 15초 클립을 3초에서 멈추고 10초로 옮겨 이어 재생한다", async ({ page }) => {
  const { root, toggle, time } = playerParts(page);
  await expect(time).toHaveText("00:00 / 00:15");

  await root.getByRole("button", { name: "재생" }).click();
  await expect(toggle).toHaveAccessibleName("일시정지");
  expect((await mediaState(page)).paused).toBe(false);

  await expect(time).toHaveText("00:03 / 00:15", { timeout: 6000 });
  await root.getByRole("button", { name: "일시정지" }).click();
  await expect(toggle).toHaveAccessibleName("재생");
  const paused = await mediaState(page);
  expect(paused.paused).toBe(true);
  await expect(time).toHaveText(`${mmss(paused.currentTime)} / 00:15`);
  await expect(time).toHaveText("00:03 / 00:15");

  const ten = await trackPoint(page, 10 / 15);
  await page.mouse.click(ten.x, ten.y);
  await expect(time).toHaveText("00:10 / 00:15");
  const sought = await mediaState(page);
  expect(sought.currentTime).toBe(10);
  expect(sought.paused).toBe(true);

  await toggle.click();
  await expect(toggle).toHaveAccessibleName("일시정지");
  await expect.poll(async () => (await mediaState(page)).currentTime, { timeout: 5000 }).toBeGreaterThan(10.5);
  await expect(time).toHaveText(/^00:1[01] \/ 00:15$/);
  expect(problems).toEqual([]);
});

test("영상 — 끝나면 다시 재생으로 바뀌고 누르면 처음부터 재생된다", async ({ page }) => {
  const { root, toggle, seek, time } = playerParts(page);
  await expect(time).toHaveText("00:00 / 00:15");

  await seek.focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 13; i += 1) await page.keyboard.press("ArrowRight");
  await expect(time).toHaveText("00:13 / 00:15");

  await toggle.click();
  await expect.poll(async () => (await mediaState(page)).ended, { timeout: 6000 }).toBe(true);
  await expect(time).toHaveText("00:15 / 00:15");
  await expect(toggle).toHaveAccessibleName("다시 재생");
  await expect(root).toHaveAttribute("data-playback", "ended");

  await toggle.click();
  await expect
    .poll(async () => {
      const state = await mediaState(page);
      return !state.paused && state.currentTime < 3;
    })
    .toBe(true);
  await expect(toggle).toHaveAccessibleName("일시정지");

  // 멈춘 채 End 로 끝에 두어도(ended 가 false 여도) 끝남이다.
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("재생");
  await seek.focus();
  await page.keyboard.press("End");
  await expect(time).toHaveText("00:15 / 00:15");
  await expect(toggle).toHaveAccessibleName("다시 재생");
  expect(problems).toEqual([]);
});

test("영상 — 이름 · 키보드로 조작하고, 컨트롤 줄을 다뤄도 캔버스는 그대로다", async ({ page }) => {
  const { root, video, controls, toggle, seek, thumb, time } = playerParts(page);
  await expect(time).toHaveText("00:00 / 00:15");
  const play = root.getByRole("button", { name: "재생" });
  await expect(play).toBeVisible();
  await expect(seek).toBeEnabled();
  const before = await canvasState(page);

  // 버튼 — Space 로 재생, Enter 로 멈춤.
  await play.focus();
  await page.keyboard.press(" ");
  await expect.poll(async () => (await mediaState(page)).paused).toBe(false);
  await expect(toggle).toHaveAccessibleName("일시정지");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await mediaState(page)).paused).toBe(true);
  await expect(toggle).toHaveAccessibleName("재생");

  // 탐색 막대 — Home · → 1초 · PageUp 5초 · Shift+← 5초 · End.
  await seek.focus();
  await page.keyboard.press("Home");
  await expect(time).toHaveText("00:00 / 00:15");
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight");
  await expect(time).toHaveText("00:03 / 00:15");
  await expect(seek).toHaveAttribute("aria-valuetext", "00:03 / 00:15");
  await page.keyboard.press("PageUp");
  await expect(time).toHaveText("00:08 / 00:15");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(time).toHaveText("00:03 / 00:15");
  await page.keyboard.press("End");
  await expect(time).toHaveText("00:15 / 00:15");
  await page.keyboard.press("Home");
  expect(await canvasState(page)).toEqual(before);

  // 포인터 — 버튼 클릭, 트랙 클릭, 썸 끌기, 버튼 두 번 클릭, 우클릭.
  await toggle.click();
  await toggle.click();
  const third = await trackPoint(page, 1 / 3);
  await page.mouse.click(third.x, third.y);
  await expect(time).toHaveText("00:05 / 00:15");
  const from = await center(thumb);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y, { steps: 6 });
  await page.mouse.up();
  await toggle.dblclick();
  await controls.click({ button: "right", position: { x: 4, y: 4 } });
  await expect(page.getByRole("menu")).toHaveCount(0);
  await seek.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  expect(await canvasState(page)).toEqual(before);

  // 영상 면의 누름은 캔버스가 받는다.
  const face = await boxOf(video);
  await page.mouse.click(face.x + face.width / 2, face.y + 24);
  await expect(page.getByTestId("canvas-presses")).toHaveText(String(Number(before[0]) + 1));
  expect(problems).toEqual([]);
});

test("영상 — 컨트롤은 멈춤 · 포커스 · 포인터 · 누름 동안 보이고, 재생 중 밖에 있으면 숨는다", async ({ page }) => {
  const { root, controls, toggle, seek, thumb, time } = playerParts(page);
  const area = page.getByTestId("canvas-area");
  await expect(time).toHaveText("00:00 / 00:15");
  await expect(root).toHaveAttribute("data-controls", "visible");
  await expect(toggle).toBeVisible();
  await expect(seek).toBeVisible();

  // 재생 — 마우스로 누른 버튼에 포커스가 남아 포인터가 나가도 보인다.
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("일시정지");
  const outside = await outsidePlayer(page);
  await page.mouse.move(outside.x, outside.y);
  await expect(root).toHaveAttribute("data-controls", "visible");

  // 작업대 빈 곳을 누르면 포커스가 캔버스로 가고 숨는다.
  const empty = await emptyStagePoint(page);
  await page.mouse.click(empty.x, empty.y);
  await expect(area).toBeFocused();
  await expect(root).toHaveAttribute("data-controls", "hidden");
  await expect.poll(() => style(controls, "opacity")).toBe("0");

  // 포인터를 올리면 보이고, 나가면 숨는다.
  const face = await center(root);
  await page.mouse.move(face.x, face.y - 24);
  await expect(root).toHaveAttribute("data-controls", "visible");
  await expect.poll(() => style(controls, "opacity")).toBe("1");
  await page.mouse.move(outside.x, outside.y);
  await expect(root).toHaveAttribute("data-controls", "hidden");

  // 캔버스에서 Tab — 숨은 버튼에 닿고 닿으면 보인다.
  await area.focus();
  await page.keyboard.press("Tab");
  await expect(root.getByRole("button", { name: "일시정지" })).toBeFocused();
  await expect(root).toHaveAttribute("data-controls", "visible");

  // 썸을 누른 채 플레이어 밖으로 끌어도 보인다. 놓은 뒤에는 포커스가 탐색 막대라 보인다.
  await area.focus();
  await expect(root).toHaveAttribute("data-controls", "hidden");
  const grip = await center(thumb);
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x, grip.y + 150, { steps: 5 });
  await expect(root).toHaveAttribute("data-controls", "visible");
  await page.mouse.up();
  await expect(seek).toBeFocused();
  await expect(root).toHaveAttribute("data-controls", "visible");
  expect((await mediaState(page)).ended).toBe(false);
  expect(problems).toEqual([]);
});

test("영상 — 면 · 컨트롤 줄 · 버튼 모양이 토큰에서 나온다", async ({ page }) => {
  const { root, controls, toggle, time } = playerParts(page);
  await expect(time).toHaveText("00:00 / 00:15");

  expect(await style(root, "border-radius")).toBe("12px");
  expect(await style(controls, "background-color")).toBe(await tokenColor(page, "--popover"));
  expect(await style(controls, "border-radius")).toBe("12px");
  const box = await boxOf(toggle);
  expect(box.width).toBe(32);
  expect(box.height).toBe(32);
  expect(await style(toggle, "border-radius")).toBe("8px");

  await page.getByTestId("canvas-area").focus();
  await page.keyboard.press("Tab");
  await expect(toggle).toBeFocused();
  expect(await style(toggle, "outline-width")).toBe("2px");
  expect(await style(toggle, "outline-style")).toBe("solid");
  await expect.poll(() => style(toggle, "outline-color")).toBe("rgb(59, 130, 246)");
  expect(problems).toEqual([]);
});

// ── 투어(GuidedTour) ─────────────────────────────────────────────────────

function tour(page: Page) {
  return page.getByRole("dialog");
}

function tourParts(page: Page) {
  const card = tour(page);
  return {
    card,
    progress: card.locator('[data-slot="guided-tour-progress"] [aria-hidden="true"]'),
    task: card.locator('[data-slot="guided-tour-task"]'),
    skip: card.locator('[data-slot="guided-tour-skip"]'),
    previous: card.locator('[data-slot="guided-tour-previous"]'),
    next: card.locator('[data-slot="guided-tour-next"]'),
    missing: card.locator('[data-slot="guided-tour-missing"]'),
    dims: page.locator('[data-slot="guided-tour-dim"]'),
    status: page.locator('[data-slot="guided-tour-status"]'),
  };
}

/** 어두운 띠 넷에서 되짚은 밝은 구멍(위 띠 높이 · 왼쪽 띠 폭 · 오른쪽 띠 x · 아래 띠 y). */
async function holeOf(page: Page) {
  return page.evaluate(() => {
    const edge = (name: string) =>
      document.querySelector(`[data-slot="guided-tour-dim"][data-edge="${name}"]`)!.getBoundingClientRect();
    const [top, right, bottom, left] = ["top", "right", "bottom", "left"].map(edge);
    return { x: left.width, y: top.height, width: right.x - left.width, height: bottom.y - top.height };
  });
}

/** 구멍이 대상 사각형 ± 8px 와 같아질 때까지(±1px) 기다린다. */
async function expectHole(page: Page, locator: Locator) {
  await expect
    .poll(async () => {
      const [hole, box] = await Promise.all([holeOf(page), boxOf(locator)]);
      return (
        Math.abs(hole.x - (box.x - 8)) <= 1 &&
        Math.abs(hole.y - (box.y - 8)) <= 1 &&
        Math.abs(hole.width - (box.width + 16)) <= 1 &&
        Math.abs(hole.height - (box.height + 16)) <= 1
      );
    })
    .toBe(true);
}

/** aria-disabled 버튼은 Playwright click 이 기다리기만 하므로 실제 마우스 좌표로 누른다. */
async function mouseClick(page: Page, locator: Locator) {
  const point = await center(locator);
  await page.mouse.click(point.x, point.y);
}

async function expectInsideViewport(page: Page, locator: Locator) {
  const box = await boxOf(locator);
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

test("투어 — 단계마다 대상 · 제목 · 설명 · 진행을 보이고 어두운 층 너머로 대상이 눌린다", async ({ page }) => {
  const { card, progress, next, dims } = tourParts(page);
  await expect(card).toHaveCount(0);

  await page.getByRole("button", { name: "투어 시작" }).click();
  await expect(card).toHaveAccessibleName("항목을 추가해 보세요");
  await expect(card).toHaveAccessibleDescription("캔버스 빈 곳을 우클릭하면 항목 추가 메뉴가 열립니다.");
  await expect(progress).toHaveText("1 / 3");
  await expectHole(page, page.getByTestId("canvas-area"));
  await expect(dims).toHaveCount(4);
  for (const dim of await dims.all()) expect(await style(dim, "pointer-events")).toBe("none");

  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });
  const menu = canvasMenu(page);
  await expect(menu.getByRole("menuitem")).toHaveText(["메모", "이미지", "영상", "참고 자료 불러오기…"]);
  await expect(card).toBeVisible();
  await menu.getByRole("menuitem", { name: "메모" }).click();
  await expect(page.getByTestId("last-command")).toHaveText("메모");

  await next.click();
  await expect(progress).toHaveText("2 / 3");
  await expect(card).toHaveAccessibleName("컷을 선택해 보세요");
  await expectHole(page, page.getByTestId("storyboard-cuts"));
  await page.getByRole("button", { name: "컷 02", exact: true }).click();
  await expect(page.getByTestId("selection")).toHaveText("컷 02");

  await next.click();
  await expect(progress).toHaveText("3 / 3");
  await expect(card).toHaveAccessibleName("도구를 확인하세요");
  await expectHole(page, selectionToolbar(page));

  // 어두운 곳(상단 띠)의 버튼도 그대로 눌린다.
  await page.getByRole("button", { name: "대화 패널" }).click();
  await expect(chatPanel(page)).toHaveCount(0);
  await expect(card).toBeVisible();
  expect(problems).toEqual([]);
});

test("투어 — 직접 해보는 단계는 앱이 완료를 알릴 때까지 다음이 잠기고, 완료는 글자와 표식이 바뀐다", async ({ page }) => {
  const { card, progress, task, next } = tourParts(page);
  await page.getByRole("button", { name: "투어 시작" }).click();

  await expect(task).toHaveAttribute("data-state", "todo");
  await expect(task).toContainText("빈 곳을 우클릭해 메뉴 열기");
  await expect(task.locator('[data-marker="todo"]')).toHaveCount(1);
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await mouseClick(page, next);
  await expect(progress).toHaveText("1 / 3");

  // 기존 항목 위는 빈 곳이 아니다.
  await page.getByText("기존 항목", { exact: true }).click({ button: "right" });
  await expect(canvasMenu(page)).toBeVisible();
  await expect(task).toHaveAttribute("data-state", "todo");
  await page.keyboard.press("Escape");
  await expect(canvasMenu(page)).toHaveCount(0);

  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });
  await expect(task).toHaveAttribute("data-state", "done");
  await expect(task).toContainText("메뉴를 열었습니다");
  await expect(task.locator('[data-marker="done"]')).toHaveCount(1);
  await expect(task.locator('[data-marker="todo"]')).toHaveCount(0);
  expect(await style(task, "color")).toBe(await tokenColor(page, "--color-status-ok"));
  await expect(next).not.toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  await expect(canvasMenu(page)).toHaveCount(0);

  await next.click();
  await expect(progress).toHaveText("2 / 3");
  await expect(task).toHaveAttribute("data-state", "todo");
  await expect(task).toContainText("원하는 컷 하나 선택");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await mouseClick(page, next);
  await expect(progress).toHaveText("2 / 3");
  await page.getByRole("button", { name: "컷 02", exact: true }).click();
  await expect(task).toHaveAttribute("data-state", "done");
  await expect(task).toContainText("컷을 선택했습니다");
  await expect(task.locator('[data-marker="done"]')).toHaveCount(1);
  await expect(next).not.toHaveAttribute("aria-disabled", "true");

  await next.click();
  await expect(progress).toHaveText("3 / 3");
  await expect(task).toHaveCount(0);
  await expect(next).toHaveAccessibleName("완료");
  await expect(next).not.toHaveAttribute("aria-disabled", "true");
  await expect(card).toBeVisible();
  expect(problems).toEqual([]);
});

test("투어 — 이전 · 다음으로 오가고, 창 크기와 대상 이동을 따라가며, 대상이 사라져도 건너뛸 수 있다", async ({ page }) => {
  const { card, progress, task, previous, next, skip, missing, dims } = tourParts(page);
  const cuts = page.getByTestId("storyboard-cuts");
  await page.getByRole("button", { name: "투어 시작" }).click();
  await expect(previous).toHaveAttribute("aria-disabled", "true");

  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });
  await page.keyboard.press("Escape");
  await expect(canvasMenu(page)).toHaveCount(0);
  await next.click();
  await expect(progress).toHaveText("2 / 3");
  await previous.click();
  await expect(progress).toHaveText("1 / 3");
  await expect(task).toHaveAttribute("data-state", "done");
  await next.click();
  await expect(progress).toHaveText("2 / 3");

  await page.setViewportSize({ width: 1100, height: 900 });
  await expectHole(page, cuts);
  await expectInsideViewport(page, card);
  const [hole, box] = await Promise.all([holeOf(page), boxOf(card)]);
  const overlaps =
    box.x < hole.x + hole.width && hole.x < box.x + box.width && box.y < hole.y + hole.height && hole.y < box.y + box.height;
  expect(overlaps).toBe(false);

  await page.getByTestId("canvas-area").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("pan")).toHaveText("0, 40");
  await expect.poll(async () => (await holeOf(page)).y).toBe(hole.y + 40);
  await expectHole(page, cuts);

  await page.getByRole("button", { name: "확대" }).click();
  await expect(page.getByTestId("zoom")).toHaveText("125%");
  await expectHole(page, cuts);

  await page.getByRole("button", { name: "컷 02", exact: true }).click();
  await next.click();
  await expect(progress).toHaveText("3 / 3");
  await expectHole(page, selectionToolbar(page));
  await expect(card).toHaveAttribute("data-target", "found");

  const empty = await emptyStagePoint(page);
  await page.mouse.click(empty.x, empty.y);
  await expect(selectionToolbar(page)).toHaveCount(0);
  await expect(card).toHaveAttribute("data-target", "missing");
  await expect(missing).toHaveText("안내할 대상이 지금 화면에 없습니다.");
  const top = await boxOf(page.locator('[data-slot="guided-tour-dim"][data-edge="top"]'));
  expect(top).toEqual({ x: 0, y: 0, width: 1100, height: 900 });
  await expectInsideViewport(page, card);

  await skip.click();
  await expect(card).toHaveCount(0);
  await expect(dims).toHaveCount(0);
  await expect(page.getByTestId("tour-status")).toHaveText("건너뜀");
  expect(problems).toEqual([]);
});

test("투어 — 키보드로 안내와 대상을 오가고, 단계 전환을 status 로 알리며, 안내에서 Escape 로 끝내면 캔버스로 돌아온다", async ({ page }) => {
  const { card, progress, task, skip, previous, next, status } = tourParts(page);
  const area = page.getByTestId("canvas-area");
  const start = page.getByRole("button", { name: "투어 시작" });

  await start.focus();
  await page.keyboard.press("Enter");
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute("aria-keyshortcuts", "F6");
  await expect(status).toHaveCount(1);
  await expect(status).toHaveText("");

  await page.keyboard.press("F6");
  await expect(area).toBeFocused();
  await page.keyboard.press("Shift+F10");
  await expect(canvasMenu(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(canvasMenu(page)).toHaveCount(0);
  await expect(card).toBeVisible();
  await expect(area).toBeFocused();
  await expect(task).toHaveAttribute("data-state", "done");
  await expect(status).toHaveText("완료: 메뉴를 열었습니다");
  await page.keyboard.press("Escape");
  await expect(card).toBeVisible();

  await page.keyboard.press("F6");
  await expect(card).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(previous).toBeFocused();
  await expect(previous).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Tab");
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(progress).toHaveText("2 / 3");
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await expect(status).toHaveText(
    "3단계 중 2단계. 컷을 선택해 보세요. 강조된 스토리보드에서 02번 컷을 누릅니다. 할 일: 원하는 컷 하나 선택",
  );

  await page.keyboard.press("F6");
  await expect(page.getByRole("button", { name: "컷 01", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "컷 02", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("selection")).toHaveText("컷 02");
  await expect(status).toHaveText("완료: 컷을 선택했습니다");

  await page.keyboard.press("F6");
  await expect(card).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(progress).toHaveText("3 / 3");

  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(area).toBeFocused();
  await expect(page.getByTestId("tour-status")).toHaveText("건너뜀");
  await expect(page.getByTestId("selection")).toHaveText("컷 02");
  expect(problems).toEqual([]);
});

test("투어 — 끝까지 따라 하고 완료하면 고른 컷이 남고, 모양이 토큰에서 나온다", async ({ page }) => {
  const { card, progress, skip, previous, next, dims } = tourParts(page);
  await page.evaluate(() => {
    const hits = { click: 0, pointerdown: 0 };
    (window as unknown as { tourHits: typeof hits }).tourHits = hits;
    for (const type of ["click", "pointerdown"] as const) {
      document.addEventListener(type, (event) => {
        if ((event.target as Element).closest?.('[data-slot="guided-tour"]')) hits[type] += 1;
      });
    }
  });

  await page.getByRole("button", { name: "투어 시작" }).click();
  await expect(card).toBeFocused();

  // 모양 — 카드 · 띠 · 버튼 · 비활성 · 키보드 포커스.
  expect(await style(card, "background-color")).toBe(await tokenColor(page, "--popover"));
  expect(await style(card, "border-radius")).toBe("12px");
  expect(await style(dims.first(), "background-color")).toBe(await tokenColor(page, "--overlay"));
  for (const button of [previous, next]) {
    expect((await boxOf(button)).height).toBe(32);
    expect(await style(button, "border-radius")).toBe("8px");
  }
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await expect.poll(() => style(next, "background-color")).toBe(await tokenColor(page, "--muted"));
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  expect(await style(skip, "outline-width")).toBe("2px");
  expect(await style(skip, "outline-style")).toBe("solid");
  await expect.poll(() => style(skip, "outline-color")).toBe("rgb(59, 130, 246)");

  const { x, y } = await emptyCanvasPoint(page);
  await page.mouse.click(x, y, { button: "right" });
  await page.keyboard.press("Escape");
  await expect(canvasMenu(page)).toHaveCount(0);

  async function pressCard(button: Locator) {
    const before = await Promise.all([
      page.getByTestId("canvas-presses").textContent(),
      page.getByTestId("pan").textContent(),
    ]);
    await button.click();
    expect(
      await Promise.all([page.getByTestId("canvas-presses").textContent(), page.getByTestId("pan").textContent()]),
    ).toEqual(before);
  }

  await pressCard(next);
  await expect(progress).toHaveText("2 / 3");
  await page.getByRole("button", { name: "컷 02", exact: true }).click();
  await pressCard(next);
  await expect(progress).toHaveText("3 / 3");
  await pressCard(next);

  await expect(card).toHaveCount(0);
  await expect(dims).toHaveCount(0);
  await expect(page.getByTestId("selection")).toHaveText("컷 02");
  await expect(selectionToolbar(page)).toBeVisible();
  await expect(page.getByTestId("tour-status")).toHaveText("완료");
  await expect(page.getByTestId("canvas-area")).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { tourHits: unknown }).tourHits)).toEqual({
    click: 0,
    pointerdown: 0,
  });
  expect(problems).toEqual([]);
});

// ── 도움말(HelpOverlay) ──────────────────────────────────────────────────

function help(page: Page) {
  return page.locator('[data-slot="help-overlay"]');
}

function helpParts(page: Page) {
  const panel = help(page);
  return {
    panel,
    list: panel.locator('[data-slot="help-overlay-list"]'),
    rows: panel.locator('[data-slot="help-overlay-item"]'),
    badges: page.locator('[data-slot="help-overlay-badge"]'),
    leaders: page.locator('[data-slot="help-overlay-leader"]'),
    outline: page.locator('[data-slot="help-overlay-outline"]'),
    marks: page.locator('[data-slot="help-overlay-marks"]'),
    close: panel.locator('[data-slot="help-overlay-close"]'),
    restart: panel.locator('[data-slot="help-overlay-restart"]'),
    backdrop: page.locator('[data-slot="help-overlay-backdrop"]'),
  };
}

function helpButton(page: Page) {
  return page.getByRole("button", { name: "도움말", exact: true });
}

function allHelpButton(page: Page) {
  return page.getByRole("button", { name: "전체 도움말", exact: true });
}

/** 모달이 열린 동안 아래 화면은 접근성 트리에서 빠진다 — 속성으로 집는다. */
function chatToggle(page: Page) {
  return page.locator('button[aria-label="대화 패널"]');
}

async function badgeBoxes(page: Page) {
  return helpParts(page).badges.evaluateAll((nodes) =>
    nodes.map((node) => {
      const r = node.getBoundingClientRect();
      return {
        item: node.getAttribute("data-item"),
        text: node.textContent,
        rect: { x: r.x, y: r.y, width: r.width, height: r.height },
      };
    }),
  );
}

type Rect = { x: number; y: number; width: number; height: number };

function intersects(a: Rect, b: Rect) {
  return (
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0 &&
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0
  );
}

/** 표식끼리 · 표식과 패널이 겹치지 않고, 표식이 뷰포트 안이며, data-overlaps 가 0 이다. */
async function expectNoBadgeOverlap(page: Page) {
  const { panel } = helpParts(page);
  await expect(panel).toHaveAttribute("data-overlaps", "0");
  const boxes = await badgeBoxes(page);
  const panelBox = await boxOf(panel);
  const viewport = page.viewportSize()!;
  for (let i = 0; i < boxes.length; i += 1) {
    const { rect, item } = boxes[i];
    expect(intersects(rect, panelBox), `${item} 과 패널`).toBe(false);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width);
    expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height);
    for (let j = i + 1; j < boxes.length; j += 1) {
      expect(intersects(rect, boxes[j].rect), `${item} · ${boxes[j].item}`).toBe(false);
    }
  }
}

/** 붙은 표식(data-shift=0)의 중심에서 대상 사각형까지의 거리가 1px 이하가 될 때까지 기다린다. */
async function expectBadgeAt(page: Page, item: string, target: Locator) {
  const badge = page.locator(`[data-slot="help-overlay-badge"][data-item="${item}"]`);
  await expect(badge).toHaveAttribute("data-shift", "0");
  await expect
    .poll(async () => {
      const [b, t] = await Promise.all([badge.boundingBox(), target.boundingBox()]);
      if (!b || !t) return Infinity;
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const dx = Math.max(t.x - cx, 0, cx - (t.x + t.width));
      const dy = Math.max(t.y - cy, 0, cy - (t.y + t.height));
      return Math.hypot(dx, dy);
    })
    .toBeLessThanOrEqual(1);
}

/** 도움말과 투어가 같은 DOM 에 함께 있던 횟수를 기록하기 시작한다. */
async function watchBoth(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { helpBoth: number };
    w.helpBoth = 0;
    new MutationObserver(() => {
      if (
        document.querySelector('[data-slot="help-overlay"]') &&
        document.querySelector('[data-slot="guided-tour"]')
      ) {
        w.helpBoth += 1;
      }
    }).observe(document.body, { subtree: true, childList: true });
  });
}

async function bothSeen(page: Page) {
  return page.evaluate(() => (window as unknown as { helpBoth: number }).helpBoth);
}

/** 줄의 글자 — 보조 기술이 읽는 것(번호 sr-only 포함, aria-hidden 번호 원 제외, 공백 정규화). */
async function rowTexts(page: Page) {
  return helpParts(page).rows.evaluateAll((nodes) =>
    nodes.map((node) => {
      const copy = node.cloneNode(true) as Element;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
      return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
    }),
  );
}

test("도움말 — 번호 · 이름 · 설명이 화면과 목록에서 대응하고, 번호는 글자와 모양으로 구분된다", async ({ page }) => {
  const { panel, rows, badges, outline, marks } = helpParts(page);
  await helpButton(page).click();
  await expect(page.getByRole("dialog", { name: "도움말" })).toHaveCount(1);
  await expect(page.getByTestId("help-status")).toHaveText("열림 · 기본 3개");

  expect(await rowTexts(page)).toEqual([
    "1. 프로젝트 목록 다른 프로젝트 열기",
    "2. 항목 추가 캔버스 빈 곳을 우클릭해 이미지나 메모 넣기",
    "3. 대화 패널 선택한 장면의 수정 요청하기",
  ]);
  await expect(badges).toHaveText(["1", "2", "3"]);
  expect(await badges.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-item")))).toEqual(
    await rows.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-item"))),
  );
  await expectBadgeAt(page, "projects", page.locator('nav[aria-labelledby="projects"]'));
  await expectBadgeAt(page, "add", page.getByTestId("canvas-area"));
  await expectBadgeAt(page, "chat", chatPanel(page));
  const first = await boxOf(badges.first());
  expect(parseFloat(await style(badges.first(), "border-top-left-radius"))).toBeGreaterThanOrEqual(first.width / 2);
  await expect(marks).toHaveAttribute("aria-hidden", "true");

  await rows.nth(2).hover();
  await expect(rows.nth(2)).toHaveAttribute("aria-current", "true");
  await expect(page.locator('[data-slot="help-overlay-badge"][data-active]')).toHaveCount(1);
  await expect(badges.nth(2)).toHaveAttribute("data-active", "");
  await expect(outline).toHaveCount(1);
  const [line, chat] = await Promise.all([boxOf(outline), boxOf(chatPanel(page))]);
  expect(Math.abs(line.x - chat.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(line.y - chat.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(line.width - chat.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(line.height - chat.height)).toBeLessThanOrEqual(1);
  expect(await style(badges.nth(2), "background-color")).not.toBe(await style(badges.nth(0), "background-color"));

  const title = await boxOf(panel.locator('[data-slot="help-overlay-title"]'));
  await page.mouse.move(title.x + 4, title.y + title.height / 2);
  await expect(outline).toHaveCount(0);
  await expectNoBadgeOverlap(page);
  expect(problems).toEqual([]);
});

test("도움말 — 열네 대상의 번호가 서로도 패널과도 겹치지 않고, 설명은 목록을 굴려 모두 닿는다", async ({ page }) => {
  const { panel, list, rows, badges, close } = helpParts(page);
  await allHelpButton(page).click();
  await expect(page.getByTestId("help-status")).toHaveText("열림 · 전체 14개");
  await expect(rows).toHaveCount(14);
  await expect(badges).toHaveCount(14);
  await expect(badges).toHaveText(Array.from({ length: 14 }, (_, i) => String(i + 1)));
  await expectNoBadgeOverlap(page);

  await rows.last().scrollIntoViewIfNeeded();
  const [last, box] = await Promise.all([boxOf(rows.last()), boxOf(panel)]);
  expect(last.y).toBeGreaterThanOrEqual(box.y);
  expect(last.y + last.height).toBeLessThanOrEqual(box.y + box.height);

  for (const size of [
    { width: 1100, height: 900 },
    { width: 900, height: 700 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(async () => (await badges.count()) === (await panel.locator('[data-present="true"]').count()))
      .toBe(true);
    await expectNoBadgeOverlap(page);
  }

  await page.setViewportSize({ width: 1280, height: 420 });
  await expect.poll(async () => (await boxOf(panel)).height).toBeLessThanOrEqual(420);
  await expectInsideViewport(page, close);
  await expectInsideViewport(page, panel);
  expect(await list.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  expect(problems).toEqual([]);
});

test("도움말 — 창 크기와 패널 여닫기를 따라가고, 사라진 대상은 번호를 지킨 채 화면에 없다고 적힌다", async ({ page }) => {
  const { rows, badges } = helpParts(page);
  await helpButton(page).click();
  await page.setViewportSize({ width: 1100, height: 900 });
  await expectBadgeAt(page, "projects", page.locator('nav[aria-labelledby="projects"]'));
  await expectBadgeAt(page, "add", page.getByTestId("canvas-area"));
  await expectBadgeAt(page, "chat", chatPanel(page));
  const before = await rowTexts(page);

  // 모달이라 포인터로는 누를 수 없다 — 앱 상태가 바뀌는 길은 같다.
  await chatToggle(page).dispatchEvent("click");
  await expect(chatPanel(page)).toHaveCount(0);
  await expect(badges).toHaveCount(2);
  expect(await badges.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-item")))).toEqual([
    "projects",
    "add",
  ]);
  await expect(rows.nth(2)).toHaveAttribute("data-present", "false");
  await expect(rows.nth(2).locator('[data-slot="help-overlay-absent"]')).toBeVisible();
  await expect(rows.nth(2).locator('[data-slot="help-overlay-absent"]')).toHaveText("지금 화면에 없음");
  await expect(rows.nth(2).locator('[data-slot="help-overlay-number"]')).toHaveText("3");
  expect((await rowTexts(page)).slice(0, 2)).toEqual(before.slice(0, 2));
  await expectBadgeAt(page, "add", page.getByTestId("canvas-area"));
  await expectBadgeAt(page, "projects", page.locator('nav[aria-labelledby="projects"]'));

  await chatToggle(page).dispatchEvent("click");
  await expect(badges).toHaveCount(3);
  await expectBadgeAt(page, "chat", chatPanel(page));

  await page.keyboard.press("Escape");
  await expect(help(page)).toHaveCount(0);
  await page.getByTestId("canvas-area").focus();
  for (let i = 0; i < 5; i += 1) await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("pan")).toHaveText("0, -200");

  await allHelpButton(page).click();
  await expect(rows).toHaveCount(14);
  for (const item of ["cuts", "image", "storyboard"]) {
    await expect(rows.and(page.locator(`[data-item="${item}"]`))).toHaveAttribute("data-present", "false");
    await expect(page.locator(`[data-slot="help-overlay-badge"][data-item="${item}"]`)).toHaveCount(0);
  }
  await expect(rows.and(page.locator('[data-item="clip"]'))).toHaveAttribute("data-present", "true");
  const clipBadge = await boxOf(page.locator('[data-slot="help-overlay-badge"][data-item="clip"]'));
  const stage = await boxOf(page.getByTestId("stage"));
  const cx = clipBadge.x + clipBadge.width / 2;
  const cy = clipBadge.y + clipBadge.height / 2;
  expect(cx).toBeGreaterThanOrEqual(stage.x - 1);
  expect(cx).toBeLessThanOrEqual(stage.x + stage.width + 1);
  expect(cy).toBeGreaterThanOrEqual(stage.y - 1);
  expect(cy).toBeLessThanOrEqual(stage.y + stage.height + 1);
  await expect(rows.locator('[data-slot="help-overlay-number"]')).toHaveText(
    Array.from({ length: 14 }, (_, i) => String(i + 1)),
  );
  expect(problems).toEqual([]);
});

test("도움말 — 옆 메뉴가 접혔거나 서랍이면 프로젝트 목록은 번호를 지킨 채 화면에 없다고 적힌다", async ({ page }) => {
  const { rows, badges } = helpParts(page);
  const expectProjectsAbsent = async () => {
    await helpButton(page).click();
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toHaveAttribute("data-present", "false");
    await expect(rows.first().locator('[data-slot="help-overlay-absent"]')).toHaveText("지금 화면에 없음");
    await expect(rows.first().locator('[data-slot="help-overlay-number"]')).toHaveText("1");
    await expect(badges).toHaveText(["2", "3"]);
    await page.keyboard.press("Escape");
    await expect(help(page)).toHaveCount(0);
  };

  await page.keyboard.press("Control+b");
  await expect.poll(() => page.locator("main").evaluate((node) => node.getBoundingClientRect().left)).toBe(0);
  await expectProjectsAbsent();

  await page.setViewportSize({ width: 600, height: 900 });
  await expect(sidebar(page)).toHaveCount(0);
  await expectProjectsAbsent();
  expect(problems).toEqual([]);
});

test("도움말 — 키보드로 열어 번호별 설명을 짚고, 닫으면 연 버튼으로 돌아온다", async ({ page }) => {
  const { panel, list, rows, badges, outline, close, restart, backdrop } = helpParts(page);
  const open = helpButton(page);
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(list).toBeFocused();
  await expect(page.getByRole("group", { name: "번호별 설명" })).toBeFocused();
  const dialog = page.getByRole("dialog", { name: "도움말" });
  await expect(dialog).toHaveCount(1);
  await expect(dialog.getByRole("list").getByRole("listitem")).toHaveCount(3);

  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(0)).toHaveAttribute("aria-current", "true");
  await expect(badges.nth(0)).toHaveAttribute("data-active", "");
  await page.keyboard.press("End");
  await expect(rows.nth(2)).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(2)).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Home");
  await expect(rows.nth(0)).toHaveAttribute("aria-current", "true");

  await page.keyboard.press("Tab");
  await expect(restart).toBeFocused();
  await expect(outline).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(list).toBeFocused();
  await expect(panel.locator('[aria-current="true"]')).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(backdrop).toHaveCount(0);
  await expect(badges).toHaveCount(0);
  await expect(open).toBeFocused();

  await open.click();
  await expect(dialog).toHaveCount(1);
  await close.click();
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();

  // 배경의 빈 곳(패널 · 표식에서 떨어진 좌표)을 누르면 닫힌다.
  await allHelpButton(page).click();
  await expect(badges).toHaveCount(14);
  const avoid = [await boxOf(panel), ...(await badgeBoxes(page)).map((b) => b.rect)].map((r) => ({
    x: r.x - 16,
    y: r.y - 16,
    width: r.width + 32,
    height: r.height + 32,
  }));
  const viewport = page.viewportSize()!;
  let point: { x: number; y: number } | null = null;
  for (let y = 40; y < viewport.height && !point; y += 40) {
    for (let x = 40; x < viewport.width && !point; x += 40) {
      if (!avoid.some((r) => x > r.x && x < r.x + r.width && y > r.y && y < r.y + r.height)) point = { x, y };
    }
  }
  expect(point).not.toBeNull();
  await page.mouse.click(point!.x, point!.y);
  await expect(dialog).toHaveCount(0);
  await expect(allHelpButton(page)).toBeFocused();
  expect(problems).toEqual([]);
});

test("도움말 — 닫으면 작업이 그대로고, 투어 다시 보기는 도움말을 닫은 뒤 투어를 연다", async ({ page }) => {
  const { restart, close } = helpParts(page);
  const { card, progress } = tourParts(page);
  await page.getByRole("button", { name: "화면 설계" }).click();
  await page.getByRole("button", { name: "컷 02", exact: true }).click();
  const ids = ["canvas-project", "selection", "pan", "zoom", "canvas-presses"];
  const read = () => Promise.all(ids.map((id) => page.getByTestId(id).textContent()));
  const before = await read();
  expect(before[0]).toBe("화면 설계");
  expect(before[1]).toBe("컷 02");

  await helpButton(page).click();
  await expect(help(page)).toHaveCount(1);
  await close.click();
  await expect(help(page)).toHaveCount(0);
  expect(await read()).toEqual(before);
  await expect(selectionToolbar(page)).toBeVisible();

  await watchBoth(page);
  await helpButton(page).click();
  await expect(help(page)).toHaveCount(1);
  await restart.click();
  await expect(help(page)).toHaveCount(0);
  await expect(page.locator('[data-slot="guided-tour"]')).toHaveCount(1);
  await expect(progress).toHaveText("1 / 3");
  await expect(card).toBeFocused();
  await expect(page.getByTestId("tour-status")).toHaveText("진행 중 · 1 / 3");
  await expect(page.getByTestId("help-status")).toHaveText("닫힘");
  expect(await bothSeen(page)).toBe(0);
  await expect(page.getByTestId("selection")).toHaveText("컷 02");

  await helpButton(page).click();
  await expect(page.locator('[data-slot="guided-tour"]')).toHaveCount(0);
  await expect(page.locator('[data-slot="guided-tour-dim"]')).toHaveCount(0);
  await expect(page.getByTestId("tour-status")).toHaveText("건너뜀");
  await expect(help(page)).toHaveCount(1);
  expect(await bothSeen(page)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(help(page)).toHaveCount(0);
  await expect(helpButton(page)).toBeFocused();
  expect(problems).toEqual([]);
});

test("도움말 — 패널 · 번호 모양이 토큰에서 나온다", async ({ page }) => {
  const { panel, list, rows, badges, close, backdrop } = helpParts(page);
  await page.getByRole("button", { name: "대화 패널" }).click();
  await expect(chatPanel(page)).toHaveCount(0);
  await helpButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(list).toBeFocused();

  expect(await style(panel, "background-color")).toBe(await tokenColor(page, "--popover"));
  expect(await style(panel, "border-radius")).toBe("12px");
  expect(await style(backdrop, "background-color")).toBe(await tokenColor(page, "--overlay"));
  expect(await style(badges.first(), "background-color")).toBe(await tokenColor(page, "--primary"));
  expect(await style(badges.first(), "color")).toBe(await tokenColor(page, "--primary-foreground"));
  const absent = rows.nth(2).locator('[data-slot="help-overlay-number"]');
  await expect(rows.nth(2)).toHaveAttribute("data-present", "false");
  expect(await style(absent, "background-color")).toBe("rgba(0, 0, 0, 0)");
  const box = await boxOf(close);
  expect(box.height).toBe(32);
  expect(await style(close, "border-radius")).toBe("8px");
  expect(await style(list, "outline-width")).toBe("2px");
  expect(await style(list, "outline-style")).toBe("solid");
  await expect.poll(() => style(list, "outline-color")).toBe("rgb(59, 130, 246)");
  expect(problems).toEqual([]);
});
