import { expect, test, type Page } from "@playwright/test";

/**
 * 카드 안 설정 묶음(이슈 #82) — Card > ItemGroup > Item · ItemSeparator 를 className 없이 조립한 표본을 잰다.
 * 표본에 없는 조립은 표본의 DOM 을 고쳐 잰다.
 */

const PAGE = "/design/tone-page";
const LIGHT = "/design/tone-page?theme=light";

const measure = (page: Page) =>
  page.getByTestId("settings").evaluate((card) => {
    const group = card.querySelector('[data-slot="item-group"]')!;
    const height = (node: Element) => node.getBoundingClientRect().height;
    const sum = (selector: string) => [...group.querySelectorAll(selector)].reduce((total, node) => total + height(node), 0);
    const separator = group.querySelector('[data-slot="item-separator"]');
    const style = getComputedStyle(card);
    return {
      padding: [style.paddingTop, style.paddingBottom].join(" "),
      gap: getComputedStyle(group).rowGap,
      margin: separator ? [getComputedStyle(separator).marginTop, getComputedStyle(separator).marginBottom].join(" ") : null,
      line: separator ? height(separator) : null,
      // 카드 높이에서 행과 선을 뺀 나머지
      rest: height(card) - sum('[data-slot="item"]') - sum('[data-slot="item-separator"]'),
    };
  });

const change = (page: Page, edit: (card: HTMLElement) => void) => page.getByTestId("settings").evaluate(edit);

const DIVIDED = { padding: "0px 0px", gap: "0px", margin: "0px 0px", line: 1, rest: 0 };

for (const url of [PAGE, LIGHT]) {
  test(`${url} — 카드 높이는 행 높이의 합 + 선 1px 이다`, async ({ page }) => {
    await page.goto(url);
    await expect(page.getByTestId("settings").locator('[data-slot="select-trigger"][data-size="sm"]')).toHaveCount(1);
    await expect(page.getByTestId("settings").locator('[data-slot="item"]')).toHaveCount(2);
    const actual = await measure(page);
    expect(actual).toEqual({ ...DIVIDED, rest: expect.closeTo(0, 1) });
  });
}

for (const [size, gap] of [["sm", "10px"], ["xs", "8px"]] as const) {
  test(`${size} Item 도 구분선이 있으면 붙어 쌓이고, 없으면 간격이 ${gap} 다`, async ({ page }) => {
    await page.goto(PAGE);
    await page.getByTestId("settings").evaluate((card, value) => {
      for (const item of card.querySelectorAll<HTMLElement>('[data-slot="item"]')) item.dataset.size = value;
    }, size);
    expect((await measure(page)).gap).toBe("0px");
    await change(page, (card) => card.querySelector('[data-slot="item-separator"]')!.remove());
    expect((await measure(page)).gap).toBe(gap);
  });
}

test("구분선이 없으면 묶음 간격 16 · 카드 여백 16 이고, 행 안의 작은 Select 는 간격을 바꾸지 않는다", async ({ page }) => {
  await page.goto(PAGE);
  await change(page, (card) => card.querySelector('[data-slot="item-separator"]')!.remove());
  await expect(page.getByTestId("settings").locator('[data-slot="select-trigger"][data-size="sm"]')).toHaveCount(1);
  expect(await measure(page)).toMatchObject({ padding: "16px 16px", gap: "16px" });
});

test("카드에 다른 자식이 있으면 카드 여백은 그대로이고 묶음은 붙어 쌓인다", async ({ page }) => {
  await page.goto(PAGE);
  await change(page, (card) => {
    const header = document.createElement("div");
    header.dataset.slot = "card-header";
    header.textContent = "내보내기";
    card.prepend(header);
  });
  expect(await measure(page)).toMatchObject({ padding: "16px 16px", gap: "0px", margin: "0px 0px" });
  await expect(page.getByTestId("settings")).toHaveCSS("row-gap", "16px");
});

test("묶음 밖의 ItemSeparator 는 위아래 8 그대로다", async ({ page }) => {
  await page.goto(PAGE);
  const margin = await page.getByTestId("settings").evaluate((card) => {
    const separator = card.querySelector('[data-slot="item-separator"]')!;
    card.append(separator);
    const style = getComputedStyle(separator);
    return [style.marginTop, style.marginBottom];
  });
  expect(margin).toEqual(["8px", "8px"]);
});
