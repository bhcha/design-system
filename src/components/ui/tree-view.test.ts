import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  TreeView,
  anchorAt,
  anchoredScrollTop,
  findTypeahead,
  flattenTree,
  keyAction,
  nextExpanded,
  nextRequests,
  resolveActive,
  revealScrollTop,
  typeaheadKeys,
  visibleCount,
  windowRange,
  type TreeViewNode,
} from "./tree-view";

type Nodes = Record<string, TreeViewNode>;
const map = (nodes: Nodes) => new Map(Object.entries(nodes));
const flat = (nodes: Nodes, roots: string[], open: string[] = []) => flattenTree(map(nodes), roots, new Set(open));
const brief = (result: ReturnType<typeof flattenTree>) =>
  result.rows.map((row) => `${row.key} ${row.level} ${row.posInSet}/${row.setSize}`);

const BASE: Nodes = {
  a: { label: "가", children: ["a1", "a2"] },
  a1: { label: "가 하나" },
  a2: { label: "가 둘", hasChildren: true },
  b: { label: "나" },
};

describe("flattenTree", () => {
  it("펼친 노드의 자식만 차례로 내고 단계 · 순번 · 형제 수를 준다", () => {
    expect(brief(flat(BASE, ["a", "b"]))).toEqual(["n:a 1 1/2", "n:b 1 2/2"]);
    const open = flat(BASE, ["a", "b"], ["a"]);
    expect(brief(open)).toEqual(["n:a 1 1/2", "n:a1 2 1/2", "n:a2 2 2/2", "n:b 1 2/2"]);
    expect(open.rows.map((row) => row.expanded)).toEqual([true, undefined, false, undefined]);
    expect(open.indexByKey.get("n:b")).toBe(3);
  });

  it("접힌 조상 아래의 펼침은 내지 않고 읽기도 부탁하지 않는다", () => {
    const result = flat(BASE, ["a", "b"], ["a2"]);
    expect(result.rows).toHaveLength(2);
    expect(result.pending).toEqual([]);
  });

  it.each([
    ["아직 읽지 않음", { hasChildren: true }, ["s:p loading 1/-1"], ["p"]],
    ["첫 읽기 중", { hasChildren: true, status: "loading" }, ["s:p loading 1/-1"], []],
    ["첫 읽기 실패", { hasChildren: true, status: "error" }, ["s:p error 1/-1"], []],
    ["다음 쪽 읽는 중", { children: ["c"], status: "loading" }, ["n:c node 1/-1", "s:p loading 2/-1"], []],
    ["다음 쪽 실패", { children: ["c"], status: "error" }, ["n:c node 1/-1", "s:p error 2/-1"], []],
    ["일부만 읽음", { children: ["c"], status: "partial" }, ["n:c node 1/-1", "s:p more 2/-1"], []],
    ["비었음", { hasChildren: true, children: [] }, ["s:p empty 1/1"], []],
    ["모두 읽음", { children: ["c"] }, ["n:c node 1/1"], []],
  ] as const)("%s", (_, parent, rows, pending) => {
    const result = flat({ p: { label: "부모", ...parent } as TreeViewNode, c: { label: "자식" } }, ["p"], ["p"]);
    expect(result.rows.slice(1).map((row) => `${row.key} ${row.kind} ${row.posInSet}/${row.setSize}`)).toEqual(rows);
    expect(result.rows.slice(1).every((row) => row.level === 2 && row.parentKey === "n:p")).toBe(true);
    expect(result.pending).toEqual(pending);
  });

  it("없는 id 와 되돌아가는 id 는 건너뛰고, 뿌리가 비면 비었음 한 줄이다", () => {
    const loop = flat({ a: { label: "a", children: ["b", "없음"] }, b: { label: "b", children: ["a"] } }, ["a"], ["a", "b"]);
    expect(brief(loop)).toEqual(["n:a 1 1/1", "n:b 2 1/1", "s:b 3 1/1"]);
    expect(brief(flat({}, ["없음"]))).toEqual(["s: 1 1/1"]);
  });

  it("한 id 는 한 자리에만 보인다 — 부모가 둘이거나 배열에 두 번 있어도 key 가 겹치지 않는다", () => {
    const shared: Nodes = {
      a: { label: "a", children: ["x", "x"] },
      b: { label: "b", children: ["x", "y"] },
      x: { label: "x" },
      y: { label: "y" },
    };
    const result = flat(shared, ["a", "b", "a"], ["a", "b"]);
    expect(brief(result)).toEqual(["n:a 1 1/2", "n:x 2 1/1", "n:b 1 2/2", "n:y 2 1/1"]);
  });

  it("4만 줄을 편다", () => {
    const nodes = new Map<string, TreeViewNode>();
    const tables = Array.from({ length: 40 }, (_, t) => `t${t}`);
    for (const table of tables) {
      const columns = Array.from({ length: 1000 }, (_, c) => `${table}.c${c}`);
      nodes.set(table, { label: table, children: columns });
      for (const column of columns) nodes.set(column, { label: column });
    }
    expect(flattenTree(nodes, tables, new Set(tables)).rows).toHaveLength(40_040);
  });
});

