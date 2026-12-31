import assert from "node:assert/strict";

const name = (v, side) => (typeof v === "string" ? v : v[side]);
const normalize = (text) => text.replace(/\s+/g, " ").trim();
export function target(nodes, selector, side, index = 0) {
  const key = name(selector, side);
  return nodes.filter((n) =>
    key.startsWith("@")
      ? n.slot === key.slice(1)
      : key.startsWith("#")
        ? n.role === key.slice(1)
        : [n.text, n.name, n.value].some((v) => v?.includes(key)),
  )[index];
}

export function check(step, observation, side) {
  if (!observation?.nodes?.length) return [observation?.error || "측정 누락"];
  const { nodes } = observation;
  const errors = [];
  if (
    step.events &&
    (observation.events?.length !== step.events.length ||
      step.events.some((event, i) => observation.events[i] !== event))
  ) {
    errors.push("콜백 불일치 " + JSON.stringify(observation.events));
  }
  const label = nodes.map((n) => [n.text, n.name, n.value, n.placeholder].filter(Boolean).join(" ")).join(" ");
  const words = normalize(label);
  const text = normalize(nodes.map((n) => n.text || n.value).join(" "));
  if (step.item === "video-player") {
    const player = target(nodes, "@video-player", side);
    const rail = target(nodes, "@video-player-controls", side);
    const time = target(nodes, "@video-player-time", side);
    if (
      !player ||
      !rail ||
      !time ||
      Math.abs((player.width * 9) / 16 - player.height) > 1 ||
      Math.abs(player.y + player.height - rail.y - rail.height - 8) > 1 ||
      time.height > 20 ||
      time.x + time.width > rail.x + rail.width ||
      time.y < rail.y ||
      time.y + time.height > rail.y + rail.height
    )
      errors.push("영상 비율·조작부·시간 배치");
  }
  for (const { left, right, gap, maxGap = Infinity } of step.apart ?? []) {
    const a = target(nodes, left, side),
      b = target(nodes, right, side);
    const distance = b?.x - a?.x - a?.width;
    if (
      !(distance >= gap && distance <= maxGap) ||
      Math.max(a.y, b.y) >= Math.min(a.y + a.height, b.y + b.height)
    ) {
      errors.push("같은 줄의 간격 불일치 " + name(left, side) + " / " + name(right, side));
    }
  }
  for (const { within, row, top } of step.rowOffsets ?? []) {
    const area = target(nodes, within, side),
      line = target(nodes, row, side);
    const actual = line?.y - area?.y;
    // 웹 테두리와 Freya 내부 경계의 1px 차이는 허용한다.
    if (!Number.isFinite(actual) || Math.abs(actual - top) > 1) {
      errors.push(name(row, side) + " 세로 위치 기대 " + top + " 실제 " + actual);
    }
  }
  for (const t of step.texts ?? []) {
    if (!words.includes(normalize(t)) && !text.includes(normalize(t))) errors.push("글자 누락 " + t);
  }
  for (const t of step.absent ?? []) {
    if (words.includes(normalize(t)) || text.includes(normalize(t))) errors.push("남은 글자 " + t);
  }
  let pos = 0;
  for (const t of step.ordered ?? []) {
    const i = words.indexOf(normalize(t), pos);
    if (i < 0) errors.push("순서 또는 누락 " + t);
    else pos = i + normalize(t).length;
  }
  for (const [field, attr, present] of [
    ["slots", "slot", true],
    ["missing", "slot", false],
    ["roles", "role", true],
  ]) {
    for (const id of step[field] ?? []) {
      const key = name(id, side);
      if (nodes.some((n) => n[attr] === key) !== present) errors.push(field + " " + key);
    }
  }
  for (const state of step.states ?? []) {
    const key = name(state.slot, side);
    const candidates = nodes.filter((n) =>
      key.startsWith("#") ? n.role === key.slice(1) && n[state.key] != null : n.slot === key,
    );
    const actual = candidates[state.index ?? 0]?.[state.key];
    if (actual !== state.value) errors.push(key + "." + state.key + " 기대 " + state.value + " 실제 " + actual);
  }
  return errors;
}

