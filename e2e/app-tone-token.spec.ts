import { expect, test, type Page } from "@playwright/test";

/**
 * 앱 톤의 토큰 값(design.md 적용 차이 22 · 이슈 #56 · #57 · #58).
 * 반투명 색은 조상의 면을 문서 바탕부터 차례로 칠한 화소로 잰다. 기대값은 손으로 적은 톤의 값이다.
 */

const PAGE = "/design/tone-page";
const LIGHT = "/design/tone-page?theme=light";

type Channel = "backgroundColor" | "color" | "borderTopColor";

/** 요소가 실제로 놓인 자리에서 보이는 색 [r, g, b]. 글자색 · 테두리는 자기 면 위에 겹친다. */
function seen(node: Element, channel: Channel): number[] {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const colors: string[] = [];
  for (let at: Element | null = node; at; at = at.parentElement) colors.unshift(getComputedStyle(at).backgroundColor);
  if (channel !== "backgroundColor") colors.push(getComputedStyle(node)[channel]);
  for (const color of colors) {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  }
  return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
}

/** 무채색 `#nn` 과 채널마다 1 단계 안에서 같다. */
function expectGray(actual: number[], hex: number, what: string) {
  for (const value of actual) expect(Math.abs(value - hex), `${what}: ${actual} / ${hex}`).toBeLessThanOrEqual(1);
}

/** 본문 끝에 클래스만 준 요소를 놓는다. */
async function probe(page: Page, className: string) {
  await page.evaluate((value) => {
    document.querySelector("[data-token-probe]")?.remove();
    const node = document.createElement("p");
    node.dataset.tokenProbe = "";
    node.className = value;
    node.textContent = "가 A";
    // main 안에 넣으면 하이드레이션이 지울 수 있다.
    document.body.append(node);
  }, className);
  return page.locator("[data-token-probe]");
}

