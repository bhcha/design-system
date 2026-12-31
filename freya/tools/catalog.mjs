// 별도 내용의 웹 표본과 네이티브 표본은 원래 크기로 나란히 둔다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";
import { report } from "./report.mjs";
const dir = process.argv[2] || "build/review/after";
const root = "build/freya";
const out = join(root, "catalog");
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
assert.equal(read(join(dir, "catalog.json")).source.digest, read("freya/bindings.lock.json").catalog);
const gallery = read(join(dir, "site.json")).profiles;
mkdirSync(out, { recursive: true });
const table = [
  "# React와 Freya 표본",
  "",
  "왼쪽이 React 카탈로그이고 오른쪽이 Freya입니다. 내용과 창 크기가 다른 조합은 육안으로 확인합니다.",
  "",
  "| 설치 항목 | 테마 | React 원본 |",
  "|---|---|---|",
];
for (const { item, scheme, file } of read(join(root, "samples.json"))) {
  const matches = gallery["1280-" + scheme].filter((f) => f.components.includes(item));
  const frame = matches.find((f) => f.name.includes(item + ".tsx")) || matches[0];
  assert(frame, item + " 웹 표본 누락");
  const input = join(dir, frame.image);
  const right = join(root, "native", file);
  const { width, height } = await sharp(input).metadata();
  const bg = scheme === "dark" ? "black" : "white";
  await sharp({ create: { width: width + 720, height: Math.max(height, 480), channels: 3, background: bg } })
    .composite([
      { input, top: 0, left: 0 },
      { input: right, top: 0, left: width },
    ])
    .png()
    .toFile(join(out, file));
  table.push("| [" + item + "](" + file + ") | " + scheme + " | " + frame.name.replaceAll("|", "\\|") + " |");
}
writeFileSync(join(out, "README.md"), table.join("\n") + "\n");
console.log("카탈로그 비교", table.length - 6, "쌍");
await report(true);
