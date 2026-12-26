import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { animationsSettled } from "./settled";

/**
 * 트리 보기(이슈 #102) — 카탈로그 #tree 의 두 표본과 앱 톤 화면의 작은 트리를 실제 조작으로 본다.
 * 활성 줄은 aria-activedescendant 가 가리키는 줄이다.
 */

const LIVE = "펼칠 때 읽기 · 더 보기 · 실패 · 비었음 · 줄 끝 동작";
const WIDE = "4만 줄 · compact 밀도";

const sample = (page: Page, state: string) =>
  page.locator(`[data-specimen="tree-view.tsx"][data-specimen-state="${state}"]`);

/** 느린 기계에서는 그려진 뒤에도 잠시 키가 듣지 않는다. 줄 높이를 잰 뒤까지 기다린다. */
async function open(page: Page, state: string) {
  await page.goto("/design");
  const tree = sample(page, state).getByRole("tree");
  await expect
    .poll(() => tree.evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))))
    .toBe(true);
  await tree.evaluate((node) => node.scrollIntoView({ block: "center" }));
  return tree;
}

const active = (tree: Locator) =>
  tree.evaluate((node) => {
    const id = node.getAttribute("aria-activedescendant");
    return (id && document.getElementById(id)?.querySelector("[id$=':l']")?.textContent) || null;
  });

const expectActive = (tree: Locator, name: string) => expect.poll(() => active(tree)).toBe(name);

/** 상자 맨 위에 걸친 줄의 이름. */
const topRow = (tree: Locator) =>
  tree.evaluate((node) => {
    const top = node.getBoundingClientRect().top + node.clientTop;
    const row = [...node.querySelectorAll('[role="treeitem"]')].find((item) => {
      const box = item.getBoundingClientRect();
      return box.top <= top + 1 && box.bottom > top + 1;
    });
    return row?.querySelector("[id$=':l']")?.textContent ?? null;
  });

test("4만 줄을 펼쳐도 보이는 만큼만 그리고, 끝까지 내려가면 마지막 줄이 보인다", async ({ page }) => {
  const tree = await open(page, WIDE);
  const items = tree.getByRole("treeitem");
  // 320px ÷ 32px = 10줄, 걸친 한 줄, 위아래 여유 여덟 줄씩, 멀리 있는 활성 줄 하나.
  await expect.poll(() => items.count()).toBeLessThanOrEqual(28);
  await tree.focus();
  await page.keyboard.press("End");
  await expectActive(tree, "t40.c1000");
  await expect(items.last()).toBeInViewport();
  expect(await items.count()).toBeLessThanOrEqual(28);
  await expect(items.last()).toHaveAttribute("aria-posinset", "1000");
  await expect(items.last()).toHaveAttribute("aria-setsize", "1000");
  await expect(items.last()).toHaveAttribute("aria-level", "2");
});

test("줄 높이는 기본 36 · compact 32 · 앱 톤 36 이고, 터치에서는 44 다", async ({ page, browser, baseURL }) => {
  const height = (tree: Locator) =>
    tree.getByRole("treeitem").first().evaluate((node) => node.getBoundingClientRect().height);
  expect(await height(await open(page, WIDE))).toBe(32);
  expect(await height(sample(page, LIVE).getByRole("tree"))).toBe(36);
  await page.goto("/design/tone-page");
  expect(await height(page.getByRole("tree", { name: "용어 계층" }))).toBe(36);

  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 }, baseURL });
  const touch = await context.newPage();
  const tree = await open(touch, WIDE);
  expect(await touch.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  expect(await height(tree)).toBe(44);
  await context.close();
});

test("화살표로 옮기고 펼치며, 펼침마다 한 번만 읽는다", async ({ page }) => {
  const tree = await open(page, LIVE);
  const loads = page.getByTestId("tree-load-count");
  await tree.focus();
  await expectActive(tree, "운영 창고");
  await page.keyboard.press("ArrowRight");
  await expectActive(tree, "public");
  await page.keyboard.press("ArrowRight");
  await expect(loads).toHaveText("1");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  const item = tree.getByRole("treeitem", { name: "public" });
  await expect(item).toHaveAttribute("aria-expanded", "true");
  await expect(tree.getByRole("treeitem", { name: "table_0001" })).toBeVisible();
  await expect(loads).toHaveText("1");
  await page.keyboard.press("ArrowRight");
  await expectActive(tree, "table_0001");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("tree-selected")).toHaveText("table_0001");
  await page.keyboard.press("ArrowLeft");
  await expectActive(tree, "public");
  await page.keyboard.press("ArrowLeft");
  await expect(item).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Home");
  await expectActive(tree, "운영 창고");
});

