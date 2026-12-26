"use client"

/**
 * TreeView — 펼칠 때 읽고 보이는 줄만 그리는 트리(이슈 #102). 클라이언트에서 돌고 Next 가 필요 없다.
 * 자료 · 펼침 · 고름은 앱이 갖는다. 컴포넌트는 활성 줄 · 스크롤 · 보이는 창만 갖는다.
 *
 * 해부도
 *   div[role=tree][data-slot=tree-view] 스크롤 상자. 높이는 호출부가 className 으로 준다
 *   └─ div[role=presentation][data-slot=tree-view-rows] 모든 줄의 높이
 *       └─ div[role=treeitem][data-slot=tree-view-row][data-kind] 보이는 줄 + 위아래 여유 + 활성 줄
 *           ├─ 화살표 자리(tree-view-toggle, 장식) — 자식이 있으면 화살표, 읽는 중이면 Spinner
 *           ├─ 아이콘 자리(tree-view-icon, 장식) · 이름 · 보조 글 · 배지 자리
 *           └─ 동작 자리(tree-view-actions) — 활성 줄과 포인터가 올라간 줄에만 그린다
 *   꼬리 줄(data-kind=more | loading | error | empty) — 펼친 부모의 자식 뒤에 하나. 줄 전체가 동작한다
 *
 * 토큰
 *   줄 높이 --control-default(기본 36 · compact 32 · 앱 톤 36), 터치 --control-touch(44)
 *   들여쓰기 --spacing × 4 씩 · 이름 text-sm · 보조 글 text-xs text-muted-foreground
 *   올린 줄 bg-accent · 고른 줄 bg-selected(글자는 foreground, 강제 색상에서는 앞쪽 Highlight 선) · 실패 text-destructive · 활성 줄 outline-ring(안쪽)
 *
 * 상태
 *   노드 — 보통 / 읽는 중 / 실패 / 일부만 읽음(status) · 흐림(dimmed) · 펼침 / 접힘 · 고름 · 활성 · 올림
 *   꼬리 줄 — 더 보기 / 읽는 중 / 실패(다시 시도) / 비었음
 *
 * 키보드·ARIA
 *   포커스는 스크롤 상자에 머물고 활성 줄을 aria-activedescendant 로 가리킨다. 활성 줄은 화면 밖이어도 그려 두어 스크롤로 포커스를 잃지 않는다.
 *   활성 줄이 화면 밖이면 Tab 으로 들어올 때와 키를 누를 때 먼저 보이게 한다.
 *   포커스가 있던 줄 끝 동작이 줄과 함께 없어지면 포커스는 트리로 온다.
 *   ↑ · ↓ 이웃 줄, → 펼치기 · 첫 자식, ← 접기 · 부모, Home · End 처음 · 끝, Enter · Space 고르기(꼬리 줄은 더 보기 · 다시 시도).
 *   글자를 치면 이름의 앞부분으로 찾는다. 한글은 낱자로 풀어 견준다(ㄱㅏㅂ → 값 · 가방).
 *   Tab 은 활성 줄의 동작으로 간다. Shift+F10 · ContextMenu 키는 onMenuRequest 를 부른다(메뉴는 앱이 그린다).
 *   줄은 평탄한 treeitem 이고 aria-level · aria-setsize · aria-posinset 이 구조를 알린다. role=group 은 쓰지 않는다 —
 *   보이는 창이 묶음을 가로질러 잘리므로 감싸면 스크롤할 때 줄이 다시 만들어진다. 다 읽지 않은 형제의 setsize 는 -1 이다.
 *
 * 수용 기준
 *   - 4만 줄을 펼쳐도 DOM 의 줄은 보이는 창과 여유만큼이다.
 *   - onLoadChildren 은 펼친 노드마다 한 번 불리고, 접었다 다시 펴도 읽는 동안 다시 불리지 않는다.
 *   - 위쪽에서 줄이 끼어들거나 빠져도, 줄 높이가 바뀌어도, 가려졌다 다시 보여도 맨 위에 보이던 줄이 그대로다.
 *   - 터치로 줄을 처음 누르면 고르기다. 줄 끝 동작은 보인 다음에만 눌린다.
 *   - 활성 줄이 접히거나 지워지면 가까운 조상, 없으면 같은 자리의 줄이 활성이 된다.
 *   - 색·크기는 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { ChevronRightIcon } from "lucide-react"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

export type TreeViewNodeStatus = "idle" | "loading" | "error" | "partial"

export type TreeViewNode = {
  /** 이름. 글자 찾기도 이것으로 한다. */
  label: string
  /** 이름 뒤의 보조 글. */
  description?: string
  /** 이름 앞의 아이콘 하나. 장식이라 보조 기술에는 숨긴다. */
  icon?: React.ReactNode
  /** 줄 오른쪽의 배지. */
  badge?: React.ReactNode
  /** 자식이 있는가. 없으면 children 이 비어 있지 않은지로 정한다. */
  hasChildren?: boolean
  /** 자식 id. undefined 는 아직 읽지 않음, 빈 배열은 읽었고 비었음. */
  children?: readonly string[]
  /** 자식을 읽는 상태. partial 은 더 읽을 쪽이 있음. 기본 "idle". */
  status?: TreeViewNodeStatus
  /** 흐리게 보인다(고를 수는 있다). */
  dimmed?: boolean
}

