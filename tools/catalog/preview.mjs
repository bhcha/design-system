/** 배포 앱과 분리된 검토용 빌드. file://에서도 동작하도록 JS와 CSS를 일반 파일로 쓴다. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import tailwind from "@tailwindcss/postcss";
import { build } from "vite";

const [dir, name] = process.argv.slice(2);
assert(dir && ["supplement", "review"].includes(name), "preview.mjs <저장 폴더> supplement|review");
const review = name === "review";
const dest = resolve(dir, review ? "." : "supplement");
mkdirSync(dest, { recursive: true });

const { output } = await build({
  configFile: false,
  logLevel: "error",
  resolve: { alias: {
    "@": resolve("src"),
    "next/link": resolve("src/lib/static-link.tsx"),
    "next/image": resolve("src/lib/static-image.tsx"),
  } },
  css: { postcss: { plugins: [tailwind()] } },
  build: {
    write: false, cssCodeSplit: false, assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rolldownOptions: {
      input: resolve("tools/catalog", review ? "review.tsx" : "supplement-entry.tsx"),
      output: { format: "iife", entryFileNames: name + ".js" },
    },
  },
});
const css = output.find(item => item.fileName.endsWith(".css")).source;
const js = output.find(item => item.fileName === name + ".js").code;
assert(css.includes("data:font/woff2") && !/url\((?!["']?data:)/.test(css), "서체 파일 누락");
const write = (file, data) => writeFileSync(resolve(dest, file), data);
write(name + ".css", css);
write(name + ".js", js);
const title = review ? "디자인 시스템 · 전후 비교" : "컴포넌트 보충 표본";
for (const mode of review ? ["index", "before", "after", "changes"] : ["index"]) {
  write(mode + ".html", [
    '<!doctype html><html lang="ko"' + (review ? ' data-ui-tone="app"' : "") + '><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>' + title + '</title><link rel="stylesheet" href="' + name + '.css"></head>',
    '<body><div id="root" data-mode="' + mode + '"></div>',
    review ? '<script src="comparison.js"></script>' : "",
    '<script src="' + name + '.js"></script></body></html>',
  ].join("\n"));
}
