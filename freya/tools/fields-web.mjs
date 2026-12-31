// Freya 갤러리와 같은 입력으로 웹 폼을 열고, 브라우저에서 전달한 제출과 변경만 기록한다.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { getAccessibility, withPreview } from "../../tools/foundation/web.mjs";

const scenes = JSON.parse(readFileSync("build/freya/fields.json", "utf8"));
const output = "build/freya/fields-web";
const results = await withPreview(scenes, output, async (page) => {
  await page.setViewportSize({ width: 320, height: 240 });
  const accessibility = await getAccessibility(page);
  const rows = [];
  for (const scene of scenes) {
    const { id, component } = scene;
    assert(["input", "select"].includes(component), id);
    await page.evaluate(async (sample) => {
      document.documentElement.dataset.uiTone = sample.tone;
      document.documentElement.dataset.uiTheme = sample.scheme;
      window.showField(sample);
      await document.fonts.ready;
    }, scene);
    const selector = component === "input" ? '[data-slot="input"]' : '[data-slot="select-trigger"]';
    const field = page.locator(selector);
    await page.screenshot({ path: output + "/" + id + ".png", animations: "disabled" });
    const { role, name } = await accessibility(selector);
    const disabled = await field.isDisabled();
    const invalid = (await field.getAttribute("aria-invalid")) === "true";
    const { value, options, placeholder } = scene.props;
    let display;
    if (component === "input") {
      assert.equal(await field.inputValue(), value, id);
      assert.equal(await field.getAttribute("placeholder"), placeholder, id);
    } else {
      const label = options.find((item) => item.value === value)?.label ?? placeholder;
      display = await field.locator('[data-slot="select-value"]').textContent();
      assert.equal(display, label, id);
    }
    await page.keyboard.press("Tab");
    const tab = await field.evaluate((el) => el === document.activeElement);
    assert.deepEqual(await page.evaluate(() => window.fieldEvents()), [], id + " 입력 전 콜백");
    if (component === "input") {
      await page.keyboard.press("End");
      await page.keyboard.press("x");
    } else {
      await page.keyboard.press("Enter");
      if (!disabled) await page.getByRole("listbox").locator('[role="option"]:focus').waitFor();
      // 끝의 비활성 항목은 포커스만 받고 선택되지 않아야 한다.
      await page.keyboard.press("End");
      if (!disabled) await page.locator('[role="option"][aria-disabled="true"]:focus').waitFor();
      assert.deepEqual(await page.evaluate(() => window.fieldEvents()), [], id + " 선택 전 콜백");
      await page.keyboard.press("Enter");
      assert.deepEqual(await page.evaluate(() => window.fieldEvents()), [], id + " 비활성 항목 선택");
      await page.keyboard.press("ArrowUp");
    }
    await page.keyboard.press("Enter");
    const events = await page.evaluate(() => window.fieldEvents());
    await page.evaluate(sample => window.showField(sample), { ...scene, id: id + "-pointer" });
    const box = await field.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (component === "input") {
      await page.keyboard.press("End");
      await page.keyboard.press("x");
      await page.keyboard.press("Enter");
    } else if (!disabled) {
      await page.getByRole("option", { name: "마지막" }).click();
    } else {
      assert.equal(await page.getByRole("listbox").count(), 0, id + " 비활성 선택 열림");
    }
    const pointer = await page.evaluate(() => window.fieldEvents());
    rows.push({ id, role, name, disabled, invalid, display, tab, events, pointer });
  }
  return rows;
}, "freya/tools/fields-web.tsx");
writeFileSync(output + ".json", JSON.stringify(results, null, 2) + "\n");
console.log("웹 입력·선택 장면", results.length);
