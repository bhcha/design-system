// 루트에서 실행한다. 등록된 ID, 구현 심볼, 변경된 입력을 조용히 건너뛰지 않는다.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { contract, digest } from "../../tools/catalog/contract.mjs";
import { buttonScenes } from "../../tools/foundation/button.mjs";
import { selectionScenes } from "../../tools/foundation/selection.mjs";
import { fieldScenes } from "./fields.mjs";
import { generateTokens } from "./tokens.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (path) => readFileSync(resolve(root, path), "utf8");
const json = (path) => JSON.parse(read(path));
const format = (value) => JSON.stringify(value, null, 2) + "\n";

export function bindings(components, groups) {
  const result = {};
  for (const [folder, group] of Object.entries(groups)) {
    for (const [id, reference] of Object.entries(group)) {
      assert(Object.hasOwn(components, id), "삭제되거나 잘못된 공개 ID " + id);
      assert(!Object.hasOwn(result, id), "중복 지정 " + id);
      assert.match(
        reference,
        /^(?:[a-z_0-9]+\/)*[a-z_0-9]+\.rs#[a-zA-Z_][a-zA-Z_0-9]*$/,
        "잘못된 구현 경로 " + id,
      );
      const [file, symbol] = reference.split("#");
      const path = "freya/crates/ui/src/" + (folder ? folder + "/" : "") + file;
      const code = read(path).replace(/\/\/.*$/gm, "");
      assert(
        new RegExp("\\b(?:struct|enum|fn|type|trait|mod|impl|const|use)\\s+" + symbol + "\\b").test(code),
        id + " 구현 심볼을 찾을 수 없습니다. " + reference,
      );
      result[id] = { path, symbol };
    }
  }
  const missing = Object.keys(components).filter((id) => !result[id]);
  assert(!missing.length, "Freya 구현 누락 " + missing.join(", "));
  return result;
}

export async function sync(check) {
  const foundation = json("build/foundation.json");
  const catalog = json("build/catalog.json");
  const { source, ...body } = foundation;
  assert.equal(body.version, 1);
  assert.equal(source.catalogDigest, catalog.source.digest);
  assert.equal(source.digest, digest(body));
  assert.deepEqual(json("build/button-scenes.json"), buttonScenes(body));
  assert.deepEqual(json("build/selection-scenes.json"), selectionScenes(body));
  const items = Object.keys(catalog.items).sort();
  const groups = Object.fromEntries(
    ["", "display", "forms", "navigation"].map((folder) => [
      folder,
      json("freya/crates/ui/src/" + (folder ? folder + "/" : "") + "coverage.json"),
    ]),
  );
  const table = bindings(body.components, groups);
  const ids = Object.keys(table).sort();
  assert.deepEqual([...new Set(ids.map((id) => id.split("/")[0]))].sort(), items);
  const { source: catalogSource, ...inputs } = catalog;
  assert.equal(catalogSource.digest, digest(inputs), "카탈로그 입력의 해시 불일치");
  const lock = contract(inputs);
  if (check) assert.deepEqual(lock, json("tools/catalog/catalog.lock.json"), "카탈로그 갱신 필요");
  const generated = await generateTokens(body);
  // 수작업으로 구현한 동작은 토큰처럼 생성할 수 없다. 영향을 받는 이름과 소스 해시를 남긴다.
  generated["bindings.lock.json"] = format({
    foundation: source.digest,
    catalog: source.catalogDigest,
    items: Object.fromEntries(items.map((item) => [item, lock.items[item]])),
    files: lock.files,
    ids: Object.fromEntries(
      ids.map((id) => [
        id,
        [
          table[id].path.slice("freya/crates/ui/src/".length) + "#" + table[id].symbol,
          digest(body.components[id]),
        ],
      ]),
    ),
  });
  generated["crates/gallery/src/items.in"] = "&" + format(items).trim() + "\n";
  // 동작을 바꿀 수 있는 소스 수정도 검토 대상에 포함한다.
  if (existsSync(resolve(root, "freya/bindings.lock.json"))) {
    const previous = json("freya/bindings.lock.json");
    const touched = items.filter(
      (item) =>
        previous.items[item] !== lock.items[item] ||
        catalog.items[item].some((file) => previous.files?.[file] !== lock.files[file]),
    );
    const reviewed = ids.filter(
      (id) => touched.includes(id.split("/")[0]) || previous.ids[id]?.[1] !== digest(body.components[id]),
    );
    if (reviewed.length) console.log("구현과 표본 확인 필요", reviewed.join(", "));
  }
  const changed = [];
  for (const [file, data] of Object.entries(generated)) {
    const path = resolve(root, "freya", file);
    if (existsSync(path) && readFileSync(path, "utf8") === data) continue;
    changed.push(file);
    if (!check) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, data);
    }
  }
  execFileSync(
    process.execPath,
    ["freya/crates/ui/src/forms/google-mark.mjs", ...(check ? ["--check"] : [])],
    { cwd: root, stdio: "inherit" },
  );
  if (check) assert(!changed.length, "npm run freya:sync 필요 " + changed.join(", "));
  const dir = resolve(root, "build/freya");
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, "bindings.json"), format({ source, table }));
  // 기대값은 렌더러로 보내지 않는다. 웹 전용 이벤트는 비교 제외 사유와 함께 남긴다.
  const scenes = [...buttonScenes(body), ...selectionScenes(body)];
  const common = scenes
    .filter((s) => s.scope !== "web")
    .map(({ id, tone, scheme, component, props, name, mode }) => ({
      id,
      tone,
      scheme,
      component: component ?? body.button.id,
      props,
      name,
      mode,
    }));
  writeFileSync(resolve(dir, "scenes.json"), format(common));
  const fields = fieldScenes();
  writeFileSync(resolve(dir, "fields.json"), format(fields));
  console.log(
    "Freya",
    items.length,
    "설치 항목",
    ids.length,
    "공개 ID",
    common.length + fields.length,
    "공통 장면",
    scenes.length - common.length,
    "웹 전용",
  );
  if (changed.length) console.log("생성", ...changed);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await sync(process.argv.includes("--check"));
