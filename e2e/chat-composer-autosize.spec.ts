import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * #110 — field-sizing 이 없는 웹뷰(Safari 26.2 미만)에서도 입력 칸이 글에 맞춰 자란다.
 * 옛 WebKit 을 돌리지 않고, 이 브라우저의 field-sizing 을 꺼서 흉내 낸다. 기대값은 같은 브라우저에서
 * field-sizing 으로 잰 높이다.
 */

const LINES = (count: number) => Array.from({ length: count }, (_, index) => `${index + 1}번째 줄`).join("\n");
const LONG = "폭이 좁아지면 줄이 바뀌어야 하는 긴 글입니다. ".repeat(3);

async function openWithoutFieldSizing(page: Page) {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...args: [string, string?]) =>
      args[0].includes("field-sizing") ? false : (supports as (...rest: unknown[]) => boolean)(...args);
  });
  // 첫 그림부터 꺼져 있어야 한다. 레이어 밖의 important 라 유틸리티 클래스를 이긴다.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.head) return;
      observer.disconnect();
      const style = document.createElement("style");
      style.textContent = "textarea { field-sizing: fixed !important; }";
      document.head.append(style);
    }).observe(document, { childList: true, subtree: true });
  });
  await open(page);
}

async function open(page: Page) {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  // 하이드레이션 전에 넣은 글은 앱이 모른다.
  await expect
    .poll(() =>
      inputOf(page, "한 줄 배치").evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))),
    )
    .toBe(true);
}

function sample(page: Page, state: string) {
  return page.locator(`[data-specimen="chat-composer.tsx"][data-specimen-state="${state}"]`);
}

const SAMPLES = [
  { name: "쌓기", state: "보내기 · 중지 · 첨부" },
  { name: "한 줄", state: "한 줄 배치" },
  { name: "이름 버튼", state: "이름이 보이는 실행 버튼" },
];

function inputOf(page: Page, state: string) {
  // 숨긴 동안에도 찾도록 역할로 찾지 않는다.
  return sample(page, state).locator("textarea").first();
}

/** 폭이 바뀌면 관찰자가 그다음 프레임에 맞춘다. 거기까지 넉넉히 네 프레임을 기다린다. */
async function height(input: Locator) {
  return input.evaluate(async (node) => {
    for (let frame = 0; frame < 4; frame += 1) await new Promise((done) => requestAnimationFrame(done));
    return node.getBoundingClientRect().height;
  });
}

/** 빈 칸 · 여섯 줄 · 열두 줄 · 긴 한 줄 · 좁은 폭 · 다시 빈 칸 · compact 의 높이. */
async function heights(page: Page, state: string) {
  const root = sample(page, state);
  const input = inputOf(page, state);
  const result: Record<string, number> = {};
  const step = async (name: string) => {
    result[name] = await height(input);
  };
  await input.fill("");
  await step("빈 칸");
  await input.fill(LINES(6));
  await step("여섯 줄");
  await input.fill(LINES(12));
  await step("열두 줄");
  await input.fill(LONG);
  await step("긴 한 줄");
  await root.evaluate((node) => (node.style.width = "240px"));
  await step("좁은 폭");
  await root.evaluate((node) => (node.style.width = ""));
  await step("돌아온 폭");
  await input.fill("");
  await step("비운 칸");
  await root.evaluate((node) => node.setAttribute("data-ui-density", "compact"));
  await input.fill(LINES(3));
  await step("compact 세 줄");
  await input.fill(LINES(12));
  await step("compact 열두 줄");
  return result;
}

for (const { name, state } of SAMPLES) {
  test(`field-sizing 이 없어도 있는 브라우저와 높이가 같다 — ${name}`, async ({ page, context }) => {
    const native = await context.newPage();
    await open(native);
    const expected = await heights(native, state);
    // field-sizing 이 있으면 높이를 재지 않는다.
    expect(await inputOf(native, state).getAttribute("style")).toBeNull();
    await native.close();
    expect(expected["여섯 줄"]).toBeGreaterThan(expected["빈 칸"]);
    expect(expected["열두 줄"]).toBe(160);
    expect(expected["좁은 폭"]).toBeGreaterThan(expected["돌아온 폭"]);

    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    await openWithoutFieldSizing(page);
    await expect(inputOf(page, state)).toHaveCSS("field-sizing", "fixed");
    const actual = await heights(page, state);
    // scrollHeight 가 정수라 1px 안에서 다를 수 있다.
    for (const [key, value] of Object.entries(expected)) {
      expect(Math.abs(actual[key] - value), `${key}: ${actual[key]} (기대 ${value})`).toBeLessThanOrEqual(1);
    }
    expect(problems).toEqual([]);
  });
}

