"use client"

/**
 * GuidedTour — 실제 화면 위에서 단계마다 대상을 강조하고 옆에 안내 카드를 띄우는 투어.
 * 어두운 층은 누름을 받지 않아 강조된 대상(과 그 밖의 화면)을 그대로 조작할 수 있다.
 * 열림 · 현재 단계 · 수행 여부(`completed`)는 앱이 준다. 실제 조작을 알아채는 일, 투어를 언제 다시 띄울지,
 * 대상 밖 조작을 막을지는 앱이 정한다. JSX 는 캔버스 요소 밖(형제)에 둔다 — 카드는 document.body 로 포털된다.
 *
 * 해부도
 *   GuidedTour(포털 → 어두운 띠 넷(위 · 오른쪽 · 아래 · 왼쪽) · 강조 선(앱 톤에서만 보인다) · 카드(dialog) · status)
 *     카드 = 진행 · 건너뛰기 / 제목 / 설명 / content(준 단계만) / 할 일(action 단계) / 대상 없음 안내 / 이전 · 다음(마지막은 완료)
 *
 * 토큰
 *   카드 bg-popover · rounded-container · ring-border · shadow-popover(팝오버와 같은 떠 있는 면).
 *   어두운 층 bg-overlay. 버튼 Button ghost xs · outline sm · default sm, 비활성 bg-muted · text-mute.
 *   완료 줄 text-status-ok. 포커스 ui-focus. 새 토큰 없음.
 *   앱 톤(적용 차이 22) — 카드 rounded-2xl(18px) · 폭 w-86. 진행 text-muted-foreground, 제목 text-base semibold, 설명 · 할 일 text-xs.
 *   할 일 상자 · 이전 버튼 bg-secondary. 완료 줄은 색이 아니라 체크 표시와 sr-only 글로 알린다.
 *   이전 · 다음은 오른쪽에 모은다(DOM 과 Tab 순서는 같다).
 *
 * 상태
 *   닫힘(DOM 없음) / 단계(설명 · 할 일 · 완료) / 대상 찾음(오른쪽 · 왼쪽 · 아래 · 위, 가장자리에서 밀림) /
 *   대상 없음(화면 전체가 어둡고 카드는 가운데) / 버튼 비활성(첫 단계의 이전, 완료 전 action 단계의 다음)
 *
 * 키보드·ARIA
 *   role=dialog · aria-modal=false · 제목과 설명으로 이름 · aria-keyshortcuts="F6". 열리면 카드로 포커스.
 *   F6 으로 카드 ↔ 대상(대상이 Tab 정지점이면 대상, 아니면 대상 안의 첫 Tab 정지점)을 오간다.
 *   카드 안에서 Escape 로 끝내고 `finalFocus` 로 돌아간다. 대상 안의 Escape 는 투어를 끝내지 않는다.
 *   비활성 버튼은 aria-disabled="true" 로 포커스는 받고 실행되지 않는다.
 *   단계 전환 · 완료는 role=status 한 곳이 알린다(열릴 때는 비어 있다). 포커스를 가두지 않는다.
 *
 * 수용 기준
 *   - 어두운 띠는 누름을 받지 않는다. 대상 안팎의 클릭 · 우클릭이 원래 요소에 닿는다.
 *   - 띠 넷과 구멍이 뷰포트를 틈 없이 덮고, 구멍은 대상 사각형 + `spotlightPadding` 이다.
 *   - 대상이 움직이거나 창 크기가 바뀌면 다음 프레임에 띠와 카드가 따라간다. 카드는 뷰포트 안에 있다.
 *   - action 단계는 `completed` 가 참이 될 때까지 다음이 실행되지 않는다. 건너뛰기 · Escape 는 늘 된다.
 *   - 대상이 없어도 카드와 버튼이 남는다.
 *   - 색 · 곡률은 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { createPortal } from "react-dom"
import { CheckIcon, SquareIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useDensity } from "@/components/ui/density"
import { useThemeScope } from "@/components/ui/theme-scope"

/** 뷰포트 기준 CSS px(getBoundingClientRect 와 같은 좌표계). */
type GuidedTourRect = { x: number; y: number; width: number; height: number }
type GuidedTourSide = "right" | "left" | "bottom" | "top"

