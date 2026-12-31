// 글자·모서리를 피해 슬롯 왼쪽 변의 가운데에서 잰다. 각 렌더러를 토큰에 따로 대조한다.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { target } from "./check.mjs";

export async function verifyPaint(out, scenes, web, native) {
  const { themes } = JSON.parse(readFileSync("freya/compare/reference/tokens.json", "utf8"));
  const errors = [];
  for (const [i, scene] of scenes.entries()) {
    const { tone, scheme, id } = scene;
    const { color } = themes[(tone === "app" ? "app-" : "base-") + scheme];
    for (const [j, step] of [scene, ...scene.steps].entries()) {
      if (!step.pixels?.length) continue;
      for (const [side, rows] of Object.entries({ web, native })) {
        const nodes = rows[i].observations[j]?.nodes ?? [];
        const file = id + "-" + j;
        let frame;
        try {
          frame = await sharp(join(out, side, file + ".png"))
            .removeAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
        } catch (error) {
          errors.push(side + " " + file + ".png 캡처 읽기 실패 " + error.message);
          continue;
        }
        const { data, info } = frame;
        for (const { slot, index, left, token } of step.pixels) {
          const node = target(nodes, "@" + slot, side, index);
          const x = Math.round(node?.x + left);
          const y = Math.round(node?.y + node?.height / 2);
          const where = [side, file, slot, index, left].join(" ");
          if (!(x >= 0 && x < info.width && y >= 0 && y < info.height)) {
            errors.push(where + " 측정 위치 누락");
            continue;
          }
          const key = typeof token === "string" ? token : token[tone];
          const rgba = color[key].rgba;
          const alpha = rgba[3] / 255;
          const at = (y * info.width + x) * 3;
          const rgb = data.subarray(at, at + 3);
          const expected = rgba.slice(0, 3).map((v, c) => v * alpha + color.background.rgba[c] * (1 - alpha));
          if (rgb.some((v, c) => Math.abs(v - expected[c]) > 2))
            errors.push(where + " 기대 " + key + " 실측 " + rgb.join(","));
        }
      }
    }
  }
  return errors;
}
