import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { contrast, denseContext, expectRingOnBand, focusRingSamples, labelLayout, paint } from "./focus-ring";

/**
 * /design#interaction-states — Button loading · FormField 연결을 실제 조작으로 검사한다.
 * 처리 중 버튼은 aria-disabled 라 Playwright 의 click 은 기다리기만 한다.
 * 중복 실행 검사는 그래서 실제 마우스 좌표 클릭(page.mouse)과 키보드로 보낸다.
 */

function section(page: Page) {
  return page.locator('section[aria-labelledby="interaction-states"]');
}

function specimen(page: Page, name: string, state: string) {
  return section(page).locator(
    `[data-specimen="${name}"][data-specimen-state="${state}"]`,
  );
}

async function size(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("요소가 화면에 그려지지 않았다");
  return { width: box.width, height: box.height };
}

async function mouseClickCenter(page: Page, locator: Locator, clickCount = 1) {
  // focus() 는 긴 카탈로그의 요소를 화면 안으로 스크롤한다고 보장하지 않는다.
  // 화면 위쪽 끝에 걸치면 sticky 상단 내비가 요소를 덮어 클릭이 내비에 떨어지므로 가운데로 올린다.
  await locator.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(locator).toBeInViewport();
  const box = await locator.boundingBox();
  if (!box) throw new Error("요소가 화면에 그려지지 않았다");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount });
}

/** 느린 기계에서는 그려진 뒤에도 잠시 누름이 듣지 않는다. React 가 그 요소에 붙을 때까지 기다린다. */
async function hydrated(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))))
    .toBe(true);
}

/** aria-describedby 가 가리키는 요소들의 글자. 없는 id 는 null 로 드러난다. */
async function describedTexts(locator: Locator) {
  return locator.evaluate((node) =>
    (node.getAttribute("aria-describedby") ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? null),
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  await section(page).scrollIntoViewIfNeeded();
});

test("loading 은 진짜 disabled 와 구별되고 크기·포커스를 지킨다", async ({ page }) => {
  const states = specimen(page, "button.tsx", "loading · 기본 / 비활성 / 처음부터 처리 중");
  const idle = states.locator("button:not([data-loading]):not([disabled])").first();
  const disabled = states.locator("button[disabled]");
  const loading = states.locator("button[data-loading]").first();

  await expect(disabled).toBeDisabled();
  await expect(disabled).not.toHaveAttribute("aria-busy", /.*/);

  // 처음부터 처리 중 — 네이티브 disabled 가 아니라 aria-disabled + aria-busy.
  await expect(loading).not.toHaveAttribute("disabled", /.*/);
  await expect(loading).toHaveAttribute("aria-busy", "true");
  await expect(loading).toHaveAttribute("aria-disabled", "true");
  await expect(loading).toHaveAccessibleName("저장");
  await expect(loading).toHaveAccessibleDescription("처리 중");
  await expect(loading.locator('[data-slot="button-spinner"]')).toBeVisible();
  await expect(loading.locator('[data-slot="button-label"]')).toHaveCSS("opacity", "0");

  // 같은 라벨 · 같은 variant 라면 처리 중이어도 폭과 높이가 같다.
  expect(await size(loading)).toEqual(await size(idle));
  // 처리 중 버튼은 색을 바꾸지 않는다(비활성 토큰을 쓰지 않는다).
  const idleBg = await idle.evaluate((node) => getComputedStyle(node).backgroundColor);
  await expect(loading).toHaveCSS("background-color", idleBg);

  // Tab 순서: 기본 → (비활성은 건너뜀) → 처리 중 버튼에 포커스가 들어간다.
  await idle.focus();
  await page.keyboard.press("Tab");
  await expect(loading).toBeFocused();
});

test("움직임 줄이기에서는 스피너 대신 상태 문구가 보이고 크기는 같다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const states = specimen(page, "button.tsx", "loading · 기본 / 비활성 / 처음부터 처리 중");
  const idle = states.locator("button:not([data-loading]):not([disabled])").first();
  const loading = states.locator("button[data-loading]").first();

  await expect(loading.locator('[data-slot="button-spinner"]')).toBeHidden();
  await expect(loading.locator('[data-slot="button-loading"]')).toHaveText("처리 중");
  await expect(loading.locator('[data-slot="button-loading"]').getByText("처리 중", { exact: true })).toBeVisible();
  expect(await size(loading)).toEqual(await size(idle));
});

test("비동기 실패 후 재시도 — 처리 중 클릭·Enter·Space 가 중복 실행되지 않는다", async ({ page }) => {
  // 검증 속도에 따라 예제의 1.2초 처리가 끝나지 않도록 작업 시간만 직접 진행한다.
  await page.clock.install({ time: new Date("2026-11-11T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-11T00:00:01Z"));
  const retry = specimen(page, "button.tsx", "비동기 실패 후 재시도");
  const button = retry.getByRole("button", { name: /동기화/ });
  const runs = retry.getByText(/^실행 횟수 \d+$/);
  const status = retry.locator("p[role=status]");
  const before = await size(button);

  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName("동기화");
  await expect(button).toHaveAccessibleDescription("처리 중");
  await expect(status).toHaveText("동기화 중입니다.");
  expect(await size(button)).toEqual(before);

  // 처리 중 — 키보드 · 실제 마우스 클릭 · 더블 클릭이 모두 무시된다.
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await mouseClickCenter(page, button);
  await mouseClickCenter(page, button, 2);
  await expect(runs).toHaveText("실행 횟수 1");
  await expect(button).toBeFocused();

  // 실패 — 버튼이 돌아오고 포커스가 남아 있으며 안내가 status 로 나온다.
  await page.clock.fastForward(1500);
  await expect(button).not.toHaveAttribute("aria-busy", /.*/, { timeout: 5_000 });
  await expect(status).toHaveText("동기화하지 못했습니다. 다시 시도하세요.");
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName("다시 동기화");
  await expect(runs).toHaveText("실행 횟수 1");

  // 재시도 — 더블 클릭해도 한 번만 실행되고 성공한다.
  await mouseClickCenter(page, button, 2);
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(runs).toHaveText("실행 횟수 2");
  await page.clock.fastForward(1500);
  await expect(button).not.toHaveAttribute("aria-busy", /.*/, { timeout: 5_000 });
  await expect(status).toHaveText("동기화했습니다.");
  await expect(runs).toHaveText("실행 횟수 2");
});

test("네이티브 폼 제출 — pending 중 암시적 제출과 클릭이 막힌다", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-11T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-11T00:00:01Z"));
  const form = specimen(page, "button.tsx · form", "네이티브 폼 제출 · useFormStatus");
  const input = form.getByRole("textbox", { name: /작업 제목/ });
  const submit = form.getByRole("button", { name: /제출/ });
  const count = form.getByText(/^제출 횟수 \d+$/);
  const before = await size(submit);

  await input.focus();
  await page.keyboard.press("Enter");
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await expect(submit).toHaveAccessibleName("제출");
  await expect(submit).toHaveAccessibleDescription("제출 중");
  await expect(form.locator("p[role=status]")).toHaveText("제출 중입니다.");
  expect(await size(submit)).toEqual(before);

  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await mouseClickCenter(page, submit);
  await expect(input).toBeFocused();

  // React 폼 Action의 일반 상태 갱신은 처리 완료와 함께 반영될 수 있다.
  // 중복 입력의 최종 실행 횟수를 완료 뒤 검사한다.
  await page.clock.fastForward(1500);
  await expect(submit).not.toHaveAttribute("aria-busy", /.*/, { timeout: 5_000 });
  await expect(form.locator("p[role=status]")).toHaveText('"릴리스 노트 정리" 을 제출했습니다.');
  await expect(count).toHaveText("제출 횟수 1");

  // 끝난 뒤에는 다시 제출된다 — 막힘이 남지 않는다.
  await submit.click();
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await page.clock.fastForward(1500);
  await expect(count).toHaveText("제출 횟수 2");
});

test("FormField — 도움말·오류·기존 id·비활성 이유가 컨트롤 설명으로 이어진다", async ({ page }) => {
  const fields = specimen(page, "form-field.tsx", "도움말 / 오류 / 기존 id / 비활성 이유");

  const repo = fields.getByRole("textbox", { name: /저장소 이름/ });
  await expect(repo).toHaveAccessibleDescription("소문자와 하이픈만 씁니다.");
  expect(await describedTexts(repo)).toEqual(["소문자와 하이픈만 씁니다."]);
  await expect(repo).not.toHaveAttribute("aria-invalid", /.*/);

  const url = fields.getByRole("textbox", { name: /배포 주소/ });
  await expect(url).toHaveAttribute("aria-invalid", "true");
  expect(await describedTexts(url)).toEqual(["https:// 로 시작해야 합니다."]);
  // 오류가 있으면 도움말은 없고 오류 문구는 alert 하나로만 알린다.
  const alert = fields.getByRole("alert");
  await expect(alert).toHaveText("https:// 로 시작해야 합니다.");
  await expect(alert).not.toHaveAttribute("aria-live", /.*/);

  const ref = fields.getByRole("textbox", { name: /참조 코드/ });
  await expect(ref).toHaveAttribute("id", "interaction-ref-code");
  await expect(ref).toHaveAttribute("aria-describedby", /^interaction-ref-note \S+$/);
  expect(await describedTexts(ref)).toEqual([
    "호출자가 붙인 설명 — 그대로 남는다.",
    "세 글자 대문자입니다.",
  ]);
  await expect(fields.locator('label[for="interaction-ref-code"]')).toHaveCount(1);

  const channel = fields.getByRole("combobox", { name: /배포 채널/ });
  await expect(channel).toBeDisabled();
  await expect(channel).toHaveAccessibleDescription("관리자만 배포 채널을 바꿀 수 있습니다.");
  await expect(fields.getByText("관리자만 배포 채널을 바꿀 수 있습니다.")).toBeVisible();

  const reviewer = fields.getByRole("textbox", { name: /검토자/ });
  await expect(reviewer).toHaveAccessibleDescription("함수 children 으로 연결 속성을 직접 펼친다.");

  // 비활성 컨트롤은 Tab 정지점이 되지 않는다.
  await ref.focus();
  await page.keyboard.press("Tab");
  await expect(reviewer).toBeFocused();

  // 자동 id 는 표본 안에서 겹치지 않고, 라벨이 실제 컨트롤을 가리킨다.
  const ids = await fields
    .locator("input, select, textarea")
    .evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(ids.every(Boolean)).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) {
    await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
    await expect(fields.locator(`label[for="${id}"]`)).toHaveCount(1);
  }
});

test("FormField 오류 복구 — 오류가 생기고 고쳐지면 설명과 aria-invalid 가 따라온다", async ({ page }) => {
  const recovery = specimen(page, "form-field.tsx", "오류 복구");
  const email = recovery.getByRole("textbox", { name: /알림 이메일/ });
  const check = recovery.getByRole("button", { name: "주소 확인" });

  await expect(email).toHaveAccessibleDescription("결과를 받을 주소입니다.");
  await expect(email).not.toHaveAttribute("aria-invalid", /.*/);

  await email.fill("design-team");
  await check.click();
  await expect(recovery.getByRole("alert")).toHaveText("이메일 주소에 @ 가 없습니다.");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("이메일 주소에 @ 가 없습니다.");

  await email.fill("design@example.com");
  await check.click();
  await expect(recovery.getByRole("alert")).toHaveCount(0);
  await expect(email).not.toHaveAttribute("aria-invalid", /.*/);
  await expect(email).toHaveAccessibleDescription("결과를 받을 주소입니다.");
});

/** SideNav 항목 모양 비교에 쓰는 계산값. */
async function itemLook(locator: Locator) {
  return locator.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      height: node.getBoundingClientRect().height,
      backgroundColor: style.backgroundColor,
      color: style.color,
      fontWeight: style.fontWeight,
      fontSize: style.fontSize,
    };
  });
}

test("SideNav 동작 항목 — 누르거나 Enter 로 선택이 옮겨 가고 비활성 항목은 건너뛴다", async ({ page }) => {
  const nav = specimen(page, "side-nav.tsx · 동작 항목", "앱 상태 선택 (button)");
  const canvas = nav.getByRole("button", { name: "캔버스" });
  const drafts = nav.getByRole("button", { name: "초안" });

  await expect(canvas).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);

  await drafts.click();
  await expect(drafts).toHaveAttribute("aria-current", "page");
  await expect(canvas).not.toHaveAttribute("aria-current", /.*/);
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);

  await canvas.focus();
  await page.keyboard.press("Enter");
  await expect(canvas).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);

  // 비활성 "보관함"은 버튼이 아니고 Tab 정지점도 아니다.
  await expect(nav.getByRole("button", { name: "보관함" })).toHaveCount(0);
  await expect(nav.locator('[aria-disabled="true"]')).toHaveText("보관함");
  await drafts.focus();
  await page.keyboard.press("Tab");
  expect(await nav.evaluate((node) => node.contains(document.activeElement))).toBe(false);
});

test("SideNav 동작 항목의 모양이 같은 density 의 링크 항목과 같다", async ({ page }) => {
  const action = specimen(page, "side-nav.tsx · 동작 항목", "앱 상태 선택 (button)");
  const link = page.locator('[data-specimen="side-nav.tsx · density"]');

  const actionCurrent = action.getByRole("button", { name: "캔버스" });
  const actionIdle = action.getByRole("button", { name: "초안" });
  const linkCurrent = link
    .locator('nav[aria-labelledby="density-default-demo-doc-learn"]')
    .getByRole("link", { name: "변환 단계" });
  const linkIdle = link
    .locator('nav[aria-labelledby="density-default-demo-doc-ref"]')
    .getByRole("link", { name: "스키마" });

  await expect(linkCurrent).toHaveAttribute("aria-current", "page");
  await expect(actionCurrent).toHaveAttribute("aria-current", "page");
  expect(await itemLook(actionCurrent)).toEqual(await itemLook(linkCurrent));
  expect(await itemLook(actionIdle)).toEqual(await itemLook(linkIdle));
});