test("멀리 스크롤해도 포커스가 트리에 남고, 방향키를 누르면 활성 줄 곁으로 돌아온다", async ({ page }) => {
  const tree = await open(page, WIDE);
  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await expectActive(tree, "t1.c1");
  await tree.evaluate((node) => {
    node.scrollTop = 500_000;
  });
  await expect(tree.getByRole("treeitem", { name: "t16.c620", exact: true })).toBeVisible();
  await expect(tree).toBeFocused();
  await expectActive(tree, "t1.c1");
  await page.keyboard.press("ArrowDown");
  await expectActive(tree, "t1.c2");
  await expect(tree.getByRole("treeitem", { name: "t1.c2", exact: true })).toBeInViewport();
});

test("더 보기는 이어 읽고 첫 새 줄로 옮기며, 실패는 다시 시도하고, 빈 것은 비었음이다", async ({ page }) => {
  const tree = await open(page, LIVE);
  const loads = page.getByTestId("tree-load-count");
  await tree.focus();
  for (const key of ["ArrowDown", "ArrowDown", "ArrowRight"]) await page.keyboard.press(key);
  const failed = tree.getByRole("treeitem", { name: "읽지 못했습니다 다시 시도" });
  await expect(failed).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(loads).toHaveText("2");
  await expect(failed).toHaveCount(0);
  await expectActive(tree, "id");

  await tree.getByRole("treeitem", { name: "blank" }).locator('[data-slot="tree-view-toggle"]').click();
  await expect(tree.getByRole("treeitem", { name: "비었음" })).toHaveAttribute("aria-disabled", "true");

  await tree.getByRole("treeitem", { name: "public" }).locator('[data-slot="tree-view-toggle"]').click();
  await expect(tree.getByRole("treeitem", { name: "table_0001" })).toBeVisible();
  await tree.evaluate((node) => {
    node.scrollTop = 195 * 36;
  });
  const more = tree.getByRole("treeitem", { name: "더 보기" });
  await expect(more).toBeVisible();
  await more.click();
  await expectActive(tree, "table_0201");
  await expect(tree.getByRole("treeitem", { name: "table_0201" })).toHaveAttribute("aria-setsize", "-1");
});

test("위쪽에서 읽기가 끝나 줄이 끼어들어도 맨 위에 보이던 줄이 그대로다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.getByRole("treeitem", { name: "public" }).locator('[data-slot="tree-view-toggle"]').click();
  await expect(tree.getByRole("treeitem", { name: "table_0001" })).toBeVisible();
  // 첫 테이블을 펼치자마자 멀리 내려간다. 0.3초 뒤 위쪽에 컬럼 세 줄이 들어온다. 그 전에 재도록 한 번에 한다.
  const start = await tree.evaluate(async (node) => {
    const row = [...node.querySelectorAll('[role="treeitem"]')].find((item) => item.textContent?.startsWith("table_0001"))!;
    row.querySelector<HTMLElement>('[data-slot="tree-view-toggle"]')!.click();
    node.scrollTop = 100 * 36;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return node.scrollHeight;
  });
  const before = await topRow(tree);
  expect(before).toMatch(/^table_/);
  const height = () => tree.evaluate((node) => node.scrollHeight);
  await expect.poll(height).toBe(start + 2 * 36); // 읽는 중 한 줄이 컬럼 세 줄로 바뀐다.
  expect(await topRow(tree)).toBe(before);
});

