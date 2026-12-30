/** 기존 배포판 캡처를 검토하는 명시적 절차. 일반 검사에서 다시 쓰지 않는다. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const [dir, revision] = process.argv.slice(2);
assert(dir && /^[a-f0-9]{40}$/.test(revision), "baseline.mjs <저장 폴더> <원본 커밋>");
const read = file => readFileSync(join(dir, file), "utf8");
const { chromium, profiles } = JSON.parse(read("site.json"));
const states = JSON.parse(read("states.json"));
// 추출기 도입 전 기준은 공용 parity의 장면·상태만 포함했다.
states.profiles.states = states.profiles.states.filter(f => !f.exports.length).map(frame => {
  delete frame.subject;
  return frame;
});
assert.equal(chromium, states.chromium);
const specimens = [...profiles["1280-light"], ...states.profiles.states];
const registry = [...new Set(specimens.flatMap(s => s.components))].sort();
const native = read("parity.md").split("\n")[0].replace(/^## /, "");
assert(native.includes("UI " + registry.length + "개, 표본·상태 " + specimens.length + "개,"));
const digests = Object.fromEntries(Object.entries({ ...profiles, ...states.profiles }).map(([key, frames]) => [
  key, createHash("sha256").update(JSON.stringify(frames)).digest("hex"),
]));
console.log(JSON.stringify({ revision, chromium, native, digests,
  specimens: Object.fromEntries(specimens.map(s => [s.name, s.components])) }, null, 2));