test("Popover — 키보드로 열고 Escape 로 닫으면 포커스가 트리거로 돌아온다", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "Popover", exact: true });
  const content = page.locator('[data-slot="popover-content"]');

  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(content).toBeVisible();
  await expect(content).toContainText("이 화면의 상태");

  await page.keyboard.press("Escape");
  await expect(content).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("Next 앱의 링크는 그대로 next/link 다 — 눌러도 문서를 새로 불러오지 않는다", async ({ page }) => {
  await page.evaluate(() => {
    (window as unknown as { __softNav?: boolean }).__softNav = true;
  });
  const close = page
    .locator('[data-specimen="side-panel.tsx"]')
    .getByRole("link", { name: "패널 닫기" });
  await expect(close).toHaveAttribute("href", "/design#panels");

  await close.click();
  await expect(page).toHaveURL(/\/design#panels$/);
  expect(
    await page.evaluate(() => (window as unknown as { __softNav?: boolean }).__softNav),
  ).toBe(true);
});

test("ContextMenu — 표본에서 우클릭해 고른 명령이 결과 줄에 남고, Escape 는 작업 영역으로 포커스를 돌린다", async ({ page }) => {
  const sample = specimen(page, "context-menu.tsx", "지점에서 열기 · 빈 곳 / 기존 항목");
  const area = sample.getByRole("group", { name: "캔버스 표본" });
  const result = sample.getByTestId("context-menu-result");
  const menu = page.getByRole("menu", { name: "캔버스 표본 메뉴" });

  await area.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(result).toHaveText("아직 실행한 명령이 없다");
  const box = await area.boundingBox();
  if (!box) throw new Error("작업 영역이 그려지지 않았다");
  const x = Math.round(box.x + box.width * 0.8);
  const y = Math.round(box.y + box.height * 0.8);

  await page.mouse.click(x, y, { button: "right" });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "메모" }).click();
  await expect(menu).toHaveCount(0);
  await expect(result).toHaveText(`마지막 명령: 메모 · 위치 ${x}, ${y}`);

  await page.mouse.click(x, y, { button: "right" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(area).toBeFocused();
  await expect(result).toHaveText(`마지막 명령: 메모 · 위치 ${x}, ${y}`);
});

test("SelectionToolbar — 표본에서 고른 항목 위에 뜨고, 스크롤로 위 자리가 없어지면 아래로 가며, 다시 누르면 사라진다", async ({ page }) => {
  const sample = specimen(page, "selection-toolbar.tsx", "선택 따라가기 · 뒤집기 · 넘침");
  const stage = sample.getByTestId("selection-stage");
  const result = sample.getByTestId("selection-toolbar-result");
  const bar = page.getByRole("toolbar", { name: "선택 도구" });
  const storyboard = sample.getByRole("button", { name: "스토리보드" });

  await stage.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(result).toHaveText("아직 실행한 명령이 없다");
  await expect(bar).toHaveCount(0);

  await storyboard.click();
  await expect(storyboard).toHaveAttribute("aria-pressed", "true");
  await expect(bar).toHaveAttribute("data-side", "top");
  await expect(bar.getByRole("button")).toHaveText(["크게 보기", "컷 분리", "더 보기", "삭제"]);
  const [above, target] = await Promise.all([bar.boundingBox(), storyboard.boundingBox()]);
  expect(above!.y + above!.height).toBeLessThanOrEqual(target!.y);

  await bar.getByRole("button", { name: "컷 분리" }).click();
  await expect(result).toHaveText("마지막 명령: 컷 분리 · 대상 스토리보드 · 1회");
  await expect(storyboard).toHaveAttribute("aria-pressed", "true");

  // 항목이 영역 위 끝 가까이 오도록 스크롤 — 위 자리가 없어 아래로 뒤집힌다.
  await stage.evaluate((node) => {
    const button = [...node.querySelectorAll("button")].find((b) => b.textContent === "스토리보드")!;
    node.scrollTop += button.getBoundingClientRect().top - node.getBoundingClientRect().top - 8;
  });
  await expect(bar).toHaveAttribute("data-side", "bottom");
  const [below, moved] = await Promise.all([bar.boundingBox(), storyboard.boundingBox()]);
  expect(below!.y).toBeGreaterThanOrEqual(moved!.y + moved!.height);

  await storyboard.click();
  await expect(storyboard).toHaveAttribute("aria-pressed", "false");
  await expect(bar).toHaveCount(0);
});

test("SelectionToolbar — Alt+F10 으로 들어가고 Escape 로 들어오기 전 항목 버튼에 포커스가 돌아온다", async ({ page }) => {
  const sample = specimen(page, "selection-toolbar.tsx", "선택 따라가기 · 뒤집기 · 넘침");
  const bar = page.getByRole("toolbar", { name: "선택 도구" });
  const image = sample.getByRole("button", { name: "이미지" });

  await sample.getByTestId("selection-stage").evaluate((node) => node.scrollIntoView({ block: "center" }));
  await image.click();
  await expect(bar).toBeVisible();
  await image.focus();
  await expect(image).toBeFocused();

  await page.keyboard.press("Alt+F10");
  await expect(bar.getByRole("button", { name: "크게 보기" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(bar.getByRole("button", { name: "생성" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(image).toBeFocused();
  await expect(bar).toBeVisible();
});

function videoSample(page: Page, name: string) {
  return specimen(page, "video-player.tsx", "재생 · 탐색 · 열 수 없음").getByRole("group", { name });
}

function videoParts(player: Locator) {
  return {
    toggle: player.locator('[data-slot="video-player-toggle"]'),
    seek: player.getByRole("slider", { name: "재생 위치" }),
    time: player.locator('[data-slot="video-player-time"]'),
    shownTime: player.locator('[data-slot="video-player-time"] [aria-hidden="true"]'),
    status: player.getByRole("status"),
  };
}

test("VideoPlayer — 길이를 알기 전에는 --:-- 이고 탐색 막대가 비활성이며, 재생하면 길이가 채워진다", async ({ page }) => {
  const player = videoSample(page, "표본 영상");
  const { toggle, seek, time, shownTime } = videoParts(player);
  await player.evaluate((node) => node.scrollIntoView({ block: "center" }));

  await expect(shownTime).toHaveText("--:-- / --:--");
  await expect(time).toContainText("길이 확인 전");
  await expect(seek).toBeDisabled();
  await expect(seek).toHaveAttribute("aria-valuetext", "길이 확인 전");
  const text = await specimen(page, "video-player.tsx", "재생 · 탐색 · 열 수 없음").textContent();
  expect(text).not.toMatch(/NaN|Infinity/);

  await expect(toggle).toHaveAccessibleName("재생");
  await expect(toggle).toBeEnabled();
  await toggle.click();
  await expect(time).toHaveText(/^00:0[0-2] \/ 00:15$/);
  await expect(seek).toBeEnabled();
  await player.getByRole("button", { name: "일시정지" }).click();
  await expect(toggle).toHaveAccessibleName("재생");
});

test("VideoPlayer — 응답이 늦으면 300ms 뒤 불러오는 중 안내가 보이고, 받으면 사라진다", async ({ page }) => {
  await page.route("**/sample-clip.webm", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  const player = videoSample(page, "표본 영상");
  const { toggle, shownTime, status } = videoParts(player);
  await player.evaluate((node) => node.scrollIntoView({ block: "center" }));

  await toggle.click();
  await expect(status).toHaveText("영상을 불러오는 중");
  await expect(player).toHaveAttribute("data-status", "loading");
  await expect(shownTime).toHaveText("--:-- / --:--");
  await expect(player).toHaveAttribute("data-controls", "visible");

  await expect(player).toHaveAttribute("data-status", "ready", { timeout: 10_000 });
  await expect(status).toHaveText("");
  await player.getByRole("button", { name: "일시정지" }).click();
});

test("VideoPlayer — 열 수 없는 주소는 안내와 다시 시도 버튼을 보이고 탐색 막대는 비활성이다", async ({ page }) => {
  const player = videoSample(page, "열 수 없는 영상");
  const { toggle, seek, shownTime, status } = videoParts(player);
  await player.evaluate((node) => node.scrollIntoView({ block: "center" }));

  await toggle.click();
  await expect(status).toHaveText("영상을 열 수 없습니다");
  await expect(player).toHaveAttribute("data-status", "error");
  await expect(toggle).toHaveAccessibleName("다시 시도");
  await expect(seek).toBeDisabled();
  await expect(shownTime).toHaveText("--:-- / --:--");
});

function tourSample(page: Page) {
  return specimen(page, "guided-tour.tsx", "단계 · 직접 해보기 · 대상 없음");
}

function tourParts(page: Page) {
  const card = page.getByRole("dialog");
  return {
    card,
    progress: card.locator('[data-slot="guided-tour-progress"] [aria-hidden="true"]'),
    task: card.locator('[data-slot="guided-tour-task"]'),
    previous: card.locator('[data-slot="guided-tour-previous"]'),
    next: card.locator('[data-slot="guided-tour-next"]'),
  };
}

/** 어두운 띠 넷에서 되짚은 밝은 구멍(위 띠 높이 · 왼쪽 띠 폭 · 오른쪽 띠 x · 아래 띠 y). */
async function tourHole(page: Page) {
  return page.evaluate(() => {
    const edge = (name: string) =>
      document.querySelector(`[data-slot="guided-tour-dim"][data-edge="${name}"]`)!.getBoundingClientRect();
    const [top, right, bottom, left] = ["top", "right", "bottom", "left"].map(edge);
    return { x: left.width, y: top.height, width: right.x - left.width, height: bottom.y - top.height };
  });
}

/** 구멍이 대상 사각형 ± 8px 와 같아질 때까지(±1px) 기다린다. */
async function expectTourHole(page: Page, locator: Locator) {
  await expect
    .poll(async () => {
      const [hole, box] = await Promise.all([tourHole(page), locator.boundingBox()]);
      if (!box) return false;
      return (
        Math.abs(hole.x - (box.x - 8)) <= 1 &&
        Math.abs(hole.y - (box.y - 8)) <= 1 &&
        Math.abs(hole.width - (box.width + 16)) <= 1 &&
        Math.abs(hole.height - (box.height + 16)) <= 1
      );
    })
    .toBe(true);
}

test("GuidedTour — 표본: 단계를 오가고, 컷을 골라야 다음이 켜지며, 대상이 사라져도 끝낼 수 있다", async ({ page }) => {
  const sample = tourSample(page);
  const { card, progress, task, previous, next } = tourParts(page);
  const result = sample.getByTestId("guided-tour-result");
  const cut = sample.getByRole("button", { name: "컷 02" });
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(result).toHaveText("아직 투어를 시작하지 않았다");

  await sample.getByRole("button", { name: "투어 시작" }).click();
  await expect(progress).toHaveText("1 / 3");
  await expect(result).toHaveText("진행 중 · 1 / 3");
  await next.click();
  await expect(progress).toHaveText("2 / 3");
  await expect(task).toHaveAttribute("data-state", "todo");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await mouseClickCenter(page, next);
  await expect(progress).toHaveText("2 / 3");

  await cut.click();
  await expect(task).toHaveAttribute("data-state", "done");
  await expect(task).toContainText("컷을 선택했습니다");
  await next.click();
  await expect(progress).toHaveText("3 / 3");
  await expectTourHole(page, sample.getByTestId("guided-tour-picked"));

  // 다시 눌러 해제 — 대상이 사라져도 카드와 버튼이 남는다.
  await cut.click();
  await expect(card).toHaveAttribute("data-target", "missing");
  await expect(card.locator('[data-slot="guided-tour-missing"]')).toBeVisible();
  await previous.click();
  await expect(progress).toHaveText("2 / 3");
  await cut.click();
  await next.click();
  await expect(progress).toHaveText("3 / 3");
  await next.click();
  await expect(card).toHaveCount(0);
  await expect(result).toHaveText("완료 · 선택한 컷 02");
});

test("GuidedTour — 페이지를 스크롤하면 강조와 안내가 대상을 따라간다", async ({ page }) => {
  const sample = tourSample(page);
  const { card, progress, next } = tourParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await sample.getByRole("button", { name: "투어 시작" }).click();
  await next.click();
  await expect(progress).toHaveText("2 / 3");
  const cuts = sample.getByRole("group", { name: "스토리보드 컷" });
  await expectTourHole(page, cuts);

  const before = { hole: await tourHole(page), card: await card.boundingBox() };
  await page.evaluate(() => window.scrollBy(0, 40));
  await expect.poll(async () => (await tourHole(page)).y).toBe(before.hole.y - 40);
  await expect.poll(async () => (await card.boundingBox())?.y).toBe(before.card!.y - 40);
  await expectTourHole(page, cuts);
});

test("GuidedTour — 키보드: 열면 안내로, F6 으로 대상과 안내를 오가고, Escape 로 끝내면 시작 버튼으로 돌아온다", async ({ page }) => {
  const sample = tourSample(page);
  const { card } = tourParts(page);
  const start = sample.getByRole("button", { name: "투어 시작" });
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));

  await start.focus();
  await page.keyboard.press("Enter");
  await expect(card).toBeFocused();
  await page.keyboard.press("F6");
  await expect(sample.getByRole("button", { name: "컷 01" })).toBeFocused();
  await page.keyboard.press("F6");
  await expect(card).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(start).toBeFocused();
  await expect(sample.getByTestId("guided-tour-result")).toHaveText("건너뜀(Escape)");
});

function helpSample(page: Page) {
  return specimen(page, "help-overlay.tsx", "기본 3개 · 밀집 14개 · 대상 없음");
}

function helpParts(page: Page) {
  const panel = page.locator('[data-slot="help-overlay"]');
  return {
    panel,
    dialog: page.getByRole("dialog", { name: "도움말" }),
    list: panel.locator('[data-slot="help-overlay-list"]'),
    rows: panel.locator('[data-slot="help-overlay-item"]'),
    badges: page.locator('[data-slot="help-overlay-badge"]'),
    leaders: page.locator('[data-slot="help-overlay-leader"]'),
    outline: page.locator('[data-slot="help-overlay-outline"]'),
    backdrop: page.locator('[data-slot="help-overlay-backdrop"]'),
    restart: panel.locator('[data-slot="help-overlay-restart"]'),
    close: panel.locator('[data-slot="help-overlay-close"]'),
  };
}

type Box = { x: number; y: number; width: number; height: number };

function intersects(a: Box, b: Box) {
  return (
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0 &&
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0
  );
}

/** 표식끼리 · 표식과 패널이 겹치지 않고, 표식이 뷰포트 안이며, data-overlaps 가 0 이다. */
async function expectNoHelpBadgeOverlap(page: Page) {
  const { panel, badges } = helpParts(page);
  await expect(panel).toHaveAttribute("data-overlaps", "0");
  const boxes = await badges.evaluateAll((nodes) =>
    nodes.map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }),
  );
  const panelBox = (await panel.boundingBox())!;
  const viewport = page.viewportSize()!;
  for (let i = 0; i < boxes.length; i += 1) {
    const b = boxes[i];
    expect(intersects(b, panelBox), `표식 ${i + 1} 과 패널`).toBe(false);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(viewport.width);
    expect(b.y + b.height).toBeLessThanOrEqual(viewport.height);
    for (let j = i + 1; j < boxes.length; j += 1) {
      expect(intersects(b, boxes[j]), `표식 ${i + 1} · ${j + 1}`).toBe(false);
    }
  }
}

/** 붙은 표식(data-shift=0)의 중심이 대상 사각형에 1px 안으로 닿을 때까지 기다린다. */
async function expectHelpBadgeAt(page: Page, item: string, target: Locator) {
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

test("HelpOverlay — 표본: 열고, 짚고, 닫으면 연 버튼으로 돌아온다", async ({ page }) => {
  const sample = helpSample(page);
  const { dialog, list, rows, badges, outline, backdrop, restart, close } = helpParts(page);
  const basic = sample.getByRole("button", { name: "도움말 열기", exact: true });
  const dense = sample.getByRole("button", { name: "밀집 도움말 열기" });
  const result = sample.getByTestId("help-overlay-result");
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(result).toContainText("닫힘");

  await basic.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(1);
  await expect(result).toContainText("열림 · 기본 3개");
  await expect(list).toBeFocused();
  await expect(dialog.getByRole("list").getByRole("listitem")).toHaveCount(3);
  await expect(badges).toHaveText(["1", "2", "3"]);
  await expectHelpBadgeAt(page, "projects", sample.getByTestId("help-target-projects"));
  await expectHelpBadgeAt(page, "add", sample.getByTestId("help-target-add"));
  await expectHelpBadgeAt(page, "chat", sample.getByTestId("help-target-chat"));
  await expectNoHelpBadgeOverlap(page);

  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(0)).toHaveAttribute("aria-current", "true");
  await expect(badges.nth(0)).toHaveAttribute("data-active", "");
  await expect(outline).toHaveCount(1);
  await page.keyboard.press("End");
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
  await expect(rows.locator('[aria-current="true"]')).toHaveCount(0);

  const axe = await new AxeBuilder({ page }).include('[data-slot="help-overlay"]').analyze();
  expect(axe.violations).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(backdrop).toHaveCount(0);
  await expect(badges).toHaveCount(0);
  await expect(basic).toBeFocused();
  await expect(result).toContainText("닫힘");

  await dense.click();
  await expect(dialog).toHaveCount(1);
  await expect(restart).toHaveCount(0);
  await close.click();
  await expect(dialog).toHaveCount(0);
  await expect(dense).toBeFocused();
});

test("HelpOverlay — 밀집 표본: 촘촘한 열넷의 번호가 겹치지 않고, 밀려난 번호는 이음선으로 이어진다", async ({ page }) => {
  const sample = helpSample(page);
  const { dialog, rows, badges, leaders, restart } = helpParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await sample.getByRole("button", { name: "밀집 도움말 열기" }).click();
  await expect(rows).toHaveCount(14);
  await expect(badges).toHaveCount(14);
  await expect(badges).toHaveText(Array.from({ length: 14 }, (_, i) => String(i + 1)));
  await expect(restart).toHaveCount(0);
  await expectNoHelpBadgeOverlap(page);

  const shifted = await badges.evaluateAll((nodes) =>
    nodes.filter((node) => Number(node.getAttribute("data-shift")) >= 1).map((node) => node.getAttribute("data-item")),
  );
  expect(shifted.length).toBeGreaterThan(0);
  await expect(leaders).toHaveCount(shifted.length);
  for (const item of shifted) {
    const letter = item!.replace("tool-", "").toUpperCase();
    // 모달 아래 화면은 접근성 트리에서 빠지므로 역할이 아닌 속성으로 집는다.
    const target = (await sample.locator(`button[aria-label="도구 ${letter}"]`).boundingBox())!;
    const line = (await page.locator(`[data-slot="help-overlay-leader"][data-item="${item}"]`).boundingBox())!;
    // 이음선의 한쪽 끝이 제 대상 사각형에 닿는다(±1px).
    const ends = [
      { x: line.x, y: line.y },
      { x: line.x + line.width, y: line.y + line.height },
    ];
    const touches = ends.some(
      (p) =>
        p.x >= target.x - 1 &&
        p.x <= target.x + target.width + 1 &&
        p.y >= target.y - 1 &&
        p.y <= target.y + target.height + 1,
    );
    expect(touches, `${item} 의 이음선`).toBe(true);
  }

  // 표식은 누름을 받지 않는다 — 표식 자리를 누르면 배경을 누른 것이라 닫힌다.
  const first = (await badges.first().boundingBox())!;
  await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
  await expect(dialog).toHaveCount(0);
});

test("HelpOverlay — 숨은 대상: 숨김 · 크기 0 · 화면 밖은 번호를 붙이지 않는다", async ({ page }) => {
  const sample = helpSample(page);
  const { dialog, rows, badges } = helpParts(page);
  const add = sample.getByTestId("help-target-add");
  const wrap = sample.getByTestId("help-target-add-wrap");
  const projects = sample.getByTestId("help-target-projects");
  const addBadge = page.locator('[data-slot="help-overlay-badge"][data-item="add"]');
  const addRow = rows.nth(1);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await sample.getByRole("button", { name: "도움말 열기", exact: true }).click();
  await expect(dialog).toHaveCount(1);
  await expect(addBadge).toHaveCount(1);

  const cases: { on: Locator; css: string }[] = [
    { on: add, css: "visibility:hidden" },
    { on: wrap, css: "display:none" },
    { on: add, css: "opacity:0" },
    { on: add, css: "width:0;min-width:0;padding:0;border:0;overflow:hidden" },
    { on: add, css: "position:fixed;left:-9999px" },
  ];
  for (const { on, css } of cases) {
    await on.evaluate((node, value) => node.setAttribute("style", value), css);
    await expect(addBadge, css).toHaveCount(0);
    await expect(addRow).toHaveAttribute("data-present", "false");
    await expect(addRow.locator('[data-slot="help-overlay-absent"]')).toHaveText("지금 화면에 없음");
    await expect(badges).toHaveText(["1", "3"]);
    await expectHelpBadgeAt(page, "projects", projects);
    await on.evaluate((node) => node.removeAttribute("style"));
    await expect(addBadge, `${css} 되돌림`).toHaveCount(1);
    await expect(addRow).toHaveAttribute("data-present", "true");
  }

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await sample.getByRole("button", { name: "대화 패널 표본" }).click();
  await sample.getByRole("button", { name: "도움말 열기", exact: true }).click();
  await expect(rows.nth(2)).toHaveAttribute("data-present", "false");
  await expect(rows.nth(2).locator('[data-slot="help-overlay-number"]')).toHaveText("3");
  await expect(badges).toHaveText(["1", "2"]);
});

test("HelpOverlay — 투어 다시 보기는 도움말이 닫힌 뒤에 재시작을 요청한다", async ({ page }) => {
  const sample = helpSample(page);
  const { dialog, restart, close } = helpParts(page);
  const restarts = sample.getByTestId("help-overlay-restarts");
  const basic = sample.getByRole("button", { name: "도움말 열기", exact: true });
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));

  // 대화상자가 아직 있는데 횟수가 1 인 순간을 기록한다.
  await page.evaluate(() => {
    const w = window as unknown as { __helpEarly: number };
    w.__helpEarly = 0;
    const check = () => {
      const count = document.querySelector('[data-testid="help-overlay-restarts"]')?.textContent;
      if (count === "1" && document.querySelector('[data-slot="help-overlay"]')) w.__helpEarly += 1;
    };
    new MutationObserver(check).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  await basic.click();
  await expect(dialog).toHaveCount(1);
  await restart.click();
  await expect(dialog).toHaveCount(0);
  await expect(restarts).toHaveText("1");
  expect(await page.evaluate(() => (window as unknown as { __helpEarly: number }).__helpEarly)).toBe(0);

  await basic.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await basic.click();
  await close.click();
  await expect(dialog).toHaveCount(0);
  await expect(restarts).toHaveText("1");
});

const CHAT_SAMPLE_STATE = "발화자 · 생성 중 · 도구 결과 · 오류 · 승인 요청";
const CHAT_ALWAYS_STATE = "승인 요청 · 계속 허용";

function chatSample(page: Page) {
  return specimen(page, "chat-message.tsx", CHAT_SAMPLE_STATE);
}

test("ChatMessage — 표본: 발화자 · 상태가 글자로 읽히고 생성 상태 전환을 한 번씩 알린다", async ({ page }) => {
  const sample = chatSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const list = sample.getByRole("list", { name: "대화 표본" });
  const items = list.getByRole("listitem");
  const region = sample.locator('[data-slot="chat-message-status"]');
  const assistant = list.locator('[data-sender="assistant"]');

  await expect(items).toHaveCount(6);
  const states = list.locator('[data-slot="chat-tool-state"]');
  await expect(states).toHaveText(["결과", "오류", "승인 대기"]);
  await expect(assistant).not.toHaveAttribute("aria-busy", /.*/);

  await sample.getByRole("button", { name: "응답 다시 생성", exact: true }).click();
  await expect(assistant).toHaveAttribute("aria-busy", "true");
  await expect(region).toHaveText("어시스턴트 응답 생성 중");
  await sample.getByRole("button", { name: "응답 완료", exact: true }).click();
  await expect(assistant).not.toHaveAttribute("aria-busy", /.*/);
  await expect(region).toHaveText("어시스턴트 응답 완료");

  const axe = await new AxeBuilder({ page })
    .include(`[data-specimen="chat-message.tsx"][data-specimen-state="${CHAT_SAMPLE_STATE}"]`)
    .analyze();
  expect(axe.violations).toEqual([]);
});

test("ChatMessage — 표본: 입력 칸이 없으면 답한 뒤 포커스가 상태 줄로 간다", async ({ page }) => {
  const sample = chatSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const request = sample.getByRole("group", { name: "도구 호출 delete_file", exact: true });
  const approve = request.getByRole("button", { name: "승인", exact: true });

  await approve.focus();
  await page.keyboard.press("Enter");
  await expect(request.getByRole("button")).toHaveCount(0);
  await expect(request.locator('[data-slot="chat-tool-state"]')).toBeFocused();
  await expect(request.locator('[data-slot="chat-tool-state"]')).toHaveText("승인됨");
  await expect(sample.getByTestId("chat-specimen-decisions")).toHaveText("1");
});

/** "승인 요청 · 계속 허용" 표본의 요청 하나와 그 버튼 셋. */
function alwaysParts(page: Page) {
  const sample = specimen(page, "chat-message.tsx", CHAT_ALWAYS_STATE);
  const request = sample.getByRole("group", { name: "도구 호출 read_file", exact: true });
  const button = (name: string) => request.getByRole("button", { name, exact: true });
  return {
    sample,
    request,
    root: sample.locator('[data-slot="chat-message-list-root"]'),
    actions: request.locator('[data-slot="chat-tool-actions"]'),
    approve: button("승인"),
    deny: button("거절"),
    always: button("이 대화에서 계속 허용"),
    again: sample.getByRole("button", { name: "다시 요청", exact: true }),
    last: sample.getByTestId("chat-always-last"),
    count: sample.getByTestId("chat-always-count"),
  };
}

test("ChatMessage — 계속 허용: 준 요청에만 세 번째 버튼이 맨 끝에 가장 약한 모양으로 보인다", async ({ page }) => {
  // 주지 않은 기존 표본은 버튼이 둘 그대로다.
  const plain = chatSample(page).getByRole("group", { name: "도구 호출 delete_file", exact: true });
  await expect(plain.getByRole("button")).toHaveText(["승인", "거절"]);

  const { sample, request, approve, deny, always } = alwaysParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(request.getByRole("button")).toHaveText(["승인", "거절", "이 대화에서 계속 허용"]);
  await expect(always).toHaveAccessibleDescription("read_file");

  // Tab 순서
  await approve.focus();
  await page.keyboard.press("Tab");
  await expect(deny).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(always).toBeFocused();

  // 강조 — 채운 면은 승인 하나, 테두리는 거절까지, 계속 허용은 면도 테두리도 없다.
  const primary = await sample.evaluate((node) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--primary)";
    node.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  const transparent = "rgba(0, 0, 0, 0)";
  await expect(approve).toHaveCSS("background-color", primary);
  await expect(deny).not.toHaveCSS("background-color", primary);
  await expect(deny).not.toHaveCSS("border-top-color", transparent);
  await expect(always).toHaveCSS("background-color", transparent);
  await expect(always).toHaveCSS("border-top-color", transparent);

  const axe = await new AxeBuilder({ page })
    .include(`[data-specimen="chat-message.tsx"][data-specimen-state="${CHAT_ALWAYS_STATE}"]`)
    .analyze();
  expect(axe.violations).toEqual([]);
});

test("ChatMessage — 계속 허용: 연달아 눌러도 답은 하나이고 승인 · 거절은 따로 전달된다", async ({ page }) => {
  const { sample, request, actions, approve, deny, always, again, last, count } = alwaysParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(always).toBeVisible();

  await actions.evaluate((node) => {
    const [approveButton, denyButton, alwaysButton] = node.querySelectorAll("button");
    for (const target of [alwaysButton, approveButton, denyButton, alwaysButton]) target.click();
  });
  await expect(last).toHaveText("계속 허용");
  await expect(count).toHaveText("1");
  await expect(request.getByRole("button")).toHaveCount(0);

  await again.click();
  await approve.click();
  await expect(last).toHaveText("승인");
  await expect(count).toHaveText("2");

  await again.click();
  await deny.click();
  await expect(last).toHaveText("거절");
  await expect(count).toHaveText("3");
});

test("ChatMessage — 계속 허용: 누른 뒤의 상태 줄 · 낭독 · 포커스가 승인과 같다", async ({ page }) => {
  const { sample, request, always, last } = alwaysParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));

  await always.focus();
  await page.keyboard.press("Enter");
  await expect(last).toHaveText("계속 허용");
  await expect(request.getByRole("button")).toHaveCount(0);
  const state = request.locator('[data-slot="chat-tool-state"]');
  await expect(state).toHaveText("승인됨");
  await expect(state).toBeFocused();
  await expect(sample.locator('[data-slot="chat-tool-call"]')).toHaveAttribute("data-state", "approved");
  await expect(sample.locator('[data-slot="chat-message-status"]')).toHaveText("read_file 승인됨");
});

test("ChatMessage — 계속 허용: 폭 332 에서는 한 줄이고 300 에서는 계속 허용만 아래 줄로 내려간다", async ({ page }) => {
  const { sample, request, root, actions, approve, deny, always } = alwaysParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));

  for (const { width, wraps } of [
    { width: 332, wraps: false },
    { width: 300, wraps: true },
  ]) {
    await root.evaluate((node, value) => {
      node.style.width = `${value}px`;
    }, width);
    const card = await edges(request);
    expect(card.width).toBeCloseTo(width, 0);
    const [first, second, third] = [await edges(approve), await edges(deny), await edges(always)];
    expect(second.top).toBeCloseTo(first.top, 1);
    if (wraps) expect(third.top).toBeGreaterThanOrEqual(first.bottom);
    else expect(third.top).toBeCloseTo(first.top, 1);
    for (const box of [first, second, third]) {
      expect(box.left).toBeGreaterThanOrEqual(card.left);
      expect(box.right).toBeLessThanOrEqual(card.right);
      expect(box.bottom).toBeLessThanOrEqual(card.bottom);
    }
    expect(await actions.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  }
});

test("ChatMessage — 계속 허용: 터치에서 세 버튼이 44px 이상이다", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3210/design");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  const { approve, deny, always } = alwaysParts(page);
  for (const button of [approve, deny, always]) {
    const box = await edges(button);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await context.close();
});

function composerSample(page: Page) {
  return specimen(page, "chat-composer.tsx", "보내기 · 중지 · 첨부");
}

function composerMediaSample(page: Page) {
  return specimen(page, "chat-composer.tsx", "그림 첨부 · 첨부만 보내기");
}

test("ChatComposer — 표본: 보내기가 중지로 바뀌고, 중지하면 응답이 중단됨으로 적힌다", async ({ page }) => {
  const sample = composerSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const input = sample.getByRole("textbox", { name: "메시지 입력" });
  const submit = sample.locator('[data-slot="chat-composer-submit"]');
  const composerRegion = sample.locator('[data-slot="chat-composer-status"]');
  const listRegion = sample.locator('[data-slot="chat-message-status"]');

  await expect(submit).toHaveText("보내기");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(sample.getByRole("list", { name: "첨부", exact: true }).getByRole("listitem")).toHaveCount(2);
  const idle = await new AxeBuilder({ page }).include('[data-specimen="chat-composer.tsx"]').analyze();
  expect(idle.violations).toEqual([]);

  await input.fill("요약해 줘");
  await input.press("Enter");
  await expect(sample.getByTestId("composer-specimen-sent")).toHaveText("1");
  await expect(submit).toHaveText("중지");
  await expect(composerRegion).toHaveText("보내기 버튼이 중지로 바뀌었습니다");
  const responding = await new AxeBuilder({ page }).include('[data-specimen="chat-composer.tsx"]').analyze();
  expect(responding.violations).toEqual([]);

  await submit.click();
  await expect(sample.getByTestId("composer-specimen-stopped")).toHaveText("1");
  await expect(sample.locator('[data-sender="assistant"]')).toContainText("중단됨");
  await expect(listRegion).toHaveText("어시스턴트 응답 중단됨");
});

test("ChatComposer — 표본: 첨부를 지우면 포커스가 다음 삭제 버튼, 마지막이면 입력 칸으로 간다", async ({ page }) => {
  const sample = composerSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));

  await sample.getByRole("button", { name: "README.md 첨부 삭제", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(sample.getByRole("button", { name: "capture.png 첨부 삭제", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sample.getByRole("textbox", { name: "메시지 입력" })).toBeFocused();
});

test("ChatComposer — 그림 첨부: 그림과 아이콘은 32px 자리의 장식이고, 없는 첨부에는 자리가 없다", async ({ page }) => {
  const sample = composerMediaSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const items = sample.getByRole("list", { name: "첨부", exact: true }).getByRole("listitem");
  const media = '[data-slot="chat-composer-attachment-media"]';

  await expect(items).toHaveCount(3);
  for (const index of [0, 1]) {
    await expect(items.nth(index).locator(media)).toHaveAttribute("aria-hidden", "true");
    expect(await size(items.nth(index).locator(media))).toEqual({ width: 32, height: 32 });
  }
  await expect(items.nth(0).locator(`${media} img`)).toHaveAttribute("alt", "");
  expect(await size(items.nth(1).locator(`${media} svg`))).toEqual({ width: 16, height: 16 });
  await expect(items.nth(2)).toContainText("메모.txt");
  await expect(items.nth(2).locator(media)).toHaveCount(0);
  for (const name of ["등대.svg", "대본.md", "메모.txt"]) {
    await expect(sample.getByRole("button", { name: `${name} 첨부 삭제`, exact: true })).toBeVisible();
  }

  const axe = await new AxeBuilder({ page })
    .include('[data-specimen="chat-composer.tsx"][data-specimen-state="그림 첨부 · 첨부만 보내기"]')
    .analyze();
  expect(axe.violations).toEqual([]);
});

const TILE_STATE = "그림 미리보기 타일";

/** 타일 표본의 자리들. 앞의 셋이 타일이고 넷째는 PDF, 다섯째는 받지 못하는 그림이다. */
function composerTileParts(page: Page) {
  const sample = specimen(page, "chat-composer.tsx", TILE_STATE);
  const items = sample.locator('[data-slot="chat-composer-attachment"]');
  return {
    sample,
    items,
    tiles: sample.locator('[data-media-display="tile"]'),
    removes: sample.locator('[data-slot="chat-composer-remove"]'),
    faces: sample.locator('[data-slot="chat-composer-remove-face"]'),
    shell: sample.locator('[data-slot="input-group"]'),
    remove: (name: string) => sample.getByRole("button", { name: `${name} 첨부 삭제`, exact: true }),
    status: sample.locator('[data-slot="chat-composer-status"]'),
    control: (name: string) => sample.getByRole("button", { name, exact: true }),
    toggle: async (name: string) => {
      const button = sample.getByRole("button", { name, exact: true });
      await hydrated(button);
      await button.click();
    },
  };
}

test("ChatComposer — 그림 타일: 64px 정사각을 그림이 채우고, 패널 폭에서 세 장이 한 줄에 놓인다", async ({ page }) => {
  const { sample, tiles, shell, toggle, remove } = composerTileParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(tiles).toHaveCount(3);
  for (const tile of await tiles.all()) {
    expect(await size(tile)).toEqual({ width: 64, height: 64 });
    const image = tile.locator("img");
    await expect(image).toHaveCSS("object-fit", "cover");
    expect(await size(image)).toEqual({ width: 62, height: 62 });
    await expect(tile.locator('[data-slot="chat-composer-attachment-preview"]')).toHaveCSS("border-radius", "12px");
  }

  const layout = async () => {
    const { frame, boxes } = await shell.evaluate((node) => {
      const box = (target: Element) => {
        const { x, y, width } = target.getBoundingClientRect();
        return { x, y, width };
      };
      return { frame: box(node), boxes: [...node.querySelectorAll('[data-media-display="tile"]')].map(box) };
    });
    expect(boxes).toHaveLength(3);
    for (const box of boxes) {
      expect(box.x).toBeGreaterThan(frame.x);
      expect(box.x + box.width).toBeLessThan(frame.x + frame.width);
    }
    return boxes.map((box) => box.y);
  };
  let tops = await layout();
  expect(new Set(tops).size).toBe(1);
  await toggle("한 줄 배치로 보기");
  await expect(sample.locator('[data-layout="inline"]')).toHaveCount(1);
  tops = await layout();
  expect(new Set(tops).size).toBe(1);
  // 이름 버튼 배치에서도 세 장이 한 줄이다.
  await toggle("이름 버튼으로 보기");
  const root = sample.locator('[data-slot="chat-composer"][data-submit-display="label"]');
  await expect(root).toHaveCount(1);
  let boxes = await labelLayout(root);
  expect(boxes.root.width).toBe(308);
  expect(boxes.tiles).toHaveLength(3);
  expect(new Set(boxes.tiles.map((tile) => tile.top)).size).toBe(1);
  for (const tile of boxes.tiles) {
    expect(tile.left).toBeGreaterThan(boxes.shell.left);
    expect(tile.right).toBeLessThan(boxes.shell.right);
  }
  // 세 장이 들어가도록 껍데기가 줄을 다 쓰고, 버튼은 아래 줄 오른쪽 끝이다.
  expect(boxes.shell.width).toBe(308);
  expect(boxes.submit.top).toBeGreaterThanOrEqual(boxes.shell.bottom);
  expect(boxes.submit.right).toBe(boxes.root.right);

  // 두 장이면 전과 같다 — 버튼이 껍데기 오른쪽 옆, 아래 끝이 같다.
  await remove("지도.png").click();
  boxes = await labelLayout(root);
  expect(boxes.tiles).toHaveLength(2);
  expect(boxes.tiles[1].top).toBe(boxes.tiles[0].top);
  expect(boxes.submit.left).toBe(boxes.shell.right + 8);
  expect(boxes.submit.bottom).toBe(boxes.shell.bottom);
  expect(boxes.shell.width + 8 + boxes.submit.width).toBeCloseTo(308, 1);
});

test("ChatComposer — 그림 타일: 이름은 읽어 주는 이름과 툴팁에 남고, 비활성이거나 지울 수 없어도 남는다", async ({ page }) => {
  const { sample, tiles, removes, faces, toggle } = composerTileParts(page);
  const names = async () => {
    for (const [index, name] of ["등대.png, 1.2MB", "항구.png, 860KB", "지도.png"].entries()) {
      const image = tiles.nth(index).getByRole("img", { name, exact: true });
      await expect(image).toHaveCount(1);
      await expect(image).toHaveAttribute("title", name);
      await expect(tiles.nth(index)).toHaveText("");
    }
  };
  await names();
  await expect(sample.getByRole("button", { name: "등대.png 첨부 삭제", exact: true })).toBeVisible();
  const axe = await new AxeBuilder({ page }).include(`[data-specimen-state="${TILE_STATE}"]`).analyze();
  expect(axe.violations).toEqual([]);

  await toggle("비활성으로 보기");
  await expect(removes.first()).toBeDisabled();
  await expect(removes.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  // 비활성 면도 불투명해서 그림이 비치지 않는다.
  await expect(faces.first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await names();
  await toggle("지우기 없이 보기");
  await expect(removes).toHaveCount(0);
  await names();
});

test("ChatComposer — 그림 타일: 파일은 넓은 행 그대로고, 받지 못하는 그림도 이유 글이 보이는 넓은 행이다", async ({ page }) => {
  const { items } = composerTileParts(page);
  const media = '[data-slot="chat-composer-attachment-media"]';
  const [file, broken] = [items.nth(3), items.nth(4)];
  for (const item of [file, broken]) {
    await expect(item).not.toHaveAttribute("data-media-display");
    await expect(item.locator('[data-slot="item"]')).toHaveCount(1);
    await expect(item.locator(media)).toHaveAttribute("aria-hidden", "true");
    expect(await size(item.locator(media))).toEqual({ width: 32, height: 32 });
  }
  await expect(file).toContainText("계약서.pdf");
  await expect(broken).toHaveAttribute("data-invalid", "true");
  await expect(broken).toContainText("큰그림.png");
  await expect(broken.locator('[data-slot="chat-composer-attachment-reason"]')).toHaveText("20MB 를 넘어 보낼 수 없습니다");
  expect(await describedTexts(broken.getByRole("button"))).toEqual(["20MB 를 넘어 보낼 수 없습니다"]);
});

test("ChatComposer — 그림 타일: 지우면 포커스가 타일과 넓은 행을 차례로 옮겨 입력 칸까지 간다", async ({ page }) => {
  const { sample } = composerTileParts(page);
  const remove = (name: string) => sample.getByRole("button", { name: `${name} 첨부 삭제`, exact: true });
  await hydrated(remove("등대.png"));
  await remove("등대.png").focus();
  await page.keyboard.press("Enter");
  await expect(sample.locator('[data-slot="chat-composer-status"]')).toHaveText("등대.png 첨부 삭제됨");
  for (const name of ["항구.png", "지도.png", "계약서.pdf", "큰그림.png"]) {
    await expect(remove(name)).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(sample.getByRole("textbox", { name: "타일 표본 메시지 입력" })).toBeFocused();
});

test("ChatComposer — 그림 타일: 삭제 면은 그림과 무관하게 불투명한 반전 면이고 포커스 표시가 타일 안에 든다", async ({ page }) => {
  const { sample, removes, faces } = composerTileParts(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const face = faces.first();
  const token = (name: string) =>
    sample.evaluate((node, value) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${value})`;
      node.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }, name);
  const place = async () => {
    const { width, height, top, right } = await face.evaluate((node) => {
      const own = node.getBoundingClientRect();
      const tile = node.closest("li")!.getBoundingClientRect();
      return { width: own.width, height: own.height, top: own.top - tile.top, right: tile.right - own.right };
    });
    expect([width, height, top, right]).toEqual([24, 24, 4, 4]);
  };
  await place();
  await expect(face).toHaveCSS("background-color", await token("--primary"));
  await expect(face).toHaveCSS("border-top-color", await token("--background"));
  await expect(face).toHaveCSS("border-top-width", "1px");

  await removes.nth(1).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(removes.first()).toBeFocused();
  await expect(removes.first()).toHaveCSS("outline-style", "solid");
  const inside = await removes.first().evaluate((node) => {
    const style = getComputedStyle(node);
    const reach = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const own = node.getBoundingClientRect();
    const tile = node.closest("li")!.getBoundingClientRect();
    const clipped = [];
    for (let at = node.parentElement; at && at.dataset.slot !== "chat-composer"; at = at.parentElement) {
      if (getComputedStyle(at).overflow !== "visible") clipped.push(at.dataset.slot);
    }
    return { fits: reach > 0 && own.right + reach <= tile.right && own.top - reach >= tile.top, clipped };
  });
  expect(inside).toEqual({ fits: true, clipped: [] });

  // 강제 색상에서도 그림이 비치지 않는다.
  await page.emulateMedia({ forcedColors: "active" });
  const forced = await face.evaluate((node) => {
    const style = getComputedStyle(node);
    return { background: style.backgroundColor, border: style.borderTopColor, icon: style.color };
  });
  expect(forced.background).toMatch(/^rgb\(/);
  expect(forced.border).toMatch(/^rgb\(/);
  expect(forced.border).not.toBe(forced.background);
  expect(forced.icon).not.toBe(forced.background);
});

test("ChatComposer — 그림 타일: 터치에서 한가운데를 눌러도 지워지지 않고, 삭제 자리는 44px 이상이며 이웃의 삭제 자리와 겹치지 않는다", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: true, baseURL });
  const page = await context.newPage();
  await page.goto("/design", { waitUntil: "networkidle" });
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  const { sample, tiles, items, shell, status, remove } = composerTileParts(page);
  await hydrated(remove("등대.png"));
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(tiles).toHaveCount(3);

  for (const tile of await tiles.all()) {
    // 실제로 눌리는 자리를 1px 격자로 잰다(삭제 면 둘레 68px 네모 — 카탈로그가 커서 넓게 재면 느리다). 화면이 움직여도 어긋나지 않게 한 번에 잰다.
    const hit = await tile.evaluate((node) => {
      const slot = '[data-slot="chat-composer-remove"]';
      // elementFromPoint 는 화면 밖에서 null 이다.
      node.scrollIntoView({ block: "center" });
      const own = node.getBoundingClientRect();
      const button = node.querySelector(slot)!;
      const buttonBox = button.getBoundingClientRect();
      const face = node.querySelector('[data-slot="chat-composer-remove-face"]')!.getBoundingClientRect();
      const shell = node.closest('[data-slot="input-group"]')!.getBoundingClientRect();
      const owner = (x: number, y: number) => document.elementFromPoint(x, y)?.closest(slot) ?? null;
      let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
      let shared = 0;
      let onNeighbor = 0;
      for (let dy = -20; dy < 48; dy += 1) {
        for (let dx = 16; dx < 84; dx += 1) {
          const [x, y] = [own.left + dx, own.top + dy];
          if (owner(x, y) !== button) continue;
          [minX, maxX, minY, maxY] = [Math.min(minX, dx), Math.max(maxX, dx), Math.min(minY, dy), Math.max(maxY, dy)];
          const stack = document.elementsFromPoint(x, y);
          if (new Set(stack.map((element) => element.closest(slot)).filter(Boolean)).size > 1) shared += 1;
          const other = stack.map((element) => element.closest('[data-media-display="tile"]')).find(Boolean);
          if (other && other !== node) onNeighbor += 1;
        }
      }
      const faceCenter = { x: face.left + face.width / 2, y: face.top + face.height / 2 };
      let faceCovered = true;
      for (let angle = 0; angle < 360; angle += 15) {
        const radian = (angle * Math.PI) / 180;
        if (owner(faceCenter.x + 11 * Math.cos(radian), faceCenter.y + 11 * Math.sin(radian)) !== button) faceCovered = false;
      }
      return {
        own: [own.width, own.height],
        button: [buttonBox.width, buttonBox.height, buttonBox.top - own.top, own.right - buttonBox.right],
        face: [face.width, face.height, face.top - own.top, own.right - face.right],
        box: [minX, minY, maxX - minX + 1, maxY - minY + 1],
        center: owner(own.left + own.width / 2, own.top + own.height / 2) === button,
        faceCovered,
        shared,
        onNeighbor,
        insideShell: own.top + minY >= shell.top && own.left + maxX < shell.right,
      };
    });
    expect(hit.own).toEqual([64, 64]);
    expect(hit.face).toEqual([24, 24, 4, 4]);
    // 버튼은 보이는 면과 같은 상자라 포커스 테두리가 면을 두른다. 누르는 자리만 넓다.
    expect(hit.button).toEqual([24, 24, 4, 4]);
    // 타일의 위 · 오른쪽 밖으로 8px(타일 사이 간격) 나간 44px 원이다.
    expect(hit.box).toEqual([28, -8, 44, 44]);
    expect(hit.center).toBe(false);
    expect(hit.faceCovered).toBe(true);
    expect(hit.shared).toBe(0);
    expect(hit.onNeighbor).toBe(0);
    expect(hit.insideShell).toBe(true);
  }

  const gap = await shell.evaluate((node) => {
    const tile = node.querySelector('[data-media-display="tile"]')!;
    return tile.getBoundingClientRect().top - node.getBoundingClientRect().top;
  });
  expect(gap).toBeGreaterThanOrEqual(8);

  // 손가락으로 두드린다. 반지름 1 은 Playwright 의 tap 과 같고 16 은 Chromium 이 보정에 쓰는 가장 큰 손가락이다.
  const client = await context.newCDPSession(page);
  await page.evaluate(() => addEventListener("touchstart", (event) => Object.assign(window, { touched: event.target }), true));
  const tap = async (tile: Locator, dx: number, dy: number, radius: number) => {
    // 카탈로그는 뜬 직후 스스로 움직인다. 누르기 직전에 자리를 다시 잡는다.
    const point = await tile.evaluate((node, [x, y]) => {
      node.scrollIntoView({ block: "center" });
      const box = node.getBoundingClientRect();
      return { x: box.left + x, y: box.top + y };
    }, [dx, dy]);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ ...point, radiusX: radius, radiusY: radius, force: 1, id: 1 }],
    });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  // 그 사이에 화면이 움직였다면 다른 곳을 누른 것이다. 누른 자리가 그 타일 안이었는지 본다.
  const landedOn = (tile: Locator) =>
    tile.evaluate((node) => node.contains((window as unknown as { touched: Node }).touched));
  for (const radius of [1, 16]) {
    // 한가운데, 그리고 삭제 자리(가운데 (50, 14) · 반지름 22 인 원) 밖에서 손가락이 조금 어긋난 자리.
    for (const [dx, dy] of [[32, 32], [38, 38], [26, 26], [26, 38], [32, 44], [20, 32]]) {
      await tap(tiles.first(), dx, dy, radius);
      expect(await landedOn(tiles.first())).toBe(true);
    }
    // 이웃 타일의 왼쪽 가장자리에서 6px 안쪽을 눌러도 앞 타일이 지워지지 않는다.
    // 맞닿은 모서리의 2~3px 은 넓은 손가락에서 앞 타일의 삭제 자리로 갈 수 있어 여기서 보지 않는다.
    await tap(tiles.nth(1), 6, 14, radius);
    expect(await landedOn(tiles.nth(1))).toBe(true);
  }
  await expect(status).toHaveText("");
  await expect(tiles).toHaveCount(3);
  await expect(items).toHaveCount(5);

  // 보이는 면을 누르면 지워진다.
  await tap(tiles.first(), 48, 16, 16);
  await expect(status).toHaveText("등대.png 첨부 삭제됨");
  await expect(tiles).toHaveCount(2);
  await context.close();
});

test("ChatComposer — 그림 타일: 포커스 테두리의 안쪽과 바깥쪽 바로 옆이 바탕색 띠라 어떤 그림 위에서도 3:1 이상이다", async ({ browser, baseURL }) => {
  const context = await denseContext(browser, baseURL);
  const page = await context.newPage();
  await page.goto("/design", { waitUntil: "networkidle" });
  const { sample, tiles, removes } = composerTileParts(page);
  await hydrated(removes.first());
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expectRingOnBand(page, sample, tiles.first(), removes.first(), removes.nth(1));

  // 강제 색상에서도 띠가 남아 테두리가 그림에 묻히지 않는다.
  await page.emulateMedia({ forcedColors: "active" });
  await paint(tiles.first(), "#808080");
  await expect(removes.first()).toBeFocused();
  const { inner, line, outer } = await focusRingSamples(page, removes.first());
  for (const band of [...inner, ...outer]) {
    expect(band).toEqual(inner[0]);
    expect(contrast(line[0], band)).toBeGreaterThanOrEqual(3);
  }
  for (const stroke of line) expect(stroke).toEqual(line[0]);
  await context.close();
});

test("ChatComposer — 그림 타일: 모양이 타일과 넓은 행 사이로 바뀌어도 포커스가 같은 삭제 버튼에 남는다", async ({ page }) => {
  const { sample, items, remove, control } = composerTileParts(page);
  await hydrated(remove("항구.png"));
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  // 화면이 스스로 바뀌는 것을 흉내 낸다 — element.click() 은 포커스를 옮기지 않는다.
  const flip = (name: string) => control(name).evaluate((node: HTMLElement) => node.click());
  const kept = (name: string) =>
    remove(name).evaluate((node) => ({
      same: (node as HTMLElement & { kept?: boolean }).kept === true,
      visible: node.matches(":focus-visible"),
    }));
  const hold = async (name: string, after: string) => {
    await remove(after).focus();
    await page.keyboard.press("Shift+Tab");
    await expect(remove(name)).toBeFocused();
    await remove(name).evaluate((node) => Object.assign(node, { kept: true }));
  };

  // 올리다 실패해 invalid 가 되면 넓은 행이 된다.
  await hold("항구.png", "지도.png");
  await flip("올리기 실패로 보기");
  await expect(items.nth(1)).toHaveAttribute("data-invalid", "true");
  await expect(items.nth(1)).not.toHaveAttribute("data-media-display");
  await expect(remove("항구.png")).toBeFocused();
  expect(await kept("항구.png")).toEqual({ same: true, visible: true });
  await expect(remove("항구.png")).toHaveAccessibleDescription("올리지 못했습니다");
  await flip("올리기 실패로 보기");
  await expect(items.nth(1)).toHaveAttribute("data-media-display", "tile");
  await expect(remove("항구.png")).toBeFocused();
  expect(await kept("항구.png")).toEqual({ same: true, visible: true });

  // 미리보기가 늦게 오면 그림 없는 행이었다가 타일이 된다.
  await hold("지도.png", "계약서.pdf");
  await flip("미리보기 없이 보기");
  await expect(items.nth(2)).not.toHaveAttribute("data-media-display");
  await expect(items.nth(2)).toContainText("지도.png");
  await expect(remove("지도.png")).toBeFocused();
  await flip("미리보기 없이 보기");
  await expect(items.nth(2)).toHaveAttribute("data-media-display", "tile");
  await expect(remove("지도.png")).toBeFocused();
  expect(await kept("지도.png")).toEqual({ same: true, visible: true });

  // 포커스가 다른 곳에 있으면 건드리지 않는다.
  const input = sample.getByRole("textbox", { name: "타일 표본 메시지 입력" });
  await input.focus();
  await flip("올리기 실패로 보기");
  await expect(items.nth(1)).toHaveAttribute("data-invalid", "true");
  await expect(input).toBeFocused();
  await input.evaluate((node: HTMLElement) => node.blur());
  await flip("올리기 실패로 보기");
  await expect(items.nth(1)).toHaveAttribute("data-media-display", "tile");
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);

  // 모양이 바뀐 뒤에도 삭제 뒤 옮기기는 전과 같다 — 다음 삭제 버튼으로 간다.
  await hold("항구.png", "지도.png");
  await flip("올리기 실패로 보기");
  await expect(remove("항구.png")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(remove("지도.png")).toBeFocused();
});

test("ChatComposer — 첨부만 보내기: 조합 중 · 반복 Enter 는 거르고 맨 Enter 만 보내며, 응답 중에는 막는다", async ({ page }) => {
  const sample = composerMediaSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const input = sample.getByRole("textbox", { name: "그림 메시지 입력" });
  const submit = sample.locator('[data-slot="chat-composer-submit"]');
  const sent = sample.getByTestId("composer-media-sent");
  const last = sample.getByTestId("composer-media-last");

  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  await input.focus();
  await input.evaluate((node) => {
    const press = (init: KeyboardEventInit) =>
      node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...init }));
    press({ isComposing: true, keyCode: 13 });
    press({ keyCode: 229 });
    press({ repeat: true, keyCode: 13 });
  });
  await expect(sent).toHaveText("0");
  await expect(last).toHaveText("없음");

  await page.keyboard.press("Enter");
  await expect(sent).toHaveText("1");
  await expect(last).toHaveText('""');
  await expect(submit).toHaveText("중지");

  await sample.getByRole("button", { name: "첨부 다시 채우기", exact: true }).click();
  await input.focus();
  await page.keyboard.press("Enter");
  await expect(sample.locator('[data-slot="chat-composer-status"]')).toHaveText("응답이 끝나면 보낼 수 있습니다");
  await expect(sent).toHaveText("1");

  // 공백만 있는 글은 다듬지 않고 그대로 넘긴다. toHaveText 는 공백을 합치므로 textContent 로 본다.
  await sample.getByRole("button", { name: "응답 끝내기", exact: true }).click();
  await input.fill("  ");
  await input.press("Enter");
  await expect(sent).toHaveText("2");
  expect(await last.textContent()).toBe('"  "');
});

test("ChatComposer — 첨부만 보내기: 두 번 눌러도 한 번 보내고, 첨부를 모두 지우면 다시 막힌다", async ({ page }) => {
  const sample = composerMediaSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const input = sample.getByRole("textbox", { name: "그림 메시지 입력" });
  const submit = sample.locator('[data-slot="chat-composer-submit"]');
  const sent = sample.getByTestId("composer-media-sent");

  await mouseClickCenter(page, submit, 2);
  await expect(sent).toHaveText("1");
  await expect(sample.getByTestId("composer-media-stopped")).toHaveText("0");

  await sample.getByRole("button", { name: "응답 끝내기", exact: true }).click();
  await sample.getByRole("button", { name: "첨부 다시 채우기", exact: true }).click();
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  await sample.getByRole("button", { name: "등대.svg 첨부 삭제", exact: true }).focus();
  for (const name of ["대본.md", "메모.txt"]) {
    await page.keyboard.press("Enter");
    await expect(sample.getByRole("button", { name: `${name} 첨부 삭제`, exact: true })).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(sent).toHaveText("1");
});

const COMPOSER_GATE_STATE = "보내기 막힘 · 보내는 중";

function composerGateSample(page: Page) {
  return specimen(page, "chat-composer.tsx", COMPOSER_GATE_STATE);
}

function composerGateParts(sample: Locator) {
  return {
    input: sample.getByRole("textbox", { name: "막힘 메시지 입력" }),
    submit: sample.locator('[data-slot="chat-composer-submit"]'),
    root: sample.locator('[data-slot="chat-composer"]'),
    region: sample.locator('[data-slot="chat-composer-status"]'),
    offline: sample.getByRole("button", { name: "연결 끊기", exact: true }),
    start: sample.getByRole("button", { name: "응답 시작", exact: true }),
    sent: sample.getByTestId("composer-gate-sent"),
    stopped: sample.getByTestId("composer-gate-stopped"),
  };
}

function backgroundOf(locator: Locator) {
  return locator.evaluate((node) => getComputedStyle(node).backgroundColor);
}

/** 색 전환이 끝난 뒤의 배경색. */
async function settledBackground(locator: Locator) {
  await locator.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  return backgroundOf(locator);
}

async function composerGateViolations(page: Page) {
  const axe = await new AxeBuilder({ page })
    .include(`[data-specimen="chat-composer.tsx"][data-specimen-state="${COMPOSER_GATE_STATE}"]`)
    .analyze();
  return axe.violations;
}

test("ChatComposer — 보내기 막힘: 글을 써도 버튼과 Enter 가 보내지 않고, 이유가 버튼의 설명으로 이어진다", async ({ page }) => {
  const sample = composerGateSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const { input, submit, region, offline, sent } = composerGateParts(sample);

  await expect(submit).not.toHaveAttribute("aria-describedby");
  await offline.click();
  await expect(offline).toHaveAttribute("aria-pressed", "true");
  await input.fill("질문");
  await expect(submit).toHaveText("보내기");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(submit).not.toHaveAttribute("disabled");
  await expect(submit).not.toHaveAttribute("aria-busy");

  const reason = sample.getByText("연결이 끊겨 보낼 수 없습니다", { exact: true });
  const reasonId = await reason.getAttribute("id");
  expect(reasonId).toBeTruthy();
  await expect(submit).toHaveAttribute("aria-describedby", reasonId ?? "");
  expect(await describedTexts(submit)).toEqual(["연결이 끊겨 보낼 수 없습니다"]);

  await input.focus();
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("질문");
  await page.keyboard.press("Tab");
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await mouseClickCenter(page, submit);
  await expect(sent).toHaveText("0");
  await expect(region).toHaveText("");

  await input.focus();
  await input.press("End");
  await page.keyboard.type(" 더");
  await expect(input).toHaveValue("질문 더");
  expect(await composerGateViolations(page)).toEqual([]);

  await offline.click();
  await expect(submit).not.toHaveAttribute("aria-describedby");
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  await input.press("Enter");
  await expect(sent).toHaveText("1");
});

test("ChatComposer — 보내는 중: 값을 비워도 처리 중인 보내기로 남고, 색 · 크기 · 포커스가 그대로이며 다시 보내지 않는다", async ({ page }) => {
  const sample = composerGateSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const { input, submit, root, region, sent } = composerGateParts(sample);

  const blockedBackground = await settledBackground(submit);
  await input.fill("질문");
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  const before = await size(submit);
  const readyBackground = await settledBackground(submit);
  expect(readyBackground).not.toBe(blockedBackground);

  await submit.focus();
  await page.keyboard.press("Enter");
  await expect(sent).toHaveText("1");
  await expect(input).toHaveValue("");
  await expect(root).toHaveAttribute("data-status", "sending");
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(submit).toHaveAttribute("data-mode", "send");
  await expect(submit).not.toHaveAttribute("disabled");
  await expect(submit).toHaveAccessibleName("보내기");
  await expect(submit).toHaveAccessibleDescription("보내는 중");
  expect(await size(submit)).toEqual(before);
  expect(await settledBackground(submit)).toBe(readyBackground);
  await expect(region).toHaveText("");

  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await mouseClickCenter(page, submit);
  await expect(sent).toHaveText("1");
  await expect(submit).toHaveAttribute("aria-busy", "true");
  expect(await composerGateViolations(page)).toEqual([]);

  // 글이 있어도 보내지 않고 기다리라고 알린다.
  await input.fill("다음 질문");
  await input.press("Enter");
  await expect(region).toHaveText("응답이 끝나면 보낼 수 있습니다");
  await expect(input).toHaveValue("다음 질문");
  await expect(sent).toHaveText("1");
});

test("ChatComposer — 보내는 중에서 중지로: 같은 버튼이 포커스를 지키고, 앱이 막아도 중지는 눌린다", async ({ page }) => {
  const sample = composerGateSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const { input, submit, region, offline, start, sent, stopped } = composerGateParts(sample);

  await input.fill("질문");
  await submit.focus();
  await page.keyboard.press("Enter");
  await expect(submit).toHaveAttribute("aria-busy", "true");
  const node = await submit.elementHandle();

  // 포커스를 옮기지 않고 응답을 시작한다.
  await start.evaluate((button: HTMLElement) => button.click());
  await expect(submit).toHaveText("중지");
  await expect(submit).not.toHaveAttribute("aria-busy");
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  expect(await submit.evaluate((current, previous) => current === previous, node)).toBe(true);
  await expect(submit).toBeFocused();
  await expect(region).toHaveText("보내기 버튼이 중지로 바뀌었습니다");

  await offline.click();
  await expect(sample.getByText("연결이 끊겨 보낼 수 없습니다", { exact: true })).toBeVisible();
  await expect(submit).toHaveText("중지");
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  await expect(submit).not.toHaveAttribute("aria-describedby");
  await submit.click();
  await expect(stopped).toHaveText("1");
  await expect(sent).toHaveText("1");
});

test("ChatComposer — 새 prop 을 쓰지 않는 입력기의 보내기 버튼은 구조와 설명이 전과 같다", async ({ page }) => {
  for (const sample of [composerSample(page), composerMediaSample(page)]) {
    const submit = sample.locator('[data-slot="chat-composer-submit"]');
    await expect(submit).toHaveCount(1);
    await expect(submit.locator('[data-slot="button-label"]')).toHaveCount(0);
    await expect(submit).not.toHaveAttribute("aria-describedby");
    await expect(submit).not.toHaveAttribute("aria-busy");
  }
});

const COMPOSER_INLINE_STATE = "한 줄 배치";

function composerInlineSample(page: Page) {
  return specimen(page, "chat-composer.tsx", COMPOSER_INLINE_STATE);
}

/** 입력기 하나의 부분들. index 0 은 동작 · 첨부가 있는 입력기, 1 은 둘 다 없고 자리 글자가 긴 입력기다. */
function composerInlineParts(sample: Locator, index: 0 | 1) {
  const root = sample.locator('[data-slot="chat-composer"]').nth(index);
  return {
    root,
    shell: root.locator('[data-slot="input-group"]'),
    input: root.getByRole("textbox"),
    submit: root.locator('[data-slot="chat-composer-submit"]'),
    actions: root.locator('[data-slot="chat-composer-actions"]'),
    attach: root.getByRole("button", { name: "파일 첨부", exact: true }),
    row: root.locator('[data-slot="chat-composer-attachments-row"]'),
    removes: root.locator('[data-slot="chat-composer-remove"]'),
    region: root.locator('[data-slot="chat-composer-status"]'),
  };
}

async function edges(locator: Locator) {
  return locator.evaluate((node) => {
    const { left, right, top, bottom, width, height } = node.getBoundingClientRect();
    return { left, right, top, bottom, width, height };
  });
}

/** 테두리와 안쪽 여백을 뺀 상자. */
async function contentEdges(locator: Locator) {
  return locator.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    return { left, right, width: right - left };
  });
}

async function removeInlineAttachments(parts: ReturnType<typeof composerInlineParts>) {
  await expect(parts.removes).toHaveCount(2);
  await parts.removes.first().click();
  await expect(parts.removes).toHaveCount(1);
  await parts.removes.first().click();
  await expect(parts.row).toHaveCount(0);
}

async function scrollOverflow(input: Locator) {
  return input.evaluate((node) => node.scrollHeight - node.clientHeight);
}

/** 두 줄 배치(layout 을 주지 않은 것과 같은)의 구조. */
async function expectStackedStructure(root: Locator) {
  await expect(root).not.toHaveAttribute("data-layout");
  const shell = root.locator('[data-slot="input-group"]');
  expect(await shell.evaluate((node) => node.classList.contains("grid"))).toBe(false);
  await expect(root.locator('[data-slot="chat-composer-actions"]')).toHaveCount(1);
  await expect(root.locator('[data-align="block-end"] > [data-slot="chat-composer-actions"]')).toHaveCount(1);
  const submit = root.locator('[data-align="block-end"] > [data-slot="chat-composer-submit"]');
  await expect(submit).toHaveCount(1);
  await expect(submit).not.toHaveAttribute("aria-label");
  await expect(submit).toHaveText("보내기");
  await expect(submit.locator('[data-icon="inline-start"]')).toHaveCount(1);
}

async function composerInlineViolations(page: Page) {
  const axe = await new AxeBuilder({ page })
    .include(`[data-specimen="chat-composer.tsx"][data-specimen-state="${COMPOSER_INLINE_STATE}"]`)
    .analyze();
  return axe.violations;
}

test("ChatComposer — layout 을 주지 않거나 stacked 를 주면 두 줄 배치의 구조 그대로다", async ({ page }) => {
  for (const sample of [composerSample(page), composerMediaSample(page), composerGateSample(page)]) {
    await expectStackedStructure(sample.locator('[data-slot="chat-composer"]'));
  }
  const sample = composerInlineSample(page);
  const { root } = composerInlineParts(sample, 0);
  await expect(root).toHaveAttribute("data-layout", "inline");
  await sample.getByRole("button", { name: "두 줄 배치로 보기", exact: true }).click();
  await expectStackedStructure(root);
});

test("ChatComposer — 한 줄 배치: 빈 입력은 기본 밀도 44px · compact 40px 이하이고 입력 칸과 버튼의 세로 가운데가 맞는다", async ({ page }) => {
  const sample = composerInlineSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const first = composerInlineParts(sample, 0);
  const second = composerInlineParts(sample, 1);
  await removeInlineAttachments(first);

  for (const { density, limit, expected } of [
    { density: "default", limit: 44, expected: 38 },
    { density: "compact", limit: 40, expected: 37.2 },
  ]) {
    await sample.evaluate((node, value) => node.setAttribute("data-ui-density", value), density);
    for (const parts of [first, second]) {
      await expect(parts.root).toHaveAttribute("data-layout", "inline");
      const shell = await edges(parts.shell);
      expect(shell.height).toBeLessThanOrEqual(limit);
      expect(shell.height).toBeCloseTo(expected, 0);
      const input = await edges(parts.input);
      const submit = await edges(parts.submit);
      expect([submit.width, submit.height]).toEqual([32, 32]);
      expect(Math.abs((input.top + input.bottom) / 2 - (submit.top + submit.bottom) / 2)).toBeLessThanOrEqual(0.5);
    }
    expect((await edges(first.attach)).bottom).toBeCloseTo((await edges(first.submit)).bottom, 1);
  }
});

test("ChatComposer — 한 줄 배치: 터치에서 버튼 · 동작 · 입력 칸이 44px 이상이고 200px 폭에서도 겹치지 않는다", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3210/design");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  const sample = composerInlineSample(page);
  const first = composerInlineParts(sample, 0);
  await removeInlineAttachments(first);

  for (const button of [first.submit, first.attach]) {
    const box = await edges(button);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  expect((await edges(first.input)).height).toBeGreaterThanOrEqual(44);
  const shell = await edges(first.shell);
  const submit = await edges(first.submit);
  expect(submit.top).toBeGreaterThanOrEqual(shell.top);
  expect(submit.bottom).toBeLessThanOrEqual(shell.bottom);
  expect(submit.right).toBeLessThanOrEqual(shell.right);

  await expectNarrowInlineFits(sample);
  await context.close();
});

/** 표본 폭을 200px 로 줄여도 빈 높이가 같고, 부분들이 겹치거나 껍데기 밖으로 나가지 않는다. 첨부는 미리 지운다. */
async function expectNarrowInlineFits(sample: Locator) {
  const first = composerInlineParts(sample, 0);
  const second = composerInlineParts(sample, 1);
  const height = (await edges(first.shell)).height;
  expect((await edges(second.shell)).height).toBeCloseTo(height, 1);

  await first.root.evaluate((node) => {
    if (node.parentElement) node.parentElement.style.width = "200px";
  });
  for (const parts of [first, second]) {
    const shell = await edges(parts.shell);
    expect(shell.width).toBeCloseTo(200, 1);
    expect(shell.height).toBeCloseTo(height, 1);
    const inOrder = parts === first ? [parts.actions, parts.input, parts.submit] : [parts.input, parts.submit];
    let left = shell.left;
    for (const part of inOrder) {
      const box = await edges(part);
      expect(box.left).toBeGreaterThanOrEqual(left);
      expect(box.top).toBeGreaterThanOrEqual(shell.top);
      expect(box.bottom).toBeLessThanOrEqual(shell.bottom);
      left = box.right;
    }
    expect(left).toBeLessThanOrEqual(shell.right);
  }
}

test("ChatComposer — 한 줄 배치: 긴 자리 글자는 한 줄로 말줄임되고 200px 폭에서도 부분들이 겹치지 않는다", async ({ page }) => {
  const sample = composerInlineSample(page);
  await removeInlineAttachments(composerInlineParts(sample, 0));
  // Chromium 은 입력 칸 자신에 text-overflow 가 없으면 말줄임표 없이 글자를 자른다.
  const { input } = composerInlineParts(sample, 1);
  await expect(input).toHaveCSS("text-overflow", "ellipsis");
  expect(
    await input.evaluate((node) => {
      const { textOverflow, whiteSpace } = getComputedStyle(node, "::placeholder");
      return { textOverflow, whiteSpace };
    }),
  ).toEqual({ textOverflow: "ellipsis", whiteSpace: "nowrap" });
  await expectNarrowInlineFits(sample);
});

test("ChatComposer — 한 줄 배치: 여섯 줄이면 입력 칸만 자라고 버튼 · 동작은 아래 끝에 남으며, 열두 줄은 안에서 스크롤한다", async ({ page }) => {
  const sample = composerInlineSample(page);
  const parts = composerInlineParts(sample, 0);
  await removeInlineAttachments(parts);
  const empty = await edges(parts.input);

  const expectAtBottom = async () => {
    const input = await edges(parts.input);
    for (const button of [parts.submit, parts.attach]) {
      const box = await edges(button);
      expect(Math.abs(box.bottom - input.bottom)).toBeLessThanOrEqual(0.5);
      expect(box.height).toBe(32);
    }
  };

  await parts.input.fill("1\n2\n3\n4\n5\n6");
  const six = await edges(parts.input);
  expect(six.height).toBeGreaterThan(empty.height);
  expect(six.height).toBeCloseTo(152, 0);
  expect(await scrollOverflow(parts.input)).toBeLessThanOrEqual(0);
  await expectAtBottom();

  await parts.input.fill("1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12");
  expect((await edges(parts.input)).height).toBeLessThanOrEqual(160);
  expect(await scrollOverflow(parts.input)).toBeGreaterThan(0);
  await expectAtBottom();
});

test("ChatComposer — 한 줄 배치: 아이콘 버튼의 이름이 보내기에서 중지로 바뀌고, 같은 요소가 크기와 포커스를 지킨다", async ({ page }) => {
  const sample = composerInlineSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const { root, input, submit, region } = composerInlineParts(sample, 0);
  const sent = sample.getByTestId("composer-inline-sent");
  const stopped = sample.getByTestId("composer-inline-stopped");

  await input.fill("질문");
  const node = await submit.elementHandle();
  const isSameNode = (locator: Locator) => locator.evaluate((current, previous) => current === previous, node);
  expect(await isSameNode(root.getByRole("button", { name: "보내기", exact: true }))).toBe(true);
  expect(await submit.evaluate((button: HTMLElement) => button.innerText)).toBe("");

  await submit.focus();
  await page.keyboard.press("Enter");
  await expect(sent).toHaveText("1");
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(submit).toHaveAccessibleName("보내기");
  await expect(submit).toHaveAccessibleDescription("보내는 중");
  expect(await size(submit)).toEqual({ width: 32, height: 32 });
  await page.keyboard.press("Enter");
  await mouseClickCenter(page, submit);
  await expect(sent).toHaveText("1");
  await expect(submit).toBeFocused();

  // 포커스를 옮기지 않고 응답을 시작한다.
  await sample
    .getByRole("button", { name: "응답 시작", exact: true })
    .evaluate((button: HTMLElement) => button.click());
  await expect(submit).toHaveAccessibleName("중지");
  await expect(submit).toHaveAttribute("data-mode", "stop");
  await expect(submit).not.toHaveAttribute("aria-busy");
  expect(await isSameNode(submit)).toBe(true);
  await expect(submit).toBeFocused();
  expect(await size(submit)).toEqual({ width: 32, height: 32 });
  await expect(region).toHaveText("보내기 버튼이 중지로 바뀌었습니다");
  await submit.click();
  await expect(stopped).toHaveText("1");
  await expect(sent).toHaveText("1");
});

test("ChatComposer — 한 줄 배치: 빈 값의 보내기는 막힌 색이고 Tab 으로 닿지만 보내지 않는다", async ({ page }) => {
  const sample = composerInlineSample(page);
  const { input, submit } = composerInlineParts(sample, 0);
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(submit).not.toHaveAttribute("disabled");
  const blocked = await settledBackground(submit);
  await input.focus();
  await page.keyboard.press("Tab");
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sample.getByTestId("composer-inline-sent")).toHaveText("0");
  await input.fill("질문");
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  expect(await settledBackground(submit)).not.toBe(blocked);
});

test("ChatComposer — 한 줄 배치: Shift+Enter 는 줄을 바꾸고 Enter 는 보내며, 응답 중 Enter 는 낭독만 한다", async ({ page }) => {
  const sample = composerInlineSample(page);
  const { input, region } = composerInlineParts(sample, 0);
  const sent = sample.getByTestId("composer-inline-sent");
  await input.focus();
  await page.keyboard.type("가");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("나");
  await expect(input).toHaveValue("가\n나");
  await expect(sent).toHaveText("0");
  await page.keyboard.press("Enter");
  await expect(sent).toHaveText("1");
  await expect(input).toHaveValue("");

  await sample.getByRole("button", { name: "응답 시작", exact: true }).click();
  await input.fill("다음");
  await input.press("Enter");
  await expect(region).toHaveText("응답이 끝나면 보낼 수 있습니다");
  await expect(input).toHaveValue("다음");
  await expect(sent).toHaveText("1");
});

test("ChatComposer — 한 줄 배치: 동작은 입력 칸 왼쪽에 있고, 없으면 자리도 없다", async ({ page }) => {
  const sample = composerInlineSample(page);
  const first = composerInlineParts(sample, 0);
  expect((await edges(first.actions)).right).toBeLessThanOrEqual((await edges(first.input)).left);
  const second = composerInlineParts(sample, 1);
  await expect(second.actions).toHaveCount(0);
  expect((await edges(second.input)).left).toBeCloseTo((await contentEdges(second.shell)).left, 1);
});

test("ChatComposer — 한 줄 배치: 첨부 줄은 입력 줄 위에 껍데기 폭으로 놓이고, 지우면 포커스와 낭독이 이어진다", async ({ page }) => {
  const sample = composerInlineSample(page);
  const { shell, input, row, removes, region } = composerInlineParts(sample, 0);
  const rowBox = await edges(row);
  expect(rowBox.bottom).toBeLessThanOrEqual((await edges(input)).top);
  expect(rowBox.width).toBeCloseTo((await contentEdges(shell)).width, 1);

  await removes.first().click();
  await expect(removes).toHaveCount(1);
  await expect(removes.first()).toHaveAccessibleName("첨부 둘 첨부 삭제");
  await expect(removes.first()).toBeFocused();
  await expect(region).toHaveText("첨부 하나 첨부 삭제됨");
  await removes.first().click();
  await expect(row).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(region).toHaveText("첨부 둘 첨부 삭제됨");
  expect((await edges(shell)).height).toBeCloseTo(38, 0);
});

test("ChatComposer — 쓰는 도중 배치를 바꿔도 입력 칸은 같은 요소이고 값 · 선택 · 포커스가 남는다", async ({ page }) => {
  const sample = composerInlineSample(page);
  const { root, input } = composerInlineParts(sample, 0);
  const toggle = sample.getByRole("button", { name: "두 줄 배치로 보기", exact: true });
  await input.fill("쓰던 글");
  await input.focus();
  await input.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(1, 3));
  const node = await input.elementHandle();

  for (const layout of ["stacked", "inline"]) {
    await toggle.evaluate((button: HTMLElement) => button.click());
    await expect(toggle).toHaveAttribute("aria-pressed", String(layout === "stacked"));
    if (layout === "inline") await expect(root).toHaveAttribute("data-layout", "inline");
    else await expect(root).not.toHaveAttribute("data-layout");
    expect(await input.evaluate((current, previous) => current === previous, node)).toBe(true);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("쓰던 글");
    expect(
      await input.evaluate((current: HTMLTextAreaElement) => [current.selectionStart, current.selectionEnd]),
    ).toEqual([1, 3]);
  }
});

test("ChatComposer — 한 줄 배치: 빈 상태와 응답 중에 axe 위반이 없다", async ({ page }) => {
  const sample = composerInlineSample(page);
  await expect(sample).toHaveCount(1);
  expect(await composerInlineViolations(page)).toEqual([]);
  await sample.getByRole("button", { name: "응답 시작", exact: true }).click();
  await expect(composerInlineParts(sample, 0).submit).toHaveAccessibleName("중지");
  expect(await composerInlineViolations(page)).toEqual([]);
});

const COMPOSER_DROP_STATE = "끌어 놓기 · 첨부 오류 · 맥락 이름표";

function composerDropParts(page: Page) {
  const sample = specimen(page, "chat-composer.tsx", COMPOSER_DROP_STATE);
  const root = sample.locator('[data-slot="chat-composer"]');
  const items = root.locator('[data-slot="chat-composer-attachment"]');
  return {
    sample,
    root,
    shell: root.locator('[data-slot="input-group"]'),
    input: root.getByRole("textbox"),
    submit: root.locator('[data-slot="chat-composer-submit"]'),
    indicator: root.locator('[data-slot="chat-composer-drop-indicator"]'),
    region: root.locator('[data-slot="chat-composer-status"]'),
    contextRow: root.locator('[data-slot="chat-composer-context-row"]'),
    tags: root.locator('[data-slot="chat-composer-context-tag"]'),
    tagRemoves: root.locator('[data-slot="chat-composer-context-remove"]'),
    attachmentsRow: root.locator('[data-slot="chat-composer-attachments-row"]'),
    items,
    item: (name: string) => items.filter({ hasText: name }),
    reason: (name: string) => items.filter({ hasText: name }).locator('[data-slot="chat-composer-attachment-reason"]'),
    removes: root.locator('[data-slot="chat-composer-remove"]'),
    toggle: (name: string) => sample.getByRole("button", { name, exact: true }),
  };
}

async function box(locator: Locator) {
  return locator.evaluate((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y: y + window.scrollY, width, height };
  });
}

async function dispatchDrag(target: Locator, type: string) {
  await target.evaluate((node, name) => {
    node.dispatchEvent(
      new DragEvent(name, { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }),
    );
  }, type);
}

for (const layout of ["stacked", "inline"] as const) {
  test(`ChatComposer — 끌어 온 표시(${layout}): 껍데기 상자가 그대로이고 점선 틀이 겹쳤다가 사라진다`, async ({ page }) => {
    const { root, shell, indicator, toggle } = composerDropParts(page);
    if (layout === "inline") {
      await toggle("한 줄 배치로 보기").click();
      await expect(root).toHaveAttribute("data-layout", "inline");
    }
    const drop = toggle("끌어 온 상태로 보기");
    await expect(root).not.toHaveAttribute("data-drop-active");
    await expect(indicator).toHaveCount(0);
    const before = await box(shell);

    await drop.click();
    await expect(root).toHaveAttribute("data-drop-active", "true");
    await expect(indicator).toHaveCount(1);
    await expect(indicator).toHaveAttribute("aria-hidden", "true");
    expect(await box(shell)).toEqual(before);
    expect(await box(indicator)).toEqual(before);
    await expect(indicator).toHaveCSS("border-style", "dashed");
    await expect(indicator).toHaveCSS("border-width", "2px");
    await expect(indicator).toHaveCSS("pointer-events", "none");
    const radius = await shell.evaluate((node) => getComputedStyle(node).borderRadius);
    expect(radius).not.toBe("0px");
    await expect(indicator).toHaveCSS("border-radius", radius);

    await drop.click();
    await expect(root).not.toHaveAttribute("data-drop-active");
    await expect(indicator).toHaveCount(0);
    expect(await box(shell)).toEqual(before);
  });
}

test("ChatComposer — 끌어 온 표시: 강제 색상에서도 점선이 보이고, 동작 줄이기에서 전환 없이 바로 있다", async ({ page }) => {
  const { indicator, toggle } = composerDropParts(page);
  await toggle("끌어 온 상태로 보기").click();
  await expect(indicator).toHaveCount(1);
  // 틀 자신에는 전환이 없다. 동작 줄이기에서는 전역 규칙이 모든 요소의 시간을 0.01ms 로 덮는다.
  await expect(indicator).toHaveCSS("transition-duration", "0s");
  await toggle("끌어 온 상태로 보기").click();
  await expect(indicator).toHaveCount(0);

  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await toggle("끌어 온 상태로 보기").click();
  await expect(indicator).toHaveCount(1);
  const look = await indicator.evaluate((node) => {
    const style = getComputedStyle(node);
    const probe = document.createElement("div");
    probe.style.color = "Highlight";
    document.body.append(probe);
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    return {
      line: `${style.borderTopWidth} ${style.borderTopStyle}`,
      isHighlight: style.borderTopColor === highlight,
      transparent: style.borderTopColor === "rgba(0, 0, 0, 0)",
      instant: parseFloat(style.transitionDuration) <= 0.00001,
      animation: style.animationName,
    };
  });
  expect(look).toEqual({
    line: "2px dashed",
    isHighlight: true,
    transparent: false,
    instant: true,
    animation: "none",
  });
});

test("ChatComposer — 앱이 받은 drag 이벤트로 틀이 켜지고, 놓거나 나가면 꺼진다", async ({ page }) => {
  const { sample, input, indicator, items } = composerDropParts(page);
  await expect(items).toHaveCount(2);

  await dispatchDrag(input, "dragenter");
  await expect(indicator).toHaveCount(1);
  await dispatchDrag(input, "dragleave");
  await expect(indicator).toHaveCount(0);

  await dispatchDrag(input, "dragenter");
  await expect(indicator).toHaveCount(1);
  await dispatchDrag(input, "drop");
  await expect(indicator).toHaveCount(0);
  await expect(sample.getByTestId("composer-drop-dropped")).toHaveText("1");
  await expect(items).toHaveCount(3);
  await expect(items.nth(2)).toContainText("놓은 파일");
});

test("ChatComposer — 끌어 온 표시는 켜질 때 한 번 낭독하고, 쓰던 글과 포커스를 건드리지 않는다", async ({ page }) => {
  const { input, indicator, region, toggle } = composerDropParts(page);
  const drop = toggle("끌어 온 상태로 보기");
  await expect(region).toHaveText("");
  await input.fill("쓰던 글");
  await input.focus();
  const node = await input.elementHandle();
  // 낭독 영역에 문장이 새로 들어간 횟수. 같은 문장의 재낭독도 센다.
  await region.evaluate((element) => {
    element.setAttribute("data-test-announced", "0");
    new MutationObserver((records) => {
      const added = records.reduce((count, record) => count + record.addedNodes.length, 0);
      element.setAttribute("data-test-announced", String(Number(element.getAttribute("data-test-announced")) + added));
    }).observe(element, { childList: true });
  });

  for (const on of [true, false]) {
    await drop.evaluate((button: HTMLElement) => button.click());
    await expect(indicator).toHaveCount(on ? 1 : 0);
    await expect(region).toHaveText("파일을 놓아 첨부할 수 있습니다");
    await expect(region).toHaveAttribute("data-test-announced", "1");
    expect(await input.evaluate((current, previous) => current === previous, node)).toBe(true);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("쓰던 글");
  }
});

test("ChatComposer — 받지 못하는 첨부: 항목 안에 아이콘과 이유가 보이고 껍데기는 오류 색이 되지 않는다", async ({ page }) => {
  const { root, shell, item, reason } = composerDropParts(page);
  const bad = item("큰파일.zip");
  const good = item("회의록.md");
  await expect(bad).toHaveAttribute("data-invalid", "true");
  await expect(reason("큰파일.zip")).toBeVisible();
  await expect(reason("큰파일.zip")).toHaveText("20MB 를 넘어 보낼 수 없습니다");
  const icon = reason("큰파일.zip").locator('svg[aria-hidden="true"]');
  await expect(icon).toBeVisible();
  // 아이콘은 글자 왼쪽에 나란히 있다.
  expect((await edges(icon)).right).toBeLessThanOrEqual((await edges(reason("큰파일.zip").locator("span"))).left);
  await expect(good).not.toHaveAttribute("data-invalid");
  await expect(reason("회의록.md")).toHaveCount(0);

  const borderColor = (locator: Locator) => locator.evaluate((node) => getComputedStyle(node).borderTopColor);
  expect(await borderColor(bad.locator('[data-slot="item"]'))).not.toBe(
    await borderColor(good.locator('[data-slot="item"]')),
  );
  expect(await borderColor(shell)).toBe(await borderColor(composerSample(page).locator('[data-slot="input-group"]')));
  await expect(root.locator("[aria-invalid]")).toHaveCount(0);
});

test("ChatComposer — 받지 못하는 첨부의 이유가 그 삭제 버튼의 설명이고 Tab 으로 닿는다", async ({ page }) => {
  const { reason, tagRemoves, toggle } = composerDropParts(page);
  const good = toggle("회의록.md 첨부 삭제");
  const bad = toggle("큰파일.zip 첨부 삭제");
  const id = await reason("큰파일.zip").getAttribute("id");
  expect(id).toBeTruthy();
  await expect(bad).toHaveAttribute("aria-describedby", id ?? "");
  await expect(bad).toHaveAccessibleDescription("20MB 를 넘어 보낼 수 없습니다");
  await expect(good).not.toHaveAttribute("aria-describedby");

  await tagRemoves.last().focus();
  await page.keyboard.press("Tab");
  await expect(good).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(bad).toBeFocused();
});

test("ChatComposer — 처음부터 있던 오류는 조용하고, 나중에 생긴 오류만 낭독한다", async ({ page }) => {
  const { region, reason, item, toggle } = composerDropParts(page);
  await expect(item("큰파일.zip")).toHaveAttribute("data-invalid", "true");
  await expect(region).toHaveText("");
  await toggle("받지 못하는 파일 붙이기").click();
  await expect(region).toHaveText("설치.exe 보낼 수 없는 첨부");
  await expect(reason("설치.exe")).toHaveText("보낼 수 없는 첨부");
});

test("ChatComposer — 오류 첨부로 앱이 막은 보내기는 이유와 이어지고, 모두 지우면 풀린다", async ({ page }) => {
  const { sample, input, submit, region, toggle } = composerDropParts(page);
  const sent = sample.getByTestId("composer-drop-sent");
  await toggle("받지 못하는 파일 붙이기").click();
  await input.fill("보낼 글");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  expect(await describedTexts(submit)).toEqual(["보낼 수 없는 첨부가 있습니다"]);
  await input.press("Enter");
  await expect(sent).toHaveText("0");

  await toggle("큰파일.zip 첨부 삭제").focus();
  await page.keyboard.press("Enter");
  await expect(toggle("설치.exe 첨부 삭제")).toBeFocused();
  await expect(region).toHaveText("큰파일.zip 첨부 삭제됨");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(toggle("회의록.md 첨부 삭제")).toBeFocused();
  await expect(region).toHaveText("설치.exe 첨부 삭제됨");

  await expect(submit).not.toHaveAttribute("aria-describedby");
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  await input.press("Enter");
  await expect(sent).toHaveText("1");
});

for (const layout of ["stacked", "inline"] as const) {
  test(`ChatComposer — 맥락 이름표(${layout}): 첨부 줄 위의 자기 줄에 놓인다`, async ({ page }) => {
    const { root, shell, input, contextRow, attachmentsRow, toggle } = composerDropParts(page);
    if (layout === "inline") {
      await toggle("한 줄 배치로 보기").click();
      await expect(root).toHaveAttribute("data-layout", "inline");
    }
    await expect(root.getByRole("list", { name: "맥락", exact: true }).getByRole("listitem")).toHaveCount(3);
    const row = await edges(contextRow);
    const attachments = await edges(attachmentsRow);
    expect(row.bottom).toBeLessThanOrEqual(attachments.top);
    expect(attachments.bottom).toBeLessThanOrEqual((await edges(input)).top);
    expect(row.width).toBeCloseTo((await contentEdges(shell)).width, 1);
  });
}

test("ChatComposer — 맥락 이름표: 자리가 모자라면 줄을 바꾸고 긴 이름은 말줄임한다", async ({ page }) => {
  const { root, tags } = composerDropParts(page);
  const list = await contentEdges(root.locator('[data-slot="chat-composer-context-tags"]'));
  const [short, long, last] = [tags.nth(0), tags.nth(1), tags.nth(2)];
  const longBox = await edges(long);
  expect(longBox.width).toBeLessThanOrEqual(list.width);
  const label = long.locator('[data-slot="chat-composer-context-label"]');
  expect(await label.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  await expect(label).toHaveCSS("text-overflow", "ellipsis");
  const badge = await edges(long.locator('[data-slot="badge"]'));
  const remove = await edges(long.locator('[data-slot="chat-composer-context-remove"]'));
  expect(badge.right).toBeLessThanOrEqual(list.right);
  expect(remove.left).toBeGreaterThanOrEqual((await edges(label)).right);
  expect(remove.right).toBeLessThanOrEqual(badge.right);
  expect(remove.top).toBeGreaterThanOrEqual(badge.top);
  expect(remove.bottom).toBeLessThanOrEqual(badge.bottom);
  const shortBox = await edges(short);
  expect((await edges(last)).top).toBeGreaterThan(shortBox.bottom);
  expect(shortBox.height).toBeLessThanOrEqual(26);
});

test("ChatComposer — 맥락 이름표를 지우면 다음 · 앞 이름표, 모두 지우면 입력 칸으로 포커스가 가고 낭독한다", async ({ page }) => {
  const { input, contextRow, tagRemoves, items, region, toggle } = composerDropParts(page);
  const long = "아주 긴 맥락 이름표입니다 선택한 문서의 제목이 길어서 한 줄을 넘어갑니다";
  await expect(tagRemoves.first()).toHaveAccessibleName("견적서 2026 맥락 삭제");

  await tagRemoves.first().focus();
  await page.keyboard.press("Enter");
  await expect(toggle(`${long} 맥락 삭제`)).toBeFocused();
  await expect(region).toHaveText("견적서 2026 맥락 삭제됨");

  // 마지막 자리의 것을 지우면 앞의 것으로 간다.
  await toggle("선택한 항목 3개 맥락 삭제").focus();
  await page.keyboard.press("Enter");
  await expect(toggle(`${long} 맥락 삭제`)).toBeFocused();
  await expect(region).toHaveText("선택한 항목 3개 맥락 삭제됨");

  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
  await expect(region).toHaveText(`${long} 맥락 삭제됨`);
  await expect(contextRow).toHaveCount(0);
  await expect(items).toHaveCount(2);
});

test("ChatComposer — 터치에서 이름표 · 첨부의 지우기 버튼이 44px 이상이고 서로 겹치지 않는다", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3210/design");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  const { tags, tagRemoves, removes } = composerDropParts(page);
  await expect(tagRemoves).toHaveCount(3);
  await expect(removes).toHaveCount(2);

  const buttons = [...(await tagRemoves.all()), ...(await removes.all())];
  const boxes = await Promise.all(buttons.map(edges));
  for (const button of boxes) {
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
  }
  boxes.forEach((a, index) => {
    for (const b of boxes.slice(index + 1)) {
      const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      expect(apart).toBe(true);
    }
  });
  // 버튼 44 + 테두리 2. 이름표가 버튼보다 더 높아지지 않는다.
  for (const tag of await tags.all()) expect((await edges(tag)).height).toBeCloseTo(46, 0);
  await context.close();
});

test("ChatComposer — 비활성이면 끌어 온 표시가 없고 이름표를 지울 수 없으며, 오류 이유는 남는다", async ({ page }) => {
  const { root, indicator, tagRemoves, reason, region, toggle } = composerDropParts(page);
  await toggle("끌어 온 상태로 보기").click();
  await expect(indicator).toHaveCount(1);
  await toggle("비활성으로 보기").click();
  await expect(indicator).toHaveCount(0);
  await expect(root).not.toHaveAttribute("data-drop-active");
  for (const button of await tagRemoves.all()) {
    expect(await button.evaluate((node: HTMLButtonElement) => node.disabled)).toBe(true);
  }
  await expect(reason("큰파일.zip")).toBeVisible();

  // 비활성인 채로 켜면 낭독도 없다.
  await page.reload({ waitUntil: "networkidle" });
  await toggle("비활성으로 보기").click();
  await toggle("끌어 온 상태로 보기").click();
  await expect(toggle("끌어 온 상태로 보기")).toHaveAttribute("aria-pressed", "true");
  await expect(indicator).toHaveCount(0);
  await expect(region).toHaveText("");
});

test("ChatComposer — 끌어 놓기 · 오류 · 이름표를 쓰지 않는 입력기에는 새 요소와 속성이 없다", async ({ page }) => {
  for (const state of ["보내기 · 중지 · 첨부", "그림 첨부 · 첨부만 보내기", "보내기 막힘 · 보내는 중", "한 줄 배치"]) {
    const sample = specimen(page, "chat-composer.tsx", state);
    await expect(sample.locator('[data-slot="chat-composer"]')).not.toHaveCount(0);
    for (const selector of [
      "[data-drop-active]",
      "[data-invalid]",
      '[data-slot="chat-composer-context-row"]',
      '[data-slot="chat-composer-drop-indicator"]',
      '[data-slot="chat-composer-attachment-reason"]',
      '[data-slot="chat-composer-remove"][aria-describedby]',
    ]) {
      await expect(sample.locator(selector), `${state} ${selector}`).toHaveCount(0);
    }
  }
});

test("ChatComposer — 끌어 놓기 표본: 처음 · 끌어 온 상태 · 한 줄 배치에 axe 위반이 없다", async ({ page }) => {
  const { root, indicator, toggle } = composerDropParts(page);
  const violations = async () =>
    (
      await new AxeBuilder({ page })
        .include(`[data-specimen="chat-composer.tsx"][data-specimen-state="${COMPOSER_DROP_STATE}"]`)
        .analyze()
    ).violations;
  await expect(root).toHaveCount(1);
  expect(await violations()).toEqual([]);
  await toggle("끌어 온 상태로 보기").click();
  await expect(indicator).toHaveCount(1);
  expect(await violations()).toEqual([]);
  await toggle("한 줄 배치로 보기").click();
  await expect(root).toHaveAttribute("data-layout", "inline");
  expect(await violations()).toEqual([]);
});

const COMPOSER_LABEL_STATE = "이름이 보이는 실행 버튼";

function composerLabelSample(page: Page) {
  return specimen(page, "chat-composer.tsx", COMPOSER_LABEL_STATE);
}

/** 입력기 하나의 부분들. index 0 은 480px(동작 · 첨부 있음), 1 은 240px, 2 는 200px 에 아주 긴 이름이다. */
function composerLabelParts(sample: Locator, index: 0 | 1 | 2) {
  const root = sample.locator('[data-slot="chat-composer"]').nth(index);
  const submit = root.locator('[data-slot="chat-composer-submit"]');
  return {
    root,
    shell: root.locator('[data-slot="input-group"]'),
    input: root.getByRole("textbox"),
    submit,
    hint: submit.locator('[data-slot="chat-composer-submit-hint"]'),
    row: root.locator('[data-slot="chat-composer-attachments-row"]'),
    remove: root.getByRole("button", { name: "회의록.md 첨부 삭제", exact: true }),
    region: root.locator('[data-slot="chat-composer-status"]'),
  };
}

/** 표본의 조작 버튼을 포커스를 옮기지 않고 누른다. */
async function pressLabelToggle(sample: Locator, name: string) {
  await sample.getByRole("button", { name, exact: true }).evaluate((button: HTMLElement) => button.click());
}

async function removeLabelAttachment(parts: ReturnType<typeof composerLabelParts>) {
  await parts.remove.click();
  await expect(parts.row).toHaveCount(0);
}

function expectSameBox(actual: Awaited<ReturnType<typeof edges>>, expected: Awaited<ReturnType<typeof edges>>) {
  for (const side of ["left", "right", "top", "bottom"] as const) {
    expect(Math.abs(actual[side] - expected[side]), side).toBeLessThanOrEqual(0.5);
  }
}

/** 버튼이 껍데기 오른쪽의 같은 줄에 있고 위 · 아래가 같다. */
async function expectBesideShell(parts: ReturnType<typeof composerLabelParts>, height: number) {
  const shell = await edges(parts.shell);
  const submit = await edges(parts.submit);
  expect(submit.left).toBeGreaterThanOrEqual(shell.right);
  expect(Math.abs(submit.top - shell.top)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(submit.bottom - shell.bottom)).toBeLessThanOrEqual(0.5);
  expect(shell.height).toBeCloseTo(height, 0);
  expect(submit.height).toBeCloseTo(shell.height, 0);
}

/** 버튼이 껍데기 아래 줄의 오른쪽 끝에 있고 껍데기가 폭을 다 쓴다. */
async function expectBelowShell(parts: ReturnType<typeof composerLabelParts>) {
  const root = await edges(parts.root);
  const shell = await edges(parts.shell);
  const submit = await edges(parts.submit);
  expect(submit.top).toBeGreaterThanOrEqual(shell.bottom);
  expect(shell.width).toBeCloseTo(root.width, 1);
  expect(submit.right).toBeCloseTo(root.right, 1);
  expect(submit.left).toBeGreaterThanOrEqual(root.left - 0.5);
}

/** submitDisplay 를 주지 않은 입력기의 구조. */
async function expectNoLabelStructure(root: Locator) {
  await expect(root).not.toHaveAttribute("data-submit-display");
  await expect(root.locator('[data-slot="chat-composer-submit-faces"]')).toHaveCount(0);
  expect(
    await root.evaluate((node) => Array.from(node.children, (child) => child.getAttribute("data-slot"))),
  ).toEqual(["input-group", "chat-composer-status"]);
}

test("ChatComposer — submitDisplay 를 주지 않은 입력기에는 이름 버튼의 구조가 없다 (이슈 #68)", async ({ page }) => {
  for (const state of [
    "보내기 · 중지 · 첨부",
    "그림 첨부 · 첨부만 보내기",
    "보내기 막힘 · 보내는 중",
    COMPOSER_INLINE_STATE,
    COMPOSER_DROP_STATE,
  ]) {
    const roots = specimen(page, "chat-composer.tsx", state).locator('[data-slot="chat-composer"]');
    const count = await roots.count();
    expect(count, state).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) await expectNoLabelStructure(roots.nth(index));
  }

  const sample = composerLabelSample(page);
  const { root, shell, submit } = composerLabelParts(sample, 0);
  await expect(root).toHaveAttribute("data-submit-display", "label");
  await pressLabelToggle(sample, "아이콘 버튼으로 보기");
  await expectNoLabelStructure(root);
  await expect(shell.locator('[data-slot="chat-composer-submit"]')).toHaveCount(1);
  await expect(submit).toHaveAttribute("aria-label", "할 일 만들기");
  expect(await size(submit)).toEqual({ width: 32, height: 32 });
});

test("ChatComposer — 이름 버튼: 글자와 Enter 표시가 보이고 이름은 글자뿐이다 (이슈 #68)", async ({ page }) => {
  const { root, submit, hint } = composerLabelParts(composerLabelSample(page), 0);
  await expect(root).toHaveAttribute("data-submit-display", "label");
  expect(await submit.evaluate((node: HTMLElement) => node.innerText.trim())).toBe("할 일 만들기");
  await expect(hint).toBeVisible();
  await expect(hint).toHaveAttribute("aria-hidden", "true");
  const named = root.getByRole("button", { name: "할 일 만들기", exact: true });
  await expect(named).toHaveCount(1);
  await expect(named).toHaveAttribute("data-slot", "chat-composer-submit");
  await expect(submit).not.toHaveAttribute("aria-label");
  await expect(submit).not.toHaveAttribute("aria-keyshortcuts");
});

test("ChatComposer — 이름 버튼: 껍데기 밖 오른쪽에 있고 빈 입력의 높이가 껍데기와 같다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const first = composerLabelParts(sample, 0);
  const second = composerLabelParts(sample, 1);
  await removeLabelAttachment(first);
  await expect(first.shell.locator('[data-slot="chat-composer-submit"]')).toHaveCount(0);

  for (const { density, height } of [
    { density: "default", height: 38 },
    { density: "compact", height: 37.2 },
  ]) {
    await sample.evaluate((node, value) => node.setAttribute("data-ui-density", value), density);
    await expectBesideShell(first, height);
    // 동작이 없어도 껍데기 높이가 같다.
    expect((await edges(second.shell)).height).toBeCloseTo((await edges(first.shell)).height, 1);
    expect((await edges(second.submit)).height).toBeCloseTo((await edges(first.submit)).height, 1);
  }
});

test("ChatComposer — 이름 버튼: 터치에서 44px 이상이고 껍데기와 높이가 같다 (이슈 #68)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3210/design");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  const first = composerLabelParts(composerLabelSample(page), 0);
  await removeLabelAttachment(first);
  await expectBesideShell(first, 50);
  const box = await size(first.submit);
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await context.close();
});

test("ChatComposer — 이름 버튼: 글이 늘거나 첨부가 있어도 한 줄 높이로 아래 끝에 남는다 (이슈 #68)", async ({ page }) => {
  const parts = composerLabelParts(composerLabelSample(page), 0);
  const { shell, input, submit, row, region } = parts;

  // 첨부 줄은 껍데기 안에 있고, 버튼은 입력 줄 옆이다.
  const middle = (box: { top: number; bottom: number }) => (box.top + box.bottom) / 2;
  await expect(shell.locator('[data-slot="chat-composer-attachments-row"]')).toHaveCount(1);
  expect(Math.abs(middle(await edges(submit)) - middle(await edges(input)))).toBeLessThanOrEqual(1);
  expect((await edges(submit)).top).toBeGreaterThanOrEqual((await edges(row)).bottom - 3);

  await parts.remove.focus();
  await page.keyboard.press("Enter");
  await expect(row).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(region).toHaveText("회의록.md 첨부 삭제됨");

  const emptyShell = await edges(shell);
  const height = (await edges(submit)).height;
  for (const lines of [6, 12]) {
    await input.fill(Array.from({ length: lines }, (_, index) => String(index + 1)).join("\n"));
    const box = await edges(shell);
    const button = await edges(submit);
    expect(box.height).toBeGreaterThan(emptyShell.height + 100);
    expect(button.height).toBeCloseTo(height, 1);
    expect(Math.abs(button.bottom - box.bottom)).toBeLessThanOrEqual(0.5);
    expect(button.left).toBeGreaterThanOrEqual(box.right);
  }
});

test("ChatComposer — 이름 버튼: 컴포넌트가 좁으면 아래 줄 오른쪽 끝으로 내려가고, 넓히면 돌아온다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const first = composerLabelParts(sample, 0);
  const second = composerLabelParts(sample, 1);
  await removeLabelAttachment(first);
  await expectBesideShell(first, 38);
  await expectBelowShell(second);
  expect((await edges(second.submit)).width).toBeLessThan((await edges(second.root)).width);

  // 화면 폭은 그대로 두고 바깥 상자의 폭만 바꾼다.
  const setWidth = (width: string) =>
    first.root.evaluate((node, value) => {
      if (node.parentElement) node.parentElement.style.width = value;
    }, width);
  const width = (await edges(first.submit)).width;
  await setWidth("240px");
  await expectBelowShell(first);
  expect((await edges(first.submit)).width).toBeCloseTo(width, 1);
  await setWidth("");
  await expectBesideShell(first, 38);
});

test("ChatComposer — 이름 버튼: 컴포넌트보다 긴 이름은 버튼 안에서 말줄임되고 이름에는 전부 있다 (이슈 #68)", async ({ page }) => {
  const parts = composerLabelParts(composerLabelSample(page), 2);
  await expectBelowShell(parts);
  const root = await edges(parts.root);
  const submit = await edges(parts.submit);
  expect(submit.width).toBeLessThanOrEqual(root.width + 0.5);
  const text = parts.submit.locator('[data-face="send"] > span');
  await expect(text).toHaveCSS("text-overflow", "ellipsis");
  expect(await text.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  await expect(parts.hint).toBeVisible();
  const hint = await edges(parts.hint);
  expect(hint.left).toBeGreaterThanOrEqual((await edges(text)).right);
  expect(hint.right).toBeLessThanOrEqual(submit.right);
  await expect(parts.submit).toHaveAccessibleName("Aufgabe jetzt sofort erstellen und speichern");
});

test("ChatComposer — 이름 버튼: 보내기 · 보내는 중 · 중지에서 같은 요소가 폭과 자리와 포커스를 지킨다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const parts = composerLabelParts(sample, 0);
  const { input, submit, hint, region } = parts;
  const sent = sample.getByTestId("composer-label-sent");
  const stopped = sample.getByTestId("composer-label-stopped");
  await removeLabelAttachment(parts);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await input.fill("질문");
  const node = await submit.elementHandle();
  const before = await edges(submit);

  await submit.focus();
  await page.keyboard.press("Enter");
  await expect(sent).toHaveText("1");
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(submit).toHaveAccessibleName("할 일 만들기");
  await expect(submit).toHaveAccessibleDescription("보내는 중");
  expectSameBox(await edges(submit), before);
  await page.keyboard.press("Enter");
  await mouseClickCenter(page, submit);
  await expect(sent).toHaveText("1");
  await expect(submit).toBeFocused();

  const sending = await edges(submit);
  await pressLabelToggle(sample, "응답 시작");
  await expect(submit).toHaveAccessibleName("중지");
  await expect(submit).toHaveAttribute("data-mode", "stop");
  await expect(submit).not.toHaveAttribute("aria-busy");
  expect(await submit.evaluate((current, previous) => current === previous, node)).toBe(true);
  await expect(submit).toBeFocused();
  expectSameBox(await edges(submit), sending);
  await expect(hint).toBeHidden();
  expect(await submit.evaluate((button: HTMLElement) => button.innerText.trim())).toBe("중지");
  await expect(region).toHaveText("보내기 버튼이 중지로 바뀌었습니다");

  await submit.click();
  await expect(stopped).toHaveText("1");
  await expect(sent).toHaveText("1");
  await expect(submit).toHaveAccessibleName("할 일 만들기");
  await expect(hint).toBeVisible();

  // 중지가 될 수 없는 입력기는 중지 얼굴을 그리지 않는다.
  await expect(composerLabelParts(sample, 1).submit.locator('[data-face="send"]')).toHaveCount(1);
  await expect(composerLabelParts(sample, 1).submit.locator('[data-face="stop"]')).toHaveCount(0);
});

test("ChatComposer — 이름 버튼: 빈 값의 보내기는 막힌 색이고 Tab 으로 닿지만 보내지 않는다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const { input, submit } = composerLabelParts(sample, 0);
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(submit).not.toHaveAttribute("disabled");
  const blocked = await settledBackground(submit);
  await input.focus();
  await page.keyboard.press("Tab");
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sample.getByTestId("composer-label-sent")).toHaveText("0");
  await input.fill("질문");
  await expect(submit).not.toHaveAttribute("aria-disabled", "true");
  expect(await settledBackground(submit)).not.toBe(blocked);
});

test("ChatComposer — 이름 버튼: Enter 는 보내고 Shift+Enter 는 줄을 바꾸며, 조합 중 · 응답 중 Enter 는 보내지 않는다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const { input, region } = composerLabelParts(sample, 0);
  const sent = sample.getByTestId("composer-label-sent");
  await input.focus();
  await page.keyboard.type("a");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("b");
  await expect(input).toHaveValue("a\nb");
  // 손대지 않은 keydown 은 취소되지 않는다. dispatchEvent 는 취소되었으면 false 다.
  expect(
    await input.evaluate((node) =>
      node.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }),
      ),
    ),
  ).toBe(true);
  await expect(sent).toHaveText("0");
  await page.keyboard.press("Enter");
  await expect(sent).toHaveText("1");
  await expect(input).toHaveValue("");

  await pressLabelToggle(sample, "응답 시작");
  await expect(region).toHaveText("보내기 버튼이 중지로 바뀌었습니다");
  await input.fill("다음");
  await input.press("Enter");
  await expect(region).toHaveText("응답이 끝나면 보낼 수 있습니다");
  await expect(input).toHaveValue("다음");
  await expect(sent).toHaveText("1");
});

test("ChatComposer — 쓰는 도중 submitDisplay 를 바꿔도 입력 칸은 같은 요소이고 껍데기 높이가 같다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const parts = composerLabelParts(sample, 0);
  const { root, shell, input } = parts;
  await removeLabelAttachment(parts);
  await input.fill("쓰던 글");
  await input.focus();
  const node = await input.elementHandle();
  const height = (await edges(shell)).height;

  for (const display of ["icon", "label"]) {
    await pressLabelToggle(sample, "아이콘 버튼으로 보기");
    if (display === "label") await expect(root).toHaveAttribute("data-submit-display", "label");
    else await expect(root).not.toHaveAttribute("data-submit-display");
    expect(await input.evaluate((current, previous) => current === previous, node)).toBe(true);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("쓰던 글");
    expect((await edges(shell)).height).toBeCloseTo(height, 1);
  }
});

test("ChatComposer — 이름 버튼: 끌어 놓기 틀은 껍데기만 감싸고 자리를 바꾸지 않는다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const { root, shell, submit } = composerLabelParts(sample, 0);
  const indicator = root.locator('[data-slot="chat-composer-drop-indicator"]');
  const boxes = async () => [await edges(root), await edges(shell), await edges(submit)];
  const before = await boxes();
  await pressLabelToggle(sample, "끌어 온 상태로 보기");
  await expect(indicator).toHaveCount(1);
  expect(await boxes()).toEqual(before);
  const frame = await edges(indicator);
  expectSameBox(frame, await edges(shell));
  expect(frame.right).toBeLessThanOrEqual((await edges(submit)).left);
});

test("ChatComposer — 이름 버튼: 강제 색상에서도 높이가 껍데기와 같고 테두리가 보인다 (이슈 #68)", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const parts = composerLabelParts(composerLabelSample(page), 0);
  await removeLabelAttachment(parts);
  await expectBesideShell(parts, 38);
  const border = await parts.submit.evaluate((node) => {
    const { borderTopWidth, borderTopStyle, borderTopColor } = getComputedStyle(node);
    return { line: `${borderTopWidth} ${borderTopStyle}`, transparent: borderTopColor === "rgba(0, 0, 0, 0)" };
  });
  expect(border).toEqual({ line: "1px solid", transparent: false });
});

test("ChatComposer — 이름 버튼: 좁은 껍데기에서 띄어쓰기 없는 긴 첨부 이름이 껍데기 안에서 줄바꿈된다 (이슈 #68)", async ({ page }) => {
  const { root, shell, remove, submit } = composerLabelParts(composerLabelSample(page), 0);
  // 버튼이 아직 옆에 있는 폭. 표본에 없는 긴 이름은 글자만 바꿔 잰다.
  await root.evaluate((node) => {
    if (node.parentElement) node.parentElement.style.width = "300px";
  });
  const title = root.locator('[data-slot="chat-composer-attachment"] [data-slot="item-title"]');
  const lineHeight = (await edges(title)).height;
  await title.evaluate((node) => {
    if (node.firstChild) node.firstChild.nodeValue = "quarterly_report_final_version_2026.pdf";
  });
  const box = await edges(shell);
  expect((await edges(submit)).left).toBeGreaterThanOrEqual(box.right);
  for (const part of [title, root.locator('[data-slot="chat-composer-attachment"] [data-slot="item"]'), remove]) {
    expect((await edges(part)).right).toBeLessThanOrEqual(box.right);
  }
  expect(await title.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
  expect((await edges(title)).height).toBeGreaterThan(lineHeight * 1.5);
});

test("ChatComposer — 이름 버튼: 보내는 중에도 입력기보다 긴 이름이 버튼 밖으로 넘치지 않는다 (이슈 #68)", async ({ page }) => {
  const { root, input, submit } = composerLabelParts(composerLabelSample(page), 0);
  await root.evaluate((node) => {
    if (node.parentElement) node.parentElement.style.width = "200px";
  });
  await input.fill("질문");
  await input.press("Enter");
  await expect(submit).toHaveAttribute("aria-busy", "true");
  const text = submit.locator('[data-face="send"] > span');
  await text.evaluate((node) => {
    if (node.firstChild) node.firstChild.nodeValue = "Aufgabe jetzt sofort erstellen und speichern";
  });
  expect(await text.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  const button = await edges(submit);
  const label = await edges(submit.locator('[data-slot="button-label"]'));
  expect(button.width).toBeLessThanOrEqual((await edges(root)).width + 0.5);
  expect(label.left).toBeGreaterThanOrEqual(button.left);
  expect(label.right).toBeLessThanOrEqual(button.right);
  expect(await root.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
});

test("ChatComposer — 이름 버튼 표본: 빈 상태와 응답 중에 axe 위반이 없다 (이슈 #68)", async ({ page }) => {
  const sample = composerLabelSample(page);
  const violations = async () =>
    (
      await new AxeBuilder({ page })
        .include(`[data-specimen="chat-composer.tsx"][data-specimen-state="${COMPOSER_LABEL_STATE}"]`)
        .analyze()
    ).violations;
  await expect(sample).toHaveCount(1);
  expect(await violations()).toEqual([]);
  await pressLabelToggle(sample, "응답 시작");
  await expect(composerLabelParts(sample, 0).submit).toHaveAccessibleName("중지");
  expect(await violations()).toEqual([]);
});

function floatingPanelSample(page: Page) {
  return specimen(page, "side-panel.tsx", "떠 있는 변형 · 머리 동작 · 채움 본문 (고정 해제)");
}

async function rect(locator: Locator) {
  return locator.evaluate((node) => {
    const r = node.getBoundingClientRect();
    return { y: r.y, bottom: r.bottom };
  });
}

test("SidePanel — 떠 있는 표본: 머리 동작이 닫기 앞에 있고, 기록을 비워도 입력기가 바닥에 남는다", async ({ page }) => {
  const sample = floatingPanelSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const panel = sample.locator('aside[aria-labelledby="design-side-panel-chat-title"]');
  const header = panel.locator('[data-slot="card-header"]');
  const viewport = panel.locator('[data-slot="scroll-area-viewport"]');
  const composer = panel.locator('[data-slot="input-group"]');
  const items = panel.getByRole("list", { name: "패널 표본 대화" }).getByRole("listitem");
  const newChat = header.getByRole("button", { name: "새 대화", exact: true });
  const close = header.getByRole("button", { name: "패널 닫기", exact: true });

  await expect(panel).toHaveCount(1);
  const axe = await new AxeBuilder({ page })
    .include('[data-specimen-state="떠 있는 변형 · 머리 동작 · 채움 본문 (고정 해제)"]')
    .analyze();
  expect(axe.violations).toEqual([]);

  const look = await panel.evaluate((node) => {
    const style = getComputedStyle(node);
    const probe = document.createElement("div");
    probe.style.borderRadius = "var(--radius-container)";
    document.body.append(probe);
    const radius = getComputedStyle(probe).borderTopLeftRadius;
    probe.remove();
    return {
      position: style.position,
      borders: [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth],
      radii: [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ],
      radius,
    };
  });
  expect(look.position).toBe("static");
  expect(look.borders).toEqual(["1px", "1px", "1px", "1px"]);
  expect(look.radius).not.toBe("0px");
  expect(look.radii).toEqual([look.radius, look.radius, look.radius, look.radius]);

  expect(
    await header.getByRole("button").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label"))),
  ).toEqual(["새 대화", "패널 닫기"]);
  await newChat.focus();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();

  const scroll = await viewport.evaluate((node) => ({ height: node.scrollHeight, client: node.clientHeight }));
  expect(scroll.height).toBeGreaterThan(scroll.client);
  // 기대값은 토큰에서 만든다 — 바닥 테두리 1px + 본문 패딩 p-4(--spacing × 4).
  const unit = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.width = "var(--spacing)";
    document.body.append(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  });
  expect(unit).toBeGreaterThan(0);
  const panelBox = await rect(panel);
  const before = await rect(composer);
  expect(Math.abs(before.bottom - (panelBox.bottom - 1 - 4 * unit))).toBeLessThanOrEqual(0.5);

  await newChat.click();
  await expect(sample.getByTestId("side-panel-specimen-new")).toHaveText("1");
  await expect(items).toHaveCount(0);
  const after = await rect(composer);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(0.5);
});

test("SidePanel — 제목 한 줄 줄임: 이름은 전체 제목이고, 머리 동작의 자리가 그대로며, 메뉴 버튼이 제목 자리 안에 든다", async ({ page }) => {
  const state = "제목 한 줄 줄임 · 글 / 메뉴 버튼 (고정 해제)";
  const longTitle = "등대로 편지를 배달하는 여우의 하루를 여섯 컷으로 구성하고 표지까지 만들어 줘";
  const menuTitle = "여우의 하루를 그린 열두 쪽 그림책을 인쇄용으로 다시 구성하고 뒤표지 문구까지 써 줘";
  const sample = specimen(page, "side-panel.tsx", state);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await page.evaluate(() => document.fonts.ready);
  const panel = (key: string) => sample.locator(`aside[aria-labelledby="design-side-panel-title-${key}-title"]`);
  const heading = (key: string) => panel(key).getByRole("heading", { level: 2 });

  const axe = await new AxeBuilder({ page }).include(`[data-specimen-state="${state}"]`).analyze();
  expect(axe.violations).toEqual([]);

  // 이름 — 줄인 글과 메뉴 버튼 모두 전체 제목이다.
  await expect(panel("long")).toHaveAccessibleName(longTitle);
  await expect(panel("menu")).toHaveAccessibleName(menuTitle);
  for (const name of [longTitle, menuTitle]) {
    await expect(sample.getByRole("complementary", { name, exact: true })).toHaveCount(1);
  }

  // 긴 글 — 한 줄이고 실제로 넘쳐 줄어든다.
  const overflow = (locator: Locator) =>
    locator.evaluate((node) => ({
      hidden: node.scrollWidth - node.clientWidth,
      ellipsis: getComputedStyle(node).textOverflow,
    }));
  const long = await overflow(heading("long"));
  expect(long.hidden).toBeGreaterThan(0);
  expect(long.ellipsis).toBe("ellipsis");
  expect((await size(heading("long"))).height).toBe((await size(heading("short"))).height);

  // 머리 동작과 닫기의 패널 안 위치 — 세 패널이 같다.
  const offsets = (key: string) =>
    panel(key).evaluate((node) => {
      const base = node.getBoundingClientRect();
      return [...node.querySelectorAll('[data-slot="card-action"] > *')].map((control) => {
        const box = control.getBoundingClientRect();
        return { x: box.x - base.x, y: box.y - base.y };
      });
    });
  const expected = await offsets("short");
  expect(expected).toHaveLength(2);
  for (const key of ["long", "menu"]) {
    const actual = await offsets(key);
    expect(actual).toHaveLength(2);
    actual.forEach((point, index) => {
      expect(Math.abs(point.x - expected[index].x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(point.y - expected[index].y)).toBeLessThanOrEqual(0.5);
    });
  }

  // 메뉴 버튼 — 포커스 표시(굵기 + 간격)까지 제목 상자 안이라 잘리지 않고, 안쪽 글만 줄어든다.
  const trigger = heading("menu").getByRole("button", { name: menuTitle, exact: true });
  const room = await trigger.evaluate((node) => {
    const probe = document.createElement("div");
    probe.style.width = "var(--spacing-focus-clearance)";
    document.body.append(probe);
    const clearance = probe.getBoundingClientRect().width;
    probe.remove();
    const title = node.closest("h2");
    if (!title) throw new Error("제목이 없다");
    const outer = title.getBoundingClientRect();
    const inner = node.getBoundingClientRect();
    return {
      clearance,
      sides: [
        inner.left - outer.left,
        inner.top - outer.top,
        outer.right - inner.right,
        outer.bottom - inner.bottom,
      ],
    };
  });
  expect(room.clearance).toBeGreaterThan(0);
  for (const side of room.sides) expect(side).toBeGreaterThanOrEqual(room.clearance - 0.5);
  const label = await overflow(trigger.locator("span").filter({ hasText: menuTitle }).last());
  expect(label.hidden).toBeGreaterThan(0);
  expect(label.ellipsis).toBe("ellipsis");

  // Tab — 제목 버튼 → 머리 동작 → 닫기.
  await trigger.focus();
  await page.keyboard.press("Tab");
  await expect(panel("menu").getByRole("button", { name: "메뉴 제목 새 대화", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(panel("menu").getByRole("link", { name: "메뉴 제목 닫기", exact: true })).toBeFocused();
});

test("SidePanel — spacer flush: 꽉 찬 영역이 패널의 왼쪽 선에서 끝나고, 좁은 폭에서는 패널이 아래로 내려온다", async ({ page }) => {
  const state = "꽉 찬 영역 옆 · spacer flush";
  const sample = specimen(page, "side-panel.tsx", state);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const axe = await new AxeBuilder({ page }).include(`[data-specimen-state="${state}"]`).analyze();
  expect(axe.violations).toEqual([]);

  const layout = (key: string) =>
    sample.getByTestId(`side-panel-flush-${key}`).evaluate((frame) => {
      const [area, spacer, panel] = [...frame.children];
      const box = (node: Element) => {
        const { left, right, top, bottom } = node.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      return {
        count: frame.children.length,
        frame: box(frame),
        area: box(area),
        panel: box(panel),
        spacerHidden: spacer.getAttribute("aria-hidden"),
        spacerDisplay: getComputedStyle(spacer).display,
        position: getComputedStyle(panel).position,
      };
    });
  const near = (actual: number, expected: number) =>
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(0.5);

  for (const density of ["default", "compact"]) {
    for (const key of ["floating", "rail"]) {
      await sample
        .getByTestId(`side-panel-flush-${key}`)
        .evaluate((node, value) => node.setAttribute("data-ui-density", value), density);
    }
    for (const width of [1280, 1000, 800]) {
      await page.setViewportSize({ width, height: 900 });
      for (const key of ["floating", "rail"]) {
        await test.step(`${density} · ${width}px · ${key}`, async () => {
          const now = await layout(key);
          expect(now.count).toBe(3);
          expect(now.spacerHidden).toBe("true");
          if (width >= 850) {
            expect(now.position).toBe("fixed");
            expect(now.spacerDisplay).toBe("block");
            expect(now.area.right).toBeGreaterThan(now.area.left);
            near(now.area.right, now.panel.left);
          } else {
            expect(now.position).toBe("static");
            expect(now.spacerDisplay).toBe("none");
            near(now.panel.top, now.area.bottom);
            near(now.panel.left, now.frame.left);
            near(now.panel.right, now.frame.right);
          }
        });
      }
    }
  }
});

test("ScrollArea — scrollbarGutter: stable 은 막대 자리를 늘 비우고, 기본값은 겹친 채로 둔다", async ({ page }) => {
  const state = "막대 자리 · overlay / stable";
  const sample = specimen(page, "scroll-area.tsx", state);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const axe = await new AxeBuilder({ page }).include(`[data-specimen-state="${state}"]`).analyze();
  expect(axe.violations).toEqual([]);

  const area = (key: string) => sample.getByTestId(`scroll-gutter-${key}`);
  const bar = (key: string) => area(key).locator('[data-slot="scroll-area-scrollbar"]');
  const layout = (key: string) =>
    area(key).evaluate((root) => {
      const viewport = root.querySelector('[data-slot="scroll-area-viewport"]')!;
      const content = viewport.firstElementChild!.getBoundingClientRect();
      const scrollbar = root.querySelector('[data-slot="scroll-area-scrollbar"]')?.getBoundingClientRect();
      return {
        viewportWidth: viewport.getBoundingClientRect().width,
        contentWidth: content.width,
        contentRight: content.right,
        bar: scrollbar ? { left: scrollbar.left, width: scrollbar.width } : null,
      };
    });

  for (const [density, barWidth] of [["default", 10], ["compact", 8]] as const) {
    await test.step(density, async () => {
      await sample.evaluate((node, value) => node.setAttribute("data-ui-density", value), density);
      await expect(bar("overlay")).toBeVisible();
      await expect(bar("stable")).toBeVisible();
      await expect(bar("short")).toHaveCount(0);

      const overlay = await layout("overlay");
      const stable = await layout("stable");
      const short = await layout("short");

      // 막대 폭이 밀도를 따라 바뀌었는지부터 본다 — 아니면 compact 를 재지 않은 것이다.
      expect(stable.bar!.width).toBeCloseTo(barWidth, 1);
      expect(stable.contentRight).toBeLessThanOrEqual(stable.bar!.left + 0.5);
      expect(Math.abs(overlay.contentWidth - overlay.viewportWidth)).toBeLessThanOrEqual(0.5);
      expect(overlay.contentRight).toBeGreaterThan(overlay.bar!.left + 0.5);
      expect(Math.abs(short.contentWidth - stable.contentWidth)).toBeLessThanOrEqual(0.5);
    });
  }
});

/** #37 — 기본 닫기 버튼이 'Close' 로 읽히고 이름을 바꿀 수 없었다. */
test("Dialog · Sheet — 닫기 버튼의 이름은 기본이 '닫기' 이고 closeLabel 로 바꾼다", async ({ page }) => {
  const defaults = page.locator('[data-specimen^="dialog.tsx"][data-specimen-state="트리거 → 오버레이"]');
  const named = specimen(page, "dialog.tsx · sheet.tsx", "닫기 버튼 이름 · closeLabel");
  const cases = [
    { sample: defaults, trigger: "Dialog", title: "워크스페이스 개념 안내", names: ["닫기"] },
    { sample: defaults, trigger: "Sheet", title: "선택한 프로젝트", names: ["닫기"] },
    { sample: named, trigger: "닫기가 둘인 대화상자", title: "연결 안내", names: ["안내 닫기", "닫기"] },
    { sample: named, trigger: "이름을 준 패널", title: "프로젝트 정보", names: ["프로젝트 정보 닫기"] },
  ];

  for (const { sample, trigger, title, names } of cases) {
    const opener = sample.getByRole("button", { name: trigger, exact: true });
    const popup = page.getByRole("dialog", { name: title, exact: true });

    for (const name of names) {
      await test.step(`${trigger} — ${name}`, async () => {
        await opener.click();
        await expect(popup).toBeVisible();
        await expect(popup).not.toHaveAttribute("closelabel", /.*/);
        // 창 안의 버튼은 닫기 버튼뿐이다. 이름마다 하나씩 정확히 찾아져야 한다.
        await expect(popup.getByRole("button")).toHaveCount(names.length);
        for (const each of names) {
          await expect(popup.getByRole("button", { name: each, exact: true })).toHaveCount(1);
        }

        await popup.getByRole("button", { name, exact: true }).click();
        await expect(popup).toHaveCount(0);
        await expect(opener).toBeFocused();
      });
    }
  }

  await named.getByRole("button", { name: "닫기가 둘인 대화상자", exact: true }).click();
  const popup = page.getByRole("dialog", { name: "연결 안내", exact: true });
  await expect(popup).toBeVisible();
  // 나타나는 동안의 반투명 색으로 대비를 재지 않는다.
  await popup.evaluate((node) => Promise.all(node.getAnimations({ subtree: true }).map((each) => each.finished)));
  const axe = await new AxeBuilder({ page }).include('[data-slot="dialog-content"]').analyze();
  expect(axe.violations).toEqual([]);
});

function secretSample(page: Page) {
  return section(page).locator('[data-specimen="secret-input.tsx"]');
}

/** 합성 paste 이벤트 — 루트 설정(클립보드 권한)을 바꾸지 않으려고 쓴다. */
async function syntheticPaste(locator: Locator, text: string) {
  return locator.evaluate((node, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    return node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
}

async function valueLength(locator: Locator) {
  return locator.evaluate((node: HTMLInputElement) => node.value.length);
}

/** 상태 줄의 글자 그대로(공백을 접지 않는다). */
async function secretState(sample: Locator) {
  return sample.locator('[data-slot="secret-input-state"]').evaluate((node) => node.textContent ?? "");
}

test("SecretInput — 표본: 글자 키는 막히고, 붙여넣은 값은 읽으면 비워진다", async ({ page }) => {
  const sample = secretSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const input = sample.getByLabel("접속 토큰", { exact: true });
  const empty = await new AxeBuilder({ page }).include('[data-specimen="secret-input.tsx"]').analyze();
  expect(empty.violations).toEqual([]);

  await input.evaluate((node) => {
    const store = window as unknown as { __secretInputs: number };
    store.__secretInputs = 0;
    node.addEventListener("input", () => {
      store.__secretInputs += 1;
    }, { capture: true });
  });
  await input.focus();
  await page.keyboard.type("abc");
  expect(await valueLength(input)).toBe(0);
  // beforeinput 에서 막혔다 — 값이 들어갔다가 지워진 것이 아니다.
  expect(await page.evaluate(() => (window as unknown as { __secretInputs: number }).__secretInputs)).toBe(0);
  await expect.poll(() => secretState(sample)).toBe("직접 입력할 수 없습니다. 붙여넣어 주세요.");

  expect(await syntheticPaste(input, "tok-example-0001")).toBe(false);
  expect(await valueLength(input)).toBe(16);
  await expect.poll(() => secretState(sample)).toBe("붙여넣음 · 16자");
  await expect(sample.getByTestId("secret-specimen-filled")).toHaveText("예");

  await sample.getByRole("button", { name: "읽고 비우기", exact: true }).click();
  await expect(sample.getByTestId("secret-specimen-length")).toHaveText("16");
  expect(await valueLength(input)).toBe(0);
  await sample.getByRole("button", { name: "읽고 비우기", exact: true }).click();
  await expect(sample.getByTestId("secret-specimen-length")).toHaveText("0");
});

test("SecretInput — 표본: 오류가 입력에 이어진다", async ({ page }) => {
  const sample = secretSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const input = sample.getByLabel("접속 토큰", { exact: true });

  await sample.getByRole("button", { name: "오류 보이기", exact: true }).click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  const first = await input.evaluate((node) => {
    const id = (node.getAttribute("aria-describedby") ?? "").split(" ")[0];
    return document.getElementById(id)?.textContent ?? null;
  });
  expect(first).toBe("토큰이 맞지 않습니다. 다시 붙여넣어 주세요.");
  const invalid = await new AxeBuilder({ page }).include('[data-specimen="secret-input.tsx"]').analyze();
  expect(invalid.violations).toEqual([]);
});

function googleSample(page: Page) {
  return specimen(page, "google-sign-in-button.tsx", "기본 · 비활성 · 처리 중 · 계속하기");
}

/** 계산된 background-image 의 data URI 바이트 SHA-256. 기대값은 손으로 적은 Google 자산의 해시다. */
async function googleLogoHash(locator: Locator) {
  return locator.evaluate(async (node) => {
    const image = getComputedStyle(node).backgroundImage;
    if (!image.startsWith('url("data:image/svg+xml;base64,')) throw new Error(`로고 주소가 아니다: ${image.slice(0, 60)}`);
    const bytes = await (await fetch(image.slice(5, -2))).arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return [...digest].map((x) => x.toString(16).padStart(2, "0")).join("");
  });
}

test("GoogleSignInButton — 표본: 네 버튼의 이름 · 색 · 로고", async ({ page }) => {
  const sample = googleSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const axe = await new AxeBuilder({ page }).include('[data-specimen="google-sign-in-button.tsx"]').analyze();
  expect(axe.violations).toEqual([]);

  const signin = sample.getByRole("button", { name: "Google 계정으로 로그인", exact: true });
  const proceed = sample.getByRole("button", { name: "Google 계정으로 계속하기", exact: true });
  await expect(signin).toHaveCount(3);
  await expect(proceed).toHaveCount(1);

  const first = signin.first();
  await expect(first).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(first).toHaveCSS("border-top-color", "rgb(116, 119, 117)");
  await expect(first).toHaveCSS("color", "rgb(31, 31, 31)");
  expect((await size(first)).height).toBe(40);
  // loading 을 주지 않은 버튼도 라벨 조각을 갖는다(켜고 끌 때 구조가 바뀌지 않는다).
  await expect(proceed.locator('[data-slot="button-label"]')).toHaveCount(1);

  // Next 의 프로덕션 CSS 를 거쳐도 자산 바이트가 같다.
  for (const button of [...(await signin.all()), proceed]) {
    expect(await googleLogoHash(button)).toBe("a6b7524174e5143f771c3ad2923e24a19aa86e7a5823dd1be0e1494fea05b6a4");
  }
});

test("GoogleSignInButton — 표본: 비활성과 처리 중이 서로 다르다", async ({ page }) => {
  const sample = googleSample(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const buttons = sample.getByRole("button");
  const disabled = buttons.nth(1);
  const loading = buttons.nth(2);

  await expect(disabled).toBeDisabled();
  await expect(disabled).toHaveCSS("background-color", "rgb(242, 242, 242)");
  await expect(disabled).not.toHaveAttribute("aria-busy", /.*/);

  await expect(loading).toHaveAttribute("aria-busy", "true");
  await expect(loading).toHaveAttribute("aria-disabled", "true");
  await expect(loading).not.toHaveAttribute("disabled", /.*/);
  await expect(loading).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await loading.focus();
  await expect(loading).toBeFocused();
  await expect(loading).toHaveAccessibleDescription("처리 중");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(loading.locator('[data-slot="button-loading"]').getByText("처리 중", { exact: true })).toBeVisible();
  await expect(loading.locator('[data-slot="button-spinner"]')).toBeHidden();
});

// ── ThumbnailButton (이슈 #27) ──────────────────────────────
// 표본은 상호작용 구역이 아니라 입력·편집 구역에 있다.

const THUMBNAIL = '[data-specimen="thumbnail-button.tsx"]';

function thumbnail(page: Page, name: string) {
  return page.locator(THUMBNAIL).getByRole("button", { name, exact: true });
}

async function thumbnailLook(locator: Locator) {
  return locator.evaluate((node) => {
    const style = getComputedStyle(node);
    return { border: style.borderTopColor, background: style.backgroundColor };
  });
}

test("ThumbnailButton — 이름은 label 이고, selected 를 넘긴 버튼만 aria-pressed 를 갖는다", async ({ page }) => {
  const sample = page.locator(THUMBNAIL);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(sample.getByRole("group", { name: "컷 고르기", exact: true })).toBeVisible();
  await expect(sample.getByRole("button")).toHaveCount(6);

  const pressed: Record<string, string | null> = {
    "컷 01, 요구사항": "false",
    "컷 02, 시안": "true",
    "컷 03, 검토": "false",
    "컷 04, 준비 중": "false",
    "흐름도 추가": null,
    "예시 영상, 15초": null,
  };
  for (const [name, value] of Object.entries(pressed)) {
    const button = thumbnail(page, name);
    await expect(button, name).toHaveCount(1);
    expect(await button.getAttribute("aria-pressed"), name).toBe(value);
    await expect(
      button.locator("a, button, input, select, textarea, [tabindex], video[controls]"),
      name,
    ).toHaveCount(0);
  }

  const axe = await new AxeBuilder({ page }).include(THUMBNAIL).analyze();
  expect(axe.violations).toEqual([]);
});

test("ThumbnailButton — 선택은 테두리 · 배경 · ✓ 로 보이고, 키보드로 한 번씩 눌린다", async ({ page }) => {
  const first = thumbnail(page, "컷 01, 요구사항");
  const second = thumbnail(page, "컷 02, 시안");
  const third = thumbnail(page, "컷 03, 검토");
  const add = thumbnail(page, "흐름도 추가");
  const count = page.getByTestId("thumbnail-add-count");
  const check = '[data-slot="thumbnail-button-check"]';

  await first.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const idle = await thumbnailLook(first);
  const selected = await thumbnailLook(second);
  // 격자 행이 버튼 높이를 맞추므로 버튼만 재면 테두리 굵기 변화를 놓친다. 그림 면도 함께 잰다.
  const face = first.locator('[data-slot="thumbnail-button-media"]');
  const before = { button: await size(first), face: await size(face) };
  expect(selected.border).not.toBe(idle.border);
  expect(selected.background).not.toBe(idle.background);
  await expect(first.locator(check)).toHaveCount(0);
  await expect(second.locator(check)).toBeVisible();

  // hover 배경은 기본과도 선택과도 다르다.
  await first.hover();
  const hover = await thumbnailLook(first);
  expect(hover.background).not.toBe(idle.background);
  expect(hover.background).not.toBe(selected.background);
  await page.mouse.move(0, 0);

  // Tab 으로 옮기고 Enter 로 고른다.
  await second.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(first).toBeFocused();
  await expect(first).toHaveCSS("outline-style", "solid");
  await expect(first).toHaveCSS("outline-width", "2px");
  await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(second).toHaveAttribute("aria-pressed", "false");
  await expect(first.locator(check)).toBeVisible();
  expect(await thumbnailLook(first)).toEqual(selected);
  // 누름 축소(scale)가 끝난 뒤의 크기를 비교한다.
  await expect
    .poll(async () => ({ button: await size(first), face: await size(face) }))
    .toEqual(before);

  // 비활성(컷 04)은 Tab 이 건너뛴다.
  await expect(thumbnail(page, "컷 04, 준비 중")).toBeDisabled();
  await third.focus();
  await page.keyboard.press("Tab");
  await expect(add).toBeFocused();

  // Enter 와 Space 가 각각 한 번 누른다.
  await expect(count).toHaveText("추가 0번");
  await page.keyboard.press("Enter");
  await expect(count).toHaveText("추가 1번");
  await page.keyboard.press("Space");
  await expect(count).toHaveText("추가 2번");
});

test("ThumbnailButton — 그림과 영상이 비율대로 면을 채우고, 그 위를 눌러도 눌린다", async ({ page }) => {
  // 이름 · 그림 태그 · 비율. 첫째는 width/height, 둘째는 fill 을 준 next/image 다.
  const cases = [
    ["컷 01, 요구사항", "img", 3 / 2],
    ["흐름도 추가", "img", 3 / 2],
    ["예시 영상, 15초", "video", 16 / 9],
  ] as const;
  for (const [name, tag, ratio] of cases) {
    const button = thumbnail(page, name);
    await button.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const face = await button.locator('[data-slot="thumbnail-button-media"]').boundingBox();
    if (!face) throw new Error("그림 면이 그려지지 않았다");
    expect(Math.abs(face.width / face.height - ratio), name).toBeLessThan(0.02);
    expect(await button.locator(tag).boundingBox(), name).toEqual(face);
    await expect(button.locator(tag), name).toHaveCSS("object-fit", "cover");
  }

  // 그림 가운데를 마우스 좌표로 누른다.
  await mouseClickCenter(page, thumbnail(page, "컷 01, 요구사항").locator("img"));
  await expect(thumbnail(page, "컷 01, 요구사항")).toHaveAttribute("aria-pressed", "true");
  await mouseClickCenter(page, thumbnail(page, "흐름도 추가").locator("img"));
  await expect(page.getByTestId("thumbnail-add-count")).toHaveText("추가 1번");

  // 영상 표본에는 동작이 없어, 눌림이 버튼에 닿는지를 이벤트로 센다.
  const clip = thumbnail(page, "예시 영상, 15초");
  await clip.evaluate((node) => {
    node.addEventListener("click", (event) => {
      node.setAttribute("data-clicked-on", (event.target as Element).tagName);
    });
  });
  await mouseClickCenter(page, clip.locator("video"));
  await expect(clip).toHaveAttribute("data-clicked-on", "BUTTON");
});

const noticeSpecimen = (page: Page) => specimen(page, "button.tsx", "알림 점 · 기본 / 어두운 범위");
const NOTICE_DOT = '[data-slot="button-notice"]';

/** `node` 안에 탐침을 넣어 배경색 값(토큰 · 시스템 색)의 계산 값을 읽는다. */
async function colorIn(node: Locator, value: string) {
  return node.evaluate((element, color) => {
    const probe = document.createElement("div");
    probe.style.forcedColorAdjust = "none";
    probe.style.backgroundColor = color;
    element.appendChild(probe);
    const computed = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return computed;
  }, value);
}

test("알림 점 — 뜻이 버튼 이름 끝에 붙고 툴팁에도 글자로 보인다", async ({ page }) => {
  const sample = noticeSpecimen(page);
  for (const prefix of ["밝은", "어두운"]) {
    // 비활성 · 처리 중에도 이름에 뜻이 남는다.
    for (const name of ["업데이트", "테두리", "원형", "비활성", "처리 중"]) {
      const button = sample.getByRole("button", { name: `${prefix} ${name}, 새 버전 있음`, exact: true });
      await expect(button).toHaveCount(1);
      await expect(button.locator(NOTICE_DOT)).toHaveCount(1);
    }
    const plain = sample.getByRole("button", { name: `${prefix} 업데이트 없음`, exact: true });
    await expect(plain).toHaveCount(1);
    await expect(plain.locator(NOTICE_DOT)).toHaveCount(0);
  }

  const axe = await new AxeBuilder({ page })
    .include('[data-specimen-state="알림 점 · 기본 / 어두운 범위"]')
    .analyze();
  expect(axe.violations).toEqual([]);

  const withTooltip = sample.getByRole("button", { name: "툴팁 업데이트, 새 버전 있음", exact: true });
  await withTooltip.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await withTooltip.hover();
  await expect(page.locator('[data-slot="tooltip-content"]')).toHaveText("툴팁 업데이트, 새 버전 있음");
});

test("알림 점 — 버튼 크기를 바꾸지 않고 오른쪽 위에서 범위의 색을 따른다", async ({ page }) => {
  const sample = noticeSpecimen(page);
  await sample.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const group = (theme: string) => sample.locator(`[data-notice-sample="${theme}"]`);
  const button = (theme: string, name: string) => group(theme).getByRole("button", { name, exact: true });

  const geometry = (target: Locator) =>
    target.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const icon = node.querySelector("svg")!.getBoundingClientRect();
      return { width: box.width, height: box.height, iconX: icon.x - box.x, iconY: icon.y - box.y };
    });
  const withDot = button("light", "밝은 업데이트, 새 버전 있음");
  expect(await geometry(withDot)).toEqual(await geometry(button("light", "밝은 업데이트 없음")));

  for (const name of ["밝은 업데이트, 새 버전 있음", "밝은 원형, 새 버전 있음"]) {
    const offset = await button("light", name).evaluate((node, selector) => {
      const box = node.getBoundingClientRect();
      const dot = node.querySelector(selector)!.getBoundingClientRect();
      return {
        x: dot.x + dot.width / 2 - (box.x + box.width / 2),
        y: dot.y + dot.height / 2 - (box.y + box.height / 2),
      };
    }, NOTICE_DOT);
    expect(offset.x, name).toBeGreaterThan(0);
    expect(offset.y, name).toBeLessThan(0);
  }

  const primary: string[] = [];
  const background: string[] = [];
  for (const [theme, prefix] of [["light", "밝은"], ["dark", "어두운"]]) {
    const dot = button(theme, `${prefix} 업데이트, 새 버전 있음`).locator(NOTICE_DOT);
    primary.push(await colorIn(group(theme), "var(--primary)"));
    background.push(await colorIn(group(theme), "var(--background)"));
    await expect(dot).toHaveCSS("background-color", primary.at(-1)!);
    await expect(dot).toHaveCSS("border-top-color", background.at(-1)!);
    await expect(dot).toHaveCSS("opacity", "1");
    await expect(button(theme, `${prefix} 처리 중, 새 버전 있음`).locator(NOTICE_DOT)).toHaveCSS("opacity", "0");
  }
  expect(primary[0]).not.toBe(primary[1]);
  expect(background[0]).not.toBe(background[1]);

  await page.emulateMedia({ forcedColors: "active" });
  // 밝은 쪽은 --background 와 Canvas 가 같은 흰색일 수 있어, 어두운 범위에서도 본다.
  for (const [theme, prefix] of [["light", "밝은"], ["dark", "어두운"]]) {
    const dot = button(theme, `${prefix} 업데이트, 새 버전 있음`).locator(NOTICE_DOT);
    await expect(dot).toHaveCSS("background-color", await colorIn(group(theme), "CanvasText"));
    await expect(dot).toHaveCSS("border-top-color", await colorIn(group(theme), "Canvas"));
  }
});

/** #29 — 데스크톱 창 상단 띠. 창 끌기 자체는 Tauri 창에서만 일어나므로 여기서는 속성만 본다. */
function titlebarSpecimen(page: Page) {
  return page.locator('[data-specimen="window-titlebar.tsx"]');
}

/** 띠의 상자와, 띠 왼쪽에서 첫 자식까지의 거리. */
async function titlebarBox(strip: Locator) {
  return strip.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const first = node.firstElementChild!.getBoundingClientRect();
    return { x: box.x, y: box.y, height: box.height, inset: first.x - box.x };
  });
}

test("창 상단 띠 — 끌기 속성 · 높이 32px · 창 버튼 자리 80px, 사이드바의 모서리에서 시작한다", async ({ page }) => {
  const sample = titlebarSpecimen(page);
  const head = sample.getByTestId("titlebar-head");
  const body = sample.getByTestId("titlebar-body");
  const plain = sample.getByTestId("titlebar-plain");
  await head.evaluate((node) => node.scrollIntoView({ block: "center" }));

  for (const [strip, inset] of [[head, 80], [body, 8], [plain, 8]] as const) {
    await expect(strip).toHaveAttribute("data-tauri-drag-region", "deep");
    const box = await titlebarBox(strip);
    expect(box.height).toBe(32);
    expect(box.inset).toBeCloseTo(inset, 1);
  }

  const sidebar = await sample.locator('[data-slot="sidebar-container"]').boundingBox();
  if (!sidebar) throw new Error("사이드바가 그려지지 않았다");
  const headBox = await titlebarBox(head);
  expect(headBox.x).toBeCloseTo(sidebar.x, 1);
  expect(headBox.y).toBeCloseTo(sidebar.y, 1);
});

test("창 상단 띠 — 사이드바를 접고 펼치는 동안에도 본문 도구가 창 버튼 자리로 들어가지 않는다", async ({ page }) => {
  const sample = titlebarSpecimen(page);
  const frame = sample.getByTestId("titlebar-window");
  const body = sample.getByTestId("titlebar-body");
  await frame.evaluate((node) => node.scrollIntoView({ block: "center" }));

  /** 버튼을 누르고, 움직임이 끝날 때까지 프레임마다 본문 띠 첫 내용의 왼쪽(창 기준)을 모은다. */
  const pressAndRecord = (strip: string) =>
    frame.evaluate(async (node, testId) => {
      const bodyStrip = node.querySelector('[data-testid="titlebar-body"]')!;
      const left = () =>
        bodyStrip.firstElementChild!.getBoundingClientRect().x - node.getBoundingClientRect().x;
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      node.querySelector<HTMLElement>(`[data-testid="${testId}"] [data-slot="sidebar-trigger"]`)!.click();
      const lefts: number[] = [];
      await nextFrame();
      // 전이는 다음 스타일 계산에서 시작한다. 시작한 뒤 상자 안의 움직임이 모두 끝날 때까지 잰다.
      do {
        lefts.push(left());
        await nextFrame();
      } while (node.getAnimations({ subtree: true }).some((animation) => animation.playState === "running"));
      lefts.push(left());
      return lefts;
    }, strip);

  const closing = await pressAndRecord("titlebar-head");
  await expect(body).toHaveAttribute("data-controls-inset", "true");
  expect(closing.at(-1)).toBeCloseTo(80, 1);

  const opening = await pressAndRecord("titlebar-body");
  await expect(body).toHaveAttribute("data-controls-inset", "false");
  // 펼친 뒤에는 사이드바(256px) 옆 8px 이다.
  expect(opening.at(-1)).toBeCloseTo(264, 1);

  for (const lefts of [closing, opening]) {
    // 중간 프레임을 실제로 쟀는지 — 처음과 끝만 재면 겹침을 놓친다.
    expect(lefts.length).toBeGreaterThan(5);
    expect(Math.min(...lefts)).toBeGreaterThanOrEqual(79);
  }
});

test("창 상단 띠 — 안의 버튼이 눌리고 포커스 표시가 띠 안에 남으며, 띠는 Tab 정지점이 아니다", async ({ page }) => {
  const sample = titlebarSpecimen(page);
  const body = sample.getByTestId("titlebar-body");
  const create = body.getByRole("button", { name: "새 문서", exact: true });

  await mouseClickCenter(page, create);
  await expect(sample.getByText("새 문서 1번", { exact: true })).toBeVisible();
  await create.focus();
  await page.keyboard.press("Enter");
  await expect(sample.getByText("새 문서 2번", { exact: true })).toBeVisible();

  const room = await create.evaluate((node) => {
    const style = getComputedStyle(node);
    const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const button = node.getBoundingClientRect();
    const strip = node.closest('[data-slot="window-titlebar"]')!.getBoundingClientRect();
    return {
      outline: style.outlineStyle,
      ring,
      top: button.top - ring - strip.top,
      bottom: strip.bottom - button.bottom - ring,
      right: strip.right - button.right - ring,
    };
  });
  expect(room.outline).toBe("solid");
  expect(room.ring).toBeGreaterThan(0);
  for (const side of [room.top, room.bottom, room.right]) expect(side).toBeGreaterThanOrEqual(0);

  for (const id of ["titlebar-head", "titlebar-body", "titlebar-plain"]) {
    const strip = sample.getByTestId(id);
    await expect(strip).not.toHaveAttribute("role", /.*/);
    expect(await strip.evaluate((node: HTMLElement) => node.tabIndex)).toBe(-1);
  }

  const axe = await new AxeBuilder({ page }).include('[data-specimen="window-titlebar.tsx"]').analyze();
  expect(axe.violations).toEqual([]);
});

/** #85 — offcanvas 로 접힌 사이드바는 화면 밖에 있을 뿐이라, 숨기지 않으면 안의 버튼에 포커스가 간다. */
test("접힌 사이드바 — 포커스가 밖의 여닫는 버튼으로 옮겨 가고 안의 메뉴에는 닿지 않는다", async ({ page }) => {
  const sample = titlebarSpecimen(page);
  const container = sample.locator('[data-slot="sidebar-container"]');
  const menu = container.locator('[data-slot="sidebar-menu-button"]');
  const headTrigger = sample.getByTestId("titlebar-head").locator('[data-slot="sidebar-trigger"]');
  const bodyTrigger = sample.getByTestId("titlebar-body").locator('[data-slot="sidebar-trigger"]');
  await container.evaluate((node) => node.scrollIntoView({ block: "center" }));

  await headTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(bodyTrigger).toBeFocused();
  await expect(menu).toHaveCSS("visibility", "hidden");
  await expect(sample.getByRole("button", { name: "프로젝트", exact: true })).toHaveCount(0);

  await page.keyboard.press("Shift+Tab");
  expect(await container.evaluate((node) => node.contains(document.activeElement))).toBe(false);

  await bodyTrigger.click();
  await expect(menu).toBeVisible();
  await menu.focus();
  await expect(menu).toBeFocused();
});

/** 한 Provider 의 offcanvas 사이드바는 함께 접힌다. 다른 쪽 안의 버튼도 곧 숨지만 접히는 동안은 포커스를 받는다. */
test("접힌 사이드바 — 포커스가 함께 접히는 다른 사이드바 안의 버튼으로 가지 않는다", async ({ page }) => {
  const sample = titlebarSpecimen(page);
  const wrapper = sample.locator('[data-slot="sidebar-wrapper"]');
  await wrapper.evaluate((node) => {
    const other = document.createElement("div");
    other.dataset.slot = "sidebar";
    other.dataset.collapsible = "offcanvas";
    const trigger = document.createElement("button");
    trigger.dataset.slot = "sidebar-trigger";
    trigger.textContent = "다른 사이드바";
    other.append(trigger);
    node.prepend(other);
  });

  await wrapper.locator('[data-slot="sidebar-menu-button"]').focus();
  await page.keyboard.press("Control+b");
  await expect(sample.getByTestId("titlebar-body").locator('[data-slot="sidebar-trigger"]')).toBeFocused();
});

test("접힌 사이드바 — 미끄러지는 동안은 보이고 다 접힌 뒤에 숨는다", async ({ page }) => {
  const sample = titlebarSpecimen(page);
  const frame = sample.getByTestId("titlebar-window");
  await frame.evaluate((node) => node.scrollIntoView({ block: "center" }));

  const { width, frames } = await frame.evaluate(async (node) => {
    const container = node.querySelector('[data-slot="sidebar-container"]')!;
    const measure = () => ({
      left: container.getBoundingClientRect().x - node.getBoundingClientRect().x,
      visibility: getComputedStyle(container).visibility,
    });
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const width = container.getBoundingClientRect().width;
    node.querySelector<HTMLElement>('[data-testid="titlebar-head"] [data-slot="sidebar-trigger"]')!.click();
    const frames: ReturnType<typeof measure>[] = [];
    await nextFrame();
    do {
      frames.push(measure());
      await nextFrame();
    } while (node.getAnimations({ subtree: true }).some((animation) => animation.playState === "running"));
    frames.push(measure());
    return { width, frames };
  });

  const moving = frames.filter(({ left }) => left < 0 && left > -width);
  expect(moving.length).toBeGreaterThanOrEqual(4);
  expect(moving.filter(({ visibility }) => visibility !== "visible")).toEqual([]);
  expect(frames.at(-1)!.left).toBeCloseTo(-width, 1);
  expect(frames.at(-1)!.visibility).toBe("hidden");
});

for (const side of ["left", "right"] as const) {
  test(`접힌 사이드바 — 레일은 남아 마우스로 다시 편다 (${side})`, async ({ page }) => {
    const frame = page.getByTestId(`sidebar-edge-${side}`);
    const shell = frame.locator('[data-slot="sidebar"]');
    const menu = frame.locator('[data-slot="sidebar-menu-button"]');
    const rail = frame.locator('[data-slot="sidebar-rail"]');

    await mouseClickCenter(page, rail);
    await expect(shell).toHaveAttribute("data-state", "collapsed");
    await expect(menu).toHaveCSS("visibility", "hidden");
    await expect(rail).toHaveCSS("visibility", "visible");

    const box = await frame.boundingBox();
    if (!box) throw new Error("표본이 그려지지 않았다");
    await page.mouse.click(side === "left" ? box.x + 3 : box.x + box.width - 3, box.y + box.height / 2);
    await expect(shell).toHaveAttribute("data-state", "expanded");
    await expect(menu).toBeVisible();
  });
}

/** #35 — 구분선의 폭이 100% 면 왼쪽 여백만큼 사이드바 오른쪽 밖으로 나간다. */
test("SidebarSeparator — 기본과 compact 에서 좌우 여백이 같고 사이드바 안에 그려진다", async ({ page }) => {
  const sample = page.locator(
    '[data-specimen="sidebar.tsx"][data-specimen-state="상자 안 표본 (collapsible=none)"]',
  );
  const separator = sample.locator('[data-slot="sidebar-separator"]');
  await expect(separator).toHaveCount(1);

  for (const [density, margin] of [["default", 8], ["compact", 6.4]] as const) {
    await test.step(density, async () => {
      await sample.evaluate((node, value) => node.setAttribute("data-ui-density", value), density);
      const gap = await separator.evaluate((node) => {
        const line = node.getBoundingClientRect();
        const sidebar = node.closest('[data-slot="sidebar"]')!.getBoundingClientRect();
        return { left: line.left - sidebar.left, right: sidebar.right - line.right };
      });
      expect(Math.abs(gap.left - margin)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(gap.right - margin)).toBeLessThanOrEqual(0.5);
    });
  }
});

/** #40 — 한 상자 안에서 하나를 고르는 행 목록. A 는 제어, B 는 비제어(어두운 범위의 폼)다. */
const RADIO_LIST_A = '[data-specimen="radio-list.tsx"][data-specimen-state="선택 / 미선택 / 비활성 · 이유"]';
const RADIO_LIST_B = '[data-specimen="radio-list.tsx"][data-specimen-state="폼 제출 · 어두운 범위"]';
const LONG_TITLE = "이름이 길어 한 줄에 들어가지 않는 선택지는 말줄임 없이 다음 줄로 이어서 끝까지 보여 줍니다";
const CLEAR = "rgba(0, 0, 0, 0)";

function radioRow(root: Locator, title: string) {
  return root.locator('[data-slot="radio-list-row"]').filter({ has: root.page().getByText(title, { exact: true }) });
}

function radioOf(root: Locator, title: string) {
  return root.getByRole("radio", { name: title, exact: true });
}

/** 그 자리에서 계산한 토큰 색 — 어두운 범위 안에서는 어두운 값이다. */
async function tokenIn(scope: Locator, token: string) {
  return scope.evaluate((node, name) => {
    if (name.startsWith("--") && !getComputedStyle(node).getPropertyValue(name)) throw new Error(`없는 토큰: ${name}`);
    const probe = document.createElement("span");
    probe.style.color = name.startsWith("--") ? `var(${name})` : name;
    node.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("요소가 화면에 그려지지 않았다");
  return box;
}

/** 고른 라디오 · 바탕이 칠해진 행 · 점이 보이는 행이 모두 그 행 하나인지 본다. */
async function expectOnlyPicked(root: Locator, title: string) {
  const selected = await tokenIn(root.locator("fieldset"), "--selected");
  await expect(root.getByRole("radio", { checked: true })).toHaveCount(1);
  await expect(radioOf(root, title)).toBeChecked();
  const rows = await root.locator('[data-slot="radio-list-row"]').evaluateAll((nodes) =>
    nodes
      .filter((node) => !node.querySelector("input")!.disabled)
      .map((node) => ({
        title: node.querySelector('[data-slot="radio-list-title"]')!.textContent,
        background: getComputedStyle(node).backgroundColor,
        dot: getComputedStyle(node.querySelector('[data-slot="radio-list-indicator"] > span')!).visibility,
      })),
  );
  for (const row of rows) {
    const picked = row.title === title;
    expect(row).toEqual({
      title: row.title,
      background: picked ? selected : CLEAR,
      dot: picked ? "visible" : "hidden",
    });
  }
}

test("RadioList — 이름은 제목만이고 설명과 비활성 이유는 설명으로 읽힌다 (이슈 #40)", async ({ page }) => {
  const sample = page.locator(RADIO_LIST_A);
  const group = sample.getByRole("group", { name: "대화에 쓸 AI", exact: true });
  await expect(group.getByRole("radio")).toHaveCount(4);
  await expect(radioOf(group, "Claude")).toHaveAccessibleDescription("구독 계정으로 연결해 씁니다");
  await expect(radioOf(group, LONG_TITLE)).toHaveAccessibleDescription(/^설명도 줄이지 않습니다\./);
  await expect(page.locator(RADIO_LIST_B).getByRole("group", { name: "실행 위치", exact: true })).toHaveCount(1);

  const team = radioOf(group, "팀 계정");
  const row = radioRow(sample, "팀 계정");
  await expect(team).toBeDisabled();
  await expect(team).toHaveAccessibleDescription("관리자 승인이 있어야 고를 수 있습니다");
  await expect(row.getByText("팀이 함께 쓰는 계정입니다")).toHaveCount(0);
  await expect(row.locator('[data-slot="radio-list-description"]')).toHaveCSS(
    "color",
    await tokenIn(sample, "--color-charcoal"),
  );
  await expect(row.locator('[data-slot="radio-list-title"]')).toHaveCSS("color", await tokenIn(sample, "--color-mute"));

  await mouseClickCenter(page, row);
  await expect(sample.getByTestId("radio-list-value")).toHaveText("고른 값: local");
  await expectOnlyPicked(sample, "로컬 모델");

  for (const selector of [RADIO_LIST_A, RADIO_LIST_B]) {
    const axe = await new AxeBuilder({ page }).include(selector).analyze();
    expect(axe.violations).toEqual([]);
  }
});

test("RadioList — 행 어디를 눌러도 골라지고, 고른 모양은 언제나 그 행 하나다 (이슈 #40)", async ({ page }) => {
  const sample = page.locator(RADIO_LIST_A);
  const value = sample.getByTestId("radio-list-value");
  const sizes = () =>
    sample.locator('[data-slot="radio-list-row"]').evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect();
        return [box.width, box.height];
      }),
    );
  await expectOnlyPicked(sample, "로컬 모델");
  const before = await sizes();

  await mouseClickCenter(page, radioRow(sample, "Claude").locator('[data-slot="radio-list-icon"]'));
  await expect(value).toHaveText("고른 값: claude");
  await expectOnlyPickedAway(page, sample, "Claude");

  await mouseClickCenter(page, radioRow(sample, LONG_TITLE).locator('[data-slot="radio-list-indicator"]'));
  await expect(value).toHaveText("고른 값: long");
  await expectOnlyPickedAway(page, sample, LONG_TITLE);

  await mouseClickCenter(page, radioRow(sample, "로컬 모델").locator('[data-slot="radio-list-description"]'));
  await expect(value).toHaveText("고른 값: local");
  await expectOnlyPickedAway(page, sample, "로컬 모델");
  expect(await sizes()).toEqual(before);

  const form = page.locator(RADIO_LIST_B);
  await expectOnlyPicked(form, "이 기기");
  await mouseClickCenter(page, radioRow(form, "클라우드"));
  await expectOnlyPickedAway(page, form, "클라우드");
});

/** 마우스가 남긴 hover 바탕을 치우고 본다. */
async function expectOnlyPickedAway(page: Page, root: Locator, title: string) {
  await page.mouse.move(0, 0);
  await expectOnlyPicked(root, title);
}

test("RadioList — hover 는 고르지 않은 행에만 보이고, 어두운 범위의 값을 따른다 (이슈 #40)", async ({ page }) => {
  const sample = page.locator(RADIO_LIST_A);
  const dark = page.locator(RADIO_LIST_B);

  for (const [root, other, picked] of [
    [sample, "Claude", "로컬 모델"],
    [dark, "클라우드", "이 기기"],
  ] as const) {
    const accent = await tokenIn(root.locator("fieldset"), "--accent");
    const selected = await tokenIn(root.locator("fieldset"), "--selected");
    expect(selected).not.toBe(accent);
    await radioRow(root, other).hover();
    await expect(radioRow(root, other)).toHaveCSS("background-color", accent);
    await radioRow(root, picked).hover();
    await expect(radioRow(root, picked)).toHaveCSS("background-color", selected);
  }
  expect(await tokenIn(dark.locator("fieldset"), "--selected")).not.toBe(
    await tokenIn(sample.locator("fieldset"), "--selected"),
  );

  const team = radioRow(sample, "팀 계정");
  const muted = await tokenIn(sample, "--muted");
  await expect(team).toHaveCSS("background-color", muted);
  await team.hover({ force: true });
  expect(await team.evaluate((node) => node.matches(":hover"))).toBe(true);
  await expect(team).toHaveCSS("background-color", muted);
});

test("RadioList — 방향키로 옮기고, 포커스 링은 행 안쪽에 모서리를 따라 그려진다 (이슈 #40)", async ({ page }) => {
  const sample = page.locator(RADIO_LIST_A);
  const value = sample.getByTestId("radio-list-value");
  const ring = await tokenIn(sample, "--ring");

  // 마우스로 누른 뒤에는 링이 없다.
  await mouseClickCenter(page, radioRow(sample, "로컬 모델"));
  await expect(radioOf(sample, "로컬 모델")).toBeFocused();
  await expect(radioRow(sample, "로컬 모델")).toHaveCSS("outline-style", "none");

  // Tab 으로 고른 라디오에 닿는다.
  await page.keyboard.press("Shift+Tab");
  await expect(radioOf(sample, "로컬 모델")).not.toBeFocused();
  await page.keyboard.press("Tab");
  await expect(radioOf(sample, "로컬 모델")).toBeFocused();

  const expectRing = async (title: string) => {
    const row = radioRow(sample, title);
    await expect(row).toHaveCSS("outline-style", "solid");
    await expect(row).toHaveCSS("outline-width", "2px");
    await expect(row).toHaveCSS("outline-color", ring);
    await expect(row).toHaveCSS("outline-offset", "-2px");
    // 링 안쪽에 카드 색 띠가 있어 고른 바탕에 바로 닿지 않는다.
    const card = await tokenIn(row, "--card");
    await expect.poll(() => row.evaluate((node) => getComputedStyle(node).boxShadow)).toContain(`${card} 0px 0px 0px 4px inset`);
  };
  await expectRing("로컬 모델");

  // 다음 행이 화면 아래에 걸치게 두고 옮긴다 — 행 전체가 보이게 스크롤되어야 한다.
  const long = radioRow(sample, LONG_TITLE);
  await long.evaluate((node) => {
    const box = node.getBoundingClientRect();
    window.scrollBy({ top: box.top + box.height / 2 - window.innerHeight, behavior: "instant" });
  });
  const viewport = page.viewportSize()!;
  const cut = await boxOf(long);
  expect(cut.y + cut.height).toBeGreaterThan(viewport.height);
  await page.keyboard.press("ArrowDown");
  await expect(value).toHaveText("고른 값: long");
  await expect(radioOf(sample, LONG_TITLE)).toBeFocused();
  await expectRing(LONG_TITLE);
  await expect
    .poll(async () => {
      const box = await boxOf(long);
      return box.y >= 0 && box.y + box.height <= viewport.height;
    })
    .toBe(true);
  expect(await boxOf(radioOf(sample, LONG_TITLE))).toEqual(await boxOf(long));

  // 끝에서는 비활성 행을 건너뛰어 처음으로 간다.
  await page.keyboard.press("ArrowDown");
  await expect(value).toHaveText("고른 값: claude");
  await expect(radioOf(sample, "Claude")).toBeFocused();
  await expectRing("Claude");
  expect(await boxOf(radioOf(sample, "Claude"))).toEqual(await boxOf(radioRow(sample, "Claude")));

  const corners = await sample.locator("fieldset").evaluate((node) => {
    const rows = [...node.querySelectorAll('[data-slot="radio-list-row"]')].map((row) => getComputedStyle(row));
    const card = getComputedStyle(node.querySelector('[data-slot="card"]')!);
    return {
      card: card.borderTopLeftRadius,
      outer: [
        rows[0].borderTopLeftRadius,
        rows[0].borderTopRightRadius,
        rows.at(-1)!.borderBottomLeftRadius,
        rows.at(-1)!.borderBottomRightRadius,
      ],
    };
  });
  expect(parseFloat(corners.card)).toBeGreaterThan(0);
  expect(corners.outer).toEqual(Array(4).fill(corners.card));
});

test("RadioList — 라디오에서 Enter 로도, 저장 버튼으로도 고른 값이 제출된다 (이슈 #40)", async ({ page }) => {
  const sample = page.locator(RADIO_LIST_B);
  const submitted = sample.getByTestId("radio-list-submitted");

  await mouseClickCenter(page, radioRow(sample, "클라우드"));
  await page.keyboard.press("Enter");
  await expect(submitted).toHaveText("cloud");

  await mouseClickCenter(page, radioRow(sample, "이 기기"));
  await sample.getByRole("button", { name: "저장" }).click();
  await expect(submitted).toHaveText("device");
  await mouseClickCenter(page, radioRow(sample, "클라우드"));
  await sample.getByRole("button", { name: "저장" }).click();
  await expect(submitted).toHaveText("cloud");
});

test("RadioList — 강제 색상에서도 고른 행의 점과 포커스 링이 보인다 (이슈 #40)", async ({ page }) => {
  const sample = page.locator(RADIO_LIST_A);
  await page.emulateMedia({ forcedColors: "active" });
  const dot = (title: string) => radioRow(sample, title).locator('[data-slot="radio-list-indicator"] > span');

  await expect(dot("로컬 모델")).toBeVisible();
  await expect(dot("로컬 모델")).toHaveCSS("forced-color-adjust", "none");
  await expect(dot("로컬 모델")).toHaveCSS("background-color", await tokenIn(sample, "CanvasText"));
  for (const title of ["Claude", LONG_TITLE, "팀 계정"]) await expect(dot(title)).toBeHidden();

  await radioOf(sample, "로컬 모델").focus();
  await page.keyboard.press("ArrowUp");
  await expect(radioOf(sample, "Claude")).toBeFocused();
  await expect(radioRow(sample, "Claude")).toHaveCSS("outline-style", "solid");
  await expect(radioRow(sample, "Claude")).toHaveCSS("outline-color", await tokenIn(sample, "Highlight"));
});

test("RadioList — 320px 에서 긴 글이 줄바꿈되고 선택 표시가 행 안에 남는다 (이슈 #40)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const row = radioRow(page.locator(RADIO_LIST_A), LONG_TITLE);
  const fits = await row.evaluate((node) => node.scrollWidth <= node.clientWidth);
  expect(fits).toBe(true);
  const title = await row.locator('[data-slot="radio-list-title"]').evaluate((node) => ({
    cut: node.scrollWidth > node.clientWidth,
    lines: node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight),
  }));
  expect(title.cut).toBe(false);
  expect(title.lines).toBeGreaterThan(1.5);

  const outer = await boxOf(row);
  const list = await boxOf(page.locator(RADIO_LIST_A));
  expect(outer.x + outer.width).toBeLessThanOrEqual(list.x + list.width);
  const mark = await boxOf(row.locator('[data-slot="radio-list-indicator"]'));
  expect(mark.x).toBeGreaterThanOrEqual(outer.x);
  expect(mark.x + mark.width).toBeLessThanOrEqual(outer.x + outer.width);
  expect(mark.y + mark.height).toBeLessThanOrEqual(outer.y + outer.height);
});

test.describe("RadioList — 자바스크립트를 끈 화면 (이슈 #40)", () => {
  test.use({ javaScriptEnabled: false });

  test("행을 눌러 고르고 저장하면 고른 값이 제출된다", async ({ page }) => {
    const sample = page.locator(RADIO_LIST_B);
    await radioRow(sample, "클라우드").click();
    await expect(radioOf(sample, "클라우드")).toBeChecked();
    await sample.getByRole("button", { name: "저장" }).click();
    await expect(page).toHaveURL(/[?&]design-run=cloud(&|$)/);
  });
});

/** #41 — 단계 막대. A 는 밝은 화면(단계를 넘기는 줄 포함), B 는 어두운 범위 · 좁은 폭 · 낭독 글자다. */
const PROGRESS = '[data-specimen="progress.tsx"][data-specimen-state="진행 중 / 완료"]';
const PROGRESS_STEPS_A = '[data-specimen="progress.tsx"][data-specimen-state="단계 막대 — 지난 · 현재 · 남은"]';
const PROGRESS_STEPS_B = '[data-specimen="progress.tsx"][data-specimen-state="단계 막대 — 어두운 범위 · 좁은 폭 · 낭독 글자"]';

function stepsNamed(root: Locator, name: string) {
  return root.getByRole("img", { name, exact: true });
}

function stepBars(steps: Locator) {
  return steps.locator('[data-slot="progress-steps-bar"]');
}

function stepStates(steps: Locator) {
  return stepBars(steps).evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-state")));
}

function stepRects(steps: Locator) {
  return stepBars(steps).evaluateAll((nodes) =>
    nodes.map((node) => {
      const { left, right, top, width, height } = node.getBoundingClientRect();
      return { left, right, top, width, height };
    }),
  );
}

test("ProgressSteps — 이름 한 번만 읽히고 막대와 보이는 글자는 읽히지 않는다 (이슈 #41)", async ({ page }) => {
  const sample = page.locator(PROGRESS_STEPS_A);
  const steps = stepsNamed(sample, "3단계 중 2단계");
  await expect(steps).toHaveCount(1);
  // 접근성 트리에 남는 것은 이름이 있는 img 하나뿐이다.
  expect(await steps.ariaSnapshot()).toBe('- img "3단계 중 2단계"');

  const label = steps.getByText("2 / 3 단계", { exact: true });
  await expect(label).toBeVisible();
  await expect(label).toHaveAttribute("aria-hidden", "true");
  await expect(steps.locator('[data-slot="progress-steps-track"]')).toHaveAttribute("aria-hidden", "true");

  await expect(sample.getByRole("img")).toHaveCount(5);
  await expect(sample.getByRole("progressbar")).toHaveCount(0);

  await expect(stepsNamed(page.locator(PROGRESS_STEPS_B), "Step 2 of 3")).toHaveCount(1);

  for (const selector of [PROGRESS_STEPS_A, PROGRESS_STEPS_B]) {
    const axe = await new AxeBuilder({ page }).include(selector).analyze();
    expect(axe.violations).toEqual([]);
  }
});

test("ProgressSteps — 현재 막대만 두 배로 길고, 지난 · 현재 · 남은의 색이 테마마다 다르다 (이슈 #41)", async ({ page }) => {
  const colors: string[][] = [];
  for (const selector of [PROGRESS_STEPS_A, PROGRESS_STEPS_B]) {
    const steps = stepsNamed(page.locator(selector), "3단계 중 2단계");
    expect(await stepStates(steps)).toEqual(["past", "current", "upcoming"]);

    const [past, current, upcoming] = await stepRects(steps);
    expect(past.width).toBeGreaterThan(0);
    expect(upcoming.width).toBeCloseTo(past.width, 1);
    expect(current.width).toBeCloseTo(past.width * 2, 1);

    const expected: string[] = [];
    for (const [index, token] of ["--color-charcoal", "--primary", "--color-mute"].entries()) {
      const color = await tokenIn(steps, token);
      await expect(stepBars(steps).nth(index)).toHaveCSS("background-color", color);
      expected.push(color);
    }
    expect(new Set(expected).size).toBe(3);
    colors.push(expected);
  }
  const [light, dark] = colors;
  for (const index of [0, 1, 2]) expect(dark[index]).not.toBe(light[index]);
});

test("ProgressSteps — 보이는 글자가 막대 앞에 같은 높이로 놓인다 (이슈 #41)", async ({ page }) => {
  const steps = stepsNamed(page.locator(PROGRESS_STEPS_A), "3단계 중 2단계");
  await expect(steps.getByText("2 / 3 단계", { exact: true })).toBeVisible();
  await expect(steps.locator('[data-slot="progress-steps-label"]')).toHaveText("2 / 3 단계");
  // 따로 재면 그 사이 페이지가 움직였을 때 좌표가 어긋난다. 한 번에 잰다(#89).
  const { root, label, first } = await steps.evaluate((node) => {
    const rect = (element: Element) => {
      const { left, right, top, height } = element.getBoundingClientRect();
      return { left, right, top, height };
    };
    return {
      root: rect(node),
      label: rect(node.querySelector('[data-slot="progress-steps-label"]')!),
      first: rect(node.querySelector('[data-slot="progress-steps-bar"]')!),
    };
  });

  expect(label.right).toBeLessThan(first.left);
  const labelMiddle = label.top - root.top + label.height / 2;
  const barMiddle = first.top - root.top + first.height / 2;
  expect(Math.abs(labelMiddle - barMiddle)).toBeLessThanOrEqual(1);
});

test("ProgressSteps — 단계를 넘기면 이름 · 현재 막대 · 글자가 함께 바뀌고 처음으로 돌아온다 (이슈 #41)", async ({ page }) => {
  const sample = page.locator(PROGRESS_STEPS_A);
  const live = sample.getByTestId("progress-steps-live");
  const next = sample.getByRole("button", { name: "다음 단계", exact: true });

  const expectStep = async (step: number) => {
    await expect(live).toHaveAccessibleName(`4단계 중 ${step}단계`);
    await expect(live.getByText(`${step} / 4 단계`, { exact: true })).toBeVisible();
    expect(await stepStates(live)).toEqual(
      [1, 2, 3, 4].map((bar) => (bar < step ? "past" : bar === step ? "current" : "upcoming")),
    );
    // 길이가 옮겨 가는 움직임이 끝나면 그 막대만 두 배다.
    await expect
      .poll(async () => {
        const widths = (await stepRects(live)).map((rect) => rect.width);
        const short = Math.min(...widths);
        return widths.map((width) => Math.round((width / short) * 100) / 100);
      })
      .toEqual([1, 2, 3, 4].map((bar) => (bar === step ? 2 : 1)));
  };

  await expectStep(1);
  for (const step of [2, 3, 4, 1]) {
    await next.click();
    await expectStep(step);
  }
});

test("ProgressSteps — 강제 색상에서 현재 · 지난은 채움, 남은은 빈 윤곽으로 보인다 (이슈 #41)", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const steps = stepsNamed(page.locator(PROGRESS_STEPS_A), "3단계 중 2단계");
  const [past, current, upcoming] = [0, 1, 2].map((index) => stepBars(steps).nth(index));
  const ink = await tokenIn(steps, "CanvasText");

  for (const bar of [past, current]) {
    await expect(bar).toHaveCSS("forced-color-adjust", "none");
    await expect(bar).toHaveCSS("background-color", ink);
  }
  await expect(upcoming).toHaveCSS("outline-style", "solid");
  await expect(upcoming).toHaveCSS("outline-width", "1px");
  await expect(upcoming).toHaveCSS("outline-color", ink);
  await expect(upcoming).not.toHaveCSS("background-color", ink);

  const [pastRect, currentRect, upcomingRect] = await stepRects(steps);
  expect(currentRect.width).toBeGreaterThan(pastRect.width);
  expect(currentRect.width).toBeGreaterThan(upcomingRect.width);
});

test("ProgressSteps — 움직임 줄이기에서는 막대가 바로 바뀐다 (이슈 #41)", async ({ page }) => {
  const bar = stepBars(page.locator(PROGRESS_STEPS_A).getByTestId("progress-steps-live")).first();
  const seconds = () => bar.evaluate((node) => parseFloat(getComputedStyle(node).transitionDuration));
  await expect(bar).toHaveCSS("transition-property", "all");
  expect(await seconds()).toBeGreaterThan(0.01);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await seconds()).toBeLessThanOrEqual(0.00001);
});

test("ProgressSteps — 좁은 상자에서 막대 열둘이 한 줄에 줄어들고 상자를 넘지 않는다 (이슈 #41)", async ({ page }) => {
  const steps = stepsNamed(page.locator(PROGRESS_STEPS_B), "12단계 중 5단계");
  const box = await steps.evaluate((node) => {
    const parent = node.parentElement!;
    return {
      right: parent.getBoundingClientRect().right,
      rootRight: node.getBoundingClientRect().right,
      fits: [parent, node].every((item) => item.scrollWidth <= item.clientWidth),
    };
  });
  expect(box.fits).toBe(true);
  expect(box.rootRight).toBeLessThanOrEqual(box.right + 0.5);

  const rects = await stepRects(steps);
  expect(rects).toHaveLength(12);
  expect(new Set(rects.map((rect) => Math.round(rect.top))).size).toBe(1);
  expect(rects.at(-1)!.right).toBeLessThanOrEqual(box.right + 0.5);

  // 제 길이보다 줄어들었고, 그래도 현재 막대가 가장 길다.
  const others = rects.filter((_, index) => index !== 4).map((rect) => rect.width);
  const [natural] = await stepRects(stepsNamed(page.locator(PROGRESS_STEPS_B), "3단계 중 2단계"));
  expect(Math.max(...others)).toBeLessThan(natural.width);
  expect(Math.min(...others)).toBeGreaterThan(0);
  expect(rects[4].width).toBeGreaterThan(Math.max(...others));
});

test("ProgressSteps — 320px 화면에서 표본이 가로로 넘치지 않는다 (이슈 #41)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const over = await page.locator(PROGRESS_STEPS_A).evaluate((node) => {
    const edge = node.getBoundingClientRect().right;
    return {
      edge,
      scrolls: node.scrollWidth > node.clientWidth,
      outside: [...node.querySelectorAll('[data-slot^="progress-steps"]')].filter(
        (item) => item.getBoundingClientRect().right > edge,
      ).length,
    };
  });
  expect(over.edge).toBeLessThanOrEqual(320);
  expect(over.scrolls).toBe(false);
  expect(over.outside).toBe(0);
});

test("ProgressSteps — Tab 이 단계 막대에 멈추지 않는다 (이슈 #41)", async ({ page }) => {
  const sample = page.locator(PROGRESS_STEPS_A);
  const next = sample.getByRole("button", { name: "다음 단계", exact: true });
  await expect(sample.locator("[tabindex]:not(button)")).toHaveCount(0);

  // 단계 막대 다섯은 모두 버튼 앞에 있다. 거꾸로 나가면 표본 밖이고, 다시 들어오면 바로 버튼이다.
  await next.focus();
  await page.keyboard.press("Shift+Tab");
  expect(await sample.evaluate((node) => node.contains(document.activeElement))).toBe(false);
  await page.keyboard.press("Tab");
  await expect(next).toBeFocused();
});

test("Progress — 이어진 막대는 값과 이름이 그대로다 (이슈 #41)", async ({ page }) => {
  const sample = page.locator(PROGRESS);
  await expect(sample.getByRole("progressbar")).toHaveCount(2);
  for (const [name, value] of [["마일스톤 2 진행률", "60"], ["마일스톤 1 진행률", "100"]]) {
    await expect(sample.getByRole("progressbar", { name, exact: true })).toHaveAttribute("aria-valuenow", value);
  }
});

/** #44 — 문장이 들어가는 누르는 행. 왼쪽은 기본 밀도 240px, 오른쪽은 compact 240px 이다. */
const PRESS_SHORT = "회의 제목을 주간 회의로";
const PRESS_LONG = "Rename the P2 meeting card to Weekly run";
const PRESS_LONG_COMPACT = "P2의 회의 카드 제목을 주간 회의로 바꾸고 담당자도 나로 지정해 주세요";

function pressParts(page: Page) {
  const sample = specimen(page, "item.tsx", "누르는 행");
  const base = sample.getByTestId("item-press-default");
  const compact = sample.getByTestId("item-press-compact");
  const row = (group: Locator, name: string) => group.getByRole("button", { name, exact: true });
  return {
    sample,
    short: row(base, PRESS_SHORT).first(),
    long: row(base, PRESS_LONG),
    disabled: row(base, PRESS_SHORT).last(),
    bare: row(base, "아이콘 없는 행"),
    button: row(base, "비교용 버튼"),
    buttonDisabled: row(base, "비교용 비활성"),
    link: base.getByRole("link", { name: "링크로 그린 행", exact: true }),
    compactShort: row(compact, PRESS_SHORT),
    compactLong: row(compact, PRESS_LONG_COMPACT),
    count: sample.getByTestId("item-press-count"),
    last: sample.getByTestId("item-press-last"),
  };
}

/** 행의 상자 · 글 상자 · 글의 줄(한 줄에 사각형 하나) · 아이콘을 행의 왼쪽 위에서 잰다. */
async function pressBox(row: Locator) {
  return row.evaluate((node) => {
    const outer = node.getBoundingClientRect();
    const content = node.querySelector('[data-slot="item-content"]')!;
    const text = content.getBoundingClientRect();
    const icon = node.querySelector("svg")!.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(content);
    const lines: { left: number; top: number; bottom: number }[] = [];
    for (const rect of range.getClientRects()) {
      const line = lines.find((item) => Math.abs(item.top - (rect.top - outer.top)) < 2);
      if (line) line.left = Math.min(line.left, rect.left - outer.left);
      else lines.push({ left: rect.left - outer.left, top: rect.top - outer.top, bottom: rect.bottom - outer.top });
    }
    return {
      width: outer.width,
      height: outer.height,
      textHeight: text.height,
      lineHeight: parseFloat(getComputedStyle(content).lineHeight),
      above: text.top - outer.top,
      below: outer.bottom - text.bottom,
      lines,
      icon: { center: (icon.top + icon.bottom) / 2 - outer.top, bottom: icon.bottom - outer.top },
    };
  });
}

function iconOffset(box: Awaited<ReturnType<typeof pressBox>>) {
  return Math.abs(box.icon.center - (box.lines[0].top + box.lines[0].bottom) / 2);
}

/** 색 전환이 끝난 뒤의 색. 전환 도중의 값을 견주지 않는다. */
async function pressColors(locator: Locator) {
  return locator.evaluate(async (node) => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await Promise.all(node.getAnimations().map((animation) => animation.finished.catch(() => null)));
    const style = getComputedStyle(node);
    return { background: style.backgroundColor, color: style.color, border: style.borderTopColor };
  });
}

async function hoverColors(page: Page, locator: Locator) {
  await locator.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await locator.hover();
  expect(await locator.evaluate((node) => node.matches(":hover"))).toBe(true);
  const colors = await pressColors(locator);
  await page.mouse.move(0, 0);
  return colors;
}

/** Tab 으로 닿았을 때의 포커스 링. 바로 앞에 포커스를 두고 Tab 을 눌러 :focus-visible 로 만든다. */
async function tabOutline(page: Page, locator: Locator) {
  await locator.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(locator).not.toBeFocused();
  await page.keyboard.press("Tab");
  await expect(locator).toBeFocused();
  expect(await locator.evaluate((node) => node.matches(":focus-visible"))).toBe(true);
  await pressColors(locator);
  return locator.evaluate((node) => {
    const { outlineWidth, outlineStyle, outlineColor, outlineOffset } = getComputedStyle(node);
    return { outlineWidth, outlineStyle, outlineColor, outlineOffset };
  });
}

test("ItemButton — button 이고 이름이 문장이며 안쪽은 span 뿐이다 (이슈 #44)", async ({ page }) => {
  const { short, long, disabled, bare, compactShort, compactLong } = pressParts(page);
  for (const row of [short, long, disabled, compactShort, compactLong]) {
    await expect(row).toHaveCount(1);
    await expect(row).toHaveAttribute("type", "button");
    await expect(row).toHaveAttribute("data-slot", "item");
    const inside = await row.evaluate((node) => ({
      media: node.querySelector('[data-slot="item-media"]')?.tagName,
      content: node.querySelector('[data-slot="item-content"]')?.tagName,
      blocks: node.querySelectorAll("div, p").length,
    }));
    expect(inside).toEqual({ media: "SPAN", content: "SPAN", blocks: 0 });
  }
  await expect(disabled).toBeDisabled();
  await expect(bare).toHaveAttribute("type", "button");
  await expect(bare.locator("span")).toHaveCount(1);
  await expect(bare.locator('[data-slot="item-media"]')).toHaveCount(0);

  const axe = await new AxeBuilder({ page })
    .include('[data-specimen="item.tsx"][data-specimen-state="누르는 행"]')
    .analyze();
  expect(axe.violations).toEqual([]);
});

test("ItemButton — 한 줄은 38px · compact 32px 이고, 두 줄이 되면 그만큼 자라며 위아래 여백이 같다 (이슈 #44)", async ({ page }) => {
  const { short, long, compactShort, compactLong } = pressParts(page);
  const one = await pressBox(short);
  const two = await pressBox(long);
  expect(one.width).toBeCloseTo(240, 1);
  expect(two.width).toBeCloseTo(240, 1);
  expect(one.lines).toHaveLength(1);
  expect(two.lines).toHaveLength(2);
  expect(one.height).toBeCloseTo(38, 1);
  expect(two.height).toBeCloseTo(58, 1);
  expect(two.textHeight).toBeCloseTo(two.lineHeight * 2, 1);
  for (const side of ["above", "below"] as const) expect(Math.abs(two[side] - one[side])).toBeLessThanOrEqual(0.1);
  expect(Math.abs(two.above - two.below)).toBeLessThanOrEqual(0.1);

  const compactOne = await pressBox(compactShort);
  const compactTwo = await pressBox(compactLong);
  expect(compactOne.width).toBeCloseTo(240, 1);
  expect(compactOne.lines).toHaveLength(1);
  expect(compactTwo.lines).toHaveLength(2);
  expect(compactOne.height).toBeCloseTo(32, 1);
  expect(compactTwo.textHeight).toBeCloseTo(compactTwo.lineHeight * 2, 1);
  for (const box of [compactOne, compactTwo]) expect(Math.abs(box.above - box.below)).toBeLessThanOrEqual(0.1);
  expect(Math.abs(compactTwo.above - compactOne.above)).toBeLessThan(1);
});

test("ItemButton — 긴 글을 줄이지 않고 왼쪽에 맞추며, 아이콘은 첫 줄에 남는다 (이슈 #44)", async ({ page }) => {
  const { short, long, compactShort, compactLong } = pressParts(page);
  for (const row of [long, compactLong]) {
    const text = await row.locator('[data-slot="item-content"]').evaluate((node) => ({
      cut: node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight,
      overflow: getComputedStyle(node).textOverflow,
    }));
    expect(text).toEqual({ cut: false, overflow: "clip" });
    await expect(row).toHaveCSS("text-align", "left");

    const box = await pressBox(row);
    expect(box.lines).toHaveLength(2);
    expect(Math.abs(box.lines[0].left - box.lines[1].left)).toBeLessThanOrEqual(0.5);
    expect(box.icon.bottom).toBeLessThan(box.lines[1].top);
  }
  for (const row of [short, long, compactShort, compactLong]) {
    expect(iconOffset(await pressBox(row))).toBeLessThanOrEqual(1);
  }
});

for (const theme of ["밝은", "어두운"] as const) {
  test(`ItemButton — ${theme} 테마에서 hover · 누름 · 비활성의 색이 Button secondary 와 같다 (이슈 #44)`, async ({ page }) => {
    if (theme === "어두운") {
      const light = await hoverColors(page, pressParts(page).short);
      await page.evaluate(() => document.documentElement.setAttribute("data-ui-theme", "dark"));
      expect(await hoverColors(page, pressParts(page).short)).not.toEqual(light);
    }
    const { short, button, disabled, buttonDisabled } = pressParts(page);
    const rest = await pressColors(short);
    const hover = await hoverColors(page, short);
    expect(hover).toEqual(await hoverColors(page, button));
    expect(hover.background).not.toBe(rest.background);

    const pressed: unknown[] = [];
    for (const target of [short, button]) {
      await target.hover();
      await page.mouse.down();
      expect(await target.evaluate((node) => node.matches(":active"))).toBe(true);
      pressed.push(await pressColors(target));
      await expect(target).toHaveCSS("transform", "none");
      await expect(target).toHaveCSS("scale", "none");
      await page.mouse.up();
    }
    await page.mouse.move(0, 0);
    expect(pressed[0]).toEqual(pressed[1]);
    expect(pressed[0]).toEqual(hover);

    const off = await pressColors(disabled);
    expect(off).toEqual(await pressColors(buttonDisabled));
    expect(off.color).not.toBe(rest.color);
  });
}

test("ItemButton — Tab 으로 닿는 포커스 링이 Button secondary 와 같고 Enter · Space 로 눌린다 (이슈 #44)", async ({ page }) => {
  const { short, long, button, count, last } = pressParts(page);
  const ring = await tabOutline(page, button);
  expect(ring.outlineStyle).toBe("solid");
  expect(ring.outlineWidth).not.toBe("0px");
  expect(await tabOutline(page, short)).toEqual(ring);

  await page.keyboard.press("Enter");
  await expect(count).toHaveText("1");
  await expect(last).toHaveText(PRESS_SHORT);
  await page.keyboard.press("Tab");
  await expect(long).toBeFocused();
  await page.keyboard.press("Space");
  await expect(count).toHaveText("2");
  await expect(last).toHaveText(PRESS_LONG);
});

test("ItemButton — 비활성은 Tab 이 건너뛰고 눌러도 아무 일이 없다 (이슈 #44)", async ({ page }) => {
  const { short, long, disabled, bare, count } = pressParts(page);
  await long.focus();
  await page.keyboard.press("Tab");
  await expect(bare).toBeFocused();

  await disabled.click({ force: true });
  await mouseClickCenter(page, disabled);
  await expect(count).toHaveText("0");
  // 같은 방법으로 활성 행을 누르면 오른다 — 위의 0 이 클릭이 빗나간 결과가 아니다.
  await mouseClickCenter(page, short);
  await expect(count).toHaveText("1");
});

test("ItemButton — 터치에서 한 줄도 44px 이상이고 아이콘이 첫 줄에 맞는다 (이슈 #44)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("/design");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  const { short, compactShort } = pressParts(page);
  for (const row of [short, compactShort]) {
    const box = await pressBox(row);
    expect(box.lines).toHaveLength(1);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(iconOffset(box)).toBeLessThanOrEqual(1);
  }
  await context.close();
});

test("ItemButton — 강제 색상에서 테두리가 보이고 포커스 링이 버튼과 같다 (이슈 #44)", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const { short, button } = pressParts(page);
  const { border } = await pressColors(short);
  expect(border).not.toMatch(/^(transparent|rgba\(.*, 0\))$/);
  expect(border).toBe((await pressColors(button)).border);

  const ring = await tabOutline(page, button);
  expect(ring.outlineStyle).toBe("solid");
  expect(await tabOutline(page, short)).toEqual(ring);
});

test("Item — 링크로 그린 muted 행은 높이 · hover · 정렬 · 태그가 그대로다 (이슈 #44)", async ({ page }) => {
  const { short, link } = pressParts(page);
  expect(await link.evaluate((node) => node.tagName)).toBe("A");
  expect((await size(link)).height).toBeCloseTo(38, 1);
  await expect(link).toHaveCSS("text-align", "start");
  expect(
    await link.evaluate((node) =>
      ["item-media", "item-content", "item-title"].map((slot) => node.querySelector(`[data-slot="${slot}"]`)?.tagName),
    ),
  ).toEqual(["DIV", "DIV", "DIV"]);

  const rest = await pressColors(link);
  const hover = await hoverColors(page, link);
  expect(hover.background).toBe(await tokenIn(link, "var(--muted)"));
  expect(hover.background).not.toBe(rest.background);
  expect(hover.background).not.toBe((await hoverColors(page, short)).background);
});

const ALERT_ACTION = '[data-specimen="alert.tsx"]';

function actionAlert(page: Page, name: string) {
  return page.locator(ALERT_ACTION).getByTestId(`alert-action-${name}`);
}

/** 감싸는 상자의 폭을 바꾼다. 표본 액자가 좁아도 그 폭이 되도록 max-width 를 푼다. */
async function setAlertWidth(alert: Locator, width: number) {
  await alert.evaluate((node, px) => {
    // Density 가 끼우는 요소는 상자를 만들지 않으므로(display: contents) 폭을 가진 조상을 찾는다.
    const wrapper = node.parentElement!.closest<HTMLElement>(".max-w-full")!;
    wrapper.style.maxWidth = "none";
    wrapper.style.width = `${px}px`;
  }, width);
}

/** Alert 의 왼쪽 위를 원점으로 한 글(요소 상자 · 실제 줄) · 버튼 · 아이콘의 자리. */
async function alertLayout(alert: Locator) {
  return alert.evaluate((node) => {
    const origin = node.getBoundingClientRect();
    const place = (box: DOMRect) => ({
      left: box.left - origin.left,
      right: box.right - origin.left,
      top: box.top - origin.top,
      bottom: box.bottom - origin.top,
      width: box.width,
      height: box.height,
      middle: (box.top + box.bottom) / 2 - origin.top,
    });
    const texts = [...node.querySelectorAll(':scope > [data-slot="alert-title"], :scope > [data-slot="alert-description"]')].map((text) => {
      const range = document.createRange();
      range.selectNodeContents(text);
      const lines = [...range.getClientRects()].map(place);
      return { box: place(text.getBoundingClientRect()), lines, lineCount: new Set(lines.map((line) => Math.round(line.top))).size };
    });
    const action = node.querySelector(':scope > [data-slot="alert-action"]')!;
    const icon = node.querySelector(":scope > svg");
    return {
      width: origin.width,
      height: origin.height,
      overflows: node.scrollWidth > node.clientWidth,
      texts,
      action: place(action.getBoundingClientRect()),
      buttons: [...action.querySelectorAll("button")].map((button) => place(button.getBoundingClientRect())),
      icon: icon ? place(icon.getBoundingClientRect()) : null,
    };
  });
}

type AlertLayout = Awaited<ReturnType<typeof alertLayout>>;

/** 동작의 위쪽이 마지막 글의 아래쪽보다 위면 옆, 아니면 아래다. */
function actionPlace({ texts, action }: AlertLayout) {
  return action.top < Math.max(...texts.at(-1)!.lines.map((line) => line.bottom)) ? "옆" : "아래";
}

/** 버튼의 네 변이 상자 안이고, 어느 글줄과도 겹치지 않고, 가로로 넘치지 않는다. */
function expectActionFits(layout: AlertLayout, where = "") {
  expect(layout.buttons.length, where).toBeGreaterThan(0);
  expect(layout.overflows, where).toBe(false);
  const lines = layout.texts.flatMap((text) => text.lines);
  expect(lines.length, where).toBeGreaterThan(0);
  for (const button of layout.buttons) {
    expect(button.left, where).toBeGreaterThanOrEqual(0);
    expect(button.top, where).toBeGreaterThanOrEqual(0);
    expect(button.right, where).toBeLessThanOrEqual(layout.width);
    expect(button.bottom, where).toBeLessThanOrEqual(layout.height);
    const overlapped = lines.filter(
      (line) => line.left < button.right && line.right > button.left && line.top < button.bottom && line.bottom > button.top,
    );
    expect(overlapped, where).toEqual([]);
  }
}

/** 한 줄 글 옆에 선 버튼의 세로 가운데가 상자 · 글줄의 가운데와 같다. */
function expectActionCentered({ height, texts, buttons }: AlertLayout) {
  expect(texts.map((text) => text.lineCount)).toEqual([1]);
  for (const button of buttons) {
    expect(Math.abs(button.middle - height / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(button.middle - texts[0].lines[0].middle)).toBeLessThanOrEqual(1);
  }
}

/** 아이콘이 첫 글줄의 가운데에 있다. */
function expectIconOnFirstLine({ icon, texts }: AlertLayout) {
  expect(Math.abs(icon!.middle - texts[0].lines[0].middle)).toBeLessThanOrEqual(1);
}

test("AlertAction — 자리가 되면 글 오른쪽 · 세로 가운데에 서고 상자가 버튼만큼 자란다 (이슈 #45)", async ({ page }) => {
  const layout = await alertLayout(actionAlert(page, "beside"));
  expect(layout.width).toBeCloseTo(400, 1);
  expect(actionPlace(layout)).toBe("옆");
  expectActionFits(layout);
  expectActionCentered(layout);
  expect(layout.height).toBeCloseTo(50, 1);
  expect(layout.buttons[0].left).toBeGreaterThan(layout.texts[0].lines[0].right);
  expect(layout.width - layout.buttons[0].right).toBeCloseTo(11, 1);
});

test("AlertAction — 자리가 모자라면 글 아래 줄에 왼쪽을 맞춰 선다 (이슈 #45)", async ({ page }) => {
  const layout = await alertLayout(actionAlert(page, "below"));
  const [text] = layout.texts;
  const [button] = layout.buttons;
  expect(layout.width).toBeCloseTo(280, 1);
  expect(text.lineCount).toBe(2);
  expect(actionPlace(layout)).toBe("아래");
  expectActionFits(layout);
  expect(Math.abs(button.left - text.lines[0].left)).toBeLessThanOrEqual(0.5);
  expect(button.top - text.box.bottom).toBeCloseTo(8, 1);
  expect(layout.height - button.bottom).toBeCloseTo(9, 1);
});

test("AlertAction — 긴 영문 이름도 400px 에서는 옆, 280px 에서는 아래이고 겹치지 않는다 (이슈 #45)", async ({ page }) => {
  for (const [name, width, place] of [["en", 400, "옆"], ["en-narrow", 280, "아래"]] as const) {
    const layout = await alertLayout(actionAlert(page, name));
    expect(layout.width).toBeCloseTo(width, 1);
    expect(actionPlace(layout)).toBe(place);
    expectActionFits(layout, name);
  }
});

test("AlertAction — 폭을 200px 에서 480px 까지 바꿔도 나가거나 겹치지 않고, 아래에서 옆으로 한 번만 바뀐다 (이슈 #45)", async ({ page }) => {
  const turns: number[] = [];
  for (const name of ["beside", "en"]) {
    const alert = actionAlert(page, name);
    const places: { width: number; place: string }[] = [];
    for (let width = 200; width <= 480; width += 8) {
      await setAlertWidth(alert, width);
      const layout = await alertLayout(alert);
      expect(layout.width).toBeCloseTo(width, 1);
      expectActionFits(layout, `${name} ${width}px`);
      const place = actionPlace(layout);
      if (place === "옆") expect(layout.texts[0].lineCount, `${name} ${width}px`).toBe(1);
      places.push({ width, place });
    }
    expect(places[0].place).toBe("아래");
    expect(places.at(-1)!.place).toBe("옆");
    const changes = places.filter(({ place }, index) => index > 0 && place !== places[index - 1].place);
    expect(changes).toHaveLength(1);
    turns.push(changes[0].width);
  }
  // 이름이 긴 버튼은 더 넓어야 옆에 선다 — 분기 폭이 버튼의 실제 폭을 따른다.
  expect(turns[1]).toBeGreaterThan(turns[0]);
});

test("AlertAction — 아이콘과 제목만 있으면 280px 에서도 옆이고 아이콘이 제목 줄 가운데에 있다 (이슈 #45)", async ({ page }) => {
  const layout = await alertLayout(actionAlert(page, "icon-title"));
  expect(layout.width).toBeCloseTo(280, 1);
  expect(actionPlace(layout)).toBe("옆");
  expectActionFits(layout);
  expectActionCentered(layout);
  expectIconOnFirstLine(layout);
  expect(layout.icon!.left).toBeCloseTo(11, 1);
  expect(layout.texts[0].lines[0].left - layout.icon!.right).toBeCloseTo(8, 1);
});

test("AlertAction — 제목과 설명이 둘 다 있으면 아래에 서고 글 열에 맞는다 (이슈 #45)", async ({ page }) => {
  const layout = await alertLayout(actionAlert(page, "icon-both"));
  const [title, description] = layout.texts;
  const [button] = layout.buttons;
  expect(layout.width).toBeCloseTo(400, 1);
  expect(actionPlace(layout)).toBe("아래");
  expectActionFits(layout);
  expect(description.box.top - title.box.bottom).toBeCloseTo(2, 1);
  expect(button.top - description.box.bottom).toBeCloseTo(8, 1);
  for (const left of [description.lines[0].left, button.left]) {
    expect(Math.abs(left - title.lines[0].left)).toBeLessThanOrEqual(0.5);
  }
  expectIconOnFirstLine(layout);
});

test("AlertAction — 버튼 둘은 8px 사이로 나란히 서고, 좁아지면 묶음이 통째로 내려간다 (이슈 #45)", async ({ page }) => {
  const alert = actionAlert(page, "multi");
  for (const [width, place] of [[400, "옆"], [280, "아래"]] as const) {
    await setAlertWidth(alert, width);
    const layout = await alertLayout(alert);
    const [first, second] = layout.buttons;
    expect(layout.width).toBeCloseTo(width, 1);
    expect(layout.buttons).toHaveLength(2);
    expect(actionPlace(layout)).toBe(place);
    expectActionFits(layout);
    expect(second.top).toBeCloseTo(first.top, 1);
    expect(second.left - first.right).toBeCloseTo(8, 1);
  }
});

test("AlertAction — 띄어쓰기 없는 긴 낱말은 상자 안에서 끊기고 버튼은 아래에 선다 (이슈 #45)", async ({ page }) => {
  const layout = await alertLayout(actionAlert(page, "long-word"));
  expect(layout.width).toBeCloseTo(280, 1);
  expect(layout.texts[0].lineCount).toBeGreaterThan(1);
  for (const line of layout.texts[0].lines) expect(line.right).toBeLessThanOrEqual(layout.width);
  expect(actionPlace(layout)).toBe("아래");
  expectActionFits(layout);

  // 표본의 주소는 하이픈에서도 끊긴다. 끊을 곳이 아예 없는 낱말로 한 번 더 본다.
  const alert = actionAlert(page, "long-word");
  await alert.locator('[data-slot="alert-description"]').evaluate((node) => { node.textContent = "a1b2c3d4".repeat(12); });
  const unbroken = await alertLayout(alert);
  expect(unbroken.texts[0].lineCount).toBeGreaterThan(1);
  for (const line of unbroken.texts[0].lines) expect(line.right).toBeLessThanOrEqual(unbroken.width);
  expect(actionPlace(unbroken)).toBe("아래");
  expectActionFits(unbroken);
});

test("AlertAction — 설명이 <br> 이나 여러 <p> 로 여러 줄이면 넓은 상자에서도 버튼이 아래에 선다 (이슈 #45)", async ({ page }) => {
  const alert = actionAlert(page, "beside");
  await setAlertWidth(alert, 600);
  for (const [html, place] of [
    ["첫 줄", "옆"],
    ["첫 줄<br>둘째 줄", "아래"],
    ["<p>첫 문단</p><p>둘째 문단</p>", "아래"],
  ] as const) {
    await alert.locator('[data-slot="alert-description"]').evaluate((node, value) => { node.innerHTML = value; }, html);
    const layout = await alertLayout(alert);
    expect(layout.width, html).toBeCloseTo(600, 1);
    expect(actionPlace(layout), html).toBe(place);
    expectActionFits(layout, html);
  }
});

test("AlertAction — compact 에서도 글 열과 아이콘 자리를 지킨다 (이슈 #45)", async ({ page }) => {
  const alert = actionAlert(page, "compact");
  for (const [width, lineCount] of [[400, 1], [280, 2]] as const) {
    await setAlertWidth(alert, width);
    const layout = await alertLayout(alert);
    const [title, description] = layout.texts;
    expect(layout.width).toBeCloseTo(width, 1);
    expect(description.lineCount).toBe(lineCount);
    expect(actionPlace(layout)).toBe("아래");
    expectActionFits(layout);
    expectIconOnFirstLine(layout);
    for (const left of [description.lines[0].left, layout.buttons[0].left]) {
      expect(Math.abs(left - title.lines[0].left)).toBeLessThanOrEqual(0.5);
    }
  }
});

test("AlertAction — 어두운 범위에서도 옆 · 가운데이고 글자색은 그 범위의 destructive 다 (이슈 #45)", async ({ page }) => {
  const alert = actionAlert(page, "dark");
  const layout = await alertLayout(alert);
  expect(layout.width).toBeCloseTo(400, 1);
  expect(actionPlace(layout)).toBe("옆");
  expectActionFits(layout);
  expectActionCentered(layout);

  const color = await tokenIn(alert, "--destructive");
  await expect(alert).toHaveCSS("color", color);
  expect(color).not.toBe(await tokenIn(actionAlert(page, "beside"), "--destructive"));
});

test("AlertAction — 터치에서 버튼이 44px 로 커지면 상자도 자라 버튼이 안에 남는다 (이슈 #45)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("/design", { waitUntil: "networkidle" });
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);

  const beside = await alertLayout(actionAlert(page, "beside"));
  expect(beside.buttons[0].height).toBeGreaterThanOrEqual(44);
  expect(beside.height).toBeCloseTo(beside.buttons[0].height + 18, 1);
  expect(actionPlace(beside)).toBe("옆");
  expectActionFits(beside);
  expectActionCentered(beside);

  const below = await alertLayout(actionAlert(page, "below"));
  expect(below.buttons[0].height).toBeGreaterThanOrEqual(44);
  expect(actionPlace(below)).toBe("아래");
  expectActionFits(below);
  await context.close();
});

test("AlertAction — 강제 색상에서 배치가 기본과 같다 (이슈 #45)", async ({ page }) => {
  const alerts = ["beside", "below"].map((name) => actionAlert(page, name));
  const before = await Promise.all(alerts.map(alertLayout));
  await page.emulateMedia({ forcedColors: "active" });
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  expect(await Promise.all(alerts.map(alertLayout))).toEqual(before);
});

test("AlertAction — 포커스 링이 잘리지 않고 Tab 이 보이는 차례대로 간다 (이슈 #45)", async ({ page }) => {
  const alert = actionAlert(page, "beside");
  const ring = await tabOutline(page, alert.getByRole("button"));
  expect(ring).toMatchObject({ outlineWidth: "2px", outlineStyle: "solid" });
  await expect(alert).toHaveCSS("overflow", "visible");
  await expect(alert.locator('[data-slot="alert-action"]')).toHaveCSS("overflow", "visible");

  const order = [
    ["beside", "다시 시도"],
    ["below", "다시 연결"],
    ["en", "Reconnect"],
    ["en-narrow", "Reconnect"],
    ["icon-title", "다시 연결"],
    ["icon-both", "다시 연결"],
    ["multi", "다시 시도"],
    ["multi", "닫기"],
    ["long-word", "다시 시도"],
    ["compact", "다시 연결"],
    ["dark", "다시 시도"],
  ];
  for (const [index, [name, label]] of order.entries()) {
    if (index > 0) await page.keyboard.press("Tab");
    await expect(actionAlert(page, name).getByRole("button", { name: label, exact: true })).toBeFocused();
  }
});

test("AlertAction — 글을 읽은 뒤 버튼을 읽고, 기준선용 글자는 읽지 않는다 (이슈 #45)", async ({ page }) => {
  const alert = actionAlert(page, "icon-both");
  await expect(alert).toHaveAttribute("role", "alert");
  expect((await alert.ariaSnapshot()).split("\n").map((line) => line.trim())).toEqual([
    "- alert:",
    "- text: 연결이 끊겼습니다 요청을 처리하지 못했습니다. 연결 상태를 확인하세요.",
    '- button "다시 연결"',
  ]);
});

test("AlertAction 이 없는 Alert 와 ResultCallout 의 배치는 그대로다 (이슈 #45)", async ({ page }) => {
  const alerts = page.locator('[data-specimen="alert.tsx · empty.tsx"] [data-slot="alert"]');
  await expect(alerts).toHaveCount(2);
  for (const alert of await alerts.all()) {
    await expect(alert).toHaveCSS("display", "grid");
    await expect(alert).toHaveCSS("padding-right", "10px");
    expect((await edges(alert)).height).toBeCloseTo(60, 1);
    const title = await edges(alert.locator('[data-slot="alert-title"]'));
    const description = await edges(alert.locator('[data-slot="alert-description"]'));
    expect(description.top - title.bottom).toBeCloseTo(2, 1);
  }

  const callouts = page.locator('[data-specimen="result-callout.tsx"] [data-slot="alert"]');
  expect(await callouts.count()).toBeGreaterThan(0);
  for (const callout of await callouts.all()) {
    await expect(callout).toHaveCSS("display", "flex");
    await expect(callout).toHaveCSS("flex-direction", "column");
    await expect(callout).toHaveCSS("flex-wrap", "nowrap");
    await expect(callout).toHaveCSS("align-items", "normal");
  }
});

test("AlertAction — 표본에 접근성 위반이 없다 (이슈 #45)", async ({ page }) => {
  await expect(page.locator(ALERT_ACTION)).toHaveCount(1);
  const axe = await new AxeBuilder({ page }).include(ALERT_ACTION).analyze();
  expect(axe.violations).toEqual([]);
});

/* PromoBanner (이슈 #52) — 안내 · 광고 띠 */

const PROMO = '[data-specimen="promo-banner.tsx"]';
const PROMO_BASIC = `${PROMO}[data-specimen-state="안내 · 광고 — 그림 · 닫기"]`;
const PROMO_RESERVE = `${PROMO}[data-specimen-state="reserve — 오기 전 · 온 뒤 · 닫은 뒤"]`;
const PROMO_LONG = `${PROMO}[data-specimen-state="어두운 범위 · 글자 바꾸기 · 긴 글"]`;
const PROMO_ARRIVED = "광고 연간 결제 두 달 할인";

/**
 * 같은 구획의 Command 표본은 뜨면서 고른 항목을 화면에 맞춘다(페이지가 크게 움직인다).
 * 그 전에 누르면 누름이 다른 요소에 떨어지므로, 고른 항목이 생길 때까지 기다린다.
 */
async function promoReady(page: Page) {
  await expect(page.locator('[data-specimen="command.tsx"] [cmdk-item][data-selected="true"]').first()).toBeAttached();
}

function promoBanner(page: Page, name: string) {
  return page.locator(PROMO).getByRole("region", { name, exact: true });
}

/** 띠의 상태 · 높이와, 띠 아래 글이 표본 위쪽에서 얼마나 내려와 있는지. */
async function promoReserve(page: Page) {
  return page.locator(PROMO_RESERVE).evaluate((node) => {
    const banner = node.querySelector('[data-slot="promo-banner"]')!;
    const below = node.querySelector('[data-testid="promo-banner-below"]')!;
    return {
      state: banner.getAttribute("data-state"),
      height: banner.getBoundingClientRect().height,
      below: below.getBoundingClientRect().top - node.getBoundingClientRect().top,
    };
  });
}

/** 내용이 오기 전 · 온 뒤 · 닫은 뒤를 차례로 만들어 잰다. 끝나면 처음 상태로 돌아와 있다. */
async function promoReserveCycle(page: Page) {
  const sample = page.locator(PROMO_RESERVE);
  const before = await promoReserve(page);
  await sample.getByRole("button", { name: "내용 도착", exact: true }).click();
  await expect(promoBanner(page, PROMO_ARRIVED)).toBeVisible();
  const filled = await promoReserve(page);
  // 보장 조건 — 제목은 한 줄, 본문은 두 줄 이하다. 어긋나면 높이가 같다는 말이 성립하지 않는다.
  const lines = await promoBanner(page, PROMO_ARRIVED).evaluate((node) =>
    ["title", "description"].map((part) => {
      const text = node.querySelector(`[data-slot="promo-banner-${part}"]`)!;
      return Math.round(text.getBoundingClientRect().height / parseFloat(getComputedStyle(text).lineHeight));
    }),
  );
  await sample.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(promoBanner(page, PROMO_ARRIVED)).toHaveCount(0);
  const closed = await promoReserve(page);
  expect([before.state, filled.state, closed.state]).toEqual(["reserved", "filled", "reserved"]);
  expect(lines[0]).toBe(1);
  expect(lines[1]).toBeLessThanOrEqual(2);
  return { before, filled, closed };
}

test("PromoBanner — 배지 글자와 제목으로 이름 붙은 region 이고 알림으로 낭독하지 않는다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const basic = page.locator(PROMO_BASIC);
  await expect(basic.getByRole("region", { name: "안내 12월 28일 새벽에 점검합니다", exact: true })).toHaveCount(1);
  await expect(basic.getByRole("region", { name: "광고 팀 요금제 첫 달 무료", exact: true })).toHaveCount(1);
  await expect(basic.getByRole("heading")).toHaveCount(0);
  await expect(page.locator(PROMO_LONG).getByRole("heading", { level: 3 })).toHaveCount(1);

  // 내용이 온 뒤의 띠까지 넣어 본다.
  await page.locator(PROMO_RESERVE).getByRole("button", { name: "내용 도착", exact: true }).click();
  await expect(promoBanner(page, PROMO_ARRIVED)).toHaveCount(1);
  const banners = page.locator(`${PROMO} [data-slot="promo-banner"]`);
  await expect(banners).toHaveCount(4);
  const announcing = await banners.evaluateAll((nodes) =>
    nodes.flatMap((node) =>
      [node, ...node.querySelectorAll("*")]
        .filter((item) => item.matches("[role=alert], [role=status], [aria-live]"))
        .map((item) => item.outerHTML),
    ),
  );
  expect(announcing).toEqual([]);
});

test("PromoBanner — 동작은 하나이고 Tab 은 동작에서 닫기로 간다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const notice = promoBanner(page, "안내 12월 28일 새벽에 점검합니다");
  await expect(notice.getByRole("button")).toHaveCount(1);
  await expect(notice.getByRole("button", { name: "일정 보기", exact: true })).toBeVisible();
  await expect(notice.getByRole("link")).toHaveCount(0);

  const ad = promoBanner(page, "광고 팀 요금제 첫 달 무료");
  const link = ad.getByRole("link");
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAccessibleName("자세히 보기");
  await expect(link).toHaveAttribute("href", "/design#shadcn-more");
  await expect(ad.getByRole("button")).toHaveCount(1);
  await link.focus();
  await page.keyboard.press("Tab");
  await expect(ad.getByRole("button", { name: "닫기", exact: true })).toBeFocused();
});

test("PromoBanner — Enter 로 닫으면 그 띠만 사라진다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const notice = promoBanner(page, "안내 12월 28일 새벽에 점검합니다");
  const ad = promoBanner(page, "광고 팀 요금제 첫 달 무료");
  await ad.getByRole("button", { name: "닫기", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(ad).toHaveCount(0);
  await expect(notice).toBeVisible();
  // reserve 가 아니므로 자리도 남지 않는다.
  await expect(page.locator(`${PROMO_BASIC} [data-slot="promo-banner"]`)).toHaveCount(1);
});

test("PromoBanner — 빈 자리는 읽히지 않고, 내용이 오가도 높이와 아래 글의 자리가 같다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const sample = page.locator(PROMO_RESERVE);
  const banner = sample.locator('[data-slot="promo-banner"]');
  await expect(sample.getByRole("region")).toHaveCount(0);
  await expect(banner).toHaveAttribute("data-state", "reserved");
  await expect(banner).toHaveAttribute("aria-hidden", "true");
  await expect(banner.locator("a, button")).toHaveCount(0);
  expect(await sample.ariaSnapshot()).not.toContain("광고");
  const before = await promoReserve(page);
  expect(before.height).toBe(124);

  await sample.getByRole("button", { name: "내용 도착", exact: true }).click();
  await expect(sample.getByRole("region", { name: PROMO_ARRIVED, exact: true })).toBeVisible();
  expect(await promoReserve(page)).toEqual({ ...before, state: "filled" });

  await sample.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(sample.getByRole("region")).toHaveCount(0);
  expect(await promoReserve(page)).toEqual(before);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(sample.getByRole("button", { name: "내용 도착", exact: true })).toBeFocused();
});

test("PromoBanner — 띠 폭이 달라도 오기 전 · 온 뒤 · 닫은 뒤의 높이가 같다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const frame = page.locator(`${PROMO_RESERVE} [data-slot="promo-banner"]`).locator("..");
  for (const [width, height] of [[320, 124], [767, 124], [768, 84], [1000, 84]]) {
    await frame.evaluate((node: HTMLElement, value) => {
      node.style.flex = "none";
      node.style.width = `${value}px`;
    }, width);
    const box = await page.locator(`${PROMO_RESERVE} [data-slot="promo-banner"]`).boundingBox();
    expect(box?.width).toBe(width);
    const { before, filled, closed } = await promoReserveCycle(page);
    expect([before.height, filled.height, closed.height], `폭 ${width}px`).toEqual([height, height, height]);
    expect([filled.below, closed.below], `폭 ${width}px 의 아래 글`).toEqual([before.below, before.below]);
  }
});

test("PromoBanner — 띠 폭 768px 이상은 한 줄, 미만은 동작이 글 아래이고 320px 에서 넘치지 않는다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const direction = (scope: string) =>
    page
      .locator(`${scope} [data-slot="promo-banner-main"]`)
      .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).flexDirection));
  await page.locator(PROMO_RESERVE).getByRole("button", { name: "내용 도착", exact: true }).click();
  await expect(promoBanner(page, PROMO_ARRIVED)).toBeVisible();
  expect(await direction(PROMO_BASIC)).toEqual(["row", "row"]);
  expect(await direction(PROMO_RESERVE)).toEqual(["column"]);

  await page.setViewportSize({ width: 320, height: 800 });
  await expect.poll(() => direction(PROMO)).toEqual(["column", "column", "column", "column"]);
  // 문서 전체의 폭은 보지 않는다 — flow-steps.tsx 표본이 이 폭에서 이미 넘친다. 띠와 그 안의 요소가 화면 안에 있는지 본다.
  const overflow = await page.locator(`${PROMO} [data-slot="promo-banner"]`).evaluateAll((nodes) =>
    nodes.map((node) => ({
      scroll: node.scrollWidth - node.clientWidth,
      outside: [node, ...node.querySelectorAll("*")]
        .filter((item) => {
          const box = item.getBoundingClientRect();
          return box.left < 0 || box.right > 320;
        })
        .map((item) => item.outerHTML),
      // 글자는 요소가 아니라 위 검사에 잡히지 않는다. 동작마다 글자가 자기 상자를 넘는 폭을 본다.
      label: [...node.querySelectorAll('[data-slot="promo-banner-action"] :is(button, a)')].map((item) =>
        Math.max(0, item.scrollWidth - item.clientWidth),
      ),
    })),
  );
  expect(overflow).toEqual(Array.from({ length: 4 }, () => ({ scroll: 0, outside: [], label: [0] })));
});