type GuidedTourStepBase = {
  /** 단계 이름. 한 배열 안에서 유일하다. 카드의 data-step 으로 나간다. */
  id: string
  /** 강조할 요소. ref 또는 getter. 없으면 강조 없이 화면 가운데에 카드만 띄운다. getter 는 열린 동안 프레임마다 불린다. */
  target?: React.RefObject<Element | null> | (() => Element | null)
  title: string
  description: string
  /** 이 단계에서 먼저 시도할 쪽. 없으면 GuidedTour 의 side. */
  side?: GuidedTourSide
  /** 설명과 할 일 사이에 그린다. 예시 그림이나 짧은 목록. 보조 기술은 카드 안에서 차례대로 읽는다. */
  content?: React.ReactNode
}

type GuidedTourStep =
  | (GuidedTourStepBase & { kind?: "info" })
  | (GuidedTourStepBase & {
      kind: "action"
      /** 할 일 한 줄. 예: "원하는 컷 하나 선택" */
      task: string
      /** 앱이 알려 주는 수행 여부. */
      completed: boolean
      /** 완료 문구. 예: "컷을 선택했습니다" */
      completedText: string
    })

type GuidedTourLabels = {
  previous: string
  next: string
  finish: string
  skip: string
  /** 보이는 진행 글자. */
  progress: (current: number, total: number) => string
  /** 보조 기술용 진행 글자. */
  progressSr: (current: number, total: number) => string
  /** 보조 기술용 할 일 머리말. */
  todo: string
  /** 보조 기술용 완료 머리말. */
  done: string
  missingTarget: string
}

const DEFAULT_LABELS: GuidedTourLabels = {
  previous: "이전",
  next: "다음",
  finish: "완료",
  skip: "건너뛰기",
  progress: (current, total) => `${current} / ${total}`,
  progressSr: (current, total) => `${total}단계 중 ${current}단계`,
  todo: "할 일",
  done: "완료",
  missingTarget: "안내할 대상이 지금 화면에 없습니다.",
}

type GuidedTourPanels = {
  top: GuidedTourRect
  right: GuidedTourRect
  bottom: GuidedTourRect
  left: GuidedTourRect
}

const EMPTY_RECT: GuidedTourRect = { x: 0, y: 0, width: 0, height: 0 }

/**
 * 대상 둘레의 어두운 띠 넷과 밝은 구멍. 구멍 경계는 정수(바깥쪽으로 내림 · 올림)라 띠 사이에 틈이 없다.
 * 대상이 없거나 뷰포트 밖이면 구멍이 없고 위 띠가 뷰포트 전체를 덮는다.
 */
function maskGuidedTour({
  target,
  viewport,
  padding = 8,
}: {
  target: GuidedTourRect | null
  viewport: { width: number; height: number }
  padding?: number
}): { hole: GuidedTourRect | null; panels: GuidedTourPanels } {
  const full = {
    hole: null,
    panels: {
      top: { x: 0, y: 0, width: viewport.width, height: viewport.height },
      right: EMPTY_RECT,
      bottom: EMPTY_RECT,
      left: EMPTY_RECT,
    },
  }
  if (!target) return full

  const left = Math.max(0, Math.floor(target.x - padding))
  const top = Math.max(0, Math.floor(target.y - padding))
  const right = Math.min(viewport.width, Math.ceil(target.x + target.width + padding))
  const bottom = Math.min(viewport.height, Math.ceil(target.y + target.height + padding))
  if (right <= left || bottom <= top) return full

  const hole = { x: left, y: top, width: right - left, height: bottom - top }
  return {
    hole,
    panels: {
      top: { x: 0, y: 0, width: viewport.width, height: top },
      right: { x: right, y: top, width: viewport.width - right, height: hole.height },
      bottom: { x: 0, y: bottom, width: viewport.width, height: viewport.height - bottom },
      left: { x: 0, y: top, width: left, height: hole.height },
    },
  }
}

function clamp(value: number, min: number, max: number) {
  // 상한이 하한보다 작으면(카드가 뷰포트보다 크면) 하한에 붙인다.
  return Math.max(min, Math.min(value, Math.max(min, max)))
}

const SIDE_ORDER: Record<GuidedTourSide, readonly GuidedTourSide[]> = {
  right: ["right", "left", "bottom", "top"],
  left: ["left", "right", "bottom", "top"],
  bottom: ["bottom", "top", "right", "left"],
  top: ["top", "bottom", "right", "left"],
}

