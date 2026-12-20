import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 보증 목록 화면(guarantee.html)의 secret-input 구역 — #22 의 붙여넣기 전용 비밀 입력을
 * Next 없는 빌드 산출물(dist)에서 실제 조작으로 본다(Playwright Chromium).
 * 붙여넣기는 클립보드 권한을 준 뒤 navigator.clipboard.writeText + Cmd/Ctrl+V 로 한다.
 * 글자 없는 붙여넣기 · 끌어다 놓기 · 자동 고침 · 되돌리기는 합성 이벤트로만 본다.
 * 조합 글자는 CDP 가 만든 조합으로만 본다 — macOS 한글 입력기 · WKWebView 의 실제 이벤트는 재현하지 않는다.
 * 낭독은 낭독 영역의 문장 변화를 MutationObserver 로 모아서 본다(스크린 리더가 실제로 읽는 소리는 확인하지 않는다).
 */

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

const TOKEN = "tok-example-0001";
const NOTICE = "붙여넣기로만 넣을 수 있습니다. 값은 보관하지 않고, 제출하면 이 칸에서 지웁니다.";
const BLOCKED = "직접 입력할 수 없습니다. 붙여넣어 주세요.";
const PASTE_EMPTY = "붙여넣을 글자가 없습니다.";
const ERROR = "토큰이 맞지 않습니다. 다시 붙여넣어 주세요.";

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
  return page.locator('section[data-target="secret-input"]');
}

function field(page: Page) {
  return section(page).getByLabel("접속 토큰", { exact: true });
}

function root(page: Page) {
  return section(page).locator('[data-slot="secret-input"]').first();
}

function stateLine(page: Page) {
  return root(page).locator('[data-slot="secret-input-state"]');
}

function count(page: Page, id: string) {
  return section(page).getByTestId(id);
}

function control(page: Page, name: string) {
  return section(page).getByRole("button", { name, exact: true });
}

/** 칸의 값 길이. 값 자체는 검사 코드로 가져오지 않는다. */
async function length(locator: Locator) {
  return locator.evaluate((el: HTMLInputElement) => el.value.length);
}

/** 상태 줄의 글자 그대로(공백을 접지 않는다). */
async function stateText(page: Page) {
  return stateLine(page).evaluate((node) => node.textContent ?? "");
}

/** 실제 붙여넣기 — 클립보드에 쓰고 칸에 포커스를 둔 뒤 Cmd/Ctrl+V. */
async function paste(page: Page, text: string, target: Locator = field(page)) {
  await page.evaluate((t) => navigator.clipboard.writeText(t), text);
  await target.focus();
  await page.keyboard.press("ControlOrMeta+V");
}

/** 합성 paste 이벤트. 막혔으면 false. */
async function syntheticPaste(locator: Locator, text: string) {
  return locator.evaluate((el, t) => {
    const data = new DataTransfer();
    data.setData("text/plain", t);
    return el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);
}

/** 합성 beforeinput 이벤트. 막혔으면 false. */
async function beforeInput(locator: Locator, inputType: string) {
  return locator.evaluate(
    (el, t) => el.dispatchEvent(new InputEvent("beforeinput", { inputType: t, bubbles: true, cancelable: true })),
    inputType,
  );
}

/** 낭독 영역의 문장이 바뀔 때마다(같은 문장이라도 새 노드면) window.__secretLog 에 더한다. */
async function watchAnnouncements(page: Page) {
  await section(page).evaluate((node) => {
    const region = node.querySelector('[data-slot="secret-input-status"]');
    if (!region) throw new Error("낭독 영역이 없다");
    const log: string[] = [];
    (window as unknown as { __secretLog: string[] }).__secretLog = log;
    new MutationObserver((records) => {
      const text = region.textContent?.trim() ?? "";
      const added = records.some((record) => record.addedNodes.length > 0);
      if (text && (added || text !== log.at(-1))) log.push(text);
    }).observe(region, { childList: true, subtree: true, characterData: true });
  });
}

async function announcements(page: Page) {
  return page.evaluate(() => [...(window as unknown as { __secretLog: string[] }).__secretLog]);
}

async function style(locator: Locator, property: string) {
  return locator.evaluate((node, prop) => getComputedStyle(node).getPropertyValue(prop), property);
}

/** 클래스 하나를 준 탐침의 계산 색. */
async function classColor(page: Page, className: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.className = name;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, className);
}

