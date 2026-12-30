import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { denseContext, expectRingOnBand, labelLayout } from "./focus-ring";
import { renderedFonts } from "./rendered-fonts";

/**
 * 앱 톤(design.md 적용 차이 22) — 표본 화면은 /design/tone-page 이고 카탈로그(/design)는 기본 톤이다.
 * 기대값은 손으로 적은 톤의 값이다.
 */

const PAGE = "/design/tone-page";
const LIGHT = "/design/tone-page?theme=light";

/** 문서 뿌리에서 읽은 토큰 값. */
const rootToken = (page: Page, name: string) =>
  page.evaluate((token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(), name);

/** 어두운 화면의 주 단추 면 — 전경 85%. 반투명이라 같은 식의 계산값과 견준다. */
const primaryFace = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "color-mix(in oklab, var(--foreground) 85%, transparent)";
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });

test("표본 화면은 문서 전체가 톤이고, 카탈로그로 가면 돌아온다", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));

  await page.goto(PAGE);
  expect(await rootToken(page, "--text-sm")).toBe("13px");
  expect(await rootToken(page, "--spacing")).toBe("4px");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(23, 23, 23)");
  await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("background-color", await primaryFace(page));
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-weight", "450");
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-tone");

  await page.getByRole("link", { name: "카탈로그로 돌아가기" }).click();
  await expect(page).toHaveURL("/design");
  await expect.poll(() => rootToken(page, "--text-sm")).toBe("14px");
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-tone");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");

  await page.goBack();
  await expect(page).toHaveURL(PAGE);
  await expect.poll(() => rootToken(page, "--text-sm")).toBe("13px");
  expect(problems).toEqual([]);
});

test("밝은 화면은 밝은 값을 받는다", async ({ page }) => {
  await page.goto(LIGHT);
  expect(await rootToken(page, "--text-sm")).toBe("13px");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("background-color", "rgb(47, 47, 47)");
});

test.describe("JS 를 끈 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("서버 HTML 만으로 톤이 걸린다", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("background-color", await primaryFace(page));
    await expect(page.getByRole("button", { name: "대화상자 열기" })).toHaveCSS("border-radius", "10px");
  });
});

test("영문은 Geist, 한글은 Pretendard App 으로 그린다. 기본 톤 화면은 두 글꼴을 받지 않는다", async ({ page }) => {
  const loaded = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family.replaceAll('"', ""));
    });
  await page.goto(PAGE);
  const family = await page.getByRole("heading", { level: 1 }).evaluate((node) => getComputedStyle(node).fontFamily);
  // next/font 가 끼우는 Geist Fallback(Arial)에는 한글이 없어 한글은 그다음 Pretendard App 이 그린다.
  expect(family).toMatch(/^"?Geist"?, ("?Geist Fallback"?, )?"?Pretendard App"?, /);
  await expect.poll(loaded).toContain("Geist");
  await expect.poll(loaded).toContain("Pretendard App");

  await page.goto("/design");
  const names = await loaded();
  expect(names).toContain("Inter");
  expect(names).not.toContain("Geist");
  expect(names).not.toContain("Pretendard App");
});

