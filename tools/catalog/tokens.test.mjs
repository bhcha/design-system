import assert from "node:assert/strict";
import { test } from "node:test";
import { extractBindings, extractTokens } from "./tokens.mjs";

const { tokens, externalTokens } = extractTokens();

test("기본값과 조건별 재정의, 폴백, 외부 서체를 원본 순서로 보존한다", () => {
  assert.deepEqual(tokens["--primary"].declarations.map(d => d.when), [
    {}, { mode: "dark" }, { tone: "app" }, { tone: "app", mode: "dark" },
  ]);
  assert.deepEqual(tokens["--control-sm"].declarations.map(d => [d.raw, d.when]), [
    ["32px", {}], ["28px", { tone: "app" }],
  ]);
  assert.equal(tokens["--color-primary"].kind, "color");
  assert.equal(tokens["--spacing-control-sm"].kind, "length");
  assert.deepEqual(tokens["--spacing-control-sm"].declarations[0].refs, ["--control-sm"]);
  assert.deepEqual(tokens["--color-raised"].declarations[0].refs, ["--raised", "--accent"]);
  const compact = tokens["--text-sm"].declarations.find(d => d.when.density === "compact");
  assert.match(compact.when.media, /pointer: fine/);
  assert.ok(compact.atRules.includes("@layer base"));
  assert.match(compact.selector, /data-ui-density/);
  assert.ok(tokens["--font-heading"].declarations.some(d => d.when.lang === "ko"));
  assert.ok(tokens["--color-mute"].declarations.some(d => d.when.utility === "ui-google-mark"));
  assert.match(externalTokens["--font-geist"].next, /^src\/lib\/fonts\.ts#L\d+$/);
  assert.match(externalTokens["--font-geist"].static, /^src\/lib\/fonts-static\.css#L\d+$/);
  assert.ok(!Object.keys(tokens).some(n => n.includes("*") || n.startsWith("--tw-")));
  assert.deepEqual(extractTokens(), { tokens, externalTokens });
});

test("참조 누락과 순환은 해당 원본 위치를 남기고 실패한다", () => {
  assert.throws(
    () => extractTokens(":root { --a: red;\n--b: var(--a, var(--missing)); }"),
    /globals\.css#L2: unresolved token --b → --missing/,
  );
  assert.throws(
    () => extractTokens(":root { --a: var(--b);\n--b: var(--a); }"),
    /globals\.css#L2: possible token cycle --a → --b → --a/,
  );
});

test("정적 유틸리티의 별칭과 cva 조건을 보존하고 실행 시점 변수는 분리한다", async () => {
  const files = ["button", "info-popover", "text-link", "markdown-editor", "side-panel", "dropdown-menu", "sidebar"]
    .map(name => `src/components/ui/${name}.tsx`);
  const [button, popover, text, editor, panel, menu, sidebar] = files;
  const result = await extractBindings(files, tokens);
  const buttonLinks = result[button].bindings;
  const small = buttonLinks.find(link => link.utility === "h-control-sm");
  assert.deepEqual(small.when, { size: "sm" });
  assert.equal(small.token, "--spacing-control-sm");
  assert.match(small.source, /^src\/components\/ui\/button-variants\.ts#L\d+$/);
  assert.ok(buttonLinks.some(l => l.utility === "ui-focus" && l.token === "--ring"));
  assert.ok(buttonLinks.some(l => l.utility.endsWith("bg-foreground/85") && l.token === "--color-foreground"));
  assert.ok(!buttonLinks.some(l => l.utility === "group/button"));
  const dark = result[text].bindings.find(l => l.utility === "hover:text-on-dark");
  assert.deepEqual(dark.when, { surface: "dark", tone: "mute" });
  assert.ok(result[editor].bindings.some(l => l.utility === "var(--font-mono)"));
  assert.ok(result[panel].bindings.some(l => l.utility.startsWith("2xl:") && l.token === "--breakpoint-2xl"));
  assert.ok(result[menu].bindings.some(l => l.utility === "shadow-popover" && l.token === "--shadow-popover"));
  assert.ok(result[sidebar].bindings.some(l => l.utility === "var(--spacing)"));
  assert.equal(tokens["--available-width"], undefined);
  const width = result[popover].runtimeValues.find(item => item.name === "--available-width");
  assert.equal(width.use, "max-width");
  assert.match(width.source, /info-popover\.tsx#L\d+$/);
  assert.deepEqual(await extractBindings([popover, button], tokens), {
    [button]: result[button], [popover]: result[popover],
  });
  await assert.rejects(extractBindings(["../outside.tsx"], tokens), /repository-relative/);
});