test("PromoBanner — 그림은 60 × 40px 자리를 채우고 띠 높이를 바꾸지 않는다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const ad = promoBanner(page, "광고 팀 요금제 첫 달 무료");
  const slot = ad.locator('[data-slot="promo-banner-media"]');
  await expect(slot.locator("img")).toHaveCSS("object-fit", "cover");
  const [frame, image] = await slot.evaluate((node) =>
    [node, node.querySelector("img")!].map((item) => {
      const { x, y, width, height } = item.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  expect(frame).toMatchObject({ width: 60, height: 40 });
  expect(image).toEqual(frame);
  expect((await size(ad)).height).toBe(64);
  expect((await size(promoBanner(page, "안내 12월 28일 새벽에 점검합니다"))).height).toBe(64);
});

test("PromoBanner — 글자를 바꾸고, 긴 낱말은 띠 안에서 접히며, 어두운 범위의 면을 따른다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  const banner = page.locator(PROMO_LONG).getByRole("region", { name: /^AD Supercali/ });
  await expect(banner.getByRole("button", { name: "Dismiss", exact: true })).toBeVisible();

  const layout = await banner.evaluate((node) => {
    const outer = node.getBoundingClientRect();
    return {
      overflow: node.scrollWidth - node.clientWidth,
      texts: ["title", "description"].map((part) => {
        const text = node.querySelector(`[data-slot="promo-banner-${part}"]`)!;
        const box = text.getBoundingClientRect();
        return {
          inside:
            box.left >= outer.left && box.right <= outer.right && box.top >= outer.top && box.bottom <= outer.bottom,
          cut: text.scrollWidth > text.clientWidth,
          lines: Math.round(box.height / parseFloat(getComputedStyle(text).lineHeight)),
        };
      }),
    };
  });
  expect(layout).toEqual({
    overflow: 0,
    texts: [
      { inside: true, cut: false, lines: 2 },
      { inside: true, cut: false, lines: 2 },
    ],
  });

  const background = (locator: Locator) => locator.evaluate((node) => getComputedStyle(node).backgroundColor);
  const dark = await background(banner);
  expect(dark).toBe(await tokenIn(banner, "--card"));
  expect(dark).not.toBe(await background(promoBanner(page, "안내 12월 28일 새벽에 점검합니다")));
});

test("PromoBanner — 강제 색상에서 띠의 경계가 보인다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  await page.emulateMedia({ forcedColors: "active" });
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  for (const banner of await page.locator(`${PROMO_BASIC} [data-slot="promo-banner"]`).all()) {
    await expect(banner).toHaveCSS("outline-style", "solid");
    await expect(banner).toHaveCSS("outline-width", "1px");
  }
});