test("위쪽이 접히거나 밀도 · 창 높이가 바뀌어도 맨 위 줄과 활성 줄을 지킨다", async ({ page }) => {
  const tree = await open(page, WIDE);
  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await expectActive(tree, "t1.c1");
  await tree.evaluate((node) => {
    node.scrollTop = 5000 * 32;
  });
  const top = "t5.c996";
  await expect.poll(() => topRow(tree)).toBe(top);

  // 밀도가 바뀌어 줄이 36px 이 된다.
  await tree.evaluate((node) => node.closest("[data-ui-density]")!.setAttribute("data-ui-density", "default"));
  await expect.poll(() => tree.evaluate((node) => node.scrollHeight)).toBe(40_040 * 36);
  await expect.poll(() => topRow(tree)).toBe(top);

  // 상자가 커지면 그만큼 더 그린다.
  await tree.evaluate((node) => {
    node.style.height = "640px";
  });
  await tree.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(tree.getByRole("treeitem", { name: "t6.c12", exact: true })).toBeInViewport();

  // 화면 밖의 활성 줄에서 접으면 먼저 그 줄로 돌아와 부모로 간다. 한 번 더 누르면 접힌다.
  await page.keyboard.press("ArrowLeft");
  await expectActive(tree, "테이블 1");
  await expect(tree.getByRole("treeitem", { name: "테이블 1", exact: true })).toBeInViewport();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => tree.evaluate((node) => node.scrollHeight)).toBe(39_040 * 36);
  await expect(tree.getByRole("treeitem", { name: "테이블 2", exact: true })).toBeInViewport();
});

test("올린 줄의 단추로 연 메뉴는 포인터가 떠나도 남고, 고르면 그 줄의 동작이 된다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.getByRole("treeitem", { name: "blank" }).hover();
  await tree.getByRole("button", { name: "blank 동작" }).click();
  const item = page.getByRole("menuitem", { name: "이름 복사" });
  await item.hover();
  await item.click();
  await expect(page.getByTestId("tree-last")).toHaveText("이름 복사 blank");
  await expect(page.getByTestId("tree-selected")).toHaveText("없음");
});

test("활성 줄에 동작이 없으면 Tab 은 올린 줄의 단추에 걸리지 않고 트리를 떠난다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.getByRole("treeitem", { name: "blank" }).locator('[data-slot="tree-view-toggle"]').click();
  const empty = tree.getByRole("treeitem", { name: "비었음" });
  await expect(empty).toBeVisible();
  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await expectActive(tree, "비었음");
  await tree.getByRole("treeitem", { name: "public" }).hover();
  await expect(tree.getByRole("button", { name: "public 동작" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(tree).not.toBeFocused();
  expect(await tree.evaluate((node) => node.contains(document.activeElement))).toBe(false);
});

test("강제 색상에서 고른 줄이 앞쪽 선으로 구분된다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const tree = await open(page, LIVE);
  await tree.getByRole("treeitem", { name: "public" }).click();
  await expect(tree.getByRole("treeitem", { name: "public" })).toHaveCSS("border-left-width", "4px");
  await expect(tree.getByRole("treeitem", { name: "broken" })).toHaveCSS("border-left-width", "0px");
});

test("글자를 치면 이름으로 찾고, 한글은 낱자로 찾는다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.focus();
  await page.keyboard.type("bl");
  await expectActive(tree, "blank");
  await page.waitForTimeout(600); // 친 글자를 잊을 때까지.
  await tree.dispatchEvent("keydown", { key: "ㅇ" });
  await expectActive(tree, "옛 창고");
});

test("Tab 은 활성 줄의 동작으로 가고, 메뉴를 닫으면 트리거로, Shift+Tab 은 트리로 돌아온다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Tab");
  const action = tree.getByRole("button", { name: "public 동작" });
  await expect(action).toBeFocused();
  await page.keyboard.press("Enter");
  const item = page.getByRole("menuitem", { name: "이름 복사" });
  await expect(item).toBeVisible();
  // 메뉴 안의 방향키가 트리를 움직이지 않는다.
  await page.keyboard.press("ArrowDown");
  await expectActive(tree, "public");
  await page.keyboard.press("Escape");
  await expect(action).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(tree).toBeFocused();
  await expect(page.getByTestId("tree-selected")).toHaveText("없음");
});

test("우클릭과 Shift+F10 으로 메뉴를 열고, 닫으면 포커스가 트리로 온다", async ({ page }) => {
  const tree = await open(page, LIVE);
  const menu = page.getByRole("menu", { name: "줄 메뉴" });
  await tree.getByRole("treeitem", { name: "broken" }).click({ button: "right" });
  await expect(menu).toBeVisible();
  await expect(page.getByTestId("tree-selected")).toHaveText("broken");
  await menu.getByRole("menuitem", { name: "미리보기" }).click();
  await expect(page.getByTestId("tree-last")).toHaveText("미리보기 broken");
  await expect(tree).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+F10");
  await expect(menu).toBeVisible();
  await expect(page.getByTestId("tree-selected")).toHaveText("blank");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(tree).toBeFocused();
});