test("field-sizing 이 없을 때 보내면 다시 줄고, 넘친 글은 안에서 스크롤된다", async ({ page }) => {
  await openWithoutFieldSizing(page);
  const input = inputOf(page, "한 줄 배치");
  await input.fill("");
  const empty = await height(input);
  await input.fill(LINES(6));
  expect(await input.evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0);
  await input.fill(LINES(12));
  expect(await input.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeGreaterThan(0);
  await input.press("End");
  await input.press("Enter");
  await expect(input).toHaveValue("");
  expect(await height(input)).toBe(empty);
});

test("field-sizing 이 없을 때 숨은 동안 바뀐 글도 다시 보이면 맞는다", async ({ page }) => {
  await openWithoutFieldSizing(page);
  const input = inputOf(page, "한 줄 배치");
  const root = sample(page, "한 줄 배치");
  await input.fill(LINES(6));
  const six = await height(input);
  await input.fill("");
  expect(six).toBeGreaterThan(await height(input));
  await root.evaluate((node) => (node.style.display = "none"));
  await input.evaluate((node: HTMLTextAreaElement, text) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(node, text);
    node.dispatchEvent(new Event("input", { bubbles: true }));
  }, LINES(6));
  await root.evaluate((node) => (node.style.display = ""));
  await expect.poll(() => height(input)).toBe(six);
});

test("field-sizing 이 없을 때 글자를 쳐도 바닥에 둔 대화 목록의 스크롤이 움직이지 않는다", async ({ page }) => {
  await openWithoutFieldSizing(page);
  const panel = page
    .locator('[data-specimen-state="떠 있는 변형 · 머리 동작 · 채움 본문 (고정 해제)"]')
    .locator('aside[aria-labelledby="design-side-panel-chat-title"]');
  const input = panel.getByRole("textbox");
  const list = panel.locator('[data-slot="scroll-area-viewport"]').first();
  await input.fill(LINES(4));
  await height(input);
  const before = await list.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
    return node.scrollTop;
  });
  expect(before).toBeGreaterThan(0);
  await input.press("End");
  await input.pressSequentially("가나다");
  await height(input);
  expect(await list.evaluate((node) => node.scrollTop)).toBe(before);
});

test("field-sizing 이 없을 때 한글을 조합하는 중에도 자라고 조합이 이어진다", async ({ page }) => {
  await openWithoutFieldSizing(page);
  const input = inputOf(page, "한 줄 배치");
  await input.fill(LINES(2));
  const two = await height(input);
  await input.press("End");
  await input.press("Shift+Enter");
  const session = await page.context().newCDPSession(page);
  for (const text of ["ㅎ", "하", "한"]) {
    await session.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
  }
  expect(await height(input)).toBeGreaterThan(two);
  await expect(input).toHaveValue(`${LINES(2)}\n한`);
  await session.send("Input.insertText", { text: "한" });
  await expect(input).toHaveValue(`${LINES(2)}\n한`);
});

test("field-sizing 이 없고 스크롤 막대가 폭을 차지해도 한도 아래에서는 막대가 생기지 않는다", async ({ playwright, baseURL }) => {
  // Playwright 는 스크롤 막대를 숨기고 띄운다. 막대가 있는 브라우저를 따로 띄운다.
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
  try {
    const bar = (input: Locator) =>
      input.evaluate((node: HTMLTextAreaElement) => node.offsetWidth - node.clientWidth);
    const hidden = (input: Locator) => input.evaluate((node) => node.scrollHeight - node.clientHeight);
    const typeWrapped = async (input: Locator) => {
      await input.fill("");
      await input.pressSequentially("Please review the attached budget before Friday.");
      await input.press("Shift+Enter");
    };

    const native = await browser.newPage({ baseURL });
    await open(native);
    const nativeInput = inputOf(native, "한 줄 배치");
    await typeWrapped(nativeInput);
    const expected = await height(nativeInput);
    await native.close();

    const page = await browser.newPage({ baseURL });
    await openWithoutFieldSizing(page);
    const input = inputOf(page, "한 줄 배치");
    await input.fill(LINES(12));
    await expect.poll(() => bar(input)).toBeGreaterThan(0);
    // 막대가 폭을 줄여 줄이 더 바뀌면, 잰 높이에서도 넘쳐 막대가 남는다.
    await typeWrapped(input);
    expect(Math.abs((await height(input)) - expected)).toBeLessThanOrEqual(1);
    expect([await bar(input), await hidden(input)], "줄바꿈").toEqual([0, 0]);
  } finally {
    await browser.close();
  }
});

