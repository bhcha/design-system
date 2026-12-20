"use client"

/**
 * HelpOverlay — 화면에 보이는 여러 대상 옆에 번호 표식을 붙이고, 같은 번호의 이름 · 설명 목록을
 * 모달 패널로 보여 주는 도움말. 열림과 항목은 앱이 준다.
 * 한 단계씩 따라 하는 안내는 `GuidedTour` 다. 투어를 다시 여는 일은 앱이 `onRestartTour` 에서 한다.
 * 닫을 때도 마운트된 채 두고 `open` 으로 제어한다.
 *
 * 해부도
 *   HelpOverlay(Dialog 포털 → 배경 · 패널(dialog) · 표식 층)
 *     패널 = 제목 / 안내 한 줄 / 목록(번호 원 · 이름 · 설명 · 지금 화면에 없음) / 투어 다시 보기 · 닫기
 *     표식 층 = 윤곽 · 이음선 · 번호 표식
 *
 * 토큰
 *   패널 bg-popover · rounded-container · ring-border · shadow-dialog. 배경 bg-overlay.
 *   번호 bg-primary · text-primary-foreground · ring-background, 화면에 없는 번호 ring-border · text-charcoal.
 *   짚인 줄 bg-muted, 윤곽 · 이음선 primary. 버튼 Button outline sm · default sm. 포커스 ui-focus. 새 토큰 없음.
 *
 * 상태
 *   닫힘(DOM 없음) / 열림 / 항목 있음(붙음 · 밀림 + 이음선 · 강제) / 항목 없음(표식 없음 + 빈 원 + 안내 글자) /
 *   짚임(줄 · 표식 · 윤곽) / 낮은 창(목록 안쪽 스크롤)
 *
 * 키보드·ARIA
 *   Base UI Dialog(모달) — 포커스 가둠, Escape · 바깥 누름으로 닫힘, `finalFocus` 로 복귀. 열리면 목록 영역으로 포커스.
 *   ↑ ↓ Home End 로 줄을 짚는다(aria-current). 목록은 ol[role=list], 줄마다 번호 글자가 읽힌다. 표식 층은 aria-hidden.
 *
 * 수용 기준
 *   - 번호는 배열 순서고, 대상이 사라져도 다른 항목의 번호가 바뀌지 않는다.
 *   - 숨김 · 크기 0 · 완전히 잘림 · 화면 밖인 대상은 표식이 없고 목록에 "지금 화면에 없음" 이 붙는다.
 *   - 표식끼리, 표식과 패널이 겹치지 않는다(data-overlaps="0"). 표식은 뷰포트 안에 있다.
 *   - 대상이 움직이거나 창 크기가 바뀌면 다음 프레임에 표식이 따라간다.
 *   - 낮은 창에서도 닫기 버튼이 화면 안에 있다.
 *   - 투어 다시 보기는 도움말이 닫힌 뒤에 `onRestartTour` 를 부른다.
 *   - 색 · 곡률은 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useDensity } from "@/components/ui/density"
import { useThemeScope } from "@/components/ui/theme-scope"

/** 뷰포트 기준 CSS px(getBoundingClientRect 와 같은 좌표계). */
type HelpOverlayRect = { x: number; y: number; width: number; height: number }

type HelpOverlayItem = {
  /** 한 배열 안에서 유일하다. 목록 줄 · 표식의 data-item 으로 나간다. */
  id: string
  /** 이름. 예: "프로젝트 목록" */
  name: string
  /** 설명 한 줄. 예: "다른 프로젝트 열기" */
  description: string
  /** 가리킬 요소. ref 또는 getter. getter 는 열린 동안 프레임마다 불린다. */
  target: React.RefObject<Element | null> | (() => Element | null)
}

type HelpOverlayAnchor =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "top"
  | "bottom"
  | "left"
  | "right"

