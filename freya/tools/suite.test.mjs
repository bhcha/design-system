import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { verifyPaint } from "./suite/paint.mjs";
import { check, expand, inputs, specialized, validate, verifySuite } from "./suite/check.mjs";

const item = "demo";
const catalog = [...specialized, item];
const specs = [
  {
    item,
    texts: ["열기"],
    steps: [
      { click: { web: "@button", native: "@open" }, states: [{ slot: "demo", key: "expanded", value: true }] },
    ],
  },
];
const scenes = expand(specs);
const requests = inputs(scenes);
const rows = scenes.map(({ id }) => ({
  id,
  observations: [{ nodes: [{ text: "열기" }] }, { nodes: [{ slot: "demo", expanded: true }] }],
}));

test("설치 목록과 대조하고 네 환경에서 초기 화면과 모든 조작을 확인한다", () => {
  const result = verifySuite(catalog, scenes, requests, rows, rows);
  assert.equal(result.frames.length, 8);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(requests[0].steps, [{ click: "@open" }]);
  assert(!("texts" in requests[0]));
  assert.throws(() => verifySuite([...catalog, "added"], scenes, requests, rows, rows));
  assert.throws(() => verifySuite(catalog, scenes.slice(0, -1), requests, rows, rows));
  assert.throws(() => verifySuite(catalog, scenes, requests, rows.slice(1), rows));
  assert.throws(() => verifySuite(catalog, scenes, requests, rows, rows.toReversed()));
  assert.throws(() => verifySuite(catalog, scenes, requests.toReversed(), rows, rows));
  for (const invalid of [
    [...specs, ...specs],
    [{ item }],
    [{ item, texts: [" "] }],
    [{ item, slots: ["a"], steps: [{ key: "Escape" }] }],
    [{ item, slots: ["a"], steps: [{ texts: ["b"] }] }],
  ]) {
    assert.throws(() => validate(invalid, catalog, true));
  }
});

test("조작을 지우거나 표시 전용 분류와 달라지면 실패한다", () => {
  assert.throws(() => validate([{ item, texts: ["열기"] }], catalog, true), /조작 누락/);
  validate([{ item: "badge", texts: ["새 소식"] }], ["badge"], true);
  assert.throws(() => validate([{ ...specs[0], item: "badge" }], ["badge"], true), /표시 전용/);
});

test("양쪽 상태가 함께 틀려도 실패하고 누락 또는 중복된 측정 단계도 걸러낸다", () => {
  const wrong = structuredClone(rows);
  wrong[0].observations[1].nodes[0].expanded = false;
  wrong[1].observations.pop();
  wrong[2].observations.push({ nodes: [] });
  const { errors } = verifySuite(catalog, scenes, requests, wrong, wrong);
  for (const side of ["web", "native"]) {
    const failures = errors.filter((v) => v.startsWith(side + " "));
    assert(failures.some((v) => v.includes("expanded")));
    assert.equal(failures.filter((v) => v.includes("단계 수")).length, 2);
  }
});

test("가로 간격과 같은 행을 확인한다", () => {
  const spec = { apart: [{ left: "이름", right: "@badge", gap: 4, maxGap: 8 }] };
  const measure = (x, y) =>
    check(
      spec,
      {
        nodes: [
          { text: "긴 이름", x: 10, y: 0, width: 20, height: 16 },
          { slot: "badge", x, y, width: 14, height: 16 },
        ],
      },
      "native",
    );
  assert.deepEqual(measure(34, 1), []);
  assert.equal(measure(29, 1).length, 1);
  assert.equal(measure(39, 1).length, 1);
  assert.equal(measure(34, 20).length, 1);
});

test("앱에 전달된 콜백의 중복·누락·잘못된 값을 거부한다", () => {
  const spec = { events: ["submit:a"] };
  for (const events of [undefined, [], ["submit:b"], ["submit:a", "submit:a"]]) {
    assert.equal(check(spec, { nodes: [{}], events }, "web").length, 1);
  }
  assert.deepEqual(check(spec, { nodes: [{}], events: spec.events }, "native"), []);
});

test("같은 슬롯의 개수와 위치·크기를 비교하고 양쪽에 없는 요소도 거부한다", () => {
  const cases = expand([
    { item, texts: ["열기"], steps: [{ click: "열기", geometry: [{ web: "dialog", native: "sheet" }] }] },
  ]);
  const measure = (slot, x) =>
    cases.map(({ id }) => ({
      id,
      observations: [{ nodes: [{ text: "열기" }] }, { nodes: [{ slot, x, y: 10, width: 20, height: 16 }] }],
    }));
  const verify = (web, native) => verifySuite(catalog, cases, inputs(cases), web, native).errors;
  const web = measure("dialog", 0);
  const native = measure("sheet", 1);
  assert.deepEqual(verify(web, native), []);
  assert.equal(verify(web, measure("sheet", 2)).length, 4);
  assert.equal(verify(measure("wrong", 0), measure("wrong", 0)).length, 4);
  native[0].observations[1].nodes.push({ slot: "sheet" });
  delete native[1].observations[1].nodes[0].height;
  assert.equal(verify(web, native).length, 2);
});

test("양쪽 화면에 같은 잘못된 테두리가 생기면 각자 실패한다", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "suite-paint-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const sample = {
    ...scenes[0],
    steps: [],
    pixels: [{ slot: "button", index: 0, left: 0, token: "background" }],
  };
  const measured = [{ observations: [{ nodes: [{ slot: "button", x: 1, y: 0, height: 2 }] }] }];
  for (const side of ["web", "native"]) {
    mkdirSync(join(dir, side));
    const image = Buffer.alloc(3 * 3 * 3, 255);
    image.fill(0, 12, 15); // 가운데 한 점만 다르다.
    await sharp(image, { raw: { width: 3, height: 3, channels: 3 } })
      .png()
      .toFile(join(dir, side, sample.id + "-0.png"));
  }
  const verify = () => verifyPaint(dir, [sample], measured, measured);
  const errors = await verify();
  assert.equal(errors.length, 2);
  assert.match(errors[0], /^web .*background/);
  assert.match(errors[1], /^native .*background/);
  sample.pixels[0].left = 1;
  assert.deepEqual(await verify(), []);
});

test("조작 대상이 없어도 앞선 진단과 양쪽의 누락·손상된 캡처를 모두 알린다", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "suite-paint-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cases = structuredClone(scenes.slice(0, 1));
  cases[0].steps[0].pixels = [{ slot: "demo", index: 0, left: 0, token: "background" }];
  const web = structuredClone(rows.slice(0, 1));
  web[0].observations[1] = { error: "대상 누락 @button" };
  const native = rows.slice(0, 1);
  mkdirSync(join(dir, "web"));
  mkdirSync(join(dir, "native"));
  writeFileSync(join(dir, "native", cases[0].id + "-1.png"), "broken");

  const { errors } = verifySuite(catalog, cases, inputs(cases), web, native, false);
  errors.push(...(await verifyPaint(dir, cases, web, native)));
  assert.equal(errors.length, 3);
  assert.match(errors[0], /^web .* 1 대상 누락 @button/);
  assert.match(errors[1], /^web suite-demo-default-light-1\.png 캡처 읽기 실패/);
  assert.match(errors[2], /^native suite-demo-default-light-1\.png 캡처 읽기 실패/);
});
