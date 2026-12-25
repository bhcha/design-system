import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 앱 톤의 Sidebar(design.md 적용 차이 22, 이슈 #60 · #99) — 표본은 /design/tone-page 의 "사이드바" 묶음이다.
 * 색과 강약은 두 크기에 같고, 치수는 size="md"(설정 화면)에서만 다르다.
 */

const PAGE = "/design/tone-page";
const LIGHT = "/design/tone-page?theme=light";
const SIZES = ["sidebar-default", "sidebar-md"] as const;

const rows = (page: Page, id: string) => page.getByTestId(id).locator('[data-slot="sidebar-menu-button"]');
const label = (page: Page, id: string) => page.getByTestId(id).locator('[data-slot="sidebar-group-label"]');

/** 색(토큰이나 시스템 색)을 임시 요소에 칠해 계산된 값을 읽는다. 톤 · 밝기를 물려받게 사이드바 안에 둔다. */
const probe = (page: Page, color: string) =>
  page.getByTestId("sidebar-md").locator('[data-slot="sidebar"]').evaluate((node, value) => {
    const span = document.createElement("span");
    span.style.color = value;
    node.appendChild(span);
    const computed = getComputedStyle(span).color;
    span.remove();
    return computed;
  }, color);

/** 요소를 찍어 그려진 색을 [r, g, b] 로 읽는다. face 는 왼쪽 여백 안의 한 점, dominant 는 가장 넓게 칠해진 색이다. */
async function pixels(page: Page, target: Locator) {
  const png = (await target.screenshot({ animations: "disabled" })).toString("base64");
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data: bytes } = context.getImageData(0, 0, image.width, image.height);
    const at = (index: number) => Array.from(bytes.slice(index * 4, index * 4 + 3));
    const counts = new Map<string, number>();
    for (let index = 0; index < image.width * image.height; index += 1) {
      const key = at(index).join();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const [dominant] = [...counts].sort((a, b) => b[1] - a[1])[0];
    return { face: at(Math.floor(image.height / 2) * image.width + 4), dominant: dominant.split(",").map(Number) };
  }, png);
}

const facePixel = async (page: Page, target: Locator) => (await pixels(page, target)).face;

/** 색을 사이드바 바탕 위에 칠해 보이는 색을 읽는다. 작은 글자는 획이 흐려져 글자 화소로는 정확히 잴 수 없다. */
async function painted(page: Page, color: string) {
  const sidebar = page.getByTestId("sidebar-md").locator('[data-slot="sidebar"]');
  await sidebar.evaluate((node, value) => {
    const swatch = document.createElement("div");
    swatch.dataset.testid = "swatch";
    swatch.style.cssText = `flex: none; height: 16px; background: ${value}`;
    node.prepend(swatch);
  }, color);
  const swatch = page.getByTestId("swatch");
  const pixel = await facePixel(page, swatch);
  await swatch.evaluate((node) => node.remove());
  return pixel;
}

const expectColor = (actual: number[], expected: number, tolerance: number) => {
  for (const channel of actual) expect(Math.abs(channel - expected), `${actual} ↔ ${expected}`).toBeLessThanOrEqual(tolerance);
};

const boxes = (list: Locator) =>
  list.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()).map(({ y, height }) => ({ y, height })));

test("md — 행 높이는 32 이고 행 사이는 4 다", async ({ page }) => {
  await page.goto(PAGE);
  const list = await boxes(rows(page, "sidebar-md"));
  expect(list).toHaveLength(4);
  for (const { height } of list) expect(height).toBe(32);
  for (const [index, { y }] of list.slice(1).entries()) expect(y - list[index].y).toBe(36);
});

test("md — 고른 행과 나머지 행의 글자가 모두 14px 500 이다", async ({ page }) => {
  await page.goto(PAGE);
  for (const row of await rows(page, "sidebar-md").all()) {
    await expect(row).toHaveCSS("font-size", "14px");
    await expect(row).toHaveCSS("line-height", "20px");
    await expect(row).toHaveCSS("font-weight", "500");
  }
});