const contrast = (a: number[], b: number[]) => {
  const luminance = (color: number[]) => {
    const [r, g, bl] = color.map((value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

test("어두운 화면의 면 · 글자 토큰이 바탕 위에서 정한 색으로 보인다", async ({ page }) => {
  await page.goto(PAGE);
  for (const [className, channel, hex] of [
    ["bg-card", "backgroundColor", 0x25],
    ["bg-accent", "backgroundColor", 0x28],
    ["bg-sidebar-accent", "backgroundColor", 0x39],
    ["bg-muted", "backgroundColor", 0x20],
    ["text-muted-foreground", "color", 0x94],
    ["text-faint", "color", 0x75],
  ] as const) {
    expectGray(await (await probe(page, className)).evaluate(seen, channel), hex, className);
  }
});

test("카드 면은 #252525 이고, 그 위 입력 면과 테두리는 #2b2b2b · #3f3f3f 이다", async ({ page }) => {
  await page.goto(PAGE);
  const card = page.getByTestId("summary");
  expectGray(await card.evaluate(seen, "backgroundColor" as Channel), 0x25, "card");
  await page.evaluate(() =>
    document.body.insertAdjacentHTML("beforeend", `<div class="bg-card"><p data-face class="border border-input bg-input/30">가</p></div>`),
  );
  const face = page.locator("p[data-face]");
  expectGray(await face.evaluate(seen, "backgroundColor" as Channel), 0x2b, "bg-input/30");
  expectGray(await face.evaluate(seen, "borderTopColor" as Channel), 0x3f, "border-input");
});

test("고른 사이드바 항목의 면은 #393939 다", async ({ page }) => {
  await page.goto(PAGE);
  const active = page.locator('[data-slot="sidebar-menu-button"][data-active]').first();
  await expect(active).toHaveText("봄 소개 영상");
  // 표본의 사이드바는 카드 안에 있지만 자기 면(#171717)을 칠한다.
  expectGray(await active.evaluate(seen, "backgroundColor" as Channel), 0x39, "sidebar-accent");
});

for (const theme of ["dark", "light"] as const) {
  test(`${theme} — 꺼진 체크박스 · 라디오의 테두리가 바탕과 3:1 이상이다`, async ({ page }) => {
    // 두 컴포넌트가 모두 있는 카탈로그를 앱 톤으로 바꿔 잰다.
    await page.goto("/design");
    await page.evaluate((value) => {
      document.documentElement.dataset.uiTone = "app";
      if (value === "dark") document.documentElement.dataset.uiTheme = "dark";
    }, theme);
    await expect(page.locator("body")).toHaveCSS("background-color", theme === "dark" ? "rgb(23, 23, 23)" : "rgb(255, 255, 255)");
    for (const box of [
      '[data-slot="checkbox"][data-unchecked]:not([data-disabled], [aria-invalid="true"]) [data-slot="checkbox-box"]',
      '[data-slot="radio-group-item"][data-unchecked]:not([data-disabled], [aria-invalid="true"]) [data-slot="radio-group-box"]',
      '[data-slot="radio-list-row"]:not(:has(:checked), :has(:disabled)) [data-slot="radio-list-indicator"]',
    ]) {
      const node = page.locator(box).first();
      const ground = await node.evaluate(seen, "backgroundColor" as Channel);
      // 색 전환이 끝난 값을 잰다.
      await expect
        .poll(async () => contrast(await node.evaluate(seen, "borderTopColor" as Channel), ground), { message: box })
        .toBeGreaterThanOrEqual(3);
    }
  });
}

/** 앱 톤 어두운 화면의 바탕. */
const GROUND = [0x17, 0x17, 0x17];
const borderOf = (node: Element) => getComputedStyle(node).borderTopColor;

test("어두운 화면 — 글을 적는 칸의 테두리가 바탕과 3:1 이상이고, 고르기 칸은 10% 그대로다", async ({ page }) => {
  await page.goto(PAGE);
  const strong = await (await probe(page, "border border-input-strong")).evaluate(borderOf);
  const plain = await (await probe(page, "border border-input")).evaluate(borderOf);
  expect(strong).not.toBe(plain);
  for (const [name, node] of [
    ["Input", page.locator("#tone-name")],
    ["Textarea", page.locator("#tone-note")],
    ["InputGroup", page.locator('[data-slot="input-group"]').filter({ has: page.getByLabel("파일 찾기", { exact: true }) })],
    ["SecretInput", page.locator('[data-slot="secret-input-control"]')],
    ["ChatComposer 한 줄 배치", page.getByTestId("composer").locator('[data-slot="input-group"]')],
  ] as const) {
    await expect(node, name).toHaveCSS("border-top-color", strong);
    expect(contrast(await node.evaluate(seen, "borderTopColor" as Channel), GROUND), name).toBeGreaterThanOrEqual(3);
  }
  await expect(page.locator('[data-slot="select-trigger"]').first()).toHaveCSS("border-top-color", plain);
});

test("어두운 화면 — 대화 입력칸의 기본 배치와 이름 단추 배치도 3:1 이상이고, 오류 색과 테두리 없는 칸은 그대로다", async ({ page }) => {
  // 세 모습이 모두 있는 카탈로그를 앱 톤으로 바꿔 잰다.
  await page.goto("/design");
  await page.evaluate(() => {
    document.documentElement.dataset.uiTone = "app";
    document.documentElement.dataset.uiTheme = "dark";
  });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(23, 23, 23)");
  const strong = await (await probe(page, "border border-input-strong")).evaluate(borderOf);
  const shell = '[data-slot="input-group"]:not(:has([aria-invalid="true"]))';
  for (const composer of [
    '[data-slot="chat-composer"]:not([data-layout], [data-submit-display])',
    '[data-slot="chat-composer"][data-submit-display="label"]',
  ]) {
    const node = page.locator(`${composer} ${shell}`).first();
    await expect(node, composer).toHaveCSS("border-top-color", strong);
    expect(contrast(await node.evaluate(seen, "borderTopColor" as Channel), GROUND), composer).toBeGreaterThanOrEqual(3);
  }
  const invalid = await (await probe(page, "border border-destructive/50")).evaluate(borderOf);
  await expect(page.locator('input[data-slot="input"][aria-invalid="true"]').first()).toHaveCSS("border-top-color", invalid);
  await expect(page.locator('[data-slot="command"] [data-slot="input-group"]').first()).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
});

/** 카탈로그에 있는 비밀 입력칸과 칩 칸. */
const secretIn = (page: Page) => page.locator('[data-specimen="secret-input.tsx"] [data-slot="secret-input-control"]');
const chipsIn = (page: Page) => page.locator('[data-slot="combobox-chips"]');

test("어두운 화면 — 비밀 입력칸과 칩 칸의 테두리도 3:1 이상이고, 포커스 · 오류 모양은 그대로이며 비활성은 Input 과 같다", async ({ page }) => {
  await page.goto("/design");
  await page.evaluate(() => {
    document.documentElement.dataset.uiTone = "app";
    document.documentElement.dataset.uiTheme = "dark";
  });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(23, 23, 23)");
  const strong = await (await probe(page, "border border-input-strong")).evaluate(borderOf);
  const invalid = await (await probe(page, "border border-destructive/50")).evaluate(borderOf);
  const secret = secretIn(page);
  const chips = chipsIn(page);

  for (const [name, node] of [["SecretInput", secret], ["ComboboxChips", chips]] as const) {
    await expect(node, name).toHaveCSS("border-top-color", strong);
    const border = await node.evaluate(seen, "borderTopColor" as Channel);
    // 표본은 카드 위에 놓인다. 화면 바탕과 놓인 면 둘 다와 견준다.
    const around = await node.locator("xpath=..").evaluate(seen, "backgroundColor" as Channel);
    for (const ground of [GROUND, around]) expect(contrast(border, ground), name).toBeGreaterThanOrEqual(3);
  }

  const chipInput = chips.locator('[data-slot="combobox-chip-input"]');
  for (const [name, target, shell] of [["SecretInput", secret, secret], ["ComboboxChips", chipInput, chips]] as const) {
    await target.focus();
    await expect(shell, name).toHaveCSS("outline-style", "solid");
    await expect(shell, name).toHaveCSS("outline-width", "2px");
    await expect(shell, name).toHaveCSS("border-top-color", strong);
    // 오류 표본이 없는 칩 칸과 같은 길로 재려고 속성을 직접 준다.
    await target.evaluate((node) => node.setAttribute("aria-invalid", "true"));
    await expect(shell, name).toHaveCSS("border-top-color", invalid);
    await target.evaluate((node) => node.removeAttribute("aria-invalid"));
    await expect(shell, name).toHaveCSS("border-top-color", strong);
  }

  // 비활성 모양은 같은 폼의 Input 과 같다.
  const input = page.locator('input[data-slot="input"]:disabled').first();
  await secret.evaluate((node) => ((node as HTMLInputElement).disabled = true));
  for (const property of ["border-top-color", "background-color", "color"]) {
    await expect(secret, property).toHaveCSS(property, await input.evaluate((node, key) => getComputedStyle(node).getPropertyValue(key), property));
  }
});

/** 카탈로그에 있는 인증 코드 칸(비활성이 아닌 묶음)과 본문 편집 영역. */
const otpIn = (page: Page) => page.locator('[data-specimen="input-otp.tsx"] [data-slot="input-otp-slot"]').first();
const editorIn = (page: Page) => page.locator('[data-specimen="rich-text-editor.tsx"] [role="textbox"]');

test("어두운 화면 — 인증 코드 칸과 본문 편집 영역의 테두리도 3:1 이상이다", async ({ page }) => {
  await page.goto("/design");
  await page.evaluate(() => {
    document.documentElement.dataset.uiTone = "app";
    document.documentElement.dataset.uiTheme = "dark";
  });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(23, 23, 23)");
  const strong = await (await probe(page, "border border-input-strong")).evaluate(borderOf);
  for (const [name, node] of [["InputOTP", otpIn(page)], ["RichTextEditor", editorIn(page)]] as const) {
    await expect(node, name).toHaveCSS("border-top-color", strong);
    const border = await node.evaluate(seen, "borderTopColor" as Channel);
    const around = await node.locator("xpath=..").evaluate(seen, "backgroundColor" as Channel);
    for (const ground of [GROUND, around]) expect(contrast(border, ground), name).toBeGreaterThanOrEqual(3);
  }
});

test("밝은 화면 — 비밀 입력칸 · 칩 칸 · 인증 코드 칸 · 본문 편집 영역의 테두리는 입력 테두리 그대로다", async ({ page }) => {
  await page.goto("/design");
  await page.evaluate(() => (document.documentElement.dataset.uiTone = "app"));
  // 톤이 먹었는지는 카드 곡률로 안다. 바탕은 기본 톤도 희다.
  await expect(page.locator('[data-slot="card"]').first()).toHaveCSS("border-radius", "14px");
  const plain = await (await probe(page, "border border-input")).evaluate(borderOf);
  await expect(secretIn(page)).toHaveCSS("border-top-color", plain);
  await expect(chipsIn(page)).toHaveCSS("border-top-color", plain);
  await expect(otpIn(page)).toHaveCSS("border-top-color", plain);
  await expect(editorIn(page)).toHaveCSS("border-top-color", plain);
});

test("카드 곡률은 14 이고 검색 칸 곡률 토큰은 12 다", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId("summary")).toHaveCSS("border-radius", "14px");
  await expect(await probe(page, "rounded-search")).toHaveCSS("border-radius", "12px");
  await expect(await probe(page, "rounded-inner")).toHaveCSS("border-radius", "4px");
});

test("text-2xl font-book 은 24/32 굵기 450 이고 text-3xl 은 28/34 다", async ({ page }) => {
  await page.goto(PAGE);
  const title = await probe(page, "text-2xl font-book");
  await expect(title).toHaveCSS("font-size", "24px");
  await expect(title).toHaveCSS("line-height", "32px");
  await expect(title).toHaveCSS("font-weight", "450");
  const large = await probe(page, "text-3xl");
  await expect(large).toHaveCSS("font-size", "28px");
  await expect(large).toHaveCSS("line-height", "34px");
});

test("h-control-md 는 두 톤에서 32px 이다", async ({ page }) => {
  for (const url of [PAGE, "/design"]) {
    await page.goto(url);
    await expect(await probe(page, "h-control-md"), url).toHaveCSS("height", "32px");
  }
});

test("밝은 화면의 카드 면과 입력 테두리는 그대로이고, 새 색은 보조 글자 · 입력 테두리와 같다", async ({ page }) => {
  await page.goto(LIGHT);
  const style = async (className: string, name: Channel) =>
    (await probe(page, className)).evaluate((node, key) => getComputedStyle(node)[key], name);
  // 검정(#0a0a0a) 4% 와 48% 를 흰 바탕에 겹친 값
  expectGray(await (await probe(page, "bg-card")).evaluate(seen, "backgroundColor" as Channel), 0xf5, "card");
  expectGray(await (await probe(page, "border border-input")).evaluate(seen, "borderTopColor" as Channel), 0x89, "input");
  expect(await style("text-faint", "color")).toBe(await style("text-muted-foreground", "color"));
  expect(await style("border border-input-strong", "borderTopColor")).toBe(await style("border border-input", "borderTopColor"));
  await expect(page.locator("#tone-name")).toHaveCSS("border-top-color", await style("border border-input", "borderTopColor"));
});

test("기본 톤은 카드 곡률 12 · 검색 칸 곡률 8 · text-2xl 24/32 이고 새 색이 따로 없다", async ({ page }) => {
  await page.goto("/design");
  await expect(page.locator('[data-slot="card"]').first()).toHaveCSS("border-radius", "12px");
  await expect(await probe(page, "rounded-search")).toHaveCSS("border-radius", "8px");
  const title = await probe(page, "text-2xl");
  await expect(title).toHaveCSS("font-size", "24px");
  await expect(title).toHaveCSS("line-height", "32px");
  await expect(await probe(page, "text-faint")).toHaveCSS("color", "rgb(115, 115, 115)");
  await expect(await probe(page, "border border-input-strong")).toHaveCSS("border-top-color", "rgb(229, 229, 229)");
  await expect(page.locator('input[data-slot="input"]:not([aria-invalid="true"])').first()).toHaveCSS("border-top-color", "rgb(229, 229, 229)");
  await expect(secretIn(page)).toHaveCSS("border-top-color", "rgb(229, 229, 229)");
  await expect(chipsIn(page)).toHaveCSS("border-top-color", "rgb(229, 229, 229)");
  await expect(otpIn(page)).toHaveCSS("border-top-color", "rgb(229, 229, 229)");
  await expect(editorIn(page)).toHaveCSS("border-top-color", "rgb(229, 229, 229)");
});

test("아바타의 채운 면은 두 톤 · 두 밝기에서 같다", async ({ page }) => {
  for (const url of [PAGE, LIGHT, "/design"]) {
    await page.goto(url);
    const face = await probe(page, "bg-avatar-violet text-avatar-violet-foreground");
    await expect(face, url).toHaveCSS("background-color", "rgb(76, 47, 162)");
    await expect(face, url).toHaveCSS("color", "rgb(255, 255, 255)");
  }
});

/* 단추 — 이슈 #56 · #57 · #58 ------------------------------------------------------------------ */

test("카드 위 단추의 면과 테두리가 정한 색이고, 바탕 위 주 단추는 #d8d8d8 이다", async ({ page }) => {
  await page.goto(PAGE);
  const row = page.getByTestId("card-buttons");
  const main = row.getByRole("button", { name: "적용" });
  const outline = row.getByRole("button", { name: "되돌리기" });
  expectGray(await main.evaluate(seen, "backgroundColor" as Channel), 0xda, "카드 위 주 단추");
  expectGray(await outline.evaluate(seen, "backgroundColor" as Channel), 0x2b, "outline 면");
  expectGray(await outline.evaluate(seen, "borderTopColor" as Channel), 0x3f, "outline 테두리");
  // 테두리가 자기 면 위에 겹쳐야 위 값이 화면에 나온다.
  await expect(outline).toHaveCSS("background-clip", "border-box");
  const onGround = page.getByRole("button", { name: "계속", exact: true });
  expectGray(await onGround.evaluate(seen, "backgroundColor" as Channel), 0xd8, "바탕 위 주 단추");

  await main.hover();
  await page.mouse.down();
  await expect(main).toHaveCSS("background-color", "rgb(196, 196, 196)"); // --primary-active
  await page.mouse.up();
});

test("비활성 단추는 앱 톤에서도 비활성 면이다", async ({ page }) => {
  await page.goto(PAGE);
  // 보내기는 aria-disabled 만 단다. 주 단추의 면이 비활성 면을 이기면 안 된다.
  const send = page.getByTestId("composer").locator('[data-slot="chat-composer-submit"]');
  await expect(send).toHaveAttribute("aria-disabled", "true");
  const token = await (await probe(page, "bg-secondary")).evaluate((node) => getComputedStyle(node).backgroundColor);
  await expect(send).toHaveCSS("background-color", token);

  const muted = await (await probe(page, "bg-muted")).evaluate((node) => getComputedStyle(node).backgroundColor);
  const row = page.getByTestId("card-buttons");
  for (const name of ["적용", "되돌리기"]) {
    const button = row.getByRole("button", { name });
    await button.evaluate((node) => ((node as HTMLButtonElement).disabled = true));
    await expect(button, name).toHaveCSS("background-color", muted);
  }
});

test("md 단추는 높이 32 · 글자 14/20 500 · 좌우 12 · 곡률 10 이고 icon-md 는 32×32 다", async ({ page }) => {
  await page.goto(PAGE);
  const row = page.getByTestId("card-buttons");
  const main = row.getByRole("button", { name: "적용" });
  for (const [name, value] of Object.entries({
    height: "32px",
    "font-size": "14px",
    "line-height": "20px",
    "font-weight": "500",
    "padding-left": "12px",
    "padding-right": "12px",
    "border-radius": "10px",
  })) {
    await expect(main, name).toHaveCSS(name, value);
  }
  const withIcon = row.getByRole("button", { name: "되돌리기" });
  await expect(withIcon).toHaveCSS("padding-left", "8px");
  await expect(withIcon.locator("svg")).toHaveCSS("width", "14px");
  const icon = (await row.getByRole("button", { name: "더 보기" }).boundingBox())!;
  expect([icon.width, icon.height]).toEqual([32, 32]);
});

test("밝은 화면의 단추 면과 테두리는 그대로다", async ({ page }) => {
  await page.goto(LIGHT);
  const row = page.getByTestId("card-buttons");
  await expect(row.getByRole("button", { name: "적용" })).toHaveCSS("background-color", "rgb(47, 47, 47)");
  const outline = row.getByRole("button", { name: "되돌리기" });
  await expect(outline).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(outline).toHaveCSS("background-clip", "padding-box");
  const strong = await (await probe(page, "border border-hairline-strong")).evaluate((node) => getComputedStyle(node).borderTopColor);
  await expect(outline).toHaveCSS("border-top-color", strong);
});

test("기본 톤의 md 단추는 sm 과 같은 모양이다", async ({ page }) => {
  await page.goto("/design");
  const button = page.locator('[data-specimen-state="가운데 크기 md · icon-md"]').getByRole("button", { name: "Outline" });
  const shape = () =>
    button.evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.height, style.paddingLeft, style.paddingRight, style.fontSize, style.lineHeight, style.gap, style.borderRadius];
    });
  const medium = await shape();
  const small = page.locator('[data-specimen="button-group.tsx"]').getByRole("button", { name: "이름" });
  const plain = page.locator('[data-specimen-state="가운데 크기 md · icon-md"]').getByRole("button", { name: "Default" });
  expect(medium).toEqual(["32px", "12px", "16px", "14px", "20px", "6px", "8px"]);
  for (const name of ["height", "padding-left", "padding-right", "font-size", "line-height", "gap"]) {
    const value = await small.evaluate((node, key) => getComputedStyle(node).getPropertyValue(key), name);
    await expect(plain, name).toHaveCSS(name, value);
  }
});

