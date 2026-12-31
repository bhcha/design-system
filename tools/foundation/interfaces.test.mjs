import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { draft, formatInterfaces, portableInterfaces, verifyInterfaces } from "./interfaces.mjs";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const { components } = read("../../build/catalog.json");
const interfaces = read("../../foundation/interfaces.json");
const portable = portableInterfaces(interfaces);
const byId = new Map(components.map(c => [c.id, c]));

test("검토한 명세와 구현이 일치하며 직렬화와 공통 변환 후에도 모든 공개 ID가 남는다", () => {
  verifyInterfaces(interfaces, components);
  assert.deepEqual(JSON.parse(formatInterfaces(draft(components))), interfaces);
  assert.deepEqual(new Set(Object.keys(portable)), new Set(byId.keys()));
  assert.deepEqual(portable["pagination/PaginationItem"].props, {});
  for (const [id, component] of Object.entries(portable)) {
    for (const branch of [component, ...(component.branches ?? [])]) {
      for (const [key, prop] of Object.entries(branch.props)) {
        assert.ok(!["web", "pending", "forbidden"].includes(prop.kind), id + "." + key);
        assert.ok(!branch.requiredBindings?.includes(key), id + "." + key);
      }
    }
  }
});

test("같은 이름의 별칭과 직접 구현을 분리하고 제네릭 필수 입력을 별도로 알린다", () => {
  assert.deepEqual(portable["text-input/Select"].props.size.choices, ["default", "compact", "roomy"]);
  assert.equal(interfaces["select/Select"].props.value.kind, "pending");
  assert.ok(!("value" in portable["select/Select"].props));
  assert.equal(portable["select/Select"].props.open.kind, "boolean");
  assert.deepEqual(portable["data-table/DataTable"].requiredBindings, ["columns", "getRowId", "rows"]);
  assert.deepEqual(portable["data-table/DataTable"].props.caption, { kind: "string", required: true });
});

test("웹 전용 렌더링과 DOM 이벤트, 인자가 복합적인 콜백을 공통 슬롯·이벤트와 구분한다", () => {
  const button = interfaces["button/Button"].props;
  for (const key of ["nativeButton", "className", "render", "style"]) assert.equal(button[key].kind, "web");
  assert.equal(portable["button/Button"].props.disabled.kind, "boolean");
  assert.equal(portable["button/Button"].props.children.kind, "slot");
  assert.deepEqual(portable["info-popover/InfoPopover"].props.trigger, { kind: "slot", required: true });
  assert.equal(interfaces["button-link/ButtonLink"].props.onClick.kind, "web");
  assert.equal(interfaces["dropdown-menu/DropdownMenuCheckboxItem"].props.onCheckedChange.kind, "pending");
  const audio = portable["audio-waveform/AudioWaveform"].props;
  assert.deepEqual(audio.onPlayingChange, { kind: "event", args: ["boolean"], required: true });
  assert.deepEqual(audio.onRemove, { kind: "event", args: [] });
  assert.deepEqual(audio.duration, { kind: "number", required: true, nullable: true, allowsUnset: true });
});

test("체크박스와 스위치는 웹의 상세 이벤트를 유지하고 공통 이벤트에는 다음 선택값만 전달한다", () => {
  for (const id of ["checkbox/Checkbox", "switch/Switch"]) {
    const component = byId.get(id);
    const before = structuredClone(component.props.onCheckedChange);
    assert.match(before.type, /checked: boolean, eventDetails: .*\) => void\) \| undefined$/);
    const proposed = draft([component]);
    assert.deepEqual(portableInterfaces(proposed)[id].props.onCheckedChange, { kind: "event", args: ["boolean"] });
    assert.deepEqual(component.props.onCheckedChange, before);
    const previous = structuredClone(interfaces[id]);
    previous.props.onCheckedChange = { kind: "pending" };
    assert.throws(() => verifyInterfaces({ [id]: previous }, [component]), /onCheckedChange/);
  }
});

test("같은 이름의 메뉴 콜백이나 형식이 달라진 선택 요청은 자동으로 승격하지 않는다", () => {
  const id = "dropdown-menu/DropdownMenuCheckboxItem";
  const menu = structuredClone(byId.get(id));
  menu.props.onCheckedChange = structuredClone(byId.get("checkbox/Checkbox").props.onCheckedChange);
  assert.equal(draft([menu])[id].props.onCheckedChange.kind, "pending");
  for (const id of ["checkbox/Checkbox", "switch/Switch"]) {
    const { type } = byId.get(id).props.onCheckedChange;
    for (const change of [
      { type: type.replace("checked: boolean", "checked: string") },
      { type: type.replace("event: Event", "event: MouseEvent") },
      { type: type.replace("=> void) | undefined", "=> boolean) | undefined") },
      { type: "((checked: boolean) => void) | undefined" },
      { kind: "boolean" },
    ]) {
      const component = structuredClone(byId.get(id));
      Object.assign(component.props.onCheckedChange, change);
      assert.equal(draft([component])[id].props.onCheckedChange.kind, "pending");
      assert.throws(() => verifyInterfaces({ [id]: interfaces[id] }, [component]), /onCheckedChange/);
    }
  }
});

