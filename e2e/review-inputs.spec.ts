import { expect, test, type Locator } from "@playwright/test";

function formValue(input: Locator) {
  return input.evaluate((node: HTMLInputElement) => new FormData(node.form!).getAll(node.name));
}

test.beforeEach(async ({ page }) => {
  await page.goto("/design#field-patterns", { waitUntil: "networkidle" });
});

test("일반 텍스트를 선택·제출할 수 있고 파일을 고르고 지울 수 있다", async ({ page }) => {
  const code = page.locator("#review-plain");
  await expect(code).toHaveJSProperty("readOnly", true);
  await expect(code).toBeEnabled();
  await expect(code).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await code.selectText();
  expect(await code.evaluate((node: HTMLInputElement) => node.selectionEnd)).toBe(8);
  expect(await formValue(code)).toEqual(["ART-0127"]);

  const files = page.locator("#review-file");
  await expect(files).toHaveJSProperty("multiple", true);
  await expect(page.locator("#review-disabled")).toBeDisabled();
  const names = ["행사 계획서.txt", "exhibition-schedule-and-entrance-instructions-2026.txt"];
  await files.setInputFiles(names.map((name) => ({ name, mimeType: "text/plain", buffer: Buffer.from("test") })));
  const example = page.locator('[data-example="file-selection"]');
  await expect(example.getByRole("status")).toHaveText(names.join(" · "));
  await example.getByRole("button", { name: "선택 초기화" }).click();
  await expect(files).toHaveValue("");
  await expect(example.getByRole("status")).toHaveText("첨부 자료가 없습니다.");
});

test("검색 영역을 누르면 입력에 포커스가 가고 키보드로 후보를 선택한다", async ({ page }) => {
  const group = page.locator('[data-example="search-suggestions"]');
  const input = page.locator("#review-lookup");
  const separator = group.locator('[data-slot="separator"]');
  await expect(separator).toBeVisible();
  await group.locator('[data-align="inline-start"] svg').click();
  await expect(input).toBeFocused();
  await input.fill("도");
  await expect(page.getByRole("option", { name: "도서관", exact: true })).toBeVisible();
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(input).toHaveValue("도서관");
  await group.getByRole("button", { name: "입력 지우기" }).click();
  await expect(input).toHaveValue("");
});

test("마스크는 붙여넣기·중간 수정·구분 기호 앞뒤 삭제와 폼 초기화를 보존한다", async ({ page }) => {
  const date = page.locator("#review-date");
  const phone = page.locator("#review-phone");
  await date.pressSequentially("20261231");
  await expect(date).toHaveValue("2026/12/31");
  await date.evaluate((node: HTMLInputElement) => node.setSelectionRange(5, 5));
  await date.press("Backspace");
  await expect(date).toHaveValue("2021/23/1");
  expect(await date.evaluate((node: HTMLInputElement) => node.selectionStart)).toBe(3);
  await date.press("6");
  await date.press("Delete");
  await expect(date).toHaveValue("2026/23/1");
  await date.press("1");
  await date.evaluate((node: HTMLInputElement) => node.setSelectionRange(5, 7));
  await page.keyboard.insertText("０３");
  await expect(date).toHaveValue("2026/03/31");
  expect(await formValue(date)).toEqual(["2026/03/31"]);
  await phone.focus();
  await page.keyboard.insertText("010-1234-5678 ext.9");
  await expect(phone).toHaveValue("(010) 1234-5678");
  await phone.press("Backspace");
  await phone.press("0");
  expect(await formValue(phone)).toEqual(["(010) 1234-5670"]);
  await page.locator('[data-example="formatted-fields"]').getByRole("button").click();
  await expect(date).toHaveValue("");
  await expect(phone).toHaveValue("");
});

