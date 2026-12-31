import { join } from "node:path";
import sharp from "sharp";
import { target } from "./check.mjs";

// 다섯 장면 모두 첫 조작으로 패널을 연다. 날짜 선택기만 양쪽 슬롯명이 다르다.
const panels = new Map([
  ["date-picker", { web: "@popover-content", native: "@date-picker-content" }],
  ["popover", "@popover-content"],
  ["info-popover", "@popover-content"],
  ["hover-card", "@hover-card-content"],
  ["tooltip", "@tooltip-content"],
]);
const geometry = ["x", "y", "width", "height"];
const depth = 16;
// 합성 반올림에 채널당 1/255만 허용한다. 가장 옅은 기본 다크 그림자의 실측 대비는 3/255다.
const tolerance = 1;

function panel(row, slot, side) {
  const nodes = row?.observations?.[1]?.nodes ?? [];
  const box = target(nodes, slot, side);
  if (
    !geometry.every((k) => Number.isFinite(box?.[k])) ||
    box.width <= 0 ||
    box.height <= 0 ||
    target(nodes, slot, side, 1)
  )
    throw new Error(side + " 패널 위치 측정 누락 또는 중복");
  return box;
}

async function strip(out, side, file, area) {
  const rgb = await sharp(join(out, side, file))
    .extract(area)
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer();
  const stride = area.width * 3;
  // 첫 줄의 테두리는 제외한다. 양쪽 그림자가 모두 사라져도 같은 단색이면 실패해야 한다.
  const tail = rgb.subarray((depth - 1) * stride);
  if (tail.length !== stride || tail.some((v, i) => v - rgb[stride + i] <= tolerance))
    throw new Error(side + " 그림자 명암 누락");
  return rgb;
}

export async function verifyShadows(out, scenes, web, native) {
  const errors = [];
  let count = 0;
  for (const [i, { item, id }] of scenes.entries()) {
    const slot = panels.get(item);
    if (!slot) continue;
    count++;
    const file = id + "-1.png";
    try {
      const a = panel(web[i], slot, "web");
      const b = panel(native[i], slot, "native");
      for (const k of geometry) {
        if (Math.abs(a[k] - b[k]) > 1) errors.push(file + " 패널 " + k + " web " + a[k] + " native " + b[k]);
      }
      // 둥근 모서리를 피해 웹 패널 아래 중앙 절반을 두 캡처의 같은 좌표에서 대조한다.
      const left = Math.round(a.x + a.width / 4);
      const width = Math.round(a.x + (a.width * 3) / 4) - left;
      const area = { left, top: Math.round(a.y + a.height), width, height: depth };
      if (width <= 0) throw new Error("그림자 측정 너비 누락");
      const reference = await strip(out, "web", file, area);
      const actual = await strip(out, "native", file, area);
      const pos = reference.findIndex((v, j) => Math.abs(v - actual[j]) > tolerance);
      if (pos >= 0) {
        const x = left + (Math.floor(pos / 3) % width);
        const y = area.top + Math.floor(pos / (width * 3));
        errors.push(file + " 그림자 " + [x, y] + " web " + reference[pos] + " native " + actual[pos]);
      }
    } catch (error) {
      errors.push(file + " " + error.message);
    }
  }
  if (!count) errors.push("그림자 비교 장면 누락");
  return errors;
}
