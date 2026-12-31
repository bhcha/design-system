import assert from "node:assert/strict";
import { test } from "node:test";
import { changes, contract, validate } from "./contract.mjs";

function fixture() {
  const file = "ui/button.tsx", id = "button/Button";
  return {
    version: 1, items: { button: [file] }, publicExports: [{ id, kind: "component", item: "button" }],
    components: [{ id, file, props: { size: { type: '"sm" | "lg"', required: false, choices: ["sm", "lg"] } },
      inherited: ["attributes"], composes: [] }],
    sharedProps: { attributes: { disabled: { type: "boolean" } } }, specs: { button: "button" },
    coverage: { [id]: { catalog: [{ name: "button.tsx" }], supplement: [] } },
    files: { [file]: { bindings: [{ token: "--control-sm" }] } },
    tokens: { "--control-sm": { declarations: [{ raw: "32px" }] } }, externalTokens: {},
  };
}

test("속성 선택지 축소, 상속 변경, 토큰 변경과 공개 이름 삭제를 감지한다", () => {
  const data = fixture();
  validate(data);
  const initial = contract(data);
  assert.deepEqual(changes(initial, contract(fixture())), []);
  data.components[0].props.size.choices.pop();
  assert.deepEqual(changes(initial, contract(data)), ["~ components button/Button"]);
  data.components = fixture().components;
  data.sharedProps.attributes.disabled.type = "string";
  assert.deepEqual(changes(initial, contract(data)), ["~ components button/Button"]);
  data.tokens["--control-sm"].declarations[0].raw = "28px";
  assert(changes(initial, contract(data)).includes("~ tokens --control-sm"));
  data.components = [];
  assert(changes(initial, contract(data)).includes("- components button/Button"));
});

test("불완전한 공개 목록, 연결 누락과 기본값 충돌은 기준 갱신도 막는다", () => {
  for (const breakData of [
    x => x.publicExports.pop(), x => delete x.sharedProps.attributes, x => x.coverage = {},
    x => x.tokens = { "--another": {} }, x => x.components[0].props.size.defaultStatus = "conflict",
  ]) {
    const data = fixture();
    breakData(data);
    assert.throws(() => validate(data));
  }
});
