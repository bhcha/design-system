import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buttonScenes, contexts, verifyButtons } from "./button.mjs";
import { compileFoundation } from "./build.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const catalog = read("build/catalog.json");
const interfaces = read("foundation/interfaces.json");
const button = read("foundation/button.json");
const selection = read("foundation/selection.json");
const content = read("foundation/content.json");
const { foundation, scenes } = compileFoundation(catalog, interfaces, button, content, selection);

test("배포용 명세를 단독으로 읽어 같은 장면을 생성한다", () => {
  assert.deepEqual(read("build/foundation.json"), foundation);
  assert.deepEqual(buttonScenes(read("build/foundation.json")), scenes);
  assert.deepEqual(read("build/button-scenes.json"), scenes);
  assert.doesNotMatch(JSON.stringify(foundation), /ReactNode|ReactElement|HTML\w+Element|var\(--/);
  const variants = foundation.components[button.id].props.variant.choices.filter(v => v !== "google");
  for (const { tone, scheme } of contexts) {
    const group = scenes.filter(s => s.tone === tone && s.scheme === scheme);
    const get = id => group.find(s => s.id === [tone, scheme, id].join("-"));
    for (const v of variants) {
      for (const size of button.text.sizes) {
        const enabled = get(v + "-" + size + "-enabled"), disabled = get(v + "-" + size + "-disabled");
        assert.deepEqual(enabled.props, { children: button.text.children, variant: v, size });
        assert.deepEqual(disabled.props, { ...enabled.props, disabled: true });
      }
    }
    assert.deepEqual(get("omitted").props, { children: button.text.children });
    assert.equal(get("idle").props.loading, false);
    assert.equal(get("busy").expected.busy, true);
    assert.equal(get("disabled-wins").expected.busy, false);
    assert.equal(get("disabled-wins").expected.disabled, true);
    assert.equal(get("normal-weight").expected.weight, 400);
  }
});

test("알 수 없는 토큰 표현식이나 조건은 공통 명세 출력을 막는다", () => {
  for (const malformed of [{ selector: ".other" }, { raw: "unknown()" }]) {
    const primary = structuredClone(catalog.tokens["--primary"]);
    Object.assign(primary.declarations[0], malformed);
    const source = { ...catalog, tokens: { ...catalog.tokens, "--primary": primary } };
    assert.throws(() => compileFoundation(source, interfaces, button, content, selection), /토큰 변환 필요 primary/);
  }
});

test("검토한 콘텐츠 슬롯만 허용하며 조합과 토큰 참조를 구별한다", () => {
  assert.equal(foundation.components["card/Card"].props.children.kind, "slot");
  assert.equal(foundation.components["input/Input"].props.children, undefined);
  assert.throws(() => compileFoundation(catalog, interfaces, button, ["button/Button"], selection), /콘텐츠와 충돌/);
  const { composes, tokensByItem } = foundation.references;
  assert(composes["alert-dialog/AlertDialogAction"].includes(button.id));
  assert.deepEqual(Object.keys(tokensByItem), Object.keys(catalog.items));
  for (const name of Object.values(tokensByItem).flat()) assert(Object.hasOwn(foundation.tokens, name));
});

test("전용 컴포넌트의 값·없는 속성·잘못된 단위·상태 누락을 거부한다", () => {
  for (const [edit, message] of [
    [b => { b.checks[0].input.variant = "google"; }, /전용 컴포넌트/],
    [b => { b.checks[0].input.render = "a"; }, /알 수 없는 속성/],
    [b => { b.checks[0].input.loading = "false"; }, /잘못된 속성값/],
    [b => { b.radius = "primary"; }, /토큰 종류/],
    [b => { b.height.sm = "unknown"; }, /정의되지 않은 토큰/],
    [b => { delete b.checks[1].expect.busy; }, /상태 기대값 누락/],
    [b => { b.text.states.pop(); }, assert.AssertionError],
  ]) {
    const copy = structuredClone(button);
    edit(copy);
    assert.throws(() => buttonScenes({ ...foundation, button: copy }), message);
  }
});

test("실측 누락과 시각·접근성·입력별 동작 차이를 잡는다", () => {
  const rows = scenes.map(({ id, props, expected }) => {
    const active = !expected.disabled && !expected.busy;
    return {
      id, ...expected, width: 90, background: "test", role: button.role, name: props.children,
      tab: !expected.disabled, presses: active ? 3 : 0, clicks: active ? [1, 1, 1] : [0, 0, 0],
    };
  });
  verifyButtons(scenes, rows);
  assert.throws(() => verifyButtons(scenes, rows.slice(1)), /실측 장면 누락/);
  for (const [id, values, message] of [
    ["omitted", { height: 1 }, /height/],
    ["busy", { width: 89 }, /폭/],
    ["normal-weight", { background: "other" }, /배경/],
    ["default-xs-enabled", { role: "link" }, /역할/],
    ["default-xs-disabled", { name: "" }, /접근 가능한 이름/],
    ["busy", { tab: false }, /포커스/],
    ["default-xs-disabled", { tab: true }, /포커스/],
    ["default-xs-enabled", { clicks: [2, 0, 1] }, /클릭별 활성화/],
    ["busy", { clicks: [0, 0, 1] }, /클릭별 활성화/],
    ["disabled-wins", { presses: 1 }, /활성화 횟수/],
  ]) {
    const bad = rows.map(row => row.id === "app-dark-" + id ? { ...row, ...values } : row);
    assert.throws(() => verifyButtons(scenes, bad), message);
  }
});
