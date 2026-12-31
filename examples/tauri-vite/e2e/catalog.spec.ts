import { expect, test } from "@playwright/test";

test("카탈로그를 열면 첫 화면이 유지되고 명령을 키보드로 고를 수 있다", async ({ page }) => {
  await page.goto("/");
  const command = page.locator('[data-specimen="command.tsx"]');
  // 정적 HTML이 로드된 뒤 React가 카탈로그를 그린다. 명령 표본이 보인 시점부터 첫 선택을 검사한다.
  const input = command.getByRole("combobox", { name: "작업 명령 검색" });
  await input.waitFor({ state: "visible" });
  const selected = command.locator('[cmdk-item][aria-selected="true"]');
  await expect(selected).toContainText("프로젝트");
  await expect(page.locator(".cm-searchMatch-selected").first()).toHaveText("토큰");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await input.click();
  await input.press("ArrowDown");
  await expect(selected).toContainText("마일스톤");
  await input.fill("리뷰");
  await expect(selected).toContainText("리뷰 요청");
});

test("체크박스와 스위치는 Space로 전환·복원하고 비활성 스위치는 Tab으로 건너뛴다", async ({ page }) => {
  await page.goto("/");
  for (const [role, names] of [
    ["checkbox", ["요구사항 정리", "시안 작성"]],
    ["switch", ["리뷰 알림 받기", "승인 시 자동 보관", "마일스톤 요약 (compact)"]],
  ] as const) {
    const frame = page.locator(`[data-specimen^="${role}.tsx"]`);
    for (const [index, name] of names.entries()) {
      const control = frame.getByRole(role, { name, exact: true });
      if (index === 0) await control.focus();
      else await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
      const initial = await control.isChecked();
      for (const checked of [!initial, initial]) {
        await page.keyboard.press("Space");
        await expect(control).toBeChecked({ checked });
        await expect(control).toBeFocused();
      }
    }
  }

  const disabled = page.getByRole("switch", { name: "외부 공유 (비활성)", exact: true });
  await expect(disabled).toBeDisabled();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("slider", { name: "검토 진행률", exact: true })).toBeFocused();
  await expect(disabled).not.toBeChecked();
});

test("좁은 화면에서 부분 선택은 가로선으로 표시하고 비활성 항목은 건너뛴다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/");
  const frame = page.locator('[data-specimen^="checkbox.tsx"]');
  const selected = frame.getByRole("checkbox", { name: "요구사항 정리", exact: true });
  const mixed = frame.getByRole("checkbox", { name: "작업 목록 (부분 선택)", exact: true });
  const disabled = frame.getByRole("checkbox", { name: "보관 목록 (부분 선택 · 비활성)", exact: true });
  const box = disabled.locator('[data-slot="checkbox-box"]');

  for (const theme of ["light", "dark"]) {
    await frame.evaluate((node, scheme) => { node.dataset.uiTheme = scheme; }, theme);
    await expect(selected.locator('svg[data-slot="checkbox-check"]')).toBeVisible();
    await expect(selected.locator('svg[data-slot="checkbox-mixed"]')).toBeHidden();
    for (const control of [mixed, disabled]) {
      await expect(control).toHaveAttribute("aria-checked", "mixed");
      await expect(control.locator('svg[data-slot="checkbox-mixed"]')).toBeVisible();
      await expect(control.locator('svg[data-slot="checkbox-check"]')).toBeHidden();
    }
    await expect(disabled).toBeDisabled();
    const muted = await box.evaluate((node) => {
      const sample = document.createElement("span");
      sample.style.backgroundColor = "var(--muted)";
      node.append(sample);
      const color = getComputedStyle(sample).backgroundColor;
      sample.remove();
      return color;
    });
    await expect(box).toHaveCSS("background-color", muted);
    expect(await frame.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);

    await frame.getByRole("checkbox", { name: "시안 작성", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(mixed).toBeFocused();
    await page.keyboard.press("Space");
    await expect(mixed).toHaveAttribute("aria-checked", "mixed");
    await mixed.click();
    await expect(mixed).toHaveAttribute("aria-checked", "mixed");
    await expect(mixed.locator('svg[data-slot="checkbox-mixed"]')).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(frame.getByRole("radio", { name: "보관", exact: true })).toBeFocused();
  }
});