test("이어 붙인 가로 묶음은 양 끝 곡률이 같고, 본문 편집 영역은 Textarea 와 곡률이 같다", async ({ page }) => {
  await page.goto("/design");
  const radii = (node: Element) => {
    const style = getComputedStyle(node);
    return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius];
  };
  const groups = [page.locator('[data-specimen="button-group.tsx"] [data-slot="button-group"]').first(), page.getByRole("toolbar", { name: "문서 서식" })];
  for (const [tone, size] of [["default", "8px"], ["app", "10px"]] as const) {
    await page.evaluate((value) => {
      if (value === "app") document.documentElement.dataset.uiTone = "app";
      else delete document.documentElement.dataset.uiTone;
    }, tone);
    for (const group of groups) {
      const buttons = group.locator(":scope > button");
      await expect.poll(() => buttons.first().evaluate(radii), tone).toEqual([size, "0px", "0px", size]);
      await expect.poll(() => buttons.nth(1).evaluate(radii), tone).toEqual(["0px", "0px", "0px", "0px"]);
      await expect.poll(() => buttons.last().evaluate(radii), tone).toEqual(["0px", size, size, "0px"]);
    }
    await expect(editorIn(page), tone).toHaveCSS("border-radius", size);
    await expect(page.locator('textarea[data-slot="textarea"]').first(), tone).toHaveCSS("border-radius", size);
  }
});