export type TreeViewLabels = {
  more: string
  loading: string
  error: string
  retry: string
  empty: string
}

export type TreeViewMenuRequest = {
  /** 뷰포트 좌표. ContextMenu 의 point 로 그대로 넘긴다. */
  point: { x: number; y: number }
  source: "pointer" | "keyboard"
}

export type TreeViewProps = {
  /** 트리의 이름(aria-label). */
  label: string
  /** 노드 전부. id 로 찾는다. 바꿀 때 새 Map 을 준다. id 하나는 한 자리에만 보인다 — 부모가 둘이면 자리마다 다른 id 를 준다. */
  nodes: ReadonlyMap<string, TreeViewNode>
  /** 바뀌지 않는 동안 같은 배열을 준다. 새 배열이면 줄을 처음부터 다시 편다. */
  rootIds: readonly string[]
  expanded: ReadonlySet<string>
  onExpandedChange: (next: ReadonlySet<string>, change: { id: string; expanded: boolean }) => void
  selected: string | null
  onSelect: (id: string) => void
  /** 펼친 노드의 자식을 아직 읽지 않았을 때, 그리고 첫 읽기의 다시 시도. 부르면 곧바로 status 를 "loading" 으로 바꾼다. */
  onLoadChildren: (id: string) => void
  /** 더 보기, 그리고 다음 쪽 읽기의 다시 시도. 곧바로 status 를 "loading" 으로 바꾸지 않으면 거듭 누를 때마다 불린다. */
  onLoadMore?: (id: string) => void
  /** 줄 끝의 동작(IconButton · DropdownMenu). 활성 줄과 포인터가 올라간 줄에만 그린다. 터치에서는 줄을 누른 뒤에 나타나므로 되돌릴 수 없는 동작은 한 번 더 묻는다. */
  renderActions?: (id: string, node: TreeViewNode) => React.ReactNode
  /** 우클릭 · Shift+F10 · ContextMenu 키. 앱이 ContextMenu 를 그린다. */
  onMenuRequest?: (id: string, request: TreeViewMenuRequest) => void
  labels?: Partial<TreeViewLabels>
  /** 높이를 준다. 예: "h-80", "min-h-0 flex-1". */
  className?: string
  /** 스크롤 상자(role=tree). ContextMenu 의 finalFocus 로 넘긴다. */
  ref?: React.Ref<HTMLDivElement>
}

export type TreeViewRow = {
  /** 노드는 "n:" + id, 꼬리 줄은 "s:" + 부모 id. */
  key: string
  kind: "node" | "more" | "loading" | "error" | "empty"
  /** 노드는 자기 id, 꼬리 줄은 부모 id. */
  id: string
  parentKey: string | null
  level: number
  posInSet: number
  /** 모르면 -1. */
  setSize: number
  /** 자식이 있는 노드만. */
  expanded?: boolean
}

export type TreeViewFlat = {
  rows: TreeViewRow[]
  indexByKey: Map<string, number>
  /** 펼쳤으나 아직 읽지 않은 노드. */
  pending: string[]
}

export type TreeViewAnchor = {
  key: string
  index: number
  /** 가까운 조상부터. */
  trail: readonly string[]
  beforeKey: string | null
}

export type TreeViewKeyAction =
  | { type: "move"; index: number }
  | { type: "toggle"; id: string; expanded: boolean }
  | { type: "select" | "more" | "retry"; id: string }
  | null

const DEFAULT_LABELS: TreeViewLabels = {
  more: "더 보기",
  loading: "읽는 중…",
  error: "읽지 못했습니다",
  retry: "다시 시도",
  empty: "비었음",
}

const OVERSCAN = 8
/** 재기 전(서버 렌더 포함)에 그리는 줄 수. */
const FIRST_PAINT_ROWS = 30
const MAX_VISIBLE = 300
const TYPEAHEAD_RESET_MS = 500

const nodeKey = (id: string) => `n:${id}`
const tailKey = (id: string) => `s:${id}`
const canExpand = (node: TreeViewNode) => node.hasChildren ?? (node.children?.length ?? 0) > 0

