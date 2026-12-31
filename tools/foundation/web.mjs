import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import tailwind from "@tailwindcss/postcss";
import { build } from "vite";

// 실제 컴포넌트와 정적 웹용 서체를 메모리에서 묶는다. 별도 서버를 띄우지 않는다.
let preview;
async function buildPreview() {
  const { output: bundle } = await build({
    configFile: false, logLevel: "error",
    resolve: { alias: { "@": resolve("src") } },
    css: { postcss: { plugins: [tailwind()] } },
    build: {
      write: false, cssCodeSplit: false, assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      rolldownOptions: { input: resolve("tools/foundation/web.tsx"), output: { format: "iife" } },
    },
  });
  const css = bundle.find(x => x.fileName.endsWith(".css")).source;
  assert(css.includes("data:font/woff2") && !/url\((?!["']?data:)/.test(css), "서체 파일 누락");
  return { css, script: bundle.find(x => x.isEntry).code };
}

export async function withPreview(scenes, output, run) {
  assert(scenes.length && new Set(scenes.map(s => s.id)).size === scenes.length, "비어 있거나 중복된 장면");
  for (const { id, tone, scheme } of scenes) {
    assert(/^[a-zA-Z0-9-]+$/.test(id) && ["default", "app"].includes(tone) &&
      ["light", "dark"].includes(scheme), "잘못된 장면 " + id);
  }
  const { css, script } = await (preview ??= buildPreview());
  mkdirSync(output, { recursive: true });
  // 직전 조작의 부분 래스터 캐시가 둥근 가장자리 픽셀에 남지 않게 한다.
  const browser = await chromium.launch({ args: ["--disable-partial-raster", "--disable-gpu"] });
  try {
    const page = await browser.newPage({ viewport: { width: 240, height: 96 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setContent('<!doctype html><html lang="ko"><body><main id="root" class="flex p-4"></main></body></html>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    const results = await run(page);
    assert.deepEqual(errors, [], "미리보기 실행 중 오류");
    return results;
  } finally {
    await browser.close();
  }
}

export async function captureButtons(scenes, output) {
  return withPreview(scenes, output, async page => {
    const results = [];
    for (const scene of scenes) {
      results.push(await page.evaluate(async ({ id, tone, scheme, props }) => {
        document.documentElement.dataset.uiTone = tone;
        document.documentElement.dataset.uiTheme = scheme;
        window.showButton(id, props);
        const button = document.querySelector('button[data-slot="button"]');
        const style = getComputedStyle(button);
        await document.fonts.load(style.font, props.children);
        await document.fonts.ready;
        const { x, y, width, height } = button.getBoundingClientRect();
        return {
          id, x, y, width, height, radius: parseFloat(style.borderTopLeftRadius),
          background: style.backgroundColor, color: style.color, weight: Number(style.fontWeight),
          fontSize: parseFloat(style.fontSize), lineHeight: parseFloat(style.lineHeight),
          disabled: button.disabled, busy: button.getAttribute("aria-busy") === "true",
          loadingSlot: Boolean(button.querySelector('[data-slot="button-label"]')),
        };
      }, scene));
      await page.screenshot({ path: resolve(output, scene.id + ".png"), animations: "disabled" });
      if (!scene.props.variant) {
        const button = page.getByRole("button", { name: scene.props.children, exact: true });
        assert.equal(await button.count(), 1, scene.id + " 접근 가능한 이름");
        await page.keyboard.press("Tab");
        assert.equal(await button.evaluate(el => document.activeElement === el), !scene.expected.disabled, scene.id + " 포커스");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Space");
        await button.evaluate(el => el.click());
        assert.equal(await page.evaluate(() => window.activations()), scene.expected.disabled || scene.expected.busy ? 0 : 3,
          scene.id + " 활성화 횟수");
      }
    }
    return results;
  });
}
