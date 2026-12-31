import { test } from "node:test";
import assert from "node:assert/strict";
import { fieldScenes, verifyFields } from "./fields.mjs";

function samples() {
  const scenes = fieldScenes();
  const web = scenes.map(({ id, component, props }) => {
    const input = component === "input";
    const disabled = id.includes("-disabled-");
    const display = { first: "첫 번째", middle: "중간" }[props.value] ?? "항목 선택";
    return {
      id, role: input ? "textbox" : "combobox", name: input ? "이름" : "모델",
      disabled, invalid: id.includes("-invalid-"), tab: !disabled,
      pointer: disabled ? [] : [input ? "submit:" + props.value + "x" : "change:last"],
      events: disabled ? [] : [input ? "submit:" + props.value + "x" : "change:last"],
      ...(!input && { display }),
    };
  });
  const native = structuredClone(web);
  for (const row of native) if (row.display) {
    row.finalNode = { name: row.name, value: row.display };
  }
  return { scenes, web, native };
}

test("입력·선택 각각 네 상태를 네 환경에서 검사하고 순서와 누락을 거른다", () => {
  const { scenes, web, native } = samples();
  assert.equal(new Set(scenes.map((s) => s.id)).size, 32);
  verifyFields(scenes, web, native);
  assert.throws(() => verifyFields(scenes, web, native.slice(1)), /누락/);
  assert.throws(() => verifyFields(scenes, web.reverse(), native), /누락/);
});

test("양쪽이 같이 잘못 제출하거나 비활성 옵션을 선택해도 실패한다", () => {
  for (const component of ["input", "select"]) {
    const { scenes, web, native } = samples();
    for (const rows of [web, native]) {
      const row = rows.find((r) => r.id.startsWith(component + "-filled-"));
      row.events = [component === "input" ? "submit:x" : "change:locked"];
    }
    assert.throws(() => verifyFields(scenes, web, native), /events/);
  }
});

test("선택 필드명이 설명에만 있으면 실패한다", () => {
  const { scenes, web, native } = samples();
  const select = native.find((r) => r.id.startsWith("select-"));
  select.description = select.name;
  select.name = null;
  assert.throws(() => verifyFields(scenes, web, native), /접근성 이름/);
});

test("키보드만 동작하고 클릭을 잃으면 양쪽 모두 실패한다", () => {
  const { scenes, web, native } = samples();
  for (const rows of [web, native]) rows.find(row => !row.disabled).pointer = [];
  assert.throws(() => verifyFields(scenes, web, native), /pointer/);
});

test("비활성 상태까지 최종 접근성 이름과 값을 독립적으로 확인한다", () => {
  for (const disabled of [true, false]) {
    const { scenes, web, native } = samples();
    verifyFields(scenes, web, native);
    const row = native.find(r => r.finalNode && r.disabled === disabled);
    row.finalNode = {name: row.display, value: row.display, description: row.name};
    assert.throws(() => verifyFields(scenes, web, native), /최종 접근성 이름/);
    delete row.finalNode;
    assert.throws(() => verifyFields(scenes, web, native), /최종 선택값/);
  }
});