describe("nextRequests", () => {
  const nodes = (extra: Partial<TreeViewNode> = {}) => map({ p: { label: "p", hasChildren: true, ...extra } });

  it("펼친 노드마다 한 번만 부르고, 접었다 펴도 답이 오기 전에는 다시 부르지 않는다", () => {
    const first = nextRequests(new Set(), nodes(), ["p"]);
    expect(first.call).toEqual(["p"]);
    const folded = nextRequests(first.keep, nodes(), []);
    expect(folded.call).toEqual([]);
    expect(nextRequests(folded.keep, nodes(), ["p"]).call).toEqual([]);
  });

  it("답이 왔거나 노드가 없어지면 잊는다", () => {
    const asked = new Set(["p"]);
    expect(nextRequests(asked, nodes({ children: [] }), []).keep.size).toBe(0);
    expect(nextRequests(asked, nodes({ status: "error" }), []).keep.size).toBe(0);
    expect(nextRequests(asked, new Map(), []).keep.size).toBe(0);
  });
});

it("nextExpanded 는 받은 집합을 바꾸지 않는다", () => {
  const before = new Set(["a"]);
  expect([...nextExpanded(before, "b", true)]).toEqual(["a", "b"]);
  expect([...nextExpanded(before, "a", false)]).toEqual([]);
  expect([...before]).toEqual(["a"]);
});

describe("보이는 창", () => {
  it("재기 전에는 서른 줄, 잰 뒤에는 창에 걸치는 만큼이다", () => {
    expect(visibleCount(0, 0)).toBe(30);
    expect(visibleCount(320, 32)).toBe(11);
    expect(visibleCount(1_000_000, 1)).toBe(300);
  });

  it("위아래로 여덟 줄 더 그리고 끝을 넘지 않는다", () => {
    expect(windowRange(0, 11, 40_000)).toEqual({ start: 0, end: 19 });
    expect(windowRange(100, 11, 40_000)).toEqual({ start: 92, end: 119 });
    expect(windowRange(500, 11, 50)).toEqual({ start: 41, end: 50 });
    expect(windowRange(0, 11, 1)).toEqual({ start: 0, end: 1 });
  });

  it("줄이 보이게 하는 가장 가까운 자리로 옮기고, 이미 보이면 그대로 둔다", () => {
    expect(revealScrollTop(2, 32, 100, 320)).toBe(64);
    expect(revealScrollTop(20, 32, 100, 320)).toBe(352);
    expect(revealScrollTop(5, 32, 100, 320)).toBe(100);
  });

  const far = { max: 9000, lost: false };
  const same = { before: 32, now: 32 };

  it("위에 끼어들거나 빠진 줄만큼 스크롤을 옮기고, 맨 위 줄이 없어졌으면 그대로 둔다", () => {
    const row = { index: 10, cut: 10 };
    expect(anchoredScrollTop({ top: 330, ...far }, { ...row, next: 19 }, same)).toBe(618);
    expect(anchoredScrollTop({ top: 330, ...far }, { ...row, next: 7 }, same)).toBe(234);
    expect(anchoredScrollTop({ top: 330, ...far }, { ...row, next: undefined }, same)).toBe(330);
  });

  it("브라우저가 끝으로 자른 스크롤은 적어 둔 자리에서 셈한다", () => {
    const row = { index: 100, cut: 8 };
    // 위에서 열 줄이 빠지며 3208 이 3000 으로 잘렸다.
    expect(anchoredScrollTop({ top: 3000, max: 3000, lost: false }, { ...row, next: 90 }, same)).toBe(90 * 32 + 8);
    // 줄이 36 에서 32 로 낮아지며 3608 이 3300 으로 잘렸다.
    const lower = { before: 36, now: 32 };
    expect(Math.floor(anchoredScrollTop({ top: 3300, max: 3300, lost: false }, { ...row, next: 100 }, lower) / 32)).toBe(100);
    // 가려져 0 이 되었다.
    expect(anchoredScrollTop({ top: 0, max: 9000, lost: true }, { ...row, next: 103 }, same)).toBe(103 * 32 + 8);
  });

  it("줄 높이가 바뀌는 사이에 옮긴 스크롤은 버리지 않는다", () => {
    const row = { index: 100, cut: 0, next: 100 };
    expect(anchoredScrollTop({ top: 200 * 32, ...far }, row, { before: 32, now: 36 })).toBe(200 * 36);
    expect(anchoredScrollTop({ top: 50 * 32, ...far }, row, { before: 32, now: 36 })).toBe(50 * 36);
  });
});