test("키보드로 온 활성 줄에만 포커스 표시가 있고, axe 위반이 없다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.evaluate((node) => (node as HTMLElement).focus());
  await page.keyboard.press("ArrowDown");
  const row = tree.getByRole("treeitem", { name: "public" });
  await expect(row).toHaveCSS("outline-style", "solid");
  await expect(row).toHaveCSS("outline-width", "2px");
  await expect(tree.getByRole("treeitem", { name: "broken" })).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-selected", "true");
  const axe = await new AxeBuilder({ page }).include('[data-specimen="tree-view.tsx"]').analyze();
  expect(axe.violations).toEqual([]);

  for (const theme of ["", "?theme=light"]) {
    await page.goto(`/design/tone-page${theme}`);
    await expect(page.getByRole("tree", { name: "용어 계층" })).toBeVisible();
    const tone = await new AxeBuilder({ page }).include('[data-slot="tree-view"]').analyze();
    expect(tone.violations).toEqual([]);
  }
});

test("대화상자가 커지며 열려도 줄 높이를 옳게 재, 끝까지 가도 마지막 줄이 보인다", async ({ page }) => {
  await page.goto("/design/tone-page");
  await page.getByRole("button", { name: "컬럼 고르기" }).click();
  const tree = page.getByRole("dialog").getByRole("tree", { name: "컬럼 500개" });
  await expect(tree).toBeVisible();
  await animationsSettled(page);
  await tree.focus();
  await page.keyboard.press("End");
  const last = tree.getByRole("treeitem", { name: "column_500" });
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(last).toHaveAttribute("data-active", "true");
  await tree.evaluate((node) => {
    node.scrollTop = 250 * 36;
  });
  await expect(tree.getByRole("treeitem", { name: "column_251" })).toBeInViewport({ ratio: 1 });
});

test("줄이 낮아져도 끝 가까이에서 맨 위 줄을 지킨다", async ({ page }) => {
  const tree = await open(page, WIDE);
  const density = (value: string) =>
    tree.evaluate((node, next) => node.closest("[data-ui-density]")!.setAttribute("data-ui-density", next), value);
  await density("default");
  await expect.poll(() => tree.evaluate((node) => node.scrollHeight)).toBe(40_040 * 36);
  await tree.evaluate((node) => {
    node.scrollTop = 39_900 * 36;
  });
  const top = "t40.c861";
  await expect.poll(() => topRow(tree)).toBe(top);
  await density("compact");
  await expect.poll(() => tree.evaluate((node) => node.scrollHeight)).toBe(40_040 * 32);
  await expect.poll(() => topRow(tree)).toBe(top);
});

test("끝 가까이에서 위쪽이 접혀도 맨 위 줄을 지킨다", async ({ page }) => {
  const tree = await open(page, WIDE);
  await tree.focus();
  await expectActive(tree, "테이블 1");
  await tree.evaluate((node) => {
    node.scrollTop = 40_020 * 32;
  });
  await expect.poll(() => topRow(tree)).toBe("t40.c981");
  // 활성 줄은 화면 밖이어도 그려져 있다. 앱이 위쪽을 접은 것처럼 스크롤 없이 접는다.
  await tree.evaluate((node) => {
    const row = [...node.querySelectorAll('[role="treeitem"]')].find((item) => item.textContent === "테이블 1")!;
    row.querySelector<HTMLElement>('[data-slot="tree-view-toggle"]')!.click();
  });
  await expect.poll(() => tree.evaluate((node) => node.scrollHeight)).toBe(39_040 * 32);
  await expect.poll(() => topRow(tree)).toBe("t40.c981");
});