/** 펼친 노드의 자식 뒤에 붙는 줄. 없으면 null. */
function tailKind(node: TreeViewNode, known: number): Exclude<TreeViewRow["kind"], "node"> | null {
  const status = node.status ?? "idle"
  if (status === "error") return "error"
  if (node.children === undefined || status === "loading") return "loading"
  if (status === "partial") return "more"
  return known === 0 ? "empty" : null
}

/** 보이는 줄을 차례로 편다. 없는 id 와 이미 다른 자리에 보이는 id(조상으로 되돌아가는 것 포함)는 건너뛴다. */
export function flattenTree(
  nodes: ReadonlyMap<string, TreeViewNode>,
  rootIds: readonly string[],
  expanded: ReadonlySet<string>
): TreeViewFlat {
  const rows: TreeViewRow[] = []
  const pending: string[] = []
  const shown = new Set<string>()
  type Frame = { ids: readonly string[]; next: number; parent: string | null; level: number; setSize: number }
  const known = (ids: readonly string[]) =>
    ids.filter((id) => {
      if (!nodes.has(id) || shown.has(id)) return false
      shown.add(id)
      return true
    })
  const roots = known(rootIds)
  const stack: Frame[] = [{ ids: roots, next: 0, parent: null, level: 1, setSize: roots.length }]

  while (stack.length > 0) {
    const frame = stack[stack.length - 1]
    if (frame.next < frame.ids.length) {
      const id = frame.ids[frame.next]
      frame.next += 1
      const node = nodes.get(id)!
      const open = canExpand(node) ? expanded.has(id) : undefined
      rows.push({
        key: nodeKey(id),
        kind: "node",
        id,
        parentKey: frame.parent === null ? null : nodeKey(frame.parent),
        level: frame.level,
        posInSet: frame.next,
        setSize: frame.setSize,
        expanded: open,
      })
      if (open) {
        const ids = known(node.children ?? [])
        const whole = node.children !== undefined && (node.status ?? "idle") === "idle"
        if (node.children === undefined && (node.status ?? "idle") === "idle") pending.push(id)
        stack.push({ ids, next: 0, parent: id, level: frame.level + 1, setSize: whole ? ids.length : -1 })
      }
      continue
    }
    stack.pop()
    if (frame.parent === null) continue
    const kind = tailKind(nodes.get(frame.parent)!, frame.ids.length)
    if (kind === null) continue
    rows.push({
      key: tailKey(frame.parent),
      kind,
      id: frame.parent,
      parentKey: nodeKey(frame.parent),
      level: frame.level,
      posInSet: frame.ids.length + 1,
      setSize: kind === "empty" ? 1 : -1,
    })
  }
  if (rows.length === 0) {
    rows.push({ key: tailKey(""), kind: "empty", id: "", parentKey: null, level: 1, posInSet: 1, setSize: 1 })
  }
  return { rows, indexByKey: new Map(rows.map((row, index) => [row.key, index])), pending }
}

/** 새로 읽기를 부탁할 노드. 이미 부탁했고 아직 답이 없는 것은 keep 에 남아 다시 부르지 않는다. */
export function nextRequests(
  requested: ReadonlySet<string>,
  nodes: ReadonlyMap<string, TreeViewNode>,
  pending: readonly string[]
): { keep: Set<string>; call: string[] } {
  const keep = new Set<string>()
  for (const id of requested) {
    const node = nodes.get(id)
    if (node && node.children === undefined && (node.status ?? "idle") === "idle") keep.add(id)
  }
  const call = pending.filter((id) => !keep.has(id))
  for (const id of call) keep.add(id)
  return { keep, call }
}

export function nextExpanded(expanded: ReadonlySet<string>, id: string, open: boolean): Set<string> {
  const next = new Set(expanded)
  if (open) next.add(id)
  else next.delete(id)
  return next
}

/** 창에 걸치는 줄 수. 아직 재지 못했으면 처음 그리는 수. */
export function visibleCount(viewportHeight: number, rowHeight: number): number {
  if (!(viewportHeight > 0 && rowHeight > 0)) return FIRST_PAINT_ROWS
  return Math.min(MAX_VISIBLE, Math.ceil(viewportHeight / rowHeight) + 1)
}

/** 그릴 줄의 범위. end 는 넣지 않는다. */
export function windowRange(first: number, visible: number, count: number): { start: number; end: number } {
  const at = Math.min(Math.max(first, 0), Math.max(0, count - 1))
  return { start: Math.max(0, at - OVERSCAN), end: Math.min(count, at + visible + OVERSCAN) }
}

