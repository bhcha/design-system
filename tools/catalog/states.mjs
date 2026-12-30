import { readFileSync } from "node:fs";

/** 실제 동등성 검사에서 열고 닫는 장면. 각 상태는 검사에 명시된 폭과 테마에서만 존재한다. */
export async function captureStates(browser, url, save) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce",
    locale: "ko-KR", timezoneId: "Asia/Seoul" });
  await page.addInitScript({ path: "examples/tauri-vite/parity/init.js" });
  await page.goto(url);
  const frames = [];
  await page.exposeFunction("captureState", state => { frames.push(state); return save(page, [state], "images/states/" + frames.length); });
  await page.evaluate(() => {
    window.saveState = async (node, state) => {
      const target = node.ownerDocument.defaultView.frameElement ?? node;
      if (target === node) target.scrollIntoView({ block: "center", inline: "nearest" });
      await new Promise(resolve => setTimeout(resolve, 250));
      const rect = target.getBoundingClientRect();
      const margin = target === node ? 20 : 0;
      const left = Math.max(0, Math.floor(rect.left) - margin);
      const top = Math.max(0, Math.floor(rect.top + scrollY) - margin);
      await window.captureState({
        name: state.name, components: state.components, exports: [], styles: state.slots,
        left, top, width: Math.min(innerWidth, Math.ceil(rect.right) + margin) - left,
        height: Math.ceil(rect.bottom + scrollY) + margin - top,
      });
    };
  });
  const source = readFileSync("examples/tauri-vite/parity/probe.js", "utf8");
  const pending = page.evaluate("(" + source + ")(window.saveState)");
  await pending;
  await page.close();
  return frames;
}
