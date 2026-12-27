import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildRegistry } from "../../tools/registry/generate.mjs";
import { STATIC_TARGETS } from "../../tools/registry/static-targets.mjs";

/**
 * Next 없이(React · Vite) 쓸 수 있다고 보증하는 항목(STATIC_TARGETS)의 계약.
 * 예제(examples/tauri-vite)의 동기화 스크립트와 같은 의존 관계를 따라간다.
 */

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

type RegistryFile = { path: string; target?: string };
type RegistryItem = {
  name: string;
  dependencies?: string[];
  registryDependencies?: string[];
  files: RegistryFile[];
};

const registry = buildRegistry() as { items: RegistryItem[] };
const byName = new Map(registry.items.map((item) => [item.name, item]));

/** STATIC_TARGETS 에서 시작해 registryDependencies 를 끝까지 따라간 항목들. */
function closure(): RegistryItem[] {
  const seen = new Set<string>();
  const queue = [...STATIC_TARGETS];
  while (queue.length) {
    const name = queue.shift()!;
    if (seen.has(name)) continue;
    const item = byName.get(name);
    if (!item) throw new Error(`레지스트리에 없는 항목: ${name}`);
    seen.add(name);
    for (const dep of item.registryDependencies ?? []) {
      queue.push(dep.split("/").pop()!.replace(/\.json$/, ""));
    }
  }
  return [...seen].map((name) => byName.get(name)!);
}

const items = closure();
const files = [...new Set(items.flatMap((item) => item.files.map((f) => f.path)))];

/** "name@^1.2.3" · "@scope/name@^1" → 패키지 이름 */
function packageOf(spec: string) {
  const at = spec.lastIndexOf("@");
  return at > 0 ? spec.slice(0, at) : spec;
}

