import { expect, test, type Locator, type Page } from "@playwright/test";
import { STATIC_TARGETS } from "../../../tools/registry/static-targets.mjs";

/**
 * 보증 목록 화면(guarantee.html) — #23 에서 STATIC_TARGETS 에 더한 항목이
 * Next 없는 빌드 산출물(dist)에서 그려지고 키보드로 동작하는지 본다.
 * 캔버스 예제(index.html)는 example.spec.ts 가 본다.
 */

/** 캔버스 예제가 보는 것 — #23 이전의 STATIC_TARGETS 열다섯에서 이 화면으로 옮긴 `app-shell` · `side-nav` 를 뺀 것(#85). `side-panel` 만 떠 있는 변형을 보이는 구역이 따로 있다(#25). */
const CANVAS_TARGETS = [
  "theme-static", "static-link",
  "side-panel", "icon-button", "button-link", "popover", "textarea",
  "global-nav", "context-menu", "selection-toolbar", "video-player", "guided-tour", "help-overlay",
];

/** 톤은 문서 단위라 이 화면에 구역을 둘 수 없다 — tone.html 을 tone.spec.ts 가 본다. */
const TONE_TARGETS = ["tone"];

/** #23 이 요청한 스물일곱 — 보증 목록 화면에 구역이 하나씩 있다. */
const ISSUE_23_TARGETS = [
  "alert", "sonner", "button", "avatar", "dropdown-menu", "spinner", "card", "radio-card",
  "badge", "separator", "item", "alert-dialog", "dialog", "checkbox", "switch",
  "install-snippet", "tooltip", "skeleton", "form-field", "input", "select", "scroll-area",
  "empty-state", "collapsible", "definition-list", "table", "label",
];

const CHECKBOX_NAME = "고지에 동의합니다 내용을 읽었습니다";
const SWITCH_NAME = "실험 기능 사용 아직 안정되지 않은 기능입니다";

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
});

function target(page: Page, name: string) {
  return page.locator(`section[data-target="${name}"]`);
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

test("구역 — 목록의 모든 항목이 화면에 있다", async ({ page }) => {
  const values = await page
    .locator("section[data-target]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-target") ?? ""));
  expect(new Set(values).size).toBe(values.length);
  expect(
    STATIC_TARGETS.filter(
      (name) => !values.includes(name) && !CANVAS_TARGETS.includes(name) && !TONE_TARGETS.includes(name),
    ),
  ).toEqual([]);

  for (const name of ISSUE_23_TARGETS) {
    const section = target(page, name);
    await expect(section, name).toBeVisible();
    const box = await section.boundingBox();
    expect(box?.height ?? 0, name).toBeGreaterThan(0);
  }
  expect(problems).toEqual([]);
});

test("자급 — 외부 주소 없이 실패한 요청 · 콘솔 오류 없이 뜬다", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("보증 목록");
  const [origin, ...urls] = await page.evaluate(() => [
    location.origin,
    ...performance.getEntriesByType("resource").map((entry) => entry.name),
  ]);
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter((url) => !url.startsWith(origin))).toEqual([]);
  expect(problems).toEqual([]);
});

test("Label 로 감싼 Checkbox — 이름은 라벨 글자, 라벨 누름 · Space · 직접 누름으로 바뀐다", async ({ page }) => {
  const section = target(page, "checkbox");
  const checkbox = page.getByRole("checkbox", { name: CHECKBOX_NAME, exact: true });
  await expect(checkbox).toHaveCount(1);

  const labelledBy = await checkbox.getAttribute("aria-labelledby");
  expect(labelledBy).toBeTruthy();
  await expect(section.locator("label")).toHaveAttribute("id", labelledBy!);

  await expect(checkbox).toHaveAttribute("aria-checked", "false");
  await section.getByText("고지에 동의합니다", { exact: true }).click();
  await expect(checkbox).toHaveAttribute("aria-checked", "true");

  await checkbox.focus();
  await page.keyboard.press("Space");
  await expect(checkbox).toHaveAttribute("aria-checked", "false");

  await checkbox.click();
  await expect(checkbox).toHaveAttribute("aria-checked", "true");
  // 색은 transition 으로 바뀐다 — 끝날 때까지 기다린다.
  const primary = await tokenColor(page, "--primary");
  await expect
    .poll(() => style(section.locator('[data-slot="checkbox-box"]'), "background-color"))
    .toBe(primary);
  expect(problems).toEqual([]);
});

