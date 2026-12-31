import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../../", import.meta.url));
const pathOf = (file) => relative(root, file.fileName).split(sep).join("/");
const position = (file, offset) => file.getLineAndCharacterOfPosition(offset).line + 1;
const line = (node) => position(node.getSourceFile(), node.getStart());
const source = (node) => `${pathOf(node.getSourceFile())}#L${line(node)}`;

function programFor(files) {
  const config = ts.readConfigFile(resolve(root, "tsconfig.json"), ts.sys.readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"));
  // 카탈로그의 입력은 설치하는 소스와 그 의존성이다. Next 빌드 산출물은 제외한다.
  const { options, errors } = ts.convertCompilerOptionsFromJson(config.config.compilerOptions, root);
  const program = ts.createProgram(files.map((file) => resolve(root, file)), { ...options, incremental: false });
  const diagnostics = [...errors, ...ts.getPreEmitDiagnostics(program)];
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnostics(diagnostics, {
      getCurrentDirectory: () => root, getCanonicalFileName: (name) => name, getNewLine: () => "\n",
    }));
  }
  return program;
}

function readSpec(file) {
  const block = [...file.text.matchAll(/\/\*\*[\s\S]*?\*\//g)]
    .find(([text]) => ["해부도", "토큰", "상태", "키보드·ARIA", "수용 기준"].every((key) => text.includes(key)));
  if (!block) throw new Error(`명세 주석 누락: ${pathOf(file)}`);
  return {
    source: `${pathOf(file)}#L${position(file, block.index)}`,
    text: block[0].slice(3, -2).replace(/^\s*\* ?/gm, "").trim(),
  };
}

function resolveSymbol(checker, symbol) {
  return symbol?.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
}

// 소스를 실행하지 않는다. 호출·조건식 등 정적으로 결정할 수 없는 기본값은 원문을 남긴다.
function literal(node, checker, seen = new Set()) {
  if (!node || seen.has(node)) return undefined;
  const next = (child) => literal(child, checker, new Set(seen).add(node));
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) return node.kind === ts.SyntaxKind.TrueKeyword;
  if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) return next(node.expression);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) {
    return -Number(node.operand.text);
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.SlashToken) {
    const left = next(node.left), right = next(node.right);
    if (typeof left === "number" && typeof right === "number" && right !== 0) return left / right;
  }
  if (ts.isIdentifier(node)) {
    const binding = checker.getSymbolAtLocation(node)?.valueDeclaration;
    if (binding && ts.isVariableDeclaration(binding) && binding.parent.flags & ts.NodeFlags.Const) return next(binding.initializer);
  }
  if (ts.isArrayLiteralExpression(node)) {
    const values = node.elements.map(next);
    if (!values.includes(undefined)) return values;
  }
  if (ts.isObjectLiteralExpression(node) && node.properties.every((p) => ts.isPropertyAssignment(p) && p.name.text)) {
    const entries = node.properties.map((p) => [p.name.text, next(p.initializer)]);
    if (entries.every(([, value]) => value !== undefined)) return Object.fromEntries(entries);
  }
}

function defaultValue(initializer, checker) {
  if (!initializer) return { defaultStatus: "none" };
  const value = literal(initializer, checker);
  const defaultSource = source(initializer);
  return value === undefined
    ? { defaultStatus: "unknown", expression: initializer.getText(), defaultSource }
    : { default: value, defaultSource };
}

// CVA 변형을 선언한 속성 심볼로 연결한다. 고정된 내부 호출은 공개 속성이 아니다.
function readStyles(files, checker) {
  const styles = new Set(), axes = new Map();
  for (const file of files) {
    for (const statement of file.statements.filter(ts.isVariableStatement)) {
      for (const declaration of statement.declarationList.declarations) {
        const call = declaration.initializer;
        if (!call || !ts.isCallExpression(call)) continue;
        const target = resolveSymbol(checker, checker.getSymbolAtLocation(call.expression));
        if (target?.name !== "cva") continue;
        const style = checker.getSymbolAtLocation(declaration.name);
        styles.add(style);
        const config = call.arguments[1];
        if (!config) continue;
        const property = (object, name) => object?.properties?.find((p) => p.name?.text === name)?.initializer;
        const variants = property(config, "variants");
        if (!variants || !ts.isObjectLiteralExpression(variants)) throw new Error(`CVA 변형 해석 실패: ${source(call)}`);
        for (const axis of variants.properties) {
          const choices = axis.initializer?.properties?.map((choice) => choice.name?.text);
          if (!choices?.length || choices.includes(undefined)) throw new Error(`CVA 선택지 해석 실패: ${source(axis)}`);
          const initializer = property(property(config, "defaultVariants"), axis.name.text);
          axes.set(axis, { style, data: { source: source(axis), choices, ...defaultValue(initializer, checker) } });
        }
      }
    }
  }
  return { styles, axes };
}