test("가려진 동안 위쪽에 줄이 끼어들어도 다시 보이면 맨 위 줄이 그대로다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.getByRole("treeitem", { name: "public" }).locator('[data-slot="tree-view-toggle"]').click();
  await expect(tree.getByRole("treeitem", { name: "table_0001" })).toBeVisible();
  // 첫 테이블을 펼치고 멀리 내려간 뒤, 0.3초 뒤에 올 컬럼보다 먼저 가린다. 늦지 않게 한 번에 한다.
  const grown = await tree.evaluate(async (node) => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const row = [...node.querySelectorAll('[role="treeitem"]')].find((item) => item.textContent?.startsWith("table_0001"))!;
    row.querySelector<HTMLElement>('[data-slot="tree-view-toggle"]')!.click();
    await frame();
    node.scrollTop = 100 * 36;
    await frame();
    await frame();
    const start = node.scrollHeight;
    node.parentElement!.style.display = "none";
    await new Promise((done) => setTimeout(done, 600));
    node.parentElement!.style.display = "";
    return node.scrollHeight - start;
  });
  expect(grown).toBe(2 * 36); // 읽는 중 한 줄이 가려진 사이에 컬럼 세 줄로 바뀌었다.
  // 운영 창고 · public · table_0001 · 읽는 중 다음이 table_0002 이므로, 100번째 줄은 table_0098 이다.
  await expect.poll(() => topRow(tree)).toBe("table_0098");
});

test("줄 끝 메뉴로 그 줄을 지우면 포커스가 트리로 온다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.focus();
  for (const key of ["ArrowDown", "ArrowDown", "Tab", "Enter"]) await page.keyboard.press(key);
  const remove = page.getByRole("menuitem", { name: "지우기" });
  await expect(remove).toBeVisible();
  await remove.press("Enter");
  await expect(tree.getByRole("treeitem", { name: "broken" })).toHaveCount(0);
  await expect(tree).toBeFocused();
  await expectActive(tree, "운영 창고");
  await page.keyboard.press("ArrowDown");
  await expectActive(tree, "public");
});

test("고른 줄이 화면 밖일 때 Tab 으로 들어오면 그 줄을 보인다", async ({ page }) => {
  const tree = await open(page, WIDE);
  await tree.getByRole("treeitem", { name: "t1.c2", exact: true }).click();
  await tree.evaluate((node) => {
    (node as HTMLElement).blur();
    node.scrollTop = 500_000;
  });
  await expect(tree.getByRole("treeitem", { name: "t16.c620", exact: true })).toBeVisible();
  // 앞의 표본에서 Tab 한 것과 같다.
  await tree.evaluate((node) => {
    const before = document.createElement("button");
    before.textContent = "앞";
    node.before(before);
    before.focus();
  });
  await page.keyboard.press("Tab");
  await expect(tree).toBeFocused();
  await expect(tree.getByRole("treeitem", { name: "t1.c2", exact: true })).toBeInViewport({ ratio: 1 });
});

test("터치로 줄 오른쪽 끝을 처음 누르면 고르고, 보인 단추는 다음 누름에서만 눌린다", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 }, baseURL });
  const page = await context.newPage();
  const tree = await open(page, LIVE);
  const selected = page.getByTestId("tree-selected");
  const row = tree.getByRole("treeitem", { name: "public" });
  const action = tree.getByRole("button", { name: "public 동작" });
  await expect(action).toHaveCount(0);
  const box = (await row.boundingBox())!;
  const point = [box.x + box.width - 24, box.y + box.height / 2] as const;
  await page.touchscreen.tap(...point);
  await expect(selected).toHaveText("public");
  await expect(action).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.touchscreen.tap(...point);
  await expect(page.getByRole("menuitem", { name: "이름 복사" })).toBeVisible();
  await context.close();
});

test("줄 단추에서 Tab 하면 올린 다른 줄의 단추에 걸리지 않고 트리를 떠난다", async ({ page }) => {
  const tree = await open(page, LIVE);
  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Tab");
  await expect(tree.getByRole("button", { name: "public 동작" })).toBeFocused();
  await tree.getByRole("treeitem", { name: "blank" }).hover();
  await expect(tree.getByRole("button", { name: "blank 동작" })).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await tree.evaluate((node) => node.contains(document.activeElement))).toBe(false);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
});

test("흐린 줄에 마우스를 올리면 이름이 본문 색이 된다", async ({ page }) => {
  const tree = await open(page, LIVE);
  const row = tree.getByRole("treeitem", { name: "옛 창고" });
  const plain = await tree
    .getByRole("treeitem", { name: "운영 창고" })
    .evaluate((node) => getComputedStyle(node).color);
  await expect(row).not.toHaveCSS("color", plain);
  await row.hover();
  await expect(row).toHaveCSS("color", plain);
});