test("md — 행 좌우 여백 10, 아이콘 14, 아이콘과 글자 사이 8 이고 행 사이 간격은 4 다", async ({ page }) => {
  await page.goto(PAGE);
  for (const row of await rows(page, "sidebar-md").all()) {
    await expect(row).toHaveCSS("padding-left", "10px");
    await expect(row).toHaveCSS("padding-right", "10px");
    await expect(row).toHaveCSS("column-gap", "8px");
    await expect(row.locator("svg")).toHaveCSS("width", "14px");
    await expect(row.locator("svg")).toHaveCSS("height", "14px");
  }
  await expect(page.getByTestId("sidebar-md").locator('[data-slot="sidebar-menu"]')).toHaveCSS("row-gap", "4px");
});

test("md — 묶음 이름은 13px 450, 높이 28, 왼쪽 여백 10 이다", async ({ page }) => {
  await page.goto(PAGE);
  const name = label(page, "sidebar-md");
  await expect(name).toHaveCSS("font-size", "13px");
  await expect(name).toHaveCSS("font-weight", "450");
  await expect(name).toHaveCSS("height", "28px");
  await expect(name).toHaveCSS("padding-left", "10px");
});

for (const id of SIZES) {
  test(`${id} — 고른 행은 테두리 없이 sidebar-accent 면이고 글자와 아이콘이 1단계 색이다`, async ({ page }) => {
    await page.goto(PAGE);
    const selected = rows(page, id).first();
    await expect(selected).toHaveCSS("box-shadow", "none");
    await expect(selected).toHaveCSS("border-top-width", "0px");
    await expect(selected).toHaveCSS("background-color", await probe(page, "var(--sidebar-accent)"));
    const ink = await probe(page, "var(--sidebar-accent-foreground)");
    await expect(selected).toHaveCSS("color", ink);
    await expect(selected.locator("svg")).toHaveCSS("color", ink);
    expectColor(await painted(page, "var(--sidebar-accent-foreground)"), 0xfa, 1);
  });

  test(`${id} — 나머지 행은 글자와 아이콘이 3단계 색(#949494)이다`, async ({ page }) => {
    await page.goto(PAGE);
    const quiet = await probe(page, "var(--muted-foreground)");
    const rest = rows(page, id).and(page.locator(":not([data-active]):not(:disabled)"));
    await expect(rest).toHaveCount(id === "sidebar-md" ? 3 : 2);
    for (const row of await rest.all()) {
      await expect(row).toHaveCSS("color", quiet);
      await expect(row.locator("svg")).toHaveCSS("color", quiet);
    }
    expectColor(await painted(page, "var(--muted-foreground)"), 0x94, 1);
  });

  test(`${id} — 고른 행만 현재 위치로 읽힌다`, async ({ page }) => {
    await page.goto(PAGE);
    const current = page.getByTestId(id).locator("[aria-current]");
    await expect(current).toHaveCount(1);
    await expect(current).toHaveRole("button");
    await expect(current).toHaveAttribute("aria-current", "page");
    await expect(current).toHaveAttribute("data-active");
  });

  test(`${id} — 행 곡률은 10 이다`, async ({ page }) => {
    await page.goto(PAGE);
    for (const row of await rows(page, id).all()) await expect(row).toHaveCSS("border-radius", "10px");
  });
}

test("고른 행의 면은 화면에서 #393939 다", async ({ page }) => {
  await page.goto(PAGE);
  for (const id of SIZES) expectColor(await facePixel(page, rows(page, id).first()), 0x39, 1);
});

