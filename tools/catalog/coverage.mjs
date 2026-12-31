import { readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const design = "src/app/design";
const supplement = "tools/catalog/supplement.tsx";

function stringAttribute(open, name) {
  const attr = open.attributes.properties.find(node => ts.isJsxAttribute(node) && node.name.text === name);
  if (!attr) return "";
  if (!attr.initializer || !ts.isStringLiteral(attr.initializer)) throw new Error(`${name}은 고정 문자열로 지정하세요`);
  return attr.initializer.text;
}

function uiId(symbol) {
  const binding = symbol.declarations?.[0];
  if (!binding || !ts.isImportSpecifier(binding)) return;
  const file = binding.parent.parent.parent.moduleSpecifier.text;
  const prefix = "@/components/ui/";
  if (file.startsWith(prefix)) return file.slice(prefix.length) + "/" + (binding.propertyName ?? binding.name).text;
}

// 두 진입점에서 실제로 참조하는 표본과 지역 렌더 함수만 따라간다. import 자체는 사용 근거가 아니다.
// 같은 지역 컴포넌트가 서로 다른 액자에서 쓰이면 두 액자에 각각 기록한다.
function readFrames() {
  const files = readdirSync(resolve(root, design), { recursive: true })
    .filter(f => f.endsWith(".tsx")).map(f => design + "/" + f);
  const program = ts.createProgram([...files, supplement].map(file => resolve(root, file)), {
    noResolve: true, noLib: true, types: [], jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.Latest, moduleResolution: ts.ModuleResolutionKind.Bundler,
  });
  const checker = program.getTypeChecker();
  const frames = [];
  const seen = new Set();
  function visit(node, frame, visited) {
    if (visited.has(node) || ts.isTypeNode(node)) return;
    visited.add(node);
    if (ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node)) return;
    // {album}처럼 액자 밖의 변수에 미리 담은 JSX도 해당 액자에 연결한다.
    if (ts.isIdentifier(node)) {
      const binding = checker.getSymbolAtLocation(node)?.valueDeclaration;
      if (binding && ts.isVariableDeclaration(binding) && binding.initializer) {
        visit(binding.initializer, frame, visited);
      }
      if (binding && ts.isFunctionDeclaration(binding) && binding.body && ts.isCallExpression(node.parent)) {
        visit(binding.body, frame, visited);
      }
    }
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node;
      const symbol = checker.getSymbolAtLocation(open.tagName);
      const id = symbol && uiId(symbol);
      const target = symbol?.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      const tag = target?.name;
      const extra = tag === "Example";
      const footer = id === "site-footer/SiteFooter" && stringAttribute(open, "data-covers");
      if (tag === "Specimen" || extra || footer) {
        const sf = node.getSourceFile();
        const file = sf.fileName.slice(root.length + 1);
        const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        const name = footer || stringAttribute(open, extra ? "data-specimen" : "name");
        const state = stringAttribute(open, extra ? "data-specimen-state" : "state");
        const kind = extra ? "supplement" : "catalog";
        const key = [kind, name, state].join(" / ");
        if (!name || seen.has(key)) throw new Error(`표본 이름 누락 또는 중복 ${file}:${line} ${key}`);
        seen.add(key);
        frame = { kind, source: { name, state, file, line }, used: new Map(), open };
        frames.push(frame);
        visited = new Set();
      } else {
        const body = target?.valueDeclaration;
        if (body && ts.isFunctionDeclaration(body) && body.body) visit(body.body, frame, visited);
        if (body && ts.isVariableDeclaration(body) && body.initializer) visit(body.initializer, frame, visited);
      }
      if (id && frame) frame.used.set(id, "direct");
      visit(open.attributes, frame, visited);
      if (ts.isJsxElement(node)) node.children.forEach(child => visit(child, frame, visited));
      return;
    }
    // 예를 들어 Calendar의 components.DayButton처럼 슬롯에 전달한 공개 컴포넌트.
    if (frame && ts.isPropertyAssignment(node) && ts.isIdentifier(node.initializer)) {
      const symbol = checker.getSymbolAtLocation(node.initializer);
      const id = symbol && uiId(symbol);
      if (id && !frame.used.has(id)) frame.used.set(id, "slot");
    }
    ts.forEachChild(node, child => visit(child, frame, visited));
  }
  for (const entry of [design + "/page.tsx", supplement]) {
    const sf = program.getSourceFile(resolve(root, entry));
    const component = checker.getExportsOfModule(checker.getSymbolAtLocation(sf)).find(s => s.name === "default");
    if (!component?.valueDeclaration?.body) throw new Error(`카탈로그 진입 함수 누락 ${entry}`);
    visit(component.valueDeclaration.body, null, new Set());
  }
  return frames;
}

// 보충 표본에서 내부 조각은 부모가 직접 만드는 경우에만 인정한다.
// 포털이나 ProgressTrack을 두 번째로 끼우면 실제 컴포넌트와 다른 결과가 된다.
function checkSupplement({ open, source, used }, byId) {
  const names = stringAttribute(open, "data-exports").split(/\s+/);
  const covers = new Set(stringAttribute(open, "data-covers").split(/\s+/));
  const declared = new Set(names);
  const fail = message => { throw new Error(`${source.file}:${source.line} ${message}`); };
  if (names.length !== declared.size) fail("data-exports 중복");
  for (const id of used.keys()) {
    if (!declared.has(id)) fail(`data-exports 누락 ${id}`);
  }
  for (const id of declared) {
    if (!byId.has(id)) fail(`알 수 없는 컴포넌트 ${id}`);
    if (!covers.has(id.split("/")[0])) fail(`data-covers 누락 ${id}`);
  }
  for (const parent of used.keys()) {
    for (const id of byId.get(parent).composes ?? []) {
      if (declared.has(id) && !used.has(id)) used.set(id, "composed");
    }
  }
  for (const id of declared) if (!used.has(id)) fail(`표본에 사용 근거 없음 ${id}`);
}

/** JSX의 사용 위치다. 포털을 열거나 상태를 전환해야 보이는 요소는 별도 실행 검사에서 확인한다. */
export function extractCoverage(components) {
  const byId = new Map(components.map(component => [component.id, component]));
  if (byId.size !== components.length) throw new Error("공개 컴포넌트 ID 중복");
  const result = Object.fromEntries(components.map(({ id }) => [id, { catalog: [], supplement: [] }]));
  for (const frame of readFrames()) {
    if (frame.kind === "supplement") checkSupplement(frame, byId);
    for (const [id, mode] of frame.used) {
      if (!byId.has(id)) throw new Error(`알 수 없는 컴포넌트 ${id}`);
      result[id][frame.kind].push({ ...frame.source, mode });
    }
  }
  const missing = Object.keys(result).filter(id => !result[id].catalog.length && !result[id].supplement.length);
  if (missing.length) throw new Error("공개 컴포넌트 표본 누락 " + missing.join(", "));
  return result;
}