test("PromoBanner — 터치에서 버튼이 44px 이상이고 자리 높이는 그대로 같다 (이슈 #52)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("/design", { waitUntil: "networkidle" });
  await promoReady(page);
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);

  const basic = page.locator(PROMO_BASIC);
  for (const name of ["일정 보기", "닫기"]) {
    expect((await size(basic.getByRole("button", { name, exact: true }))).height, name).toBeGreaterThanOrEqual(44);
  }
  const { before, filled, closed } = await promoReserveCycle(page);
  expect([before.height, filled.height, closed.height]).toEqual([136, 136, 136]);
  expect([filled.below, closed.below]).toEqual([before.below, before.below]);
  await context.close();
});

test("PromoBanner — 표본에 접근성 위반이 없고 내용이 온 뒤에도 없다 (이슈 #52)", async ({ page }) => {
  await promoReady(page);
  await expect(page.locator(PROMO)).toHaveCount(3);
  const violations = async () => (await new AxeBuilder({ page }).include(PROMO).analyze()).violations;
  expect(await violations()).toEqual([]);
  await page.locator(PROMO_RESERVE).getByRole("button", { name: "내용 도착", exact: true }).click();
  await expect(promoBanner(page, PROMO_ARRIVED)).toBeVisible();
  expect(await violations()).toEqual([]);
});

