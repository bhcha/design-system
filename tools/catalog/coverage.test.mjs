import assert from "node:assert/strict";
import { test } from "node:test";
import { extractComponents } from "./components.mjs";
import { extractCoverage } from "./coverage.mjs";

const { components } = extractComponents();
const coverage = extractCoverage(components);

test("모든 공개 컴포넌트를 실제 표본의 이름, 상태, 소스 위치와 연결한다", () => {
  assert.deepEqual(Object.keys(coverage), components.map(({ id }) => id));
  for (const [id, { catalog, supplement }] of Object.entries(coverage)) {
    assert.ok(catalog.length + supplement.length > 0, id);
    for (const frame of [...catalog, ...supplement]) {
      assert.ok(frame.name, id);
      assert.equal(typeof frame.state, "string");
      assert.ok(Number.isInteger(frame.line) && frame.line > 0, id);
      assert.ok(["direct", "composed", "slot"].includes(frame.mode), id);
    }
    for (const frame of catalog) assert.match(frame.file, /^src\/app\/design\/.+\.tsx$/);
    for (const frame of supplement) assert.equal(frame.file, "tools/catalog/supplement.tsx");
  }
});

test("별칭이 붙은 동명 컴포넌트를 선언 파일에 따라 구별한다", () => {
  const names = (id) => coverage[id].catalog.map(({ name }) => name);
  assert.ok(names("select/Select").includes("select.tsx"));
  assert.ok(!names("select/Select").includes("text-input.tsx"));
  assert.ok(names("text-input/Select").includes("text-input.tsx"));
  assert.ok(!names("text-input/Select").includes("select.tsx"));
});

test("지역 변수에 담긴 JSX와 별도 액자가 없는 페이지 푸터까지 따라간다", () => {
  for (const id of ["item/ItemSeparator", "sidebar/SidebarMenuSub", "sidebar/SidebarMenuSubButton", "sidebar/SidebarMenuSubItem"]) {
    assert.ok(coverage[id].catalog.some(({ name }) => name === "사진집 편집실"), id);
  }
  assert.ok(coverage["site-footer/SiteFooter"].catalog.some(({ name }) => name === "site-footer"));
});

test("보충 표본에서 직접 사용, 슬롯 전달, 내부 조합을 구분한다", () => {
  const modes = (id) => coverage[id].supplement.map(({ mode }) => mode);
  assert.ok(modes("tone/Tone").includes("direct"));
  assert.ok(modes("calendar/CalendarDayButton").includes("slot"));
  assert.ok(modes("dialog/DialogOverlay").includes("composed"));
  assert.ok(modes("progress/ProgressTrack").includes("composed"));
});

test("표본 없는 새 컴포넌트와 중복 ID를 거부한다", () => {
  assert.throws(() => extractCoverage([...components, { id: "button/Uncovered" }]), /표본 누락 button\/Uncovered/);
  assert.throws(() => extractCoverage([...components, components[0]]), /컴포넌트 ID 중복/);
});

test("보충 표본에 이름만 남고 실제 부모 조합에서 빠진 항목을 거부한다", () => {
  const changed = components.map((c) => c.id === "progress/Progress" ? { ...c, composes: [] } : c);
  assert.throws(() => extractCoverage(changed), /사용 근거 없음 progress\/ProgressTrack/);
});
