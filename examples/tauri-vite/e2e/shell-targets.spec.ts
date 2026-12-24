import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 셸 · 연결 · 대화 구역 — #26 에서 STATIC_TARGETS 에 더한 열.
 * 좁은 화면에서 연 사이드바 Sheet 가 셸의 밀도 범위를 이어받는지, result-callout 이 alert 로 읽히지 않는지를
 * Next 없는 빌드 산출물(dist)에서 본다. 목록과 화면의 대응은 guarantee.spec.ts 의 "구역" 이 본다.
 */

/** #26 이 요청한 열 — 보증 목록 화면에 구역이 하나씩 있다. */
const ISSUE_26_TARGETS = [
  "bullet-list", "empty", "input-group", "sidebar", "density", "sheet", "choice-card",
  "count-badge", "field", "result-callout",
];

/** globals.css "밀도" 절의 --spacing — 기본 4px, compact(768px 이상 · fine pointer) 3.2px. */
const SPACING_DEFAULT = "4px";
const SPACING_COMPACT = "3.2px";

const SIDEBAR_TRIGGER = "사이드바 열기·닫기";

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
    (node, prop) => getComputedStyle(node).getPropertyValue(prop).trim(),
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

/** 가장 가까운 data-ui-density 조상(자기 자신 포함) — 값 · data-slot · #root 안에 있는지. */
async function densityHost(locator: Locator) {
  return locator.evaluate((node) => {
    const host = node.closest("[data-ui-density]");
    if (!host) return null;
    return {
      value: host.getAttribute("data-ui-density"),
      slot: host.getAttribute("data-slot"),
      inRoot: document.getElementById("root")?.contains(host) ?? false,
    };
  });
}

test("구역 — #26 의 열이 화면에 있다", async ({ page }) => {
  expect(ISSUE_26_TARGETS).toHaveLength(10);
  for (const name of ISSUE_26_TARGETS) {
    const section = target(page, name);
    await expect(section, name).toHaveCount(1);
    await expect(section, name).toBeVisible();
    const box = await section.boundingBox();
    expect(box?.height ?? 0, name).toBeGreaterThan(0);
  }
  expect(problems).toEqual([]);
});

test.describe("좁은 화면(600px)", () => {
  test.use({ viewport: { width: 600, height: 900 } });

  test("사이드바 — 트리거가 Sheet 를 열고, 그 포털이 셸의 compact 범위를 이어받는다", async ({ page }) => {
    const section = target(page, "sidebar");
    const dialog = page.getByRole("dialog", { name: "사이드바" });
    const shell = section.locator('[data-probe="shell"]');
    const trigger = section.getByRole("button", { name: SIDEBAR_TRIGGER });

    await expect(dialog).toHaveCount(0);
    await expect(section.locator('[data-slot="sidebar-container"]')).toHaveCount(0);
    expect(await densityHost(shell)).toEqual({ value: "compact", slot: "density", inRoot: true });

    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeInViewport();
    await expect(dialog).toHaveAttribute("data-mobile", "true");
    await expect(dialog.getByRole("button", { name: "대화" })).toBeInViewport();

    // 가르는 단언 — 화면 쪽 Density 가 아니라 #root 밖의 Sheet 포털이 compact 를 단다.
    expect(await densityHost(dialog)).toEqual({ value: "compact", slot: "sheet-portal", inRoot: false });
    // 이 폭에서는 compact 값이 기본 밀도와 같다 — 셸 본문과 같은 값인지만 본다.
    expect(await style(dialog, "--spacing")).toBe(await style(shell, "--spacing"));

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(problems).toEqual([]);
  });
});