export const specialized = ["button", "checkbox", "switch", "input", "select"];
// 조작을 지운 표본이 표시 전용으로 조용히 바뀌지 않게 한다.
// 새 표본이 표시만 검증하는 경우 여기에 명시해 함께 검토한다.
const initialOnly = new Set([
  "avatar",
  "badge",
  "bullet-list",
  "card",
  "code-avatar",
  "command-tag",
  "count-badge",
  "data-table",
  "definition-list",
  "faq-row",
  "figure",
  "gap-checklist",
  "history-list",
  "kbd",
  "lozenge",
  "masonry",
  "numbered-steps",
  "quote-block",
  "result-callout",
  "separator",
  "skeleton",
  "spinner",
  "stage-flow",
  "table",
  "terminal-card",
  "token-sample",
]);
export function validate(specs, catalog, full) {
  assert(specs?.length, "표본 없음");
  const items = specs.map((s) => s.item);
  const other = catalog.filter((item) => !specialized.includes(item));
  assert.equal(new Set(items).size, items.length, "표본 중복");
  for (const spec of specs) {
    assert(other.includes(spec.item) && /^[a-z0-9-]+$/.test(spec.item), "등록되지 않은 항목 " + spec.item);
    assert.equal(
      !!spec.steps?.length,
      !initialOnly.has(spec.item),
      spec.item + (spec.steps?.length ? " 표시 전용 분류 갱신 필요" : " 조작 누락"),
    );
    for (const len of [spec.width ?? 720, spec.height ?? 480])
      assert(Number.isInteger(len) && len > 0, spec.item + " 화면 크기");
    for (const step of [spec, ...(spec.steps ?? [])]) {
      for (const k of ["texts", "absent", "ordered", "roles", "slots", "missing", "geometry"]) {
        for (const value of step[k] ?? []) {
          for (const side of ["web", "native"]) assert(name(value, side)?.trim(), spec.item + " 빈 기대값");
        }
      }
      if (step !== spec)
        assert.equal(
          ["key", "click", "hover", "rightClick", "wheel"].filter((k) => step[k]).length,
          1,
          spec.item + " 조작",
        );
      if (step.wheel || step.deltaY !== undefined) {
        assert(step.wheel && Number.isFinite(step.deltaY) && step.deltaY !== 0, spec.item + " 휠 입력");
      }
      for (const { within, row, top } of step.rowOffsets ?? []) {
        assert(Number.isFinite(top), spec.item + " 세로 위치");
        for (const side of ["web", "native"])
          assert(name(within, side)?.trim() && name(row, side)?.trim(), spec.item + " 위치 대상");
      }
      assert(
        [
          "texts",
          "ordered",
          "slots",
          "roles",
          "states",
          "absent",
          "missing",
          "events",
          "rowOffsets",
          "geometry",
          "pixels",
          "apart",
        ].some((k) => step[k]?.length),
        spec.item + " 기대값 누락",
      );
    }
  }
  if (full) assert.deepEqual(items.sort(), other.sort(), "설치 항목과 공통 표본 불일치");
}

export function expand(specs, full = true) {
  return specs.flatMap((spec) =>
    (full ? ["default", "app"] : ["default"]).flatMap((tone) =>
      (full ? ["light", "dark"] : ["light"]).map((scheme) => ({
        width: 720,
        height: 480,
        props: {},
        steps: [],
        ...spec,
        tone,
        scheme,
        id: ["suite", spec.item, tone, scheme].join("-"),
      })),
    ),
  );
}

// 표본의 초기 입력과 조작만 네이티브로 전달한다.
export function inputs(scenes) {
  return scenes.map(({ id, item, tone, scheme, width, height, props, steps }) => ({
    id,
    item,
    tone,
    scheme,
    width,
    height,
    props,
    steps: steps.map((step) =>
      Object.fromEntries(
        ["key", "click", "hover", "rightClick", "wheel", "deltaY", "index"]
          .filter((k) => step[k] !== undefined)
          .map((k) => [k, nameForNative(step[k])]),
      ),
    ),
  }));
}
function nameForNative(value) {
  return typeof value === "object" ? value.native : value;
}