test("Label 로 감싼 Switch — 이름은 라벨 글자, Tab 으로 닿고 라벨 누름 · Space · 직접 누름으로 바뀐다", async ({ page }) => {
  const section = target(page, "switch");
  const control = page.getByRole("switch", { name: SWITCH_NAME, exact: true });
  await expect(control).toHaveCount(1);

  const labelledBy = await control.getAttribute("aria-labelledby");
  expect(labelledBy).toBeTruthy();
  await expect(section.locator("label")).toHaveAttribute("id", labelledBy!);

  await page.getByRole("checkbox", { name: CHECKBOX_NAME, exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(control).toBeFocused();

  await expect(control).toHaveAttribute("aria-checked", "false");
  await section.getByText("실험 기능 사용", { exact: true }).click();
  await expect(control).toHaveAttribute("aria-checked", "true");

  await control.focus();
  await page.keyboard.press("Space");
  await expect(control).toHaveAttribute("aria-checked", "false");

  await control.click();
  await expect(control).toHaveAttribute("aria-checked", "true");
  // 색은 transition 으로 바뀐다 — 끝날 때까지 기다린다.
  const primary = await tokenColor(page, "--primary");
  await expect
    .poll(() => style(section.locator('[data-slot="switch-track"]'), "background-color"))
    .toBe(primary);
  expect(problems).toEqual([]);
});

test("AlertDialog · Dialog — Enter 로 열고 Escape 로 닫으면 트리거로 돌아온다", async ({ page }) => {
  const disconnect = page.getByRole("button", { name: "연결 끊기", exact: true });
  const alertDialog = page.getByRole("alertdialog", { name: "연결을 끊을까요?" });
  await disconnect.focus();
  await page.keyboard.press("Enter");
  await expect(alertDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(alertDialog).toBeHidden();
  await expect(disconnect).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(alertDialog).toBeVisible();
  await alertDialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(alertDialog).toBeHidden();

  const notice = page.getByRole("button", { name: "고지 보기", exact: true });
  const dialog = page.getByRole("dialog", { name: "고지" });
  await notice.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(notice).toBeFocused();
  expect(problems).toEqual([]);
});

test("DropdownMenu — 키보드로 열어 항목을 고르면 글자가 바뀌고 트리거로 돌아온다", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "계정 메뉴", exact: true });
  const menu = page.getByRole("menu");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "로그아웃" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(target(page, "dropdown-menu")).toContainText("메뉴 명령: 로그아웃");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(problems).toEqual([]);
});

test("Tooltip — 키보드 포커스로 보이고 Escape 로 사라진다", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "도움", exact: true });
  await page.getByRole("button", { name: "명령 복사" }).focus();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  const tip = page.getByText("보조 설명", { exact: true });
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  expect(problems).toEqual([]);
});

test("Select — 키보드로 열어 옵션을 고르면 값이 바뀐다", async ({ page }) => {
  const trigger = page.getByRole("combobox", { name: "모델" });
  await expect(trigger).toContainText("모델 A");
  await trigger.focus();
  await page.keyboard.press("Enter");
  const option = page.getByRole("option", { name: "모델 B" });
  await expect(option).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(option).toBeHidden();
  await expect(trigger).toContainText("모델 B");
  expect(problems).toEqual([]);
});

test("Collapsible — Enter 로 펼치고 다시 Enter 로 접는다", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "고급 설정", exact: true });
  const content = page.getByText("고급 설정 내용", { exact: true });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(content).toHaveCount(0);
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(content).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(content).toBeHidden();
  expect(problems).toEqual([]);
});

