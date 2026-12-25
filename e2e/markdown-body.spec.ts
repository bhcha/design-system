import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * MarkdownBody(이슈 #66) — /design 의 표본 둘과 앱 톤 표본 화면에서 실제 조작으로 본다.
 * 해석과 주소 검사의 경우의 수는 단위 테스트(markdown-body.test.ts)가 맡는다.
 */

const CODE = `export function add(a: number, b: number) {
  return a + b; // 아주 긴 줄은 줄을 바꾸지 않고 이 상자 안에서만 가로로 스크롤한다 — 끝까지 가려면 화살표 키를 누른다
}`;

const chat = (page: Page) =>
  page.locator('[data-specimen="markdown-body.tsx"][data-specimen-state="대화 안 · 받는 중 ↔ 완료 · 링크 콜백"]');
const wide = (page: Page) =>
  page.locator('[data-specimen="markdown-body.tsx"][data-specimen-state="넓은 표 · 링크 콜백 없음 · 영문 글자"]');
const slot = (scope: Locator, name: string) => scope.locator(`[data-slot="markdown-${name}"]`);

async function open(page: Page) {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await chat(page).scrollIntoViewIfNeeded();
}

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const size = (locator: Locator) =>
  locator.evaluate((node) => ({ scroll: node.scrollWidth, client: node.clientWidth }));

test.describe("링크 · 그림 · HTML", () => {
  test("누르거나 Enter 를 치면 콜백만 불리고 문서는 이동하지 않는다", async ({ page }) => {
    await open(page);
    const link = chat(page).getByRole("link", { name: "문서" });
    const clicked = page.getByTestId("markdown-clicked");
    await link.click();
    await expect(clicked).toHaveText("https://example.com/docs");
    await expect(page).toHaveURL("/design");

    await chat(page).getByRole("link", { name: "그림" }).click();
    await expect(clicked).toHaveText("https://example.com/a.png");
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(clicked).toHaveText("https://example.com/docs");
    await expect(page).toHaveURL("/design");
  });

  for (const [name, options] of [
    ["가운데 클릭", { button: "middle" }],
    ["Cmd · Ctrl 클릭", { modifiers: ["ControlOrMeta"] }],
  ] as const) {
    test(`${name}도 새 탭을 열지 않고 콜백으로 온다`, async ({ page, context }) => {
      await open(page);
      await chat(page)
        .getByRole("link", { name: "문서" })
        .click(options as Parameters<Locator["click"]>[0]);
      await expect(page.getByTestId("markdown-clicked")).toHaveText("https://example.com/docs");
      await page.waitForTimeout(300);
      expect(context.pages()).toHaveLength(1);
      await expect(page).toHaveURL("/design");
    });
  }

  test("그림은 요청하지 않고 HTML 은 글자로 보인다", async ({ page }) => {
    const outside: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).hostname.endsWith("example.com")) outside.push(request.url());
    });
    await open(page);
    await expect(slot(chat(page), "body")).toContainText("<b>HTML</b> 은 글자로 보이고 그림 은 부르지 않는다.");
    await expect(chat(page).locator("img, b")).toHaveCount(0);
    expect(outside).toEqual([]);
  });

  test("콜백이 없으면 링크가 아니라 글자다", async ({ page }) => {
    await open(page);
    await expect(wide(page).getByText("문서 는 글자로 보인다.")).toBeVisible();
    await expect(wide(page).getByRole("link")).toHaveCount(0);
  });

  test("제목은 h3 부터 놓인다", async ({ page }) => {
    await open(page);
    await expect(chat(page).getByRole("heading", { level: 3, name: "설치 안내" })).toBeVisible();
    await expect(chat(page).getByRole("heading", { level: 4, name: "순서" })).toBeVisible();
    await expect(chat(page).locator("h1, h2")).toHaveCount(0);
  });
});

test.describe("받는 중", () => {
  test("앞 블록의 요소 · 포커스 · 복사됨 상태 · 고른 글자가 끝까지 남는다", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page);
    const body = slot(chat(page), "body");
    const code = slot(chat(page), "code");
    await chat(page).getByRole("button", { name: "처음부터 받기" }).click();
    await expect(body).toHaveAttribute("data-streaming", "");
    await expect(code).toHaveCount(0);
    await expect(code).toHaveCount(1);

    // 한 번에 표식을 달고, 고르고, 누른다 — 여러 번 오가면 그 사이에 글이 다 온다.
    const pressed = await body.evaluate((root) => {
      const heading = root.querySelector('[data-slot="markdown-heading"]')!;
      for (const node of [heading, root.querySelector("table")!, root.querySelector('[data-slot="markdown-code"]')!]) {
        (node as HTMLElement & { mark?: boolean }).mark = true;
      }
      getSelection()!.selectAllChildren(heading);
      const button = root.querySelector<HTMLButtonElement>('[data-slot="markdown-code"] button')!;
      button.focus();
      return { streaming: root.hasAttribute("data-streaming"), selected: getSelection()!.toString() };
    });
    expect(pressed).toEqual({ streaming: true, selected: "설치 안내" });
    const before = (await code.locator("code").textContent())!;
    await page.keyboard.press("Enter");
    await expect(code.getByRole("button", { name: "복사됨" })).toBeFocused();
    const copied = await clipboard(page);

    await expect(body).not.toHaveAttribute("data-streaming");
    // 누른 순간의 코드다 — 누르기 직전보다 짧지 않고, 끝까지 온 코드의 앞부분이다.
    expect(copied.length).toBeGreaterThanOrEqual(before.length);
    expect(CODE.startsWith(copied)).toBe(true);
    expect(
      await body.evaluate((root) => ({
        marks: ['[data-slot="markdown-heading"]', "table", '[data-slot="markdown-code"]'].map(
          (selector) => (root.querySelector(selector) as (Element & { mark?: boolean }) | null)?.mark === true,
        ),
        selected: getSelection()!.toString(),
      })),
    ).toEqual({ marks: [true, true, true], selected: "설치 안내" });
    await expect(code.getByRole("button", { name: "ts 코드 복사" })).toBeFocused({ timeout: 4000 });
    await expect(code.locator("code")).toHaveText(CODE, { useInnerText: true });
  });
});

