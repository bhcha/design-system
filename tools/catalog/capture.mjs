/** 배포된 표본을 먼저 읽는다. 추출기에 누락이 있어도 비교 대상이 줄지 않아야 한다. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { captureStates } from "./states.mjs";
import sharp from "sharp";
import { preview } from "vite";
import { buildRegistry } from "../registry/generate.mjs";

const [directory, kind = "site"] = process.argv.slice(2);
assert(directory && ["site", "supplement", "states"].includes(kind), "capture.mjs <저장 폴더> [site|supplement|states]");
const root = resolve(directory);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const profiles = [1280, 320].flatMap(width => ["light", "dark"].map(theme => ({ width, theme })));

function measure() {
  const frames = document.querySelectorAll("[data-specimen],footer[data-covers]");
  return [...frames].map(el => {
    const { specimen = "", specimenState, covers = "", exports = "" } = el.dataset;
    const name = [specimen || covers, specimenState].filter(Boolean).join(" / ");
    const files = [...specimen.matchAll(/([a-z0-9-]+)\.tsx/g)].map(m => m[1]);
    const components = [...new Set([...files, ...covers.split(" ").filter(Boolean)])].sort();
    const box = el.getBoundingClientRect();
    const left = Math.max(0, Math.floor(box.left));
    const top = Math.floor(box.top + scrollY);
    const width = Math.min(innerWidth, Math.ceil(box.right)) - left;
    const height = Math.ceil(box.bottom + scrollY) - top;
    const embedded = el.querySelector("iframe[data-catalog-frame]");
    const embeddedSlots = embedded?.contentDocument?.querySelectorAll("[data-slot]") ?? [];
    const styles = [el, ...el.querySelectorAll("[data-slot]"), ...embeddedSlots].map(node => {
      const s = node.ownerDocument.defaultView.getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      const offset = node.ownerDocument === document ? { x: 0, y: 0 } : embedded.getBoundingClientRect();
      return [node.tagName, node.dataset.slot, node.getAttribute("role"),
        rect.x + offset.x - box.x, rect.y + offset.y - box.y, rect.width, rect.height,
        s.color, s.backgroundColor, s.padding, s.margin, s.gap, s.border, s.borderRadius,
        s.fontSize, s.fontWeight, s.lineHeight, s.opacity, s.visibility, s.display];
    });
    return { name, components, exports: exports.split(/\s+/).filter(Boolean),
      left, top, width, height, overflow: Math.max(0, el.scrollWidth - el.clientWidth), styles };
  });
}

// 긴 문서를 여러 구역으로 나눠 렌더한다. 스크롤이나 뷰포트 크기 변경 없이 동일 좌표에서 잘라 낸다.
async function saveFrames(page, frames, dest, viewportOnly = false) {
  mkdirSync(resolve(root, dest), { recursive: true });
  const cdp = viewportOnly ? null : await page.context().newCDPSession(page);
  const pending = frames.map(({ top, height }, i) => ({ top, end: top + height, i })).sort((a, b) => a.top - b.top);
  while (pending.length) {
    const y = pending[0].top;
    const group = [pending.shift()];
    while (pending[0]?.end <= y + 6400) group.push(pending.shift());
    const clip = { x: 0, y, width: page.viewportSize().width, height: Math.max(...group.map(g => g.end)) - y, scale: 1 };
    // 열린 포털을 문서 좌표로 다시 렌더하면 fixed 레이어가 사라지거나 잘릴 수 있다.
    const origin = viewportOnly ? await page.evaluate(() => scrollY) : y;
    const screenshot = viewportOnly ? await page.screenshot() :
      Buffer.from((await cdp.send("Page.captureScreenshot", { clip, captureBeyondViewport: true })).data, "base64");
    const { data: raw, info } = await sharp(screenshot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    await Promise.all(group.map(async ({ i }) => {
      const f = frames[i];
      const { left, top, width, height } = f;
      assert(width > 0 && height > 0, "빈 표본 " + f.name);
      const image = sharp(raw, { raw: info }).extract({ left, top: top - origin, width, height });
      const pixels = await image.clone().raw().toBuffer();
      assert(pixels.some(v => v !== pixels[0]), "단색 표본 " + f.name);
      f.pixels = hash(pixels);
      f.style = hash(JSON.stringify(f.styles));
      f.slots = f.styles.length;
      delete f.styles;
      f.image = dest + "/" + String(i + 1).padStart(3, "0") + ".png";
      await image.png().toFile(resolve(root, f.image));
    }));
  }
  await cdp?.detach();
}

async function capture(browser, url, { width, theme }) {
  const profile = width + "-" + theme;
  const dest = "images/" + kind + "/" + profile;
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce",
    deviceScaleFactor: 1, timezoneId: "Asia/Seoul", locale: "ko-KR", colorScheme: theme });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("response", r => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  await page.clock.setFixedTime(new Date("2026-12-30T03:00:00Z"));
  await page.addInitScript(({ theme }) => {
    const set = () => document.documentElement.dataset.uiTheme = theme;
    if (document.documentElement) set();
    else document.addEventListener("readystatechange", set, { once: true });
  }, { theme });
  await page.addInitScript({ path: "examples/tauri-vite/parity/init.js" });
  // SidebarMenuSkeleton은 마운트 때 Math.random()으로 줄 길이를 고른다.
  if (kind === "supplement") await page.addInitScript(() => {
    let seed = 42;
    Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32);
  });
  await page.goto(url);
  await page.waitForSelector(kind === "site" ? "footer[data-covers]" : "[data-specimen]");
  if (kind === "site") {
    await page.waitForSelector(".cm-searchMatch-selected");
    await page.waitForSelector('[data-specimen="command.tsx"] [aria-selected="true"]');
  } else {
    await page.waitForFunction(() => [...document.querySelectorAll("iframe[data-catalog-frame]")]
      .every(frame => frame.contentDocument?.querySelector("[data-catalog-ready]")));
  }
  for (const frame of page.frames()) {
    await frame.evaluate(async () => {
      await Promise.all([...document.images].map(async img => {
        img.loading = "eager";
        if (img.currentSrc || img.src) await img.decode();
      }));
      await document.fonts.ready;
    });
  }
  await page.waitForTimeout(800);
  if (kind === "supplement") {
    // 여러 포털이 마운트될 때 포커스를 요청한다. 촬영할 선택 항목을 명시해 로드 순서에 의존하지 않는다.
    const menu = page.frameLocator('iframe[title="select.tsx"]');
    const selected = menu.locator('[role="option"][aria-selected="true"]');
    await selected.evaluate(node => {
      node.focus({ preventScroll: true });
      const list = node.closest('[role="listbox"]');
      list.scrollTop += node.getBoundingClientRect().top - list.getBoundingClientRect().top - 64;
    });
    for (const slot of ["select-scroll-up-button", "select-scroll-down-button", "select-separator"]) {
      await menu.locator('[data-slot="' + slot + '"]').waitFor({ state: "visible" });
    }
    await selected.evaluate(node => {
      if (node.ownerDocument.activeElement !== node) throw new Error("선택 메뉴 포커스 누락");
    });
  }
  assert.equal(await page.locator("html").getAttribute("data-ui-theme"), theme);
  const frames = await page.evaluate(measure);
  assert(frames.length && new Set(frames.map(f => f.name)).size === frames.length, "표본 이름·상태 중복 또는 누락");
  if (kind === "site") {
    const expected = buildRegistry().items.filter(i => i.type === "registry:ui").map(i => i.name);
    const seen = new Set(frames.flatMap(f => f.components));
    assert.deepEqual(expected.filter(id => !seen.has(id)), [], "레지스트리 표본 누락");
  }
  await saveFrames(page, frames, dest);
  assert.deepEqual(errors, [], "브라우저 오류");
  await page.close();
  console.log(kind, profile, frames.length);
  return [profile, frames];
}

// 그래프의 SVG 라벨은 최초 마운트 때 한 번만 폭을 잰다. 본문 서체의 영문과 한글을 먼저 준비한다.
// 파일과 실제 앱의 로딩 순서는 건드리지 않고, 촬영 서버의 첫 문서만 조정한다.
function prepareFonts(server) {
  const html = readFileSync(resolve(root, "site/index.html"), "utf8");
  const ready = html.replace(/<script type="module"[^>]* src="([^"]+)"><\/script>/,
    '<script type="module">await document.fonts.load("12px " + getComputedStyle(document.body).fontFamily, "ABC123작업"); await import("$1");</script>');
  assert.notEqual(ready, html, "정적 빌드 진입점이 없음");
  server.middlewares.use((req, res, next) => {
    if (req.url !== "/") return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(ready);
  });
}
const server = await preview({
  root, configFile: false, build: { outDir: kind === "states" ? "site" : kind },
  preview: { host: "127.0.0.1", port: 0 },
  plugins: kind === "site" ? [{ name: "catalog-fonts", configurePreviewServer: prepareFonts }] : [],
});
let browser;
try {
  browser = await chromium.launch();
  const results = [];
  if (kind === "states") {
    results.push(["states", await captureStates(browser, server.resolvedUrls.local[0], saveFrames)]);
  } else for (const width of [1280, 320]) {
    results.push(...await Promise.all(profiles.filter(p => p.width === width).map(p =>
      capture(browser, server.resolvedUrls.local[0], p))));
  }
  const ids = frames => frames.map(({ name, components, exports }) => ({ name, components, exports }));
  for (const [, frames] of results) assert.deepEqual(ids(frames), ids(results[0][1]), "조건별 표본 불일치");
  writeFileSync(resolve(root, kind + ".json"), JSON.stringify({
    chromium: browser.version(), profiles: Object.fromEntries(results),
  }, null, 2) + "\n");
} finally {
  await browser?.close();
  await server.close();
}
