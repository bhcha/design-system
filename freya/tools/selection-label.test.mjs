import assert from "node:assert/strict";
import { test } from "node:test";
import { verifySelectionLabel } from "./selection-label.mjs";

const control = { width: 24, height: 24 };
function label(dy = 0, dx = 0, ink = 255) {
  const info = { width: 96, height: 48 };
  const data = Buffer.alloc(info.width * info.height * 3);
  for (const x of [16, 42, 50 + dx, 63 + dx]) {
    const at = ((27 + dy) * info.width + x) * 3;
    data.fill(x < 48 ? 255 : ink, at, at + 3);
  }
  return { info, data };
}

test("선택 글자의 농도 차이는 허용하고 1px 이동, 양쪽의 어긋남, 누락은 거부한다", () => {
  const check = (a, b) => verifySelectionLabel("sample", a, b, control).length;
  assert.equal(check(label(), label(0, 0, 128)), 0);
  assert.equal(check(label(), label(1)), 1);
  assert.equal(check(label(), label(0, -1)), 1);
  assert.equal(check(label(2), label(2)), 1);
  assert.equal(check(label(0, 0, 0), label()), 1);
});

test("색 채널 구성이 달라도 배경과 RGB 거리가 같으면 같은 무게로 센다", () => {
  const lcd = label(0, 0, 0);
  lcd.data.set([150, 200, 0], (27 * lcd.info.width + 50) * 3);
  lcd.data.set([0, 0, 250], (27 * lcd.info.width + 63) * 3);
  assert.deepEqual(verifySelectionLabel("lcd", label(), lcd, control), []);
  assert.equal(verifySelectionLabel("lcd", label(0, 1), lcd, control).length, 1);
});
