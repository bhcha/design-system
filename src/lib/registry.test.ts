import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { describe, expect, it } from "vitest";
import { buildRegistry, classifyImport } from "../../tools/registry/generate.mjs";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

type RegistryFile = { path: string; content?: string };
type RegistryItem = { name: string; type?: string; registryDependencies?: string[]; files: RegistryFile[] };

const depName = (url: string) => url.split("/").pop()!.replace(/\.json$/, "");

/** 소스의 import · export · 동적 import 경로. */
const importsOf = (source: string) =>
  [
    ...source.matchAll(
      /(?:import|export)[^"']*?from\s*["']([^"']+)["']|import\s*\(?\s*["']([^"']+)["']/g,
    ),
  ].map((m) => m[1] ?? m[2]);

/** 항목 하나만 설치했을 때 함께 오는 파일 — registryDependencies 를 끝까지 따라간다. */
function installedFiles(items: RegistryItem[], start: string): Set<string> {
  const seen = new Set<string>();
  const files = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const name = queue.shift()!;
    if (seen.has(name)) continue;
    seen.add(name);
    const item = items.find((i) => i.name === name);
    if (!item) throw new Error(`레지스트리에 없는 항목: ${name}`);
    item.files.forEach((f) => files.add(f.path));
    queue.push(...(item.registryDependencies ?? []).map(depName));
  }
  return files;
}

describe("shadcn 레지스트리", () => {
  it("registry.json 이 소스와 맞는다 (npm run registry:build 로 다시 만든다)", () => {
    expect(JSON.parse(read("registry.json"))).toEqual(buildRegistry());
  });

  it("all 과 all-static 은 같은 UI 전체를 한 번씩 설치하고 정적 앱은 정적 서체와 링크 · 이미지 어댑터를 쓴다", () => {
    const { items } = buildRegistry() as { items: RegistryItem[] };
    const ui = items.filter((item) => item.type === "registry:ui").map((item) => item.name);
    for (const name of ["all", "all-static"]) {
      const base = name === "all" ? ["theme"] : ["theme-static", "static-link", "static-image"];
      const bundle = items.find((item) => item.name === name)!;
      expect(bundle.registryDependencies?.map(depName)).toEqual([...base, ...ui]);
    }
    const files = installedFiles(items, "all-static");
    expect(files.has("src/lib/fonts.ts")).toBe(false);
    expect(files.has("src/lib/static-link.tsx")).toBe(true);
    expect(files.has("src/lib/static-image.tsx")).toBe(true);
  });

  it("public/r 의 항목 내용이 소스 파일과 같다", () => {
    const registry = JSON.parse(read("registry.json")) as { items: RegistryItem[] };
    for (const { name, files } of registry.items) {
      const builtPath = join(root, "public/r", `${name}.json`);
      expect(existsSync(builtPath), `public/r/${name}.json 없음`).toBe(true);
      const built = JSON.parse(readFileSync(builtPath, "utf8")) as RegistryItem;
      expect(built.files.map((file) => file.path), name).toEqual(files.map((file) => file.path));
      for (const file of built.files) {
        expect(file.content, `${name}: ${file.path}`).toBe(read(file.path));
      }
    }
  });

  it("설치되는 .ts·.tsx 가 주석으로 시작하지 않는다 (shadcn CLI 가 변환하면서 맨 앞 주석을 지운다)", () => {
    const registry = JSON.parse(read("registry.json")) as { items: RegistryItem[] };
    const offenders = registry.items
      .flatMap((item) => item.files.map((f) => f.path))
      .filter((p) => /\.tsx?$/.test(p) && read(p).startsWith("/*"));
    expect(offenders).toEqual([]);
  });

  it("public/r 의 항목 의존 목록이 registry.json 과 같다", () => {
    const registry = JSON.parse(read("registry.json")) as { items: RegistryItem[] };
    for (const { name, registryDependencies } of registry.items) {
      const built = JSON.parse(read(`public/r/${name}.json`)) as RegistryItem;
      expect(built.registryDependencies, name).toEqual(registryDependencies);
    }
  });

  it.each([
    ["data-grid-selectable", "data-grid"],
    ["miller-columns", "count-badge"],
    ["stage-flow", "lozenge"],
  ])("%s 가 %s 를 레지스트리 의존으로 적는다 (#135)", (name, dep) => {
    const { items } = buildRegistry() as { items: RegistryItem[] };
    const item = items.find((i) => i.name === name);
    expect((item?.registryDependencies ?? []).map(depName)).toContain(dep);
  });

  it("항목 하나만 설치해도 그 파일들이 불러오는 이 저장소의 파일이 모두 함께 온다", () => {
    const { items } = buildRegistry() as { items: RegistryItem[] };
    const missing = items
      .filter((item) => /^registry:(ui|lib|hook)$/.test(item.type ?? ""))
      .flatMap((item) => {
        const installed = installedFiles(items, item.name);
        return item.files.flatMap((f) =>
          importsOf(read(f.path))
            .filter((spec) => /^(\.|@\/)/.test(spec))
            .filter((spec) => {
              const base = spec.startsWith("@/")
                ? `src/${spec.slice(2)}`
                : posix.join(posix.dirname(f.path), spec);
              return !installed.has(`${base}.tsx`) && !installed.has(`${base}.ts`);
            })
            .map((spec) => `${item.name}: ${f.path} → ${spec}`),
        );
      });
    expect(missing).toEqual([]);
  });

  it("import 를 레지스트리 항목 · npm 패키지로 나누고, 의존으로 적을 수 없는 경로는 오류로 막는다", () => {
    expect(classifyImport("@/components/ui/badge-variants")).toEqual({ registry: "badge" });
    expect(classifyImport("@/lib/utils")).toEqual({ registry: "utils" });
    expect(classifyImport("@base-ui/react/dialog")).toEqual({ npm: "@base-ui/react" });
    for (const spec of ["./data-grid", "../lib/utils", "@/app/page"]) {
      expect(() => classifyImport(spec), spec).toThrow(spec);
    }
  });
});
