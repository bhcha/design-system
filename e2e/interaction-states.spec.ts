import { expect, test, type Locator, type Page } from "@playwright/test";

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
