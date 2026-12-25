import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 side-panel 구역 — #25 의 떠 있는 변형 · 머리 동작 · 채움 본문을
 * Next 없는 빌드 산출물(dist)에서 본다. 이 화면에는 상단 띠가 없다(topOffset="none" 이 처음 상태).
 * 기대값은 토큰에서 만든다 — 여백 = --spacing × 3, 띠 = × 14, 본문 패딩 = × 4,
 * 곡률 = --radius-container 를 준 탐침의 계산 값, 테두리 색 = --border.
 * 요소가 화면 안에 있는지는 toBeVisible 이 아니라 상자 좌표로 본다.
 * Chromium 만 돈다 — WKWebView 의 모양은 이 파일이 보지 않는다.
 */

test.use({ viewport: { width: 1600, height: 900 } });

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
  return page.locator('section[data-target="side-panel"]');
}

function control(page: Page, name: string) {
  return section(page).getByRole("button", { name, exact: true });
}

function panel(page: Page) {
  return page.locator('aside[aria-labelledby="float-chat-title"]');
}

/** 패널 바로 앞의 스페이서 — 흐름에서 빠진 패널의 자리를 지킨다. */
function spacer(page: Page) {
  return panel(page).locator('xpath=preceding-sibling::div[@aria-hidden="true"][1]');
}

function header(page: Page) {
  return panel(page).locator('[data-slot="card-header"]');
}

async function box(locator: Locator) {
  return locator.evaluate((node) => {
    const r = node.getBoundingClientRect();
    return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  });
}

/** fixed 의 기준 — 스크롤 막대를 뺀 뷰포트 크기. */
async function viewport(page: Page) {
  return page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  }));
}

/** 루트의 --spacing 을 px 숫자로. */
async function unit(page: Page) {
  const value = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.width = "var(--spacing)";
    document.body.append(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  });
  expect(value).toBeGreaterThan(0);
  return value;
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

/** --radius-container 를 준 탐침의 계산 값. */
async function containerRadius(page: Page) {
  const value = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.borderRadius = "var(--radius-container)";
    document.body.append(probe);
    const radius = getComputedStyle(probe).borderTopLeftRadius;
    probe.remove();
    return radius;
  });
  expect(value).not.toBe("0px");
  return value;
}

const SIDES = ["top", "right", "bottom", "left"] as const;
const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"] as const;

async function borderWidths(locator: Locator) {
  return Promise.all(SIDES.map((side) => style(locator, `border-${side}-width`)));
}

async function radii(locator: Locator) {
  return Promise.all(CORNERS.map((corner) => style(locator, `border-${corner}-radius`)));
}

async function headerNames(page: Page) {
  return header(page)
    .getByRole("button")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
}

async function openPanel(page: Page) {
  await expect(panel(page)).toHaveCount(0);
  await control(page, "떠 있는 패널").click();
  await expect(panel(page)).toHaveCount(1);
}

function close(actual: number, expected: number) {
  expect(Math.abs(actual - expected), `${actual} ≈ ${expected}`).toBeLessThanOrEqual(0.5);
}

test("떠 있는 변형 — 띠 없는 화면에서 사방 여백 안쪽에 놓이고 네 변 테두리 · 컨테이너 곡률이다", async ({ page }) => {
  await openPanel(page);
  const u = await unit(page);
  const view = await viewport(page);
  const rect = await box(panel(page));

  expect(await style(panel(page), "position")).toBe("fixed");
  close(rect.y, 3 * u);
  close(rect.right, view.width - 3 * u);
  close(rect.bottom, view.height - 3 * u);
  close(rect.width, 96 * u);

  expect(await borderWidths(panel(page))).toEqual(["1px", "1px", "1px", "1px"]);
  const border = await tokenColor(page, "--border");
  for (const side of SIDES) {
    expect(await style(panel(page), `border-${side}-color`), side).toBe(border);
  }
  const radius = await containerRadius(page);
  expect(await radii(panel(page))).toEqual([radius, radius, radius, radius]);
  expect(await style(panel(page), "box-shadow")).toBe("none");
  expect(problems).toEqual([]);
});