test("기본값 생략, 계산식, 거짓, null, 빈 배열과 숫자 선택지를 보존한다", () => {
  const button = portable["button/Button"].props;
  assert.deepEqual(button.loading, { kind: "boolean" });
  assert.equal(button.variant.nullable, true);
  assert.equal(button.variant.default, "default");
  assert.ok(button.variant.choices.includes("google"));
  assert.deepEqual(portable["side-nav/SideNav"].props.showDescription, { kind: "boolean", computed: true });
  assert.equal(portable["graph-view/GraphView"].props.fill.default, false);
  assert.equal(portable["graph-view/GraphView"].props.selectedId.default, null);
  assert.deepEqual(interfaces["chat-composer/ChatComposer"].props.attachments.default, []);
  const step = portable["date-picker/DatePicker"].props.minuteStep;
  assert.equal(step.default, 30);
  assert.ok(step.choices.includes(step.default) && step.choices.every(n => typeof n === "number"));
});

test("교차 타입에서 필수 키와 undefined 허용을 구분한다", () => {
  for (const id of ["choice-card/ChoiceCard", "choice-card/ChoiceCardLink", "section-panel/SectionPanel"]) {
    assert.deepEqual(portable[id].props.title, { kind: "string", required: true, allowsUnset: true }, id);
  }
  assert.deepEqual(portable["audio-waveform/AudioWaveform"].props.label, { kind: "string", required: true });
});

test("초안의 선택지와 배열 기본값을 편집해도 비교 기준은 바뀌지 않는다", () => {
  const button = "button/Button", composer = "chat-composer/ChatComposer";
  const source = structuredClone([byId.get(button), byId.get(composer)]);
  const proposed = draft(source);
  proposed[button].props.variant.choices.pop();
  proposed[composer].props.attachments.default.push("file");
  assert.deepEqual(source, [byId.get(button), byId.get(composer)]);
  assert.throws(() => verifyInterfaces(proposed, source), /button\/Button variant[\s\S]*chat-composer\/ChatComposer attachments/);
});

test("금지된 분기 속성은 기본 속성을 덮고 필수 웹 입력은 해당 분기에만 남는다", () => {
  const radio = portable["radio-list/RadioList"];
  assert.ok(radio.props.legend);
  assert.deepEqual(radio.branches.find(b => b.props.legend?.required).requiredBindings, ["options"]);
  for (const key of ["aria-label", "aria-labelledby"]) {
    const branch = radio.branches.find(b => b.requiredBindings.includes(key));
    assert.ok(!("legend" in branch.props));
    assert.equal(branch.props.name.required, true);
    assert.deepEqual(new Set(branch.requiredBindings), new Set(["options", key]));
  }
  const otp = interfaces["input-otp/InputOTP"].branches;
  assert.equal(otp.find(b => b.render.required).children.kind, "forbidden");
  assert.equal(otp.find(b => b.children.required).render.kind, "forbidden");
});

test("달력 선택 방식과 필수 여부에 따른 분기별 입력과 불리언 리터럴을 보존한다", () => {
  const { branches } = portable["calendar/Calendar"];
  for (const mode of ["single", "multiple", "range"]) {
    for (const required of [false, true]) {
      const branch = branches.find(b => b.props.mode?.choices.includes(mode) && b.props.required.choices.includes(required));
      assert.deepEqual(branch.props.mode.choices, [mode]);
      assert.deepEqual(branch.props.required.choices, [required]);
      assert.equal(branch.requiredBindings?.includes("selected") ?? false, required);
      assert.equal("min" in branch.props, mode !== "single");
    }
  }
  assert.ok(branches.some(b => !("mode" in b.props) && !("required" in b.props)));
});

test("컴포넌트 추가·제거·중복과 비어 있거나 중복된 선택지를 거부한다", () => {
  const id = "button/Button";
  const button = structuredClone(byId.get(id));
  assert.throws(() => verifyInterfaces({}, [button]), /\+ button\/Button/);
  assert.throws(() => verifyInterfaces({ [id]: interfaces[id] }, []), /- button\/Button/);
  assert.throws(() => draft([button, button]), /중복 컴포넌트/);
  for (const choices of [[], ["default", "default"]]) {
    button.props.variant.choices = choices;
    assert.throws(() => draft([button]), /선택지 variant/);
  }
});

test("검토한 기본값·선택지·분류·분기와 구현이 다르면 해당 ID와 항목을 지목한다", () => {
  for (const [id, key, change] of [
    ["button/Button", "loading", c => { c.props.loading.default = false; }],
    ["button/Button", "variant", c => c.props.variant.choices.pop()],
    ["button/Button", "render", c => { c.props.render.kind = "slot"; }],
    ["graph-view/GraphView", "selectedId", c => delete c.props.selectedId.default],
    ["radio-list/RadioList", "branches", c => c.branches.pop()],
  ]) {
    const copy = structuredClone(interfaces[id]);
    change(copy);
    assert.throws(() => verifyInterfaces({ [id]: copy }, [byId.get(id)]),
      error => error.message.includes("~ " + id + " " + key));
  }
});
