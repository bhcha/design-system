// 공통 입력 장면만 정량 비교한다. 웹과 네이티브에서 각각 측정한 기록을 읽는다.
import { isDeepStrictEqual } from "node:util";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import sharp from "sharp";
import { verifyFields } from "./fields.mjs";
import { verifyButtons } from "../../tools/foundation/button.mjs";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const out = "build/freya/";
const samples = read(out + "samples.json");
const catalog = read("build/catalog.json");
const lock = read("freya/bindings.lock.json");
assert.equal(lock.catalog, catalog.source.digest);
const scenes = read(out + "scenes.json");
const measured = read(out + "native.json");
const buttons = read("build/foundation-web.json");
verifyButtons(read("build/button-scenes.json"), buttons);
const selections = read("build/selection-web.json");
assert.equal(selections.source.digest, lock.foundation);
const web = new Map([...buttons, ...selections.rows.map((x) => x.actual)].map((x) => [x.id, x]));
assert.deepEqual(
  measured.map((s) => s.id),
  scenes.map((s) => s.id),
  "공통 장면 누락 또는 순서 변경",
);
const items = Object.keys(catalog.items).sort();
assert.deepEqual(
  samples.map((s) => s.item + "-" + s.scheme).sort(),
  items.flatMap((name) => [name + "-light", name + "-dark"]).sort(),
);
const headless = process.argv.includes("--headless");
const windows = headless ? [] : read(out + "windows/metrics.json");
if (!headless) {
  assert.deepEqual(
    windows.map((x) => x.id),
    ["default-light", "default-dark", "app-light", "app-dark"],
  );
}
const fields = read(out + "fields.json");
const labelDifferences = verifyFields(fields, read(out + "fields-web.json"), read(out + "fields-native.json"));
const errors = [];
const pictures = [];
const widths = [];
const compareKey = (id, key, w, n) => {
  if (!isDeepStrictEqual(w, n)) errors.push({ id, key, react: w, freya: n });
};
const common = ["height", "disabled", "role"];
const choice = ["width", "readOnly", "tab", "name", "states"];
const pairs = out + "common/";
mkdirSync(pairs, { recursive: true });
async function inspect(file, webDir, width = 240, height = 96) {
  const left = "build/" + webDir + "/" + file + ".png";
  const right = out + "native/" + file + ".png";
  const frame = (path) => sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [a, b] = await Promise.all([frame(left), frame(right)]);
  for (const pix of [a, b]) {
    assert.equal(pix.info.width, width, file);
    assert.equal(pix.info.height, height, file);
    assert.equal(pix.info.channels, 3, file);
  }
  let changed = 0,
    large = 0,
    peakSum = 0;
  for (let i = 0; i < a.data.length; i += 3) {
    const peak = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]),
    );
    if (peak) changed++;
    if (peak > 16) large++;
    peakSum += peak;
  }
  await sharp({ create: { width: width * 2, height, channels: 3, background: "white" } })
    .composite([
      { input: left, left: 0, top: 0 },
      { input: right, left: width, top: 0 },
    ])
    .png()
    .toFile(pairs + file + ".png");
  pictures.push({ file, width, height, changed, large, meanMaxChannelDelta: peakSum / (width * height) });
}
for (const [i, n] of measured.entries()) {
  const { id } = n;
  const button = scenes[i].component === "button/Button";
  const w = web.get(id);
  assert(w, id);
  if (button) {
    widths.push({ id, react: w.width, freya: n.width, difference: Math.abs(w.width - n.width) });
  }
  const extra = button
    ? ["busy", "loadingSlot", "tab", "name", "clicks", "presses", "fontSize", "weight", "lineHeight", "radius"]
    : [...choice, ...(w.role === "checkbox" ? ["boxSize"] : ["trackWidth", "trackHeight", "thumb"])];
  for (const key of [...common, ...extra]) compareKey(id, key, w[key], n[key]);
  if (button) await inspect(id, "foundation-web");
  else for (let step = 0; step < 3; step++) await inspect(id + "-" + step, "selection-web");
}
for (const { id } of fields) await inspect(id, "freya/fields-web", 320, 240);
const firstTheme = new Map();
for (const { item, scheme, file } of samples) {
  assert.equal(file, item + "-" + scheme + ".png", "표본 파일 불일치");
  const { data, info } = await sharp(out + "native/" + file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [720, 480, 3], file);
  if (firstTheme.has(item)) {
    if (firstTheme.get(item).equals(data)) errors.push({ item, key: "밝고 어두운 표본이 동일함" });
    firstTheme.delete(item);
  } else firstTheme.set(item, data);
  if (!data.some((v, i) => v !== data[i % 3])) errors.push({ file, key: "빈 화면" });
}
const mean = pictures.reduce((a, p) => a + p.meanMaxChannelDelta, 0) / pictures.length;
const summary = {
  catalog: lock.catalog,
  foundation: lock.foundation,
  items: items.length,
  bindings: Object.keys(lock.ids).length,
  samples: samples.length,
  shared: scenes.length + fields.length,
  fieldScenes: fields.length,
  labelDifferences: labelDifferences.length,
  webOnly: selections.rows.filter((s) => s.scope === "web").map((s) => s.id),
  buttonWidthMaxDifference: Math.max(...widths.map((x) => x.difference)),
  frames: pictures.length,
  meanMaxChannelDelta: mean,
  failures: errors.length,
  windows,
};
writeFileSync(out + "results.json", JSON.stringify({ summary, errors, labelDifferences, widths, pictures }, null, 2) + "\n");
writeFileSync(out + "summary.json", JSON.stringify(summary, null, 2) + "\n");
console.log(summary);
if (errors.length) {
  console.error(errors.slice(0, 12));
  process.exitCode = 1;
}