function compareGeometry(slots, web, native) {
  const errors = [];
  for (const slot of slots) {
    const a = web?.nodes?.filter((n) => n.slot === name(slot, "web")) ?? [];
    const b = native?.nodes?.filter((n) => n.slot === name(slot, "native")) ?? [];
    if (!a.length || a.length !== b.length) {
      errors.push(name(slot, "web") + " 개수 불일치 " + a.length + "/" + b.length);
      continue;
    }
    for (const [index, node] of a.entries()) {
      for (const field of ["x", "y", "width", "height"]) {
        const left = node[field],
          right = b[index][field];
        if (!Number.isFinite(left) || !Number.isFinite(right) || Math.abs(left - right) > 1) {
          errors.push(name(slot, "web") + "[" + index + "]." + field + " 웹 " + left + " Freya " + right);
        }
      }
    }
  }
  return errors;
}

// 저장된 결과로 비교 화면을 다시 만들 때도 장면, 실측 순서, 매 단계의 기대값을 재검사한다.
export function verifySuite(catalog, scenes, requests, web, native, full = true) {
  if (full) {
    const specs = scenes
      .filter((s) => s.tone === "default" && s.scheme === "light")
      .map((scene) =>
        Object.fromEntries(Object.entries(scene).filter(([key]) => !["id", "tone", "scheme"].includes(key))),
      );
    validate(specs, catalog, true);
    assert.deepEqual(scenes, expand(specs), "네 환경의 표본 또는 조작 순서 불일치");
  }
  assert.deepEqual(inputs(scenes), requests, "네이티브 입력 불일치");
  const errors = [];
  const frames = [];
  for (const [side, rows] of Object.entries({ web, native })) {
    assert.deepEqual(
      rows.map((r) => r.id),
      scenes.map((s) => s.id),
      side + " 장면 누락 또는 순서 변경",
    );
    for (const [i, scene] of scenes.entries()) {
      const { observations } = rows[i];
      if (observations.length !== scene.steps.length + 1)
        errors.push(side + " " + scene.id + " 측정 단계 수 불일치");
      for (const [j, step] of [scene, ...scene.steps].entries()) {
        const obs = observations[j];
        const reasons = check(step, obs, side);
        if (scene.item === "resizable") {
          const handle = target(obs?.nodes ?? [], "@resizable-handle", side);
          const panel = target(obs?.nodes ?? [], "@resizable-panel-group", side);
          const expected = j < 2 ? 192 : 208;
          if (!handle || !panel || !(Math.abs(handle.x - panel.x - expected) <= 1)) {
            reasons.push("첫 패널 너비 " + expected);
          }
        }
        if (j === 1 && ["video-dialog", "modal-dialog"].includes(scene.item)) {
          const video = scene.item === "video-dialog";
          const dialog = target(obs?.nodes ?? [], "@dialog-content", side);
          const width = Math.min(scene.width - (video || scene.width < 640 ? 32 : 0), 720);
          if (!dialog || Math.abs(dialog.width - width) > 1) reasons.push("대화상자 너비 " + width);
          if (video) {
            const player = target(obs?.nodes ?? [], "@video-player", side);
            if (
              !player ||
              Math.abs(player.width - (width - 32)) > 1 ||
              Math.abs(player.height - (player.width * 9) / 16) > 1
            )
              reasons.push("영상 너비와 비율");
          }
        }
        if (side === "native") {
          const geometry = [...(scene.geometry ?? []), ...(j ? (step.geometry ?? []) : [])];
          reasons.push(...compareGeometry(geometry, web[i].observations[j], obs));
        }
        if (side === "web")
          frames.push({
            file: scene.id + "-" + j,
            item: scene.item,
            width: scene.width,
            height: scene.height,
            step: j,
          });
        if (reasons.length) {
          const sample =
            obs?.nodes
              ?.map((n) => n.text || n.name || n.value)
              .filter(Boolean)
              .join("|")
              .slice(0, 220) ?? "";
          errors.push([side, scene.id, j, reasons.join(", "), sample].join(" "));
        }
      }
    }
  }
  return { errors, frames };
}