function classify(checker, symbol, name, declaration, styles) {
  if (!(symbol.flags & ts.SymbolFlags.Value)) {
    if (symbol.flags & ts.SymbolFlags.Type) return { kind: "type" };
    throw new Error(`내보내기 분류 실패: ${name}`);
  }
  if (styles.has(symbol)) return { kind: "style" };
  const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
  const signatures = type.getCallSignatures();
  if (!signatures.length) return { kind: "constant" };
  if (/^use[A-Z]/.test(name)) return { kind: "hook" };
  if (!/^[A-Z]/.test(name)) return { kind: "function" };
  const [signature] = signatures;
  const result = checker.typeToString(signature.getReturnType(), declaration.getSourceFile());
  if (signatures.length !== 1 || !/JSX\.Element|ReactElement|ReactNode|^null$/.test(result)) {
    throw new Error(`컴포넌트 시그니처 확인 필요: ${name} (${source(declaration)})`);
  }
  return { kind: "component", signature };
}

function describeProp(checker, symbol, declaration) {
  const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
  const text = checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation);
  const members = type.isUnion() ? type.types : [type];
  const values = members.filter((t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)));
  const location = symbol.declarations?.[0];
  if (!location) throw new Error(`속성 출처 누락: ${symbol.name} (${source(declaration)})`);
  const prop = {
    type: text, required: !(symbol.flags & ts.SymbolFlags.Optional),
    nullable: checker.isTypeAssignableTo(checker.getNullType(), type),
    source: source(location),
  };
  if (symbol.declarations.length === 1 && location.type && prop.source.startsWith("src/")) {
    prop.declaredType = location.type.getText();
  }
  if (["className", "style", "ref", "key"].includes(symbol.name) || prop.source.startsWith("node_modules/@types/react/")) {
    prop.scope = "web";
  }
  if (values.length && values.every((t) => t.isStringLiteral() || t.isNumberLiteral())) {
    prop.kind = "choice";
    prop.choices = values.map((t) => t.value);
  } else if (values.length && values.every((t) => t.flags & ts.TypeFlags.BooleanLike)) prop.kind = "boolean";
  else if (values.length === 1 && values[0].flags & ts.TypeFlags.String) prop.kind = "string";
  else if (values.length === 1 && values[0].flags & ts.TypeFlags.Number) prop.kind = "number";
  else if (/^on[A-Z]/.test(symbol.name) && values.some((t) => t.getCallSignatures().length)) prop.kind = "event";
  else if (/^(?:React\.)?(?:ReactNode|ReactElement|JSX\.Element)\b/.test(text)) prop.kind = "slot";
  else prop.kind = "other";
  return prop;
}

function typeReferences(node, checker) {
  if (!node) return [];
  let type = node;
  if (ts.isTypeReferenceNode(type)) {
    const alias = checker.getSymbolAtLocation(type.typeName)?.declarations?.[0];
    if (alias && ts.isTypeAliasDeclaration(alias)) type = alias.type;
  }
  const parts = ts.isIntersectionTypeNode(type) ? type.types : [type];
  return parts.filter(ts.isTypeReferenceNode).map((part) => part.getText());
}