/**
 * 입력 노드에서 뿌리까지 React fiber 의 조상 줄을 올라가며 memoizedProps · memoizedState 안의 문자열에
 * needle 이 있는 경로를 모은다. 형제 가지는 보지 않는다. fiber 키가 없으면 던진다.
 */
async function reactHits(locator: Locator, needle: string) {
  return locator.evaluate((el, target) => {
    const key = Object.keys(el).find((name) => name.startsWith("__reactFiber$"));
    if (!key) throw new Error("React fiber 키가 없다");
    const skip = new Set(["return", "child", "sibling", "alternate", "stateNode", "_owner", "_debugOwner"]);
    const hits: string[] = [];
    const seen = new Set<unknown>();
    const scan = (value: unknown, path: string, depth: number) => {
      if (value == null || depth > 6) return;
      if (typeof value === "string") {
        if (value.includes(target)) hits.push(path);
        return;
      }
      if (typeof value !== "object" || seen.has(value)) return;
      if (value instanceof Node || value === window) return;
      seen.add(value);
      for (const name of Object.keys(value)) {
        if (skip.has(name)) continue;
        // 훅 목록(next)을 따라가는 것은 깊이로 세지 않는다 — 뒤쪽 훅도 같은 깊이로 본다.
        const nextDepth = name === "next" ? depth : depth + 1;
        try {
          scan((value as Record<string, unknown>)[name], `${path}.${name}`, nextDepth);
        } catch {
          // 읽을 수 없는 속성은 건너뛴다.
        }
      }
    };
    type Fiber = { return: Fiber | null; alternate: Fiber | null; memoizedProps: unknown; memoizedState: unknown };
    const start = (el as unknown as Record<string, Fiber>)[key];
    let step = 0;
    for (let fiber: Fiber | null = start; fiber; fiber = fiber.return) {
      step += 1;
      for (const [label, node] of [["cur", fiber], ["alt", fiber.alternate]] as const) {
        if (!node) continue;
        scan(node.memoizedProps, `${label}@${step}.props`, 0);
        scan(node.memoizedState, `${label}@${step}.state`, 0);
      }
    }
    return hits;
  }, needle);
}

/** 칸에 닿은 input 이벤트의 수를 window.__secretInputs 에 센다(막힌 타자는 input 을 내지 않는다). */
async function countInputEvents(locator: Locator) {
  await locator.evaluate((el) => {
    const store = window as unknown as { __secretInputs: number };
    store.__secretInputs = 0;
    el.addEventListener("input", () => {
      store.__secretInputs += 1;
    }, { capture: true });
  });
}

async function inputEvents(page: Page) {
  return page.evaluate(() => (window as unknown as { __secretInputs: number }).__secretInputs);
}

test("타자 — 글자 키는 들어가지 않고 안내가 한 번만 낭독된다", async ({ page }) => {
  await watchAnnouncements(page);
  await countInputEvents(field(page));
  await field(page).focus();
  await page.keyboard.type("abc");
  expect(await length(field(page))).toBe(0);
  // beforeinput 에서 막혔다 — 값이 들어갔다가 지워진 것이 아니다.
  expect(await inputEvents(page)).toBe(0);
  await expect.poll(() => stateText(page)).toBe(BLOCKED);
  await expect.poll(() => announcements(page)).toEqual([BLOCKED]);

  // blur 로 안내가 내려간다. 낭독은 늘지 않는다.
  await control(page, "입력 취소").focus();
  await expect.poll(() => stateText(page)).toBe("");
  expect(await announcements(page)).toEqual([BLOCKED]);

  await field(page).focus();
  await page.keyboard.type("d");
  await expect.poll(() => announcements(page)).toEqual([BLOCKED, BLOCKED]);
  expect(await length(field(page))).toBe(0);

  // 양성 대조 — 이 칸에 값이 들어갈 수 있다.
  await paste(page, TOKEN);
  await expect.poll(() => length(field(page))).toBe(16);
  expect(problems).toEqual([]);
});

