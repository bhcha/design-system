import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 chat-message 구역 — #19 의 대화 메시지와 도구 승인 요청을
 * Next 없는 빌드 산출물(dist)에서 실제 조작으로 본다.
 * 낭독은 낭독 영역([data-slot=chat-message-status])의 문장 변화를 MutationObserver 로 모아서 본다
 * (스크린 리더가 실제로 읽는 소리는 여기서 확인하지 않는다).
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
  return page.locator('section[data-target="chat-message"]');
}

function list(page: Page) {
  return section(page).getByRole("list", { name: "대화 예시" });
}

function request(page: Page, name: string) {
  return list(page).getByRole("group", { name: new RegExp(name) });
}

function control(page: Page, name: string) {
  return section(page).getByRole("button", { name, exact: true });
}

function input(page: Page) {
  return section(page).getByRole("textbox", { name: "질문 입력" });
}

function decisions(page: Page) {
  return section(page).getByTestId("chat-decisions");
}

function stateLine(group: Locator) {
  return group.locator('[data-slot="chat-tool-state"]');
}

/** 낭독 영역의 문장이 바뀔 때마다(같은 문장이라도 새 노드면) window.__chatLog 에 더한다. */
async function watchAnnouncements(page: Page) {
  await section(page).evaluate((root) => {
    const region = root.querySelector('[data-slot="chat-message-status"]');
    if (!region) throw new Error("낭독 영역이 없다");
    const log: string[] = [];
    (window as unknown as { __chatLog: string[] }).__chatLog = log;
    new MutationObserver((records) => {
      const text = region.textContent?.trim() ?? "";
      const added = records.some((record) => record.addedNodes.length > 0);
      if (text && (added || text !== log.at(-1))) log.push(text);
    }).observe(region, { childList: true, subtree: true, characterData: true });
  });
}

async function announcements(page: Page) {
  return page.evaluate(() => [...(window as unknown as { __chatLog: string[] }).__chatLog]);
}

async function activeIsBody(page: Page) {
  return page.evaluate(() => document.activeElement === document.body);
}

/** 승인 요청 하나를 띄우고 나타날 때까지 기다린다. */
async function showRequest(page: Page, name: string) {
  await control(page, "승인 요청 띄우기").click();
  await expect(request(page, name)).toBeVisible();
  return request(page, name);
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

async function style(locator: Locator, property: string) {
  return locator.evaluate((node, prop) => getComputedStyle(node).getPropertyValue(prop), property);
}

test("대화 — 발화자가 글자로 적히고 항목 종류가 구분된다", async ({ page }) => {
  const items = list(page).getByRole("listitem");
  await expect(items).toHaveCount(4);
  const kinds = await items.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("data-sender") ?? node.getAttribute("data-slot")),
  );
  expect(kinds).toEqual(["user", "notice", "chat-tool-call", "chat-tool-call"]);
  const texts = await items.evaluateAll((nodes) => nodes.map((node) => node.textContent ?? ""));
  expect(texts[0].startsWith("나")).toBe(true);
  expect(texts[1].startsWith("알림")).toBe(true);
  expect(texts[2].startsWith("도구 호출")).toBe(true);
  expect(texts[3].startsWith("도구 호출")).toBe(true);

  await control(page, "응답 시작").click();
  await expect(items).toHaveCount(5);
  expect((await items.nth(4).textContent())?.startsWith("어시스턴트")).toBe(true);
  await expect(items.nth(4)).toHaveAttribute("data-sender", "assistant");

  // 자리로 구분하지 않는다 — 모든 항목이 같은 왼쪽 끝에서 시작한다.
  const lefts = await items.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().left));
  for (const left of lefts) expect(Math.abs(left - lefts[0])).toBeLessThanOrEqual(1);

  const userSurface = items.nth(0).locator('[data-slot="chat-message-body"] [data-slot="card"]');
  expect(await style(userSurface, "background-color")).toBe(await tokenColor(page, "--muted"));
  const assistantBody = items.nth(4).locator('[data-slot="chat-message-body"]');
  await expect(assistantBody.locator('[data-slot="card"]')).toHaveCount(0);
  expect(await style(assistantBody, "background-color")).toBe("rgba(0, 0, 0, 0)");
  expect(await style(assistantBody.locator("> div"), "background-color")).toBe("rgba(0, 0, 0, 0)");
  expect(problems).toEqual([]);
});