/**
 * 카드의 왼쪽 위(뷰포트 기준)와 놓인 쪽. `target` 은 강조 사각형(대상 + spotlightPadding)이다.
 * `side` → 반대쪽 → 나머지 둘 순서로 자리가 되는 첫 쪽을 고르고, 넷 다 모자라면 가장 덜 모자란 쪽에 둔다.
 * 좌표는 늘 뷰포트 안(collisionPadding)으로 가둔다. 대상이 없으면 가운데.
 */
function placeGuidedTour({
  target,
  viewport,
  size,
  side = "right",
  sideOffset = 12,
  collisionPadding = 8,
}: {
  target: GuidedTourRect | null
  viewport: { width: number; height: number }
  size: { width: number; height: number }
  side?: GuidedTourSide
  sideOffset?: number
  collisionPadding?: number
}): { x: number; y: number; side: GuidedTourSide | "center" } {
  const clampX = (x: number) =>
    clamp(x, collisionPadding, viewport.width - collisionPadding - size.width)
  const clampY = (y: number) =>
    clamp(y, collisionPadding, viewport.height - collisionPadding - size.height)

  if (!target) {
    return {
      x: clampX((viewport.width - size.width) / 2),
      y: clampY((viewport.height - size.height) / 2),
      side: "center",
    }
  }

  const room: Record<GuidedTourSide, number> = {
    right: viewport.width - (target.x + target.width) - collisionPadding,
    left: target.x - collisionPadding,
    bottom: viewport.height - (target.y + target.height) - collisionPadding,
    top: target.y - collisionPadding,
  }
  const need: Record<GuidedTourSide, number> = {
    right: size.width + sideOffset,
    left: size.width + sideOffset,
    bottom: size.height + sideOffset,
    top: size.height + sideOffset,
  }
  const order = SIDE_ORDER[side]
  const chosen =
    order.find((s) => room[s] >= need[s]) ??
    order.reduce((best, s) => (room[s] - need[s] > room[best] - need[best] ? s : best))

  const point = {
    right: { x: target.x + target.width + sideOffset, y: target.y },
    left: { x: target.x - sideOffset - size.width, y: target.y },
    bottom: { x: target.x, y: target.y + target.height + sideOffset },
    top: { x: target.x, y: target.y - sideOffset - size.height },
  }[chosen]

  return { x: clampX(point.x), y: clampY(point.y), side: chosen }
}

/** 단계가 바뀔 때 status 에 넣는 문구. */
function guidedTourStepText(
  step: GuidedTourStep,
  index: number,
  total: number,
  labels: GuidedTourLabels
): string {
  const base = `${labels.progressSr(index + 1, total)}. ${step.title}. ${step.description}`
  if (step.kind !== "action") return base
  return step.completed
    ? `${base} ${labels.done}: ${step.completedText}`
    : `${base} ${labels.todo}: ${step.task}`
}

type GuidedTourProps = {
  /** 거짓이면 그리지 않는다. */
  open: boolean
  steps: readonly GuidedTourStep[]
  /** 현재 단계 번호(0부터). 범위 밖이면 그리지 않는다. */
  step: number
  /** 이전 · 다음을 눌렀을 때 가려는 번호. */
  onStepChange: (index: number) => void
  /** 마지막 단계에서 완료를 눌렀을 때. */
  onFinish: () => void
  /** 건너뛰기를 누르거나 카드 안에서 Escape 를 눌렀을 때. */
  onSkip: (reason: "button" | "escape") => void
  /** 닫힐 때 포커스를 돌려줄 작업 영역. */
  finalFocus?: React.RefObject<HTMLElement | null>
  /** 먼저 시도할 쪽. */
  side?: GuidedTourSide
  /** 강조 사각형과 카드 사이(px). */
  sideOffset?: number
  /** 뷰포트 가장자리와의 최소 간격(px). */
  collisionPadding?: number
  /** 대상 사각형을 이만큼 넓혀 강조한다(px). */
  spotlightPadding?: number
  labels?: Partial<GuidedTourLabels>
  /** 카드에 더한다. */
  className?: string
}

const subscribeNothing = () => () => {}

/** focusVisible 은 아직 TS DOM 타입에 없다. 지원하지 않는 엔진은 무시한다. */
const FOCUS_VISIBLE: FocusOptions = Object.assign({ preventScroll: false }, { focusVisible: true })

