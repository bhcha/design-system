import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

// 일반 실행은 새 폴더에서만 가능하다. CI는 방금 생성한 동일 빌드의 결과를 검증한다.
const supplied = process.argv[2];
const ci = supplied === "--built";
assert(supplied, "catalog:capture -- <새 폴더>");
const dir = resolve(ci ? "build/review/after" : supplied);
assert(ci || !existsSync(dir), "비교 기준 덮어쓰기 방지. 새 폴더를 지정하세요.");
const run = (...args) => execFileSync(process.execPath, args, { stdio: "inherit" });
if (!ci) {
  run("tools/catalog/generate.mjs");
  execFileSync("npm", ["run", "build:web"], { stdio: "inherit" });
}
mkdirSync(dir, { recursive: true });
copyFileSync("build/catalog.json", join(dir, "catalog.json"));
cpSync("examples/tauri-vite/dist", join(dir, "site"), { recursive: true });
run("tools/catalog/preview.mjs", dir, "supplement");
for (const group of ["site", "states", "supplement"]) run("tools/catalog/capture.mjs", dir, group);
run("tools/catalog/compare.mjs", dir, "--verify");