/** 줄이 온전히 보이게 하는 가장 가까운 스크롤 위치. */
export function revealScrollTop(index: number, rowHeight: number, scrollTop: number, viewportHeight: number): number {
  const top = index * rowHeight
  if (top < scrollTop) return top
  if (top + rowHeight > scrollTop + viewportHeight) return top + rowHeight - viewportHeight
  return scrollTop
}

/**
 * 줄이 바뀌거나 줄 높이가 바뀐 뒤의 스크롤 위치. 맨 위 줄을 제자리에 둔다. 그 줄이 없어졌으면 같은 순번에 둔다.
 * 목록이 짧아지면 브라우저가 스크롤 위치를 먼저 끝(max)으로 자르므로, 그때는 적어 둔 자리에서 셈한다.
 */
export function anchoredScrollTop(
  scroll: { top: number; max: number; lost: boolean },
  row: { index: number; next: number | undefined; cut: number },
  height: { before: number; now: number }
): number {
  const kept = row.index * height.before + row.cut
  const clipped = scroll.lost || (scroll.top < kept - 1 && scroll.top >= scroll.max - 1)
  const from = clipped ? kept : scroll.top
  return (from * height.now) / height.before + ((row.next ?? row.index) - row.index) * height.now
}

export function anchorAt(flat: TreeViewFlat, index: number): TreeViewAnchor {
  const row = flat.rows[index]
  const trail: string[] = []
  for (let key = row.parentKey; key !== null; ) {
    trail.push(key)
    key = flat.rows[flat.indexByKey.get(key)!].parentKey
  }
  return { key: row.key, index, trail, beforeKey: flat.rows[index - 1]?.key ?? null }
}

/** 줄이 바뀐 뒤의 활성 줄. 바뀌지 않았으면 받은 것을 그대로 돌려준다. */
export function resolveActive(flat: TreeViewFlat, active: TreeViewAnchor | null): TreeViewAnchor | null {
  if (active === null) return null
  // 읽기가 끝나 꼬리 줄 자리에 온 첫 새 자식으로 옮긴다.
  if (active.key.startsWith("s:") && active.beforeKey !== null) {
    const before = flat.indexByKey.get(active.beforeKey)
    const row = before === undefined ? undefined : flat.rows[before + 1]
    if (row && row.key !== active.key && row.parentKey === nodeKey(active.key.slice(2))) {
      return anchorAt(flat, before! + 1)
    }
  }
  const index = flat.indexByKey.get(active.key)
  if (index !== undefined) return index === active.index ? active : anchorAt(flat, index)
  for (const key of active.trail) {
    const at = flat.indexByKey.get(key)
    if (at !== undefined) return anchorAt(flat, at)
  }
  return anchorAt(flat, Math.min(active.index, flat.rows.length - 1))
}

/** 다루는 키인가. 할 일이 없어도 브라우저의 스크롤은 막는다. */
const ACTION_KEYS = new Set(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " "])

export function keyAction(flat: TreeViewFlat, index: number, key: string): TreeViewKeyAction {
  const { rows } = flat
  const row = rows[index]
  const move = (to: number): TreeViewKeyAction =>
    to >= 0 && to < rows.length && to !== index ? { type: "move", index: to } : null
  switch (key) {
    case "ArrowDown":
      return move(index + 1)
    case "ArrowUp":
      return move(index - 1)
    case "Home":
      return move(0)
    case "End":
      return move(rows.length - 1)
    case "ArrowRight":
      if (row.expanded === false) return { type: "toggle", id: row.id, expanded: true }
      return row.expanded && rows[index + 1]?.parentKey === row.key ? move(index + 1) : null
    case "ArrowLeft":
      if (row.expanded) return { type: "toggle", id: row.id, expanded: false }
      return row.parentKey === null ? null : move(flat.indexByKey.get(row.parentKey)!)
    case "Enter":
    case " ":
      if (row.kind === "node") return { type: "select", id: row.id }
      if (row.kind === "more") return { type: "more", id: row.id }
      return row.kind === "error" ? { type: "retry", id: row.id } : null
    default:
      return null
  }
}

const INITIALS = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"]
const VOWELS = [..."ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"]
const FINALS = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"]
/** 두 번 눌러 만드는 낱자. */
const PAIRS: Record<string, string> = {
  ㅘ: "ㅗㅏ", ㅙ: "ㅗㅐ", ㅚ: "ㅗㅣ", ㅝ: "ㅜㅓ", ㅞ: "ㅜㅔ", ㅟ: "ㅜㅣ", ㅢ: "ㅡㅣ",
  ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ",
}

