import { expect, test } from "@playwright/test";

/** 앱 톤 화면(tone.html) — Next 없는 빌드 산출물(dist)에서 서체 파일이 실리고 톤의 값이 걸리는지 본다. */

/** 톤에서만 받는 서체 파일 — Geist 와 Pretendard 의 굵기별 파일. */
const TONE_FONT = /geist.*woff2|pretendard-[a-z]+\.subset.*woff2/i;

test("Geist 와 Pretendard App 을 자기 주소에서 받아 그린다", async ({ page }) => {
  const fonts: { url: string; status: number }[] = [];
  const failed: string[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "font") fonts.push({ url: response.url(), status: response.status() });
  });
  page.on("requestfailed", (request) => failed.push(request.url()));
  await page.goto("/tone.html");

  const heading = page.getByRole("heading", { level: 1 });
  expect(await heading.evaluate((node) => getComputedStyle(node).fontFamily)).toMatch(
    /^"?Geist Variable"?, "?Pretendard App"?, /,
  );
  const loaded = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((face) => face.status === "loaded")
        .map((face) => face.family.replaceAll('"', ""));
    });
  await expect.poll(loaded).toContain("Geist Variable");
  await expect.poll(loaded).toContain("Pretendard App");

  const origin = new URL(page.url()).origin;
  const toneFonts = fonts.filter(({ url }) => TONE_FONT.test(url));
  expect(toneFonts.some(({ url }) => /geist/i.test(url))).toBe(true);
  expect(toneFonts.some(({ url }) => /pretendard/i.test(url))).toBe(true);
  expect(fonts.filter(({ url, status }) => status !== 200 || !url.startsWith(origin))).toEqual([]);
  expect(failed).toEqual([]);
});

test("톤의 값이 화면과 포털에 걸린다", async ({ page }) => {
  await page.goto("/tone.html");
  await expect(page.locator("html")).toHaveAttribute("data-ui-tone", "app");
  await expect(page.locator('[data-slot="tone"]')).toHaveAttribute("data-ui-tone", "app");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(23, 23, 23)");
  const button = page.getByRole("button", { name: "만들기" });
  // 어두운 화면의 주 단추 면 — 전경 85%. 반투명이라 같은 식의 계산값과 견준다.
  const primaryFace = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "color-mix(in oklab, var(--foreground) 85%, transparent)";
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });
  await expect(button).toHaveCSS("background-color", primaryFace);
  await expect(button).toHaveCSS("font-size", "14px");
  await expect(button).toHaveCSS("height", "36px");
  await expect(button).toHaveCSS("border-radius", "10px");
  await button.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("background-color", "rgb(38, 38, 38)");
  await expect(dialog.locator('[data-slot="dialog-footer"]')).toHaveCSS("border-top-width", "0px");
});

for (const path of ["/index.html", "/canvas.html", "/guarantee.html"]) {
  test(`${path} 에는 톤이 걸리지 않고 톤의 서체를 받지 않는다`, async ({ page }) => {
    const urls: string[] = [];
    page.on("request", (request) => urls.push(request.url()));
    await page.goto(path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("[data-ui-tone]")).toHaveCount(0);
    await expect(page.getByRole("button").first()).toBeVisible();
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--radius-control")),
    ).toBe("8px");
    expect(urls.filter((url) => TONE_FONT.test(url))).toEqual([]);
  });
}

test("카드 안의 테두리 없는 메모가 글에 맞춰 자라고 포커스가 보인다", async ({ page }) => {
  await page.goto("/tone.html");
  const memo = page.getByRole("textbox", { name: "메모" });
  await expect(memo).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  const height = () => memo.evaluate((node) => node.getBoundingClientRect().height);
  const one = await height();
  await memo.fill("줄\n".repeat(5));
  await expect.poll(height).toBe(one + 100);
  await expect(memo).toHaveCSS("outline-width", "2px");
});

test("내용을 보이는 버튼은 보통 굵기이고 높이와 글자 크기는 작은 버튼 그대로다", async ({ page }) => {
  await page.goto("/tone.html");
  const content = page.getByRole("button", { name: "봄 소개 영상 초안의 첫 줄" });
  await expect(content).toHaveCSS("font-weight", "400");
  await expect(content).toHaveCSS("font-size", "14px");
  await expect(content).toHaveCSS("height", "28px");
  await expect(page.getByRole("button", { name: "만들기" })).toHaveCSS("font-weight", "500");
});

test("폭 520 창에서 말풍선이 창 안에 들고 꼬리가 버튼을 가리킨다", async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 800 });
  await page.goto("/tone.html");
  const button = page.getByRole("button", { name: "내보내기" });
  await button.click();
  const popup = page.locator('[data-slot="popover-content"]');
  await expect(popup.getByRole("button", { name: "설정하기" })).toBeVisible();
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  const target = (await button.boundingBox())!;
  await expect
    .poll(async () => {
      const tail = await box('[data-slot="popover-arrow"]');
      const center = tail.x + tail.width / 2;
      return center > target.x && center < target.x + target.width;
    })
    .toBe(true);
  const face = await box('[data-slot="popover-content"]');
  expect(face.x).toBeGreaterThanOrEqual(0);
  expect(face.x + face.width).toBeLessThanOrEqual(520);
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(button).toBeFocused();
});
