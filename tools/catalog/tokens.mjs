import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import { compile } from "tailwindcss";
import ts from "typescript";

const root = fileURLToPath(new URL("../../", import.meta.url));
const globals = "src/app/globals.css";
const read = (file) => readFileSync(path.join(root, file), "utf8");
const sourceFile = (file) => ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
const lineOf = (file, node) =>
  `${file.fileName}#L${file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1}`;
const refs = (value) => [...new Set(Array.from(value.matchAll(/var\(\s*(--[\w-]+)/g), m => m[1]))];

// 기본 서체는 Next와 정적 웹 양쪽에서 주입한다. 앱 톤의 재정의는 globals.css에 남는다.
function fontSources() {
  const next = sourceFile("src/lib/fonts.ts");
  const vite = "src/lib/fonts-static.css";
  const sources = {};
  ts.forEachChild(next, function visit(node) {
    if (ts.isPropertyAssignment(node) && node.name.text === "variable" &&
        ts.isStringLiteral(node.initializer)) {
      sources[node.initializer.text] = { next: lineOf(next, node) };
    }
    ts.forEachChild(node, visit);
  });
  postcss.parse(read(vite)).walkDecls(/^--font-/, (decl) => {
    if (!sources[decl.prop]) throw new Error(`${vite}: missing Next font ${decl.prop}`);
    sources[decl.prop].static = `${vite}#L${decl.source.start.line}`;
  });
  for (const [name, source] of Object.entries(sources)) {
    if (!source.static) throw new Error(`${source.next}: missing static font ${name}`);
  }
  return sources;
}

function kindOf(name, raw) {
  if (name.startsWith("--font-weight-")) return "fontWeight";
  if (name.startsWith("--font-")) return "fontFamily";
  if (name.startsWith("--shadow-")) return "shadow";
  if (/^--(?:duration-|default-transition-duration)/.test(name)) return "duration";
  if (/^--(?:ease-|default-transition-timing-function)/.test(name)) return "easing";
  if (name.startsWith("--color-") || /^(?:#|(?:oklch|rgba?|hsla?|color-mix)\()/.test(raw)) return "color";
  if (/^--(?:spacing|text-|focus-|radius|control-|tracking-|container-|breakpoint-|blur-)/.test(name)) return "length";
  return "unknown";
}

function scopeOf(decl) {
  const when = {};
  const atRules = [];
  const selectors = [];
  for (let parent = decl.parent; parent; parent = parent.parent) {
    if (parent.type === "rule") selectors.unshift(parent.selector);
    if (parent.type === "atrule") {
      atRules.unshift(`@${parent.name} ${parent.params}`.trimEnd());
      if (parent.name === "media") when.media = parent.params;
      if (parent.name === "utility") when.utility = parent.params;
    }
  }
  const selector = selectors.join(" ");
  for (const [name, axis] of [["tone", "tone"], ["theme", "mode"], ["density", "density"]]) {
    const value = selector.match(new RegExp(`\\[data-ui-${name}=["']([^"']+)["']\\]`))?.[1];
    if (value) when[axis] = value;
  }
  if (selector.includes(":lang(ko)")) when.lang = "ko";
  else if (selector === "[lang]") when.lang = "*";
  return { when, ...(selector && { selector }), ...(atRules.length && { atRules }) };
}

// 모든 선언(폴백 포함)의 의존 간선을 검사한다. 서로 다른 조건도 연결될 수
// 있으므로 순환은 브라우저 오류로 단정하지 않고 검토가 필요한 후보로 보고한다.
function checkReferences(tokens, externalTokens) {
  const done = new Set();
  function visit(name, trail) {
    if (done.has(name)) return;
    for (const { refs, source } of tokens[name].declarations) {
      for (const ref of refs) {
        if (!Object.hasOwn(tokens, ref)) {
          if (Object.hasOwn(externalTokens, ref)) continue;
          throw new Error(`${source}: unresolved token ${name} → ${ref}`);
        }
        if (trail.includes(ref)) {
          throw new Error(`${source}: possible token cycle ${[...trail, ref].join(" → ")}`);
        }
        visit(ref, [...trail, ref]);
      }
    }
    done.add(name);
  }
  for (const name of Object.keys(tokens)) visit(name, [name]);
}

export function extractTokens(css = read(globals)) {
  const externalTokens = fontSources();
  const tokens = {};
  postcss.parse(css).walkDecls(/^--/, (decl) => {
    const { prop, value } = decl;
    if (prop.startsWith("--tw-") || prop.endsWith("*")) return;
    const token = tokens[prop] ??= { kind: kindOf(prop, value), declarations: [] };
    token.declarations.push({
      raw: value,
      ...scopeOf(decl),
      refs: refs(value),
      source: `${globals}#L${decl.source.start.line}`,
    });
  });
  checkReferences(tokens, externalTokens);
  return { tokens, externalTokens };
}

function variantConditions(node) {
  // cva의 variants.axis.choice와 compoundVariants 안의 각 class에 붙은 조건만 읽는다.
  const props = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isPropertyAssignment(parent)) props.push(parent);
    if (!ts.isCallExpression(parent) || parent.expression.getText() !== "cva") continue;
    const [config, axis, choice] = props.reverse();
    if (config?.name.text === "variants" && axis && choice) {
      return { [axis.name.text]: choice.name.text };
    }
    if (config?.name.text === "compoundVariants" && axis) {
      return Object.fromEntries(axis.parent.properties
        .filter(p => ts.isPropertyAssignment(p) && !["class", "className"].includes(p.name.text))
        .map(p => [p.name.text, p.initializer.text ?? p.initializer.getText()]));
    }
    break;
  }
  return {};
}

function collect(file) {
  const src = sourceFile(file);
  const uses = [];
  const variantFile = file.replace(/\.tsx$/, "-variants.ts");
  let variants;
  ts.forEachChild(src, function visit(node) {
    if (ts.isImportDeclaration(node)) {
      if (!node.importClause?.isTypeOnly &&
          node.moduleSpecifier.text.replace(/^@\//, "src/") + ".ts" === variantFile) {
        variants = variantFile;
      }
      return;
    }
    if (ts.isTypeNode(node) || node.parent?.name === node) return;
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      const source = lineOf(src, node);
      const text = ts.isTemplateExpression(node) ? node.getText(src) : node.text;
      const literalValue = ts.isPropertyAssignment(node.parent) || ts.isVariableDeclaration(node.parent);
      if (literalValue && text.includes("var(") && !text.includes("[")) {
        const use = node.parent.name.text?.replace(/[A-Z]/g, c => "-" + c.toLowerCase());
        for (const name of refs(text)) {
          uses.push({ utility: `var(${name})`, source, when: {}, direct: { name, use } });
        }
      } else if (!ts.isTemplateExpression(node)) {
        // className/cn 외에 파일의 상수, 클래스 사전도 포함한다. 보간으로 클래스를 조립하지 않는다.
        const when = variantConditions(node);
        for (const utility of text.split(/\s+/)) {
          if (utility && /^[\x21-\x7e]+$/.test(utility)) uses.push({ utility, source, when });
        }
      }
    }
    ts.forEachChild(node, visit);
  });
  return { uses, variants };
}

async function compileUtilities(candidates, tokens) {
  // 분석용 사본에서만 inline과 그림자 리터럴을 변수로 남겨 alias를 잃지 않는다.
  const css = postcss.parse(read(globals));
  const shadcn = readFileSync(new URL(import.meta.resolve("shadcn/tailwind.css")), "utf8");
  const rules = css.nodes.filter(n => n.type === "atrule" &&
    ["theme", "utility", "custom-variant"].includes(n.name));
  for (const rule of rules) {
    if (rule.name !== "theme") continue;
    if (rule.params === "inline") rule.params = "";
    rule.walkDecls(/^--shadow-[\w-]+$/, d => { d.value = `var(${d.prop})`; });
  }
  const compiler = await compile([
    shadcn,
    ...rules.map(rule => rule.toString() + (rule.nodes ? "" : ";")),
    // 표본의 클래스와 조상/자식 선택자(.group, .peer 등)를 구별한다.
    "@custom-variant catalog (&);",
    "@tailwind utilities;",
  ].join("\n"));
  const compiled = postcss.parse(compiler.build([...candidates].sort().map(c => "catalog:" + c)));
  const byClass = new Map();
  compiled.walkRules(rule => {
    for (const match of rule.selector.matchAll(/\.catalog\\:((?:\\.|[\w-])+)/g)) {
      const utility = match[1].replace(/\\(.)/g, "$1");
      if (!candidates.has(utility)) continue;
      const values = byClass.get(utility) ?? new Map();
      byClass.set(utility, values);
      for (const variant of utility.split(":").slice(0, -1)) {
        const name = "--breakpoint-" + variant.replace(/^(min|max)-/, "");
        if (tokens[name]) values.set(name, "media");
      }
      rule.walkDecls(decl => {
        for (const name of refs(decl.value)) {
          if (!name.startsWith("--tw-")) values.set(name, decl.prop);
        }
      });
    }
  });
  return byClass;
}

export async function extractBindings(files, tokens) {
  const collected = new Map();
  function scan(file) {
    if (path.isAbsolute(file) || file.split("/").includes("..")) {
      throw new Error("Expected a repository-relative file path");
    }
    if (collected.has(file)) return;
    const data = collect(file);
    collected.set(file, data);
    if (data.variants) scan(data.variants);
  }
  const sorted = [...new Set(files)].sort();
  for (const file of sorted) scan(file);
  const candidates = new Set();
  for (const { uses } of collected.values()) {
    for (const { utility, direct } of uses) if (!direct) candidates.add(utility);
  }
  const compiled = await compileUtilities(candidates, tokens);
  const output = {};
  for (const file of sorted) {
    const { uses, variants } = collected.get(file);
    const bindings = [];
    const runtimeValues = [];
    const seen = new Set();
    for (const { utility, when, source, direct } of [...uses, ...(collected.get(variants)?.uses ?? [])]) {
      const values = direct ? [[direct.name, direct.use]] : compiled.get(utility);
      for (const [name, use] of values ?? []) {
        const token = Object.hasOwn(tokens, name);
        const link = token ? { utility, token: name, when, source } : { name, use, source };
        const key = JSON.stringify(link);
        if (seen.has(key)) continue;
        seen.add(key);
        (token ? bindings : runtimeValues).push(link);
      }
    }
    output[file] = { bindings, runtimeValues };
  }
  return output;
}