type HelpOverlayBadge = {
  id: string
  /** 표식 중심(뷰포트 좌표). */
  x: number
  y: number
  anchor: HelpOverlayAnchor
  /** 0 이면 대상에 붙어 있다. 1 이상이면 그만큼 밀려났고 이음선이 있다. */
  shift: number
  /** 밀려난 표식의 이음선이 닿는 대상 쪽 점. shift 가 0 이면 null. */
  leaderTo: { x: number; y: number } | null
  /** 겹치지 않는 자리를 못 찾아 첫 자리에 그대로 놓았다. */
  forced: boolean
}

type HelpOverlayLabels = {
  title: string
  description: string
  /** 목록 영역의 이름. */
  list: string
  absent: string
  restartTour: string
  close: string
}

const DEFAULT_LABELS: HelpOverlayLabels = {
  title: "도움말",
  description: "화면의 번호와 아래 목록의 번호가 같습니다.",
  list: "번호별 설명",
  absent: "지금 화면에 없음",
  restartTour: "투어 다시 보기",
  close: "닫기",
}

type Size = { width: number; height: number }

/** rect 를 clips 전부와 교차시킨다. 남은 폭이나 높이가 1 미만이면 null. */
function clipHelpRect(
  rect: HelpOverlayRect,
  clips: readonly HelpOverlayRect[]
): HelpOverlayRect | null {
  let left = rect.x
  let top = rect.y
  let right = rect.x + rect.width
  let bottom = rect.y + rect.height
  for (const clip of clips) {
    left = Math.max(left, clip.x)
    top = Math.max(top, clip.y)
    right = Math.min(right, clip.x + clip.width)
    bottom = Math.min(bottom, clip.y + clip.height)
  }
  if (right - left < 1 || bottom - top < 1) return null
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function clamp(value: number, min: number, max: number) {
  // 상한이 하한보다 작으면 하한에 붙인다.
  return Math.max(min, Math.min(value, Math.max(min, max)))
}

function overlapArea(a: HelpOverlayRect, b: HelpOverlayRect) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return width > 0 && height > 0 ? width * height : 0
}

type HelpPanelPlacement = "bottom" | "bottom-end" | "bottom-start" | "top-end" | "top-start" | "top"

const PANEL_ORDER: readonly HelpPanelPlacement[] = [
  "bottom",
  "bottom-end",
  "bottom-start",
  "top-end",
  "top-start",
  "top",
]

/**
 * 패널의 왼쪽 위와 고른 자리. 화면 가장자리 여섯 자리 중 대상을 가장 덜 가리는 곳
 * (대상마다 가려진 넓이 ÷ 대상 넓이의 합이 최소, 같으면 순서가 앞선 곳)을 고른다.
 */
function placeHelpPanel({
  targets,
  viewport,
  size,
  margin = 16,
}: {
  targets: readonly HelpOverlayRect[]
  viewport: Size
  size: Size
  margin?: number
}): { x: number; y: number; placement: HelpPanelPlacement } {
  const start = margin
  const center = (viewport.width - size.width) / 2
  const end = viewport.width - margin - size.width
  const top = margin
  const bottom = viewport.height - margin - size.height
  const raw: Record<HelpPanelPlacement, { x: number; y: number }> = {
    bottom: { x: center, y: bottom },
    "bottom-end": { x: end, y: bottom },
    "bottom-start": { x: start, y: bottom },
    "top-end": { x: end, y: top },
    "top-start": { x: start, y: top },
    top: { x: center, y: top },
  }

  let best: { x: number; y: number; placement: HelpPanelPlacement } | null = null
  let bestCost = Infinity
  for (const placement of PANEL_ORDER) {
    const x = clamp(raw[placement].x, margin, viewport.width - margin - size.width)
    const y = clamp(raw[placement].y, margin, viewport.height - margin - size.height)
    const panel = { x, y, width: size.width, height: size.height }
    let cost = 0
    for (const target of targets) {
      const area = target.width * target.height
      if (area > 0) cost += overlapArea(panel, target) / area
    }
    if (cost < bestCost) {
      bestCost = cost
      best = { x, y, placement }
    }
  }
  return best!
}