/** 글을 자판에서 누르는 낱자의 차례로 푼다. 한글이 아니면 소문자로 바꾼다. */
export function typeaheadKeys(text: string, limit = Infinity): string {
  let keys = ""
  for (const char of text.normalize("NFC")) {
    if (keys.length >= limit) break
    const code = char.codePointAt(0)! - 0xac00
    const parts =
      code >= 0 && code < 11172
        ? [INITIALS[Math.floor(code / 588)], VOWELS[Math.floor((code % 588) / 28)], FINALS[code % 28]]
        : [char.toLowerCase()]
    for (const part of parts) keys += PAIRS[part] ?? part
  }
  return keys
}

/** 이름이 친 글자로 시작하는 다음 줄. 없으면 -1. 같은 글자를 거듭 치면 그 글자로 시작하는 줄을 돈다. */
export function findTypeahead(
  flat: TreeViewFlat,
  nodes: ReadonlyMap<string, TreeViewNode>,
  activeIndex: number,
  buffer: string
): number {
  const typed = typeaheadKeys(buffer)
  if (typed === "") return -1
  const repeated = [...typed].every((char) => char === typed[0])
  const search = (query: string, from: number) => {
    for (let step = 0; step < flat.rows.length; step += 1) {
      const index = (from + step) % flat.rows.length
      const row = flat.rows[index]
      if (row.kind !== "node") continue
      if (typeaheadKeys(nodes.get(row.id)?.label ?? "", query.length).startsWith(query)) return index
    }
    return -1
  }
  if (typed.length === 1) return search(typed, activeIndex + 1)
  const exact = search(typed, activeIndex)
  return exact === -1 && repeated ? search(typed[0], activeIndex + 1) : exact
}

type RowProps = {
  row: TreeViewRow
  index: number
  node: TreeViewNode | undefined
  domId: string
  active: boolean
  selected: boolean
  labels: TreeViewLabels
  actions: React.ReactNode
}

/** 줄 하나. 이벤트는 모두 뿌리가 듣는다. */
const TreeViewRowView = React.memo(function TreeViewRowView({
  row,
  index,
  node,
  domId,
  active,
  selected,
  labels,
  actions,
}: RowProps) {
  const isNode = row.kind === "node"
  const description = isNode ? node?.description : undefined
  const badge = isNode ? node?.badge : undefined
  // 노드 id 의 : 는 domId 에서 %3A 가 되므로 이 붙임말은 다른 줄의 id 와 겹치지 않는다.
  const describedBy = [description && `${domId}:d`, badge && `${domId}:b`].filter(Boolean).join(" ")
  return (
    <div
      id={domId}
      role="treeitem"
      data-slot="tree-view-row"
      data-kind={row.kind}
      data-row-index={index}
      data-active={active ? "true" : undefined}
      data-dimmed={isNode && node?.dimmed ? "true" : undefined}
      aria-level={row.level}
      aria-posinset={row.posInSet}
      aria-setsize={row.setSize}
      aria-expanded={row.expanded}
      aria-selected={isNode ? selected : undefined}
      aria-busy={isNode && node?.status === "loading" ? true : undefined}
      aria-disabled={row.kind === "loading" || row.kind === "empty" ? true : undefined}
      aria-labelledby={`${domId}:l`}
      aria-describedby={describedBy || undefined}
      className={cn(
        "group/row absolute inset-x-0 flex h-(--tree-row) items-center gap-2 pe-2 text-sm text-foreground outline-ring -outline-offset-2 select-none",
        "hover:bg-accent aria-selected:bg-selected aria-selected:font-medium",
        "data-dimmed:not-aria-selected:not-hover:text-muted-foreground",
        "group-focus-visible/tree:data-active:outline-2 forced-colors:outline-[Highlight]",
        "forced-colors:aria-selected:border-s-4 forced-colors:aria-selected:border-[Highlight]"
      )}
      style={{
        top: `calc(var(--tree-row) * ${index})`,
        paddingInlineStart: `calc(var(--spacing) * ${(row.level - 1) * 4 + 1})`,
      }}
    >
      <span
        data-slot="tree-view-toggle"
        aria-hidden="true"
        className="grid h-full w-6 shrink-0 place-items-center pointer-coarse:w-control-touch"
      >
        {row.kind === "loading" || (isNode && node?.status === "loading") ? (
          <Spinner role={undefined} aria-label={undefined} />
        ) : row.expanded === undefined ? null : (
          <ChevronRightIcon
            className={cn("size-4 transition-transform duration-fast", row.expanded && "rotate-90")}
          />
        )}
      </span>
      {isNode ? (
        <>
          {node?.icon ? (
            <span
              data-slot="tree-view-icon"
              aria-hidden="true"
              className="flex shrink-0 items-center [&_svg:not([class*='size-'])]:size-4"
            >
              {node.icon}
            </span>
          ) : null}
          <span id={`${domId}:l`} className="min-w-0 truncate">
            {node?.label}
          </span>
          {description ? (
            <span
              id={`${domId}:d`}
              className="min-w-0 truncate text-xs text-muted-foreground group-hover/row:text-foreground group-aria-selected/row:text-foreground"
            >
              {description}
            </span>
          ) : null}
          <span className="ms-auto flex shrink-0 items-center gap-1">
            {badge ? (
              <span id={`${domId}:b`} className="flex items-center">
                {badge}
              </span>
            ) : null}
            {actions ? (
              <span data-slot="tree-view-actions" className="flex items-center gap-1">
                {actions}
              </span>
            ) : null}
          </span>
        </>
      ) : (
        <span
          id={`${domId}:l`}
          className={cn(
            "flex min-w-0 gap-2 text-muted-foreground group-hover/row:text-foreground",
            row.kind === "more" && "underline underline-offset-4"
          )}
        >
          {row.kind === "error" ? (
            <>
              <span className="truncate text-destructive">{labels.error}</span>{" "}
              <span className="shrink-0 text-foreground underline underline-offset-4">{labels.retry}</span>
            </>
          ) : (
            labels[row.kind as "more" | "loading" | "empty"]
          )}
        </span>
      )}
    </div>
  )
})