test("마스크가 꽉 찼을 때 삽입·붙여넣기·기호 선택 삭제로 다른 숫자가 사라지지 않는다", async ({ page }) => {
  const date = page.locator("#review-date");
  await date.fill("20260112");
  await date.evaluate((el: HTMLInputElement) => el.setSelectionRange(8, 8));
  await date.press("2");
  await expect(date).toHaveValue("2026/01/12");
  expect(await date.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(8);
  for (const key of ["Backspace", "Delete"]) {
    await date.evaluate((el: HTMLInputElement) => el.setSelectionRange(4, 5));
    await date.press(key);
    await expect(date).toHaveValue("2026/01/12");
  }
  await date.evaluate((el: HTMLInputElement) => el.setSelectionRange(5, 7));
  await page.keyboard.insertText("０３２１");
  expect(await formValue(date)).toEqual(["2026/03/12"]);

  const phone = page.locator("#review-phone");
  await phone.fill("01012345678");
  await phone.evaluate((el: HTMLInputElement) => el.setSelectionRange(6, 6));
  await phone.press("9");
  await expect(phone).toHaveValue("(010) 1234-5678");
  await phone.evaluate((el: HTMLInputElement) => el.setSelectionRange(6, 10));
  await page.keyboard.insertText("87654321");
  expect(await formValue(phone)).toEqual(["(010) 8765-5678"]);
});

test("색상표·키보드·직접 입력을 동기화하고 잘못된 HEX는 제출하지 않는다", async ({ page }) => {
  const picker = page.locator('[data-example="color-selection"]');
  const hex = picker.getByRole("textbox", { name: "행사 표시 색상 HEX" });
  const initial = await hex.inputValue();
  const swatch = picker.locator('[data-slot="color-swatch"]').first();
  await swatch.press("Space");
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await expect(hex).toHaveValue((await swatch.getAttribute("data-color"))!);
  await hex.fill("#0011AA80");
  expect(await formValue(hex)).toEqual(["#0011aa80"]);
  const opacity = picker.getByRole("slider", { name: "행사 표시 색상 불투명도" });
  await opacity.press("Home");
  await expect(hex).toHaveValue("#0011aa00");
  await opacity.press("End");
  await expect(hex).toHaveValue("#0011aa");
  await hex.fill("#bad");
  await expect(hex).toHaveAttribute("aria-invalid", "true");
  expect(await hex.evaluate((node: HTMLInputElement) => node.checkValidity())).toBe(false);
  expect(await hex.evaluate((node: HTMLInputElement) => new FormData(node.form!).has("color"))).toBe(false);
  await hex.press("Escape");
  await expect(hex).toHaveValue("#0011aa");
  expect(await formValue(hex)).toEqual(["#0011aa"]);
  await picker.getByRole("button", { name: "색상 초기화" }).click();
  await expect(hex).toHaveValue(initial);
});

test("조합이 끝난 숫자를 제어·비제어 칸에 한 번만 반영한다", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "IME 조합은 Chromium의 CDP로 재현한다.");
  const cdp = await page.context().newCDPSession(page);
  for (const [id, expected] of [["review-date", "2023/12"], ["review-phone", "(202) 312"]]) {
    const input = page.locator(`#${id}`);
    await input.fill("2023");
    await input.press("End");
    for (const text of ["한", "한국", "１２"]) {
      await cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
      await expect(input).toHaveValue(new RegExp(`${text}$`));
    }
    await cdp.send("Input.insertText", { text: "１２" });
    await expect(input).toHaveValue(expected);
    expect(await formValue(input)).toEqual([expected]);
  }
});

test("좁은 창에서 긴 파일명과 검색 버튼이 입력 영역을 벗어나지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.locator("#review-file").setInputFiles({
    name: "긴파일이름과영문".repeat(3) + "abcdefghij".repeat(8) + ".txt",
    mimeType: "text/plain",
    buffer: Buffer.from("test"),
  });
  await page.locator("#review-lookup").fill("도서관");
  await page.locator("#review-lookup").press("Escape");
  for (const example of ["plain-field", "file-selection", "color-selection", "formatted-fields", "search-suggestions"]) {
    const sample = page.locator(`[data-example="${example}"]`);
    const overflow = await sample.evaluate((node) => node.scrollWidth - node.clientWidth);
    expect(overflow, example).toBeLessThanOrEqual(1);
  }
});
