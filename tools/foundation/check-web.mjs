import { readFileSync, writeFileSync } from "node:fs";
import { verifyButtons } from "./button.mjs";
import { captureButtons } from "./web.mjs";

const scenes = JSON.parse(readFileSync("build/button-scenes.json", "utf8"));
const results = await captureButtons(scenes, "build/foundation-web");
verifyButtons(scenes, results);
writeFileSync("build/foundation-web.json", JSON.stringify(results, null, 2) + "\n");
console.log("버튼 실측 통과", results.length, "→ build/foundation-web.json");
