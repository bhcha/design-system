import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 chat-composer 구역 — #20 의 대화 입력기를
 * Next 없는 빌드 산출물(dist)에서 실제 조작으로 본다.
 * 낭독은 낭독 영역의 문장 변화를 MutationObserver 로 모아서 본다(스크린 리더가 실제로 읽는 소리는 확인하지 않는다).
 * 한글 조합은 CDP 가 만든 조합과 합성 이벤트로만 본다 — macOS 한글 입력기의 실제 이벤트 순서는 재현하지 않는다.
 */

const problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on("requestfailed", (request) => problems.push(`요청 실패: ${request.url()}`));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`콘솔 오류: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`페이지 오류: ${error.message}`));
  await page.goto("/guarantee.html");
  await page.evaluate(() => document.fonts.ready);
  await section(page).scrollIntoViewIfNeeded();
});

function section(page: Page) {
  return page.locator('section[data-target="chat-composer"]');
}

function input(page: Page) {
  return section(page).getByRole("textbox", { name: "메시지 입력" });
}

function submit(page: Page) {
  return section(page).locator('[data-slot="chat-composer-submit"]');
}

function count(page: Page, id: string) {
  return section(page).getByTestId(id);
}

function control(page: Page, name: string) {
  return section(page).getByRole("button", { name, exact: true });
}

function list(page: Page) {
  return section(page).getByRole("list", { name: "입력기 예시 대화" });
}

function attachmentList(page: Page) {
  return section(page).getByRole("list", { name: "첨부", exact: true });
}

type Slot = "chat-composer-status" | "chat-message-status";

/** 낭독 영역의 문장이 바뀔 때마다(같은 문장이라도 새 노드면) window.__log[slot] 에 더한다. */
async function watchAnnouncements(page: Page, slot: Slot) {
  await section(page).evaluate((root, name) => {
    const region = root.querySelector(`[data-slot="${name}"]`);
    if (!region) throw new Error(`낭독 영역이 없다: ${name}`);
    const store = window as unknown as { __log?: Record<string, string[]> };
    store.__log ??= {};
    const log: string[] = [];
    store.__log[name] = log;
    new MutationObserver((records) => {
      const text = region.textContent?.trim() ?? "";
      const added = records.some((record) => record.addedNodes.length > 0);
      if (text && (added || text !== log.at(-1))) log.push(text);
    }).observe(region, { childList: true, subtree: true, characterData: true });
  }, slot);
}

async function announcements(page: Page, slot: Slot) {
  return page.evaluate(
    (name) => [...((window as unknown as { __log: Record<string, string[]> }).__log[name] ?? [])],
    slot,
  );
}

/** 입력 칸에 합성 keydown(Enter) 을 보낸다. untrusted 라 기본 동작(줄바꿈)은 없다. */
async function syntheticEnter(page: Page, init: KeyboardEventInit) {
  await input(page).evaluate((node, extra) => {
    node.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...extra }),
    );
  }, init);
}

async function activeIsBody(page: Page) {
  return page.evaluate(() => document.activeElement === document.body);
}

/** 토큰(CSS 변수)이 실제로 계산되는 색. */
async function tokenColor(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);
}

/** 토큰(CSS 변수)이 실제로 계산되는 곡률. */
async function tokenRadius(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.borderRadius = `var(${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).borderTopLeftRadius;
    probe.remove();
    return value;
  }, token);
}

async function style(locator: Locator, property: string) {
  return locator.evaluate((node, prop) => getComputedStyle(node).getPropertyValue(prop), property);
}

async function height(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("요소가 그려지지 않았다");
  return box.height;
}

test("입력 — 여러 줄을 쓰고 Enter 로 보낸다. Shift+Enter 는 줄을 바꾼다", async ({ page }) => {
  await input(page).click();
  await page.keyboard.type("첫 줄");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("둘째 줄");
  await expect(input(page)).toHaveValue("첫 줄\n둘째 줄");
  await expect(count(page, "composer-sent")).toHaveText("0");

  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("1");
  await expect(count(page, "composer-last")).toHaveText('"첫 줄\\n둘째 줄"');
  const user = list(page).locator('[data-sender="user"]');
  await expect(user).toHaveCount(1);
  expect((await user.textContent())?.startsWith("나")).toBe(true);
  await expect(user.locator('[data-slot="chat-message-body"]')).toHaveText("첫 줄\n둘째 줄");
  await expect(input(page)).toHaveValue("");
  await expect(input(page)).toBeFocused();
  expect(problems).toEqual([]);
});