test("붙여넣기 — Cmd/Ctrl+V 로 들어가고, 다시 붙여넣으면 통째로 바뀐다", async ({ page }) => {
  await watchAnnouncements(page);
  await paste(page, TOKEN);
  await expect.poll(() => length(field(page))).toBe(16);
  await expect.poll(() => stateText(page)).toBe("붙여넣음 · 16자");
  await expect(count(page, "secret-filled")).toHaveText("예");
  await expect(root(page)).toHaveAttribute("data-state", "filled");
  await expect.poll(async () => (await announcements(page)).at(-1)).toBe("붙여넣음 · 16자");

  await paste(page, "abcdefg");
  await expect.poll(() => length(field(page))).toBe(7);
  await expect.poll(() => stateText(page)).toBe("붙여넣음 · 7자");

  // 한 줄 입력은 줄바꿈을 지운다.
  await paste(page, "ab\ncd\n");
  await expect.poll(() => length(field(page))).toBe(4);

  // 글자 없는 붙여넣기는 값을 건드리지 않는다.
  expect(await syntheticPaste(field(page), "")).toBe(false);
  expect(await length(field(page))).toBe(4);
  await expect.poll(() => stateText(page)).toBe(PASTE_EMPTY);
  await expect.poll(async () => (await announcements(page)).at(-1)).toBe(PASTE_EMPTY);
  expect(problems).toEqual([]);
});

test("지우기 — Backspace · Delete 는 값을 통째로 비운다", async ({ page }) => {
  await watchAnnouncements(page);
  await paste(page, TOKEN);
  await expect.poll(() => length(field(page))).toBe(16);
  await page.keyboard.press("Backspace");
  expect(await length(field(page))).toBe(0);
  await expect(count(page, "secret-filled")).toHaveText("아니오");
  await expect.poll(() => stateText(page)).toBe("");
  await expect.poll(async () => (await announcements(page)).at(-1)).toBe("지웠습니다");

  await paste(page, TOKEN);
  await expect.poll(() => length(field(page))).toBe(16);
  await page.keyboard.press("Delete");
  expect(await length(field(page))).toBe(0);
  await expect(count(page, "secret-filled")).toHaveText("아니오");

  // 빈 칸의 Backspace 는 낭독하지 않는다.
  const before = (await announcements(page)).length;
  await page.keyboard.press("Backspace");
  await paste(page, "abcdefg");
  await expect.poll(() => length(field(page))).toBe(7);
  // 붙여넣기 낭독 하나만 늘었다.
  await expect.poll(async () => (await announcements(page)).slice(before)).toEqual(["붙여넣음 · 7자"]);
  expect(problems).toEqual([]);
});

test("다른 입력 길 — 끌어다 놓기 · 자동 고침 · 되돌리기는 막히고 Enter 는 제출한다", async ({ page }) => {
  await paste(page, TOKEN);
  await expect.poll(() => length(field(page))).toBe(16);
  for (const inputType of [
    "insertText",
    "insertReplacementText",
    "insertFromDrop",
    "insertFromYank",
    "historyUndo",
    "insertFromPaste",
  ]) {
    expect(await beforeInput(field(page), inputType), inputType).toBe(false);
  }
  expect(await length(field(page))).toBe(16);

  // 양성 대조 — Enter 는 막지 않는다.
  expect(await beforeInput(field(page), "insertLineBreak")).toBe(true);
  expect(
    await field(page).evaluate((el) => el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true }))),
  ).toBe(false);
  expect(await length(field(page))).toBe(16);

  await field(page).focus();
  await page.keyboard.press("Enter");
  await expect(count(page, "secret-reads")).toHaveText("1");
  await expect(count(page, "secret-length")).toHaveText("16");
  await expect(count(page, "secret-result")).toHaveText("connected");
  expect(problems).toEqual([]);
});

test("막지 못한 입력 — 조합 글자와 스크립트가 넣은 값은 비워진다", async ({ page }) => {
  await field(page).focus();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "한", selectionStart: 1, selectionEnd: 1 });
  expect(await length(field(page))).toBe(0);
  // 조합이 칸에 닿았다는 증명 — 막힌 안내가 떴다.
  await expect.poll(() => stateText(page)).toBe(BLOCKED);
  await cdp.send("Input.insertText", { text: "한" });
  expect(await length(field(page))).toBe(0);

  await control(page, "입력 취소").focus();
  await expect.poll(() => stateText(page)).toBe("");
  await field(page).focus();
  await field(page).evaluate((el: HTMLInputElement) => {
    el.value = "auto";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(await length(field(page))).toBe(0);
  await expect(count(page, "secret-filled")).toHaveText("아니오");
  await expect.poll(() => stateText(page)).toBe(BLOCKED);
  expect(problems).toEqual([]);
});