test("제목은 언어 범위와 상관없이 Geist 와 Pretendard App 이 그린다", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  const families = await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<p data-lang-probe="문서" class="font-heading">가 A</p>
       <p data-lang-probe="ko-KR" lang="ko-KR" class="font-heading">가 A</p>
       <div lang="en"><p data-lang-probe="en" class="font-heading">A</p><p data-lang-probe="en 안의 ko" lang="ko" class="font-heading">가 A</p></div>`,
    );
    return [...document.querySelectorAll("[data-lang-probe]")].map((node) => getComputedStyle(node).fontFamily);
  });
  expect(families).toHaveLength(4);
  for (const family of families) expect(family).toMatch(/^"?Geist"?, ("?Geist Fallback"?, )?"?Pretendard App"?, /);
  // 후보 목록이 아니라 실제로 그린 글꼴 — 공백과 A 는 Geist, 한글은 Pretendard. 글꼴이 늦게 오므로 기다린다.
  for (const name of ["문서", "ko-KR", "en", "en 안의 ko"]) {
    const expected =
      name === "en"
        ? [{ family: "Geist", custom: true, glyphs: 1 }]
        : [
            { family: "Geist", custom: true, glyphs: 2 },
            { family: "Pretendard", custom: true, glyphs: 1 },
          ];
    await expect.poll(() => renderedFonts(page, `[data-lang-probe="${name}"]`), name).toEqual(expected);
  }
});

test("대화상자 · 메뉴 · 팝오버 · 선택 목록이 톤의 면 · 곡률 · 그림자를 쓴다", async ({ page }) => {
  await page.goto(PAGE);
  const surface = "rgb(38, 38, 38)";
  const small = /rgba\(0, 0, 0, 0\.4\) 0px 4px 12px 0px/;
  const cases = [
    { open: page.getByRole("button", { name: "메뉴 열기" }), slot: "dropdown-menu-content", radius: "14px", shadow: small },
    { open: page.getByRole("button", { name: "팝오버 열기" }), slot: "popover-content", radius: "14px", shadow: small },
    { open: page.getByRole("combobox", { name: "저장할 곳" }), slot: "select-content", radius: "14px", shadow: small },
    {
      open: page.getByRole("button", { name: "대화상자 열기" }),
      slot: "dialog-content",
      radius: "14px",
      shadow: /rgba\(0, 0, 0, 0\.5\) 0px 16px 40px 0px/,
    },
  ];
  for (const { open, slot, radius, shadow } of cases) {
    await open.click();
    const popup = page.locator(`[data-slot="${slot}"]`);
    await expect(popup).toBeVisible();
    await expect(popup, slot).toHaveCSS("background-color", surface);
    await expect(popup, slot).toHaveCSS("border-radius", radius);
    await expect(popup, slot).toHaveCSS("box-shadow", shadow);
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
  }
});

for (const path of [PAGE, LIGHT]) {
  test(`내용을 보이는 단추는 굵기만 400 이고 크기와 상태 색은 기본과 같다 — ${path}`, async ({ page }) => {
    await page.goto(path);
    const look = (id: string) =>
      page.getByTestId(id).evaluate((node) => {
        const { fontSize, lineHeight, height, color, backgroundColor, outlineColor, outlineWidth, outlineOffset } = getComputedStyle(node);
        return { fontSize, lineHeight, height, color, backgroundColor, outlineColor, outlineWidth, outlineOffset };
      });
    const same = async (name: string, normal = "ghost-normal", medium = "ghost-medium", enter?: (id: string) => Promise<void>) => {
      const seen = [];
      for (const id of [medium, normal]) {
        await enter?.(id);
        // 색 전환이 끝난 뒤에 잰다.
        await page.getByTestId(id).evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
        seen.push(await look(id));
      }
      expect(seen[1], name).toEqual(seen[0]);
      return seen[1];
    };

    const normal = page.getByTestId("ghost-normal");
    await expect(normal).toHaveCSS("font-weight", "400");
    await expect(page.getByTestId("ghost-medium")).toHaveCSS("font-weight", "500");
    const rest = await same("기본");
    expect(rest).toMatchObject({ fontSize: "14px", lineHeight: "20px", height: "28px" });
    await same("비활성", "ghost-normal-disabled", "ghost-medium-disabled");
    const hover = await same("hover", undefined, undefined, (id) => page.getByTestId(id).hover());
    expect(hover.color).not.toBe(rest.color);
    await page.mouse.move(0, 0);
    // Tab 으로 두 단추를 차례로 지나며 포커스 표시를 견준다.
    await page.getByTestId("ghost-medium").focus();
    await page.keyboard.press("Shift+Tab");
    const focus = await same("포커스", undefined, undefined, async (id) => {
      await page.keyboard.press("Tab");
      await expect(page.getByTestId(id)).toBeFocused();
    });
    expect(focus.outlineWidth).toBe("2px");
    await same("열림", undefined, undefined, async (id) => {
      await page.keyboard.press("Escape");
      await page.getByTestId(id).click();
      await expect(page.getByTestId(id)).toHaveAttribute("aria-expanded", "true");
      await page.mouse.move(0, 0);
    });

    // 긴 글은 한 줄에서 끝을 줄이고 칸을 넘지 않는다.
    const { over, cut } = await normal.evaluate((node) => {
      const text = node.querySelector("span")!;
      return { over: node.getBoundingClientRect().right - node.parentElement!.getBoundingClientRect().right, cut: text.scrollWidth > text.clientWidth };
    });
    expect(over).toBeLessThanOrEqual(0.5);
    expect(cut).toBe(true);
  });
}

test("단추는 글자 14px · 좌우 12px · 높이 36 이고, 작은 단추는 좌우 10px · 높이 28 이다", async ({ page }) => {
  await page.goto(PAGE);
  const button = page.getByRole("button", { name: "계속", exact: true });
  await expect(button).toHaveCSS("font-size", "14px");
  await expect(button).toHaveCSS("line-height", "20px");
  await expect(button).toHaveCSS("padding-left", "12px");
  await expect(button).toHaveCSS("padding-right", "12px");
  await expect(button).toHaveCSS("height", "36px");
  const small = page.getByRole("button", { name: "작은 단추", exact: true });
  await expect(small).toHaveCSS("padding-left", "10px");
  await expect(small).toHaveCSS("height", "28px");
  const add = page.getByRole("button", { name: "추가" });
  await expect(add).toHaveCSS("padding-left", "8px");
  await expect(add.locator("svg")).toHaveCSS("opacity", "0.7");
});

test("ghost 단추는 쉬는 동안 흐리고, 올리면 진해진다. 비활성은 비활성 색이다", async ({ page }) => {
  await page.goto(PAGE);
  const token = (name: string) =>
    page.locator('[data-slot="tone"]').evaluate((node, color) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${color})`;
      node.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);
  const ghost = page.getByRole("button", { name: "건너뛰기" });
  await expect(ghost).toHaveCSS("color", await token("--muted-foreground"));
  await ghost.hover();
  await expect(ghost).toHaveCSS("color", await token("--foreground"));
  await expect(page.getByRole("button", { name: "쓸 수 없음" })).toHaveCSS("color", await token("--color-mute"));
});

