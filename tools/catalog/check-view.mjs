/** 오프라인 결과물을 실제 파일로 열어 전체 컴포넌트 탐색과 경로를 확인한다. */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const [dir] = process.argv.slice(2);
assert(dir, "check-view.mjs <비교 폴더>");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 880 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("requestfailed", r => errors.push(r.url()));
  const open = async name => {
    await page.goto(pathToFileURL(resolve(dir, name + ".html")).href);
    await page.locator("main h1").waitFor();
  };
  await open("index");
  const checked = await page.evaluate(async () => {
    const { catalog, previous, scenes } = window.catalogReview;
    const ids = new Set([...catalog.components, ...(previous?.components ?? [])].map(c => c.id));
    for (const id of ids) {
      location.hash = id;
      const until = performance.now() + 10000;
      while (document.querySelector("main")?.dataset.component !== id) {
        if (performance.now() > until) throw new Error("이동 실패 " + id);
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      const main = document.querySelector("main");
      const active = main.querySelector("h2")?.textContent;
      const scene = scenes.find(s => s.ids.includes(id) && s.name === active);
      if (!scene || main.querySelector("h1").textContent !== id.split("/")[1]) throw new Error("표본 불일치 " + id);
      const pair = scene.profiles["1280-light"];
      const files = [pair.before?.image, pair.after?.image].filter(Boolean);
      const images = [...main.querySelectorAll("img")];
      if (!images.length || images.length !== files.length) throw new Error("그림 누락 " + id);
      for (const [i, image] of images.entries()) {
        if (image.getAttribute("src") !== files[i]) throw new Error("그림 불일치 " + id);
        await image.decode();
      }
    }
    return ids.size;
  });
  for (const version of ["before", "after"]) {
    await open(version);
    assert.equal(await page.getByRole("button", { name: version === "before" ? "변경 전" : "변경 후", exact: true })
      .getAttribute("aria-pressed"), "true");
  }
  await open("changes");
  const change = await page.evaluate(() => {
    const scene = window.catalogReview.scenes.find(s => Object.values(s.profiles).some(p => p.status !== "same"));
    const pair = Object.values(scene?.profiles ?? {}).find(p => p.status !== "same");
    return pair && { name: scene.name, mask: pair.mask };
  });
  if (change) {
    assert.equal(await page.locator("main h2").first().textContent(), change.name);
    await page.getByRole("button", { name: "차이", exact: true }).click();
    if (change.mask) {
      const diff = page.getByAltText("다른 픽셀");
      assert.equal(await diff.getAttribute("src"), change.mask);
      await diff.evaluate(image => image.decode());
    }
    await open("index");
    await page.getByRole("button", { name: /^화면 변경 / }).click();
    const item = page.locator("aside nav button").nth(1);
    if (await item.count()) {
      const id = await item.getAttribute("title");
      await item.click();
      await page.locator('main[data-component="' + id + '"]').waitFor();
      assert(await page.evaluate(() => {
        const shown = [...document.querySelectorAll("main img")].map(i => i.getAttribute("src"));
        return window.catalogReview.scenes.some(s => Object.values(s.profiles).some(p =>
          p.status !== "same" && shown.length && shown.every(path => path === p.before?.image || path === p.after?.image)));
      }), "변경된 컴포넌트를 선택하면 차이가 있는 조건부터 보여야 합니다.");
    }
  } else {
    await page.getByText("변경된 화면이 없습니다.", { exact: true }).waitFor();
  }
  await open("index");
  await page.setViewportSize({ width: 320, height: 900 });
  for (const name of ["320 px", "어둡게", "겹쳐 보기", "차이", "속성", "토큰", "사용 기준"]) {
    await page.getByRole("button", { name, exact: true }).click();
    assert.equal(await page.evaluate(() => {
      const main = document.querySelector("main");
      return document.documentElement.scrollWidth === innerWidth && main.scrollWidth === main.clientWidth;
    }), true, "320px 넘침 " + name);
  }
  assert.deepEqual(errors, []);
  console.log("오프라인 탐색", checked, "개 / 전후 개별 화면과 320px 보기 통과");
} finally {
  await browser.close();
}