test("입력 — 빈 값과 공백만 있는 값은 보내지 않는다", async ({ page }) => {
  await expect(submit(page)).toHaveText("보내기");
  await expect(submit(page)).toHaveAttribute("aria-disabled", "true");
  await expect(submit(page)).not.toHaveAttribute("disabled", /.*/);

  await input(page).focus();
  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("0");
  await expect(input(page)).toHaveValue("");

  await page.keyboard.type("   ");
  await expect(submit(page)).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("0");
  await expect(input(page)).toHaveValue("   ");

  // 막힌 보내기에도 Tab 으로 닿는다: 입력 칸 → 파일 첨부 → 보내기.
  await page.keyboard.press("Tab");
  await expect(control(page, "파일 첨부")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(submit(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(count(page, "composer-sent")).toHaveText("0");
  await expect(submit(page)).toBeFocused();

  await input(page).fill("질문");
  await expect(submit(page)).not.toHaveAttribute("aria-disabled", "true");
  // 양성 대조 — 같은 경로(포커스 + Enter)가 보낼 수 있을 때는 보낸다.
  await submit(page).focus();
  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("1");
  expect(problems).toEqual([]);
});

test("보내기 · 중지 — 한 버튼이 이름을 바꾸고, 응답 중에는 보내지 않는다", async ({ page }) => {
  await watchAnnouncements(page, "chat-composer-status");
  await watchAnnouncements(page, "chat-message-status");
  await submit(page).evaluate((node) => {
    (window as unknown as { __submit: Element }).__submit = node;
  });

  await input(page).fill("질문");
  await submit(page).click();
  await expect(count(page, "composer-sent")).toHaveText("1");
  await expect(submit(page)).toHaveText("중지");
  await expect(submit(page)).toHaveAttribute("data-mode", "stop");
  expect(
    await submit(page).evaluate((node) => node === (window as unknown as { __submit: Element }).__submit),
  ).toBe(true);
  await expect(section(page).getByRole("button", { name: "보내기" })).toHaveCount(0);
  const assistant = list(page).locator('[data-sender="assistant"]');
  await expect(assistant).toHaveAttribute("aria-busy", "true");
  await expect.poll(() => announcements(page, "chat-composer-status")).toEqual([
    "보내기 버튼이 중지로 바뀌었습니다",
  ]);

  // 응답 중에도 입력은 된다. Enter 는 보내지 않고 이유를 낭독한다.
  await input(page).fill("다음");
  await expect(input(page)).toHaveValue("다음");
  await input(page).press("Enter");
  await expect
    .poll(async () => (await announcements(page, "chat-composer-status")).at(-1))
    .toBe("응답이 끝나면 보낼 수 있습니다");
  await expect(count(page, "composer-sent")).toHaveText("1");
  await expect(input(page)).toHaveValue("다음");

  await submit(page).click();
  await expect(count(page, "composer-stopped")).toHaveText("1");
  await expect(submit(page)).toHaveText("보내기");
  await expect(assistant).toHaveAttribute("data-status", "stopped");
  await expect(assistant.getByText("중단됨", { exact: true })).toBeVisible();
  await expect(assistant).not.toHaveAttribute("aria-busy", /.*/);
  await expect
    .poll(async () => (await announcements(page, "chat-message-status")).at(-1))
    .toBe("어시스턴트 응답 중단됨");
  expect(await announcements(page, "chat-message-status")).not.toContain("어시스턴트 응답 완료");
  await expect
    .poll(async () => (await announcements(page, "chat-composer-status")).at(-1))
    .toBe("중지 버튼이 보내기로 바뀌었습니다");

  // 누른 버튼에 포커스가 그대로 있고, 같은 요소로 다시 보낸다.
  await expect(submit(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("2");
  expect(problems).toEqual([]);
});

test("보내기 · 중지 — 두 번 누름과 길게 누름이 반대 동작을 일으키지 않는다", async ({ page }) => {
  const sent = count(page, "composer-sent");
  const stopped = count(page, "composer-stopped");

  // (가) 보내기를 두 번 누르면 보내기만 한다.
  await input(page).fill("질문");
  await submit(page).dblclick();
  await expect(sent).toHaveText("1");
  await expect(stopped).toHaveText("0");
  await expect(submit(page)).toHaveText("중지");
  // 양성 대조 — 따로 누른 한 번은 중지한다.
  await submit(page).click();
  await expect(stopped).toHaveText("1");

  // (나) 중지를 두 번 누르면 중지만 한다.
  await input(page).fill("질문");
  await input(page).press("Enter");
  await expect(sent).toHaveText("2");
  await input(page).fill("초안");
  await submit(page).dblclick();
  await expect(stopped).toHaveText("2");
  await expect(sent).toHaveText("2");
  await expect(input(page)).toHaveValue("초안");
  await expect(submit(page)).toHaveText("보내기");

  // (다) 보내기에서 Enter 를 길게 누르면 보내기만 한다.
  await input(page).fill("질문");
  await submit(page).focus();
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(sent).toHaveText("3");
  await expect(stopped).toHaveText("2");
  await expect(submit(page)).toHaveText("중지");
  expect(problems).toEqual([]);
});

test("IME — 조합 중인 Enter 는 보내지 않는다(합성 이벤트)", async ({ page }) => {
  await input(page).fill("안녕");
  await syntheticEnter(page, { isComposing: true });
  await expect(count(page, "composer-sent")).toHaveText("0");
  // Safari 꼴 — isComposing 없이 keyCode 229.
  await syntheticEnter(page, { keyCode: 229 });
  await expect(count(page, "composer-sent")).toHaveText("0");
  await expect(input(page)).toHaveValue("안녕");
  // 양성 대조 — 같은 합성 이벤트가 처리기에 닿는다.
  await syntheticEnter(page, { keyCode: 13 });
  await expect(count(page, "composer-sent")).toHaveText("1");
  await expect(count(page, "composer-last")).toHaveText('"안녕"');
  expect(problems).toEqual([]);
});

test("IME — 실제 조합 중의 Enter 는 보내지 않고, 확정한 뒤의 Enter 는 보낸다", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await input(page).focus();
  await cdp.send("Input.imeSetComposition", { text: "한", selectionStart: 1, selectionEnd: 1 });
  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("0");
  await expect(input(page)).toHaveValue(/한/);

  await cdp.send("Input.insertText", { text: "한" });
  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("1");
  await expect(count(page, "composer-last")).toContainText("한");
  expect(problems).toEqual([]);
});

test("Enter 길게 누름 — 승인에서 넘어온 반복 Enter 를 보내지 않는다", async ({ page }) => {
  await input(page).fill("초안");
  await control(page, "승인 요청 추가").click();
  const request = list(page).getByRole("group", { name: "도구 호출 delete_file", exact: true });
  await request.getByRole("button", { name: "승인", exact: true }).focus();

  await page.keyboard.down("Enter");
  await expect(request.getByRole("button")).toHaveCount(0);
  await expect(request.locator('[data-slot="chat-tool-state"]')).toHaveText("승인됨");
  // 입력기의 ref 가 returnFocus 로 쓰였다.
  await expect(input(page)).toBeFocused();

  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(count(page, "composer-sent")).toHaveText("0");
  await expect(input(page)).toHaveValue("초안");

  // 양성 대조 — 반복이 아닌 Enter 는 보낸다.
  await page.keyboard.press("Enter");
  await expect(count(page, "composer-sent")).toHaveText("1");
  await expect(count(page, "composer-last")).toHaveText('"초안"');
  expect(problems).toEqual([]);
});

test("첨부 — 이름과 보조 글자가 목록으로 보이고, 지우면 포커스가 다음 · 앞 · 입력 칸으로 간다", async ({ page }) => {
  const items = attachmentList(page).getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("README.md");
  await expect(items.nth(0)).toContainText("2KB");
  await expect(items.nth(1)).toContainText("design.md");
  await expect(items.nth(1)).toContainText("41KB");
  await expect(items.nth(2)).toContainText("capture.png");
  await expect(items.nth(2)).toContainText("310KB");
  for (const name of ["README.md", "design.md", "capture.png"]) {
    await expect(control(page, `${name} 첨부 삭제`)).toHaveCount(1);
  }

  await watchAnnouncements(page, "chat-composer-status");
  await control(page, "design.md 첨부 삭제").focus();
  await page.keyboard.press("Enter");
  await expect(items).toHaveCount(2);
  await expect(count(page, "composer-removed")).toHaveText("1");
  await expect(control(page, "capture.png 첨부 삭제")).toBeFocused();
  await expect
    .poll(async () => (await announcements(page, "chat-composer-status")).at(-1))
    .toBe("design.md 첨부 삭제됨");

  await page.keyboard.press("Enter");
  await expect(items).toHaveCount(1);
  await expect(control(page, "README.md 첨부 삭제")).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(attachmentList(page)).toHaveCount(0);
  await expect(input(page)).toBeFocused();
  await expect(count(page, "composer-removed")).toHaveText("3");

  await control(page, "파일 첨부").click();
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText("notes-1.txt");

  // 포인터로도 한 번.
  await control(page, "notes-1.txt 첨부 삭제").click();
  await expect(attachmentList(page)).toHaveCount(0);
  expect(await activeIsBody(page)).toBe(false);
  expect(problems).toEqual([]);
});

test("잠금 — 비활성이면 입력 · 보내기 · 삭제가 모두 막히고, 승인 뒤 포커스는 상태 줄로 간다", async ({ page }) => {
  await control(page, "입력기 잠금").click();
  await expect(input(page)).toBeDisabled();
  await expect(submit(page)).toHaveAttribute("disabled", /.*/);
  for (const name of ["README.md", "design.md", "capture.png"]) {
    await expect(control(page, `${name} 첨부 삭제`)).toBeDisabled();
  }

  await control(page, "승인 요청 추가").click();
  const request = list(page).getByRole("group", { name: "도구 호출 delete_file", exact: true });
  await request.getByRole("button", { name: "승인", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(request.locator('[data-slot="chat-tool-state"]')).toBeFocused();
  expect(await activeIsBody(page)).toBe(false);

  await control(page, "입력기 잠금").click();
  await expect(input(page)).toBeEnabled();
  await input(page).fill("다시");
  await expect(input(page)).toHaveValue("다시");
  expect(problems).toEqual([]);
});

test("높이 — 줄이 늘면 입력 칸이 자라고 한도에서 멈춘다", async ({ page }) => {
  const h0 = await height(input(page));
  await input(page).fill(Array.from({ length: 5 }, (_, i) => `줄 ${i + 1}`).join("\n"));
  const h5 = await height(input(page));
  expect(h5).toBeGreaterThan(h0);

  await input(page).fill(Array.from({ length: 30 }, (_, i) => `줄 ${i + 1}`).join("\n"));
  const h30 = await height(input(page));
  expect(h30).toBeGreaterThanOrEqual(h5);
  const scroll = await input(page).evaluate((node) => ({ scroll: node.scrollHeight, client: node.clientHeight }));
  expect(scroll.scroll).toBeGreaterThan(scroll.client);

  const group = await section(page).locator('[data-slot="input-group"]').boundingBox();
  const button = await submit(page).boundingBox();
  if (!group || !button) throw new Error("요소가 그려지지 않았다");
  expect(button.x).toBeGreaterThanOrEqual(group.x);
  expect(button.y).toBeGreaterThanOrEqual(group.y);
  expect(button.x + button.width).toBeLessThanOrEqual(group.x + group.width);
  expect(button.y + button.height).toBeLessThanOrEqual(group.y + group.height);
  expect(problems).toEqual([]);
});

test("모양 — 토큰에서 나온다", async ({ page }) => {
  // 색은 transition-colors 로 바뀌므로 바뀐 뒤의 값은 poll 로 기다려 읽는다.
  const group = section(page).locator('[data-slot="input-group"]');
  expect(await style(group, "border-top-color")).toBe(await tokenColor(page, "--input"));
  expect(await style(group, "border-top-left-radius")).toBe(await tokenRadius(page, "--radius-control"));

  // 키보드 포커스 — 껍데기에 2px 파랑 outline, 입력 칸 자신에는 outline 이 없다.
  await control(page, "파일 첨부").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(input(page)).toBeFocused();
  await expect.poll(() => style(group, "outline-color")).toBe("rgb(59, 130, 246)");
  expect(await style(group, "outline-style")).toBe("solid");
  expect(await style(group, "outline-width")).toBe("2px");
  expect(await style(input(page), "outline-style")).toBe("none");

  // 막힌 보내기 · 보낼 수 있는 보내기 · 중지.
  await expect(submit(page)).toHaveAttribute("aria-disabled", "true");
  const muted = await tokenColor(page, "--muted");
  const mute = await tokenColor(page, "--color-mute");
  const primary = await tokenColor(page, "--primary");
  const hairline = await tokenColor(page, "--color-hairline-strong");
  await expect.poll(() => style(submit(page), "background-color")).toBe(muted);
  await expect.poll(() => style(submit(page), "color")).toBe(mute);
  await input(page).fill("질문");
  await expect(submit(page)).not.toHaveAttribute("aria-disabled", "true");
  await expect.poll(() => style(submit(page), "background-color")).toBe(primary);
  await input(page).press("Enter");
  await expect(submit(page)).toHaveAttribute("data-mode", "stop");
  await expect.poll(() => style(submit(page), "border-top-color")).toBe(hairline);
  expect(await height(submit(page))).toBe(32);
  expect(problems).toEqual([]);
});

test("그림 타일 — 붙인 그림 셋이 64px 로 한 줄에 놓이고, 지우면 다음 타일로 포커스가 간다", async ({ page }) => {
  for (let index = 0; index < 3; index += 1) await control(page, "그림 붙이기").click();
  const tiles = attachmentList(page).locator('[data-media-display="tile"]');
  await expect(attachmentList(page).getByRole("listitem")).toHaveCount(6);
  await expect(tiles).toHaveCount(3);
  const boxes = await Promise.all((await tiles.all()).map(async (tile) => (await tile.boundingBox())!));
  for (const box of boxes) expect([box.width, box.height, box.y]).toEqual([64, 64, boxes[0].y]);
  await expect(tiles.first().getByRole("img", { name: "photo-1.png, 1.2MB", exact: true })).toHaveCount(1);
  await control(page, "photo-1.png 첨부 삭제").press("Enter");
  await expect(control(page, "photo-2.png 첨부 삭제")).toBeFocused();
  expect(problems).toEqual([]);
});

test.describe("터치", () => {
  test.use({ hasTouch: true });

  test("그림 타일 — 터치에서 그림 가운데를 눌러도 남고, 삭제 면을 누르면 지워진다", async ({ page }) => {
    for (let index = 0; index < 3; index += 1) await control(page, "그림 붙이기").click();
    const tiles = attachmentList(page).locator('[data-media-display="tile"]');
    await expect(tiles).toHaveCount(3);
    const tap = async (dx: number, dy: number) => {
      const point = await tiles.first().evaluate((node, [x, y]) => {
        node.scrollIntoView({ block: "center" });
        const box = node.getBoundingClientRect();
        return { x: box.left + x, y: box.top + y };
      }, [dx, dy]);
      await page.touchscreen.tap(point.x, point.y);
    };
    await tap(32, 32);
    await expect(tiles).toHaveCount(3);
    // 가운데 누름이 뒤늦게 지웠다면 다음 누름이 둘째 그림을 지운다. 그래서 남은 이름까지 본다.
    await tap(48, 16);
    await expect(control(page, "photo-1.png 첨부 삭제")).toHaveCount(0);
    await expect(control(page, "photo-2.png 첨부 삭제")).toHaveCount(1);
    await expect(tiles).toHaveCount(2);
    expect(problems).toEqual([]);
  });
});
