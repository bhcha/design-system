import assert from "node:assert/strict";
import { resolveToken } from "./tokens.mjs";

export const contexts = ["default", "app"].flatMap(tone => ["light", "dark"].map(scheme => ({ tone, scheme })));

function checkValue(field, value, name) {
  assert(field, "알 수 없는 속성 " + name);
  if (value === null && field.nullable) return;
  const ok = field.kind === "choice" ? field.choices.includes(value) :
    field.kind === "slot" ? typeof value === "string" && value.trim().length > 0 :
      typeof value === field.kind;
  assert(ok, "잘못된 속성값 " + name + " " + value);
}

// 런타임마다 같은 입력을 전달한다. 생략한 값은 그대로 두고 측정 기준에만 명세의 기본값을 적용한다.
export function buttonScenes({ components, tokens, button }) {
  const { id, radius, height, weight, owner, text, checks } = button;
  assert.equal(id, "button/Button");
  assert.equal(button.role, "button");
  const { props } = components[id];
  assert.deepEqual(Object.keys(height), props.size.choices, "크기별 높이 누락");
  assert.deepEqual(Object.keys(weight), props.weight.choices, "굵기별 토큰 누락");
  assert.deepEqual(text.sizes, props.size.choices.filter(v => !v.startsWith("icon") && !owner.size[v]));
  assert.deepEqual(text.states.map(s => s.id), ["enabled", "disabled"]);
  assert.deepEqual(checks.map(c => c.id), ["omitted", "idle", "busy", "disabled-wins", "normal-weight"]);
  for (const [key, names] of Object.entries(owner)) {
    for (const [value, target] of Object.entries(names)) {
      assert(props[key].choices.includes(value) && Object.hasOwn(components, target), "전용 조합 누락 " + value);
    }
  }
  const variants = props.variant.choices.filter(v => !owner.variant[v]);
  const rows = [];
  for (const ctx of contexts) {
    const measure = (token, kind) => {
      const result = resolveToken(tokens, token, ctx);
      assert(result.kind === kind && Number.isFinite(result.value) &&
        (kind !== "length" || result.unit === "px"), "토큰 종류 또는 단위 불일치 " + token);
      return result.value;
    };
    function add(name, args, { input, expect }) {
      const propsIn = { children: text.children, ...args, ...input };
      for (const [k, v] of Object.entries(propsIn)) {
        checkValue(props[k], v, k);
        assert(!Object.hasOwn(owner[k] ?? {}, v), "전용 컴포넌트를 사용해야 하는 값 " + v);
      }
      const chosen = key => Object.hasOwn(propsIn, key) ? propsIn[key] : props[key].default;
      const font = text.typography[ctx.tone][chosen("size")];
      assert.deepEqual(Object.keys(expect).sort(), ["busy", "disabled", "loadingSlot"], "상태 기대값 누락");
      assert(Object.values(expect).every(v => typeof v === "boolean"));
      const expected = {
        ...expect, height: measure(height[chosen("size")], "length"),
        fontSize: measure(font, "length"), lineHeight: measure(font + "--line-height", "length"),
        radius: measure(radius, "length"), weight: measure(weight[chosen("weight")], "fontWeight"),
      };
      rows.push({ id: [ctx.tone, ctx.scheme, name].join("-"), ...ctx, props: propsIn, expected });
    }
    for (const variant of variants) {
      for (const size of text.sizes) {
        for (const state of text.states) add([variant, size, state.id].join("-"), { variant, size }, state);
      }
    }
    for (const check of checks) add(check.id, {}, check);
  }
  assert(rows.length && new Set(rows.map(r => r.id)).size === rows.length, "장면 누락 또는 중복");
  return rows;
}

export function verifyButtons(scenes, results) {
  assert.deepEqual(results.map(r => r.id), scenes.map(s => s.id), "실측 장면 누락");
  const byId = new Map(results.map(r => [r.id, r]));
  for (const { id, props, expected } of scenes) {
    const actual = byId.get(id);
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(actual[key], value, id + " " + key + " 측정값 " + actual[key] + " 기준 " + value);
    }
    assert.equal(actual.role, "button", id + " 역할");
    assert.equal(actual.name, props.children, id + " 접근 가능한 이름");
    assert.equal(actual.tab, !expected.disabled, id + " 포커스");
    const count = expected.disabled || expected.busy ? 0 : 1;
    assert.deepEqual(actual.clicks, [count, count, count], id + " Enter·Space·클릭별 활성화");
    assert.equal(actual.presses, 3 * count, id + " 활성화 횟수");
  }
  for (const { tone, scheme } of contexts) {
    const get = name => byId.get([tone, scheme, name].join("-"));
    assert.equal(get("idle").width, get("busy").width, "처리 중 폭이 달라짐");
    assert.equal(get("omitted").background, get("normal-weight").background, "굵기 변경 시 배경이 달라짐");
  }
}