for (const [name, url] of [["어두운", PAGE], ["밝은", LIGHT]] as const) {
  test(`${name} 화면 — 그림 첨부 타일 세 장이 패널 폭의 한 줄에 놓이고 삭제 면이 반전 면이다`, async ({ page }) => {
    await page.goto(url);
    const composer = page.getByTestId("composer-tiles");
    const tiles = composer.locator('[data-media-display="tile"]');
    await expect(tiles).toHaveCount(3);
    const boxes = await Promise.all((await tiles.all()).map(async (tile) => (await tile.boundingBox())!));
    for (const box of boxes) expect([box.width, box.height, box.y]).toEqual([64, 64, boxes[0].y]);
    await expect(composer.locator('[data-slot="chat-composer-attachment-preview"]').first()).toHaveCSS("border-radius", "10px");
    const token = (value: string) =>
      composer.evaluate((node, color) => {
        const probe = document.createElement("span");
        probe.style.color = `var(${color})`;
        node.append(probe);
        const computed = getComputedStyle(probe).color;
        probe.remove();
        return computed;
      }, value);
    const face = composer.locator('[data-slot="chat-composer-remove-face"]').first();
    await expect(face).toHaveCSS("background-color", await token("--primary"));
    await expect(face).toHaveCSS("border-top-color", await token("--background"));
    const remove = composer.getByRole("button", { name: "등대.png 첨부 삭제" });
    await remove.hover();
    await expect(remove).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
}

for (const [name, url] of [["어두운", PAGE], ["밝은", LIGHT]] as const) {
  test(`${name} 화면 — 이름 버튼 배치의 패널 폭에서 타일 세 장이 한 줄이고, 포커스 테두리 옆은 바탕색 띠다`, async ({ browser, baseURL }) => {
    const context = await denseContext(browser, baseURL);
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "networkidle" });
    const root = page.getByTestId("composer-tiles-label").locator('[data-slot="chat-composer"]');
    await root.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const layout = await labelLayout(root);
    expect(layout.root.width).toBe(308);
    expect(layout.tiles).toHaveLength(3);
    expect(new Set(layout.tiles.map((tile) => tile.top)).size).toBe(1);
    for (const tile of layout.tiles) expect(tile.right).toBeLessThan(layout.shell.right);
    expect(layout.submit.top).toBeGreaterThanOrEqual(layout.shell.bottom);
    expect(layout.submit.right).toBe(layout.root.right);

    const composer = page.getByTestId("composer-tiles");
    const removes = composer.locator('[data-slot="chat-composer-remove"]');
    await composer.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await expectRingOnBand(page, composer, composer.locator('[data-media-display="tile"]').first(), removes.first(), removes.nth(1));
    await context.close();
  });
}

