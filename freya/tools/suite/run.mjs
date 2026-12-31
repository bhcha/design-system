// 전체 검사는 설치 목록과 대조한다. 부분 실행은 개발 폴더에만 쓴다.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { resolve, relative } from "node:path";
import { withPreview } from "../../../tools/foundation/web.mjs";
import { verifyPaint } from "./paint.mjs";
import { capture } from "./browser.mjs";
import { expand, inputs, validate, verifySuite } from "./check.mjs";

const args = process.argv.slice(2);
const [group, item] = args.filter((x) => !x.startsWith("--"));
const groups = ["core", "forms", "display", "navigation"];
if (group && !groups.includes(group)) throw new Error("알 수 없는 그룹 " + group);
const out = resolve(group ? "build/freya-dev/" + group : "build/freya/suite");
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const save = (key, value) => writeFileSync(resolve(out, key + ".json"), JSON.stringify(value));
const entry = resolve(out, "entry.tsx");
const source = relative(out, resolve("freya/tools/suite")).replaceAll("\\", "/");
const modules = group ? [group] : groups;
if (!group) {
  for (const file of ["results.json", "summary.json", "index.html"])
    rmSync(resolve(out, "..", file), { force: true });
}
mkdirSync(resolve(out, "web"), { recursive: true });
for (const file of ["native.json", "web.json", "suite.json", "verified.json", "inputs.json"])
  rmSync(resolve(out, file), { force: true });
writeFileSync(
  entry,
  [
    ...modules.map((m) => "import { cases as " + m + ' } from "' + source + "/" + m + '";'),
    'import { mount } from "' + source + '/mount";',
    "mount([" + modules.join(",") + "]);",
  ].join("\n"),
);

let scenes;
try {
  await withPreview(
    [{ id: "suite", tone: "default", scheme: "light" }],
    out,
    async (page) => {
      const specs = await page.evaluate(() => window.specs.filter((x) => x.item));
      const subset = specs.filter((s) => !item || s.item === item);
      validate(subset, Object.keys(json("build/catalog.json").items), !group);
      const full = !group || args.includes("--all-tones");
      scenes = expand(subset, full);
      save("suite", scenes);
      save("inputs", inputs(scenes));
      console.log("공통 표본", subset.length, "종", scenes.length, "장면");
      const native = promisify(execFile)(
        "cargo",
        ["run", "--locked", "-q", "-p", "gallery", "--example", "capture", "--", out],
        { cwd: resolve("freya"), maxBuffer: 8 * 1024 * 1024 },
      );
      const web = capture(page, scenes, out).then((rows) => save("web", rows));
      const results = await Promise.allSettled([native, web]);
      for (const result of results) if (result.status === "rejected") throw result.reason;
    },
    entry,
    // Linux Chromium이 글자마다 폭을 정수로 반올림하지 않게 하여
    // Skia와 같은 소수점 정밀도로 글자 폭과 줄바꿈을 비교한다.
    process.platform === "linux" ? ["--font-render-hinting=none"] : [],
  );
} finally {
  rmSync(entry, { force: true });
}
const web = json(resolve(out, "web.json"));
const native = json(resolve(out, "native.json"));
const { errors, frames } = verifySuite(
  Object.keys(json("build/catalog.json").items),
  scenes,
  json(resolve(out, "inputs.json")),
  web,
  native,
  !group,
);
if (group) errors.push(...(await verifyPaint(out, scenes, web, native)));
console.log("측정", frames.length, "쌍, 실패", errors.length, out);
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else save("verified", { scenes: scenes.length, frames: frames.length });
