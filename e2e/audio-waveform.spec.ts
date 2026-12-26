import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/** AudioWaveform(#125) — 위치 옮기기, 폭에 따른 막대 수, 상태, 대비. 녹음 표시(#130). */

const section = (page: Page) => page.locator('section[aria-labelledby="audio-waveform"]');
const row = (page: Page, name: string) => section(page).getByRole("group", { name, exact: true });
const control = (root: Locator) => root.locator('[data-slot="audio-waveform-control"]');
const bars = (root: Locator) => root.locator('[data-slot="audio-waveform-bar"]');

async function open(page: Page) {
  await page.goto("/design", { waitUntil: "networkidle" });
  // 명령 목록 표본(cmdk)은 살아날 때 첫 항목을 고르며 문서를 스크롤한다. 그 뒤에 자리를 잰다.
  await expect(page.locator('[data-slot="command-item"][aria-selected="true"]').first()).toBeVisible({ timeout: 20_000 });
  await row(page, "음성 메모").scrollIntoViewIfNeeded();
}

test("키보드 — 방향키 1초, Shift+방향키와 PageUp · PageDown 5초, Home · End 양 끝이고 시간으로 읽힌다", async ({ page }) => {
  await open(page);
  const root = row(page, "음성 메모");
  const slider = root.getByRole("slider", { name: "재생 위치" });
  const at = (time: string) => expect(slider).toHaveAttribute("aria-valuetext", `${time} / 01:05`);
  await slider.focus();
  await at("00:26");
  for (const [key, time] of [
    ["ArrowRight", "00:27"], ["ArrowUp", "00:28"], ["ArrowLeft", "00:27"], ["ArrowDown", "00:26"],
    ["Shift+ArrowRight", "00:31"], ["PageDown", "00:26"], ["PageUp", "00:31"], ["Shift+ArrowLeft", "00:26"],
    ["End", "01:05"], ["ArrowRight", "01:05"], ["ArrowLeft", "01:04"], ["Home", "00:00"], ["ArrowLeft", "00:00"],
  ]) {
    await page.keyboard.press(key);
    await at(time);
  }
  await expect(root.locator('[data-slot="audio-waveform-time"]')).toHaveText("00:00 / 01:05");
  await expect(section(page).getByTestId("audio-committed").first()).toHaveText("0.00");
  await expect(control(root)).toHaveCSS("outline-width", "2px");
  await expect(control(root)).toHaveCSS("outline-style", "solid");
});