function importsOf(source: string) {
  return [
    ...source.matchAll(/(?:import|export)[^"']*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']/g),
  ].map((m) => m[1] ?? m[2]);
}

/**
 * 항목 하나에서 시작해 registryDependencies 를 끝까지 따라간 파일(정렬).
 * 다른 대상이 같은 파일을 끌어오면 전체 closure 에서는 빠진 의존이 가려지므로, 항목 하나만 받는 경우를 따로 본다.
 */
function filesOf(start: string): string[] {
  const seen = new Set<string>();
  const own = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const name = queue.shift()!;
    if (seen.has(name)) continue;
    const item = byName.get(name);
    if (!item) throw new Error(`레지스트리에 없는 항목: ${name}`);
    seen.add(name);
    for (const f of item.files) own.add(f.target ?? f.path);
    for (const dep of item.registryDependencies ?? []) {
      queue.push(dep.split("/").pop()!.replace(/\.json$/, ""));
    }
  }
  return [...own].sort();
}

describe("Next 없이 쓰는 항목 (STATIC_TARGETS)", () => {
  it("정적 어댑터로 처리하는 next/link와 Figure의 next/image만 허용한다", () => {
    const offenders = files
      .filter((f) => /\.(tsx?|mjs)$/.test(f))
      .flatMap((f) =>
        importsOf(read(f))
          .filter((spec) => /^next(\/|$)/.test(spec) && spec !== "next/link"
            && !(f === "src/components/ui/figure.tsx" && spec === "next/image"))
          .map((spec) => `${f}: ${spec}`),
      );
    expect(offenders).toEqual([]);
  });

  it("next/font 를 쓰는 src/lib/fonts.ts 를 설치하지 않는다", () => {
    expect(files).not.toContain("src/lib/fonts.ts");
    expect(files).toContain("src/lib/fonts-static.css");
    expect(files).toContain("src/lib/static-link.tsx");
    expect(files).toContain("src/lib/static-image.tsx");
  });

  it("side-nav 가 count-badge 를 레지스트리 의존으로 적고, 대상 컴포넌트에 상대 import 가 없다", () => {
    const sideNavDeps = (byName.get("side-nav")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(sideNavDeps).toContain("count-badge.json");

    const relative = files
      .filter((f) => f.startsWith("src/components/ui/"))
      .flatMap((f) =>
        importsOf(read(f))
          .filter((spec) => spec.startsWith("."))
          .map((spec) => `${f}: ${spec}`),
      );
    expect(relative).toEqual([]);
  });

  it("context-menu 가 dropdown-menu 를 레지스트리 의존으로 적고, 두 파일이 함께 설치된다", () => {
    const deps = (byName.get("context-menu")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("dropdown-menu.json");
    expect(files).toContain("src/components/ui/context-menu.tsx");
    expect(files).toContain("src/components/ui/dropdown-menu.tsx");
  });

  it("selection-toolbar 가 dropdown-menu · button 을 레지스트리 의존으로 적고, 함께 설치된다", () => {
    const deps = (byName.get("selection-toolbar")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("dropdown-menu.json");
    expect(deps).toContain("button.json");
    expect(files).toContain("src/components/ui/selection-toolbar.tsx");
  });

  it("video-player 가 slider · button 을 레지스트리 의존으로 적고, 함께 설치된다", () => {
    const deps = (byName.get("video-player")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("slider.json");
    expect(deps).toContain("button.json");
    expect(files).toContain("src/components/ui/video-player.tsx");
  });

  it("guided-tour 가 button 을 레지스트리 의존으로 적고, 함께 설치된다", () => {
    const deps = (byName.get("guided-tour")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("button.json");
    expect(files).toContain("src/components/ui/guided-tour.tsx");
  });

  it("help-overlay 가 button 을 레지스트리 의존으로 적고 guided-tour 는 적지 않으며, 함께 설치된다", () => {
    const deps = (byName.get("help-overlay")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("button.json");
    expect(deps).not.toContain("guided-tour.json");
    expect(files).toContain("src/components/ui/help-overlay.tsx");
  });

  it("chat-message 가 badge · button · card 를 레지스트리 의존으로 적고 code-viewer · spinner 는 적지 않으며, 함께 설치된다", () => {
    const deps = (byName.get("chat-message")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("badge.json");
    expect(deps).toContain("button.json");
    expect(deps).toContain("card.json");
    expect(deps).not.toContain("code-viewer.json");
    expect(deps).not.toContain("spinner.json");
    expect(files).toContain("src/components/ui/chat-message.tsx");
  });

  it("chat-composer 가 badge · button · input-group · item 을 레지스트리 의존으로 적고 chat-message 는 적지 않으며, input-group 과 함께 설치된다", () => {
    const deps = (byName.get("chat-composer")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("badge.json");
    expect(deps).toContain("button.json");
    expect(deps).toContain("input-group.json");
    expect(deps).toContain("item.json");
    // 높이 보완(useTextareaAutosize)은 textarea 가 갖는다(#129).
    expect(deps).toContain("textarea.json");
    expect(deps).not.toContain("chat-message.json");
    expect(files).toContain("src/components/ui/chat-composer.tsx");
    expect(files).toContain("src/components/ui/input-group.tsx");
  });

  it("secret-input 이 field 를 레지스트리 의존으로 적고 input · form-field 는 적지 않으며, field 와 함께 설치된다", () => {
    const deps = (byName.get("secret-input")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toContain("field.json");
    expect(deps).not.toContain("input.json");
    expect(deps).not.toContain("form-field.json");
    expect(files).toContain("src/components/ui/secret-input.tsx");
    expect(files).toContain("src/components/ui/field.tsx");
  });

  it("google-sign-in-button 이 button 만 레지스트리 의존으로 적고, theme-static 의 globals.css 가 그 로고 유틸리티와 색 토큰을 싣는다", () => {
    expect(STATIC_TARGETS).toContain("google-sign-in-button");
    const deps = (byName.get("google-sign-in-button")?.registryDependencies ?? []).map((d) =>
      d.split("/").pop(),
    );
    expect(deps).toEqual(["button.json"]);
    // button 은 다른 대상도 끌어오므로 전체 closure 가 아니라 이 항목에서 시작해 따라간 파일만 본다.
    const own = new Set<string>();
    const queue = ["google-sign-in-button"];
    while (queue.length) {
      const item = byName.get(queue.shift()!);
      if (!item) throw new Error("레지스트리에 없는 항목");
      for (const f of item.files) own.add(f.path);
      for (const dep of item.registryDependencies ?? []) queue.push(dep.split("/").pop()!.replace(/\.json$/, ""));
    }
    expect([...own].sort()).toEqual([
      "src/components/ui/button-variants.ts",
      "src/components/ui/button.tsx",
      "src/components/ui/google-sign-in-button.tsx",
      "src/lib/utils.ts",
    ]);
    const themeStatic = JSON.parse(read("public/r/theme-static.json")) as {
      files: { path: string; content: string }[];
    };
    const css = themeStatic.files.find((f) => f.path === "src/app/globals.css")?.content ?? "";
    expect(css).toContain("@utility ui-google-mark");
    expect(css).toContain("--color-brand-google-stroke");
  });

  it("theme-scope 가 STATIC_TARGETS 에 있고 레지스트리 의존 없이 혼자 설치되며, 포털 대상이 모두 theme-scope 를 레지스트리 의존으로 적는다 (이슈 #24)", () => {
    expect(STATIC_TARGETS).toContain("theme-scope");
    expect(byName.get("theme-scope")?.registryDependencies ?? []).toEqual([]);
    expect(filesOf("theme-scope")).toEqual(["src/components/ui/theme-scope.tsx"]);
    // 포털을 여는 대상 — 연 곳의 범위를 포털 요소에 단다.
    const portals = [
      "alert-dialog", "dialog", "dropdown-menu", "guided-tour", "help-overlay", "popover",
      "select", "selection-toolbar", "sheet", "tooltip",
    ];
    for (const name of portals) {
      expect(STATIC_TARGETS, name).toContain(name);
      const deps = (byName.get(name)?.registryDependencies ?? []).map((d) => d.split("/").pop());
      expect(deps, name).toContain("theme-scope.json");
    }
    const themeStatic = JSON.parse(read("public/r/theme-static.json")) as {
      files: { path: string; content: string }[];
    };
    const css = themeStatic.files.find((f) => f.path === "src/app/globals.css")?.content ?? "";
    expect(css).toContain(`[data-ui-theme="dark"] {`);
  });

  it("시험 영상이 카탈로그 · 예제 두 자리에 같은 바이트로 있고 100KB 미만이다", () => {
    const catalog = readFileSync(join(root, "public/design-samples/sample-clip.webm"));
    const example = readFileSync(join(root, "examples/tauri-vite/public/sample-clip.webm"));
    expect(catalog.equals(example)).toBe(true);
    expect(catalog.byteLength).toBeLessThan(100 * 1024);
  });

  it("예제 package.json 이 필요한 npm 패키지를 모두 갖고 next 는 갖지 않는다", () => {
    const pkg = JSON.parse(read("examples/tauri-vite/package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const needed = [...new Set(items.flatMap((item) => item.dependencies ?? []).map(packageOf))];
    expect(needed.length).toBeGreaterThan(0);
    expect(needed.filter((name) => !(name in pkg.dependencies))).toEqual([]);
    expect(pkg.dependencies).not.toHaveProperty("next");
    expect(pkg.devDependencies).not.toHaveProperty("next");
  });

  it("fonts-static.css 가 서체 변수를 정의하고, 불러오는 파일이 실제로 있다", () => {
    const css = read("src/lib/fonts-static.css");
    expect(css).toMatch(/--font-inter:\s*"Inter Variable"/);
    expect(css).toMatch(/--font-nunito:\s*"Nunito"/);
    expect(css).toMatch(/--font-geist:\s*"Geist Variable"/);

    const imports = [...css.matchAll(/@import\s+"([^"]+)"/g)].map((m) => m[1]);
    expect(imports).toHaveLength(4);
    expect(imports).toContain("@fontsource-variable/geist/wght.css");
    for (const spec of imports) {
      expect(existsSync(join(root, "node_modules", spec)), spec).toBe(true);
    }

    const globals = read("src/app/globals.css");
    expect(globals).toContain("var(--font-inter)");
    expect(globals).toContain("var(--font-nunito)");
  });

  it("이슈 #23 이 요청한 스물일곱이 모두 STATIC_TARGETS 에 있고, 목록에 중복이 없다", () => {
    const requested = [
      "alert", "sonner", "button", "avatar", "dropdown-menu", "spinner", "card", "radio-card",
      "badge", "separator", "item", "alert-dialog", "dialog", "checkbox", "switch",
      "install-snippet", "tooltip", "skeleton", "form-field", "input", "select", "scroll-area",
      "empty-state", "collapsible", "definition-list", "table", "label",
    ];
    expect(requested).toHaveLength(27);
    expect(requested.filter((name) => !STATIC_TARGETS.includes(name))).toEqual([]);
    expect(new Set(STATIC_TARGETS).size).toBe(STATIC_TARGETS.length);
  });

  it("전이 의존 파일의 import 가 모두 함께 설치되는 것 안에서 풀린다", () => {
    const installed = new Set(items.flatMap((item) => item.files.map((f) => f.target ?? f.path)));
    const pkg = JSON.parse(read("examples/tauri-vite/package.json")) as {
      dependencies: Record<string, string>;
    };
    const unresolved: string[] = [];
    let aliasImports = 0;
    for (const file of files.filter((f) => /\.tsx?$/.test(f))) {
      for (const spec of importsOf(read(file))) {
        if (spec.startsWith(".")) continue; // 상대 import 는 위 테스트가 본다.
        if (/^next(\/|$)/.test(spec)) continue; // next import 는 첫 테스트가 본다.
        if (spec.startsWith("@/")) {
          aliasImports += 1;
          const rest = spec.slice(2);
          if (!installed.has(`src/${rest}.tsx`) && !installed.has(`src/${rest}.ts`)) {
            unresolved.push(`${file}: ${spec}`);
          }
          continue;
        }
        const parts = spec.split("/");
        const name = spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
        if (name !== "react" && name !== "react-dom" && !(name in pkg.dependencies)) {
          unresolved.push(`${file}: ${spec}`);
        }
      }
    }
    expect(aliasImports).toBeGreaterThan(0);
    expect(unresolved).toEqual([]);
  });

  it("정적 빌드에 포함하는 카탈로그에서 모든 대상 UI를 직접 가져온다", () => {
    const catalog = join(root, "src/app/design");
    const specs = new Set(
      readdirSync(catalog, { recursive: true, withFileTypes: true })
        .filter((file) => file.isFile() && file.name.endsWith(".tsx") && !file.name.includes(".test."))
        .flatMap((file) => importsOf(readFileSync(join(file.parentPath, file.name), "utf8"))),
    );
    const ui = STATIC_TARGETS.filter((name: string) => !["theme-static", "static-link", "static-image"].includes(name));
    expect(ui.filter((name: string) => !specs.has(`@/components/ui/${name}`))).toEqual([]);
    expect(importsOf(read("examples/tauri-vite/src/ToneScreen.tsx"))).toContain("@/components/ui/tone");
  });

  it("이슈 #26 이 요청한 열이 모두 STATIC_TARGETS 에 있고, 목록에 중복이 없다", () => {
    const requested = [
      "bullet-list", "empty", "input-group", "sidebar", "density", "sheet", "choice-card",
      "count-badge", "field", "result-callout",
    ];
    expect(requested).toHaveLength(10);
    expect(requested.filter((name) => !STATIC_TARGETS.includes(name))).toEqual([]);
    expect(new Set(STATIC_TARGETS).size).toBe(STATIC_TARGETS.length);
  });

  it("이슈 #26 의 열은 하나만 설치해도 파일이 모두 오고 import 가 그 안에서 풀린다", () => {
    // 열 가운데 여섯은 다른 대상이 이미 끌어온다 — 전체 closure 로 보면 빠진 의존이 가려지므로 항목 하나에서 시작한다.
    const ui = (name: string) => `src/components/ui/${name}`;
    const expected: Record<string, string[]> = {
      "bullet-list": [ui("bullet-list.tsx"), "src/lib/utils.ts"],
      empty: [ui("empty.tsx"), "src/lib/utils.ts"],
      "input-group": [
        ui("button-variants.ts"), ui("button.tsx"), ui("input-group.tsx"), ui("input.tsx"),
        ui("textarea.tsx"), "src/lib/utils.ts",
      ],
      sidebar: [
        ui("button-variants.ts"), ui("button.tsx"), ui("density.tsx"), ui("input.tsx"),
        ui("separator.tsx"), ui("sheet.tsx"), ui("sidebar.tsx"), ui("skeleton.tsx"), ui("theme-scope.tsx"),
        ui("tooltip.tsx"),
        "src/hooks/use-mobile.ts", "src/lib/utils.ts",
      ],
      density: [ui("density.tsx")],
      sheet: [
        ui("button-variants.ts"), ui("button.tsx"), ui("density.tsx"), ui("sheet.tsx"), ui("theme-scope.tsx"),
        "src/lib/utils.ts",
      ],
      "choice-card": [ui("choice-card.tsx"), ui("item.tsx"), ui("separator.tsx"), "src/lib/utils.ts"],
      "count-badge": [ui("badge-variants.ts"), ui("badge.tsx"), ui("count-badge.tsx"), "src/lib/utils.ts"],
      field: [ui("field.tsx"), ui("label.tsx"), ui("separator.tsx"), "src/lib/utils.ts"],
      "result-callout": [ui("alert.tsx"), ui("result-callout.tsx"), "src/lib/utils.ts"],
    };
    const pkg = JSON.parse(read("examples/tauri-vite/package.json")) as {
      dependencies: Record<string, string>;
    };
    const unresolved: string[] = [];
    const nextLink: string[] = [];
    let aliasImports = 0;
    for (const [name, want] of Object.entries(expected)) {
      const own = filesOf(name);
      expect(own, name).toEqual([...want].sort());
      const installed = new Set(own);
      for (const file of own.filter((f) => /\.tsx?$/.test(f))) {
        for (const spec of importsOf(read(file))) {
          if (spec.startsWith(".")) continue; // 상대 import 는 위 테스트가 본다.
          if (spec === "next/link") {
            nextLink.push(file);
            continue;
          }
          if (/^next(\/|$)/.test(spec)) continue; // 그 밖의 next import 는 첫 테스트가 본다.
          if (spec.startsWith("@/")) {
            aliasImports += 1;
            const rest = spec.slice(2);
            if (!installed.has(`src/${rest}.tsx`) && !installed.has(`src/${rest}.ts`)) {
              unresolved.push(`${name} → ${file}: ${spec}`);
            }
            continue;
          }
          const parts = spec.split("/");
          const pkgName = spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
          if (pkgName !== "react" && pkgName !== "react-dom" && !(pkgName in pkg.dependencies)) {
            unresolved.push(`${name} → ${file}: ${spec}`);
          }
        }
      }
    }
    expect(aliasImports).toBeGreaterThan(0);
    expect(unresolved).toEqual([]);
    expect([...new Set(nextLink)]).toEqual(["src/components/ui/choice-card.tsx"]);
  });

  it("badge · button 을 설치하면 badge-variants · button-variants 가 함께 오고, 그 import 가 풀린다", () => {
    const pathsOf = (rel: string) =>
      (JSON.parse(read(rel)) as { files: { path: string }[] }).files.map((f) => f.path).sort();
    expect(pathsOf("public/r/badge.json")).toEqual([
      "src/components/ui/badge-variants.ts",
      "src/components/ui/badge.tsx",
    ]);
    expect(pathsOf("public/r/button.json")).toEqual([
      "src/components/ui/button-variants.ts",
      "src/components/ui/button.tsx",
    ]);

    expect(importsOf(read("src/components/ui/badge.tsx"))).toContain("@/components/ui/badge-variants");
    expect(importsOf(read("src/components/ui/button.tsx"))).toContain("@/components/ui/button-variants");

    // 따로 받는 이름은 없다 — badge · button 에 담겨 온다.
    expect(byName.has("badge-variants")).toBe(false);
    expect(byName.has("button-variants")).toBe(false);

    // 동봉 파일을 직접 import 하는 항목은 하나만 받아도 그 파일이 온다.
    const users: [string, string, string][] = [
      ["count-badge", "src/components/ui/count-badge.tsx", "badge-variants"],
      ["button-link", "src/components/ui/button-link.tsx", "button-variants"],
      ["icon-button", "src/components/ui/icon-button.tsx", "button-variants"],
    ];
    for (const [name, file, variants] of users) {
      expect(importsOf(read(file)), name).toContain(`@/components/ui/${variants}`);
      expect(filesOf(name), name).toContain(`src/components/ui/${variants}.ts`);
    }
  });

  it("thumbnail-button 은 하나만 설치해도 파일이 모두 온다 (이슈 #27)", () => {
    expect(STATIC_TARGETS).toContain("thumbnail-button");
    expect(filesOf("thumbnail-button")).toEqual([
      "src/components/ui/badge-variants.ts",
      "src/components/ui/badge.tsx",
      "src/components/ui/thumbnail-button.tsx",
      "src/lib/utils.ts",
    ]);
  });

  it("window-titlebar 는 하나만 설치해도 파일이 모두 온다 (이슈 #29)", () => {
    expect(STATIC_TARGETS).toContain("window-titlebar");
    expect(filesOf("window-titlebar")).toEqual([
      "src/components/ui/window-titlebar.tsx",
      "src/lib/utils.ts",
    ]);
  });

  it("radio-list 는 하나만 설치해도 파일이 모두 온다 (이슈 #40)", () => {
    expect(STATIC_TARGETS).toContain("radio-list");
    expect(filesOf("radio-list")).toEqual([
      "src/components/ui/card.tsx",
      "src/components/ui/radio-list.tsx",
      "src/lib/utils.ts",
    ]);
  });

  it("progress 는 하나만 설치해도 파일이 모두 온다 (이슈 #41)", () => {
    expect(STATIC_TARGETS).toContain("progress");
    expect(filesOf("progress")).toEqual(["src/components/ui/progress.tsx", "src/lib/utils.ts"]);
  });

  it("promo-banner 는 하나만 설치해도 파일이 모두 온다 (이슈 #52)", () => {
    expect(STATIC_TARGETS).toContain("promo-banner");
    expect(filesOf("promo-banner")).toEqual([
      "src/components/ui/badge-variants.ts",
      "src/components/ui/badge.tsx",
      "src/components/ui/button-variants.ts",
      "src/components/ui/button.tsx",
      "src/components/ui/card.tsx",
      "src/components/ui/promo-banner.tsx",
      "src/lib/utils.ts",
    ]);
  });

  it("tone 은 레지스트리 의존 없이 혼자 설치되고, theme-static 이 톤의 값과 Geist 를 싣는다", () => {
    expect(STATIC_TARGETS).toContain("tone");
    expect(byName.get("tone")?.registryDependencies ?? []).toEqual([]);
    expect(filesOf("tone")).toEqual(["src/components/ui/tone.tsx"]);
    const themeStatic = JSON.parse(read("public/r/theme-static.json")) as {
      dependencies: string[];
      files: { path: string; content: string }[];
    };
    expect(themeStatic.dependencies.map(packageOf)).toContain("@fontsource-variable/geist");
    const css = themeStatic.files.find((f) => f.path === "src/app/globals.css")?.content ?? "";
    expect(css).toContain(`[data-ui-tone="app"]`);
  });

  it("markdown-body 는 하나만 설치해도 파일이 모두 오고 marked · remend 를 npm 의존으로 적는다 (이슈 #66)", () => {
    expect(STATIC_TARGETS).toContain("markdown-body");
    expect(byName.get("markdown-body")?.dependencies).toEqual(["marked@^18.4.4", "remend@^1.5.3"]);
    expect(filesOf("markdown-body")).toEqual([
      "src/components/ui/button-variants.ts",
      "src/components/ui/button.tsx",
      "src/components/ui/card.tsx",
      "src/components/ui/copy-button.tsx",
      "src/components/ui/markdown-body.tsx",
      "src/components/ui/table.tsx",
      "src/lib/utils.ts",
    ]);
  });

  it("tree-view 는 하나만 설치해도 파일이 모두 오고 새 npm 패키지가 필요 없다 (이슈 #102)", () => {
    expect(STATIC_TARGETS).toContain("tree-view");
    expect(byName.get("tree-view")?.dependencies).toEqual(["lucide-react@^1.57.0"]);
    expect(filesOf("tree-view")).toEqual([
      "src/components/ui/spinner.tsx",
      "src/components/ui/tree-view.tsx",
      "src/lib/utils.ts",
    ]);
  });

  it("markdown-editor 는 하나만 설치해도 파일이 모두 오고 CodeMirror 를 의존으로 적지 않는다 (이슈 #104)", () => {
    expect(STATIC_TARGETS).toContain("markdown-editor");
    expect(byName.get("markdown-editor")?.dependencies ?? []).toEqual([]);
    expect(filesOf("markdown-editor")).toEqual(["src/components/ui/markdown-editor.tsx", "src/lib/utils.ts"]);
  });

  it("audio-waveform 은 하나만 설치해도 파일이 모두 오고 새 npm 패키지가 필요 없다 (이슈 #125)", () => {
    expect(STATIC_TARGETS).toContain("audio-waveform");
    expect(byName.get("audio-waveform")?.dependencies).toEqual(["@base-ui/react@^1.9.0", "lucide-react@^1.57.0"]);
    expect(filesOf("audio-waveform")).toEqual([
      "src/components/ui/audio-waveform.tsx",
      "src/components/ui/button-variants.ts",
      "src/components/ui/button.tsx",
      "src/lib/utils.ts",
    ]);
  });

  it("tabs · combobox · command · code-viewer 는 하나만 설치해도 파일이 모두 오고 cmdk · shiki 를 npm 의존으로 적는다 (이슈 #103)", () => {
    for (const name of ["tabs", "combobox", "command", "code-viewer"]) expect(STATIC_TARGETS).toContain(name);
    expect(byName.get("command")?.dependencies).toEqual(["cmdk@^1.1.1", "lucide-react@^1.57.0"]);
    expect(byName.get("code-viewer")?.dependencies).toEqual(["shiki@~4.5.0"]);
    expect(byName.has("tabs-variants")).toBe(false);
    const ui = (...names: string[]) => [...names.map((name) => `src/components/ui/${name}`), "src/lib/utils.ts"];
    expect(filesOf("tabs")).toEqual(ui("tabs-variants.ts", "tabs.tsx"));
    expect(filesOf("combobox")).toEqual(
      ui("button-variants.ts", "button.tsx", "combobox.tsx", "density.tsx", "input-group.tsx", "input.tsx", "textarea.tsx", "theme-scope.tsx"),
    );
    expect(filesOf("command")).toEqual(
      ui("button-variants.ts", "button.tsx", "command.tsx", "density.tsx", "dialog.tsx", "input-group.tsx", "input.tsx", "textarea.tsx", "theme-scope.tsx"),
    );
    expect(filesOf("code-viewer")).toEqual(
      ui("badge-variants.ts", "badge.tsx", "button-variants.ts", "button.tsx", "card.tsx", "code-viewer.tsx", "copy-button.tsx", "separator.tsx", "skeleton.tsx"),
    );
  });

  it("예제의 vite.config.ts 와 tsconfig.json 이 next/link 를 static-link 로 돌린다", () => {
    const vite = read("examples/tauri-vite/vite.config.ts");
    expect(vite).toMatch(/next\\\/image.*static-image\.tsx/);
    expect(vite).toMatch(/next\\\/link.*static-link\.tsx/);

    const tsconfig = JSON.parse(read("examples/tauri-vite/tsconfig.json")) as {
      compilerOptions: { paths: Record<string, string[]> };
    };
    expect(tsconfig.compilerOptions.paths["next/image"]).toEqual(["./src/lib/static-image.tsx"]);
    expect(tsconfig.compilerOptions.paths["next/link"]).toEqual(["./src/catalog-static-link.tsx"]);
    expect(read("examples/tauri-vite/src/catalog-static-link.tsx")).toContain('from "./lib/static-link"');
  });
});