test("field-sizing 이 없을 때 타일 수가 바뀌어 폭이 달라져도 첫 프레임부터 높이가 맞는다", async ({ page }) => {
  await openWithoutFieldSizing(page);
  const root = sample(page, "그림 미리보기 타일");
  const input = inputOf(page, "그림 미리보기 타일");
  await root.getByRole("button", { name: "이름 버튼으로 보기" }).click();
  await expect(root.locator('[data-submit-display="label"]')).toHaveCount(1);
  await input.fill("타일을 지우면 폭이 달라져 두세 줄로 접히는 글입니다 정말로 접히는지 봅니다 조금 더 적습니다");
  const three = await height(input);

  /** 누른 뒤 첫 프레임의 높이와 넘친 양. 관찰자는 이 콜백보다 늦게 불린다. */
  const press = (name: string) =>
    root.getByRole("button", { name, exact: true }).evaluate(async (button: HTMLElement) => {
      const node = button.closest("[data-specimen]")!.querySelector("textarea")!;
      button.click();
      await new Promise((done) => requestAnimationFrame(done));
      return [node.getBoundingClientRect().height, node.scrollHeight - node.clientHeight];
    });

  const removed = await press("지도.png 첨부 삭제");
  const two = await height(input);
  expect(two).toBeGreaterThan(three);
  expect(removed, "세 장에서 두 장").toEqual([two, 0]);
  const restored = await press("처음으로");
  expect(await height(input)).toBe(three);
  expect(restored, "두 장에서 세 장").toEqual([three, 0]);
});

const MISSING: { name: string; remove: () => void }[] = [
  // 시험용 DOM 에 escape 만 채워 넣은 CSS 가 있는 경우와 같다.
  { name: "CSS.supports", remove: () => Object.defineProperty(CSS, "supports", { value: undefined }) },
  { name: "ResizeObserver", remove: () => Object.defineProperty(window, "ResizeObserver", { value: undefined }) },
  { name: "document.fonts", remove: () => Object.defineProperty(document, "fonts", { value: undefined }) },
];

for (const { name, remove } of MISSING) {
  test(`field-sizing 도 ${name} 도 없는 환경에서 입력기가 그려지고 글을 받는다`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      const supports = CSS.supports.bind(CSS);
      CSS.supports = (...args: [string, string?]) =>
        args[0].includes("field-sizing") ? false : (supports as (...rest: unknown[]) => boolean)(...args);
    });
    await page.addInitScript(remove);
    await page.goto("/design/tone-page", { waitUntil: "networkidle" });
    const input = page.getByTestId("composer-tiles").getByRole("textbox");
    await expect
      .poll(() => input.evaluateAll((nodes) => nodes.some((node) => Object.keys(node).some((key) => key.startsWith("__reactProps")))))
      .toBe(true);
    await input.fill(LINES(3));
    await expect(input).toHaveValue(LINES(3));
    expect(errors).toEqual([]);
  });
}

test("field-sizing 이 없을 때 재는 사본은 읽히지 않고 쓰던 글을 남기지 않는다", async ({ page }) => {
  await openWithoutFieldSizing(page);
  const root = sample(page, "한 줄 배치").locator('[data-slot="chat-composer"]').first();
  await expect(root.getByRole("textbox")).toHaveCount(1);
  await root.getByRole("textbox").fill(LINES(3));
  const probe = root.locator("textarea[aria-hidden=true]");
  await expect(probe).toHaveCount(1);
  await expect(probe).toHaveValue("");
  await expect(probe).toBeHidden();
  expect(await probe.evaluate((node: HTMLTextAreaElement) => [node.tabIndex, node.disabled])).toEqual([-1, false]);
});