const ANCHORS: readonly HelpOverlayAnchor[] = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "top",
  "bottom",
  "left",
  "right",
]

function anchorPoint(anchor: HelpOverlayAnchor, t: HelpOverlayRect) {
  const right = t.x + t.width
  const bottom = t.y + t.height
  const middleX = t.x + t.width / 2
  const middleY = t.y + t.height / 2
  switch (anchor) {
    case "top-left":
      return { x: t.x, y: t.y }
    case "top-right":
      return { x: right, y: t.y }
    case "bottom-left":
      return { x: t.x, y: bottom }
    case "bottom-right":
      return { x: right, y: bottom }
    case "top":
      return { x: middleX, y: t.y }
    case "bottom":
      return { x: middleX, y: bottom }
    case "left":
      return { x: t.x, y: middleY }
    case "right":
      return { x: right, y: middleY }
  }
}

/** 밀어내는 방향(단위 벡터). top-* · top 은 위, bottom-* · bottom 은 아래, left 는 왼쪽, right 는 오른쪽. */
function shiftDirection(anchor: HelpOverlayAnchor) {
  if (anchor === "left") return { x: -1, y: 0 }
  if (anchor === "right") return { x: 1, y: 0 }
  if (anchor.startsWith("top")) return { x: 0, y: -1 }
  return { x: 0, y: 1 }
}

function contains(outer: HelpOverlayRect, inner: HelpOverlayRect) {
  return (
    outer.x <= inner.x &&
    outer.y <= inner.y &&
    outer.x + outer.width >= inner.x + inner.width &&
    outer.y + outer.height >= inner.y + inner.height
  )
}

/**
 * 표식의 중심 좌표. 대상을 순서대로 하나씩, 모서리 · 변 여덟 자리를 정해진 순서로 시도해
 * 겹치지 않는 첫 자리에 놓는다. 다 막히면 바깥으로 한 칸씩 밀고(이음선), 그래도 없으면 첫 자리에 강제로 놓는다.
 * 같은 입력이면 늘 같은 결과다.
 */
function placeHelpBadges({
  targets,
  viewport,
  size,
  obstacles = [],
  gap = 4,
  padding = 4,
  maxShift = 6,
}: {
  targets: readonly { id: string; rect: HelpOverlayRect }[]
  viewport: Size
  size: Size
  obstacles?: readonly HelpOverlayRect[]
  gap?: number
  padding?: number
  maxShift?: number
}): HelpOverlayBadge[] {
  const w = size.width
  const h = size.height
  const placed: { x: number; y: number }[] = []
  const result: HelpOverlayBadge[] = []

  targets.forEach((target, index) => {
    const t = target.rect

    const accepts = (x: number, y: number) => {
      for (const other of placed) {
        if (Math.abs(other.x - x) < w + gap && Math.abs(other.y - y) < h + gap) return false
      }
      const box = { x: x - w / 2 - gap, y: y - h / 2 - gap, width: w + 2 * gap, height: h + 2 * gap }
      for (const obstacle of obstacles) {
        if (overlapArea(box, obstacle) > 0) return false
      }
      for (let j = 0; j < targets.length; j += 1) {
        if (j === index) continue
        const o = targets[j].rect
        if (contains(o, t)) continue
        if (x > o.x && x < o.x + o.width && y > o.y && y < o.y + o.height) return false
      }
      return true
    }

    const clampPoint = (p: { x: number; y: number }) => ({
      x: clamp(p.x, padding + w / 2, viewport.width - padding - w / 2),
      y: clamp(p.y, padding + h / 2, viewport.height - padding - h / 2),
    })

    const inViewport = (p: { x: number; y: number }) =>
      p.x - w / 2 >= padding &&
      p.x + w / 2 <= viewport.width - padding &&
      p.y - h / 2 >= padding &&
      p.y + h / 2 <= viewport.height - padding

    let chosen: HelpOverlayBadge | null = null

    for (const anchor of ANCHORS) {
      const p = clampPoint(anchorPoint(anchor, t))
      if (accepts(p.x, p.y)) {
        chosen = { id: target.id, x: p.x, y: p.y, anchor, shift: 0, leaderTo: null, forced: false }
        break
      }
    }

    for (let k = 1; !chosen && k <= maxShift; k += 1) {
      for (const anchor of ANCHORS) {
        const base = anchorPoint(anchor, t)
        const d = shiftDirection(anchor)
        const p = { x: base.x + d.x * k * (w + gap), y: base.y + d.y * k * (h + gap) }
        if (!inViewport(p) || !accepts(p.x, p.y)) continue
        chosen = { id: target.id, x: p.x, y: p.y, anchor, shift: k, leaderTo: base, forced: false }
        break
      }
    }

    if (!chosen) {
      const p = clampPoint(anchorPoint("top-left", t))
      chosen = { id: target.id, x: p.x, y: p.y, anchor: "top-left", shift: 0, leaderTo: null, forced: true }
    }

    placed.push({ x: chosen.x, y: chosen.y })
    result.push(chosen)
  })

  return result
}

