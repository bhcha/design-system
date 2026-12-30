import assert from "node:assert/strict";
import { resolve } from "node:path";
import { withPreview } from "./web.mjs";

// 명세에서 해석한 색을 브라우저의 표기법으로만 변환한다. 구현의 색 변수로 기대값을 만들지 않는다.
function cssColor(token) {
  if (token === null) return "transparent";
  assert(["srgb", "oklch"].includes(token.space), "알 수 없는 색 공간 " + token.space);
  return (token.space === "srgb" ? "rgb" : "oklch") + "(" + token.channels.join(" ") + " / " + token.alpha + ")";
}

function measure(el, { color, indicator }) {
  const role = el.getAttribute("role");
  const checkbox = role === "checkbox";
  const surface = el.querySelector(checkbox ? '[data-slot="checkbox-box"]' : '[data-slot="switch-track"]');
  const bounds = surface.getBoundingClientRect();
  const ref = document.createElement("span");
  ref.style.backgroundColor = color;
  ref.style.color = indicator;
  document.body.appendChild(ref);
  const reference = getComputedStyle(ref).backgroundColor;
  const mark = getComputedStyle(ref).color;
  ref.remove();
  let indicated, ink, dimensions;
  if (checkbox) {
    const icons = [...surface.querySelectorAll('[data-slot="checkbox-indicator"] svg')]
      .filter(icon => icon.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    if (icons.length > 1 || bounds.width !== bounds.height) throw new Error("체크 표시 또는 상자 오류");
    indicated = icons.length ? icons[0].dataset.slot : "none";
    if (icons.length) ink = getComputedStyle(icons[0]).color;
    dimensions = { boxSize: bounds.width };
  } else {
    const dot = surface.querySelector('[data-slot="switch-thumb"]');
    const thumb = dot.getBoundingClientRect();
    if (!dot.checkVisibility() || thumb.width !== thumb.height) throw new Error("스위치 손잡이 오류");
    const offset = thumb.x + thumb.width / 2 - (bounds.x + bounds.width / 2);
    indicated = offset > 0 ? "right" : offset < 0 ? "left" : "center";
    ink = getComputedStyle(dot).backgroundColor;
    dimensions = { trackWidth: bounds.width, trackHeight: bounds.height, thumb: thumb.width };
  }
  const { width, height, x, y } = el.getBoundingClientRect();
  const background = getComputedStyle(surface).backgroundColor;
  return {
    role, name: el.getAttribute("aria-label"), width, height, x, y,
    dimensions: { width, height, ...dimensions },
    disabled: el.getAttribute("aria-disabled") === "true", readOnly: el.getAttribute("aria-readonly") === "true",
    state: { checked: document.querySelector('input[type="checkbox"]').checked,
      aria: el.getAttribute("aria-checked"), calls: window.selectionCalls() },
    indicated, background, ink,
    paint: Boolean(ref.style.backgroundColor && ref.style.color) && reference === background && (!ink || mark === ink),
  };
}

export async function captureSelections(scenes, output) {
  return withPreview(scenes, output, async page => {
    const results = [];
    await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; animation: none !important }" });
    for (const scene of scenes) {
      const { id, component, props, name, mode, tone, scheme } = scene;
      await page.mouse.move(0, 0);
      await page.evaluate(async input => {
        document.documentElement.dataset.uiTone = input.tone;
        document.documentElement.dataset.uiTheme = input.scheme;
        window.showSelection(input);
        await document.fonts.ready;
      }, { id, component, props, name, mode, tone, scheme });
      const target = page.getByRole(scene.expected.role, { name, exact: true });
      assert.equal(await target.count(), 1, id + " 접근 가능한 이름");
      const samples = [];
      async function record(step) {
        await page.screenshot({ path: resolve(output, id + "-" + step + ".png"), animations: "disabled" });
        const sample = await target.evaluate(measure, {
          color: cssColor(scene.backgrounds[step]), indicator: cssColor(scene.indicator),
        });
        if (step) assert.deepEqual(sample.dimensions, samples[0].dimensions, id + " 조작 중 크기 변화");
        samples.push(sample);
      }
      await record(0);
      await page.keyboard.press("Tab");
      const tab = await target.evaluate(el => document.activeElement === el);
      await page.keyboard.press("Space");
      await record(1);
      const { x, y, width, height } = samples[1];
      await page.mouse.click(x + width / 2, y + height / 2);
      await record(2);
      const { role, disabled, readOnly, dimensions } = samples[0];
      results.push({
        id, role, name: samples[0].name, tab, ...dimensions, disabled, readOnly,
        states: samples.map(s => s.state), indicators: samples.map(s => s.indicated),
        backgrounds: samples.map(s => s.background), inks: samples.map(s => s.ink), paint: samples.map(s => s.paint),
      });
    }
    return results;
  });
}
