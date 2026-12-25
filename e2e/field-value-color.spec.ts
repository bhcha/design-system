import { expect, test, type Locator, type Page } from "@playwright/test";

/** 오류 필드 안의 값 글자는 오류색을 물려받지 않는다(이슈 #84). 오류는 테두리와 문구로 알린다(design.md 적용 차이 13). */

const TONES = [
  { name: "기본 톤 밝은 쪽", tone: null, theme: null },
  { name: "기본 톤 어두운 쪽", tone: null, theme: "dark" },
  { name: "앱 톤 밝은 쪽", tone: "app", theme: null },
  { name: "앱 톤 어두운 쪽", tone: "app", theme: "dark" },
] as const;

async function open(page: Page, { tone, theme }: (typeof TONES)[number]) {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.evaluate(([tone, theme]) => {
    if (tone) document.documentElement.setAttribute("data-ui-tone", tone);
    if (theme) document.documentElement.setAttribute("data-ui-theme", theme);
  }, [tone, theme]);
}

/** 요소가 놓인 자리에서 그 토큰이 갖는 색. */
const tokenColor = (element: Locator, token: string) =>
  element.evaluate((node, token) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    node.parentElement!.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);

/** 오류 필드 안에 놓인 표본이 없는 칸은 부모를 카탈로그의 오류 필드와 같은 상자로 바꾼다. */
async function inErrorField(page: Page, control: Locator) {
  const className = await page.locator('[data-slot="field"][data-invalid="true"]').first().getAttribute("class");
  await control.evaluate((node, className) => {
    if (node.closest('[data-slot="field"][data-invalid="true"]')) return;
    const box = node.parentElement!;
    box.className = className!;
    box.dataset.slot = "field";
    box.dataset.invalid = "true";
  }, className);
  const field = control.locator('xpath=ancestor::*[@data-slot="field"][1]');
  await expect(field).toHaveCSS("color", await tokenColor(control, "--destructive"));
}

for (const mode of TONES) {
  test(`${mode.name} — 오류 필드의 값 글자는 foreground, 비활성은 mute 다`, async ({ page }) => {
    await open(page, mode);
    const controls = {
      Input: page.getByRole("textbox", { name: "배포 주소" }),
      NativeSelect: page.getByRole("combobox", { name: "서버 조합 선택" }),
      Textarea: page.getByRole("textbox", { name: "메모", exact: true }),
      SelectTrigger: page.getByRole("combobox", { name: "작업 상태", exact: true }),
    };
    for (const [name, control] of Object.entries(controls)) {
      await test.step(name, async () => {
        await inErrorField(page, control);
        await expect.soft(control).toHaveCSS("color", await tokenColor(control, "--foreground"));
        await control.evaluate((node: HTMLInputElement) => { node.disabled = true; });
        await expect.soft(control).toHaveCSS("color", await tokenColor(control, "--color-mute"));
      });
    }

    await test.step("InputGroup 의 값도 같고, 묶음에 비활성 요소가 있으면 mute 다", async () => {
      const group = page.locator('[data-specimen="input-group.tsx"] [data-slot="input-group"]');
      const input = group.getByRole("textbox", { name: "검색", exact: true });
      await inErrorField(page, group);
      await expect(input).toHaveCSS("color", await tokenColor(input, "--foreground"));
      await group.evaluate((node) => {
        const button = document.createElement("button");
        button.disabled = true;
        node.append(button);
      });
      await expect(input).toHaveCSS("color", await tokenColor(input, "--color-mute"));
    });

    await test.step("고르지 않은 SelectTrigger 는 보조 글자색 그대로다", async () => {
      const empty = page.getByRole("combobox", { name: "긴 자리표시 글", exact: true });
      await inErrorField(page, empty);
      await expect(empty).toHaveCSS("color", await tokenColor(empty, "--muted-foreground"));
    });
  });
}
