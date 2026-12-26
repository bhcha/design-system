import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectUnclippedFocusRing } from "./unclipped-focus-ring";
import { disableFieldSizing } from "./without-field-sizing";

/**
 * #129 — 카드 안의 테두리 없는 Textarea(plain)와 자동 높이(autoSize).
 * 기대값은 같은 브라우저에서 field-sizing 으로 잰 높이다. /design 은 비제어, tone-page 는 제어다.
 */

const LINES = (count: number) => Array.from({ length: count }, (_, index) => `${index + 1}번째 줄`).join("\n");
const LONG = "폭이 좁아지면 줄이 바뀌어야 하는 긴 글입니다. ".repeat(4);
const PAGES = [
  { name: "비제어", url: "/design", clear: "지우기" },
  { name: "제어 · 앱 톤", url: "/design/tone-page", clear: "비우기" },
];

async function open(page: Page, url: string) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() => memo(page).evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))))
    .toBe(true);
}

const memo = (page: Page) => page.getByRole("textbox", { name: "카드 메모" });
const card = (page: Page) => page.locator('[data-slot="card"]').filter({ has: memo(page) }).last();

async function height(input: Locator) {
  return input.evaluate(async (node) => {
    for (let frame = 0; frame < 4; frame += 1) await new Promise((done) => requestAnimationFrame(done));
    return node.getBoundingClientRect().height;
  });
}

async function paste(page: Page, text: string) {
  await memo(page).focus();
  const session = await page.context().newCDPSession(page);
  await session.send("Input.insertText", { text });
}

async function heights(page: Page, clear: string) {
  const input = memo(page);
  const result: Record<string, number> = {};
  const step = async (name: string) => {
    result[name] = await height(input);
  };
  await step("빈 칸");
  await paste(page, LINES(6));
  await step("여섯 줄 붙여넣기");
  await card(page).getByRole("button", { name: clear }).click();
  await expect(input).toHaveValue("");
  await step("비운 칸");
  await input.fill(LINES(12));
  await step("열두 줄");
  await input.fill(LONG);
  await step("긴 한 줄");
  await card(page).evaluate((node) => (node.style.width = "240px"));
  await step("좁은 폭");
  await card(page).evaluate((node) => (node.style.width = ""));
  await step("돌아온 폭");
  return result;
}

for (const { name, url, clear } of PAGES) {
  test(`field-sizing 이 없어도 있는 브라우저와 높이가 같다 — ${name}`, async ({ page, context }) => {
    const native = await context.newPage();
    await open(native, url);
    const expected = await heights(native, clear);
    // 있으면 재지 않는다. 사본도 없다. (폭을 바꾼 것은 카드다)
    expect(await memo(native).getAttribute("style")).toBeNull();
    await expect(card(native).locator("textarea")).toHaveCount(1);
    await native.close();
    expect(expected["여섯 줄 붙여넣기"]).toBeGreaterThan(expected["빈 칸"]);
    expect(expected["비운 칸"]).toBe(expected["빈 칸"]);
    expect(expected["열두 줄"]).toBe(192);
    expect(expected["좁은 폭"]).toBeGreaterThan(expected["돌아온 폭"]);

    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    await disableFieldSizing(page);
    await open(page, url);
    await expect(memo(page)).toHaveCSS("field-sizing", "fixed");
    const actual = await heights(page, clear);
    for (const [key, value] of Object.entries(expected)) {
      expect(Math.abs(actual[key] - value), `${key}: ${actual[key]} (기대 ${value})`).toBeLessThanOrEqual(1);
    }
    expect(problems).toEqual([]);
  });

  test(`field-sizing 이 없을 때 한도 아래에서는 넘치지 않고 넘으면 안에서 스크롤한다 — ${name}`, async ({ page }) => {
    await disableFieldSizing(page);
    await open(page, url);
    const input = memo(page);
    const hidden = () => input.evaluate((node) => node.scrollHeight - node.clientHeight);
    await input.fill(LINES(6));
    expect(await hidden()).toBe(0);
    await input.fill(LINES(12));
    expect(await hidden()).toBeGreaterThan(0);
    await expect(input).toHaveCSS("overflow-y", "auto");
    await input.evaluate((node) => (node.scrollTop = 40));
    expect(await input.evaluate((node) => node.scrollTop)).toBe(40);
  });

  test(`field-sizing 이 없을 때 한글을 조합하는 중에도 자라고 조합이 이어진다 — ${name}`, async ({ page }) => {
    await disableFieldSizing(page);
    await open(page, url);
    const input = memo(page);
    await input.fill(LINES(2));
    const two = await height(input);
    await input.press("Control+End");
    await input.press("Enter");
    const session = await page.context().newCDPSession(page);
    for (const text of ["ㅎ", "하", "한"]) {
      await session.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
    }
    expect(await height(input)).toBeGreaterThan(two);
    await session.send("Input.insertText", { text: "한" });
    await expect(input).toHaveValue(`${LINES(2)}\n한`);
  });
}

