import { expect, test, type Locator } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/design#content-patterns", { waitUntil: "networkidle" });
});

test("강조 안내를 키보드로 펼치고 교정 기호와 인용 출처를 확인한다", async ({ page }) => {
  const intro = page.locator('[data-example="feature-intro"]');
  const trigger = intro.getByRole("button");
  const detail = intro.getByText(/월요일은 쉽니다/);
  await expect(detail).toBeHidden();
  await trigger.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(detail).toBeVisible();
  await trigger.press("Space");
  await expect(detail).toBeHidden();
  await expect(trigger).toBeFocused();

  const edits = page.locator('[data-example="inline-edits"]');
  for (const tag of ["mark", "del", "ins", "s", "u", "strong", "em", "small"]) {
    await expect(edits.locator(tag)).toBeVisible();
  }
  const quote = page.locator('[data-example="plain-quote"] figure[data-variant="plain"]');
  await expect(quote.locator("blockquote")).toBeVisible();
  await expect(quote.locator("figcaption cite")).toHaveText("섬의 하루");
});

test("카드 표지는 끝까지 채우고 가로 그림과 카드 묶음은 좁은 폭에서 위아래로 접힌다", async ({ page }) => {
  const cover = page.locator('[data-example="cover-card"]');
  const side = page.locator('[data-example="side-card"]');
  const joined = page.locator('[data-example="joined-cards"]');
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const wide = width === 1280;
    const card = (await cover.boundingBox())!;
    const image = (await cover.locator('[data-slot="card-media"]').boundingBox())!;
    expect(image).toMatchObject({ x: card.x, y: card.y, width: card.width });
    const media = (await side.locator('[data-slot="card-media"]').boundingBox())!;
    const title = (await side.getByRole("heading").boundingBox())!;
    const gap = wide ? title.x - (media.x + media.width) : title.y - (media.y + media.height);
    expect(gap).toBeCloseTo(16, 0);
    const articles = joined.getByRole("article");
    await expect(articles).toHaveCount(3);
    await expect(articles.first()).toHaveCSS("border-right-width", wide ? "1px" : "0px");
    await expect(articles.first()).toHaveCSS("border-bottom-width", wide ? "0px" : "1px");
    await expect(articles.last()).toHaveCSS("border-right-width", "0px");
    await expect(articles.last()).toHaveCSS("border-bottom-width", "0px");
    const boxes = await articles.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
    for (let i = 1; i < boxes.length; i++) {
      expect(wide ? boxes[i].left : boxes[i].top).toBeCloseTo(wide ? boxes[i - 1].right : boxes[i - 1].bottom);
    }
  }
});

function checkMasonry(grid: Locator, columns: number) {
  return expect.poll(() => grid.evaluate((node, count) => {
    const bounds = node.getBoundingClientRect();
    const cells = Array.from(node.children, (item) => item.getBoundingClientRect());
    const lefts = [...new Set(cells.map((item) => item.left))].sort((a, b) => a - b);
    if (lefts.length !== count) return false;
    const tops = lefts.map(() => bounds.top);
    for (const cell of cells) {
      const top = Math.min(...tops);
      const column = tops.indexOf(top);
      if (cell.left !== lefts[column] || Math.abs(cell.top - top) > 1) return false;
      tops[column] = cell.bottom + 16;
    }
    return Math.abs(Math.max(...tops) - 16 - bounds.bottom) < 1;
  }, columns)).toBe(true);
}

test("높이와 너비가 바뀌어도 카드 순서를 보존하며 짧은 열부터 채운다", async ({ page }) => {
  const grid = page.locator('[data-example="masonry"] [data-slot="masonry-grid"]');
  const headings = grid.getByRole("heading");
  const order = await headings.allTextContents();
  expect(order).toHaveLength(6);
  await checkMasonry(grid, 3);
  await grid.locator('[data-slot="card-content"]').nth(1).evaluate((el) => {
    el.append("새로운 촬영 기록을 추가합니다. ".repeat(12));
  });
  await checkMasonry(grid, 3);
  await page.setViewportSize({ width: 320, height: 800 });
  await checkMasonry(grid, 1);
  await page.setViewportSize({ width: 1280, height: 800 });
  await checkMasonry(grid, 3);
  await expect(headings).toHaveText(order);
});

test("작은 화면에서도 선택한 뒤에만 영상을 열고 닫으면 재생을 끝내고 초점을 돌린다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const preview = page.locator('[data-example="video-preview"]');
  const trigger = preview.getByRole("button");
  const dialog = page.getByRole("dialog", { name: "전시 영상 미리 보기" });
  await expect(preview.locator("video, iframe")).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  await trigger.press("Enter");
  const video = dialog.locator("video");
  await expect(video).toHaveAttribute("src", "/design-samples/sample-clip.webm");
  await dialog.getByRole("button", { name: "재생", exact: true }).click();
  await expect(video).toHaveJSProperty("paused", false);
  expect(await dialog.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