test("떠 있는 변형 — 모서리 밖은 패널이 아니다", async ({ page }) => {
  await openPanel(page);
  const rect = await box(panel(page));
  const inside = (x: number, y: number) =>
    panel(page).evaluate(
      (node, point) => {
        const hit = document.elementFromPoint(point.x, point.y);
        return hit !== null && node.contains(hit);
      },
      { x, y },
    );

  // 둥근 모서리 바깥 — 상자 안이지만 곡선 밖이다.
  expect(await inside(rect.x + 2, rect.y + 2)).toBe(false);
  expect(await inside(rect.right - 2, rect.bottom - 2)).toBe(false);
  // 양성 대조 — 조금 더 안쪽은 패널이다.
  expect(await inside(rect.x + 20, rect.y + 20)).toBe(true);
  expect(await inside(rect.right - 20, rect.bottom - 20)).toBe(true);
  expect(problems).toEqual([]);
});

test("상단 띠 자리 — nav 면 띠 높이만큼 내려오고 바닥 여백은 그대로다", async ({ page }) => {
  await openPanel(page);
  const u = await unit(page);
  const view = await viewport(page);
  const toggle = control(page, "상단 띠 자리 비우기");

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  let rect = await box(panel(page));
  close(rect.y, 14 * u + 3 * u);
  close(rect.bottom, view.height - 3 * u);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  rect = await box(panel(page));
  close(rect.y, 3 * u);
  close(rect.bottom, view.height - 3 * u);
  expect(problems).toEqual([]);
});

test("레일 — 같은 패널을 레일로 바꾸면 가장자리에 붙고 왼쪽 선만 남는다", async ({ page }) => {
  await openPanel(page);
  const u = await unit(page);
  const view = await viewport(page);

  await control(page, "레일").click();
  await expect(control(page, "레일")).toHaveAttribute("aria-pressed", "true");
  let rect = await box(panel(page));
  close(rect.right, view.width);
  close(rect.bottom, view.height);
  close(rect.y, 0);
  expect(await radii(panel(page))).toEqual(["0px", "0px", "0px", "0px"]);
  expect(await borderWidths(panel(page))).toEqual(["0px", "0px", "0px", "1px"]);

  await control(page, "상단 띠 자리 비우기").click();
  rect = await box(panel(page));
  close(rect.y, 14 * u);
  close(rect.bottom, view.height);
  expect(problems).toEqual([]);
});

test("자리 지킴 — 스페이서 폭은 패널이 차지한 폭에서 본문 패딩을 뺀 값이다", async ({ page }) => {
  await openPanel(page);
  const u = await unit(page);
  const expectSpacer = async () => {
    const view = await viewport(page);
    const rect = await box(panel(page));
    const room = await box(spacer(page));
    close(room.width, view.width - rect.x - 6 * u);
    return rect;
  };

  const floating = await expectSpacer();
  close(floating.width, 96 * u);

  await control(page, "레일").click();
  await expect(control(page, "레일")).toHaveAttribute("aria-pressed", "true");
  await expectSpacer();

  await control(page, "레일").click();
  await expect(control(page, "레일")).toHaveAttribute("aria-pressed", "false");
  await page.setViewportSize({ width: 1000, height: 700 });
  const narrow = await expectSpacer();
  close(narrow.width, 80 * u);
  expect(problems).toEqual([]);
});

