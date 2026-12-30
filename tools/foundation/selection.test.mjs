import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { contexts } from "./button.mjs";
import { selectionScenes, verifySelections } from "./selection.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const foundation = read("build/foundation.json");
const scenes = selectionScenes(foundation);
const sample = (scenario, role = "checkbox") => scenes.find(s => s.scenario === scenario && s.expected.role === role);

test("명세만으로 모든 크기와 톤을 만들고 속성 생략과 명시적 false를 구별한다", () => {
  assert.deepEqual(scenes, read("build/selection-scenes.json"));
  for (const { tone, scheme } of contexts) {
    const rows = scenes.filter(s => s.tone === tone && s.scheme === scheme);
    assert.equal(rows.filter(s => s.expected.role === "checkbox").length, 16);
    const switches = rows.filter(s => s.expected.role === "switch");
    for (const size of ["default", "sm"]) assert.equal(switches.filter(s => s.props.size === size).length, 13);
    const [omitted, normal, small] = switches.filter(s => s.scenario === "omitted");
    assert.deepEqual(omitted.props, {});
    assert.deepEqual(normal.expected, omitted.expected);
    assert(small.expected.width < normal.expected.width && small.expected.thumb < normal.expected.thumb);
    assert.deepEqual(rows.filter(s => s.scope === "web").map(s => s.mode), ["cancel", "cancel", "cancel"]);
  }
  assert.deepEqual(sample("omitted").props, {});
  assert.deepEqual(sample("off").props, { defaultChecked: false });
  assert.deepEqual(sample("fixed-off").props, { checked: false });
});

test("제어값과 요청, 읽기 전용과 비활성, 부분 선택과 실제 값을 독립적으로 다룬다", () => {
  for (const role of ["checkbox", "switch"]) {
    const get = key => sample(key, role).expected;
    for (const start of [true, false]) {
      const suffix = start ? "-on" : "-off";
      const fixed = get("fixed" + suffix), accept = get("accept" + suffix);
      assert.deepEqual(fixed.states.map(s => s.checked), [start, start, start]);
      assert.deepEqual(fixed.states[2].calls, [!start, !start]);
      assert.deepEqual(accept.states.map(s => s.checked), [start, !start, start]);
      assert.deepEqual(accept.states[2].calls, [!start, start]);
      assert.equal(get("readonly" + suffix).tab, true);
      assert.equal(get("disabled" + suffix).tab, false);
      for (const key of ["readonly", "disabled"]) assert.deepEqual(get(key + suffix).states[2].calls, []);
    }
    assert.equal(get("disabled-wins").tab, false);
    assert(get("disabled-wins").readOnly);
    assert.deepEqual(get("cancel").states, get("fixed-off").states);
  }
  assert.deepEqual(sample("mixed-off").expected.states, [
    { checked: false, aria: "mixed", calls: [] },
    { checked: true, aria: "mixed", calls: [true] },
    { checked: false, aria: "mixed", calls: [true, false] },
  ]);
});

test("장면 누락, 잘못된 입력과 이벤트, 웹 전용 취소 노출, 치수나 색 기준 손실은 생성 시 실패한다", () => {
  for (const [edit, message] of [
    [s => { s.checks = []; }, /공통 선택 장면/],
    [s => { s.checkboxOnly.pop(); }, /부분 선택 장면/],
    [s => { s.checks[0].input.defaultChecked = false; }, /초깃값 생략/],
    [s => { s.checks[1].input.checked = true; }, /제어값/],
    [s => { s.checks[3].input.defaultChecked = true; }, /초깃값 충돌/],
    [s => { s.checks[1].input.disabled = "false"; }, /잘못된 선택 속성/],
    [s => { s.checks.find(c => c.id === "disabled-off").input = { readOnly: true }; }, /비활성 조건/],
    [s => { delete s.checks.at(-1).scope; }, /웹 전용 취소/],
    [s => { s.outcomes.fixedOff.requests.pop(); }, /상태 또는 요청/],
    [s => { s.components["switch/Switch"].sizes.sm.thumb = 0; }, /치수 누락/],
    [s => { s.components["checkbox/Checkbox"].background.on = "spacing"; }, /색 토큰/],
    [s => { s.height = "color-primary"; }, /길이 토큰/],
  ]) {
    const selection = structuredClone(foundation.selection);
    edit(selection);
    assert.throws(() => selectionScenes({ ...foundation, selection }), message);
  }
  const copy = structuredClone(foundation);
  copy.components["switch/Switch"].props.onCheckedChange.args.push("string");
  assert.throws(() => selectionScenes(copy), /선택값 요청 인자/);
});

test("콜백 중복과 부분 선택 오표시, 색 손실, 스위치 폭 변화, 실측 누락을 잡는다", () => {
  const mixed = sample("mixed-off"), off = sample("off", "switch");
  const rows = [mixed, off];
  const result = rows.map(({ id, expected }) => ({
    id, ...structuredClone(expected), paint: [true, true, true],
    indicators: expected.role === "checkbox" ? Array(3).fill("checkbox-mixed") : ["left", "right", "left"],
  }));
  verifySelections(rows, result);
  assert.throws(() => verifySelections(rows, result.slice(1)), /선택 장면 누락/);
  for (const [edit, message] of [
    [r => { r[0].states[1].calls.push(true); }, /states/],
    [r => { r[0].states[2].aria = "false"; }, /states/],
    [r => { r[0].indicators[0] = "checkbox-check"; }, /선택 표시/],
    [r => { r[0].paint[0] = false; }, /토큰/],
    [r => { r[1].width = 1; }, /width/],
    [r => { r[1].thumb = 1; }, /thumb/],
  ]) {
    const bad = structuredClone(result);
    edit(bad);
    assert.throws(() => verifySelections(rows, bad), message);
  }
});
