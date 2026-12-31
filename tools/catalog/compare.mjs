import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import sharp from "sharp";
import { changes, contract, digest, validate } from "./contract.mjs";

const [dir] = process.argv.slice(2);
assert(dir, "compare.mjs <before와 after를 담은 폴더>");
const root = resolve(dir);
const read = (...parts) => JSON.parse(readFileSync(join(root, ...parts), "utf8"));
const all = new Map();
const summary = { pairs: 0, pixels: 0, visual: 0, style: 0, layout: 0, structure: 0, changed: 0, added: 0, removed: 0 };
const engine = new Set();
const key = (kind, name) => kind + "/" + name;
const members = f => [[...f.components].sort(), [...f.exports].sort()];
const baseline = JSON.parse(readFileSync(new URL("./baseline.json", import.meta.url), "utf8"));

function collect(side) {
  const { source, ...catalog } = read(side, "catalog.json");
  validate(catalog);
  assert.equal(digest(catalog), source.digest, side + " 카탈로그 무결성 오류");
  const links = new Map();
  for (const [id, coverage] of Object.entries(catalog.coverage)) {
    for (const [entry, uses] of Object.entries(coverage)) {
      for (const u of uses) {
        const k = key(entry === "catalog" ? "site" : "supplement", [u.name, u.state].filter(Boolean).join(" / "));
        if (!links.has(k)) links.set(k, []);
        links.get(k).push(id);
      }
    }
  }
  const mapped = new Set();
  const specimens = new Map();
  const images = new Set();
  for (const kind of ["site", "supplement", "states"]) {
    const { chromium, profiles } = read(side, kind + ".json");
    engine.add(chromium);
    const expected = kind === "states" ? ["states"] : ["1280-light", "1280-dark", "320-light", "320-dark"];
    assert.deepEqual(Object.keys(profiles).sort(), expected.sort(), "캡처 조건 누락");
    let reference;
    for (const [profile, frames] of Object.entries(profiles)) {
      assert(frames.length, side + " 빈 캡처");
      const inventory = new Map();
      for (const f of frames) {
        const k = key(kind, f.name);
        assert(typeof f.name === "string" && f.name.trim(), "빈 표본 이름 " + kind);
        assert(Array.isArray(f.components) && Array.isArray(f.exports), "표본 구성 누락 " + k);
        assert(Number.isInteger(f.slots) && f.slots > 0 && /^[a-f0-9]{64}$/.test(f.style), "스타일 정보 오류 " + k);
        assert(/^images\/(?:[\w-]+\/)*[\w-]+\.png$/.test(f.image) && !images.has(f.image), "캡처 경로 오류 " + f.image);
        images.add(f.image);
        inventory.set(f.name, members(f));
        if (kind === "site" || (kind === "states" && !f.exports.length)) specimens.set(f.name, [...f.components].sort());
        const ids = kind === "states" ? f.exports : links.get(k) ?? [];
        for (const id of ids) assert(catalog.coverage[id], "표본의 공개 컴포넌트 없음 " + id);
        if (kind === "supplement") assert.deepEqual([...ids].sort(), [...f.exports].sort(), k);
        mapped.add(k);
        if (!all.has(k)) all.set(k, { name: f.name, kind, ids: [], items: [], profiles: {} });
        const row = all.get(k);
        row.ids = [...new Set([...row.ids, ...ids])];
        row.items = [...new Set([...row.items, ...f.components])];
        const pair = row.profiles[profile] ??= {};
        assert(!pair[side], "중복 캡처 " + k);
        pair[side] = { ...f, image: side + "/" + f.image };
      }
      // 순서와 무관하게 각 조건의 표본을 검사한다. 전후 같은 조건에서 함께 누락된 경우도 잡는다.
      reference ??= inventory;
      assert.deepEqual(inventory, reference, [side, kind, profile, "조건별 표본 불일치"].join(" "));
    }
  }
  // 원본 커밋에는 공개 API와 연결되지 않는 타이포그래피와 상호작용 상태의 목록도 있다.
  if (source.commit === baseline.revision && source.dirty === false) {
    const original = new Map(Object.entries(baseline.specimens).map(([name, items]) => [name, [...items].sort()]));
    assert.deepEqual(specimens, original, "원본 표본·상태 불일치");
  }
  for (const k of links.keys()) assert(mapped.has(k), "공개 컴포넌트의 실제 표본이 없음 " + k);
  return { source, ...catalog };
}

