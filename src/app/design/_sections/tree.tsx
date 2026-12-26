"use client";

import { useRef, useState } from "react";
import { DatabaseIcon, EllipsisIcon, FolderIcon, RefreshCwIcon, TableIcon, TypeIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuItem } from "@/components/ui/context-menu";
import { Density } from "@/components/ui/density";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TreeView, type TreeViewNode } from "@/components/ui/tree-view";
import { Grid, Section, Specimen } from "../_catalog";

type Nodes = ReadonlyMap<string, TreeViewNode>;

const CATALOG_ROOTS = ["main", "old"];
const TERM_ROOTS = ["sales", "stock"];
const TABLE_TOTAL = 2000;
const PAGE = 200;

const CATALOG: Nodes = new Map<string, TreeViewNode>([
  ["main", { label: "운영 창고", description: "PostgreSQL", icon: <DatabaseIcon />, children: ["public", "broken", "blank"] }],
  ["old", { label: "옛 창고", description: "연결 끊김", icon: <DatabaseIcon />, dimmed: true }],
  ["public", { label: "public", icon: <FolderIcon />, hasChildren: true, badge: <Badge variant="muted">2,000</Badge> }],
  ["broken", { label: "broken", icon: <FolderIcon />, hasChildren: true }],
  ["blank", { label: "blank", icon: <FolderIcon />, hasChildren: true }],
]);

/** 가짜 서버 — 펼치면 잠시 뒤 자식을 준다. broken 은 처음 한 번 실패한다. */
function CatalogSpecimen() {
  const tree = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState(CATALOG);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(["main"]));
  const [selected, setSelected] = useState<string | null>(null);
  const [loads, setLoads] = useState(0);
  const [failed, setFailed] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [last, setLast] = useState("없음");

  const patch = (id: string, change: Partial<TreeViewNode>, extra: [string, TreeViewNode][] = []) =>
    setNodes((current) => {
      const next = new Map([...current, ...extra]);
      next.set(id, { ...next.get(id)!, ...change });
      return next;
    });

  const loadTables = (known: readonly string[]) => {
    const size = Math.min(PAGE, TABLE_TOTAL - known.length);
    const ids = Array.from({ length: size }, (_, index) => `table_${String(known.length + index + 1).padStart(4, "0")}`);
    patch(
      "public",
      { children: [...known, ...ids], status: known.length + size < TABLE_TOTAL ? "partial" : "idle" },
      ids.map((id) => [id, { label: id, icon: <TableIcon />, hasChildren: true }]),
    );
  };

  const load = (id: string) => {
    setLoads((count) => count + 1);
    patch(id, { status: "loading" });
    window.setTimeout(() => {
      if (id === "public") loadTables([]);
      else if (id === "broken" && !failed) {
        setFailed(true);
        patch(id, { status: "error" });
      } else if (id === "blank") patch(id, { status: "idle", children: [] });
      else {
        const ids = ["id", "name", "created_at"].map((column) => `${id}.${column}`);
        patch(id, { status: "idle", children: ids }, ids.map((column) => [column, { label: column.split(".")[1], description: "text", icon: <TypeIcon /> }]));
      }
    }, 300);
  };

  const remove = (id: string) =>
    setNodes((current) => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });

  const loadMore = (id: string) => {
    const known = nodes.get(id)?.children ?? [];
    patch(id, { status: "loading" });
    window.setTimeout(() => loadTables(known), 300);
  };

  return (
    <div className="flex w-full max-w-96 flex-col gap-3">
      <TreeView
        ref={tree}
        label="데이터베이스 카탈로그"
        className="h-80"
        nodes={nodes}
        rootIds={CATALOG_ROOTS}
        expanded={expanded}
        onExpandedChange={setExpanded}
        selected={selected}
        onSelect={setSelected}
        onLoadChildren={load}
        onLoadMore={loadMore}
        onMenuRequest={(id, { point }) => {
          setSelected(id);
          setMenu(point);
        }}
        renderActions={(id, node) => (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon-xs" aria-label={`${node.label} 동작`}>
                  <EllipsisIcon aria-hidden="true" />
                </Button>
              }
            />
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setLast(`이름 복사 ${id}`)}>이름 복사</DropdownMenuItem>
              <DropdownMenuItem onClick={() => remove(id)}>지우기</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />
      <ContextMenu
        label="줄 메뉴"
        point={menu}
        onClose={() => setMenu(null)}
        onCommand={(command) => setLast(`${command} ${selected}`)}
        finalFocus={tree}
      >
        <ContextMenuItem command="미리보기">미리보기</ContextMenuItem>
      </ContextMenu>
      <p className="text-sm text-charcoal">
        읽기 <span data-testid="tree-load-count">{loads}</span>회 · 고른 것{" "}
        <span data-testid="tree-selected">{selected ?? "없음"}</span> · 동작 <span data-testid="tree-last">{last}</span>
      </p>
    </div>
  );
}