test("제출 — 값을 한 번만 내주고 칸을 비운다", async ({ page }) => {
  await expect(control(page, "토큰 제출")).toBeDisabled();
  await paste(page, TOKEN);
  await expect(control(page, "토큰 제출")).toBeEnabled();
  await control(page, "토큰 제출").click();
  await expect(count(page, "secret-reads")).toHaveText("1");
  await expect(count(page, "secret-length")).toHaveText("16");
  await expect(count(page, "secret-result")).toHaveText("connected");
  expect(await length(field(page))).toBe(0);
  await expect(count(page, "secret-filled")).toHaveText("아니오");
  await expect.poll(() => stateText(page)).toBe("");
  await expect(root(page)).toHaveAttribute("data-state", "empty");

  await control(page, "다시 읽기").click();
  await expect(count(page, "secret-reads")).toHaveText("2");
  await expect(count(page, "secret-length")).toHaveText("0");
  expect(problems).toEqual([]);
});

/** 입력의 aria-describedby 가 가리키는 요소들의 data-slot(오류는 field-error). */
async function describedSlots(locator: Locator) {
  return locator.evaluate((el) =>
    (el.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .filter(Boolean)
      .map((id) => document.getElementById(id)?.getAttribute("data-slot") ?? `없음:${id}`),
  );
}

test("실패 — 틀린 값도 비워지고 오류가 칸에 이어진다", async ({ page }) => {
  await paste(page, "wrong-one");
  await expect(control(page, "토큰 제출")).toBeEnabled();
  await control(page, "토큰 제출").click();
  await expect(count(page, "secret-result")).toHaveText("failed");
  await expect(count(page, "secret-length")).toHaveText("9");
  expect(await length(field(page))).toBe(0);
  await expect(field(page)).toHaveAttribute("aria-invalid", "true");
  await expect(field(page)).toBeFocused();
  const alert = section(page).getByRole("alert");
  await expect(alert).toHaveCount(1);
  expect(await alert.evaluate((node) => node.textContent)).toBe(ERROR);
  expect(await describedSlots(field(page))).toEqual([
    "field-error",
    "secret-input-notice",
    "secret-input-state",
  ]);
  const ids = ((await field(page).getAttribute("aria-describedby")) ?? "").split(" ");
  expect(await page.evaluate((id) => document.getElementById(id)?.textContent, ids[0])).toBe(ERROR);
  expect(await page.evaluate((id) => document.getElementById(id)?.textContent, ids[1])).toBe(NOTICE);

  await paste(page, TOKEN);
  await expect(section(page).getByRole("alert")).toHaveCount(0);
  await expect(field(page)).not.toHaveAttribute("aria-invalid");
  expect(await describedSlots(field(page))).toEqual(["secret-input-notice", "secret-input-state"]);
  await control(page, "토큰 제출").click();
  await expect(count(page, "secret-result")).toHaveText("connected");
  expect(problems).toEqual([]);
});

test("취소 — clear() 가 값을 버린다", async ({ page }) => {
  await paste(page, TOKEN);
  await expect.poll(() => length(field(page))).toBe(16);
  await control(page, "입력 취소").click();
  expect(await length(field(page))).toBe(0);
  await expect(count(page, "secret-filled")).toHaveText("아니오");
  await expect(count(page, "secret-reads")).toHaveText("0");
  await expect(count(page, "secret-length")).toHaveText("없음");
  await expect(control(page, "토큰 제출")).toBeDisabled();
  expect(problems).toEqual([]);
});

test("닫힘 — 대화상자가 닫히면 떼어진 입력 요소의 값도 비어 있다", async ({ page }) => {
  await control(page, "대화상자에서 넣기").click();
  const dialog = page.getByRole("dialog", { name: "토큰 넣기" });
  const inner = dialog.getByLabel("대화상자 토큰", { exact: true });
  await paste(page, TOKEN, inner);
  await inner.evaluate((el) => {
    (window as unknown as { __secretNode: HTMLInputElement }).__secretNode = el as HTMLInputElement;
  });
  // 양성 대조 — 닫기 전에는 값이 있다.
  await expect.poll(() => length(inner)).toBe(16);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const node = (window as unknown as { __secretNode: HTMLInputElement }).__secretNode;
      return { connected: node.isConnected, length: node.value.length };
    }),
  ).toEqual({ connected: false, length: 0 });

  await control(page, "대화상자에서 넣기").click();
  await expect(dialog).toHaveCount(1);
  expect(await length(dialog.getByLabel("대화상자 토큰", { exact: true }))).toBe(0);
  expect(problems).toEqual([]);
});