test.describe("복사", () => {
  test("코드 원문만 복사하고 영문 글자로 알린다", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page);
    await chat(page).getByRole("button", { name: "ts 코드 복사" }).click();
    await expect(chat(page).getByRole("button", { name: "복사됨" })).toBeVisible();
    expect(await clipboard(page)).toBe(CODE);

    await wide(page).getByRole("button", { name: "Code copy" }).click();
    await expect(wide(page).getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await clipboard(page)).toBe("plain");
  });

  test("클립보드가 거절하면 실패를 알린다", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error("denied"));
    });
    await open(page);
    await wide(page).getByRole("button", { name: "Code copy" }).click();
    await expect(wide(page).getByRole("button", { name: "Copy failed" })).toBeVisible();
  });
});

test.describe("좁은 화면", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("넓은 표와 긴 코드만 자기 상자 안에서 넘친다", async ({ page }) => {
    await open(page);
    // 이 폭의 카탈로그는 다른 구역 때문에 이미 넘친다(475px). 문서 대신 이 구역이 자기 폭을 넘지 않는지 본다.
    const section = await size(page.locator('section[aria-labelledby="markdown"]'));
    expect(section.client).toBeLessThanOrEqual(390);
    expect(section.scroll).toBe(section.client);
    for (const body of await page.locator('[data-specimen] [data-slot="markdown-body"]').all()) {
      const { scroll, client } = await size(body);
      expect(scroll).toBe(client);
    }
    for (const box of [slot(chat(page), "code-scroll"), slot(wide(page), "table")]) {
      const { scroll, client } = await size(box);
      expect(scroll).toBeGreaterThan(client);
    }
  });

  test("Tab 순서대로 닿고 화살표 키로 가로로 스크롤한다", async ({ page }) => {
    await open(page);
    await chat(page).getByRole("button", { name: "끝까지" }).focus();
    const code = slot(chat(page), "code-scroll");
    for (const target of [
      chat(page).getByRole("link", { name: "문서" }),
      chat(page).getByRole("group", { name: "표", exact: true }),
      chat(page).getByRole("button", { name: "ts 코드 복사" }),
      code,
      chat(page).getByRole("link", { name: "그림" }),
    ]) {
      await page.keyboard.press("Tab");
      await expect(target).toBeFocused();
    }

    for (const box of [code, slot(wide(page), "table")]) {
      await box.focus();
      expect(await box.evaluate((node) => node.scrollLeft)).toBe(0);
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => box.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
      await page.keyboard.press("ArrowLeft");
      await expect.poll(() => box.evaluate((node) => node.scrollLeft)).toBe(0);
    }
  });
});

test.describe("모양", () => {
  test("기본 톤", async ({ page }) => {
    await open(page);
    const body = slot(chat(page), "body");
    await expect(body).toHaveCSS("font-size", "16px");
    await expect(body).toHaveCSS("line-height", "24px");
    await expect(body).toHaveCSS("row-gap", "12px");
    for (const [name, px] of [
      ["설치 안내", "20px"],
      ["순서", "18px"],
    ]) {
      const heading = chat(page).getByRole("heading", { name });
      await expect(heading).toHaveCSS("font-size", px);
      await expect(heading).toHaveCSS("font-weight", "600");
    }
    await expect(slot(chat(page), "code")).toHaveCSS("border-radius", "12px");
    await expect(slot(chat(page), "code").locator("pre")).toHaveCSS("font-size", "14px");
    await expect(slot(chat(page), "code").locator("pre")).toHaveCSS("line-height", "20px");
    await expect(slot(chat(page), "inline-code")).toHaveCSS("font-size", "14px");
    await expect(slot(chat(page), "inline-code")).toHaveCSS("border-radius", "4px");
    await expect(chat(page).getByRole("link", { name: "문서" })).toHaveCSS("text-decoration-line", "underline");
  });

  for (const path of ["/design/tone-page", "/design/tone-page?theme=light"]) {
    test(`앱 톤 — ${path}`, async ({ page }) => {
      await page.goto(path);
      const body = page.locator('[data-slot="markdown-body"]');
      await expect(body).toHaveCSS("font-size", "14px");
      await expect(body).toHaveCSS("line-height", "20px");
      await expect(body).toHaveCSS("row-gap", "8px");
      await expect(slot(body, "code")).toHaveCSS("border-radius", "10px");
      await expect(slot(body, "code").locator("pre")).toHaveCSS("font-size", "13px");
      await expect(slot(body, "code").locator("pre")).toHaveCSS("line-height", "20px");
    });
  }

  test("표본에 axe 위반이 없다", async ({ page }) => {
    await open(page);
    const results = await new AxeBuilder({ page })
      .include('[data-specimen="markdown-body.tsx"]')
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.passes.length).toBeGreaterThan(0);
    expect(results.violations).toEqual([]);
  });
});