test("md — 나머지 행에 올리면 accent 면과 1단계 글자가 되고, 고른 행은 올려도 그대로다", async ({ page }) => {
  await page.goto(PAGE);
  const ink = await probe(page, "var(--sidebar-accent-foreground)");
  const rest = rows(page, "sidebar-md").nth(1);
  await rest.hover();
  await expect(rest).toHaveCSS("background-color", await probe(page, "var(--accent)"));
  await expect(rest).toHaveCSS("color", ink);
  await page.mouse.down();
  await expect(rest).toHaveCSS("background-color", await probe(page, "var(--accent)"));
  await expect(rest).toHaveCSS("color", ink);
  await page.mouse.up();

  const selected = rows(page, "sidebar-md").first();
  await selected.hover();
  await expect.poll(() => selected.evaluate((node) => node.matches(":hover"))).toBe(true);
  await expect(selected).toHaveCSS("background-color", await probe(page, "var(--sidebar-accent)"));
  await page.mouse.down();
  await expect(selected).toHaveCSS("background-color", await probe(page, "var(--sidebar-accent)"));
  await page.mouse.up();
});

test("md — 올린 행의 면은 화면에서 #282828 이다", async ({ page }) => {
  await page.goto(PAGE);
  const rest = rows(page, "sidebar-md").nth(1);
  await rest.hover();
  await expect(rest).toHaveCSS("background-color", await probe(page, "var(--accent)"));
  expectColor(await facePixel(page, rest), 0x28, 1);
});

test("기본 크기는 행 28 · 행 사이 2 · 13px 이고 고른 행만 500, 묶음 이름 12px 500 이다", async ({ page }) => {
  await page.goto(PAGE);
  const all = rows(page, "sidebar-default");
  const list = await boxes(all);
  expect(list).toHaveLength(4);
  for (const { height } of list) expect(height).toBe(28);
  for (const [index, { y }] of list.slice(1).entries()) expect(y - list[index].y).toBe(30);
  for (const [index, row] of (await all.all()).entries()) {
    await expect(row).toHaveCSS("font-size", "13px");
    await expect(row).toHaveCSS("font-weight", index === 0 ? "500" : "400");
    await expect(row).toHaveCSS("padding-left", "8px");
    await expect(row).toHaveCSS("padding-right", "8px");
  }
  const name = label(page, "sidebar-default");
  await expect(name).toHaveCSS("font-size", "12px");
  await expect(name).toHaveCSS("font-weight", "500");
  await expect(name).toHaveCSS("padding-left", "8px");
  for (const count of await page.getByTestId("sidebar-default").locator('[data-slot="sidebar-menu-badge"]').all()) {
    await expect(count).toHaveCSS("height", "28px");
  }
});

test("비활성 행은 글자와 아이콘이 비활성 색이다", async ({ page }) => {
  await page.goto(PAGE);
  const disabled = page.getByTestId("sidebar-default").getByRole("button", { name: "보관한 영상" });
  await expect(disabled).toBeDisabled();
  const mute = await probe(page, "var(--color-mute)");
  expect(mute).not.toBe(await probe(page, "var(--muted-foreground)"));
  await expect(disabled).toHaveCSS("color", mute);
  await expect(disabled.locator("svg")).toHaveCSS("color", mute);
});

test("md — 터치 화면에서 행과 묶음 이름의 높이가 44 이상이다", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(PAGE);
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  for (const { height } of await boxes(rows(page, "sidebar-md"))) expect(height).toBeGreaterThanOrEqual(44);
  for (const { height } of await boxes(label(page, "sidebar-md"))) expect(height).toBeGreaterThanOrEqual(44);
  await context.close();
});