export function TreeView({
  label,
  nodes,
  rootIds,
  expanded,
  onExpandedChange,
  selected,
  onSelect,
  onLoadChildren,
  onLoadMore,
  renderActions,
  onMenuRequest,
  labels,
  className,
  ref,
}: TreeViewProps) {
  const baseId = React.useId()
  const pick = (key: keyof TreeViewLabels) => (labels?.[key]?.trim() ? labels[key] : DEFAULT_LABELS[key])
  const [more, loading, error, retry, empty] = [pick("more"), pick("loading"), pick("error"), pick("retry"), pick("empty")]
  const text = React.useMemo(() => ({ more, loading, error, retry, empty }), [more, loading, error, retry, empty])

  const flat = React.useMemo(() => flattenTree(nodes, rootIds, expanded), [nodes, rootIds, expanded])
  const { rows } = flat

  const [rowHeight, setRowHeight] = React.useState(0)
  const [viewportHeight, setViewportHeight] = React.useState(0)
  const [first, setFirst] = React.useState(0)
  const [hoverKey, setHoverKey] = React.useState<string | null>(null)
  const [active, setActive] = React.useState<TreeViewAnchor | null>(null)
  const resolved = resolveActive(flat, active)
  if (resolved !== active) setActive(resolved)
  const activeIndex =
    resolved?.index ?? (selected === null ? undefined : flat.indexByKey.get(nodeKey(selected))) ?? 0

  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const probeRef = React.useRef<HTMLDivElement>(null)
  /** 맨 위에 보이는 줄과 그 줄이 위로 잘린 만큼. 줄이 끼어들거나 줄 높이가 바뀌어도 제자리에 둔다. */
  const topRow = React.useRef({ key: rows[0].key, index: 0, cut: 0 })
  const measured = React.useRef(0)
  /** 가려진(display: none) 동안에는 높이도 스크롤 위치도 알 수 없다. */
  const concealed = React.useRef(false)
  /** 포커스가 있는 줄 끝 동작, 또는 거기서 연 메뉴 안의 요소. */
  const focusedAction = React.useRef<Element | null>(null)
  /** 창을 떠나며 포커스를 놓았다. 돌아올 때 스크롤을 옮기지 않는다. */
  const leftWindow = React.useRef(false)
  const requested = React.useRef<ReadonlySet<string>>(new Set())
  const typed = React.useRef({ buffer: "", timer: 0 })

  const setRoot = React.useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )

  /**
   * 줄 높이를 재고 맨 위 줄을 제자리에 둔 뒤, 보이는 창을 스크롤 위치에 맞춘다.
   * scroll 이벤트를 기다리면 멀리 옮겼을 때 빈 상자가 한 번 그려지므로 옮긴 쪽이 바로 부른다.
   */
  const syncTop = React.useCallback(
    (root: HTMLElement) => {
      // 조상이 커지며 열리는 중(Dialog · Popover)에도 맞도록 transform 을 뺀 높이를 잰다.
      const height = probeRef.current?.offsetHeight ?? 0
      if (height === 0 || root.clientHeight === 0) {
        concealed.current = true
        return
      }
      const { key, index, cut } = topRow.current
      const next = flat.indexByKey.get(key)
      const moved = next !== undefined && next !== index
      // 보통 스크롤에서는 스크롤 위치를 다시 쓰지 않는다. 쓰면 부드러운 스크롤이 끊길 수 있다.
      if (measured.current > 0 && (moved || concealed.current || height !== measured.current)) {
        root.scrollTop = anchoredScrollTop(
          { top: root.scrollTop, max: root.scrollHeight - root.clientHeight, lost: concealed.current },
          { index, next, cut },
          { before: measured.current, now: height }
        )
      }
      concealed.current = false
      measured.current = height
      const first = Math.min(Math.max(0, Math.floor(root.scrollTop / height)), flat.rows.length - 1)
      topRow.current = { key: flat.rows[first].key, index: first, cut: root.scrollTop - first * height }
      setFirst(first)
      setRowHeight(height)
      setViewportHeight(root.clientHeight)
    },
    [flat]
  )

  React.useLayoutEffect(() => {
    if (rootRef.current) syncTop(rootRef.current)
  }, [syncTop])

  const resize = React.useEffectEvent(() => {
    if (rootRef.current) syncTop(rootRef.current)
  })
  React.useEffect(() => {
    const [root, probe] = [rootRef.current, probeRef.current]
    if (!root || !probe) return
    const observer = new ResizeObserver(() => resize())
    observer.observe(root)
    observer.observe(probe)
    return () => observer.disconnect()
  }, [])

  // 포커스가 있던 동작이 줄과 함께 없어지면 포커스를 트리로 거둔다.
  React.useLayoutEffect(() => {
    if (focusedAction.current === null || focusedAction.current.isConnected) return
    focusedAction.current = null
    if (document.activeElement === document.body) rootRef.current?.focus({ preventScroll: true })
  })

  const load = React.useEffectEvent((id: string) => onLoadChildren(id))
  React.useEffect(() => {
    const { keep, call } = nextRequests(requested.current, nodes, flat.pending)
    requested.current = keep
    for (const id of call) load(id)
  }, [flat, nodes])

  React.useEffect(() => {
    const state = typed.current
    return () => window.clearTimeout(state.timer)
  }, [])

  function handleScroll(event: React.UIEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) syncTop(event.currentTarget)
  }

  function reveal(index: number) {
    const root = rootRef.current
    if (!root || rowHeight === 0) return
    root.scrollTop = revealScrollTop(index, rowHeight, root.scrollTop, root.clientHeight)
    syncTop(root)
  }

  function moveTo(index: number) {
    setActive(anchorAt(flat, index))
    reveal(index)
  }

  function run(action: TreeViewKeyAction) {
    if (action === null) return
    switch (action.type) {
      case "move":
        moveTo(action.index)
        break
      case "toggle":
        onExpandedChange(nextExpanded(expanded, action.id, action.expanded), {
          id: action.id,
          expanded: action.expanded,
        })
        break
      case "select":
        onSelect(action.id)
        break
      case "more":
        onLoadMore?.(action.id)
        break
      case "retry":
        if (nodes.get(action.id)?.children === undefined) {
          // 앱이 상태를 idle 로 되돌려도 다시 부르지 않게 적어 둔다.
          requested.current = new Set(requested.current).add(action.id)
          onLoadChildren(action.id)
        } else {
          onLoadMore?.(action.id)
        }
    }
  }

  /** 이벤트가 일어난 줄. 포털로 나간 메뉴의 이벤트는 null. */
  function rowAt(target: EventTarget): { index: number; element: HTMLElement; target: Element } | null {
    if (!(target instanceof Element) || !rootRef.current?.contains(target)) return null
    const element = target.closest<HTMLElement>("[data-row-index]")
    const index = Number(element?.dataset.rowIndex)
    return element && rows[index] ? { index, element, target } : null
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    // 포인터가 올라간 다른 줄의 동작으로 가지 않게 거둔다. 포인터가 떠나면 없어질 단추다.
    if (event.key === "Tab") setHoverKey(null)
    // 줄 끝 동작과 거기서 연 메뉴의 키는 그쪽 것이다.
    if (event.target !== event.currentTarget) return
    const row = rows[activeIndex]
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      const element = document.getElementById(domIdOf(row))
      if (row.kind !== "node" || !onMenuRequest || !element) return
      event.preventDefault()
      reveal(activeIndex)
      const box = element.getBoundingClientRect()
      onMenuRequest(row.id, {
        point: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
        source: "keyboard",
      })
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing || event.key === "Process") return
    if (event.key === "Tab") {
      if (event.shiftKey) return
      reveal(activeIndex)
      const action = document
        .getElementById(domIdOf(row))
        ?.querySelector<HTMLElement>('[data-slot="tree-view-actions"] :is(button, a[href]):not(:disabled)')
      if (!action) return
      event.preventDefault()
      action.focus()
      return
    }
    const typing = typed.current
    if (ACTION_KEYS.has(event.key) && !(event.key === " " && typing.buffer !== "")) {
      event.preventDefault()
      reveal(activeIndex)
      run(keyAction(flat, activeIndex, event.key))
      return
    }
    if ([...event.key].length !== 1) return
    event.preventDefault()
    window.clearTimeout(typing.timer)
    typing.buffer += event.key
    typing.timer = window.setTimeout(() => {
      typing.buffer = ""
    }, TYPEAHEAD_RESET_MS)
    const found = findTypeahead(flat, nodes, activeIndex, typing.buffer)
    if (found !== -1) moveTo(found)
  }

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    const hit = rowAt(event.target)
    if (!hit || hit.target.closest('[data-slot="tree-view-actions"]')) return
    const row = rows[hit.index]
    setActive(anchorAt(flat, hit.index))
    if (row.expanded !== undefined && hit.target.closest('[data-slot="tree-view-toggle"]')) {
      run({ type: "toggle", id: row.id, expanded: !row.expanded })
    } else {
      run(keyAction(flat, hit.index, "Enter"))
    }
  }

  function handleContextMenu(event: React.MouseEvent<HTMLDivElement>) {
    const hit = rowAt(event.target)
    if (!hit || rows[hit.index].kind !== "node" || !onMenuRequest) return
    event.preventDefault()
    setActive(anchorAt(flat, hit.index))
    onMenuRequest(rows[hit.index].id, { point: { x: event.clientX, y: event.clientY }, source: "pointer" })
  }

  const domIdOf = (row: TreeViewRow) => `${baseId}-${encodeURIComponent(row.key)}`
  const { start, end } = windowRange(first, visibleCount(viewportHeight, rowHeight), rows.length)
  const drawn = new Set<number>()
  for (let index = start; index < end; index += 1) drawn.add(index)
  drawn.add(activeIndex)
  const hoverIndex = hoverKey === null ? undefined : flat.indexByKey.get(hoverKey)
  if (hoverIndex !== undefined) drawn.add(hoverIndex)

  return (
    <div
      ref={setRoot}
      data-slot="tree-view"
      role="tree"
      aria-label={label}
      tabIndex={0}
      aria-activedescendant={domIdOf(rows[activeIndex])}
      className={cn(
        "group/tree relative max-h-dvh overflow-x-hidden overflow-y-auto overscroll-contain outline-none [overflow-anchor:none] [--tree-row:var(--control-default)] pointer-coarse:[--tree-row:var(--control-touch)]",
        className
      )}
      onScroll={handleScroll}
      onKeyDown={handleKeyDown}
      onFocus={(event) => {
        const own = event.target === event.currentTarget
        focusedAction.current = own ? null : event.target
        if (active === null) setActive(anchorAt(flat, activeIndex))
        // 활성 줄이 화면 밖이면 포커스 표시도 보이지 않는다.
        if (own && !leftWindow.current && event.target.matches(":focus-visible")) reveal(activeIndex)
        leftWindow.current = false
      }}
      onBlur={(event) => {
        focusedAction.current = null
        leftWindow.current = document.activeElement === event.target
      }}
      onPointerDown={(event) => {
        // 터치는 누르는 순간 동작을 그리면 손을 뗄 때 그 동작이 눌린다. click 에서 활성으로 한다.
        if (event.pointerType === "touch") return
        const hit = rowAt(event.target)
        if (hit) setActive(anchorAt(flat, hit.index))
      }}
      onPointerOver={(event) => {
        if (event.pointerType === "touch") return
        const hit = rowAt(event.target)
        if (hit) setHoverKey(rows[hit.index].key)
      }}
      onPointerLeave={() => setHoverKey(null)}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
    >
      <div
        ref={probeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute top-0 left-0 h-(--tree-row) w-0"
      />
      <div
        role="presentation"
        data-slot="tree-view-rows"
        className="relative"
        style={{ height: `calc(var(--tree-row) * ${rows.length})` }}
      >
        {[...drawn]
          .sort((a, b) => a - b)
          .map((index) => {
            const row = rows[index]
            const node = nodes.get(row.id)
            const reached = (resolved !== null && index === activeIndex) || index === hoverIndex
            return (
              <TreeViewRowView
                key={row.key}
                row={row}
                index={index}
                node={node}
                domId={domIdOf(row)}
                active={index === activeIndex}
                selected={row.kind === "node" && row.id === selected}
                labels={text}
                actions={reached && row.kind === "node" && node ? renderActions?.(row.id, node) : null}
              />
            )
          })}
      </div>
    </div>
  )
}
