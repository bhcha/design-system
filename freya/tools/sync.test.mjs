import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bindings } from "./sync.mjs";

const alias = "button/Button";
const components = { [alias]: {} };
const map = { [alias]: "button.rs#Button" };
test("공개 ID와 구현의 대응이 일대일이어야 한다", () => {
  assert.equal(bindings(components, { "": map })[alias].symbol, "Button");
  assert.throws(() => bindings({}, { "": map }), /잘못된/);
  assert.throws(() => bindings(components, {}), /누락/);
  assert.throws(() => bindings(components, { "": map, display: map }), /중복/);
});
test("존재하지 않는 심볼과 상위 경로를 받지 않는다", () => {
  assert.throws(() => bindings(components, { "": { [alias]: "button.rs#Missing" } }), /심볼/);
  assert.throws(() => bindings(components, { "": { [alias]: "../button.rs#Button" } }), /잘못된 구현 경로/);
});
test("원본 글꼴은 React와 동일한 바이트를 사용한다", () => {
  const dir = "freya/assets/fonts/";
  const matches = [
    ...readFileSync(dir + "SOURCES.md", "utf8").matchAll(/^\| `([^`]+\.woff2)` \| `([^`]+)` \| `([^`]+)`/gm),
  ];
  assert.equal(matches.length, 5);
  for (const [, name, pkg, file] of matches) {
    assert(readFileSync(dir + name).equals(readFileSync("node_modules/" + pkg + "/" + file)), name);
  }
});