function rectOf(element: Element): HelpOverlayRect {
  const r = element.getBoundingClientRect()
  return { x: r.x, y: r.y, width: r.width, height: r.height }
}

/** 대상의 보이는 사각형. 숨김 · 크기 0 · 잘림 · 화면 밖이면 null(없음). */
function measureHelpTarget(element: Element | null): HelpOverlayRect | null {
  if (!element || !element.isConnected) return null
  if (
    typeof element.checkVisibility === "function" &&
    !element.checkVisibility({
      visibilityProperty: true,
      opacityProperty: true,
      contentVisibilityAuto: true,
    })
  ) {
    return null
  }
  if (element.getClientRects().length === 0) return null
  const style = getComputedStyle(element)
  if (style.visibility !== "visible") return null
  const rect = rectOf(element)
  if (rect.width <= 0 || rect.height <= 0) return null

  const clips: HelpOverlayRect[] = [
    {
      x: 0,
      y: 0,
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    },
  ]
  if (style.opacity === "0") return null
  let escape = style.position
  let clipping = true
  for (
    let ancestor = element.parentElement;
    ancestor && ancestor !== document.documentElement;
    ancestor = ancestor.parentElement
  ) {
    const ancestorStyle = getComputedStyle(ancestor)
    if (ancestorStyle.opacity === "0") return null
    if (!clipping) continue
    if (escape === "fixed") {
      clipping = false
      continue
    }
    if (escape === "absolute" && ancestorStyle.position === "static") continue
    if (ancestorStyle.overflowX !== "visible" || ancestorStyle.overflowY !== "visible") {
      clips.push(rectOf(ancestor))
    }
    escape = ancestorStyle.position
  }
  return clipHelpRect(rect, clips)
}

function resolveElement(target: HelpOverlayItem["target"]) {
  return typeof target === "function" ? target() : target.current
}

type HelpOverlayProps = {
  /** 열림. 닫을 때도 컴포넌트는 마운트된 채 둔다. */
  open: boolean
  /** 닫기 · Escape · 바깥 누름 · 투어 다시 보기에서 false 로 불린다. */
  onOpenChange: (open: boolean) => void
  /** 번호는 순서대로 1부터. */
  items: readonly HelpOverlayItem[]
  /** 주면 `투어 다시 보기` 버튼이 생긴다. 도움말이 완전히 닫힌 뒤 불린다. */
  onRestartTour?: () => void
  /** 닫힐 때 포커스를 돌려줄 요소(연 버튼). 없으면 Base UI 기본(직전 포커스 요소). */
  finalFocus?: React.RefObject<HTMLElement | null>
  labels?: Partial<HelpOverlayLabels>
  /** 패널에 더한다. */
  className?: string
}