const WIDE_TABLES = Array.from({ length: 40 }, (_, index) => `t${index + 1}`);
const WIDE: Nodes = new Map(
  WIDE_TABLES.flatMap((table): [string, TreeViewNode][] => {
    const columns = Array.from({ length: 1000 }, (_, index) => `${table}.c${index + 1}`);
    return [
      [table, { label: `테이블 ${table.slice(1)}`, icon: <TableIcon />, children: columns }],
      ...columns.map((column): [string, TreeViewNode] => [column, { label: column, icon: <TypeIcon /> }]),
    ];
  }),
);

function WideSpecimen() {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(WIDE_TABLES));
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <Density value="compact">
      <TreeView
        label="컬럼 4만 개"
        className="h-80 w-full max-w-96"
        nodes={WIDE}
        rootIds={WIDE_TABLES}
        expanded={expanded}
        onExpandedChange={setExpanded}
        selected={selected}
        onSelect={setSelected}
        onLoadChildren={() => {}}
      />
    </Density>
  );
}

const TERMS: Nodes = new Map<string, TreeViewNode>([
  ["sales", { label: "매출", description: "용어 묶음", icon: <FolderIcon />, children: ["order", "refund"] }],
  ["order", { label: "주문", description: "한 건의 결제", icon: <TypeIcon /> }],
  ["refund", { label: "환불", icon: <TypeIcon />, dimmed: true }],
  ["stock", { label: "재고", icon: <FolderIcon />, hasChildren: true, status: "error" }],
]);

/** 앱 톤 화면에 두는 작은 트리. */
export function TreeViewToneSpecimen() {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(["sales", "stock"]));
  const [selected, setSelected] = useState<string | null>("order");
  return (
    <TreeView
      label="용어 계층"
      nodes={TERMS}
      rootIds={TERM_ROOTS}
      expanded={expanded}
      onExpandedChange={setExpanded}
      selected={selected}
      onSelect={setSelected}
      onLoadChildren={() => {}}
      renderActions={(_, node) => (
        <Button variant="ghost" size="icon-xs" aria-label={`${node.label} 새로 읽기`}>
          <RefreshCwIcon aria-hidden="true" />
        </Button>
      )}
    />
  );
}

const COLUMNS = Array.from({ length: 500 }, (_, index) => `column_${String(index + 1).padStart(3, "0")}`);
const COLUMN_NODES: Nodes = new Map(COLUMNS.map((id) => [id, { label: id, icon: <TypeIcon /> }]));
const NONE: ReadonlySet<string> = new Set();

/** 대화상자 안의 트리. 열리며 커지는 동안에도 줄 높이를 옳게 잰다. */
export function TreeViewDialogSpecimen() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>컬럼 고르기</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>컬럼 고르기</DialogTitle>
        </DialogHeader>
        <TreeView
          label="컬럼 500개"
          className="h-80"
          nodes={COLUMN_NODES}
          rootIds={COLUMNS}
          expanded={NONE}
          onExpandedChange={() => {}}
          selected={selected}
          onSelect={setSelected}
          onLoadChildren={() => {}}
        />
      </DialogContent>
    </Dialog>
  );
}

export function TreeSection() {
  return (
    <Section
      id="tree"
      title="트리 보기"
      note="TreeView 는 펼칠 때 자식을 읽고 보이는 줄만 그린다. 자료와 펼침, 고름은 화면이 갖는다."
    >
      <Grid>
        <Specimen
          name="tree-view.tsx"
          state="펼칠 때 읽기 · 더 보기 · 실패 · 비었음 · 줄 끝 동작"
          span
          note="public 은 테이블 2,000개를 200개씩 읽는다. broken 은 처음 한 번 실패하고 blank 는 비어 있다. 줄에서 우클릭하거나 Shift+F10 을 누르면 메뉴가 열린다."
        >
          <CatalogSpecimen />
        </Specimen>
        <Specimen
          name="tree-view.tsx"
          state="4만 줄 · compact 밀도"
          span
          note="테이블 40개와 컬럼 4만 개를 모두 펼쳤다. 보이는 줄과 위아래 여유만 그린다."
        >
          <WideSpecimen />
        </Specimen>
      </Grid>
    </Section>
  );
}
