import assert from "node:assert/strict";
import { test } from "node:test";
import { extractTokens } from "../catalog/tokens.mjs";
import { portableTokens, resolveToken } from "./tokens.mjs";

const catalog = extractTokens();
const tokens = portableTokens(catalog);
const light = { tone: "default", scheme: "light" };
const darkApp = { tone: "app", scheme: "dark" };

test("모든 이름과 선언 순서를 유지하고 플랫폼 코드 없이 기록한다", () => {
  assert.deepEqual(Object.keys(tokens), Object.keys(catalog.tokens).map(k => k.slice(2)));
  for (const [name, entry] of Object.entries(tokens)) {
    const source = catalog.tokens["--" + name];
    assert.equal(entry.declarations.length, source.declarations.length, name);
    assert.equal(entry.kind, source.kind, name);
    for (const d of entry.declarations) assert.notEqual(d.value.kind, "unsupported", name);
  }
  assert.doesNotMatch(JSON.stringify(tokens), /"--|var\(|calc\(|@theme|data-ui-|:root|#\w{6}|globals\.css/);
  assert.deepEqual(portableTokens(catalog), JSON.parse(JSON.stringify(tokens)));
});

test("네 가지 톤·명암에서 의미 토큰, 별칭과 단위를 확인한다", () => {
  for (const [tone, scheme, primary, background, foreground] of [
    ["default", "light", 0, 255, 0], ["default", "dark", 255, 23, 255],
    ["app", "light", 47, 255, 10], ["app", "dark", 216, 23, null],
  ]) {
    const get = name => resolveToken(tokens, name, { tone, scheme });
    const gray = n => ({ kind: "color", space: "srgb", channels: [n, n, n], alpha: 1 });
    assert.deepEqual(get("color-primary"), gray(primary));
    assert.deepEqual(get("primary"), get("color-primary"));
    assert.deepEqual(get("background"), gray(background));
    assert.deepEqual(get("foreground"), foreground === null ?
      { kind: "color", space: "oklch", channels: [0.985, 0, 0], alpha: 1 } : gray(foreground));
    assert.deepEqual(get("control-sm"), { kind: "length", value: tone === "app" ? 28 : 32, unit: "px" });
    assert.deepEqual(get("spacing-control-sm"), get("control-sm"));
    assert.deepEqual(get("radius"), { kind: "length", value: 12, unit: "px" });
    assert.deepEqual(get("tracking-heading"), { kind: "length", value: -0.01, unit: "em" });
    assert.deepEqual(get("default-transition-duration"), { kind: "duration", value: 125, unit: "ms" });
  }
});

test("조건부 선언 부재와 폴백, 외부 서체, 미계산 표현식을 구분한다", () => {
  assert.deepEqual(resolveToken(tokens, "sunken", light), { kind: "absent", name: "sunken" });
  assert.deepEqual(resolveToken(tokens, "color-sunken", light), resolveToken(tokens, "background", light));
  assert.deepEqual(resolveToken(tokens, "color-sunken", darkApp), resolveToken(tokens, "sunken", darkApp));
  assert.deepEqual(resolveToken(tokens, "font-inter", light), { kind: "external", name: "font-inter" });
  assert.deepEqual(resolveToken(tokens, "font-inter", darkApp).families[0], { kind: "external", name: "font-geist" });
  assert.deepEqual(resolveToken(tokens, "font-mono", light).families.slice(0, 2),
    [{ keyword: "ui-monospace" }, { family: "SFMono-Regular" }]);
  assert.equal(resolveToken(tokens, "accent", light).kind, "colorMix");
  assert.equal(resolveToken(tokens, "accent", darkApp).alpha, 0.075);
  assert.deepEqual(resolveToken(tokens, "spacing-focus-clearance", light), {
    kind: "sum", terms: [{ kind: "alias", name: "focus-width" }, { kind: "alias", name: "focus-offset" }],
  });
});

test("밀도·미디어·언어·특정 유틸리티 조건이 일반 선언을 덮지 않는다", () => {
  assert.deepEqual(tokens["text-xs--line-height"].declarations.at(-1).when,
    { density: "compact", minWidth: { value: 768, unit: "px" }, pointer: "fine" });
  assert.equal(resolveToken(tokens, "text-sm", darkApp).value, 13);
  assert.equal(resolveToken(tokens, "text-sm", light).value, 14);
  assert.equal(tokens["font-heading"].declarations.at(-1).when.language, "ko");
  assert.equal(tokens["color-mute"].declarations.at(-1).when.utility, "ui-google-mark");
  assert.equal(resolveToken(tokens, "color-mute", darkApp).channels[0], 115);
});

test("모르는 선택자·표현식, 순환과 누락을 정상 기본값으로 간주하지 않는다", () => {
  const fixture = portableTokens(extractTokens(
    ":root { --a: #ffffff; --b: #000000; --c: var(--a, var(--b)); --d: var(--b, red); } .new { --a: #000000; }",
  ));
  assert.deepEqual(resolveToken(fixture, "c", light), { kind: "unsupported", reason: "condition" });
  assert.deepEqual(resolveToken(fixture, "d", light), {
    kind: "unsupported", reason: "expression", references: [{ kind: "alias", name: "b" }],
  });
  fixture.c.declarations[0].value.name = "c";
  assert.throws(() => resolveToken(fixture, "c", light), /순환/);
  assert.throws(() => resolveToken(fixture, "missing", light), /정의되지/);
  assert.throws(() => resolveToken(fixture, "b", { ...light, scheme: "other" }), /명암/);
});