test("넓은 화면의 사이드바 — 같은 트리거가 화면 왼쪽 패널을 열고, Ctrl/⌘+B 로 닫힌다", async ({ page }) => {
  const section = target(page, "sidebar");
  const sidebar = section.locator('[data-slot="sidebar"]');
  const container = section.locator('[data-slot="sidebar-container"]');

  await expect(sidebar).toHaveAttribute("data-state", "collapsed");
  await expect(container).not.toBeInViewport();

  await section.getByRole("button", { name: SIDEBAR_TRIGGER }).click();
  await expect(sidebar).toHaveAttribute("data-state", "expanded");
  await expect(container).toBeInViewport();
  await expect(container.getByRole("button", { name: "대화" })).toBeInViewport();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await style(section.locator('[data-slot="sidebar-inner"]'), "background-color")).toBe(
    await tokenColor(page, "--sidebar"),
  );

  await page.keyboard.press("ControlOrMeta+b");
  await expect(sidebar).toHaveAttribute("data-state", "collapsed");
  await expect(container).not.toBeInViewport();
  expect(problems).toEqual([]);
});

test("Sheet — 포털이 연 곳의 밀도를 따른다", async ({ page }) => {
  const section = target(page, "sheet");

  const compactTrigger = section.getByRole("button", { name: "작업 패널 열기" });
  await compactTrigger.focus();
  await page.keyboard.press("Enter");
  const compact = page.getByRole("dialog", { name: "작업 패널" });
  await expect(compact).toBeVisible();
  expect(await densityHost(compact)).toEqual({ value: "compact", slot: "sheet-portal", inRoot: false });
  expect(await style(compact, "--spacing")).toBe(SPACING_COMPACT);
  await page.keyboard.press("Escape");
  await expect(compact).toHaveCount(0);
  await expect(compactTrigger).toBeFocused();

  const plainTrigger = section.getByRole("button", { name: "기본 패널 열기" });
  await plainTrigger.focus();
  await page.keyboard.press("Enter");
  const plain = page.getByRole("dialog", { name: "기본 패널" });
  await expect(plain).toBeVisible();
  expect(await densityHost(plain)).toBeNull();
  expect(await style(plain, "--spacing")).toBe(SPACING_DEFAULT);
  await page.keyboard.press("Escape");
  await expect(plain).toHaveCount(0);
  await expect(plainTrigger).toBeFocused();
  expect(problems).toEqual([]);
});

test("Density — 범위 안의 간격 · 컨트롤 높이가 바뀌고, 감싸는 요소는 상자를 만들지 않는다", async ({ page }) => {
  const section = target(page, "density");
  expect(await style(section.locator('[data-probe="compact"]'), "--spacing")).toBe(SPACING_COMPACT);
  expect(await style(section.locator('[data-probe="none"]'), "--spacing")).toBe(SPACING_DEFAULT);

  const compactBox = await section.getByRole("button", { name: "작업 화면 버튼" }).boundingBox();
  const plainBox = await section.getByRole("button", { name: "기본 화면 버튼" }).boundingBox();
  expect(compactBox?.height).toBe(32);
  expect(plainBox?.height).toBe(36);
  expect(await style(section.locator('[data-slot="density"]'), "display")).toBe("contents");
  expect(problems).toEqual([]);
});

