import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compareReports } from "./assertions.mjs";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { buildRegistry } from "../../../tools/registry/generate.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const expected = buildRegistry().items.filter((item) => item.type === "registry:ui").map((item) => item.name).sort();

function nativeReport() {
  const target = process.env.CARGO_TARGET_DIR ?? resolve(root, "src-tauri/target");
  const binary = process.platform === "win32" ? "design-system-tauri-example.exe" : "design-system-tauri-example";
  const app = resolve(target, "debug", binary);
  const output = execFileSync(app, {
    encoding: "utf8", timeout: 90000, maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"],
  });
  const line = output.split("\n").find((line) => line.startsWith("PARITY "));
  assert(line, "Tauri 측정 결과 없음. npm run check:parity로 검사 전용 빌드를 만들었는지 확인하세요.");
  const report = JSON.parse(line.slice("PARITY ".length));
  if (report.error) throw new Error(`Tauri — ${report.error}`);
  return report;
}

async function webReport({ viewport, reducedMotion }) {
  const source = readFileSync(new URL("./probe.js", import.meta.url), "utf8");
  const server = await preview({ root, configFile: false, preview: { host: "127.0.0.1", port: 0 } });
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport, reducedMotion });
    await page.addInitScript({ path: fileURLToPath(new URL("./init.js", import.meta.url)) });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(server.resolvedUrls.local[0]);
    const report = await page.evaluate(`(${source})()`);
    assert.deepEqual(errors, [], "웹 카탈로그 실행 오류");
    return report;
  } finally {
    await browser?.close();
    await server.close();
  }
}

const reportDir = resolve(root, "test-results");
const reportFile = resolve(reportDir, "parity.md");
rmSync(reportFile, { force: true });
const tauri = nativeReport();
const web = await webReport(tauri);
console.log("prefers-reduced-motion", { web: web.reducedMotion, tauri: tauri.reducedMotion });
const total = compareReports(expected, web, tauri);
const summary = `Chromium ↔ Tauri 동등성 통과 — UI ${expected.length}개, 표본·상태 ${web.specimens.length}개, 요소 ${total}개`;
const rows = expected.map((id) => {
  const names = web.specimens.filter((s) => s.components.includes(id)).map((s) => s.name.replaceAll("|", "\\|"));
  return `| ${id} | ${names.join("<br>")} |`;
});
const md = [
  `## ${summary}`, "",
  `${process.platform} · ${process.arch} · ${web.viewport.width} × ${web.viewport.height} CSS px · prefers-reduced-motion ${web.reducedMotion}`,
  "등록된 표본의 구조, 주요 스타일과 일부 동작을 검사했다. 모든 입력과 화면 픽셀 전체를 비교하지 않는다.", "",
  "각 환경에서 사진집 사이드바 48건과 본문 8건의 정렬·간격·충돌·수치 위계를 별도로 확인했다.", "",
  "| 컴포넌트 | 두 환경에서 일치한 표본과 상태 |", "|---|---|", ...rows, "",
].join("\n");
mkdirSync(reportDir, { recursive: true });
writeFileSync(reportFile, md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(summary);
console.log("컴포넌트별 결과는 examples/tauri-vite/test-results/parity.md 에서 확인할 수 있습니다.");