describe("resolveActive", () => {
  const roots = ["a", "b"];
  const at = (result: ReturnType<typeof flattenTree>, key: string) => anchorAt(result, result.indexByKey.get(key)!);
  const open = flat(BASE, roots, ["a"]);

  it("그대로면 같은 것을, 밀렸으면 새 자리를 준다", () => {
    const same = at(open, "n:b");
    expect(resolveActive(open, same)).toBe(same);
    expect(resolveActive(flat(BASE, roots), same)).toMatchObject({ key: "n:b", index: 1 });
    expect(resolveActive(open, null)).toBeNull();
  });

  it("조상이 접히면 그 조상, 지워지면 같은 자리의 줄이다", () => {
    expect(resolveActive(flat(BASE, roots), at(open, "n:a2"))?.key).toBe("n:a");
    expect(resolveActive(flat(BASE, ["a"]), at(flat(BASE, roots), "n:b"))?.key).toBe("n:a");
  });

  it("읽기가 끝나면 꼬리 줄 자리에 온 첫 새 자식으로 간다", () => {
    const waiting = flat({ ...BASE, a: { label: "가", hasChildren: true } }, roots, ["a"]);
    expect(resolveActive(open, at(waiting, "s:a"))?.key).toBe("n:a1");
    const partial = flat({ ...BASE, a: { label: "가", children: ["a1"], status: "partial" } }, roots, ["a"]);
    const next = flat({ ...BASE, a: { label: "가", children: ["a1", "a2"], status: "partial" } }, roots, ["a"]);
    expect(resolveActive(next, at(partial, "s:a"))?.key).toBe("n:a2");
  });

  it("읽는 중이 실패로 바뀌면 같은 꼬리 줄에 남는다", () => {
    const waiting = flat({ ...BASE, a: { label: "가", hasChildren: true, status: "loading" } }, roots, ["a"]);
    const failed = flat({ ...BASE, a: { label: "가", hasChildren: true, status: "error" } }, roots, ["a"]);
    expect(resolveActive(failed, at(waiting, "s:a"))?.key).toBe("s:a");
  });
});

describe("keyAction", () => {
  const open = flat(BASE, ["a", "b"], ["a"]);

  it("위 · 아래 · 처음 · 끝으로 옮기고 끝에서는 돌지 않는다", () => {
    expect(keyAction(open, 0, "ArrowDown")).toEqual({ type: "move", index: 1 });
    expect(keyAction(open, 3, "ArrowDown")).toBeNull();
    expect(keyAction(open, 0, "ArrowUp")).toBeNull();
    expect(keyAction(open, 1, "End")).toEqual({ type: "move", index: 3 });
    expect(keyAction(open, 3, "Home")).toEqual({ type: "move", index: 0 });
  });

  it("오른쪽은 펼치기 · 첫 자식, 왼쪽은 접기 · 부모다", () => {
    expect(keyAction(open, 2, "ArrowRight")).toEqual({ type: "toggle", id: "a2", expanded: true });
    expect(keyAction(open, 0, "ArrowRight")).toEqual({ type: "move", index: 1 });
    expect(keyAction(open, 1, "ArrowRight")).toBeNull();
    expect(keyAction(open, 0, "ArrowLeft")).toEqual({ type: "toggle", id: "a", expanded: false });
    expect(keyAction(open, 2, "ArrowLeft")).toEqual({ type: "move", index: 0 });
    expect(keyAction(open, 3, "ArrowLeft")).toBeNull();
  });

  it("Enter 는 줄의 뜻대로 고르기 · 더 보기 · 다시 시도다", () => {
    const tail = (status: TreeViewNode["status"]) =>
      keyAction(flat({ p: { label: "p", hasChildren: true, children: status === "partial" ? ["c"] : undefined, status }, c: { label: "c" } }, ["p"], ["p"]), status === "partial" ? 2 : 1, "Enter");
    expect(keyAction(open, 1, "Enter")).toEqual({ type: "select", id: "a1" });
    expect(keyAction(open, 1, " ")).toEqual({ type: "select", id: "a1" });
    expect(tail("partial")).toEqual({ type: "more", id: "p" });
    expect(tail("error")).toEqual({ type: "retry", id: "p" });
    expect(tail("loading")).toBeNull();
  });
});