test("머리 동작 — 닫기 왼쪽에 있고 Tab 이 동작에서 닫기로 간다", async ({ page }) => {
  await openPanel(page);
  const u = await unit(page);
  expect(await headerNames(page)).toEqual(["대화 기록", "새 대화", "패널 닫기"]);

  const buttons = header(page).getByRole("button");
  const rects = await buttons.evaluateAll((nodes) =>
    nodes.map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, right: r.right, height: r.height };
    }),
  );
  expect(rects).toHaveLength(3);
  for (let i = 1; i < rects.length; i += 1) {
    close(rects[i].y, rects[0].y);
    close(rects[i].height, rects[0].height);
    expect(rects[i].x).toBeGreaterThan(rects[i - 1].x);
    close(rects[i].x - rects[i - 1].right, u);
  }
  const title = await box(header(page).locator("h2"));
  expect(title.right).toBeLessThanOrEqual(rects[0].x);

  await header(page).getByRole("button", { name: "대화 기록", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(header(page).getByRole("button", { name: "새 대화", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(header(page).getByRole("button", { name: "패널 닫기", exact: true })).toBeFocused();
  expect(problems).toEqual([]);
});

test("머리 동작 — 새 대화가 눌리고 닫기는 패널을 닫는다", async ({ page }) => {
  await openPanel(page);
  const items = panel(page).getByRole("list", { name: "떠 있는 패널 대화" }).getByRole("listitem");
  await expect(items).toHaveCount(30);

  await header(page).getByRole("button", { name: "새 대화", exact: true }).click();
  await expect(section(page).getByTestId("side-panel-new")).toHaveText("1");
  await expect(items).toHaveCount(0);

  await header(page).getByRole("button", { name: "패널 닫기", exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(control(page, "떠 있는 패널")).toHaveAttribute("aria-pressed", "false");
  expect(problems).toEqual([]);
});

test("채움 본문 — 기록만 스크롤하고 입력기는 바닥에 붙으며, 기록을 비워도 자리가 같다", async ({ page }) => {
  await openPanel(page);
  const u = await unit(page);
  const scroller = panel(page).locator('[data-slot="scroll-area-viewport"]');
  const body = panel(page).locator('[data-slot="card-content"]').first();
  const composer = panel(page).locator('[data-slot="input-group"]');
  const items = panel(page).getByRole("list", { name: "떠 있는 패널 대화" }).getByRole("listitem");
  const scrollSize = (locator: Locator) =>
    locator.evaluate((node) => ({ height: node.scrollHeight, client: node.clientHeight }));

  let history = await scrollSize(scroller);
  expect(history.height).toBeGreaterThan(history.client);
  const own = await scrollSize(body);
  expect(own.height).toBe(own.client);

  const rect = await box(panel(page));
  const before = await box(composer);
  close(before.bottom, rect.bottom - 1 - 4 * u);

  await header(page).getByRole("button", { name: "새 대화", exact: true }).click();
  await expect(items).toHaveCount(0);
  close((await box(composer)).y, before.y);
  history = await scrollSize(scroller);
  expect(history.height).toBe(history.client);

  const input = panel(page).getByRole("textbox", { name: "패널 메시지 입력", exact: true });
  await input.fill("질문");
  await input.press("Enter");
  await expect(section(page).getByTestId("side-panel-sent")).toHaveText("1");
  await expect(items).toHaveCount(1);
  close((await box(composer)).y, before.y);
  expect(problems).toEqual([]);
});

test("크기 조절 — 켜면 왼쪽 변을 끌어 폭이 바뀌고, 끄거나 레일이면 손잡이가 없다", async ({ page }) => {
  await openPanel(page);
  const handles = panel(page).getByRole("separator");
  await expect(handles).toHaveCount(0);
  await control(page, "크기 조절").click();
  await expect(handles).toHaveCount(2);
  const before = await box(panel(page));
  await page.mouse.move(before.x + 3, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + 3 - 80, before.y + before.height / 2, { steps: 4 });
  await page.mouse.up();
  const after = await box(panel(page));
  close(after.width, before.width + 80);
  close(after.right, before.right);
  // 자리를 지키는 스페이서도 바뀐 폭을 따른다(여백 12 − 바깥 패딩 24).
  close((await box(spacer(page))).width, after.width - 3 * (await unit(page)));
  // 최소 폭은 처음 폭이다. 좁은 창에서 더 줄여 둔 폭도 넓은 창에서는 처음 폭으로 보이고, 스페이서도 거기서 멈춘다.
  const wide = page.viewportSize()!;
  await page.setViewportSize({ width: 1200, height: wide.height });
  await handles.first().press("Home");
  await handles.first().press("ArrowLeft");
  await expect.poll(async () => (await box(panel(page))).width).toBeLessThan(before.width);
  await page.setViewportSize(wide);
  await expect.poll(async () => (await box(panel(page))).width).toBeCloseTo(before.width, 0);
  close((await box(spacer(page))).width, before.width - 3 * (await unit(page)));
  await control(page, "레일").click();
  await expect(handles).toHaveCount(0);
  await control(page, "레일").click();
  await control(page, "크기 조절").click();
  await expect(handles).toHaveCount(0);
  close((await box(panel(page))).width, before.width);
  expect(problems).toEqual([]);
});

test.describe("좁은 화면", () => {
  test.use({ viewport: { width: 800, height: 900 } });

  test("좁은 화면(800px) — 흐름 안에 전폭으로 내려오고 테두리 · 곡률은 남는다", async ({ page }) => {
    await openPanel(page);
    expect(await style(panel(page), "position")).toBe("static");
    close((await box(panel(page))).width, (await box(section(page))).width);
    expect(await borderWidths(panel(page))).toEqual(["1px", "1px", "1px", "1px"]);
    const radius = await containerRadius(page);
    expect(await radii(panel(page))).toEqual([radius, radius, radius, radius]);
    expect(await style(spacer(page), "display")).toBe("none");
    expect(await headerNames(page)).toEqual(["대화 기록", "새 대화", "패널 닫기"]);
    expect(problems).toEqual([]);
  });
});