/** 크기 조절 표본의 패널과 손잡이. 패널은 화면에 고정되어 표본 밖(오른쪽 아래)에 뜬다. */
async function openResizePanel(page: Page) {
  const sample = specimen(page, "side-panel.tsx", "크기 조절 · 왼쪽 변과 위쪽 변");
  const toggle = sample.getByRole("button", { name: "크기 조절 패널 열기" });
  await hydrated(toggle);
  await toggle.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await toggle.click();
  const panel = page.getByRole("complementary", { name: "크기를 바꾸는 패널" });
  await expect(panel).toBeVisible();
  const widthHandle = panel.getByRole("separator", { name: "패널 폭 조절" });
  const heightHandle = panel.getByRole("separator", { name: "패널 높이 조절" });
  await expect(widthHandle).toHaveAttribute("aria-valuenow", /^\d+$/);
  return {
    toggle,
    panel,
    widthHandle,
    heightHandle,
    width: sample.getByTestId("side-panel-resize-width"),
    height: sample.getByTestId("side-panel-resize-height"),
    changes: sample.getByTestId("side-panel-resize-changes"),
    /** 화면 오른쪽 · 바닥까지의 여백과 크기. */
    box: () =>
      panel.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          right: document.documentElement.clientWidth - rect.right,
          bottom: document.documentElement.clientHeight - rect.bottom,
        };
      }),
  };
}