// 타입 이름과 줄 번호가 그대로여도 중첩된 필드의 필수 여부는 바뀔 수 있다.
// UI 내부의 별칭·인터페이스를 심볼로 따라가고 재귀 타입은 한 번만 기록한다.
function typeDependencies(rootNode, checker) {
  const seen = new Set([rootNode]), dependencies = [];
  function visit(node) {
    const ref = ts.isTypeReferenceNode(node) ? node.typeName
      : ts.isExpressionWithTypeArguments(node) ? node.expression
      : ts.isTypeQueryNode(node) ? node.exprName : undefined;
    if (ref) {
      const target = resolveSymbol(checker, checker.getSymbolAtLocation(ref));
      for (const declaration of target?.declarations ?? []) {
        if (seen.has(declaration) || !pathOf(declaration.getSourceFile()).startsWith("src/components/ui/")) continue;
        seen.add(declaration);
        if (ts.isTypeAliasDeclaration(declaration) || ts.isInterfaceDeclaration(declaration)) {
          dependencies.push({ source: source(declaration), text: declaration.getText() });
          visit(declaration);
        } else if (ts.isTypeQueryNode(node) && ts.isVariableDeclaration(declaration)) {
          const value = checker.getTypeOfSymbolAtLocation(target, declaration);
          dependencies.push({ source: source(declaration), text: checker.typeToString(value, undefined, ts.TypeFormatFlags.NoTruncation) });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  if (rootNode) visit(rootNode);
  return dependencies;
}

function implementation(signature, checker, ids, id) {
  const children = new Set(), calls = new Set(), bindings = new Map();
  const parameter = signature.declaration?.parameters[0];
  function bind(param, excluded = new Set()) {
    if (!param || !ts.isObjectBindingPattern(param.name)) return;
    for (const el of param.name.elements) {
      const name = (el.propertyName ?? el.name).text;
      if (!el.dotDotDotToken && !excluded.has(name)) bindings.set(name, el.initializer);
    }
  }
  bind(parameter);
  function visit(node) {
    if (ts.isCallExpression(node)) calls.add(resolveSymbol(checker, checker.getSymbolAtLocation(node.expression)));
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const target = resolveSymbol(checker, checker.getSymbolAtLocation(node.tagName));
      const child = ids.get(target);
      if (child && child !== id) children.add(child);
      // GraphView 등은 props 전체를 같은 파일 안의 비공개 구현 함수에 전달한다.
      const inner = target?.valueDeclaration;
      if (!child && inner && ts.isFunctionDeclaration(inner) && inner.getSourceFile() === node.getSourceFile()
        && parameter && ts.isIdentifier(parameter.name)) {
        const attrs = node.attributes.properties;
        const spreads = attrs.filter(ts.isJsxSpreadAttribute);
        if (spreads.length === 1 && checker.getSymbolAtLocation(spreads[0].expression) === signature.parameters[0]) {
          bind(inner.parameters[0], new Set(attrs.filter(ts.isJsxAttribute).map((attr) => attr.name.text)));
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  if (signature.declaration?.body) visit(signature.declaration.body);
  return { composes: [...children], calls, bindings };
}

// 같은 React 인터페이스도 요소 타입과 Omit 결과가 다르다. 해석된 집합이 같을 때만 공유한다.
function share(groups, sharedProps) {
  return Object.entries(groups).map(([name, props]) => {
    const digest = createHash("sha256").update(JSON.stringify(props)).digest("hex").slice(0, 16);
    const key = `${name}-${digest}`;
    sharedProps[key] ??= props;
    return key;
  });
}

function extractOne(entry, checker, axes, ids, sharedProps) {
  const { id, file, line, signature, declaration } = entry;
  const parameter = signature.declaration?.parameters[0];
  const { composes, calls, bindings } = implementation(signature, checker, ids, id);
  const first = signature.parameters[0];
  const propsType = first && checker.getTypeOfSymbolAtLocation(first, declaration);
  const props = {}, groups = {}, variants = {};
  function describe(symbol) {
    const prop = describeProp(checker, symbol, declaration);
    const mapped = symbol.declarations.map((d) => axes.get(d)).find(Boolean);
    const direct = defaultValue(bindings.get(symbol.name), checker);
    if (mapped) {
      const axis = mapped.data;
      const applied = calls.has(mapped.style);
      variants[symbol.name] = { ...axis, applied };
      if (prop.choices) prop.choices = axis.choices.filter((value) => prop.choices.includes(value));
      // Button의 타입만 빌린 컴포넌트에 Button의 CVA 기본값을 덧씌우지 않는다.
      if (applied && "default" in direct && "default" in axis && direct.default !== axis.default) {
        return { ...prop, ...direct, defaultStatus: "conflict", variantDefault: axis.default };
      }
      if (applied && direct.defaultStatus === "none") return { ...axis, ...prop };
    }
    return { ...prop, ...direct };
  }
  for (const symbol of propsType?.getProperties() ?? []) {
    const prop = describe(symbol);
    if (prop.source.startsWith("node_modules/@types/react/") && !bindings.has(symbol.name)) {
      const parent = symbol.declarations[0].parent.name?.text ?? "React";
      (groups[parent] ??= {})[symbol.name] = prop;
    } else props[symbol.name] = prop;
  }

  // TS 합집합의 getProperties()는 모든 분기에 공통인 키만 돌려준다.
  // 분기 전용 키와 분기별로 달라지는 필수 여부·타입만 추가로 남긴다.
  const branches = [];
  if (propsType?.isUnion()) {
    const common = new Map(propsType.getProperties().map((symbol) => [symbol.name, describe(symbol)]));
    for (const branch of propsType.types) {
      const changes = {};
      for (const symbol of branch.getProperties()) {
        const prop = describe(symbol);
        if (JSON.stringify(prop) !== JSON.stringify(common.get(symbol.name))) changes[symbol.name] = prop;
      }
      branches.push(changes);
    }
  }
  const typeParameters = signature.declaration?.typeParameters?.map((t) => t.getText()) ?? [];
  return {
    id, file, line, signatureSource: source(signature.declaration),
    typeParameters, inherits: typeReferences(parameter?.type, checker),
    typeDependencies: typeDependencies(parameter?.type, checker),
    props, inherited: share(groups, sharedProps), branches, variants,
    composes,
  };
}

export function extractComponents() {
  const { items } = JSON.parse(readFileSync(resolve(root, "registry.json"), "utf8"));
  const ui = items.filter((item) => item.type === "registry:ui");
  const files = ui.flatMap((item) => item.files.map((f) => f.path));
  for (const name of readdirSync(resolve(root, "src/components/ui"))) {
    if (name.endsWith(".tsx") && !name.endsWith(".test.tsx") && !files.includes(`src/components/ui/${name}`)) {
      throw new Error(`레지스트리에 컴포넌트 파일 누락: ${name}`);
    }
  }
  const program = programFor(files);
  const checker = program.getTypeChecker();
  const fileFor = (path) => program.getSourceFile(resolve(root, path));
  const { styles, axes } = readStyles(files.map(fileFor), checker);
  const entries = [], publicExports = [], sharedProps = {}, specs = {};
  const ids = new Map();
  for (const item of ui) {
    const countBefore = entries.length;
    for (const { path: file } of item.files) {
      const sf = fileFor(file);
      if (file.endsWith(".tsx")) specs[item.name] = readSpec(sf);
      const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(sf));
      for (const exported of exports) {
        const name = exported.name;
        const id = `${item.name}/${name}`;
        const symbol = resolveSymbol(checker, exported);
        const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
        if (!declaration) throw new Error(`선언 누락: ${id}`);
        const { kind, signature } = classify(checker, symbol, name, declaration, styles);
        const record = {
          id, item: item.name, name, kind, file,
          line: line(exported.declarations[0]), source: source(declaration),
        };
        if (kind === "type") {
          record.declaration = declaration.getText();
          record.typeDependencies = typeDependencies(declaration, checker);
        }
        publicExports.push(record);
        if (signature) {
          ids.set(symbol, id);
          entries.push({ id, file: pathOf(declaration.getSourceFile()), line: line(declaration), declaration, signature });
        }
      }
    }
    if (entries.length === countBefore || !specs[item.name]) throw new Error(`컴포넌트 또는 명세 누락: ${item.name}`);
  }
  if (new Set(entries.map((e) => e.id)).size !== entries.length) throw new Error("공개 컴포넌트 ID 중복");
  const components = entries.map((entry) => extractOne(entry, checker, axes, ids, sharedProps));
  return { components, publicExports, sharedProps, specs };
}
