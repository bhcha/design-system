import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { changes, contract, digest, validate } from "./contract.mjs";

const [dir] = process.argv.slice(2);
assert(dir, "compare.mjs <before와 after를 담은 폴더>");
const root = resolve(dir);
const read = (...parts) => JSON.parse(readFileSync(join(root, ...parts), "utf8"));
const all = new Map();
const summary = { pairs: 0, pixels: 0, visual: 0, style: 0, layout: 0, changed: 0, added: 0, removed: 0 };
const engine = new Set();
const key = (kind, name) => kind + "/" + name;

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
  for (const kind of ["site", "supplement", "states"]) {
    const { chromium, profiles } = read(side, kind + ".json");
    engine.add(chromium);
    const expected = kind === "states" ? ["states"] : ["1280-light", "1280-dark", "320-light", "320-dark"];
    assert.deepEqual(Object.keys(profiles).sort(), expected.sort(), "캡처 조건 누락");
    for (const [profile, frames] of Object.entries(profiles)) {
      assert(frames.length, side + " 빈 캡처");
      for (const f of frames) {
        const k = key(kind, f.name);
        const ids = links.get(k) ?? [];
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
    }
  }
  for (const k of links.keys()) assert(mapped.has(k), "공개 컴포넌트의 실제 표본이 없음 " + k);
  return { source, ...catalog };
}

async function raw(f) {
  const { data, info } = await sharp(join(root, f.image)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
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
  pair.layout = ["left", "top", "width", "height", "overflow"].some(k => a[k] !== b[k]);
  pair.style = a.style !== b.style;
  pair.pixels = 0;
  if (a.pixels !== b.pixels || a.width !== b.width || a.height !== b.height) {
    const width = Math.max(a.width, b.width), height = Math.max(a.height, b.height);
    const mask = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const p = 3 * (y * a.width + x), q = 3 * (y * b.width + x);
      if (x >= a.width || x >= b.width || y >= a.height || y >= b.height ||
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
  pair.status = pair.layout || pair.style || pair.pixels ? "changed" : "same";
  if (pair.status === "changed") summary.changed++;
}

if (process.argv.includes("--verify")) {
  const catalog = collect(".");
  assert.equal(engine.size, 1);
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
