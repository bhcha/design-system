import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

// 웹 전용 인자와 아직 의미를 확정하지 못한 인자를 공통 입력에 섞지 않는다.
// 이름만 보고 슬롯이나 이벤트 인자를 추론하지 않는다.
const web = new Set([
  "render", "nativeButton", "asChild", "as", "className", "classNames", "style", "styles",
  "containerClassName", "modifiersClassNames", "modifiersStyles", "noScriptCSSFallback",
  "pushPasswordManagerStrategy", "id", "nonce", "autoComplete", "form", "formId", "target",
  "href", "passHref", "legacyBehavior", "replace", "scroll", "shallow", "prefetch", "transitionTypes",
  "dir", "lang", "role", "playsInline", "positionMethod", "hiddenUntilFound", "container",
  "mainId", "targetId", "triggerId", "defaultTriggerId", "returnFocusId", "controlId", "titleId",
  "keepMounted", "forceMount", "forceRender", "returnFocus", "initialFocus", "finalFocus",
]);

// 첫 인자는 다음 선택값 요청이다. 취소와 전파를 다루는 웹 인자가 달라져도 다시 검토한다.
const checkedChangeType = '((checked: boolean, eventDetails: { reason: "none"; event: Event; cancel: () => void; ' +
  "allowPropagation: () => void; isCanceled: boolean; isPropagationAllowed: boolean; trigger: Element | undefined; }) => void) | undefined";

function shape(id, key, prop) {
  const { type, kind, choices } = prop;
  if (type === "undefined" || type === "never") return { kind: "forbidden" };
  if (web.has(key) || /^(aria-|data-)|(?:Ref|LabelledBy|DescribedBy)$/.test(key)) return { kind: "web" };
  if (key === "title" && type.startsWith("string | (string & ReactElement")) return { kind: "string" };
  if (prop.scope === "web" && !["children", "disabled"].includes(key)) return { kind: "web" };
  if (key === "onCheckedChange") {
    const reviewed = (id === "checkbox/Checkbox" || id === "switch/Switch") && kind === "event" && type === checkedChangeType;
    return reviewed ? { kind, args: ["boolean"] } : { kind: "pending" };
  }
  if (/^(true|false)( \| undefined)?$/.test(type)) return { kind: "choice", choices: [type.startsWith("true")] };
  if (kind === "choice") {
    assert(choices?.length && new Set(choices).size === choices.length, "잘못된 선택지 " + key);
    return { kind, choices: [...choices] };
  }
  if (["string", "number", "boolean"].includes(kind)) return { kind };
  if (kind === "slot" && (type === "ReactNode" || (key === "trigger" && type.startsWith("ReactElement<") && !type.includes("=>")))) {
    return { kind: "slot" };
  }
  if (kind === "event") {
    const match = /^(?:\()?[(]((?:\w+: (?:string|boolean|number)(?:, )?)*?)\) => void(?:\) \| undefined)?$/.exec(type);
    if (match) return { kind: "event", args: match[1] ? match[1].split(", ").map(arg => arg.split(": ")[1]) : [] };
    if (/(?:Mouse|Focus|Keyboard|Touch)Event|HTML\w+Element/.test(type)) return { kind: "web" };
  }
  return { kind: "pending" };
}

function describe(id, key, prop) {
  const info = shape(id, key, prop);
  const result = { ...info, ...(prop.required && { required: true }), ...(prop.nullable && { nullable: true }) };
  if (prop.required && (prop.type === "ReactNode" || prop.type === "undefined" ||
    (!prop.type.includes("=>") && prop.type.endsWith(" | undefined")))) result.allowsUnset = true;
  if (prop.defaultStatus === "unknown") result.computed = true;
  else if (Object.hasOwn(prop, "default")) result.default = structuredClone(prop.default);
  else assert.equal(prop.defaultStatus, "none", "기본값 확인 필요 " + key);
  return result;
}

function fields(id, props) {
  return Object.fromEntries(Object.keys(props).sort().map(name => [name, describe(id, name, props[name])]));
}

// 제안용 스냅샷. 검토한 원본으로 자동 승격하지 않는다.
export function draft(components) {
  const entries = components.map(c => [c.id, {
    props: fields(c.id, c.props),
    ...(c.branches.length && { branches: c.branches.map(props => fields(c.id, props)) }),
  }]);
  assert.equal(new Set(entries.map(([id]) => id)).size, entries.length, "중복 컴포넌트");
  return Object.fromEntries(entries);
}

export function verifyInterfaces(interfaces, components) {
  const actual = draft(components);
  const errors = [];
  for (const id of new Set([...Object.keys(interfaces), ...Object.keys(actual)])) {
    const known = interfaces[id], found = actual[id];
    if (isDeepStrictEqual(known, found)) continue;
    if (!known || !found) errors.push((known ? "- " : "+ ") + id);
    else {
      const keys = new Set([...Object.keys(known.props), ...Object.keys(found.props)]);
      const fields = [...keys].filter(k => !isDeepStrictEqual(known.props[k], found.props[k]));
      if (!isDeepStrictEqual(known.branches, found.branches)) fields.push("branches");
      errors.push("~ " + id + " " + fields.join(", "));
    }
  }
  assert(!errors.length, "공통 명세와 구현 불일치\n" + errors.join("\n") +
    "\nfoundation/interfaces.json과 구현을 확인하세요. npm run foundation:draft는 검토용 사본만 만듭니다.");
}

// 각 분기의 생략된 키는 기본 props를 상속한다. 계약 밖 필수 입력은 별도로 표시한다.
export function portableInterfaces(interfaces) {
  const split = props => {
    const common = {}, requiredBindings = [];
    for (const [key, prop] of Object.entries(props)) {
      if (prop.kind === "web" || prop.kind === "pending" || prop.kind === "forbidden") {
        if (prop.required) requiredBindings.push(key);
      } else common[key] = prop;
    }
    return { props: common, ...(requiredBindings.length && { requiredBindings }) };
  };
  return Object.fromEntries(Object.entries(interfaces).map(([id, c]) => [id, {
    ...split(c.props),
    ...(c.branches && { branches: c.branches.map(branch => split({ ...c.props, ...branch })) }),
  }]));
}

export function formatInterfaces(interfaces) {
  const lines = ["{"];
  const records = Object.entries(interfaces).map(([id, c]) => {
    const props = Object.entries(c.props).map(([key, value]) => "      " + JSON.stringify(key) + ": " + JSON.stringify(value));
    const children = props.length ? "{\n" + props.join(",\n") + "\n    }" : "{}";
    const branches = c.branches ? ',\n    "branches": [\n      ' + c.branches.map(b => JSON.stringify(b)).join(",\n      ") + "\n    ]" : "";
    return "  " + JSON.stringify(id) + ': {\n    "props": ' + children + branches + "\n  }";
  });
  return [...lines, records.join(",\n"), "}", ""].join("\n");
}
