// 비교한 화면을 다른 프로그램이나 서버 없이 한 파일에서 열 수 있게 한다.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { build } from "vite";
import tailwind from "@tailwindcss/postcss";

const base = "build/freya/";
const read = (name) => JSON.parse(readFileSync(base + name, "utf8"));
const png = (path) => "data:image/png;base64," + readFileSync(base + path, "base64");
export async function report(includeCatalog = false) {
  const { summary, pictures } = read("results.json");
  const fields = new Set(read("fields.json").map((s) => s.id));
  const pair = (p) => ({
    id: p.file,
    title: p.file,
    pair: png("common/" + p.file + ".png"),
    ...stats(p, p.width * p.height),
  });
  const title = (id) =>
    (id.startsWith("app") ? "앱" : "기본") + " · " + (id.endsWith("dark") ? "어둡게" : "밝게");
  const stats = (p, total) => ({ mean: p.meanMaxChannelDelta, large: (p.large * 100) / total });
  const groups = [
    {
      title: "실행 창",
      description: "같은 알림 설정을 Chromium과 Freya에서 각각 720×480으로 실행했습니다.",
      rows: summary.windows.map((w) => ({
        id: w.id,
        title: title(w.id),
        pair: png("windows/" + w.id + "-pair.png"),
        delta: png("windows/" + w.id + "-delta.png"),
        ...stats(w, w.total),
      })),
    },
    {
      title: "공통 화면",
      description:
        "버튼은 초기 화면입니다. 체크박스·스위치는 끝 번호 0이 초기, 1이 Space 입력 후, 2가 클릭 후입니다.",
      rows: pictures.filter((p) => !fields.has(p.file)).map(pair),
    },
    {
      title: "입력과 선택",
      description:
        "320px 초기 화면입니다. 입력칸은 글자 추가와 제출, 선택은 비활성 항목 차단과 값 변경을 검사합니다." +
        (summary.labelDifferences ? " Freya 선택 상자는 필드명을 접근성 설명에 기록합니다. 웹의 접근성 이름과 차이가 있습니다." : ""),
      rows: pictures.filter((p) => fields.has(p.file)).map(pair),
    },
  ].filter((group) => group.rows.length);
  if (includeCatalog) {
    const rows = read("samples.json").map((s) => ({
      id: s.item + "-" + s.scheme,
      title: s.item + " · " + (s.scheme === "dark" ? "어둡게" : "밝게"),
      pair: png("catalog/" + s.file),
    }));
    assert.equal(rows.length, summary.items * 2);
    groups.push({
      title: "전체 표본",
      description:
        "React 카탈로그와 Freya 갤러리에서 대표 표본을 골랐습니다. 각 표본의 내용과 크기가 달라 픽셀 수치로 비교하지 않습니다.",
      rows,
    });
  }
  const { output } = await build({
    configFile: false,
    logLevel: "error",
    resolve: { alias: { "@": resolve("src") } },
    css: { postcss: { plugins: [tailwind()] } },
    build: {
      write: false,
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      rolldownOptions: { input: resolve("freya/tools/report.tsx"), output: { format: "iife" } },
    },
  });
  const css = output.find((f) => f.fileName.endsWith(".css")).source;
  const js = output.find((f) => f.isEntry).code;
  const data = JSON.stringify({ summary, groups }).replaceAll("<", "\\u003c");
  const pagePath = resolve(base, "index.html");
  writeFileSync(
    pagePath,
    [
      '<!doctype html><html lang="ko" data-ui-tone="app"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      "<title>React와 Freya 실행 화면 비교</title><style>" + css + "</style></head>",
      '<body><div id="root"></div><script type="application/json" id="data">' + data + "</script>",
      "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script></body></html>",
    ].join("\n"),
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL(pagePath).href);
    if (summary.windows.length) {
      await page.getByRole("button", { name: "픽셀 차이 보기" }).click();
      await page.locator("figure img").evaluate((img) => img.decode());
      await page.getByRole("button", { name: "나란히 보기" }).click();
    }
    for (const [i, g] of groups.entries()) {
      await page.locator("nav button").nth(i).click();
      await page.getByRole("button", { name: "다음", exact: true }).click();
      await page.getByRole("heading", { name: g.rows[1].title, exact: true }).waitFor();
      await page.getByLabel("장면 검색").fill(g.rows.at(-1).id);
      await page.getByRole("heading", { name: g.rows.at(-1).title, exact: true }).waitFor();
      await page.locator("figure img").evaluate((img) => img.decode());
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
  console.log(
    "오프라인 비교 화면 검사 통과",
    groups.map((g) => g.rows.length),
    base + "index.html",
  );
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await report();
