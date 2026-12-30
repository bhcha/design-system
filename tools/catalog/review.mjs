import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const [dir] = process.argv.slice(2);
assert(dir, "catalog:compare -- <before와 after를 담은 폴더>");
execFileSync(process.execPath, ["tools/catalog/compare.mjs", dir], { stdio: "inherit" });
execFileSync(process.execPath, ["tools/catalog/preview.mjs", dir, "review"], { stdio: "inherit" });
execFileSync(process.execPath, ["tools/catalog/check-view.mjs", dir], { stdio: "inherit" });
