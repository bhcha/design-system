import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { digest } from "../catalog/contract.mjs";
import { buttonScenes, contexts } from "./button.mjs";
import { draft, formatInterfaces, portableInterfaces, verifyInterfaces } from "./interfaces.mjs";
import { selectionScenes } from "./selection.mjs";
import { portableTokens, resolveToken } from "./tokens.mjs";

// 공통 입력으로 승인한 콘텐츠 슬롯만 올린다. DOM의 children 상속만으로는 충분하지 않다.
function addContentSlots(components, catalog, content) {
  const definitions = new Map(catalog.components.map(c => [c.id, c]));
  for (const id of content) {
    const raw = definitions.get(id);
    assert(raw && !components[id].props.children && !raw.props.children && !raw.branches.length,
      "기본 콘텐츠와 충돌하거나 알 수 없는 ID " + id);
    const inherited = raw.inherited.map(key => catalog.sharedProps[key].children).filter(Boolean);
    assert.equal(inherited.length, 1, "콘텐츠 상속 확인 필요 " + id);
    const [child] = inherited;
    assert(child.type === "ReactNode" && child.kind === "slot" && !child.required && child.nullable &&
      child.defaultStatus === "none", "콘텐츠 타입 변경 " + id);
    components[id].props.children = { kind: "slot", nullable: true };
  }
}

// 파일 안에서 찾은 토큰은 특정 속성이나 상태에서 쓰인다고 단정하지 않는다.
function references(catalog) {
  const tokensByItem = Object.fromEntries(Object.entries(catalog.items).map(([item, files]) => {
    const names = files.flatMap(file => (catalog.files[file]?.bindings ?? []).map(b => b.token.slice(2)));
    return [item, [...new Set(names)].sort()];
  }));
  const composes = Object.fromEntries(catalog.components.filter(c => c.composes.length).map(c => [c.id, c.composes]));
  return { tokensByItem, composes };
}

export function compileFoundation(catalog, interfaces, button, content, selection) {
  verifyInterfaces(interfaces, catalog.components);
  const components = portableInterfaces(interfaces);
  addContentSlots(components, catalog, content);
  const tokens = portableTokens(catalog);
  for (const [name, token] of Object.entries(tokens)) {
    assert(token.declarations.length, "선언 누락 " + name);
    for (const { value } of token.declarations) {
      assert.notEqual(value.kind, "unsupported", "토큰 변환 필요 " + name + " " + value.reason);
    }
    for (const ctx of contexts) resolveToken(tokens, name, ctx);
  }
  const body = { version: 1, components, tokens, button, selection, references: references(catalog) };
  const source = { ...catalog.source, catalogDigest: catalog.source.digest, digest: digest(body) };
  return { foundation: { source, ...body }, scenes: buttonScenes(body), selections: selectionScenes(body) };
}

export function writeFoundation(catalog, mode) {
  if (mode === "--draft") {
    writeFileSync("build/interfaces.proposed.json", formatInterfaces(draft(catalog.components)));
    console.log("검토용 사본 → build/interfaces.proposed.json");
    return;
  }
  const read = path => JSON.parse(readFileSync(path, "utf8"));
  const { foundation, scenes, selections } = compileFoundation(catalog, read("foundation/interfaces.json"), read("foundation/button.json"),
    read("foundation/content.json"), read("foundation/selection.json"));
  const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
  save("build/foundation.json", foundation);
  save("build/button-scenes.json", scenes);
  save("build/selection-scenes.json", selections);
  console.log("선택 장면", selections.length, "→ build/selection-scenes.json");
  console.log("공통 명세 → build/foundation.json · 버튼 장면", scenes.length, "→ build/button-scenes.json");
}
