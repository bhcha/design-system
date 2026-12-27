import assert from "node:assert/strict";

// 반투명 sRGB를 캔버스에서 다시 읽을 때 생기는 반올림만 허용한다.
function sameValue(key, a, b) {
  if (a === b) return true;
  if (key !== "color" && key !== "background") return false;
  if (!a || !b || a[3] !== b[3]) return false;
  if (a[3] === 255) return a.every((value, index) => value === b[index]);
  // 3% 불투명도에서는 1단계 차이가 읽을 때 32단계로 확대된다. 합성된 색의 차이를 잰다.
  const premultiply = (value) => Math.round(value * a[3] / 255);
  return a.slice(0, 3).every((value, index) => Math.abs(premultiply(value) - premultiply(b[index])) <= 1);
}

export function compareReports(expected, web, tauri) {
  for (const [name, report] of Object.entries({ tauri, web })) {
    const covered = new Set(report.specimens.flatMap((s) => s.components));
    const missing = expected.filter((id) => !covered.has(id));
    const extra = [...covered].filter((id) => !expected.includes(id));
    assert(!missing.length && !extra.length,
      `${name} — 표본 누락 [${missing.join(", ")}], 미등록 [${extra.join(", ")}]`);
    const names = report.specimens.map((s) => s.name);
    assert(names.length && new Set(names).size === names.length, `${name} — 표본·상태가 비었거나 중복됨`);
  }
  assert.deepEqual(web.viewport, tauri.viewport);
  assert(["reduce", "no-preference"].includes(tauri.reducedMotion), "동작 줄이기 설정 누락");
  assert.equal(web.reducedMotion, tauri.reducedMotion, "동작 줄이기 설정 불일치");
  assert.deepEqual(web.specimens.map((s) => s.name), tauri.specimens.map((s) => s.name), "표본·상태 불일치");
  assert.deepEqual(web.specimens.map((s) => s.components), tauri.specimens.map((s) => s.components), "표본별 컴포넌트 불일치");
  const differences = [];
  let total = 0;
  for (const [index, { name, slots }] of web.specimens.entries()) {
    const other = tauri.specimens[index].slots;
    total += slots.length;
    if (!slots.length || slots.length !== other.length) {
      differences.push(`${name} — 요소 수 웹 ${slots.length}, Tauri ${other.length}`);
      continue;
    }
    for (const [i, a] of slots.entries()) {
      const b = other[i];
      const keys = Object.keys({ ...a, ...b }).filter((key) => !sameValue(key, a[key], b[key]));
      if (!keys.length) continue;
      const diff = keys.map((key) => `${key} 웹 ${JSON.stringify(a[key])}, Tauri ${JSON.stringify(b[key])}`);
      differences.push(`${name} [${i}] ${a.slot ?? a.tag} — ${diff.join(" / ")}`);
      break;
    }
  }
  if (differences.length) throw new Error(`${differences.length}개 표본 불일치\n${differences.join("\n")}`);
  return total;
}