test("대화 — 도구 결과와 오류가 글자와 아이콘으로 다르다", async ({ page }) => {
  const read = request(page, "read_file");
  const tests = request(page, "run_tests");
  await expect(list(page).getByRole("group", { name: "도구 호출 read_file", exact: true })).toHaveCount(1);
  await expect(stateLine(read)).toHaveText("결과");
  await expect(stateLine(tests)).toHaveText("오류");
  await expect(list(page).locator('[data-slot="chat-tool-call"]').nth(0)).toHaveAttribute("data-state", "result");
  await expect(list(page).locator('[data-slot="chat-tool-call"]').nth(1)).toHaveAttribute("data-state", "error");

  const icons = [stateLine(read).locator("svg"), stateLine(tests).locator("svg")];
  for (const icon of icons) {
    await expect(icon).toHaveCount(1);
    await expect(icon).toHaveAttribute("aria-hidden", "true");
  }
  const [readIcon, testsIcon] = await Promise.all(icons.map((icon) => icon.evaluate((node) => node.outerHTML)));
  expect(readIcon).not.toBe(testsIcon);

  await expect(read.locator('[data-slot="chat-tool-args"]')).toHaveText('{ "path": "README.md" }');
  await expect(tests.locator('[data-slot="chat-tool-args"]')).toHaveText('{ "watch": false }');
  await expect(read.locator('[data-slot="chat-tool-output"]')).toContainText("README.md 를 읽었습니다 (42줄)");
  await expect(tests.locator('[data-slot="chat-tool-output"]')).toContainText("명령이 종료 코드 1 로 끝났습니다");
  await expect(read.getByRole("button")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("대화 — 생성 시작과 완료를 한 번씩만 알리고 토큰은 알리지 않는다", async ({ page }) => {
  await watchAnnouncements(page);
  await control(page, "응답 시작").click();
  const assistant = list(page).locator('[data-sender="assistant"]');
  await expect(assistant).toHaveAttribute("aria-busy", "true");
  await expect(assistant.getByText("생성 중", { exact: true })).toBeVisible();

  for (let i = 0; i < 5; i += 1) await control(page, "토큰 추가").click();
  await expect(assistant.locator('[data-slot="chat-message-body"]')).toHaveText("디자인 시스템 저장소입니다.");
  expect(await announcements(page)).toEqual(["어시스턴트 응답 생성 중"]);

  await control(page, "응답 완료").click();
  await expect(assistant).not.toHaveAttribute("aria-busy", /.*/);
  await expect(assistant.getByText("생성 중", { exact: true })).toHaveCount(0);
  await expect.poll(() => announcements(page)).toEqual(["어시스턴트 응답 생성 중", "어시스턴트 응답 완료"]);

  // 낭독 영역은 구역 안에 하나이고, 목록은 live region 이 아니다.
  const live = section(page).locator("[aria-live]");
  await expect(live).toHaveCount(1);
  await expect(live).toHaveAttribute("role", "status");
  await expect(live).toHaveAttribute("aria-live", "polite");
  await expect(live.getByRole("list")).toHaveCount(0);
  expect(await list(page).evaluate((node) => node.closest("[aria-live]"))).toBeNull();
  await expect(section(page).locator('[role="log"]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("승인 요청 — 요청마다 이름 · 인자 · 두 버튼이 한 묶음이고, 한 요청에 답해도 다른 요청은 그대로다", async ({ page }) => {
  await control(page, "승인 요청 띄우기").click();
  await control(page, "승인 요청 띄우기").click();
  const remove = request(page, "delete_file");
  const mail = request(page, "send_email");
  await expect(remove).toBeVisible();
  await expect(mail).toBeVisible();

  for (const [group, name, args] of [
    [remove, "delete_file", '{ "path": "notes/old.md" }'],
    [mail, "send_email", '{ "to": "team@example.com" }'],
  ] as const) {
    await expect(group.locator('[data-slot="chat-tool-name"]')).toHaveText(name);
    await expect(group.locator('[data-slot="chat-tool-args"]')).toHaveText(args);
    await expect(stateLine(group)).toHaveText("승인 대기");
    for (const label of ["승인", "거절"]) {
      const button = group.getByRole("button", { name: label, exact: true });
      await expect(button).toHaveCount(1);
      const described = await button.evaluate((node) =>
        (node.getAttribute("aria-describedby") ?? "")
          .split(/\s+/)
          .filter(Boolean)
          .map((id) => document.getElementById(id)?.textContent ?? null),
      );
      expect(described).toEqual([name]);
    }
  }

  await remove.getByRole("button", { name: "거절", exact: true }).click();
  await expect(remove.getByRole("button")).toHaveCount(0);
  await expect(stateLine(remove)).toHaveText("거절됨");
  await expect(mail.getByRole("button")).toHaveCount(2);
  await expect(stateLine(mail)).toHaveText("승인 대기");
  expect(problems).toEqual([]);
});

test("승인 요청 — 입력 칸에서 Shift+Tab 으로 거절 · 승인에 닿고 Enter 로 답한다", async ({ page }) => {
  const remove = await showRequest(page, "delete_file");
  const approve = remove.getByRole("button", { name: "승인", exact: true });
  const deny = remove.getByRole("button", { name: "거절", exact: true });

  await input(page).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(deny).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(approve).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(deny).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(approve).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(decisions(page)).toHaveText("결정: delete_file 승인 · 1회");

  // 다른 요청은 Space 로 답한다.
  const mail = await showRequest(page, "send_email");
  await input(page).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(mail.getByRole("button", { name: "거절", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(mail.getByRole("button", { name: "승인", exact: true })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(decisions(page)).toHaveText("결정: send_email 승인 · 2회");
  await expect(mail.getByRole("button")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("승인 요청 — 나타나도 입력 칸의 포커스와 입력이 그대로다", async ({ page }) => {
  await watchAnnouncements(page);
  await control(page, "승인 요청 띄우기").click();
  await input(page).click();
  await page.keyboard.type("안녕");
  // 요청은 입력 칸에 글자를 친 뒤에 나타난다.
  await expect(request(page, "delete_file")).toHaveCount(0);
  await expect(request(page, "delete_file")).toBeVisible();
  await expect(input(page)).toBeFocused();
  await expect(input(page)).toHaveValue("안녕");
  await page.keyboard.type("하세요");
  await expect(input(page)).toHaveValue("안녕하세요");
  const announced = await announcements(page);
  expect(announced.filter((text) => text === "도구 승인 요청 delete_file")).toHaveLength(1);

  // 생성 시작도 입력 칸의 포커스를 옮기지 않는다.
  await control(page, "응답 시작").dispatchEvent("click");
  await expect(list(page).locator('[data-sender="assistant"]')).toHaveAttribute("aria-busy", "true");
  await expect(input(page)).toBeFocused();
  expect(problems).toEqual([]);
});

test("승인 요청 — 답하면 버튼이 사라지고 포커스가 입력 칸으로 간다. 입력 칸이 잠겨 있으면 상태 줄로 간다", async ({ page }) => {
  await watchAnnouncements(page);

  // (가) 키보드로 승인
  const remove = await showRequest(page, "delete_file");
  await input(page).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(remove.getByRole("button", { name: "승인", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(remove.getByRole("button")).toHaveCount(0);
  await expect(stateLine(remove)).toHaveText("승인됨");
  await expect(input(page)).toBeFocused();
  expect(await activeIsBody(page)).toBe(false);
  await expect
    .poll(async () => (await announcements(page)).filter((text) => text === "delete_file 승인됨"))
    .toHaveLength(1);

  // (나) 포인터로 거절
  const mail = await showRequest(page, "send_email");
  await mail.getByRole("button", { name: "거절", exact: true }).click();
  await expect(mail.getByRole("button")).toHaveCount(0);
  await expect(stateLine(mail)).toHaveText("거절됨");
  await expect(input(page)).toBeFocused();

  // (다) 입력 칸이 잠겨 있으면 상태 줄로
  await control(page, "입력 잠금").click();
  await expect(input(page)).toBeDisabled();
  await control(page, "승인 요청 띄우기").click();
  const third = list(page).locator('[data-slot="chat-tool-call"][data-state="approval"]');
  await expect(third).toHaveCount(1);
  await third.getByRole("button", { name: "승인", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(third).toHaveCount(0);
  expect(await activeIsBody(page)).toBe(false);
  const focusedState = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      slot: active?.getAttribute("data-slot") ?? null,
      state: active?.closest('[data-slot="chat-tool-call"]')?.getAttribute("data-state") ?? null,
      last: active?.closest('[data-slot="chat-tool-call"]') ===
        [...document.querySelectorAll('[data-slot="chat-tool-call"]')].at(-1),
    };
  });
  expect(focusedState).toEqual({ slot: "chat-tool-state", state: "approved", last: true });
  expect(problems).toEqual([]);
});

test("승인 요청 — 같은 순간에 두 번 눌러도 결정은 한 번이다", async ({ page }) => {
  await watchAnnouncements(page);
  const remove = await showRequest(page, "delete_file");
  await remove.locator('[data-slot="chat-tool-actions"]').evaluate((node) => {
    const [approve, deny] = node.querySelectorAll("button");
    approve.click();
    deny.click();
    approve.click();
  });
  await expect(decisions(page)).toHaveText("결정: delete_file 승인 · 1회");
  await expect(remove.getByRole("button")).toHaveCount(0);
  await expect(stateLine(remove)).toHaveText("승인됨");
  await expect.poll(() => announcements(page)).toContain("delete_file 승인됨");
  const announced = await announcements(page);
  expect(announced.filter((text) => text.startsWith("delete_file "))).toEqual(["delete_file 승인됨"]);
  expect(problems).toEqual([]);
});

test("대화 — 모양이 토큰에서 나온다", async ({ page }) => {
  const remove = await showRequest(page, "delete_file");
  const card = remove;
  expect(await style(card, "border-radius")).toBe("12px");
  expect(await style(card, "background-color")).toBe(await tokenColor(page, "--card"));

  const approve = remove.getByRole("button", { name: "승인", exact: true });
  const deny = remove.getByRole("button", { name: "거절", exact: true });
  expect((await approve.boundingBox())?.height).toBe(32);
  expect(await style(approve, "background-color")).toBe(await tokenColor(page, "--primary"));
  expect(await style(deny, "border-top-color")).toBe(await tokenColor(page, "--color-hairline-strong"));

  const args = remove.locator('[data-slot="chat-tool-args"]');
  expect(await style(args, "background-color")).toBe(await tokenColor(page, "--muted"));
  expect((await style(args, "font-family")).toLowerCase()).toContain("monospace");

  await input(page).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(approve).toBeFocused();
  expect(await style(approve, "outline-width")).toBe("2px");
  // 버튼의 색 전환(duration-fast)이 끝난 뒤의 값을 본다.
  await expect.poll(() => style(approve, "outline-color")).toBe("rgb(59, 130, 246)");
  expect(problems).toEqual([]);
});
