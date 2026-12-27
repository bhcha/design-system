/**
 * 디자인 시스템 소스를 이 예제로 복사한다.
 *
 * 쓰는 프로젝트가 `npx shadcn add @bhcha/...` 로 받는 것과 같은 모양을 만든다.
 * 저장소의 레지스트리 정의(buildRegistry)에서 STATIC_TARGETS 를 시작으로
 * registryDependencies 를 끝까지 따라가고, 모은 항목의 파일을 바이트 그대로
 * `target ?? path` 위치에 쓴다. 쓰기 전에 src/components/ui · src/lib · src/app · src/hooks 를 비운다.
 * 복사본은 git 이 무시한다(실제 프로젝트는 shadcn CLI 로 받아 커밋한다).
 *
 * next/link 와 Figure의 next/image 외에 Next import가 있으면 실패한다.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRegistry } from "../../../tools/registry/generate.mjs";
import { STATIC_TARGETS } from "../../../tools/registry/static-targets.mjs";

const EXAMPLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(EXAMPLE, "../..");

const registry = buildRegistry();
const byName = new Map(registry.items.map((item) => [item.name, item]));

const seen = new Set();
const queue = [...STATIC_TARGETS];
while (queue.length) {
  const name = queue.shift();
  if (seen.has(name)) continue;
  if (!byName.has(name)) throw new Error(`레지스트리에 없는 항목: ${name}`);
  seen.add(name);
  for (const dep of byName.get(name).registryDependencies ?? []) {
    queue.push(dep.split("/").pop().replace(/\.json$/, ""));
  }
}

const files = new Map();
for (const name of seen) {
  for (const file of byName.get(name).files) {
    files.set(file.target ?? file.path, file.path);
  }
}

const forbidden = [];
for (const [, source] of files) {
  const text = readFileSync(path.join(ROOT, source), "utf8");
  for (const m of text.matchAll(/(?:from\s*|import\s*)["'](next(?:\/[^"']*)?)["']/g)) {
    if (m[1] === "next/link" || (source === "src/components/ui/figure.tsx" && m[1] === "next/image")) continue;
    forbidden.push(`${source}: ${m[1]}`);
  }
}
if (forbidden.length) {
  console.error(`Next 없이 쓸 수 없는 import 가 있다:\n  ${forbidden.join("\n  ")}`);
  process.exit(1);
}

for (const dir of ["src/components/ui", "src/lib", "src/app", "src/hooks"]) {
  rmSync(path.join(EXAMPLE, dir), { recursive: true, force: true });
}
for (const [target, source] of files) {
  const out = path.join(EXAMPLE, target);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, readFileSync(path.join(ROOT, source)));
}

// Next 카탈로그와 같은 표본과 로컬 자산만 포함한다. 목업과 다른 public 자료는 제외한다.
for (const dir of ["src/app/design", "public/design-samples"]) {
  const destination = path.join(EXAMPLE, dir);
  rmSync(destination, { recursive: true, force: true });
  cpSync(path.join(ROOT, dir), destination, {
    recursive: true,
    filter: (source) => !source.includes(".test."),
  });
}

console.log(`디자인 시스템 파일 ${files.size}개를 복사했다 (항목 ${seen.size}개).`);
