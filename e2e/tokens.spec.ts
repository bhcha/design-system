import { expect, test, type Page } from "@playwright/test";

/**
 * 토큰이 "선언"이 아니라 실제 렌더링 값으로 살아 있는지 실측한다.
 * 사람 눈이 아니라 computed style 이 판정한다.
 */
test("본문 기본 크기가 body 에 결박돼 16px 로 새지 않는다", async ({ page }) => {
  await page.goto("/");
  const computed = await page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return {
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      color: style.color,
      backgroundColor: style.backgroundColor,
    };
  });
  expect(computed.fontSize).toBe("16px"); // design.md {typography.body-md}
  expect(computed.lineHeight).toBe("24px");
  expect(computed.color).toBe("rgb(0, 0, 0)"); // design.md {colors.ink}
  expect(computed.backgroundColor).toBe("rgb(255, 255, 255)"); // {colors.canvas}
});

test("Inter(본문)가 실제로 적용된다", async ({ page }) => {
  await page.goto("/");
  const family = await page.evaluate(
    () => getComputedStyle(document.body).fontFamily,
  );
  expect(family).toContain("Inter");

  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(
      (font) => font.family.includes("Inter") && font.status === "loaded",
    );
  });
  expect(loaded).toBe(true);
});

test("Tailwind 기본 팔레트 유틸리티가 존재하지 않는다", async ({ page }) => {
  await page.goto("/");
  // 기본 팔레트를 비웠으므로 bg-red-500 은 어떤 선언도 만들지 않는다.
  const applied = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.className = "bg-red-500";
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  });
  expect(applied).toBe("rgba(0, 0, 0, 0)");
});

/**
 * 제목 서체 — 이슈 #46 · design.md 적용 차이 21.
 * computed font-family 는 후보 목록일 뿐이다. 글자를 실제로 그린 글꼴을 CDP 로 묻는다.
 */
async function renderedFonts(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    return fonts
      .map((font) => ({ family: font.familyName.split(" ")[0], custom: font.isCustomFont, glyphs: font.glyphCount }))
      .sort((a, b) => a.family.localeCompare(b.family));
  } finally {
    await cdp.detach();
  }
}

const MIXED = "Claude Code 연결 2026"; // 19자 = 영문 · 숫자 · 공백 17 + 한글 2
const LATIN = "Choose your AI 2026"; // 19자
const PRETENDARD_ONLY = [{ family: "Pretendard", custom: true, glyphs: 19 }];
const NUNITO_ONLY = [{ family: "Nunito", custom: true, glyphs: 19 }];
const NUNITO_THEN_PRETENDARD = [
  { family: "Nunito", custom: true, glyphs: 17 },
  { family: "Pretendard", custom: true, glyphs: 2 },
];

/** body 바로 아래(포털이 붙는 자리)에 언어 경계 표본을 심는다. */
async function plantHeadingProbe(page: Page) {
  await page.evaluate(
    ([mixed, latin]) => {
      const heading = "font-heading text-2xl font-semibold";
      document.body.insertAdjacentHTML(
        "beforeend",
        `<div data-heading-probe>
          <p data-case="body" class="${heading}">${mixed}</p>
          <p data-case="3xl" class="font-heading text-3xl font-medium">${mixed}</p>
          <p data-case="4xl" class="font-heading text-4xl font-medium">${mixed}</p>
          <p data-case="ko-KR" lang="ko-KR" class="${heading}">${mixed}</p>
          <div lang="en"><div>
            <p data-case="en" class="${heading}">${latin}</p>
            <div lang="ko"><div><p data-case="ko-in-en" class="${heading}">${mixed}</p></div></div>
          </div></div>
          <div lang=""><p data-case="unknown" class="${heading}">${latin}</p></div>
        </div>`,
      );
    },
    [MIXED, LATIN],
  );
}
const probe = (name: string) => `[data-heading-probe] [data-case="${name}"]`;

test("한글 문서 — 제목의 영문 · 숫자 · 한글을 Pretendard 하나가 그린다", async ({ page }) => {
  await page.goto("/design");
  await plantHeadingProbe(page);
  await page.evaluate(() => document.fonts.ready);

  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  for (const selector of ['[data-testid="heading-font-ko"]', probe("body"), probe("ko-KR"), probe("ko-in-en")]) {
    await expect.poll(() => renderedFonts(page, selector), selector).toEqual(PRETENDARD_ONLY);
  }
  const family = await page.getByTestId("heading-font-ko").evaluate((node) => getComputedStyle(node).fontFamily);
  expect(family).toMatch(/^"Pretendard Variable",/);
  expect(family).not.toContain("Nunito");
});

test("영문 범위 — lang 이 한국어가 아닌 곳의 제목은 Nunito 가 그린다", async ({ page }) => {
  await page.goto("/design");
  await plantHeadingProbe(page);

  for (const selector of ['[data-testid="heading-font-en"]', probe("en"), probe("unknown")]) {
    await expect.poll(() => renderedFonts(page, selector), selector).toEqual(NUNITO_ONLY);
  }
});

test("문서 언어가 영어이거나 없으면 제목은 지금처럼 Nunito 가 먼저다", async ({ page }) => {
  await page.goto("/design");
  await plantHeadingProbe(page);

  for (const lang of ["en", null, "ko-KR"]) {
    await page.evaluate((value) => {
      if (value === null) document.documentElement.removeAttribute("lang");
      else document.documentElement.setAttribute("lang", value);
    }, lang);
    const expected = lang === "ko-KR" ? PRETENDARD_ONLY : NUNITO_THEN_PRETENDARD;
    await expect.poll(() => renderedFonts(page, probe("body")), `html lang=${lang}`).toEqual(expected);
    // 범위에 직접 단 lang 은 문서 언어와 무관하게 이긴다.
    await expect.poll(() => renderedFonts(page, probe("ko-in-en")), `html lang=${lang}`).toEqual(PRETENDARD_ONLY);
    await expect.poll(() => renderedFonts(page, probe("en")), `html lang=${lang}`).toEqual(NUNITO_ONLY);
  }
});

test("제목 줄 높이는 서체가 바뀌어도 design.md 값 그대로다", async ({ page }) => {
  await page.goto("/design");
  await plantHeadingProbe(page);

  for (const lang of ["ko", "en"]) {
    await page.evaluate((value) => document.documentElement.setAttribute("lang", value), lang);
    await page.evaluate(() => document.fonts.ready);
    const heights = await page.evaluate(() =>
      ["body", "3xl", "4xl"].map(
        (name) => document.querySelector(`[data-heading-probe] [data-case="${name}"]`)!.getBoundingClientRect().height,
      ),
    );
    expect(heights, lang).toEqual([32, 36, 40]); // heading-lg · display-lg · display-xl 의 행간
  }
});

test("포털로 열린 Drawer 의 제목도 문서 언어를 따른다", async ({ page }) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "작업 상세 열기" }).click();
  const title = page.locator('[data-slot="drawer-title"]');
  expect(await title.evaluate((node) => node.closest("[data-specimen]") === null)).toBe(true); // 표본 밖(포털)
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS("font-family", /^"Pretendard Variable",/);
  await page.evaluate(() => document.documentElement.setAttribute("lang", "en"));
  await expect(title).toHaveCSS("font-family", /^Nunito,/);
});
