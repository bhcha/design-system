import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { buttonScenes, verifyButtons } from "./button.mjs";
import { selectionScenes, verifySelections } from "./selection.mjs";
import { captureSelections } from "./selection-web.mjs";
import { captureButtons } from "./web.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const foundation = read("build/foundation.json");
const scenes = read("build/button-scenes.json");
const selections = read("build/selection-scenes.json");
assert.deepEqual(scenes, buttonScenes(foundation), "버튼 장면 갱신 필요");
assert.deepEqual(selections, selectionScenes(foundation), "선택 장면 갱신 필요");

const results = await captureButtons(scenes, "build/foundation-web");
verifyButtons(scenes, results);
writeFileSync("build/foundation-web.json", JSON.stringify(results, null, 2) + "\n");
console.log("버튼 실측 통과", results.length, "→ build/foundation-web.json");

const measured = await captureSelections(selections, "build/selection-web");
verifySelections(selections, measured);
const rows = selections.map((scene, i) => ({ ...scene, actual: measured[i] }));
writeFileSync("build/selection-web.json", JSON.stringify({ source: foundation.source, rows }, null, 2) + "\n");
console.log("체크박스·스위치 실측 통과", rows.length, "→ build/selection-web.json");