async function raw(f) {
  const image = sharp(join(root, f.image));
  const metadata = await image.metadata();
  assert(metadata.format === "png" && metadata.channels === 3, "RGB PNG가 아님 " + f.image);
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  assert(info.channels === 3 && info.width === f.width && info.height === f.height, f.image);
  assert.equal(createHash("sha256").update(data).digest("hex"), f.pixels, f.image);
  return data;
}

async function compare(pair, index) {
  const { before: a, after: b } = pair;
  if (!a || !b) {
    await raw(a ?? b);
    pair.status = a ? "removed" : "added";
    summary[pair.status]++;
    return;
  }
  summary.pairs++;
  const [left, right] = await Promise.all([raw(a), raw(b)]);
  pair.layout = ["left", "top", "width", "height", "overflow"].some(k => a[k] !== b[k])
    || !isDeepStrictEqual(a.subject, b.subject);
  pair.style = a.style !== b.style;
  pair.structure = a.slots !== b.slots || !isDeepStrictEqual(members(a), members(b));
  pair.pixels = 0;
  if (a.pixels !== b.pixels || a.width !== b.width || a.height !== b.height) {
    const width = Math.max(a.width, b.width), height = Math.max(a.height, b.height);
    const mask = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const p = 3 * (y * a.width + x), q = 3 * (y * b.width + x);
      const outsideA = x >= a.width || y >= a.height, outsideB = x >= b.width || y >= b.height;
      if (outsideA && outsideB) continue;
      if (outsideA || outsideB ||
          left[p] !== right[q] || left[p+1] !== right[q+1] || left[p+2] !== right[q+2]) {
        mask.writeUInt32BE(0xff0055ff, 4 * (y * width + x));
        pair.pixels++;
      }
    }
    pair.mask = "diff/" + index + ".png";
    await sharp(mask, { raw: { width, height, channels: 4 } }).png().toFile(join(root, pair.mask));
  }
  summary.pixels += pair.pixels;
  if (pair.pixels) summary.visual++;
  if (pair.style) summary.style++;
  if (pair.layout) summary.layout++;
  if (pair.structure) summary.structure++;
  pair.status = pair.layout || pair.style || pair.structure || pair.pixels ? "changed" : "same";
  if (pair.status === "changed") summary.changed++;
}

if (process.argv.includes("--verify")) {
  const catalog = collect(".");
  assert.equal(engine.size, 1);
  const frames = [...all.values()].flatMap(s => Object.values(s.profiles).map(pair => pair["."]));
  for (let i = 0; i < frames.length; i += 8) await Promise.all(frames.slice(i, i + 8).map(raw));
  console.log("실제 표본 연결 확인", catalog.components.length, "공개 컴포넌트 /", all.size, "표본·상태");
  process.exit(0);
}
const before = collect("before"), after = collect("after");
assert.equal(engine.size, 1, "서로 다른 Chromium 버전");
const differences = changes(contract(before), contract(after));
const scenes = [...all.values()];
mkdirSync(join(root, "diff"), { recursive: true });
const pairs = scenes.flatMap(s => Object.values(s.profiles));
for (let i = 0; i < pairs.length; i += 8) {
  await Promise.all(pairs.slice(i, i + 8).map((pair, j) => compare(pair, i + j)));
}
const report = { chromium: [...engine][0], before: before.source, after: after.source, summary, differences, scenes };
writeFileSync(join(root, "comparison.json"), JSON.stringify(report, null, 2) + "\n");
const data = { ...report, catalog: after, previous: differences.length ? before : undefined };
writeFileSync(join(root, "comparison.js"), "window.catalogReview=" + JSON.stringify(data) + ";\n");
console.log(scenes.length, "표본·상태 / 계약 차이", differences.length, summary);
if (process.argv.includes("--strict") && (differences.length || summary.changed || summary.added || summary.removed)) {
  process.exitCode = 1;
}
