import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildRegistry } from "../registry/generate.mjs";
import { writeFoundation } from "../foundation/build.mjs";
import { extractComponents } from "./components.mjs";
import { extractCoverage } from "./coverage.mjs";
import { extractTokens, extractBindings } from "./tokens.mjs";
import { changes, contract, digest, validate } from "./contract.mjs";

const mode = process.argv[2] ?? "--build";
assert(["--build", "--check", "--update", "--draft"].includes(mode));
const registry = data => Object.fromEntries(data.items.filter(i => i.type === "registry:ui")
  .map(i => [i.name, i.files.map(f => f.path)]));
const items = registry(buildRegistry());
assert.deepEqual(items, registry(JSON.parse(readFileSync("registry.json", "utf8"))), "먼저 npm run registry:build 실행");

const api = extractComponents();
const sources = Object.values(items).flat().filter(file => file.endsWith(".tsx"));
const { tokens, externalTokens } = extractTokens();
const files = await extractBindings(sources, tokens);
// 비공개 별칭과 컴포넌트 내부 고정값 변경도 파일 단위 검토 대상으로 남긴다.
for (const paths of Object.values(items)) {
  for (const file of paths.filter(f => files[f])) {
    files[file].inputs = Object.fromEntries(paths.map(p => [p, digest(readFileSync(p, "utf8"))]));
  }
}
const coverage = extractCoverage(api.components);
const catalog = { version: 1, items, ...api, tokens, externalTokens, files, coverage };
validate(catalog);
const lock = contract(catalog);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const inputs = ["src", "registry.json", "package-lock.json", "tools/registry", "tools/catalog",
  "foundation", "tools/foundation", "tsconfig.json"];
const source = {
  commit: git("rev-parse", "HEAD"),
  dirty: Boolean(git("status", "--porcelain", "--", ...inputs)),
  digest: digest(catalog),
};
const output = JSON.stringify({ source, ...catalog }, null, 2) + "\n";
assert(!/(?:\/Users\/|\/home\/|[A-Z]:\\\\Users\\\\)/.test(output), "로컬 경로 포함");
mkdirSync("build", { recursive: true });
writeFileSync("build/catalog.json", output);
console.log("설치", Object.keys(items).length, "공개 컴포넌트", api.components.length,
  "토큰", Object.keys(tokens).length, "→ build/catalog.json");
writeFoundation({ source, ...catalog }, mode);
const path = "tools/catalog/catalog.lock.json";
if (mode === "--update") writeFileSync(path, JSON.stringify(lock, null, 2) + "\n");
if (mode === "--check") {
  const diff = changes(JSON.parse(readFileSync(path, "utf8")), lock);
  if (diff.length) {
    console.error(diff.join("\n"));
    throw new Error("카탈로그 변경 " + diff.length + "건. 표본과 속성·토큰을 검토한 뒤 npm run catalog:update 실행");
  }
}