test("보조 기술이 값을 한 칸 올리면 방향키와 같은 간격으로 움직인다", async ({ page }) => {
  await open(page);
  const slider = row(page, "음성 메모").getByRole("slider");
  await slider.evaluate((node: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(node, String(node.valueAsNumber + Number(node.step)));
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(slider).toHaveAttribute("aria-valuetext", "00:27 / 01:05");
});

test("누른 자리와 끈 자리로 가고, 놓을 때 정한 위치가 한 번 온다", async ({ page }) => {
  await open(page);
  const root = row(page, "음성 메모");
  const slider = root.getByRole("slider");
  const committed = section(page).getByTestId("audio-committed").first();
  const box = (await control(root).boundingBox())!;
  const x = (ratio: number) => box.x + box.width * ratio;
  const y = box.y + box.height / 2;
  await page.mouse.click(x(0.5), y);
  await expect(slider).toHaveAttribute("aria-valuetext", "00:32 / 01:05");
  // 1초 단위로 반올림되지 않는다(65.4 / 2 = 32.7).
  expect(Number(await committed.textContent())).toBeCloseTo(32.7, 0);
  expect((await committed.textContent())!.endsWith(".00")).toBe(false);
  const settled = await committed.textContent();
  await page.mouse.move(x(0.5), y);
  await page.mouse.down();
  await page.mouse.move(x(0.75), y, { steps: 5 });
  await expect(slider).toHaveAttribute("aria-valuetext", /^00:(48|49) \//);
  await expect(committed).toHaveText(settled!);
  await page.mouse.up();
  await expect(committed).not.toHaveText(settled!);
  const played = await bars(root).evaluateAll((all) => all.filter((bar) => bar.getAttribute("data-state") === "played").length / all.length);
  expect(played).toBeCloseTo(0.75, 1);
});

test("재생 버튼은 같은 버튼으로 이름만 바뀌고, 빼기는 이름에 메모가 있다", async ({ page }) => {
  await open(page);
  const root = row(page, "음성 메모");
  await root.getByRole("button", { name: "재생", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(root.getByRole("button", { name: "일시정지" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(root.getByRole("slider")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(root.getByRole("button", { name: "음성 메모 빼기" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(section(page).getByTestId("audio-removed").first()).toHaveText("1");
});

test("폭이 줄면 막대 수가 줄고, 겹치거나 가로로 넘치지 않는다", async ({ page }) => {
  await open(page);
  const root = row(page, "음성 메모");
  const counts: number[] = [];
  for (const width of [520, 320, 240, 180]) {
    await root.evaluate((node, value) => { node.style.width = `${value}px`; }, width);
    await expect.poll(() => root.evaluate((node) => node.getBoundingClientRect().width)).toBe(width);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const seen = await root.evaluate((node) => {
      const rects = [...node.querySelectorAll('[data-slot="audio-waveform-bar"]')].map((bar) => bar.getBoundingClientRect());
      const edge = node.getBoundingClientRect().right;
      return {
        count: rects.length,
        overflow: node.scrollWidth - node.clientWidth,
        gap: Math.min(...rects.slice(1).map((rect, index) => rect.left - rects[index].right)),
        thin: Math.min(...rects.map((rect) => rect.width)),
        inside: [...node.children].every((child) => child.getBoundingClientRect().right <= edge),
      };
    });
    expect(seen.overflow).toBe(0);
    expect(seen.inside).toBe(true);
    expect(seen.gap).toBeGreaterThanOrEqual(1.9);
    expect(seen.thin).toBeCloseTo(2, 1);
    counts.push(seen.count);
  }
  expect(counts[0]).toBe(64);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
  expect(counts[3]).toBeLessThan(counts[1]);
});

test("보기만 하는 파형은 이름에 시간이 든 그림이고 Tab 이 서지 않는다", async ({ page }) => {
  await open(page);
  const root = row(page, "보기만");
  await expect(root.getByRole("img", { name: "재생 위치, 00:40 / 01:05" })).toBeVisible();
  await expect(root.getByRole("slider")).toHaveCount(0);
});

test("상태 — 길이 확인 전 · 불러오는 중 · 재생할 수 없음 · 비활성", async ({ page }) => {
  await open(page);
  const unknown = row(page, "길이 확인 전");
  await expect(unknown.getByRole("slider")).toBeDisabled();
  await expect(unknown.getByRole("slider")).toHaveAttribute("aria-valuetext", "길이 확인 전");
  await expect(unknown.locator('[data-slot="audio-waveform-time"]')).toHaveText("--:-- / --:--");
  const loading = row(page, "불러오는 메모");
  await expect(loading.getByRole("status")).toHaveText("소리를 불러오는 중");
  await expect(loading.getByRole("button", { name: "재생", exact: true })).toHaveAttribute("aria-busy", "true");
  const failed = row(page, "재생할 수 없는 메모");
  const play = failed.getByRole("button", { name: "재생", exact: true });
  await expect(play).toHaveAttribute("aria-disabled", "true");
  await expect(play).toHaveAccessibleDescription("재생할 수 없음");
  await expect(failed.getByText("재생할 수 없음")).toBeVisible();
  await expect(failed.getByRole("button", { name: "재생할 수 없는 메모 빼기" })).toBeEnabled();
  for (const button of await row(page, "비활성 메모").getByRole("button").all()) await expect(button).toBeDisabled();
  const { violations } = await new AxeBuilder({ page }).include('section[aria-labelledby="audio-waveform"]').analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

test("파형에 포커스가 있는 채로 오류가 되면 재생 버튼으로 옮긴다", async ({ page }) => {
  await open(page);
  const root = row(page, "뒤가 깨진 메모");
  await root.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(root.getByRole("status")).toHaveText("재생할 수 없음");
  await expect(root.getByRole("button", { name: "재생", exact: true })).toBeFocused();
  await root.getByRole("button", { name: "뒤가 깨진 메모 빼기" }).click();
  await expect(root.getByRole("slider")).toBeEnabled();
  // 다시 옮길 수 있게 되어도 포커스는 누른 버튼에 남는다.
  await expect(root.getByRole("button", { name: "뒤가 깨진 메모 빼기" })).toBeFocused();
});

/** 두 색을 캔버스에 칠해 읽은 값의 대비. 반투명 색은 바탕 위에 겹친다. */
const contrasts = (root: Locator, strong = "played", soft = "rest") =>
  root.evaluate((node, states) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const layers: string[] = [];
    for (let at: Element | null = node; at; at = at.parentElement) layers.unshift(getComputedStyle(at).backgroundColor);
    const luminance = (extra?: string) => {
      context.fillStyle = "white";
      context.fillRect(0, 0, 1, 1);
      for (const color of extra ? [...layers, extra] : layers) {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const color = (state: string) => getComputedStyle(node.querySelector(`[data-state="${state}"]`)!).backgroundColor;
    const [ground, played, rest] = [luminance(), luminance(color(states.strong)), luminance(color(states.soft))];
    return { restOnGround: ratio(rest, ground), playedOnRest: ratio(played, rest), playedOnGround: ratio(played, ground) };
  }, { strong, soft });

for (const [name, url] of [["앱 톤 어두움", "/design/tone-page"], ["앱 톤 밝음", "/design/tone-page?theme=light"], ["기본", "/design"]]) {
  test(`${name} — 재생한 막대 · 남은 막대 · 바탕이 서로 3:1 이상이다`, async ({ page }) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const root = page.getByRole("group", { name: "음성 메모", exact: true });
    const seen = await contrasts(root);
    expect(seen.restOnGround).toBeGreaterThanOrEqual(3);
    expect(seen.playedOnRest).toBeGreaterThanOrEqual(3);
  });
}

test("강제 색상에서도 재생한 막대와 남은 막대, 위치 선이 보인다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page);
  const root = row(page, "음성 메모");
  const color = (locator: Locator) => locator.evaluate((node) => getComputedStyle(node).backgroundColor);
  const ground = await color(page.locator("body"));
  const played = await color(root.locator('[data-state="played"]').first());
  const rest = await color(root.locator('[data-state="rest"]').first());
  const line = await color(root.locator('[data-slot="audio-waveform-thumb"]'));
  expect(new Set([ground, played, rest]).size).toBe(3);
  expect(line).not.toBe(ground);
});

test.describe("터치", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("버튼과 파형의 누르는 자리가 44px 이상이다", async ({ page }) => {
    await open(page);
    const root = row(page, "음성 메모");
    for (const target of [control(root), ...(await root.getByRole("button").all())]) {
      expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe("녹음 표시 (#130)", () => {
  const states = (root: Locator) => bars(root).evaluateAll((all) => [...new Set(all.map((bar) => bar.getAttribute("data-state")))]);
  const heights = (root: Locator) => bars(root).evaluateAll((all) => all.map((bar) => (bar as HTMLElement).style.height));

  test("일시정지하고 이어 가도 같은 버튼에 포커스가 남고 상태만 알린다", async ({ page }) => {
    await open(page);
    const root = row(page, "음성 녹음");
    await expect(root.getByRole("slider")).toHaveCount(0);
    await expect(root.getByRole("img")).toHaveCount(0);
    await expect(root.getByRole("status")).toHaveText("녹음 중");
    expect(await states(root)).toEqual(["live"]);
    await root.getByRole("button", { name: "녹음 일시정지", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(root.getByRole("button", { name: "녹음 계속" })).toBeFocused();
    await expect(root.getByRole("status")).toHaveText("녹음 일시정지됨");
    expect(await states(root)).toEqual(["paused"]);
    await page.keyboard.press("Enter");
    await expect(root.getByRole("status")).toHaveText("녹음 중");
  });

  test("새 값은 오른쪽 끝에 붙고 나머지가 한 칸씩 밀리며, 막대 수와 상태 글은 그대로다", async ({ page }) => {
    await open(page);
    const root = row(page, "좁은 녹음");
    const before = await heights(root);
    expect(before.length).toBeLessThan(64);
    await section(page).locator('[data-specimen-state="녹음 — 좁은 폭"]').getByRole("button", { name: "1초 뒤" }).click();
    await expect(root.getByText("0:00:17 / 1:30:00")).toBeVisible();
    expect(await heights(root)).toEqual([...before.slice(1), "100%"]);
    await expect(root.getByRole("status")).toHaveText("녹음 중");
  });

  test("값이 모자라도 막대 수는 폭이 정하고, 최신 값이 오른쪽에 있다", async ({ page }) => {
    await open(page);
    const started = await heights(row(page, "막 시작한 녹음"));
    const empty = await heights(row(page, "소리가 오지 않은 녹음"));
    expect(started).toHaveLength(empty.length);
    expect(new Set(empty)).toEqual(new Set(["0%"]));
    expect(new Set(started.slice(0, -12))).toEqual(new Set(["0%"]));
    expect(started.slice(-12).every((height) => height !== "0%")).toBe(true);
  });

  test("폭이 줄면 막대 수가 줄고 가로로 넘치지 않는다", async ({ page }) => {
    await open(page);
    for (const name of ["음성 녹음", "버튼 없는 녹음"]) {
      const root = row(page, name);
      const counts: number[] = [];
      for (const width of [520, 320, 240, 180]) {
        await root.evaluate((node, value) => { node.style.width = `${value}px`; }, width);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const seen = await root.evaluate((node) => {
          const rects = [...node.querySelectorAll('[data-slot="audio-waveform-bar"]')].map((bar) => bar.getBoundingClientRect());
          return {
            width: node.getBoundingClientRect().width,
            count: rects.length,
            overflow: node.scrollWidth - node.clientWidth,
            gap: Math.min(...rects.slice(1).map((rect, index) => rect.left - rects[index].right)),
          };
        });
        expect(seen.width).toBe(width);
        expect(seen.overflow).toBe(0);
        expect(seen.gap).toBeGreaterThanOrEqual(1.9);
        counts.push(seen.count);
      }
      expect(counts).toEqual([...counts].sort((a, b) => b - a));
      expect(counts[3]).toBeLessThan(counts[0]);
    }
  });

  test("버튼이 없으면 Tab 이 서지 않고, 있는 줄과 높이가 같으며, 접근성 위반이 없다", async ({ page }) => {
    await open(page);
    const plain = row(page, "버튼 없는 녹음");
    await expect(plain.getByRole("button")).toHaveCount(0);
    expect(await plain.evaluate((node) => node.querySelectorAll("button, input, [tabindex]").length)).toBe(0);
    const height = (root: Locator) => root.evaluate((node) => node.getBoundingClientRect().height);
    expect(await height(plain)).toBe(await height(row(page, "음성 녹음")));
    const { violations } = await new AxeBuilder({ page }).include('section[aria-labelledby="audio-waveform"]').analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
  });

  for (const [name, url] of [["앱 톤 어두움", "/design/tone-page"], ["앱 톤 밝음", "/design/tone-page?theme=light"], ["기본", "/design"]]) {
    test(`${name} — 녹음 중 · 멈춘 막대가 바탕과 3:1 이상이다`, async ({ page }) => {
      await page.goto(url, { waitUntil: "networkidle" });
      const live = await contrasts(page.getByRole("group", { name: url === "/design" ? "음성 녹음" : "녹음 중인 메모", exact: true }), "live", "live");
      const paused = await contrasts(page.getByRole("group", { name: "멈춘 녹음", exact: true }), "paused", "paused");
      expect(live.playedOnGround).toBeGreaterThanOrEqual(3);
      expect(paused.restOnGround).toBeGreaterThanOrEqual(3);
    });
  }

  test("강제 색상에서도 녹음 중과 멈춤이 바탕과 서로 구별된다", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await open(page);
    const color = (locator: Locator) => locator.evaluate((node) => getComputedStyle(node).backgroundColor);
    const live = await color(bars(row(page, "음성 녹음")).first());
    const paused = await color(bars(row(page, "멈춘 녹음")).first());
    expect(new Set([await color(page.locator("body")), live, paused]).size).toBe(3);
  });
});

test.describe("녹음 표시 — 터치", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("일시정지 버튼의 누르는 자리가 44px 이상이다", async ({ page }) => {
    await open(page);
    const box = (await row(page, "음성 녹음").getByRole("button").boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    const height = (name: string) => row(page, name).evaluate((node) => node.getBoundingClientRect().height);
    expect(await height("버튼 없는 녹음")).toBe(await height("음성 녹음"));
  });
});