test("한 줄 입력기는 높이 40 의 알약이고 안의 단추는 28 원이다", async ({ page }) => {
  await page.goto(PAGE);
  const composer = page.getByTestId("composer").locator('[data-slot="chat-composer"]');
  const shell = composer.locator('[data-slot="input-group"]');
  await expect(shell).toHaveCSS("height", "40px");
  await expect(shell).toHaveCSS("border-radius", "20px");
  for (const button of await composer.getByRole("button").all()) {
    const box = (await button.boundingBox())!;
    expect([box.width, box.height]).toEqual([28, 28]);
    expect(Number.parseFloat(await button.evaluate((node) => getComputedStyle(node).borderRadius))).toBeGreaterThanOrEqual(14);
  }
});

for (const [name, url] of [["어두운", PAGE], ["밝은", LIGHT]] as const) {
  test(`${name} 화면에서 꺼진 스위치의 트랙이 바탕과 3:1 이상이다`, async ({ page }) => {
    await page.goto(url);
    const track = page.getByRole("switch", { name: "자동 저장" }).locator('[data-slot="switch-track"]');
    // 반투명 색이라 바탕 위에 칠해 본 화소로 잰다.
    const ratio = await track.evaluate((node) => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d")!;
      const paint = (...colors: string[]) => {
        for (const color of colors) {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
          const c = value / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ground = getComputedStyle(document.body).backgroundColor;
      const values = [paint(ground), paint(ground, getComputedStyle(node).backgroundColor)].sort((a, b) => b - a);
      return (values[0] + 0.05) / (values[1] + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
}

test("알림이 톤의 글꼴 · 곡률 · 그림자를 쓴다", async ({ page }) => {
  await page.goto(PAGE);
  await page.getByRole("button", { name: "알림 띄우기" }).click();
  const toast = page.locator("[data-sonner-toast]");
  await expect(toast).toBeVisible();
  expect(await toast.evaluate((node) => getComputedStyle(node).fontFamily)).toMatch(/^"?Geist"?, /);
  await expect(toast).toHaveCSS("border-radius", "14px");
  await expect(toast).toHaveCSS("font-size", "14px");
  await expect(toast).toHaveCSS("background-color", "rgb(38, 38, 38)");
  await expect(toast).toHaveCSS("box-shadow", /rgba\(0, 0, 0, 0\.4\) 0px 4px 12px 0px/);
});

test("고르는 목록은 첫 행 높이 52 이고, 고른 행에 면이 없다", async ({ page }) => {
  await page.goto(PAGE);
  const rows = page.locator('[data-slot="radio-list-row"]');
  await expect(rows.first()).toHaveCSS("height", "52px");
  await expect(rows.first().getByRole("radio")).toBeChecked();
  // 면이 없으면 카드의 면이 그대로 보인다.
  await expect(rows.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator('[data-slot="radio-list"] [data-slot="card"]')).toHaveCSS("box-shadow", /^([a-z]+\([^)]*\) 0px 0px 0px 0px(, )?)+$/);
});

test("요약 행은 높이 46 이고 이름과 값이 13px 이다", async ({ page }) => {
  await page.goto(PAGE);
  const summary = page.getByTestId("summary");
  await expect(summary.locator("dl > div").first()).toHaveCSS("height", "46px");
  await expect(summary.locator("dt").first()).toHaveCSS("font-size", "13px");
  await expect(summary.locator("dd").first()).toHaveCSS("font-size", "13px");
  await expect(summary.locator("dd").first()).toHaveCSS("font-weight", "500");
});

test("떠 있는 패널은 332 폭으로 오른쪽 아래 16 에 뜨고 자리를 차지하지 않는다", async ({ page }) => {
  for (const height of [900, 600]) {
    await page.setViewportSize({ width: 1280, height });
    await page.goto(PAGE);
    const heading = page.getByRole("heading", { level: 1 });
    const before = await heading.boundingBox();
    await page.getByRole("button", { name: "빈 대화 열기" }).click();
    const panel = page.getByRole("complementary", { name: "새 대화" });
    const box = (await panel.boundingBox())!;
    expect(box.width).toBe(332);
    expect(box.height).toBe(Math.min(720, height - 32));
    expect(await panel.evaluate((node) => window.innerHeight - node.getBoundingClientRect().bottom)).toBe(16);
    expect(await panel.evaluate((node) => document.documentElement.clientWidth - node.getBoundingClientRect().right)).toBe(16);
    await expect(panel).toHaveCSS("border-radius", "16px");
    await expect(panel).toHaveCSS("box-shadow", /rgba\(0, 0, 0, 0\.5\) 0px 16px 40px 0px/);
    await expect(panel.locator('[data-slot="card-header"]')).toHaveCSS("border-bottom-width", "0px");
    await expect(panel.locator('[data-slot="card-header"]')).toHaveCSS("height", "44px");
    expect((await heading.boundingBox())!.x).toBe(before!.x);
  }
});

test("떠 있는 패널의 크기 조절은 332×360 과 창의 2/3 · 위아래 16 사이다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PAGE);
  await page.getByRole("button", { name: "빈 대화 열기" }).click();
  const panel = page.getByRole("complementary", { name: "새 대화" });
  const width = panel.getByRole("separator", { name: "패널 폭 조절" });
  const height = panel.getByRole("separator", { name: "패널 높이 조절" });
  await expect(width).toHaveAttribute("aria-valuenow", "332");
  await expect(width).toHaveAttribute("aria-valuemin", "332");
  await expect(width).toHaveAttribute("aria-valuemax", "853");
  await expect(height).toHaveAttribute("aria-valuemin", "360");
  await expect(height).toHaveAttribute("aria-valuemax", "868");
  await width.press("ArrowLeft");
  await expect(width).toHaveAttribute("aria-valuenow", "348");
  await height.press("End");
  await expect(height).toHaveAttribute("aria-valuenow", "868");
  const box = (await panel.boundingBox())!;
  expect([box.x + box.width, box.y, box.width, box.height]).toEqual([1264, 16, 348, 868]);
  await height.press("Home");
  await expect(height).toHaveAttribute("aria-valuenow", "360");

  await page.setViewportSize({ width: 1280, height: 380 });
  await expect(height).toHaveAttribute("aria-valuenow", "348");
  expect((await panel.boundingBox())!.y).toBe(16);
});

test("입력 칸에서 쓰다가 패널의 변을 마우스로 끌어도 이어 써지고, Enter 는 글을 보내고 폭은 그대로다 (이슈 #113)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PAGE);
  await page.getByRole("button", { name: "빈 대화 열기" }).click();
  const panel = page.getByRole("complementary", { name: "새 대화" });
  const input = panel.getByRole("textbox", { name: "메시지 입력" });
  await input.click();
  await page.keyboard.type("hello ");

  const box = (await panel.boundingBox())!;
  const middle = box.y + box.height / 2;
  await page.mouse.move(box.x + 3, middle);
  await page.mouse.down();
  await page.mouse.move(box.x + 3 - 100, middle, { steps: 4 });
  await page.mouse.up();
  expect((await panel.boundingBox())!.width).toBe(432);
  await expect(input).toBeFocused();

  await page.keyboard.type("abc");
  await expect(input).toHaveValue("hello abc");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("");
  expect((await panel.boundingBox())!.width).toBe(432);
});

test("대화상자와 확인 창의 아래 줄에 선과 띠가 없다", async ({ page }) => {
  await page.goto(PAGE);
  for (const [name, slot] of [["대화상자 열기", "dialog"], ["확인 창 열기", "alert-dialog"]]) {
    await page.getByRole("button", { name }).click();
    const footer = page.locator(`[data-slot="${slot}-footer"]`);
    await expect(footer).toBeVisible();
    await expect(footer).toHaveCSS("border-top-width", "0px");
    await expect(footer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator(`[data-slot="${slot}-title"]`)).toHaveCSS("font-size", "16px");
    await page.keyboard.press("Escape");
    await expect(footer).toBeHidden();
  }
});

test("둘러보기 카드는 344 폭이고 대상 둘레에 선이 있으며, content 는 준 단계에만 있다", async ({ page }) => {
  await page.goto(PAGE);
  await page.getByRole("button", { name: "둘러보기" }).click();
  const card = page.locator('[data-slot="guided-tour"]');
  await expect(card).toHaveCSS("width", "344px");
  const ring = page.locator('[data-slot="guided-tour-ring"]');
  await expect(ring).toHaveCSS("border-top-width", "2px");
  const target = (await page.getByRole("button", { name: "빈 대화 열기" }).boundingBox())!;
  const around = (await ring.boundingBox())!;
  expect(Math.abs(around.x - (target.x - 8))).toBeLessThanOrEqual(1);
  expect(Math.abs(around.width - (target.width + 16))).toBeLessThanOrEqual(2);
  const parts = () => card.locator("> *").evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.slot ?? ""));
  expect(await parts()).toEqual(["", "guided-tour-title", "guided-tour-description", "guided-tour-content", "guided-tour-task", ""]);

  await page.getByRole("button", { name: "빈 대화 열기" }).click();
  await card.getByRole("button", { name: "다음", exact: true }).click();
  await expect(card).toHaveAttribute("data-step", "end");
  expect(await parts()).toEqual(["", "guided-tour-title", "guided-tour-description", ""]);
  await expect(ring).toHaveCount(0);
});

/** 반투명 색이 섞인 글자 대비 — 조상의 면을 문서 바탕부터 차례로 칠한 화소로 잰다. */
function textContrast(node: Element) {
  const context = document.createElement("canvas").getContext("2d")!;
  const luminance = (colors: string[]) => {
    for (const color of colors) {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const grounds: string[] = [];
  for (let at: Element | null = node; at; at = at.parentElement) grounds.unshift(getComputedStyle(at).backgroundColor);
  const values = [luminance(grounds), luminance([...grounds, getComputedStyle(node).color])].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

for (const [name, url] of [["어두운", PAGE], ["밝은", LIGHT]] as const) {
  test(`${name} 화면의 둘러보기 카드 — 글자 단계 · 곡률 · 단추 자리가 톤의 값이고 글자 대비가 4.5:1 이상이다`, async ({ page }) => {
    await page.goto(url);
    await page.getByRole("button", { name: "둘러보기" }).click();
    const card = page.locator('[data-slot="guided-tour"]');
    const part = (slot: string) => card.locator(`[data-slot="guided-tour-${slot}"]`);
    const face = () => part("task").evaluate((node) => getComputedStyle(node).backgroundColor);
    const readable = async (...slots: string[]) => {
      for (const slot of slots) expect(await part(slot).evaluate(textContrast), slot).toBeGreaterThanOrEqual(4.5);
    };
    await expect(card).toHaveCSS("border-radius", "18px");
    await expect(part("progress")).toHaveCSS("font-weight", "500");
    await expect(part("skip")).toHaveCSS("font-weight", "400");
    await expect(part("title")).toHaveCSS("font-size", "14px");
    await expect(part("title")).toHaveCSS("font-weight", "600");
    await expect(part("description")).toHaveCSS("font-size", "12px");
    await expect(part("task")).toHaveCSS("font-size", "12px");
    const [title, description] = [(await part("title").boundingBox())!, (await part("description").boundingBox())!];
    expect(Math.round(description.y - title.y - title.height)).toBe(8);
    const taskFace = await face();
    await readable("progress", "skip", "title", "description", "task");

    await page.getByRole("button", { name: "빈 대화 열기" }).click();
    await expect(part("task")).toHaveAttribute("data-state", "done");
    await expect(part("task")).toHaveCSS("font-weight", "400");
    await expect(part("task").locator('[data-marker="done"]')).toBeVisible();
    await expect(part("task").locator(".sr-only")).toHaveCount(1);
    await readable("task");

    await part("next").click();
    await expect(card).toHaveAttribute("data-step", "end");
    await expect(part("previous")).toHaveCSS("background-color", taskFace);
    const [previous, next] = [(await part("previous").boundingBox())!, (await part("next").boundingBox())!];
    expect(Math.round(next.x - previous.x - previous.width)).toBe(6);
    await readable("previous", "next");
  });

  test(`${name} 화면의 선택 도구 모음 — 바탕과 같은 면 · 높이 40 · 글자 13 이고, 재는 줄의 폭이 실제와 같다`, async ({ page }) => {
    await page.goto(url);
    await page.getByRole("button", { name: "그림 카드" }).click();
    const bar = page.getByRole("toolbar", { name: "그림 카드 도구" });
    await expect(bar).toHaveCSS("height", "40px");
    await expect(bar).toHaveCSS("background-color", await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
    const view = bar.getByRole("button", { name: "크게 보기" });
    await expect(view).toHaveCSS("font-size", "13px");
    await expect(view).toHaveCSS("font-weight", "450");
    expect(await view.evaluate(textContrast)).toBeGreaterThanOrEqual(4.5);

    const widths = (selector: string) =>
      page.locator(selector).evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().width));
    const [first, second, third, more, remove] = await widths('[data-slot="selection-toolbar"] button');
    // 재는 줄은 bar · pinned · 더 보기 차례다.
    expect(await widths('[data-slot="selection-toolbar-measure"] [data-measure]')).toEqual([first, second, third, remove, more]);
  });
}

for (const [name, url] of [["어두운", PAGE], ["밝은", LIGHT]] as const) {
  test(`${name} 화면의 고른 탭은 테두리 없이 면으로 구분되고, 밑줄 탭에는 면이 없다`, async ({ page }) => {
    await page.goto(url);
    const tab = (list: string, label: string) => page.getByRole("tablist", { name: list }).getByRole("tab", { name: label });
    const raised = await page.locator('[data-slot="tone"]').evaluate((node) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--raised)";
      node.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    });
    const clear = "rgba(0, 0, 0, 0)";
    for (const list of ["글자 탭", "아이콘 탭"]) {
      await expect(tab(list, "캡처")).toHaveCSS("background-color", raised);
      await expect(tab(list, "캡처")).toHaveCSS("border-top-color", clear);
      await expect(tab(list, "캡처")).toHaveCSS("border-radius", "6px");
      await expect(tab(list, "연결")).toHaveCSS("background-color", clear);
      for (const label of ["캡처", "연결"]) expect(await tab(list, label).evaluate(textContrast)).toBeGreaterThanOrEqual(4.5);
    }
    await expect(tab("밑줄 탭", "캡처")).toHaveCSS("background-color", clear);
    await expect(tab("밑줄 탭", "캡처")).toHaveCSS("border-top-color", clear);
  });
}

test("기본 톤의 둘러보기에는 대상 둘레의 선이 보이지 않는다", async ({ page }) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  // 명령 목록의 첫 항목이 선택될 때까지 기다려 초기 렌더를 마친 뒤 조작한다.
  await expect(page.locator('[data-slot="command-item"][aria-selected="true"]').first()).toBeVisible();
  await page.locator('[data-specimen="guided-tour.tsx"]').getByRole("button").first().click();
  await expect(page.locator('[data-slot="guided-tour"]')).toBeVisible();
  await expect(page.locator('[data-slot="guided-tour-ring"]')).toBeHidden();
});

for (const [name, url] of [["어두운", PAGE], ["밝은", LIGHT]] as const) {
  test(`${name} 표본에 접근성 위반이 없다`, async ({ page }) => {
    await page.goto(url);
    await page.getByRole("button", { name: "대화 열기", exact: true }).click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}
