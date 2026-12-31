import assert from "node:assert/strict";
import { createHash } from "node:crypto";

export const digest = data => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const sorted = pairs => Object.fromEntries(pairs.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));

export function validate(catalog) {
  const { items, publicExports, components, sharedProps, files, tokens, coverage } = catalog;
  const ids = components.map(c => c.id).sort();
  assert(ids.length > 0 && Object.keys(tokens).length > 0, "빈 카탈로그");
  assert.equal(new Set(ids).size, ids.length, "중복 컴포넌트");
  assert.deepEqual(ids, publicExports.filter(p => p.kind === "component").map(p => p.id).sort(), "공개 내보내기 불일치");
  assert.deepEqual([...new Set(ids.map(id => id.split("/")[0]))].sort(), Object.keys(items).sort(), "설치 항목 누락");
  assert.deepEqual(Object.keys(coverage).sort(), ids, "표본 연결 누락");
  for (const c of components) {
    assert(coverage[c.id].catalog.length || coverage[c.id].supplement.length, "빈 표본 연결 " + c.id);
    assert(items[c.id.split("/")[0]].includes(c.file) && files[c.file], "구현 파일 누락 " + c.id);
    for (const group of c.inherited) assert(sharedProps[group], "상속 정보 누락 " + c.id);
    for (const child of c.composes) assert(coverage[child], "알 수 없는 하위 컴포넌트 " + child);
    for (const [name, prop] of Object.entries(c.props)) {
      assert(prop.type && typeof prop.required === "boolean", "불완전한 속성 " + c.id + "." + name);
      assert.notEqual(prop.defaultStatus, "conflict", "기본값 충돌 " + c.id + "." + name);
    }
  }
  for (const [file, { bindings }] of Object.entries(files)) {
    for (const ref of bindings) assert(tokens[ref.token], "토큰 누락 " + file + " " + ref.token);
  }
}

// 전체 데이터를 저장소에 복사하지 않고 어떤 공개 항목에 검토가 필요한지 찾는다.
export function contract(data) {
  const hashes = object => sorted(Object.entries(object).map(([name, entry]) => [name, digest(entry)]));
  return {
    version: data.version,
    items: sorted(Object.keys(data.items).map(id => [id, digest([
      data.items[id], data.publicExports.filter(e => e.item === id), data.specs[id],
    ])])),
    components: sorted(data.components.map(c => [c.id, digest([
      c, c.inherited.map(key => data.sharedProps[key]), data.coverage[c.id],
    ])])),
    files: hashes(data.files), tokens: hashes(data.tokens), externalTokens: hashes(data.externalTokens),
  };
}

export function changes(before, after) {
  const rows = [];
  for (const section of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (section === "version") {
      if (before.version !== after.version) rows.push("version");
      continue;
    }
    const a = before[section] ?? {}, b = after[section] ?? {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (a[key] !== b[key]) rows.push((!a[key] ? "+" : !b[key] ? "-" : "~") + " " + section + " " + key);
    }
  }
  return rows;
}