test("재는 사본은 폼 값에 들어가지 않고 제출을 막지 않으며 같은 id 를 만들지 않는다", async ({ page }) => {
  await disableFieldSizing(page);
  await open(page, "/design");
  await memo(page).fill("메모");
  await height(memo(page));
  await expect(card(page).locator("textarea")).toHaveCount(2);
  const form = await memo(page).evaluate((node: HTMLTextAreaElement) => ({
    values: new FormData(node.form!).getAll("memo"),
    valid: node.form!.checkValidity(),
    ids: document.querySelectorAll(`#${node.id}`).length,
    copy: node.nextElementSibling!.getAttributeNames().filter((name) => name.startsWith("aria-")),
  }));
  expect(form).toEqual({ values: ["메모"], valid: true, ids: 1, copy: ["aria-hidden"] });
});

test("field-sizing 이 없을 때 가로로 나란한 자리에서 폭이 바뀌지 않는다", async ({ page }) => {
  await disableFieldSizing(page);
  await open(page, "/design");
  const input = memo(page);
  await input.evaluate((node) => (node.parentElement!.style.flexDirection = "row"));
  const width = () => input.evaluate((node) => node.getBoundingClientRect().width);
  await input.fill("");
  await height(input);
  const before = await width();
  await input.fill(LINES(6));
  await height(input);
  expect(await width()).toBeCloseTo(before, 0);
  expect(await input.evaluate((node) => node.style.flexBasis)).toBe("");
});

const TONES = [
  { name: "기본", url: "/design" },
  { name: "앱 톤 어두움", url: "/design/tone-page" },
  { name: "앱 톤 밝음", url: "/design/tone-page?theme=light" },
];
for (const { name, url } of TONES) {
  test(`plain 은 면과 테두리가 없고 키보드 포커스가 한 겹으로 잘리지 않고 보인다 — ${name}`, async ({ page }) => {
    await open(page, url);
    const input = memo(page);
    await expect(input).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(input).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
    await expect(input).toHaveCSS("outline-style", "none");
    // 아래 버튼에서 키보드로 돌아온다.
    await card(page).getByRole("button").first().focus();
    await page.keyboard.press("Shift+Tab");
    await expectUnclippedFocusRing(input);
    await expect(input).toHaveCSS("outline-style", "solid");
    await expect(input).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
    await expect(input).toHaveCSS("box-shadow", "none");
    if (url !== "/design") {
      await expect(input).toHaveCSS("font-size", "14px");
      await expect(input).toHaveCSS("line-height", "20px");
      await expect(input).toHaveCSS("font-weight", "400");
      expect(await height(input)).toBe(38);
    }
  });
}

test("plain 의 오류는 테두리로, 비활성은 글자색으로 보인다", async ({ page }) => {
  await open(page, "/design");
  const of = (name: string) => page.getByRole("textbox", { name, exact: true });
  const token = (value: string) =>
    page.evaluate((color) => {
      const probe = document.createElement("span");
      probe.style.color = color;
      document.body.append(probe);
      const seen = getComputedStyle(probe).color;
      probe.remove();
      return seen;
    }, value);
  await expect(of("오류 메모")).toHaveCSS("border-top-color", await token("var(--destructive)"));
  await expect(of("비활성 메모")).toHaveCSS("color", await token("var(--color-mute)"));
  await expect(of("비활성 메모")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(of("읽기 전용 메모")).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
});

test("강제 색상에서 칸의 경계와 포커스가 보인다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "/design");
  const input = memo(page);
  await input.focus();
  const seen = await input.evaluate((node) => {
    const probe = document.createElement("span");
    probe.style.color = "Highlight";
    document.body.append(probe);
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    const { outlineColor, borderTopColor, backgroundColor } = getComputedStyle(node);
    return { highlight, outlineColor, borderTopColor, backgroundColor };
  });
  expect(seen.outlineColor).toBe(seen.highlight);
  expect(seen.borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
  expect(seen.borderTopColor).not.toBe(seen.backgroundColor);
});

test.describe("터치", () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const without of [false, true]) {
    test(`빈 칸이 44px 이상이고 글자가 16px 이상이다 — field-sizing ${without ? "없음" : "있음"}`, async ({ page }) => {
      if (without) await disableFieldSizing(page);
      await open(page, "/design/tone-page");
      expect(await height(memo(page))).toBeGreaterThanOrEqual(44);
      expect(parseFloat(await memo(page).evaluate((node) => getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(16);
    });
  }
});