test("Sonner — 토스트가 뜨고 알림 영역이 aria-live 를 갖는다", async ({ page }) => {
  await page.getByRole("button", { name: "토스트 띄우기", exact: true }).click();
  await expect(page.getByText("저장했습니다", { exact: true })).toBeVisible();
  await expect(page.locator("section[aria-live]")).toHaveCount(1);
  expect(problems).toEqual([]);
});

test("폼 — RadioCard 방향키 · FormField 설명 연결 · Label htmlFor · Input", async ({ page }) => {
  const local = page.getByRole("radio", { name: "로컬" });
  const cloud = page.getByRole("radio", { name: "클라우드" });
  await expect(local).toBeChecked();
  await local.focus();
  await page.keyboard.press("ArrowDown");
  await expect(cloud).toBeChecked();
  await expect(local).not.toBeChecked();

  const apiKey = page.getByRole("textbox", { name: "API 키" });
  const describedBy = await apiKey.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  await expect(page.locator(`[id="${describedBy}"]`)).toHaveText("설정에서 확인합니다");

  const displayName = page.getByRole("textbox", { name: "표시 이름", exact: true });
  await displayName.fill("차");
  await expect(displayName).toHaveValue("차");
  const search = page.getByRole("textbox", { name: "검색어", exact: true });
  await search.fill("연결");
  await expect(search).toHaveValue("연결");
  expect(problems).toEqual([]);
});

test("그 밖 — InstallSnippet · ScrollArea · Button · 정적 항목", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const command = "npx shadcn add @bhcha/button";
  await page.getByRole("button", { name: "명령 복사" }).click();
  await expect(page.getByRole("button", { name: "복사됨" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(command);

  const viewport = target(page, "scroll-area").locator('[data-slot="scroll-area-viewport"]');
  const sizes = await viewport.evaluate((node) => [node.scrollHeight, node.clientHeight]);
  expect(sizes[0]).toBeGreaterThan(sizes[1]);
  await viewport.focus();
  await page.keyboard.press("End");
  await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "연결 확인", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(target(page, "button")).toContainText("누름 1회");

  await expect(page.getByRole("alert").getByText("연결 안내", { exact: true })).toBeVisible();
  await expect(page.getByRole("status", { name: "불러오는 중" })).toBeVisible();
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("cell", { name: "연결 1", exact: true })).toBeVisible();
  const definitions = target(page, "definition-list");
  await expect(definitions.locator("dt")).toHaveText("모델");
  await expect(definitions.locator("dd")).toHaveText("모델 A");
  for (const [name, text] of [
    ["avatar", "CB"],
    ["badge", "연결됨"],
    ["card", "카드 본문"],
    ["item", "대화 1"],
    ["empty-state", "대화가 없습니다"],
  ]) {
    await expect(target(page, name).getByText(text, { exact: true }), name).toBeVisible();
  }
  for (const slot of ["separator", "skeleton"]) {
    const box = await target(page, slot).locator(`[data-slot="${slot}"]`).boundingBox();
    expect(box && box.width > 0 && box.height > 0, slot).toBe(true);
  }
  expect(problems).toEqual([]);
});

test("side-nav · app-shell — 새 화면에서 쓰지 않지만 보증 목록에 있는 동안은 그대로 동작한다", async ({ page }) => {
  const nav = target(page, "side-nav").getByRole("navigation", { name: "문서함" });
  await expect(nav.locator('[aria-current="page"]')).toContainText("초안");
  await nav.getByRole("button", { name: "검토" }).click();
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(nav.locator('[aria-current="page"]')).toContainText("검토");
  await expect(nav.locator('[aria-disabled="true"]')).toHaveText("마감");

  const shell = target(page, "app-shell");
  await expect(shell.locator("aside")).toHaveCSS("background-color", "rgb(250, 250, 250)");
  await expect(shell.locator("aside")).toContainText("옆 메뉴 자리");
  await expect(shell.locator("main")).toContainText("작업 영역 자리");
  expect(problems).toEqual([]);
});