function HelpOverlay({
  open,
  onOpenChange,
  items,
  onRestartTour,
  finalFocus,
  labels: labelOverrides,
  className,
}: HelpOverlayProps) {
  const density = useDensity()
  const theme = useThemeScope()
  // 투어 다시 보기로 닫는 중이라는 표시. 닫힘 완료(onOpenChangeComplete)가 포커스 복귀(finalFocus 함수)보다
  // 먼저 불리므로 완료 때 지우지 않는다 — 다음에 열릴 때나 다른 길로 닫힐 때 지운다.
  const restartRef = React.useRef(false)
  const labels = { ...DEFAULT_LABELS, ...labelOverrides }

  React.useLayoutEffect(() => {
    if (open) restartRef.current = false
  }, [open])

  return (
    <DialogPrimitive.Root
      open={open}
      modal
      onOpenChange={(next) => {
        restartRef.current = false
        onOpenChange(next)
      }}
      onOpenChangeComplete={(next) => {
        if (!next && restartRef.current) onRestartTour?.()
      }}
    >
      <DialogPrimitive.Portal data-slot="help-overlay-portal" data-ui-density={density} data-ui-theme={theme}>
        <HelpOverlayContent
          items={items}
          labels={labels}
          className={className}
          restartRef={restartRef}
          finalFocus={finalFocus}
          onRestart={
            onRestartTour
              ? () => {
                  restartRef.current = true
                  onOpenChange(false)
                }
              : undefined
          }
        />
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

type Layout = {
  panel: { left: number; top: number; placement: HelpPanelPlacement }
  rects: (HelpOverlayRect | null)[]
  badges: HelpOverlayBadge[]
}

function roundRect(rect: HelpOverlayRect | null) {
  return rect
    ? `${Math.round(rect.x)},${Math.round(rect.y)},${Math.round(rect.width)},${Math.round(rect.height)}`
    : "-"
}

/** 반올림한 값으로 비교하는 열쇠. 같으면 상태를 바꾸지 않는다. */
function layoutKey(layout: Layout) {
  return [
    `${layout.panel.left},${layout.panel.top},${layout.panel.placement}`,
    layout.rects.map(roundRect).join(";"),
    layout.badges
      .map(
        (b) =>
          `${b.id}:${Math.round(b.x)},${Math.round(b.y)},${b.anchor},${b.shift},${b.forced},${
            b.leaderTo ? `${Math.round(b.leaderTo.x)},${Math.round(b.leaderTo.y)}` : "-"
          }`
      )
      .join(";"),
  ].join("|")
}

const MODIFIED = (event: React.KeyboardEvent) =>
  event.altKey || event.ctrlKey || event.metaKey || event.shiftKey

function HelpOverlayContent({
  items,
  labels,
  className,
  restartRef,
  finalFocus,
  onRestart,
}: {
  items: readonly HelpOverlayItem[]
  labels: HelpOverlayLabels
  className?: string
  restartRef: React.RefObject<boolean>
  finalFocus?: React.RefObject<HTMLElement | null>
  onRestart?: () => void
}) {
  const popupRef = React.useRef<HTMLDivElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  const probeRef = React.useRef<HTMLSpanElement>(null)
  const [layout, setLayout] = React.useState<{ key: string; value: Layout } | null>(null)
  const [activeId, setActiveId] = React.useState<string | null>(null)

  const measure = React.useEffectEvent(() => {
    const popup = popupRef.current
    if (!popup) return
    const viewport = {
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    }
    const rects = items.map((item) => measureHelpTarget(resolveElement(item.target)))
    const present = items.flatMap((item, i) => {
      const rect = rects[i]
      return rect ? [{ id: item.id, rect }] : []
    })
    const panelBox = popup.getBoundingClientRect()
    const panelSize = { width: panelBox.width, height: panelBox.height }
    const placed = placeHelpPanel({ targets: present.map((p) => p.rect), viewport, size: panelSize })
    const probe = probeRef.current?.getBoundingClientRect()
    const badgeSize =
      probe && probe.width > 0 ? { width: probe.width, height: probe.height } : { width: 24, height: 24 }
    const panel = { left: Math.round(placed.x), top: Math.round(placed.y), placement: placed.placement }
    const badges = placeHelpBadges({
      targets: present,
      viewport,
      size: badgeSize,
      obstacles: [{ x: panel.left, y: panel.top, ...panelSize }],
    })
    const value: Layout = { panel, rects, badges }
    const key = layoutKey(value)
    setLayout((prev) => (prev?.key === key ? prev : { key, value }))
  })

  // 매 커밋마다 한 번. 값이 같으면 상태를 바꾸지 않아 멈춘다.
  React.useLayoutEffect(() => {
    measure()
  })

  // 열린 동안 프레임마다 — 창 크기 · 대상 이동 · 크기 · 등장과 사라짐을 한 가지 방법으로 따라간다.
  React.useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      measure()
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const current = layout?.value ?? null
  const badgeById = new Map((current?.badges ?? []).map((badge) => [badge.id, badge]))
  const indexById = new Map(items.map((item, i) => [item.id, i]))
  const forcedCount = current?.badges.filter((badge) => badge.forced).length ?? 0
  const activeIndex = activeId === null ? -1 : (indexById.get(activeId) ?? -1)
  const activeRect = activeIndex >= 0 ? (current?.rects[activeIndex] ?? null) : null

  function pick(index: number) {
    const item = items[index]
    if (!item) return
    setActiveId(item.id)
    listRef.current
      ?.querySelector(`[data-slot="help-overlay-item"][data-index="${index}"]`)
      ?.scrollIntoView({ block: "nearest" })
  }

  function onListKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (MODIFIED(event) || items.length === 0) return
    const last = items.length - 1
    let next: number
    switch (event.key) {
      case "ArrowDown":
        next = activeIndex < 0 ? 0 : Math.min(activeIndex + 1, last)
        break
      case "ArrowUp":
        next = activeIndex < 0 ? last : Math.max(activeIndex - 1, 0)
        break
      case "Home":
        next = 0
        break
      case "End":
        next = last
        break
      default:
        return
    }
    event.preventDefault()
    pick(next)
  }

  return (
    <>
      <DialogPrimitive.Backdrop data-slot="help-overlay-backdrop" className="fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Popup
        ref={popupRef}
        data-slot="help-overlay"
        data-placement={current?.panel.placement}
        data-overlaps={forcedCount}
        initialFocus={listRef}
        finalFocus={() => (restartRef.current ? false : (finalFocus?.current ?? true))}
        className={cn(
          "fixed z-50 flex w-80 max-w-[calc(100%-var(--spacing)*8)] max-h-[calc(100dvh-var(--spacing)*8)] flex-col gap-3 rounded-container bg-popover p-4 text-sm text-popover-foreground ring-1 ring-border shadow-dialog outline-none",
          className
        )}
        style={{ left: current?.panel.left ?? 0, top: current?.panel.top ?? 0 }}
      >
        <DialogPrimitive.Title data-slot="help-overlay-title" className="shrink-0 font-medium">
          {labels.title}
        </DialogPrimitive.Title>
        <DialogPrimitive.Description
          data-slot="help-overlay-description"
          className="shrink-0 text-muted-foreground"
        >
          {labels.description}
        </DialogPrimitive.Description>
        <div
          ref={listRef}
          role="group"
          aria-label={labels.list}
          tabIndex={0}
          data-slot="help-overlay-list"
          className="-m-focus-clearance max-h-80 min-h-0 flex-1 overflow-y-auto overscroll-contain p-focus-clearance ui-focus"
          onKeyDown={onListKeyDown}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActiveId(null)
          }}
        >
          <ol role="list" className="flex flex-col gap-1" onPointerLeave={() => setActiveId(null)}>
            {items.map((item, i) => {
              const n = i + 1
              const present = current ? current.rects[i] !== null : true
              const active = item.id === activeId
              return (
                <li
                  key={item.id}
                  data-slot="help-overlay-item"
                  data-item={item.id}
                  data-index={i}
                  data-present={present ? "true" : "false"}
                  data-active={active ? "" : undefined}
                  aria-current={active ? "true" : undefined}
                  className="flex items-start gap-2 rounded-inner p-1 data-[active]:bg-muted"
                  onPointerEnter={() => setActiveId(item.id)}
                >
                  <span
                    aria-hidden="true"
                    data-slot="help-overlay-number"
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                      present
                        ? "bg-primary text-primary-foreground"
                        : "bg-transparent text-charcoal ring-1 ring-border"
                    )}
                  >
                    {n}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="sr-only">{`${n}. `}</span>
                    <span className="font-medium">{item.name}</span>{" "}
                    <span className="text-muted-foreground">{item.description}</span>
                    {present ? null : (
                      <>
                        {" "}
                        <span data-slot="help-overlay-absent" className="text-xs text-charcoal">
                          {labels.absent}
                        </span>
                      </>
                    )}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
        <div className="flex shrink-0 justify-end gap-2">
          {onRestart ? (
            <Button variant="outline" size="sm" data-slot="help-overlay-restart" onClick={onRestart}>
              {labels.restartTour}
            </Button>
          ) : null}
          <DialogPrimitive.Close render={<Button size="sm" data-slot="help-overlay-close" />}>
            {labels.close}
          </DialogPrimitive.Close>
        </div>
      </DialogPrimitive.Popup>
      <div aria-hidden="true" data-slot="help-overlay-marks" className="pointer-events-none fixed inset-0 z-50">
        <span ref={probeRef} data-slot="help-overlay-probe" className="invisible absolute size-6" />
        {activeRect ? (
          <div
            data-slot="help-overlay-outline"
            className="absolute rounded-inner ring-2 ring-primary"
            style={{
              left: Math.round(activeRect.x),
              top: Math.round(activeRect.y),
              width: Math.round(activeRect.width),
              height: Math.round(activeRect.height),
            }}
          />
        ) : null}
        {(current?.badges ?? []).map((badge) => {
          if (!badge.leaderTo) return null
          const x = Math.round(badge.x)
          const y = Math.round(badge.y)
          const tx = Math.round(badge.leaderTo.x)
          const ty = Math.round(badge.leaderTo.y)
          const vertical = x === tx
          return (
            <div
              key={`leader-${badge.id}`}
              data-slot="help-overlay-leader"
              data-item={badge.id}
              className={cn("absolute bg-primary", vertical ? "w-px" : "h-px")}
              style={
                vertical
                  ? { left: x, top: Math.min(y, ty), height: Math.abs(ty - y) }
                  : { left: Math.min(x, tx), top: y, width: Math.abs(tx - x) }
              }
            />
          )
        })}
        {items.map((item, i) => {
          const badge = badgeById.get(item.id)
          if (!badge) return null
          return (
            <span
              key={item.id}
              data-slot="help-overlay-badge"
              data-item={item.id}
              data-anchor={badge.anchor}
              data-shift={badge.shift}
              data-forced={badge.forced ? "" : undefined}
              data-active={item.id === activeId ? "" : undefined}
              className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums ring-2 ring-background data-[active]:bg-background data-[active]:text-foreground data-[active]:ring-primary"
              style={{ left: Math.round(badge.x), top: Math.round(badge.y) }}
            >
              {i + 1}
            </span>
          )
        })}
      </div>
    </>
  )
}

export { HelpOverlay, placeHelpBadges, placeHelpPanel, clipHelpRect }
export type {
  HelpOverlayItem,
  HelpOverlayRect,
  HelpOverlayBadge,
  HelpOverlayAnchor,
  HelpOverlayLabels,
}