describe("글자 찾기", () => {
  it("한글을 자판에서 누르는 낱자로 푼다", () => {
    expect(typeaheadKeys("값")).toBe("ㄱㅏㅂㅅ");
    expect(typeaheadKeys("과자")).toBe("ㄱㅗㅏㅈㅏ");
    expect(typeaheadKeys("Abc")).toBe("abc");
    expect(typeaheadKeys("가나다", 2)).toBe("ㄱㅏ");
  });

  const nodes: Nodes = {
    a: { label: "가방" }, b: { label: "값" }, c: { label: "orders" }, d: { label: "order_items" }, e: { label: "Owner" },
  };
  const all = flat(nodes, ["a", "b", "c", "d", "e"]);
  const find = (from: number, text: string) => findTypeahead(all, map(nodes), from, text);

  it("친 글자로 시작하는 다음 줄로 가고 끝나면 처음부터 돈다", () => {
    expect(find(0, "ㄱ")).toBe(1);
    expect(find(1, "ㄱ")).toBe(0);
    expect(find(2, "ㄱㅏㅂㅅ")).toBe(1);
    expect(find(2, "order_")).toBe(3);
    expect(find(2, "ord")).toBe(2);
    expect(find(2, "zz")).toBe(-1);
  });

  it("같은 글자를 거듭 치면 그 글자로 시작하는 줄을 돈다", () => {
    expect(find(2, "oo")).toBe(3);
    expect(find(4, "oo")).toBe(2);
  });

  it("더 보기 같은 꼬리 줄은 찾지 않는다", () => {
    const partial: Nodes = { p: { label: "p", children: ["c"], status: "partial" }, c: { label: "c" } };
    expect(findTypeahead(flat(partial, ["p"], ["p"]), map(partial), 0, "ㄷ")).toBe(-1);
  });
});

describe("TreeView 서버 렌더", () => {
  it("앞 서른 줄과 구조를 알리는 속성을 내고, 빈 이름은 기본값으로 둔다", () => {
    const ids = Array.from({ length: 200 }, (_, index) => `n${index}`);
    const html = renderToStaticMarkup(
      createElement(TreeView, {
        label: "카탈로그",
        nodes: new Map(ids.map((id) => [id, { label: id }])),
        rootIds: ids,
        expanded: new Set<string>(),
        onExpandedChange: () => {},
        selected: "n1",
        onSelect: () => {},
        onLoadChildren: () => {},
      }),
    );
    expect(html).toMatch(/^<div data-slot="tree-view" role="tree" aria-label="카탈로그" tabindex="0"/);
    expect(html.match(/role="treeitem"/g)).toHaveLength(38);
    expect(html).toContain('aria-level="1" aria-posinset="2" aria-setsize="200" aria-selected="true"');
    expect(html).not.toContain('role="group"');
  });

  it("노드 id 가 다른 id 에 -l · -d · -b 를 붙인 꼴이어도 DOM id 가 겹치지 않는다", () => {
    const ids = ["plan", "plan-l", "plan-d", "plan-b", "plan:l"];
    const html = renderToStaticMarkup(
      createElement(TreeView, {
        label: "계획",
        nodes: new Map(ids.map((id) => [id, { label: id, description: "글", badge: "1" }])),
        rootIds: ids,
        expanded: new Set<string>(),
        onExpandedChange: () => {},
        selected: null,
        onSelect: () => {},
        onLoadChildren: () => {},
      }),
    );
    const found = [...html.matchAll(/ id="([^"]*)"/g)].map((match) => match[1]);
    expect(found).toHaveLength(ids.length * 4);
    expect(new Set(found).size).toBe(found.length);
  });

  it("뿌리가 비면 비었음 줄이고 글자를 바꿀 수 있다", () => {
    const render = (labels?: { empty: string }) =>
      renderToStaticMarkup(
        createElement(TreeView, {
          label: "빈 트리",
          nodes: new Map(),
          rootIds: [],
          expanded: new Set<string>(),
          onExpandedChange: () => {},
          selected: null,
          onSelect: () => {},
          onLoadChildren: () => {},
          labels,
        }),
      );
    expect(render()).toContain("비었음");
    expect(render({ empty: " " })).toContain("비었음");
    expect(render({ empty: "Empty" })).toContain("Empty");
  });
});
