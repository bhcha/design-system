import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";
import { extractComponents } from "./components.mjs";
import { changes, contract } from "./contract.mjs";

const result = extractComponents();
const { components, publicExports, specs, sharedProps } = result;
const byId = new Map(components.map((component) => [component.id, component]));

test("설치 파일별 공개 API를 분류하고 실제 선언과 재노출을 구분한다", () => {
  const registry = JSON.parse(readFileSync(new URL("../../registry.json", import.meta.url), "utf8"));
  const ui = registry.items.filter((item) => item.type === "registry:ui");
  assert.deepEqual(Object.keys(specs).sort(), ui.map((item) => item.name).sort());
  assert.deepEqual(new Set(publicExports.map((e) => e.file)), new Set(ui.flatMap((item) => item.files.map((f) => f.path))));
  assert.equal(byId.size, components.length);
  assert.deepEqual([...byId.keys()], publicExports.filter((e) => e.kind === "component").map((e) => e.id));
  const sidebar = publicExports.filter((e) => e.item === "sidebar");
  assert.equal(sidebar.filter((e) => e.kind === "component").length, 23);
  assert.deepEqual(sidebar.filter((e) => e.kind === "hook").map((e) => e.name), ["useSidebar"]);
  assert.equal(sidebar.filter((e) => e.kind === "type").length, 2);
  const variants = publicExports.filter((e) => e.id === "button/buttonVariants");
  assert.equal(variants.length, 2);
  assert.ok(variants.every((e) => e.kind === "style" && e.source === variants[0].source));
  assert.match(variants[0].source, /button-variants\.ts#L\d+$/);
  assert.match(specs.button.text, /GoogleSignInButton/);
});

test("상속 그룹에서 빠지거나 덮어쓰는 속성이 없고 모든 조립 대상이 존재한다", () => {
  for (const component of components) {
    const keys = new Set(Object.keys(component.props));
    for (const group of component.inherited) {
      for (const name of Object.keys(sharedProps[group])) {
        assert.ok(!keys.has(name), `${component.id}.${name}`);
        keys.add(name);
      }
    }
    for (const child of component.composes) assert.ok(byId.has(child), child);
  }
  const button = byId.get("button/Button");
  assert.deepEqual(button.inherits, ["ButtonPrimitive.Props", "ButtonVariantProps"]);
  const inherited = Object.assign({}, ...button.inherited.map((key) => sharedProps[key]));
  assert.match(inherited.onClick.type, /HTMLButtonElement/);
  assert.equal(inherited.onClick.kind, "event");
  assert.equal(inherited.onClick.scope, "web");
  assert.match(button.props.focusableWhenDisabled.source, /^node_modules\/@base-ui\//);
});

test("CVA의 원본 순서, 기본값, 래퍼에서 덮어쓴 기본값과 생략을 구분한다", () => {
  const { props, variants } = byId.get("button/Button");
  assert.deepEqual(props.variant.choices, ["default", "outline", "secondary", "ghost", "destructive", "link", "on-dark", "google"]);
  assert.equal(props.variant.nullable, true);
  assert.equal(props.size.default, "default");
  assert.equal(variants.weight.default, "medium");
  assert.match(variants.weight.defaultSource, /button-variants\.ts#L/);
  assert.match(props.weight.defaultSource, /button\.tsx#L/);
  assert.equal(props.loading.defaultStatus, "none");
  assert.equal(props.loadingLabel.default, "처리 중");
  assert.equal(byId.get("button-link/ButtonLink").props.weight.default, "medium");
  const cancel = byId.get("alert-dialog/AlertDialogCancel");
  assert.equal(cancel.variants.variant.applied, false);
  assert.equal(cancel.props.variant.default, "outline");
  assert.equal(cancel.props.variant.defaultStatus, undefined);
  assert.equal(byId.get("sidebar/SidebarTrigger").props.variant.defaultStatus, "none");
  assert.ok(!byId.get("skip-link/SkipLink").props.variant);
});

test("실행하지 않고 판정한 기본값과 조건식을 보존한다", () => {
  assert.equal(byId.get("graph-view/GraphView").props.selectedId.default, null);
  assert.equal(byId.get("graph-view/GraphView").props.fill.default, false);
  assert.deepEqual(byId.get("chat-composer/ChatComposer").props.attachments.default, []);
  assert.equal(byId.get("dropdown-menu/DropdownMenuSubContent").props.alignOffset.default, -3);
  const offset = byId.get("popover/PopoverContent").props.sideOffset;
  assert.equal(offset.defaultStatus, "unknown");
  assert.match(offset.expression, /arrow \?/);
  assert.ok(!("default" in offset));
});

test("InfoPopover의 필수 슬롯, 원래 타입과 JSX 자식의 공개 ID를 보존한다", () => {
  const { props, composes } = byId.get("info-popover/InfoPopover");
  for (const name of ["trigger", "title", "children"]) {
    assert.equal(props[name].kind, "slot");
    assert.equal(props[name].required, true);
  }
  assert.equal(props.trigger.declaredType, "React.ReactElement<Record<string, unknown>>");
  assert.equal(props.className.scope, "web");
  assert.deepEqual(composes, ["popover/Popover", "popover/PopoverTrigger", "popover/PopoverContent", "popover/PopoverHeader", "popover/PopoverTitle"]);
});

test("별칭과 제네릭을 해석하고 같은 이름의 다른 공개 API를 분리한다", () => {
  assert.match(byId.get("select/Select").signatureSource, /@base-ui\/react\/select\//);
  assert.match(byId.get("select/Select").props.value.type, /SelectInputValue<Value, Multiple>/);
  assert.ok(byId.has("text-input/Select"));
  assert.match(byId.get("combobox/Combobox").props.value.type, /ComboboxInputValue<Value, Multiple>/);
  assert.deepEqual(byId.get("data-grid/DataGrid").typeParameters, ["Row"]);
  assert.equal(byId.get("data-table/DataTable").props.rows.type, "readonly Row[]");
});

test("공개 타입의 비공개 기반 타입도 중복 없이 추적한다", () => {
  const types = publicExports.filter((entry) => entry.kind === "type");
  assert.ok(types.every((entry) => entry.declaration && entry.source));
  const group = types.find((entry) => entry.id === "side-nav/SideNavGroup");
  const bases = group.typeDependencies.filter((dep) => dep.text.startsWith("type SideNavItemBase ="));
  assert.equal(bases.length, 1);
  assert.match(bases[0].text, /count\?: number/);
  assert.match(bases[0].source, /side-nav\.tsx#L\d+$/);
});

test("제네릭 열 타입의 선택 속성을 필수로 바꾸면 설치 항목과 컴포넌트 계약이 달라진다", (t) => {
  // 소스 파일을 수정하지 않고 컴파일러에 전달되는 선언만 바꾼다.
  const read = ts.sys.readFile;
  t.mock.method(ts.sys, "readFile", (path, ...args) => {
    const text = read(path, ...args);
    return path.endsWith("data-table.tsx") ? text.replace("numeric?: boolean", "numeric: boolean") : text;
  });
  const lock = (api) => contract({
    version: 1, items: { "data-table": ["src/components/ui/data-table.tsx"] },
    files: {}, tokens: {}, externalTokens: {}, coverage: {}, ...api,
  });
  const modified = extractComponents();
  const column = (api) => api.publicExports.find((entry) => entry.id === "data-table/DataTableColumn");
  assert.match(column(result).declaration, /numeric\?: boolean/);
  assert.match(column(modified).declaration, /numeric: boolean/);
  assert.deepEqual(changes(lock(result), lock(modified)), ["~ items data-table", "~ components data-table/DataTable"]);
});

test("합집합의 배타적인 필수 속성과 일부 분기에만 있는 키를 보존한다", () => {
  const { branches } = byId.get("radio-list/RadioList");
  assert.deepEqual(branches.map((branch) => Object.keys(branch).filter((name) => branch[name].required)),
    [["legend"], ["aria-label"], ["aria-labelledby"]]);
  assert.equal(branches[0]["aria-label"].declaredType, "never");
  const calendar = byId.get("calendar/Calendar");
  assert.ok(calendar.branches.some((branch) => branch.min));
  assert.ok(calendar.branches.some((branch) => !branch.min));
  assert.equal(byId.get("input-otp/InputOTP").branches.length, 2);
});

test("다시 추출해도 로컬 경로 없이 같은 결과가 나온다", () => {
  const digest = (data) => createHash("sha256").update(JSON.stringify(data)).digest("hex");
  assert.ok(!JSON.stringify(result).includes(process.cwd()));
  assert.equal(digest(extractComponents()), digest(result));
});
