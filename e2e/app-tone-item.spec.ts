import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 앱 톤의 설정 행(design.md 적용 차이 22) — Card 안에 있는 기본 크기 Item 의 간격과 글자.
 * 기대값은 손으로 적은 톤의 값이다. 표본에 없는 줄(누르는 줄 · 다른 크기 · 카드 밖)은 표본의 줄을 복제해 잰다.
 */

const PAGE = "/design/tone-page";

const row = (page: Page, title: string) =>
  page
    .getByTestId("rows")
    .locator('[data-slot="item"]')
    .filter({ has: page.locator('[data-slot="item-title"]').getByText(title, { exact: true }) });

const slot = (item: Locator, name: string) => item.locator(`[data-slot="item-${name}"]`);

/** 줄 하나의 계산값과 조각 사이의 거리. 없는 조각은 null 이다. */
const measure = (item: Locator) =>
  item.evaluate((node) => {
    const part = (name: string) => node.querySelector(`[data-slot="item-${name}"]`);
    const box = node.getBoundingClientRect();
    const [media, content, title, description, actions] = ["media", "content", "title", "description", "actions"].map(part);
    const style = getComputedStyle(node);
    return {
      height: box.height,
      minHeight: style.minHeight,
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].join(" "),
      border: style.borderWidth,
      columnGap: style.columnGap,
      titleSize: title ? getComputedStyle(title).fontSize : null,
      clamp: description ? getComputedStyle(description).webkitLineClamp : null,
      mediaMargin: media ? getComputedStyle(media).marginRight : null,
      titleLeft: title ? title.getBoundingClientRect().left - box.left : null,
      actionsRight: actions ? box.right - actions.getBoundingClientRect().right : null,
      contentToActions: content && actions ? actions.getBoundingClientRect().left - content.getBoundingClientRect().right : null,
      mediaToContent: media && content ? content.getBoundingClientRect().left - media.getBoundingClientRect().right : null,
    };
  });

/** 바꾸기 전부터 앱 톤의 기본 크기 줄이 갖던 값. */
const UNCHANGED = {
  minHeight: "46px",
  padding: "9px 15px 9px 15px",
  columnGap: "10px",
  titleSize: "13px",
  clamp: "2",
};

/** "언어" 줄을 다른 태그 · 크기 · 자리로 복제한다. 아이콘 자리도 넣어 여백을 함께 잰다. label 은 RadioCard 처럼 감싼다. */
const cloneRow = (page: Page, options: { tag: "div" | "span" | "a" | "button"; size?: string; outside?: boolean; label?: boolean }) =>
  row(page, "언어").evaluate((source, { tag, size, outside, label }) => {
    const copy = document.createElement(tag);
    for (const { name, value } of source.attributes) copy.setAttribute(name, value);
    copy.innerHTML = source.innerHTML;
    if (size) copy.dataset.size = size;
    copy.dataset.testid = "copy";
    const media = document.querySelector('[data-testid="rows"] [data-slot="item-media"]');
    if (!media) throw new Error("아이콘이 있는 줄이 표본에 없다");
    copy.prepend(media.cloneNode(true));
    const card = source.closest('[data-slot="card"]');
    const wrapper = document.createElement("label");
    wrapper.className = "block cursor-pointer";
    if (label) wrapper.append(copy);
    (outside ? card?.parentElement : card)?.append(label ? wrapper : copy);
  }, options);

test("여백은 위아래 10 · 왼쪽 14 · 오른쪽 10 이고, 높이는 제목만 52 · 한 줄 설명 56 이다", async ({ page }) => {
  await page.goto(PAGE);
  const language = await measure(row(page, "언어"));
  expect(language).toMatchObject({ height: 56, padding: "9px 9px 9px 13px", border: "1px" });
  expect(language.titleLeft).toBeCloseTo(14, 1);
  expect(language.actionsRight).toBeCloseTo(10, 1);

  await expect(slot(row(page, "저장 위치"), "description")).toHaveCount(0);
  expect(await measure(row(page, "저장 위치"))).toMatchObject({ height: 52, minHeight: "52px" });
});

test("제목은 14/20 굵기 500 이고 설명은 12/16 이다", async ({ page }) => {
  await page.goto(PAGE);
  const title = slot(row(page, "언어"), "title");
  await expect(title).toHaveCSS("font-size", "14px");
  await expect(title).toHaveCSS("line-height", "20px");
  await expect(title).toHaveCSS("font-weight", "500");
  const description = slot(row(page, "언어"), "description");
  await expect(description).toHaveCSS("font-size", "12px");
  await expect(description).toHaveCSS("line-height", "16px");
});