test("result-callout — 진행 안내는 역할이 없고, 동작 뒤 안내는 status · polite 이며 alert 로 읽히지 않는다", async ({ page }) => {
  // 양성 대조 — 같은 화면의 Alert 는 alert 로 잡힌다(조회가 동작한다).
  const alertSection = target(page, "alert");
  await expect(alertSection.getByRole("alert")).toHaveCount(1);
  await expect(alertSection.getByRole("alert")).toHaveAttribute("data-slot", "alert");

  const section = target(page, "result-callout");
  await expect(section.getByRole("alert")).toHaveCount(0);
  await expect(section.getByRole("status")).toHaveCount(0);
  const progress = section
    .locator('[data-slot="alert"]')
    .filter({ hasText: "브라우저에서 로그인을 기다리는 중" });
  await expect(progress).toHaveCount(1);
  await expect(progress).not.toHaveAttribute("role", /.*/);
  await expect(progress).not.toHaveAttribute("aria-live", /.*/);
  expect(await style(progress, "border-left-width")).toBe("2px");
  expect(await style(progress, "background-color")).toBe(
    await tokenColor(page, "--color-status-info-soft"),
  );

  await section.getByRole("button", { name: "계정 확인 마치기" }).click();
  const status = section.getByRole("status");
  await expect(status).toHaveCount(1);
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toContainText("계정을 확인했습니다");
  await expect(section.getByRole("alert")).toHaveCount(0);
  await expect(section.locator('[role="alert"]')).toHaveCount(0);
  await expect(section.locator('[aria-live="assertive"]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("BulletList · Empty — 목록과 빈 상태가 그려진다", async ({ page }) => {
  const bullets = target(page, "bullet-list");
  const list = bullets.getByRole("list", { name: "사용 조건" });
  await expect(list).toHaveCount(1);
  await expect(list.getByRole("listitem")).toHaveCount(2);
  expect(await style(list, "list-style-type")).toBe("disc");

  const empty = target(page, "empty");
  await expect(empty.getByText("연결이 없습니다", { exact: true })).toBeVisible();
  await expect(empty.getByText("제공사를 연결하면 대화를 시작할 수 있습니다.")).toBeVisible();
  await expect(empty.getByRole("button", { name: "연결 추가" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("InputGroup — addon 을 누르면 입력으로 가고, 묶음 버튼은 Enter 로 눌린다", async ({ page }) => {
  const section = target(page, "input-group");
  const input = section.getByRole("textbox", { name: "묶음 질문 입력" });

  await section.getByText("질문", { exact: true }).click();
  await expect(input).toBeFocused();
  await page.keyboard.type("안녕");

  await section.getByRole("button", { name: "묶음 보내기" }).focus();
  await page.keyboard.press("Enter");
  await expect(section.getByText("보냄 1회", { exact: true })).toBeVisible();
  await expect(input).toHaveValue("안녕");
  expect(problems).toEqual([]);
});

test("ChoiceCard — 라디오가 Space 로 바뀌고, ChoiceCardLink 는 static-link 로 해시만 바꾼다", async ({ page }) => {
  const section = target(page, "choice-card");
  const radios = section.getByRole("radio");
  const subscription = section.getByRole("radio", { name: /^구독/ });
  const key = section.getByRole("radio", { name: /^API 키/ });

  await expect(radios).toHaveCount(2);
  await expect(subscription).toHaveAttribute("aria-checked", "true");
  await expect(key).toHaveAttribute("aria-checked", "false");

  await key.focus();
  await page.keyboard.press("Space");
  await expect(key).toHaveAttribute("aria-checked", "true");
  await expect(subscription).toHaveAttribute("aria-checked", "false");
  expect(await style(key, "border-top-color")).toBe(await tokenColor(page, "--primary"));

  const link = section.getByRole("link", { name: /개수 표시로 가기/ });
  expect(await link.evaluate((node) => node.tagName)).toBe("A");
  await expect(link).toHaveAttribute("href", "#target-count-badge");
  await expect(link).not.toHaveAttribute("prefetch", /.*/);

  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#target-count-badge$/);
  // 화면을 다시 불러오지 않았다 — 고른 것이 남아 있다.
  await expect(key).toHaveAttribute("aria-checked", "true");
  expect(problems).toEqual([]);
});

test("CountBadge — 보이는 숫자와 읽히는 단위가 나뉘고, 0 은 덜 굵다", async ({ page }) => {
  const section = target(page, "count-badge");
  const badges = section.locator('[data-slot="badge"]');
  await expect(badges).toHaveCount(2);
  await expect(badges.locator(".sr-only")).toHaveText(["9건", "0개"]);
  await expect(badges.locator('[aria-hidden="true"]')).toHaveText(["9", "0"]);

  const nine = Number(await style(badges.nth(0), "font-weight"));
  const zero = Number(await style(badges.nth(1), "font-weight"));
  expect(zero).toBeLessThan(nine);
  expect(problems).toEqual([]);
});

test("Field — 라벨로 이름이 붙고, 설명 · 오류가 입력에 이어지며 오류는 alert 다", async ({ page }) => {
  const section = target(page, "field");
  const input = section.getByRole("textbox", { name: "작업 공간 이름", exact: true });
  await expect(input).toHaveCount(1);

  const described = await input.evaluate((node) =>
    (node.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? null),
  );
  expect(described).toEqual(["영문과 숫자만 씁니다", "이름을 입력하세요"]);

  await section.getByText("작업 공간 이름", { exact: true }).click();
  await expect(input).toBeFocused();
  await expect(section.getByRole("alert")).toHaveText("이름을 입력하세요");
  expect(problems).toEqual([]);
});

test("ThumbnailButton — <img> · <video> 가 면을 채우고, Space 로 선택이 바뀐다 (이슈 #27)", async ({ page }) => {
  const section = target(page, "thumbnail-button");
  const first = section.getByRole("button", { name: "장면 01, 등대", exact: true });
  const second = section.getByRole("button", { name: "장면 02, 바다", exact: true });
  const add = section.getByRole("button", { name: "영상 추가, 15초", exact: true });

  for (const [button, tag] of [[first, "img"], [second, "img"], [add, "video"]] as const) {
    const face = await button.locator('[data-slot="thumbnail-button-media"]').boundingBox();
    const media = button.locator(tag);
    if (!face) throw new Error("그림 면이 그려지지 않았다");
    expect(face.width / face.height).toBeCloseTo(3 / 2, 1);
    expect(await media.boundingBox()).toEqual(face);
    expect(await style(media, "object-fit")).toBe("cover");
  }

  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(second).toHaveAttribute("aria-pressed", "false");
  await second.focus();
  await page.keyboard.press("Space");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveAttribute("aria-pressed", "false");
  expect(await style(second, "border-top-color")).toBe(await tokenColor(page, "--primary"));

  await expect(add).not.toHaveAttribute("aria-pressed", /.*/);
  await add.click();
  await expect(section.getByText("영상 추가 1회", { exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test("WindowTitlebar — compact 에서도 높이 32px · 창 버튼 자리 80px 이고, 안의 버튼이 눌린다 (이슈 #29)", async ({ page }) => {
  const section = target(page, "window-titlebar");
  const strip = section.locator('[data-probe="inset"]');
  expect(await style(strip, "--spacing")).toBe(SPACING_COMPACT);

  const measure = (locator: Locator) =>
    locator.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return { height: box.height, inset: node.firstElementChild!.getBoundingClientRect().x - box.x };
    });
  const inset = await measure(strip);
  expect(inset.height).toBe(32);
  expect(inset.inset).toBeCloseTo(80, 1);
  const plain = await measure(section.locator('[data-probe="plain"]'));
  expect(plain.height).toBe(32);
  expect(plain.inset).toBeLessThan(10);

  const create = section.getByRole("button", { name: "띠에서 새 문서", exact: true });
  await create.click();
  await create.press("Enter");
  await expect(section.getByText("띠에서 새 문서 2회", { exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test("RadioList — 행을 눌러 고르고, 방향키로 옮기며, 비활성 행은 이유가 설명으로 읽힌다 (이슈 #40)", async ({ page }) => {
  const section = target(page, "radio-list");
  const group = section.getByRole("group", { name: "실행 위치", exact: true });
  const device = group.getByRole("radio", { name: "이 기기", exact: true });
  const cloud = group.getByRole("radio", { name: "원격 서버", exact: true });
  const team = group.getByRole("radio", { name: "팀 서버", exact: true });
  const row = (name: string) => section.locator('[data-slot="radio-list-row"]').filter({ hasText: name });

  await expect(device).toBeChecked();
  await row("원격 서버").click();
  await expect(cloud).toBeChecked();
  await expect(section.getByText("고른 값: cloud", { exact: true })).toBeVisible();

  await page.keyboard.press("ArrowUp");
  await expect(device).toBeChecked();
  await expect(device).toBeFocused();
  await expect(section.getByText("고른 값: device", { exact: true })).toBeVisible();
  expect(await style(row("이 기기"), "background-color")).toBe(await tokenColor(page, "--selected"));

  await expect(team).toBeDisabled();
  await expect(team).toHaveAccessibleDescription("관리자만 고를 수 있습니다");
  expect(problems).toEqual([]);
});

test("Progress · ProgressSteps — 이어진 막대에 값이 있고, 단계 막대는 이름 하나로 읽히며 단계가 넘어간다 (이슈 #41)", async ({ page }) => {
  const section = target(page, "progress");
  await expect(section.getByRole("progressbar", { name: "내려받기 진행률", exact: true })).toHaveAttribute(
    "aria-valuenow",
    "40",
  );

  const bars = section.locator('[data-slot="progress-steps-bar"]');
  const states = () => bars.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-state")));
  await expect(section.getByRole("img")).toHaveCount(1);
  await expect(section.getByRole("img", { name: "3단계 중 1단계", exact: true })).toHaveCount(1);
  expect(await states()).toEqual(["current", "upcoming", "upcoming"]);

  await section.getByRole("button", { name: "다음 단계로", exact: true }).click();
  await expect(section.getByRole("img")).toHaveCount(1);
  await expect(section.getByRole("img", { name: "3단계 중 2단계", exact: true })).toHaveCount(1);
  await expect(section.getByText("2 / 3 단계", { exact: true })).toBeVisible();
  expect(await states()).toEqual(["past", "current", "upcoming"]);

  // 길이와 색은 움직이며 바뀌므로 다시 시도하는 단언으로 본다.
  await expect(bars.nth(1)).toHaveCSS("background-color", await tokenColor(page, "--primary"));
  await expect
    .poll(() =>
      bars.evaluateAll((nodes) => {
        const [past, current, upcoming] = nodes.map((node) => node.getBoundingClientRect().width);
        return [current / past, current / upcoming].map((ratio) => Math.round(ratio * 100) / 100);
      }),
    )
    .toEqual([2, 2]);
  expect(problems).toEqual([]);
});

test("PromoBanner — 내용이 오기 전부터 자리가 잡혀 있고, 온 뒤와 닫은 뒤에도 높이가 같다 (이슈 #52)", async ({ page }) => {
  const section = target(page, "promo-banner");
  const banner = section.locator('[data-slot="promo-banner"]');
  const height = () => banner.evaluate((node) => node.getBoundingClientRect().height);

  await expect(section.getByRole("region", { name: /^광고/ })).toHaveCount(0);
  await expect(banner).toHaveAttribute("data-state", "reserved");
  await expect(banner).toHaveAttribute("aria-hidden", "true");
  const before = await height();
  expect(before).toBeGreaterThan(0);

  await section.getByRole("button", { name: "내용 도착", exact: true }).click();
  const region = section.getByRole("region", { name: "광고 팀 요금제 첫 달 무료", exact: true });
  await expect(region).toBeVisible();
  await expect(region.getByRole("button", { name: "자세히 보기", exact: true })).toBeVisible();
  await expect(region.getByRole("button", { name: "닫기", exact: true })).toBeVisible();
  expect(await height()).toBe(before);

  const [frame, image] = await region.locator('[data-slot="promo-banner-media"]').evaluate((node) =>
    [node, node.querySelector("img")!].map((item) => {
      const { x, y, width, height: tall } = item.getBoundingClientRect();
      return { x, y, width, height: tall };
    }),
  );
  expect(frame).toMatchObject({ width: 60, height: 40 });
  expect(image).toEqual(frame);

  const announcing = await region.evaluate((node) =>
    [node, ...node.querySelectorAll("*")]
      .filter((item) => item.matches("[role=alert], [role=status], [aria-live]"))
      .map((item) => item.outerHTML),
  );
  expect(announcing).toEqual([]);

  await region.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(region).toHaveCount(0);
  await expect(banner).toHaveAttribute("data-state", "reserved");
  expect(await height()).toBe(before);
  expect(problems).toEqual([]);
});
