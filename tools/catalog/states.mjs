import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { captureOpenStates } from "./open-states.mjs";
import { captureFeedback } from "./feedback-states.mjs";

// 포털과 하위 메뉴가 한 화면에 나타날 때도 현재 조작 상태와 스크롤을 그대로 둔다.
async function captureOpened(page, frames, save, locator, name, components, exports) {
  await locator.first().waitFor({ state: "visible" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const frame = await locator.evaluateAll(nodes => {
    const boxes = nodes.map(n => n.getBoundingClientRect());
    if (!boxes.length || boxes.some(b => !b.width || !b.height)) throw new Error("빈 조작 표본");
    const left = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.left))) - 16);
    const top = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.top))) - 16);
    const right = Math.min(innerWidth, Math.ceil(Math.max(...boxes.map(b => b.right))) + 16);
    const bottom = Math.min(innerHeight, Math.ceil(Math.max(...boxes.map(b => b.bottom))) + 16);
    const items = new Set(nodes.flatMap(n => [n, ...n.querySelectorAll("[data-slot]")]));
    const styles = [...items].map(n => {
      const b = n.getBoundingClientRect(), s = getComputedStyle(n);
      return [n.tagName, n.dataset.slot, n.getAttribute("role"), b.x - left, b.y - top, b.width, b.height,
        s.color, s.backgroundColor, s.border, s.padding, s.margin, s.gap, s.borderRadius,
        s.fontSize, s.fontWeight, s.lineHeight, s.visibility, s.opacity, s.display];
    });
    return { left, top: top + scrollY, width: right - left, height: bottom - top, styles };
  });
  assert(frame.width > 0 && frame.height > 0 && exports.length, "조작 표본 확인 실패 " + name);
  frames.push({ ...frame, name, components, exports });
  await save(page, [frames.at(-1)], "images/states/" + frames.length, true);
}

/** 실제 동등성 검사에서 열고 닫는 장면. 각 상태는 검사에 명시된 폭과 테마에서만 존재한다. */
export async function captureStates(browser, url, save) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce",
    locale: "ko-KR", timezoneId: "Asia/Seoul" });
  await page.addInitScript({ path: "examples/tauri-vite/parity/init.js" });
  await page.goto(url);
  // 긴 표본 위에 고정 내비게이션이 겹치지 않도록 전시 액자 검사와 같은 조건에서 촬영한다.
  await page.addStyleTag({
    content: 'nav[aria-label="전역"], nav[aria-label="섹션"] { position: static !important; }',
  });
  const frames = [];
  await page.exposeFunction("captureState", (state, viewportOnly) => {
    frames.push(state);
    return save(page, [state], "images/states/" + frames.length, viewportOnly);
  });
  await page.evaluate(() => {
    window.saveState = async (node, state) => {
      const target = node.ownerDocument.defaultView.frameElement ?? node;
      if (target === node) target.scrollIntoView({ block: "center", inline: "nearest" });
      await new Promise(resolve => setTimeout(resolve, 250));
      const rect = target.getBoundingClientRect();
      const { left: x, top: y, width, height } = node.getBoundingClientRect();
      const margin = target === node ? 20 : 0;
      const left = Math.max(0, Math.floor(rect.left) - margin);
      const top = Math.max(0, Math.floor(rect.top + scrollY) - margin);
      const bottom = Math.ceil(rect.bottom + scrollY) + margin;
      await window.captureState({
        name: state.name, components: state.components, exports: [], styles: state.slots,
        ...(target !== node && { subject: { x, y, width, height } }),
        left, top, width: Math.min(innerWidth, Math.ceil(rect.right) + margin) - left,
        height: bottom - top,
      }, top >= scrollY && bottom <= scrollY + innerHeight);
    };
  });
  const source = readFileSync("examples/tauri-vite/parity/probe.js", "utf8");
  const pending = page.evaluate("(" + source + ")(window.saveState)");
  await pending;
  await page.close();
  const extra = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce",
    locale: "ko-KR", timezoneId: "Asia/Seoul" });
  const errors = [];
  extra.on("pageerror", err => errors.push(err.message));
  await extra.clock.setFixedTime(new Date("2026-12-30T03:00:00Z"));
  await extra.addInitScript({ path: "examples/tauri-vite/parity/init.js" });
  await extra.goto(url);
  await extra.waitForSelector("footer[data-covers]");
  await extra.evaluate(() => document.fonts.ready);
  const record = (...args) => captureOpened(extra, frames, save, ...args);
  await captureOpenStates(extra, record);
  await captureFeedback(extra, record);
  assert.deepEqual(errors, [], "추가 조작 오류");
  await extra.close();
  return frames;
}