test("내용과 동작 사이는 20 이고 아이콘과 내용 사이는 10 이다", async ({ page }) => {
  await page.goto(PAGE);
  for (const title of ["언어", "저장 위치", "그림"]) {
    expect((await measure(row(page, title))).contentToActions, title).toBeCloseTo(20, 1);
  }
  expect((await measure(row(page, "저장 위치"))).mediaToContent).toBeCloseTo(10, 1);
});

for (const width of [1280, 390]) {
  test(`폭 ${width} 에서 긴 설명을 자르지 않고 카드를 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    const description = slot(row(page, "그림"), "description");
    await expect(description).toHaveCSS("-webkit-line-clamp", "none");
    await expect(description).toHaveCSS("overflow", "visible");
    const { height, scrollHeight } = await description.evaluate((node) => ({
      height: node.getBoundingClientRect().height,
      scrollHeight: node.scrollHeight,
    }));
    expect(height).toBeGreaterThan(32);
    expect(height).toBe(scrollHeight);
    const card = await page.getByTestId("rows").evaluate((node) => ({ scroll: node.scrollWidth, client: node.clientWidth }));
    expect(card.scroll).toBeLessThanOrEqual(card.client);
  });
}

for (const tag of ["button", "a"] as const) {
  test(`카드 안에서 ${tag} 로 그린 누르는 줄은 바뀌지 않는다`, async ({ page }) => {
    await page.goto(PAGE);
    await cloneRow(page, { tag });
    expect(await measure(page.getByTestId("copy"))).toMatchObject({ ...UNCHANGED, mediaMargin: "0px" });
  });
}

for (const tag of ["span", "div"] as const) {
  test(`카드 안에서 label 로 감싼 ${tag} 줄은 바뀌지 않는다`, async ({ page }) => {
    await page.goto(PAGE);
    await cloneRow(page, { tag, label: true });
    await expect(page.locator('[data-slot="card"] > label > [data-testid="copy"][data-size="default"]')).toHaveCount(1);
    expect(await measure(page.getByTestId("copy"))).toMatchObject({ ...UNCHANGED, mediaMargin: "0px" });
  });
}

test("카드 밖의 줄은 바뀌지 않는다", async ({ page }) => {
  await page.goto(PAGE);
  await cloneRow(page, { tag: "div" });
  // 같은 복제본이 카드 안에서는 새 값을 받는다. 아래의 비교가 복제 방법 때문에 통과하지 않게 한다.
  expect(await measure(page.getByTestId("copy"))).toMatchObject({ minHeight: "52px", titleSize: "14px", mediaMargin: "-10px" });
  await page.getByTestId("copy").evaluate((node) => node.remove());

  await cloneRow(page, { tag: "div", outside: true });
  expect(await measure(page.getByTestId("copy"))).toMatchObject({ ...UNCHANGED, mediaMargin: "0px" });
});

test("카드 안이라도 다른 크기 줄의 제목 · 설명 · 아이콘은 바뀌지 않는다", async ({ page }) => {
  await page.goto(PAGE);
  // 줄 자신의 class 는 크기마다 달라 단위 시험이 고정한다. 여기서는 data-size 로 갈리는 조각만 본다.
  for (const size of ["sm", "xs"]) {
    await cloneRow(page, { tag: "div", size });
    const copy = page.getByTestId("copy");
    expect(await measure(copy), size).toMatchObject({ titleSize: "13px", clamp: "2", mediaMargin: "0px" });
    await copy.evaluate((node) => node.remove());
  }
});

test("기본 톤의 기본 크기 줄은 카드 안에서도 그대로다", async ({ page }) => {
  await page.goto("/design");
  const item = page.locator('[data-slot="item"][data-size="default"]').filter({ hasText: "디자인 팀" });
  const expected = { minHeight: "auto", padding: "10px 12px 10px 12px", columnGap: "10px", titleSize: "14px", clamp: "2" };
  expect(await measure(item)).toMatchObject(expected);

  await item.evaluate((node) => {
    const card = document.createElement("div");
    card.dataset.slot = "card";
    // 진짜 Card 처럼 세로 flex 다. min-height: auto 는 flex 자식일 때만 auto 로 읽힌다.
    card.className = "flex flex-col";
    node.replaceWith(card);
    card.append(node);
  });
  await expect(page.locator('[data-slot="card"] > [data-slot="item"]').filter({ hasText: "디자인 팀" })).toHaveCount(1);
  expect(await measure(item)).toMatchObject(expected);
});

test("밝은 화면도 같은 치수다", async ({ page }) => {
  await page.goto(`${PAGE}?theme=light`);
  expect(await measure(row(page, "저장 위치"))).toMatchObject({ height: 52, titleSize: "14px" });
  expect(await measure(row(page, "언어"))).toMatchObject({ height: 56, titleSize: "14px" });
});
