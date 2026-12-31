import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { verifyShadows } from "./suite/shadow.mjs";

const scenes = [{ id: "opened", item: "date-picker" }];
const box = { x: 7, y: 4, width: 20, height: 7 };
const rows = (slot, changes) => [
  { id: "opened", observations: [{ nodes: [] }, { nodes: [{ slot, ...box, ...changes }] }] },
];
const web = rows("popover-content");
const native = rows("date-picker-content");

function fixture(t) {
  const out = mkdtempSync(join(tmpdir(), "shadow-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  for (const side of ["web", "native"]) mkdirSync(join(out, side));
  return out;
}

async function frame(out, side, { shadow = true, difference = 0 } = {}) {
  const raw = { width: 36, height: 32, channels: 3 };
  const data = Buffer.alloc(raw.width * raw.height * 3, 23);
  const stride = raw.width * 3;
  const start = (box.y + box.height) * stride + (box.x + box.width / 4) * 3;
  // 기본 다크처럼 3단계 차이인 그림자와 별도로 첫 줄에는 테두리를 남긴다.
  for (let y = 0; y < 16; y++) {
    const offset = start + y * stride;
    const shade = shadow ? 3 - Math.floor(y / 5) : 0;
    data.fill(y === 0 ? 42 : 23 - shade, offset, offset + (box.width / 2) * 3);
  }
  const lastChannel = (box.width / 2) * 3 - 1;
  data[start + 9 * stride + lastChannel] += difference;
  await sharp(data, { raw }).png().toFile(join(out, side, "opened-1.png"));
}

test("패널 위치에서 잰 전체 그림자를 채널당 1단계까지만 허용한다", async (t) => {
  const out = fixture(t);
  await frame(out, "web");
  await frame(out, "native", { difference: 1 });
  assert.deepEqual(await verifyShadows(out, scenes, web, native), []);
  await frame(out, "native", { difference: 2 });
  const errors = await verifyShadows(out, scenes, web, native);
  assert.match(errors[0], /opened-1.png 그림자 21,20/);
});

test("한쪽 또는 양쪽에 테두리만 있고 그림자가 없으면 실패한다", async (t) => {
  const out = fixture(t);
  await frame(out, "web");
  await frame(out, "native", { shadow: false });
  assert.match((await verifyShadows(out, scenes, web, native))[0], /native 그림자 명암 누락/);
  await frame(out, "web", { shadow: false });
  assert.match((await verifyShadows(out, scenes, web, native))[0], /web 그림자 명암 누락/);
});

test("빈 표본, 누락된 캡처, 잘못된 슬롯과 위치, 잘린 측정 영역을 거부한다", async (t) => {
  const out = fixture(t);
  assert.match((await verifyShadows(out, [], [], []))[0], /장면 누락/);
  assert.match((await verifyShadows(out, scenes, web, native))[0], /opened-1.png/);
  await frame(out, "web");
  await frame(out, "native");
  assert.match((await verifyShadows(out, scenes, web, web))[0], /native 패널 위치/);
  const duplicate = structuredClone(native);
  const { nodes } = duplicate[0].observations[1];
  nodes.push(nodes[0]);
  assert.match((await verifyShadows(out, scenes, web, duplicate))[0], /중복/);
  for (const changes of [{ width: 0 }, { width: 0.1 }, { y: NaN }, { y: 20 }]) {
    const errors = await verifyShadows(
      out,
      scenes,
      rows("popover-content", changes),
      rows("date-picker-content", changes),
    );
    assert(errors.length > 0);
  }
  const shifted = rows("date-picker-content", { y: box.y + 4 });
  assert.match((await verifyShadows(out, scenes, web, shifted))[0], /패널 y/);
});