const TAB_STOP =
  ':is(a[href], button, input, select, textarea, [tabindex]):not([disabled]):not([tabindex="-1"])'

const DISABLED_CLASS =
  "aria-disabled:cursor-default aria-disabled:border-transparent aria-disabled:bg-muted aria-disabled:text-mute aria-disabled:hover:bg-muted aria-disabled:active:bg-muted"

/** 앱 톤 — 이전 버튼은 카드 위에 한 단 밝은 면으로 선다. 비활성은 DISABLED_CLASS 를 따른다.
    dark 를 따로 적는 까닭: outline 의 tone-app:dark:bg-input/30 이 명시도로 이긴다. */
const PREVIOUS_TONE_CLASS =
  "tone-app:not-disabled:not-data-disabled:bg-secondary tone-app:not-disabled:not-data-disabled:hover:bg-raised tone-app:dark:not-disabled:not-data-disabled:bg-secondary tone-app:dark:not-disabled:not-data-disabled:hover:bg-raised"

function GuidedTour(props: GuidedTourProps) {
  // 서버 렌더와 하이드레이션 첫 렌더에서는 포털을 만들지 않는다.
  const isClient = React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  )
  if (!isClient || !props.open || !props.steps[props.step]) return null
  return <GuidedTourPanel {...props} />
}

type TargetState = "found" | "missing" | "none"

type Layout = {
  panels: GuidedTourPanels
  left: number
  top: number
  side: GuidedTourSide | "center"
  target: TargetState
}

