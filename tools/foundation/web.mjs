import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import tailwind from "@tailwindcss/postcss";
import { build } from "vite";

// 실제 컴포넌트와 정적 웹용 서체를 메모리에서 묶는다. 별도 서버를 띄우지 않는다.
const previews = new Map();
async function buildPreview(entry) {
  const { output: bundle } = await build({
    configFile: false, logLevel: "error",
    resolve: { alias: {
      "@": resolve("src"),
      "next/link": resolve("src/lib/static-link.tsx"),
      "next/image": resolve("src/lib/static-image.tsx"),
    } },
    // 첫 빌드 뒤 Vite가 NODE_ENV를 바꿔도 다음 엔트리에서 같은 CSS를 생성한다.
    css: { postcss: { plugins: [tailwind({ base: resolve("src"), optimize: false })] } },
    build: {
      write: false, cssCodeSplit: false, assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      rolldownOptions: { input: entry, output: { format: "iife" } },
    },
  });
  const css = bundle.find(x => x.fileName.endsWith(".css")).source;
  assert(css.includes("data:font/woff2") && !/url\((?!["']?data:)/.test(css), "서체 파일 누락");
  return { css, script: bundle.find(x => x.isEntry).code };
}

export async function withPreview(scenes, output, run, entry = "tools/foundation/web.tsx", extraArgs = []) {
  assert(scenes.length && new Set(scenes.map(s => s.id)).size === scenes.length, "비어 있거나 중복된 장면");
  for (const { id, tone, scheme } of scenes) {
    assert(/^[a-zA-Z0-9-]+$/.test(id) && ["default", "app"].includes(tone) &&
      ["light", "dark"].includes(scheme), "잘못된 장면 " + id);
  }
  const path = resolve(entry);
  if (!previews.has(path)) previews.set(path, buildPreview(path));
  const { css, script } = await previews.get(path);
  mkdirSync(output, { recursive: true });
  // 직전 조작의 부분 래스터 캐시가 둥근 가장자리 픽셀에 남지 않게 한다.
  const browser = await chromium.launch({ args: ["--disable-partial-raster", "--disable-gpu", ...extraArgs] });
  try {
    const page = await browser.newPage({ viewport: { width: 240, height: 96 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    // 가상 출처에서만 쿠키와 내부 해시 이동을 사용한다. 실제 서버에는 요청하지 않는다.
    await page.route("https://preview.test/", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="ko"><body><main id="root" class="flex p-4"></main></body></html>' }));
    await page.goto("https://preview.test/");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    const results = await run(page);
    assert.deepEqual(errors, [], "미리보기 실행 중 오류");
    return results;
  } finally {
    await browser.close();
  }
}

// Chromium이 계산한 역할과 이름을 접근성 트리에서 직접 읽는다.
export async function getAccessibility(page) {
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
  return async selector => {
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    assert(nodeId, "접근성 검사 대상 누락 " + selector);
    const { nodes: [node] } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
    assert(node && !node.ignored, "접근성 트리에서 누락 " + selector);
    return { role: node.role.value, name: node.name?.value };
  };
}

export async function captureButtons(scenes, output) {
  return withPreview(scenes, output, async page => {
    const readAccessibility = await getAccessibility(page);
    const results = [];
    for (const scene of scenes) {
      await page.mouse.move(0, 0);
      const sample = await page.evaluate(async ({ id, tone, scheme, props }) => {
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
      }, scene);
      await page.screenshot({ path: resolve(output, scene.id + ".png"), animations: "disabled" });
      const { role, name } = await readAccessibility('button[data-slot="button"]');
      const button = page.getByRole("button", { name: scene.props.children, exact: true });
      assert.equal(await button.count(), 1, scene.id + " 접근 가능한 이름");
      await page.keyboard.press("Tab");
      const tab = await button.evaluate(el => document.activeElement === el);
      assert.equal(await page.evaluate(() => window.activations()), 0, scene.id + " 입력 전 활성화");
      await page.keyboard.press("Enter");
      const enter = await page.evaluate(() => window.activations());
      await page.keyboard.press("Space");
      const space = await page.evaluate(() => window.activations());
      const { x, y, width, height } = sample;
      await page.mouse.click(x + width / 2, y + height / 2);
      const presses = await page.evaluate(() => window.activations());
      results.push({
        ...sample, role, name, tab, presses,
        clicks: [enter, space - enter, presses - space],
      });
    }
    return results;
  });
}
