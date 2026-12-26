import { expect, test, type Locator } from "@playwright/test";

async function geometry(control: Locator) {
  return control.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return { height: rect.height, width: rect.width, radius: style.borderRadius, font: parseFloat(style.fontSize) };
  });
}

test("버튼·입력·선택의 크기와 곡률이 일치한다", async ({ page }) => {
  await page.goto("/design");
  for (const [size, height] of [["compact", 32], ["default", 36], ["roomy", 40]] as const) {
    const row = page.locator(`[data-control-size="${size}"]`);
    for (const control of [row.getByRole("button"), row.getByRole("textbox"), row.getByRole("combobox")]) {
      expect(await geometry(control)).toMatchObject({ height, radius: "8px" });
    }
  }
  const density = page.locator('[data-specimen="control-size"][data-specimen-state="compact 밀도"]');
  expect(await geometry(density.getByRole("button", { name: "밀도 기본" }))).toMatchObject({ height: 32 });
  expect(await geometry(density.getByRole("button", { name: "명시적 roomy" }))).toMatchObject({ height: 40 });
  expect(await geometry(density.getByRole("textbox"))).toMatchObject({ height: 32 });
});

test("기존 팔레트와 기본 카드의 평평한 표현을 유지한다", async ({ page }) => {
  await page.goto("/design");
  const button = page.locator('[data-control-size="default"]').getByRole("button");
  await expect(button).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(button).toHaveCSS("color", "rgb(255, 255, 255)");
  const card = page.locator('[data-specimen="card.tsx"][data-specimen-state="평평한 기본 카드"] [data-slot="card"]').last();
  await expect(card).toHaveCSS("border-radius", "12px");
  // ring 테두리는 허용하지만 흐린 그림자는 없어야 한다.
  const shadow = await card.evaluate((node) => getComputedStyle(node).getPropertyValue("--tw-shadow"));
  expect(shadow.trim()).toMatch(/^(|0 0 #0000)$/);
});

test("터치에서는 compact를 끄고 실제 입력·버튼 영역을 최소 44px로 넓힌다", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3210/design");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  const controls = page.locator('[data-specimen="control-size"]').locator("button, input, select");
  for (const control of await controls.all()) {
    const box = await geometry(control);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    if (await control.evaluate((node) => node.matches("input, select"))) expect(box.font).toBeGreaterThanOrEqual(16);
  }
  const row = page.locator('[data-control-size="compact"]');
  const boxes = await row.locator("button, input, select").evaluateAll((nodes) => nodes.map((node) => {
    const { left, right, top, bottom } = node.getBoundingClientRect();
    return { left, right, top, bottom };
  }));
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i].left >= boxes[i - 1].right || boxes[i].top >= boxes[i - 1].bottom).toBe(true);
  }
  for (const slot of ["checkbox", "radio-group-item", "switch"]) {
    const control = page.locator(`[data-slot="${slot}"]`).first();
    const box = await geometry(control);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  // 넓어진 빈 공간도 실제 컨트롤의 일부이므로 가장자리를 눌러 선택할 수 있다.
  const checkbox = page.locator('[data-slot="checkbox"]').filter({ hasNot: page.locator("[disabled]") }).first();
  const checked = await checkbox.getAttribute("aria-checked");
  await checkbox.click({ position: { x: 3, y: 3 } });
  await expect(checkbox).toHaveAttribute("aria-checked", checked === "true" ? "false" : "true");
  const group = page.locator('[data-specimen="input-group.tsx"] [data-slot="input-group"]');
  const groupBox = await group.boundingBox();
  for (const control of await group.locator("input, button").all()) {
    const box = await control.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.y).toBeGreaterThanOrEqual(groupBox!.y);
    expect(box!.y + box!.height).toBeLessThanOrEqual(groupBox!.y + groupBox!.height);
  }
  const workbench = page.locator('[data-specimen="density.tsx"][data-specimen-state="compact"]');
  const primary = await workbench.getByRole("button", { name: "질문", exact: true }).boundingBox();
  const action = await workbench.getByRole("button", { name: "질문 옵션", exact: true }).boundingBox();
  expect(action!.height).toBeGreaterThanOrEqual(44);
  expect(action!.width).toBeGreaterThanOrEqual(44);
  expect(action!.x).toBeGreaterThanOrEqual(primary!.x + primary!.width);
  expect(action!.y).toBeCloseTo(primary!.y);
  await context.close();
});