test("SidePanel — 크기 조절: 변을 끌면 오른쪽 아래에 붙은 채로 커지고, 놓을 때 한 번 알린다", async ({ page }) => {
  const { panel, widthHandle, width, height, changes, box } = await openResizePanel(page);
  const before = await box();
  expect(before.width).toBe(384);
  expect(before.right).toBe(12);
  expect(before.bottom).toBe(12);

  // 변에서 3px 안쪽 — 보이는 선이 아니라 잡는 자리다.
  const middle = before.y + before.height / 2;
  await page.mouse.move(before.x + 3, middle);
  const line = () => widthHandle.evaluate((node) => getComputedStyle(node, "::before").backgroundColor);
  const token = (name: string) =>
    page.evaluate((value) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${value})`;
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }, name);
  await expect.poll(line).toBe(await token("--color-hairline-strong"));
  await expect(widthHandle).toHaveCSS("cursor", "col-resize");
  await page.mouse.down();
  await page.mouse.move(before.x - 40, middle, { steps: 4 });
  await expect.poll(line).toBe(await token("--color-foreground"));
  await page.mouse.move(before.x - 97, middle, { steps: 4 });
  await expect.poll(async () => (await box()).width).toBe(484);
  await expect(changes).toHaveText("0");
  await page.mouse.up();
  await expect(changes).toHaveText("1");
  await expect(width).toHaveText("484");
  await expect(widthHandle).toHaveAttribute("aria-valuenow", "484");
  let now = await box();
  expect([now.right, now.bottom, now.height]).toEqual([12, 12, before.height]);

  // 위쪽 변 — 최소 360 과 최대(창 900 − 띠 56 − 여백 24)에서 멈춘다.
  const x = now.x + now.width / 2;
  await page.mouse.move(x, now.y + 3);
  await page.mouse.down();
  await page.mouse.move(x, 880, { steps: 5 });
  await page.mouse.up();
  await expect(height).toHaveText("360");
  now = await box();
  expect([now.right, now.bottom, now.width, now.height]).toEqual([12, 12, 484, 360]);
  await page.mouse.move(x, now.y + 3);
  await page.mouse.down();
  await page.mouse.move(x, 1, { steps: 5 });
  await page.mouse.up();
  await expect(height).toHaveText("820");
  expect((await box()).y).toBe(68);
  await expect(changes).toHaveText("3");
  expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
  await expect(panel).toBeVisible();
});

test("SidePanel — 크기 조절: 두 번 누르면 그 변만 기본 크기로 돌아가고, 누르기만 하면 그대로다", async ({ page }) => {
  const { widthHandle, heightHandle, width, height, changes, box } = await openResizePanel(page);
  await widthHandle.press("ArrowLeft");
  await heightHandle.press("ArrowDown");
  await expect(width).toHaveText("400");
  await expect(height).toHaveText("804");
  await expect(changes).toHaveText("2");

  const now = await box();
  await page.mouse.click(now.x + 3, now.y + 200);
  await expect(changes).toHaveText("2");
  await page.waitForTimeout(600); // 앞의 누름이 두 번 누르기로 이어지지 않게 한다.
  await page.mouse.dblclick(now.x + 3, now.y + 200);
  await expect(width).toHaveText("기본");
  await expect(height).toHaveText("804");
  await expect(changes).toHaveText("3");
  expect((await box()).width).toBe(384);

  await heightHandle.press("Enter");
  await expect(height).toHaveText("기본");
  expect((await box()).height).toBe(820);
  // 이미 기본 크기면 알리지 않는다.
  await heightHandle.press("Enter");
  await expect(changes).toHaveText("4");
});

test("SidePanel — 크기 조절: 화살표 · Home · End 로 옮기고, 포커스 표시가 패널 안에 있으며, Tab 은 폭 → 높이 → 머리다", async ({ page }) => {
  const { panel, widthHandle, heightHandle, box } = await openResizePanel(page);
  await expect(widthHandle).toHaveAttribute("aria-orientation", "vertical");
  await expect(heightHandle).toHaveAttribute("aria-orientation", "horizontal");
  await expect(widthHandle).toHaveAttribute("aria-valuemin", "384");
  await expect(widthHandle).toHaveAttribute("aria-valuemax", "853");
  await expect(heightHandle).toHaveAttribute("aria-valuemin", "360");
  await expect(heightHandle).toHaveAttribute("aria-valuemax", "820");

  await widthHandle.focus();
  for (const [key, expected] of [["ArrowLeft", 400], ["ArrowRight", 384], ["End", 853], ["Home", 384], ["ArrowRight", 384]] as const) {
    await page.keyboard.press(key);
    await expect(widthHandle).toHaveAttribute("aria-valuenow", String(expected));
    expect(Math.round((await box()).width)).toBe(expected);
  }
  await page.keyboard.press("Tab");
  await expect(heightHandle).toBeFocused();
  for (const [key, expected] of [["ArrowDown", 804], ["ArrowUp", 820], ["Home", 360], ["End", 820]] as const) {
    await page.keyboard.press(key);
    await expect(heightHandle).toHaveAttribute("aria-valuenow", String(expected));
  }

  // 포커스 표시(2px + 간격 2px)가 overflow-hidden 인 패널의 안쪽 상자를 넘지 않는다.
  for (const handle of [widthHandle, heightHandle]) {
    await handle.focus();
    await expect(handle).toHaveCSS("outline-style", "solid");
    const inside = await handle.evaluate((node) => {
      const style = getComputedStyle(node);
      const reach = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      const own = node.getBoundingClientRect();
      const frame = node.parentElement!.getBoundingClientRect();
      return reach > 0 && own.left - reach >= frame.left + 1 && own.top - reach >= frame.top + 1;
    });
    expect(inside).toBe(true);
  }
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "크기 조절 표본 새 대화" })).toBeFocused();

  const axe = await new AxeBuilder({ page }).include('aside[aria-labelledby="design-side-panel-resize-title"]').analyze();
  expect(axe.violations).toEqual([]);
});

test("SidePanel — 크기 조절: 창이 줄면 안으로 줄었다가 돌아오고, 850px 미만에서는 손잡이가 없으며, 닫았다 열면 앱이 준 크기다", async ({ page }) => {
  const { toggle, panel, widthHandle, width, box } = await openResizePanel(page);
  const start = await box();
  await page.mouse.move(start.x + 3, 400);
  await page.mouse.down();
  await page.mouse.move(start.x + 3 - 316, 400, { steps: 4 });
  await page.mouse.up();
  await expect(width).toHaveText("700");

  await page.setViewportSize({ width: 900, height: 900 });
  await expect.poll(async () => (await box()).width).toBe(600);
  await expect(widthHandle).toHaveAttribute("aria-valuemax", "600");
  await expect(width).toHaveText("700");
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(widthHandle).toBeHidden();
  await expect(panel).toHaveCSS("position", "static");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(async () => (await box()).width).toBe(700);

  // 최소 높이보다 낮은 창 — 창이 이겨서 머리와 닫기가 화면 안에 남는다.
  await page.setViewportSize({ width: 1280, height: 400 });
  await expect.poll(async () => (await box()).height).toBe(320);
  expect((await box()).y).toBe(68);
  await page.setViewportSize({ width: 1280, height: 900 });

  await panel.getByRole("button", { name: "패널 닫기" }).click();
  await expect(panel).toHaveCount(0);
  await toggle.click();
  await expect.poll(async () => (await box()).width).toBe(700);
});

test("SidePanel — 크기 조절: 끌었다가 제자리에서 놓으면 알리지 않고 기본 크기로 남아 창 폭을 따라간다", async ({ page }) => {
  const { widthHandle, heightHandle, width, height, changes, box } = await openResizePanel(page);
  const start = await box();
  await widthHandle.focus();
  await page.mouse.move(start.x + 3, 400);
  await page.mouse.down();
  await page.mouse.move(start.x - 47, 400, { steps: 3 });
  await expect.poll(async () => (await box()).width).toBe(434);
  await page.mouse.move(start.x + 3, 400, { steps: 3 });
  await expect.poll(async () => (await box()).width).toBe(384);
  // 누른 채 누른 키는 끄는 손잡이도, 포커스를 가진 다른 손잡이도 듣지 않는다.
  await expect(widthHandle).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Tab");
  await expect(heightHandle).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.mouse.up();
  await expect(changes).toHaveText("0");
  await expect(width).toHaveText("기본");
  await expect(height).toHaveText("기본");
  // 기본 폭은 창 1280px 아래에서 320 이다. 384 로 굳었으면 따라가지 않는다.
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect.poll(async () => (await box()).width).toBe(320);
  await expect(widthHandle).toHaveAttribute("aria-valuemin", "320");
});

test("SidePanel — 크기 조절: 마우스나 터치로 손잡이를 눌러도 포커스가 있던 곳에 남는다 (이슈 #113)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto("/design", { waitUntil: "networkidle" });
  const { panel, widthHandle, heightHandle, width, height, changes, box } = await openResizePanel(page);
  const start = await box();
  const edge = { x: start.x + 3, y: 400 };
  const action = panel.getByRole("button", { name: "크기 조절 표본 새 대화" });

  // 다른 요소에 있을 때 — 누르기만 함, 터치로 누름, 두 번 누름.
  await action.focus();
  await page.mouse.click(edge.x, edge.y);
  await expect(action).toBeFocused();
  await page.touchscreen.tap(edge.x, edge.y);
  await expect(action).toBeFocused();
  await expect(changes).toHaveText("0");
  await widthHandle.press("ArrowLeft");
  await expect(width).toHaveText("400");
  await action.focus();
  await page.mouse.dblclick(edge.x - 16, edge.y);
  await expect(width).toHaveText("기본");
  await expect(action).toBeFocused();

  // 키보드로 간 다른 손잡이에 있을 때 — 포커스 표시도 그대로고, 놓은 뒤의 키는 그 손잡이가 듣는다.
  await page.keyboard.press("Shift+Tab");
  await expect(heightHandle).toBeFocused();
  await page.mouse.move(edge.x, edge.y);
  await page.mouse.down();
  await page.mouse.move(edge.x - 50, edge.y, { steps: 3 });
  await page.mouse.up();
  await expect(width).toHaveText("434");
  await expect(heightHandle).toBeFocused();
  await expect(heightHandle).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("ArrowDown");
  await expect(height).toHaveText("804");
  await expect(width).toHaveText("434");

  // 아무 데도 없을 때.
  await heightHandle.blur();
  await page.mouse.click(edge.x - 50, edge.y);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await context.close();
});