test("보관하지 않음 — 값이 문서 · React 상태 · 콘솔에 없다", async ({ page }) => {
  const LEAK = "tok-LEAK-CHECK-7731";
  const messages: string[] = [];
  page.on("console", (message) => messages.push(message.text()));

  await paste(page, LEAK);
  await expect.poll(() => length(field(page))).toBe(LEAK.length);
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(LEAK);
  expect(await reactHits(field(page), LEAK)).toEqual([]);
  // 양성 대조 — 같은 훑기가 라벨 prop 을 찾는다.
  expect((await reactHits(field(page), "접속 토큰")).length).toBeGreaterThan(0);

  await control(page, "토큰 제출").click();
  await expect(count(page, "secret-result")).toHaveText("failed");
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(LEAK);
  expect(await reactHits(field(page), LEAK)).toEqual([]);
  // 양성 대조 — 같은 훑기가 예제의 결과 상태를 찾는다.
  expect((await reactHits(field(page), "failed")).length).toBeGreaterThan(0);

  expect(messages.filter((text) => text.includes(LEAK))).toEqual([]);
  expect(problems).toEqual([]);
});

test("이름과 속성 — 라벨로 찾고, 가려지고, Tab 으로 닿는다", async ({ page }) => {
  await expect(field(page)).toHaveAttribute("type", "password");
  await expect(field(page)).toHaveAttribute("autocomplete", "off");
  await expect(field(page)).not.toHaveAttribute("name");
  await expect(field(page)).not.toHaveAttribute("value");
  expect(await describedSlots(field(page))).toEqual(["secret-input-notice", "secret-input-state"]);

  const status = section(page).locator('[data-slot="secret-input-status"]').first();
  await expect(status).toHaveAttribute("role", "status");
  await expect(status).toHaveAttribute("aria-live", "polite");
  expect(await status.evaluate((node) => node.tagName)).toBe("DIV");

  await field(page).focus();
  await page.keyboard.press("Tab");
  await expect(control(page, "입력 취소")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(field(page)).toBeFocused();
  expect(problems).toEqual([]);
});

test("잠금 — 비활성이면 입력이 잠기고 값은 남는다", async ({ page }) => {
  await paste(page, TOKEN);
  await expect.poll(() => length(field(page))).toBe(16);
  await control(page, "입력 잠금").click();
  await expect(field(page)).toBeDisabled();
  expect(await length(field(page))).toBe(16);
  await expect(count(page, "secret-filled")).toHaveText("예");

  await control(page, "입력 잠금").click();
  await expect(field(page)).toBeEnabled();
  await paste(page, "abcdefg");
  await expect.poll(() => length(field(page))).toBe(7);
  expect(problems).toEqual([]);
});

test("모양 — Input 과 같은 토큰에서 나온다", async ({ page }) => {
  const reference = page.locator('section[data-target="input"]').getByRole("textbox", { name: "검색어" });
  for (const property of [
    "border-top-color",
    "border-top-left-radius",
    "height",
    "padding-left",
    "font-size",
    "background-color",
  ]) {
    expect(await style(field(page), property), property).toBe(await style(reference, property));
  }

  // 키보드 포커스 — 2px 파랑 outline.
  await control(page, "입력 취소").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(field(page)).toBeFocused();
  await expect.poll(() => style(field(page), "outline-color")).toBe("rgb(59, 130, 246)");
  expect(await style(field(page), "outline-style")).toBe("solid");
  expect(await style(field(page), "outline-width")).toBe("2px");

  const muted = await classColor(page, "text-muted-foreground");
  expect(await style(root(page).locator('[data-slot="secret-input-notice"]'), "color")).toBe(muted);

  // 실패 상태의 테두리는 오류 색이다. 색은 transition-colors 로 바뀌므로 poll 로 기다려 읽는다.
  await paste(page, "wrong-one");
  await control(page, "토큰 제출").click();
  await expect(field(page)).toHaveAttribute("aria-invalid", "true");
  const destructive = await classColor(page, "text-destructive");
  await expect.poll(() => style(field(page), "border-top-color")).toBe(destructive);
  expect(await style(root(page).locator('[data-slot="secret-input-notice"]'), "color")).toBe(muted);
  expect(problems).toEqual([]);
});
