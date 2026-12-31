import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { digest } from "./contract.mjs";

const script = fileURLToPath(new URL("./compare.mjs", import.meta.url));
const profiles = ["1280-light", "1280-dark", "320-light", "320-dark"];
const ids = ["button/Button", "icon/Icon"];
const entries = { catalog: [{ name: "normal" }, { name: "hover" }], supplement: [{ name: "opened" }] };
const catalog = {
  version: 1, items: { button: ["ui.tsx"], icon: ["ui.tsx"] },
  publicExports: ids.map(id => ({ id, kind: "component", item: id.split("/")[0] })),
  components: ids.map(id => ({ id, file: "ui.tsx", props: {}, inherited: [], composes: [] })),
  coverage: Object.fromEntries(ids.map(id => [id, entries])),
  sharedProps: {}, specs: {}, files: { "ui.tsx": { bindings: [] } },
  tokens: { "--gap": { declarations: [{ raw: "4px" }] } }, externalTokens: {},
};
const pixels = Buffer.from(Array.from({ length: 18 }, (_, i) => i * 10));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const png = (bytes, width = 3) => sharp(bytes, { raw: { width, height: 6 / width, channels: 3 } }).png().toBuffer();

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "catalog-compare-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bytes = await png(pixels);
  const source = { commit: "1".repeat(40), dirty: false, digest: digest(catalog) };
  function snapshot(side) {
    const root = join(dir, side);
    mkdirSync(join(root, "images"), { recursive: true });
    const data = { catalog: { source, ...catalog } };
    for (const [kind, names] of Object.entries({ site: ["normal", "hover"], supplement: ["opened"], states: ["focus", "press"] })) {
      const frames = {};
      for (const profile of kind === "states" ? ["states"] : profiles) {
        frames[profile] = names.map(name => {
          const image = "images/" + profile + "-" + name + ".png";
          writeFileSync(join(root, image), bytes);
          return { name, image, components: ["button", "icon"], exports: kind === "supplement" ? [...ids] : [],
            top: 0, left: 0, width: 3, height: 2, style: "2".repeat(64), slots: 2, pixels: hash(pixels) };
        });
      }
      data[kind] = { chromium: "100", profiles: frames };
    }
    return data;
  }
  const before = snapshot("before"), after = snapshot("after");
  function run(verify = false) {
    for (const [side, data] of Object.entries({ before, after })) {
      for (const [kind, value] of Object.entries(data)) {
        writeFileSync(join(dir, side, kind + ".json"), JSON.stringify(value));
      }
    }
    const args = verify ? [join(dir, "after"), "--verify"] : [dir, "--strict"];
    return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: "utf8" });
  }
  const report = () => JSON.parse(readFileSync(join(dir, "comparison.json"), "utf8"));
  return { before, after, run, report, image: join(dir, "after", after.states.profiles.states[0].image) };
}

test("표본·컴포넌트·내보내기 이름은 순서와 무관하며 양쪽에서 같은 조건만 빠져도 실패한다", async t => {
  const { before, after, run, report } = await fixture(t);
  after.site.profiles["320-light"].reverse();
  after.site.profiles["320-light"][0].components.reverse();
  after.supplement.profiles["1280-dark"][0].exports.reverse();
  after.states.profiles.states[0].components.reverse();
  const ok = run();
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(report().summary.pairs, 14);
  for (const side of [before, after]) side.site.profiles["320-dark"].pop();
  for (const verify of [false, true]) {
    const failure = run(verify);
    assert.equal(failure.status, 1);
    assert.match(failure.stderr, /조건별 표본 불일치/);
  }
});

test("iframe 크기가 같아도 내부 검사 대상의 배치 차이를 감지한다", async t => {
  const { before, after, run, report } = await fixture(t);
  before.states.profiles.states[0].subject = { x: -5, y: 100, width: 320, height: 80 };
  after.states.profiles.states[0].subject = { x: 5, y: 100, width: 310, height: 80 };
  assert.equal(run().status, 1);
  assert.equal(report().summary.layout, 1);
});

test("픽셀이 같아도 슬롯 수와 컴포넌트 목록 변경을 따로 집계한다", async t => {
  const { after, run, report } = await fixture(t);
  const [first, second] = after.states.profiles.states;
  first.slots++;
  second.components.pop();
  assert.equal(run().status, 1);
  const { summary } = report();
  assert.equal(summary.structure, 2);
  assert.equal(summary.changed, 2);
  assert.equal(summary.pixels, 0);
});

test("단독 검증에서 파일 누락·픽셀 변조를, 양쪽 모드에서 투명도 변경을 거부한다", async t => {
  const { image, run } = await fixture(t);
  assert.equal(run(true).status, 0);
  rmSync(image);
  assert.equal(run(true).status, 1);
  writeFileSync(image, await png(Buffer.from(pixels).reverse()));
  assert.equal(run(true).status, 1);
  await sharp(await png(pixels)).ensureAlpha(0).png().toFile(image);
  for (const verify of [true, false]) {
    const failure = run(verify);
    assert.equal(failure.status, 1);
    assert.match(failure.stderr, /RGB PNG/);
  }
});

test("가로와 세로가 반대로 늘면 두 이미지 모두에 없는 모서리는 차이에서 제외한다", async t => {
  const { image, after, run, report } = await fixture(t);
  Object.assign(after.states.profiles.states[0], { width: 2, height: 3 });
  writeFileSync(image, await png(pixels, 2));
  assert.equal(run().status, 1);
  // 3×2와 2×3의 합집합 8픽셀 중 첫 행의 두 픽셀만 동일하다.
  assert.equal(report().summary.pixels, 6);
});
