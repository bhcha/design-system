import { expect, test, type Page } from "@playwright/test";

/** CodeViewer 의 labels 와 보이는 복사 결과(#124). 표본은 서버 컴포넌트에서 그린다. */

const FILE = "top_customers_en.sql";

const viewer = (page: Page, file: string) =>
  page.locator('[data-slot="code-viewer"]').filter({ has: page.locator("figcaption", { hasText: file }) });

test("영문 labels 를 주면 키보드로 닿는 버튼과 코드 영역이 파일 이름이 든 영문 이름을 가진다", async ({ page }) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  const root = viewer(page, FILE);
  const copy = root.getByRole("button", { name: `Copy ${FILE}`, exact: true });
  await copy.focus();
  await expect(copy).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(root.getByRole("group", { name: `${FILE} code`, exact: true })).toBeFocused();
  await expect(root.getByRole("button")).toHaveCount(1);

  const empty = viewer(page, "empty_en.sql");
  await expect(empty.getByText("No code to show.")).toBeVisible();
  await expect(empty.getByRole("button")).toHaveCount(0);
});

for (const [name, ok, english, korean] of [
  ["성공", true, "Copied", "복사됨"],
  ["실패", false, "Copy failed", "복사 실패"],
] as const) {
  test(`복사 ${name}의 글이 보이고 낭독되며, 버튼은 하나이고 움직이지 않는다`, async ({ page }) => {
    await page.addInitScript((works) => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: () => (works ? Promise.resolve() : Promise.reject(new Error("막힘"))) },
      });
    }, ok);
    await page.goto("/design", { waitUntil: "networkidle" });
    // 390px 에서는 before.sql 의 카드가 167px 라 파일 이름이 다 줄고, 긴 결과 글은 끝이 … 로 준다(아이콘이 함께 알린다).
    for (const [file, idle, text, width] of [
      [FILE, `Copy ${FILE}`, english, 1280],
      ["before.sql", "before.sql 복사", korean, 1280],
      [FILE, `Copy ${FILE}`, english, 390],
      ["before.sql", "before.sql 복사", korean, 390],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      const root = viewer(page, file);
      const button = root.getByRole("button");
      await expect(button).toHaveAccessibleName(idle);
      // 결과는 2초 뒤에 사라진다. 느린 화면에서도 같은 순간을 보도록 페이지 안에서 한 번에 잰다.
      const seen = await root.evaluate(async (node) => {
        const button = node.querySelector("button")!;
        const place = () => button.getBoundingClientRect().left - node.getBoundingClientRect().left;
        const before = place();
        button.click();
        let result: Element | null = null;
        while (!(result = node.querySelector('[data-slot="copy-button-result"]'))) await new Promise(requestAnimationFrame);
        return {
          text: result.textContent,
          visible: result.checkVisibility() && result.clientWidth > 20,
          whole: result.scrollWidth <= result.clientWidth,
          name: button.getAttribute("aria-label"),
          spoken: node.querySelector('[aria-live="polite"]')!.textContent,
          moved: Math.round(place() - before),
          inset: Math.round(node.getBoundingClientRect().right - button.getBoundingClientRect().right),
          overflow: node.scrollWidth - node.clientWidth,
          alert: button.querySelector("svg")!.classList.contains("lucide-circle-alert"),
          buttons: node.querySelectorAll("button").length,
        };
      });
      const { whole, ...rest } = seen;
      if (width === 1280) expect(whole).toBe(true);
      expect(rest).toEqual({ text, visible: true, name: text, spoken: text, moved: 0, inset: 16, overflow: 0, alert: !ok, buttons: 1 });
      const result = root.locator('[data-slot="copy-button-result"]');
      await expect(result).toHaveCount(0);
      await expect(button).toHaveAccessibleName(idle);
    }
  });
}
