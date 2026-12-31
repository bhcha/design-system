import assert from "node:assert/strict";
import { contexts } from "./button.mjs";
import { resolveToken } from "./tokens.mjs";

function statesFor(check, rules, fields) {
  const { id, input, mode, scope, expect } = check;
  assert(/^[a-z-]+$/.test(id) && check.title.trim(), "잘못된 장면 " + id);
  assert(["internal", "fixed", "accept", "cancel"].includes(mode), "알 수 없는 모드 " + id);
  assert.equal(scope, mode === "cancel" ? "web" : undefined, "웹 전용 취소 " + id);
  assert.equal(Object.hasOwn(input, "checked"), ["fixed", "accept"].includes(mode), "제어값 누락 또는 충돌 " + id);
  assert(!("checked" in input && "defaultChecked" in input), "초깃값 충돌 " + id);
  if (id === "omitted") assert.deepEqual(input, {}, "초깃값 생략 필요");
  for (const [key, value] of Object.entries(input)) {
    assert(["checked", "defaultChecked", "disabled", "readOnly", "indeterminate"].includes(key) &&
      fields[key]?.kind === "boolean" && typeof value === "boolean", "잘못된 선택 속성 " + key);
  }
  assert.equal(Boolean(input.disabled), id.startsWith("disabled-") || id === "mixed-disabled", "비활성 조건 " + id);
  assert.equal(Boolean(input.readOnly), id.startsWith("readonly-") || id === "disabled-wins", "읽기 전용 조건 " + id);
  assert.equal(Boolean(input.indeterminate), id.startsWith("mixed-"), "부분 선택 조건 " + id);
  const outcome = rules.outcomes[expect];
  assert(outcome && outcome.values.length === 3 && [0, 2].includes(outcome.requests.length) &&
    [...outcome.values, ...outcome.requests].every(v => typeof v === "boolean"), "상태 또는 요청 누락 " + id);
  assert.equal(outcome.values[0], input.checked ?? input.defaultChecked ?? false, "초깃값 불일치 " + id);
  return outcome.values.map((checked, step) => ({
    checked, aria: input.indeterminate ? "mixed" : String(checked), calls: outcome.requests.slice(0, step),
  }));
}

// checked는 숨은 입력의 선택값이다. 부분 선택 표시와 변경 요청은 각기 독립적으로 확인한다.
export function selectionScenes({ components, tokens, selection }) {
  assert.deepEqual(selection.actions, ["Space", "click"]);
  assert(selection.name.trim());
  assert.deepEqual(Object.keys(selection.components).sort(), ["checkbox/Checkbox", "switch/Switch"]);
  assert.deepEqual(selection.checks.map(c => c.id), [
    "omitted", "off", "on", "fixed-off", "fixed-on", "accept-off", "accept-on", "disabled-off",
    "disabled-on", "readonly-off", "readonly-on", "disabled-wins", "cancel",
  ], "공통 선택 장면 누락");
  assert.deepEqual(selection.checkboxOnly.map(c => c.id), ["mixed-off", "mixed-on", "mixed-disabled"], "부분 선택 장면 누락");
  const scenes = [];
  for (const [component, spec] of Object.entries(selection.components)) {
    const { role } = spec;
    const fields = components[component].props;
    assert.equal(role, component.split("/")[0]);
    assert.deepEqual(fields.onCheckedChange, { kind: "event", args: ["boolean"] }, "선택값 요청 인자 " + component);
    const checkbox = role === "checkbox";
    if (!checkbox) {
      assert.deepEqual(Object.keys(spec.sizes), fields.size.choices, "스위치 크기 누락");
      assert.equal(fields.size.default, "default");
    }
    const checks = checkbox ? selection.checks.concat(selection.checkboxOnly) : selection.checks;
    for (const ctx of contexts) {
      function length(name) {
        const token = resolveToken(tokens, name, ctx);
        assert(token.kind === "length" && token.unit === "px" && token.value > 0, "길이 토큰 필요 " + name);
        return token.value;
      }
      function color(name) {
        const result = resolveToken(tokens, name, ctx);
        assert.equal(result.kind, "color", "색 토큰 필요 " + name);
        return result;
      }
      function dimensions(size) {
        const height = length(selection.height);
        if (checkbox) return { width: height, height, boxSize: length(spec.boxSize) };
        const { width, trackWidth, trackHeight, thumb } = spec.sizes[size ?? fields.size.default];
        const unit = length(spec.unit);
        assert([width, trackWidth, trackHeight, thumb].every(n => Number.isInteger(n) && n > 0), "스위치 치수 누락");
        return { height, width: width * unit, trackWidth: trackWidth * unit, trackHeight: trackHeight * unit, thumb: thumb * unit };
      }
      for (const check of checks) {
        const { id: scenario, title, input, mode } = check;
        const states = statesFor(check, selection, fields);
        const behavior = {
          role, name: selection.name, tab: !input.disabled,
          disabled: Boolean(input.disabled), readOnly: Boolean(input.readOnly), states,
        };
        const indicator = color(input.disabled ? spec.indicator.disabled : spec.indicator.on);
        const backgrounds = states.map(({ aria }) => {
          const { on, off, disabled } = spec.background;
          if (checkbox && !input.disabled && aria === "false") return null;
          return color(input.disabled ? disabled : aria === "false" ? off[ctx.tone] : on);
        });
        // 생략된 크기는 명시한 기본 크기와 별개로 한 번 더 잰다.
        const sizes = checkbox ? [undefined] : [...(scenario === "omitted" ? [undefined] : []), ...fields.size.choices];
        for (const size of sizes) {
          const id = [role, ctx.tone, ctx.scheme, scenario, size].filter(Boolean).join("-");
          const props = size ? { ...input, size } : { ...input };
          scenes.push({ id, component, ...ctx, scenario, title, name: selection.name, props, mode,
            scope: check.scope ?? "common", expected: { ...behavior, ...dimensions(size) }, backgrounds, indicator });
        }
      }
    }
  }
  assert(scenes.length && new Set(scenes.map(s => s.id)).size === scenes.length, "장면 누락 또는 중복");
  return scenes;
}

export function verifySelections(scenes, results) {
  assert.deepEqual(results.map(r => r.id), scenes.map(s => s.id), "선택 장면 누락");
  for (const [i, { id, expected }] of scenes.entries()) {
    const actual = results[i];
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(actual[key], value, id + " " + key + " 실측 " + JSON.stringify(actual[key]));
    }
    const marker = expected.role === "checkbox"
      ? { true: "checkbox-check", false: "none", mixed: "checkbox-mixed" }
      : { true: "right", false: "left" };
    assert.deepEqual(actual.indicators, expected.states.map(s => marker[s.aria]), id + " 선택 표시");
    assert.deepEqual(actual.paint, [true, true, true], id + " 상태별 배경·표시 토큰");
  }
}