function sameRect(a: GuidedTourRect, b: GuidedTourRect) {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

function sameLayout(a: Layout | null, b: Layout) {
  return (
    a !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.side === b.side &&
    a.target === b.target &&
    sameRect(a.panels.top, b.panels.top) &&
    sameRect(a.panels.right, b.panels.right) &&
    sameRect(a.panels.bottom, b.panels.bottom) &&
    sameRect(a.panels.left, b.panels.left)
  )
}

/** 단계의 대상 요소. 연결이 끊겼거나 크기가 없으면 못 찾은 것이다. */
function resolveTarget(step: GuidedTourStep): { element: Element | null; state: TargetState } {
  if (!step.target) return { element: null, state: "none" }
  const element = typeof step.target === "function" ? step.target() : step.target.current
  if (!element || !element.isConnected) return { element: null, state: "missing" }
  const rect = element.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return { element: null, state: "missing" }
  return { element, state: "found" }
}

const EDGES = ["top", "right", "bottom", "left"] as const

function GuidedTourPanel({
  steps,
  step: index,
  onStepChange,
  onFinish,
  onSkip,
  finalFocus,
  side = "right",
  sideOffset = 12,
  collisionPadding = 8,
  spotlightPadding = 8,
  labels: labelOverrides,
  className,
}: GuidedTourProps) {
  const density = useDensity()
  const theme = useThemeScope()
  const cardRef = React.useRef<HTMLDivElement>(null)
  const focusedOnce = React.useRef(false)
  const titleId = React.useId()
  const descriptionId = React.useId()

  const labels = { ...DEFAULT_LABELS, ...labelOverrides }
  const step = steps[index]
  const total = steps.length
  const isAction = step.kind === "action"
  const completed = step.kind === "action" ? step.completed : true
  const isLast = index === total - 1
  const previousDisabled = index === 0
  const nextDisabled = isAction && !completed

  // 단계 전환과 완료를 status 한 곳에서 알린다. 열릴 때는 비워 둔다(카드로 포커스가 가며 이름 · 설명이 읽힌다).
  const [announced, setAnnounced] = React.useState({ index, completed, text: "" })
  if (announced.index !== index) {
    setAnnounced({ index, completed, text: guidedTourStepText(step, index, total, labels) })
  } else if (announced.completed !== completed) {
    const text =
      completed && step.kind === "action" ? `${labels.done}: ${step.completedText}` : announced.text
    setAnnounced({ index, completed, text })
  }

  const [layout, setLayout] = React.useState<Layout | null>(null)

  const measure = React.useEffectEvent(() => {
    const card = cardRef.current
    if (!card) return
    const viewport = {
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    }
    const { element, state } = resolveTarget(step)
    const rect = element?.getBoundingClientRect() ?? null
    const target = rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null
    const { panels } = maskGuidedTour({ target, viewport, padding: spotlightPadding })
    const size = card.getBoundingClientRect()
    const placed = placeGuidedTour({
      target: target && {
        x: target.x - spotlightPadding,
        y: target.y - spotlightPadding,
        width: target.width + 2 * spotlightPadding,
        height: target.height + 2 * spotlightPadding,
      },
      viewport,
      size: { width: size.width, height: size.height },
      side: step.side ?? side,
      sideOffset,
      collisionPadding,
    })
    const next: Layout = {
      panels,
      left: Math.round(placed.x),
      top: Math.round(placed.y),
      side: placed.side,
      target: state,
    }
    setLayout((prev) => (sameLayout(prev, next) ? prev : next))
  })

  // 매 커밋마다 한 번. 값이 같으면 상태를 바꾸지 않아 멈춘다.
  React.useLayoutEffect(() => {
    measure()
  })

  // 열린 동안 프레임마다 — 창 크기 · 스크롤 · 대상 이동 · 크기 · 등장과 사라짐을 한 가지 방법으로 따라간다.
  React.useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      measure()
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const visible = layout !== null

  // 처음 보이게 된 뒤 한 번 카드로 포커스. 단계가 바뀔 때는 옮기지 않는다.
  React.useEffect(() => {
    if (!visible || focusedOnce.current) return
    focusedOnce.current = true
    cardRef.current?.focus({ preventScroll: true })
  }, [visible])

  // F6 — 카드 밖이면 카드로, 카드 안이면 대상(대상 안의 첫 Tab 정지점)으로.
  const onDocumentKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "F6" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const card = cardRef.current
    if (!card) return
    if (!card.contains(document.activeElement)) {
      // 바깥에서 이미 처리한 F6 은 건드리지 않는다.
      if (event.defaultPrevented) return
      event.preventDefault()
      card.focus(FOCUS_VISIBLE)
      return
    }
    // 카드 안에서는 기본 동작이 이미 막혀 있어도 처리한다 — 비활성(aria-disabled) 버튼은 Tab 외의 키를 모두 막는다.
    const { element } = resolveTarget(step)
    const inside = element
      ? element.matches(TAB_STOP)
        ? element
        : element.querySelector(TAB_STOP)
      : null
    const destination = (inside as HTMLElement | null) ?? finalFocus?.current ?? null
    if (!destination) return
    event.preventDefault()
    destination.focus(FOCUS_VISIBLE)
  })

  React.useEffect(() => {
    const listener = (event: KeyboardEvent) => onDocumentKeyDown(event)
    document.addEventListener("keydown", listener)
    return () => document.removeEventListener("keydown", listener)
  }, [])

  // 닫힐 때(언마운트) 포커스가 카드 안이거나 갈 곳이 없으면 작업 영역으로 돌려준다.
  const restoreFocus = React.useEffectEvent((card: HTMLElement | null) => {
    const active = document.activeElement
    if (active === null || active === document.body || (card !== null && card.contains(active))) {
      finalFocus?.current?.focus()
    }
  })

  React.useLayoutEffect(() => {
    const card = cardRef.current
    return () => restoreFocus(card)
  }, [])

  function goPrevious() {
    if (previousDisabled) return
    onStepChange(index - 1)
  }

  function goNext() {
    if (nextDisabled) return
    if (isLast) onFinish()
    else onStepChange(index + 1)
  }

  const stop = (event: React.SyntheticEvent) => event.stopPropagation()
  const panels = layout?.panels
  const targetState = layout?.target ?? (step.target ? "found" : "none")

  return createPortal(
    <div data-slot="guided-tour-portal" data-ui-density={density} data-ui-theme={theme} className="contents">
      {EDGES.map((edge) => {
        const rect = layout?.panels[edge] ?? EMPTY_RECT
        return (
          <div
            key={edge}
            aria-hidden="true"
            data-slot="guided-tour-dim"
            data-edge={edge}
            className="pointer-events-none fixed z-30 bg-overlay"
            style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
          />
        )
      })}

      {panels && panels.left.height > 0 ? (
        <div
          aria-hidden="true"
          data-slot="guided-tour-ring"
          className="pointer-events-none fixed z-30 hidden rounded-lg border-2 border-charcoal tone-app:block"
          style={{
            left: panels.left.width,
            top: panels.left.y,
            width: panels.right.x - panels.left.width,
            height: panels.left.height,
          }}
        />
      ) : null}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-keyshortcuts="F6"
        tabIndex={-1}
        data-slot="guided-tour"
        data-step={step.id}
        data-side={layout?.side}
        data-target={targetState}
        className={cn(
          "fixed z-40 flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-3 rounded-container bg-popover p-4 text-sm text-popover-foreground ring-1 ring-border shadow-popover ui-focus tone-app:w-86 tone-app:rounded-2xl",
          className
        )}
        style={{
          left: layout?.left ?? 0,
          top: layout?.top ?? 0,
          visibility: layout ? undefined : "hidden",
        }}
        onPointerDown={stop}
        onMouseDown={stop}
        onClick={stop}
        onDoubleClick={stop}
        onContextMenu={stop}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return
          if (!event.currentTarget.contains(event.target as Node)) return
          event.preventDefault()
          event.stopPropagation()
          onSkip("escape")
        }}
      >
        <div className="flex items-center justify-between">
          <p data-slot="guided-tour-progress" className="text-xs text-charcoal tone-app:font-medium tone-app:text-muted-foreground">
            <span aria-hidden="true">{labels.progress(index + 1, total)}</span>
            <span className="sr-only">{labels.progressSr(index + 1, total)}</span>
          </p>
          <Button
            variant="ghost"
            size="xs"
            data-slot="guided-tour-skip"
            className="tone-app:font-normal"
            onClick={() => onSkip("button")}
          >
            {labels.skip}
          </Button>
        </div>

        <h2 id={titleId} data-slot="guided-tour-title" className="font-medium tone-app:text-base tone-app:font-semibold">
          {step.title}
        </h2>
        <p id={descriptionId} data-slot="guided-tour-description" className="text-muted-foreground tone-app:-mt-1 tone-app:text-xs">
          {step.description}
        </p>

        {step.content ? <div data-slot="guided-tour-content">{step.content}</div> : null}

        {step.kind === "action" ? (
          step.completed ? (
            <p
              data-slot="guided-tour-task"
              data-state="done"
              className="flex items-start gap-2 font-medium text-status-ok tone-app:rounded-control tone-app:bg-secondary tone-app:px-2.5 tone-app:py-2 tone-app:text-xs tone-app:font-normal tone-app:text-foreground"
            >
              <CheckIcon aria-hidden="true" data-marker="done" className="mt-0.5 size-4 shrink-0 tone-app:mt-0" />
              <span>
                <span className="sr-only">{labels.done}: </span>
                {step.completedText}
              </span>
            </p>
          ) : (
            <p
              data-slot="guided-tour-task"
              data-state="todo"
              className="flex items-start gap-2 text-foreground tone-app:rounded-control tone-app:bg-secondary tone-app:px-2.5 tone-app:py-2 tone-app:text-xs"
            >
              <SquareIcon aria-hidden="true" data-marker="todo" className="mt-0.5 size-4 shrink-0 tone-app:mt-0" />
              <span>
                <span className="sr-only">{labels.todo}: </span>
                {step.task}
              </span>
            </p>
          )
        ) : null}

        {targetState === "missing" ? (
          <p data-slot="guided-tour-missing" className="text-charcoal">
            {labels.missingTarget}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-2 tone-app:justify-end tone-app:gap-1.5">
          <Button
            variant="outline"
            size="sm"
            data-slot="guided-tour-previous"
            disabled={previousDisabled}
            focusableWhenDisabled
            className={cn(DISABLED_CLASS, PREVIOUS_TONE_CLASS)}
            onClick={goPrevious}
          >
            {labels.previous}
          </Button>
          <Button
            size="sm"
            data-slot="guided-tour-next"
            disabled={nextDisabled}
            focusableWhenDisabled
            className={DISABLED_CLASS}
            onClick={goNext}
          >
            {isLast ? labels.finish : labels.next}
          </Button>
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="guided-tour-status"
        className="sr-only"
      >
        {announced.text}
      </div>
    </div>,
    document.body
  )
}

export { GuidedTour, placeGuidedTour, maskGuidedTour, guidedTourStepText }
export type { GuidedTourStep, GuidedTourRect, GuidedTourSide, GuidedTourLabels }