/* 검색 칸 — 이슈 #56 · #57 · #58 ---------------------------------------------------------------- */

test("검색 칸은 면 #202020 · 안내 글 text-faint · 곡률 12 · 높이 32 이고 테두리가 보이지 않는다", async ({ page }) => {
  await page.goto(PAGE);
  const input = page.getByRole("searchbox", { name: "설정 검색" });
  const group = page.locator('[data-slot="input-group"]').filter({ has: input });
  expectGray(await group.evaluate(seen, "backgroundColor" as Channel), 0x20, "검색 칸 면");
  await expect(group).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(group).toHaveCSS("border-radius", "12px");
  await expect(group).toHaveCSS("height", "32px");
  const faint = await (await probe(page, "text-faint")).evaluate((node) => getComputedStyle(node).color);
  expect(await input.evaluate((node) => getComputedStyle(node, "::placeholder").color)).toBe(faint);

  await input.focus();
  await expect(group).toHaveCSS("background-color", "rgb(23, 23, 23)");
});

test("밝은 화면의 검색 칸 안내 글은 보조 글자 색이다", async ({ page }) => {
  await page.goto(LIGHT);
  const input = page.getByRole("searchbox", { name: "설정 검색" });
  const muted = await (await probe(page, "text-muted-foreground")).evaluate((node) => getComputedStyle(node).color);
  expect(await input.evaluate((node) => getComputedStyle(node, "::placeholder").color)).toBe(muted);
});

test("기본 톤의 검색 칸은 곡률 8 · 높이 36 이고 md 만 32 다", async ({ page }) => {
  await page.goto("/design");
  const group = (name: string) =>
    page.locator('[data-slot="input-group"]').filter({ has: page.getByRole("searchbox", { name, exact: true }) });
  await expect(group("프로젝트 검색")).toHaveCSS("height", "36px");
  await expect(group("프로젝트 검색")).toHaveCSS("border-radius", "8px");
  await expect(group("설정 검색")).toHaveCSS("height", "32px");
  await expect(group("설정 검색")).toHaveCSS("border-radius", "8px");
});

test("Google 로그인 버튼은 앱 톤에서도 글자 14/20 · 높이 40 이고 곡률은 톤의 10 이다", async ({ page }) => {
  await page.goto(PAGE);
  const button = page.locator('[data-brand="google"]');
  await expect(button).toHaveCSS("font-size", "14px");
  await expect(button).toHaveCSS("line-height", "20px");
  await expect(button).toHaveCSS("height", "40px");
  await expect(button).toHaveCSS("border-radius", "10px");
  await expect(button).toHaveCSS("background-color", "rgb(255, 255, 255)");
});