test("서버 조합 FormField도 도움말·오류·기존 ID를 실제 컨트롤에 연결한다", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/design", { waitUntil: "networkidle" });
  const input = page.getByRole("textbox", { name: "서버 조합 입력 필수" });
  await expect(input).toHaveAttribute("id", "server-field-input");
  await expect(input).toHaveAttribute("required", "");
  await expect(input).toHaveAccessibleDescription("호출자의 설명도 보존합니다. 서버에서 연결한 도움말입니다.");
  const select = page.getByRole("combobox", { name: "서버 조합 선택" });
  await expect(select).toHaveAttribute("aria-invalid", "true");
  await expect(select).toHaveAccessibleDescription("항목을 선택해 주세요.");
  expect(errors).toEqual([]);
});

test("단일 포커스는 고대비 환경에서도 보이고 오류 테두리를 유지한다", async ({ page }) => {
  await page.goto("/design");
  const input = page.getByRole("textbox", { name: "default 입력", exact: true });
  await input.focus();
  await expect(input).toHaveCSS("outline-width", "2px");
  await expect(input).toHaveCSS("outline-offset", "2px");
  await expect(input).toHaveCSS("outline-color", "rgb(59, 130, 246)");
  await page.emulateMedia({ forcedColors: "active" });
  await expect(input).toHaveCSS("outline-style", "solid");
  await expect(input).toHaveCSS("outline-width", "2px");
  const colors = await input.evaluate((node) => {
    const probe = document.createElement("span");
    probe.style.color = "Highlight";
    document.body.appendChild(probe);
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    return { actual: getComputedStyle(node).outlineColor, highlight };
  });
  expect(colors.actual).toBe(colors.highlight);
  // 카탈로그 앞쪽의 영상 플레이어 탐색 막대는 길이를 알기 전이라 비활성이다. 포커스를 받는 첫 슬라이더를 쓴다.
  const slider = page.getByRole("slider", { disabled: false }).first();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  const thumb = page.locator('[data-slot="slider-thumb"]').filter({ has: page.locator(":focus-visible") });
  await expect(thumb).toHaveCSS("outline-width", "2px");
  await expect(thumb).toHaveCSS("outline-color", colors.highlight);
  const marks = page.locator('[data-slot="switch-thumb"], [data-slot="radio-group-indicator"] > span');
  for (const mark of await marks.all()) {
    await expect(mark).toHaveCSS("forced-color-adjust", "none");
    const visible = await mark.evaluate((node) => {
      const style = getComputedStyle(node);
      const probe = document.createElement("span");
      probe.style.color = "CanvasText";
      document.body.appendChild(probe);
      const matches = style.backgroundColor === getComputedStyle(probe).color;
      probe.remove();
      return matches;
    });
    expect(visible).toBe(true);
  }
});

test("메뉴·모달만 그림자를 쓰고 닫으면 포커스가 복귀한다", async ({ page }) => {
  await page.goto("/design");
  const trigger = page.getByRole("button", { name: "작업 메뉴", exact: true });
  await trigger.click();
  const menu = page.locator('[data-slot="dropdown-menu-content"]').first();
  await expect(menu).toHaveCSS("border-radius", "12px");
  expect(await menu.evaluate((node) => getComputedStyle(node).getPropertyValue("--tw-shadow"))).toContain("12px");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.getByRole("button", { name: "긴 본문 폼 열기", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "긴 본문 폼", exact: true });
  await expect(dialog).toHaveCSS("border-radius", "12px");
  expect(await dialog.evaluate((node) => getComputedStyle(node).getPropertyValue("--tw-shadow"))).toContain("32px");
  const overlay = page.locator('[data-slot="dialog-overlay"]');
  await expect(overlay).toHaveCSS("backdrop-filter", "none");
  const bounds = await dialog.boundingBox();
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(900);
});

/** #47 — 글자를 labels 로 바꾼 표본. */
const LABELS_SPECIMEN = '[data-specimen="install-snippet.tsx · form-field.tsx · sidebar.tsx"]';

