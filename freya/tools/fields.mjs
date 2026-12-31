import assert from "node:assert/strict";

// 같은 입력만 두 렌더러에 전달한다. 기대 동작은 실행 후에 별도로 검사한다.
const options = [
  { value: "first", label: "첫 번째" },
  { value: "middle", label: "중간" },
  { value: "last", label: "마지막" },
  { value: "locked", label: "선택 불가", disabled: true },
];
const cases = {
  input: {
    empty: { value: "" },
    filled: { value: "한글 123" },
    invalid: { value: "example", invalid: true },
    disabled: { value: "읽기", disabled: true },
  },
  select: {
    empty: {},
    filled: { value: "first" },
    invalid: { value: "middle", invalid: true },
    disabled: { value: "first", disabled: true },
  },
};

export function fieldScenes() {
  const scenes = [];
  for (const tone of ["default", "app"]) {
    for (const scheme of ["light", "dark"]) {
      for (const [component, variants] of Object.entries(cases)) {
        const base = component === "input" ? { placeholder: "이름을 입력하세요" } : { placeholder: "항목 선택", options };
        for (const [state, props] of Object.entries(variants)) {
          const id = [component, state, tone, scheme].join("-");
          scenes.push({ id, component, tone, scheme, props: { ...base, ...props } });
        }
      }
    }
  }
  return scenes;
}

// 두 구현이 함께 잘못 동작해도 실패한다. 이름과 설명은 서로 대체하지 않는다.
export function verifyFields(scenes, web, native) {
  assert.deepEqual(scenes, fieldScenes(), "입력·선택 장면 갱신 필요");
  for (const rows of [web, native]) {
    assert.deepEqual(rows.map((r) => r.id), scenes.map((s) => s.id), "입력·선택 실측 누락");
  }
  const differences = [];
  for (const [index, { id, component, props }] of scenes.entries()) {
    const input = component === "input";
    const disabled = Boolean(props.disabled);
    const name = input ? "이름" : "모델";
    const expected = {
      role: input ? "textbox" : "combobox",
      disabled,
      invalid: Boolean(props.invalid),
      tab: !disabled,
      events: disabled ? [] : [input ? "submit:" + props.value + "x" : "change:last"],
    };
    if (!input) {
      expected.display = props.options.find((option) => option.value === props.value)?.label ?? props.placeholder;
    }
    const w = web[index];
    const n = native[index];
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(w[key], value, id + " React " + key);
      assert.deepEqual(n[key], value, id + " Freya " + key);
    }
    assert.equal(w.name, name, id + " React 접근성 이름");
    if (!input && n.name === null) {
      assert.equal(n.description, name, id + " Freya 필드 설명");
      differences.push({ id, reactName: w.name, freyaLabel: n.name, freyaDescription: n.description });
    } else {
      assert.equal(n.name, name, id + " Freya 접근성 이름");
    }
  }
  return differences;
}