test("md — 강제 색상에서 고른 행이 Highlight 면으로 구분되고 올려도 남는다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(PAGE);
  const face = await probe(page, "Highlight");
  const ink = await probe(page, "HighlightText");
  const selected = rows(page, "sidebar-md").first();
  const expectSelected = async () => {
    await expect(selected).toHaveCSS("background-color", face);
    await expect(selected).toHaveCSS("color", ink);
    await expect(selected.locator("svg")).toHaveCSS("color", ink);
  };
  await expectSelected();
  // 글자 뒤에 다른 바탕이 깔리면 HighlightText 글자가 묻힌다 — 글자 자리의 바탕도 행의 면과 같아야 한다.
  expect((await pixels(page, selected.locator("span"))).dominant).toEqual(await facePixel(page, selected));
  await expect(rows(page, "sidebar-md").nth(1)).not.toHaveCSS("background-color", face);
  await selected.hover();
  await expect.poll(() => selected.evaluate((node) => node.matches(":hover"))).toBe(true);
  await expectSelected();
  await page.mouse.down();
  await expectSelected();
  await page.mouse.up();
});

test("md — Tab 으로 들어간 행에 2px 포커스 테두리가 보인다", async ({ page }) => {
  await page.goto(PAGE);
  const [first, second] = [rows(page, "sidebar-md").first(), rows(page, "sidebar-md").nth(1)];
  await first.focus();
  await page.keyboard.press("Tab");
  await expect(second).toBeFocused();
  await expect(second).toHaveCSS("outline-style", "solid");
  await expect(second).toHaveCSS("outline-width", "2px");
  await expect(second).toHaveCSS("outline-color", await probe(page, "var(--ring)"));
});

test("md — 포커스 테두리가 옆 행의 면에 걸치지 않는다", async ({ page }) => {
  await page.goto(PAGE);
  const all = rows(page, "sidebar-md");
  await all.first().focus();
  await page.keyboard.press("Tab");
  const second = all.nth(1);
  await expect(second).toBeFocused();
  await expect(second).toHaveCSS("outline-width", "2px");
  const reach = await second.evaluate((node) => {
    const { outlineWidth, outlineOffset } = getComputedStyle(node);
    return parseFloat(outlineWidth) + parseFloat(outlineOffset);
  });
  expect(reach).toBeGreaterThan(0);
  const list = await boxes(all);
  expect(list[1].y - reach).toBeGreaterThanOrEqual(list[0].y + list[0].height);
  expect(list[1].y + list[1].height + reach).toBeLessThanOrEqual(list[2].y);
});

test("밝은 화면 — 같은 규칙이고 고른 면은 검정 12% 다", async ({ page }) => {
  await page.goto(LIGHT);
  // 밝은 쪽 토큰의 값은 어두운 쪽을 고칠 때 함께 바뀌면 안 된다.
  expectColor(await painted(page, "var(--sidebar-accent)"), 0xe2, 1); // 흰 면 위 검정 12%
  expectColor(await painted(page, "var(--sidebar-foreground)"), 0x2f, 1); // 흰 면 위 검정 85%
  await expect(page.getByTestId("sidebar-md").locator('[data-slot="sidebar-menu"]')).toHaveCSS("row-gap", "4px");
  const selected = rows(page, "sidebar-md").first();
  await expect(selected).toHaveCSS("box-shadow", "none");
  await expect(selected).toHaveCSS("background-color", await probe(page, "var(--sidebar-accent)"));
  const quiet = await probe(page, "var(--muted-foreground)");
  for (const row of (await rows(page, "sidebar-md").all()).slice(1)) {
    await expect(row).toHaveCSS("color", quiet);
    await expect(row.locator("svg")).toHaveCSS("color", quiet);
  }
});

for (const id of SIZES) {
  test(`${id} — 밝은 화면에서 고른 행의 면이 올린 행의 면보다 진하다`, async ({ page }) => {
    await page.goto(LIGHT);
    const raised = rows(page, id).nth(1);
    await raised.hover();
    await expect(raised).toHaveCSS("background-color", await probe(page, "var(--accent)"));
    const hovered = await facePixel(page, raised);
    const selected = await facePixel(page, rows(page, id).first());
    expectColor(hovered, 0xf0, 1); // 흰 면 위 검정 6%
    expectColor(selected, 0xe2, 1); // 흰 면 위 검정 12%
  });
}