test("labels 를 준 표본에 한글이 남지 않고 보이는 글자와 접근 이름이 준 글자다", async ({ page }) => {
  await page.goto("/design");
  const specimen = page.locator(LABELS_SPECIMEN);
  const content = specimen.locator("[data-slot=card-content]").first();
  await expect(content).toContainText("Project name");
  expect(await content.textContent()).not.toMatch(/[ㄱ-ㅎㅏ-ㅣ가-힣]/);
  await expect(specimen.getByRole("button", { name: "Copy command", exact: true })).toBeVisible();
  await expect(specimen.getByText("Required", { exact: true })).toBeVisible();
  await expect(specimen.getByRole("textbox", { name: "Project name Required", exact: true })).toBeVisible();
  const trigger = specimen.getByRole("button", { name: "Toggle sidebar", exact: true });
  await expect(trigger).toBeVisible();
  expect(await trigger.getAttribute("aria-label")).toBeNull();
  expect(await trigger.getAttribute("title")).toBeNull();
  // 높이가 소수면 아래 표본의 기준 이미지가 반 픽셀씩 밀린다.
  const height = await specimen.evaluate((node) => node.getBoundingClientRect().height);
  expect(Number.isInteger(height), `표본 높이 ${height}`).toBe(true);
  // labels 를 주지 않은 표본은 한글 기본값 그대로다.
  await expect(
    page.locator('[data-specimen="{component.install-snippet}"]').getByRole("button", { name: "명령 복사", exact: true }),
  ).toBeVisible();
});

/** #112 — 좁은 창 서랍의 이름과 설명. */
test("좁은 창 서랍의 이름과 설명이 labels 이고, 주지 않으면 한글 기본값이다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/design", { waitUntil: "networkidle" });
  // 첫 그림은 넓은 창 갈래다. 서랍 갈래로 바뀌기 전에 누르면 서랍이 열리지 않는다.
  await expect(page.locator("[data-slot=sidebar-container]")).toHaveCount(0);
  const trigger = page.locator(LABELS_SPECIMEN).getByRole("button", { name: "Toggle sidebar", exact: true });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Settings menu", exact: true });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveAttribute("data-mobile", "true");
  await expect(drawer).toHaveAccessibleDescription("Choose a settings page.");
  // 이름과 설명은 낭독기에만 있고 보이는 모양은 그대로다.
  const header = drawer.locator("[data-slot=sheet-header]");
  await expect(header).toHaveCSS("position", "absolute");
  await expect(header).toHaveCSS("clip-path", "inset(50%)");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();

  await page.getByTestId("titlebar-body").getByRole("button", { name: "사이드바 열기·닫기", exact: true }).click();
  const fallback = page.getByRole("dialog", { name: "사이드바", exact: true });
  await expect(fallback).toBeVisible();
  await expect(fallback).toHaveAccessibleDescription("모바일 사이드바를 표시합니다.");
});

test("넓은 창에서 labels 표본의 사이드바는 자리를 차지하지 않고 보이지 않는다", async ({ page }) => {
  await page.goto("/design");
  const specimen = page.locator(LABELS_SPECIMEN);
  await expect(specimen.locator("[data-slot=sidebar-container]")).toBeHidden();
  expect(await specimen.locator("[data-slot=sidebar-gap]").evaluate((node) => node.getBoundingClientRect().width)).toBe(0);
});

test("복사하면 버튼 이름과 낭독이 labels.copied 였다가 2초 뒤 labels.copy 로 돌아온다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/design", { waitUntil: "networkidle" });
  const specimen = page.locator(LABELS_SPECIMEN);
  const live = specimen.locator("[aria-live=polite]");
  await expect(live).toHaveText("");
  await specimen.getByRole("button", { name: "Copy command", exact: true }).click();
  await expect(specimen.getByRole("button", { name: "Copied", exact: true })).toBeVisible();
  await expect(live).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("npm run build");
  await expect(specimen.getByRole("button", { name: "Copy command", exact: true })).toBeVisible();
  await expect(live).toHaveText("");
});

test("복사하지 못하면 버튼 이름과 낭독이 labels.failed 다", async ({ page }) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("거절"));
  });
  const specimen = page.locator(LABELS_SPECIMEN);
  await specimen.getByRole("button", { name: "Copy command", exact: true }).click();
  await expect(specimen.getByRole("button", { name: "Copy failed", exact: true })).toBeVisible();
  await expect(specimen.locator("[aria-live=polite]")).toHaveText("Copy failed");
});
