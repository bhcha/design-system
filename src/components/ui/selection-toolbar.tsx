"use client"

/**
 * SelectionToolbar — 선택 영역 옆에 떠서 따라가는 명령 줄.
 * 좌표(`anchor`)는 `boundary`(작업 영역) 요소의 보이는 사각형 왼쪽 위 기준 CSS px 다. `boundary` 가 없으면 뷰포트 기준.
 * 캔버스 좌표 → 작업 영역 좌표 변환(이동 · 확대)과 명령의 실제 실행은 앱이 한다. 컴포넌트는 대상의 종류를 모른다.
 * JSX 는 캔버스 요소 밖(형제)에 두기를 권한다. 도구 모음은 document.body 로 포털되고, 누름은 루트에서 전파를 멈춘다.
 * 문서 전체에서 캡처 단계로 바깥 누름을 듣는 앱은 `closest('[data-slot^="selection-toolbar"]')` 인 누름을 건너뛴다.
 *
 * 해부도
 *   SelectionToolbar(포털 → 측정용 줄 · Toolbar.Root)
 *     ─ Button(bar) · 더 보기(DropdownMenu ─ Item) · Button(pinned)
 *
 * 토큰
 *   패널 bg-popover · rounded-container · ring-border · shadow-popover(메뉴 · 팝오버와 같은 떠 있는 면).
 *   버튼 buttonVariants ghost · destructive · sm · icon-sm(32px, rounded-control). 비활성 text-mute.
 *   포커스 ui-focus. 새 토큰 없음.
 *   앱 톤(적용 차이 22) — 패널 bg-background, 버튼 32px(패널 높이 40) · text-sm book · text-foreground.
 *   측정용 줄 · 더 보기도 같은 클래스라 넘침 계산이 실제 폭과 맞는다.
 *
 * 상태
 *   숨김(선택 없음 · 명령 없음 · 대상이 작업 영역 밖) / 위 / 아래(뒤집힘) / 가장자리에서 밀림 /
 *   넘침(더 보기) / 버튼 hover · focus · 비활성 · 위험 / 메뉴 열림
 *
 * 키보드·ARIA
 *   role=toolbar(aria-label = `label`, aria-orientation=horizontal, aria-keyshortcuts="Alt+F10").
 *   버튼은 네이티브 button, 아이콘만이면 aria-label. 비활성은 aria-disabled="true" 로 포커스는 받고 실행되지 않는다.
 *   더 보기는 aria-haspopup="menu" · aria-expanded, 메뉴는 role=menu · menuitem.
 *   `owner` 안에서 Alt+F10 으로 들어가고, ← → 이동(끝에서 돈다), Home · End, Enter · Space 실행,
 *   Escape 로 들어오기 전 자리(없으면 `owner`)로 돌아간다. 메뉴가 열려 있으면 Escape 는 메뉴만 닫는다.
 *   포인터로 눌러도 포커스는 옮겨 가지 않는다. Tab 순서에서는 한 정지점이고 포털(문서 끝) 자리를 따른다.
 *
 * 수용 기준
 *   - `anchor` 가 null 이면 DOM 에 없다. 값이 바뀌면 다음 프레임에 그 위치로 간다.
 *   - 도구 모음 사각형은 항상 작업 영역 안이다(작업 영역이 더 보기 버튼보다 좁은 경우 제외).
 *   - 위에 자리가 없으면 아래로 가고 data-side="bottom" 이 된다.
 *   - 줄에 없는 명령은 전부 더 보기 메뉴에 있다. 모든 명령은 키보드로 닿는다.
 *   - 도구를 눌러도 `owner` 의 pointerdown · click · dblclick · contextmenu 처리기가 불리지 않는다.
 *   - 활성 명령은 클릭 · Enter · Space 한 번에 onCommand 한 번. 비활성은 0번.
 *   - 색 · 곡률은 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { createPortal } from "react-dom"
import { Toolbar as ToolbarPrimitive } from "@base-ui/react/toolbar"
import { ChevronDownIcon, MoreHorizontalIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button-variants"
import { useDensity } from "@/components/ui/density"
import { useThemeScope } from "@/components/ui/theme-scope"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** boundary 요소의 보이는 사각형(getBoundingClientRect) 왼쪽 위 기준 CSS px. boundary 가 없으면 뷰포트 기준. */
type SelectionToolbarRect = { x: number; y: number; width: number; height: number }

type SelectionToolbarCommand = {
  /** onCommand 로 전달되는 이름. 한 배열 안에서 유일하다. */
  id: string
  /** 보이는 글자이자 접근 가능한 이름. display="icon" 이면 aria-label · title 로 쓴다. */
  label: string
  /** 아이콘(호출부가 aria-hidden 을 준다). 없으면 글자만 보인다. */
  icon?: React.ReactNode
  disabled?: boolean
  variant?: "default" | "destructive"
  /** bar: 줄에 놓고 좁으면 뒤에서부터 메뉴로 접는다(기본). pinned: 더 보기 뒤에 남긴다. menu: 항상 메뉴에 둔다. */
  placement?: "bar" | "pinned" | "menu"
}

type SelectionToolbarSide = "top" | "bottom"

type SelectionToolbarPlacement = { x: number; y: number; side: SelectionToolbarSide }

function clamp(value: number, min: number, max: number) {
  // 상한이 하한보다 작으면(작업 영역이 도구 모음보다 좁으면) 하한에 붙인다.
  return Math.max(min, Math.min(value, Math.max(min, max)))
}

/**
 * 작업 영역 안에서 도구 모음의 왼쪽 위를 정한다. 대상이 작업 영역과 겹치지 않으면 null(숨김).
 * 먼저 `side` 쪽, 자리가 없으면 반대쪽, 둘 다 없으면 `side` 쪽에 두고 작업 영역 안으로 가둔다.
 */
function placeSelectionToolbar({
  anchor,
  boundary,
  size,
  side = "top",
  sideOffset = 8,
  collisionPadding = 8,
}: {
  anchor: SelectionToolbarRect
  boundary: { width: number; height: number }
  size: { width: number; height: number }
  side?: SelectionToolbarSide
  sideOffset?: number
  collisionPadding?: number
}): SelectionToolbarPlacement | null {
  const outside =
    anchor.x + anchor.width <= 0 ||
    anchor.y + anchor.height <= 0 ||
    anchor.x >= boundary.width ||
    anchor.y >= boundary.height
  if (outside) return null

  const needed = size.height + sideOffset
  const room = {
    top: anchor.y - collisionPadding,
    bottom: boundary.height - (anchor.y + anchor.height) - collisionPadding,
  }
  const other: SelectionToolbarSide = side === "top" ? "bottom" : "top"
  const chosen = room[side] >= needed ? side : room[other] >= needed ? other : side

  const y =
    chosen === "top"
      ? anchor.y - sideOffset - size.height
      : anchor.y + anchor.height + sideOffset
  const x = anchor.x + anchor.width / 2 - size.width / 2

  return {
    x: clamp(x, collisionPadding, boundary.width - collisionPadding - size.width),
    y: clamp(y, collisionPadding, boundary.height - collisionPadding - size.height),
    side: chosen,
  }
}

/**
 * 한 줄에 들어가는 만큼만 남긴다. 순서는 `bar 앞쪽 n개 · 더 보기 · pinned`.
 * bar: 줄에 남길 bar 명령 수, pinned: pinned 명령을 줄에 남길지.
 */
function fitSelectionToolbarCommands({
  bar,
  pinned,
  more,
  gap,
  available,
  forceMore,
}: {
  bar: readonly number[]
  pinned: readonly number[]
  more: number
  gap: number
  available: number
  forceMore: boolean
}): { bar: number; pinned: boolean } {
  const rowWidth = (count: number, withMore: boolean) => {
    const parts = [...bar.slice(0, count), ...(withMore ? [more] : []), ...pinned]
    const sum = parts.reduce((total, width) => total + width, 0)
    return sum + gap * Math.max(0, parts.length - 1)
  }
  if (!forceMore && rowWidth(bar.length, false) <= available) {
    return { bar: bar.length, pinned: true }
  }
  for (let count = bar.length; count >= 0; count--) {
    if (rowWidth(count, true) <= available) return { bar: count, pinned: true }
  }
  return { bar: 0, pinned: false }
}

const PANEL_CLASS =
  "flex items-center gap-1 rounded-container bg-popover p-1 text-popover-foreground ring-1 ring-border shadow-popover tone-app:bg-background"

const DISABLED_CLASS =
  "aria-disabled:cursor-default aria-disabled:bg-transparent aria-disabled:text-mute aria-disabled:hover:bg-transparent"

function buttonClass(command: SelectionToolbarCommand, iconOnly: boolean) {
  return cn(
    buttonVariants({
      variant: command.variant === "destructive" ? "destructive" : "ghost",
      size: iconOnly ? "icon-sm" : "sm",
    }),
    DISABLED_CLASS,
    "tone-app:text-sm tone-app:font-book",
    iconOnly ? "tone-app:size-8" : "tone-app:h-8",
    command.variant !== "destructive" && "tone-app:not-disabled:not-data-disabled:text-foreground"
  )
}

const subscribeNothing = () => () => {}

/** focusVisible 은 아직 TS DOM 타입에 없다. 지원하지 않는 엔진은 무시한다. */
const FOCUS_VISIBLE: FocusOptions = Object.assign({ preventScroll: false }, { focusVisible: true })

function SelectionToolbar(props: SelectionToolbarProps) {
  // 서버 렌더와 하이드레이션 첫 렌더에서는 포털을 만들지 않는다.
  const isClient = React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  )
  if (!isClient || props.anchor === null || props.commands.length === 0) return null
  return <SelectionToolbarPanel {...props} anchor={props.anchor} />
}

type SelectionToolbarProps = {
  /** 선택 영역. null 이면 그리지 않는다. */
  anchor: SelectionToolbarRect | null
  /** 명령 목록. 빈 배열이면 그리지 않는다. */
  commands: readonly SelectionToolbarCommand[]
  /** 활성 명령이 실행될 때 한 번. 대상은 앱의 현재 선택이다. */
  onCommand: (id: string) => void
  /** 도구 모음의 aria-label. */
  label: string
  /** 선택을 가진 작업 영역(포커스 가능). 이 안에서 Alt+F10 으로 들어가고, Escape · 숨김 때 포커스가 돌아갈 곳이다. */
  owner: React.RefObject<HTMLElement | null>
  /** 좌표 원점이자 도구 모음을 가둘 영역. 생략하면 뷰포트. */
  boundary?: React.RefObject<HTMLElement | null>
  /** label: 아이콘(있으면) + 글자. icon: 아이콘만(아이콘 없는 명령은 글자). */
  display?: "label" | "icon"
  /** 먼저 시도할 쪽. */
  side?: SelectionToolbarSide
  /** 대상과의 간격(px). */
  sideOffset?: number
  /** 작업 영역 가장자리와의 최소 간격(px). */
  collisionPadding?: number
  /** 넘침 메뉴 버튼의 글자 · 이름. */
  moreLabel?: string
  className?: string
}

type Position = { left: number; top: number; side: SelectionToolbarSide }

function SelectionToolbarPanel({
  anchor,
  commands,
  onCommand,
  label,
  owner,
  boundary,
  display = "label",
  side = "top",
  sideOffset = 8,
  collisionPadding = 8,
  moreLabel = "더 보기",
  className,
}: SelectionToolbarProps & { anchor: SelectionToolbarRect }) {
  const density = useDensity()
  const theme = useThemeScope()
  const rootRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)
  /** Alt+F10 으로 들어오기 전에 포커스가 있던 요소. */
  const returnRef = React.useRef<HTMLElement | null>(null)

  const [fit, setFit] = React.useState<{ bar: number; pinned: boolean }>({
    bar: Number.POSITIVE_INFINITY,
    pinned: true,
  })
  const [position, setPosition] = React.useState<Position | null>(null)

  const barCommands = commands.filter((c) => (c.placement ?? "bar") === "bar")
  const pinnedCommands = commands.filter((c) => c.placement === "pinned")
  const forceMore = commands.some((c) => c.placement === "menu")

  const visibleBar = barCommands.slice(0, fit.bar)
  const visiblePinned = fit.pinned ? pinnedCommands : []
  const shown = new Set([...visibleBar, ...visiblePinned].map((c) => c.id))
  const menuCommands = commands.filter((c) => !shown.has(c.id))

  const iconOnly = (command: SelectionToolbarCommand) => display === "icon" && command.icon != null

  const returnTarget = React.useEffectEvent((): HTMLElement | null => {
    const remembered = returnRef.current
    if (remembered && remembered.isConnected) return remembered
    return owner.current
  })

  const update = React.useEffectEvent(() => {
    const measure = measureRef.current
    const root = rootRef.current
    if (!measure || !root) return

    const area = boundary?.current?.getBoundingClientRect() ?? {
      left: 0,
      top: 0,
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    }

    const style = getComputedStyle(measure)
    const gap = Number.parseFloat(style.columnGap) || 0
    const paddingX =
      (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
    const widths = (kind: string) =>
      Array.from(measure.querySelectorAll<HTMLElement>(`[data-measure="${kind}"]`), (node) =>
        Math.ceil(node.getBoundingClientRect().width)
      )
    const next = fitSelectionToolbarCommands({
      bar: widths("bar"),
      pinned: widths("pinned"),
      more: widths("more")[0] ?? 0,
      gap,
      available: area.width - 2 * collisionPadding - paddingX,
      forceMore,
    })
    setFit((prev) => (prev.bar === next.bar && prev.pinned === next.pinned ? prev : next))

    const size = root.getBoundingClientRect()
    const placed = placeSelectionToolbar({
      anchor,
      boundary: { width: area.width, height: area.height },
      size: { width: size.width, height: size.height },
      side,
      sideOffset,
      collisionPadding,
    })
    const nextPosition: Position | null = placed && {
      left: Math.round(area.left + placed.x),
      top: Math.round(area.top + placed.y),
      side: placed.side,
    }
    setPosition((prev) =>
      prev === nextPosition ||
      (prev &&
        nextPosition &&
        prev.left === nextPosition.left &&
        prev.top === nextPosition.top &&
        prev.side === nextPosition.side)
        ? prev
        : nextPosition
    )
  })

  // 매 커밋마다 다시 잰다. 값이 같으면 상태를 바꾸지 않아 멈춘다.
  React.useLayoutEffect(() => {
    update()
  })

  // 창 크기 · 페이지 스크롤 · 작업 영역 · 자기 크기 변화.
  React.useLayoutEffect(() => {
    const onChange = () => update()
    window.addEventListener("resize", onChange)
    window.addEventListener("scroll", onChange, { capture: true, passive: true })
    const observer = new ResizeObserver(onChange)
    const area = boundary?.current
    if (area) observer.observe(area)
    if (measureRef.current) observer.observe(measureRef.current)
    if (rootRef.current) observer.observe(rootRef.current)
    return () => {
      window.removeEventListener("resize", onChange)
      window.removeEventListener("scroll", onChange, { capture: true })
      observer.disconnect()
    }
  }, [boundary])

  const visible = position !== null

  // 진입 — owner 안에서 Alt+F10.
  React.useEffect(() => {
    if (!visible) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "F10" || !event.altKey) return
      const root = rootRef.current
      const target = event.target
      if (!root || !(target instanceof Node) || !owner.current?.contains(target)) return
      event.preventDefault()
      const active = document.activeElement
      returnRef.current = active instanceof HTMLElement ? active : null
      const button =
        root.querySelector<HTMLElement>('button[tabindex="0"]') ??
        root.querySelector<HTMLElement>("button")
      // Alt 조합 키는 브라우저가 키보드 조작으로 치지 않아 포커스 링이 숨을 수 있다. 보이게 요청한다.
      button?.focus(FOCUS_VISIBLE)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [visible, owner])

  // 숨겨질 때(언마운트) 포커스가 안에 있었다면 돌려준다 — 키보드로 삭제처럼 선택을 푸는 명령을 실행한 경우.
  React.useLayoutEffect(() => {
    const root = rootRef.current
    return () => {
      if (root && root.contains(document.activeElement)) returnTarget()?.focus()
    }
  }, [])

  function renderContent(command: SelectionToolbarCommand) {
    if (iconOnly(command)) return command.icon
    return (
      <>
        {command.icon}
        {command.label}
      </>
    )
  }

  function renderButton(command: SelectionToolbarCommand) {
    const onlyIcon = iconOnly(command)
    return (
      <ToolbarPrimitive.Button
        key={command.id}
        data-slot="selection-toolbar-button"
        data-command={command.id}
        disabled={command.disabled}
        aria-label={onlyIcon ? command.label : undefined}
        title={onlyIcon ? command.label : undefined}
        className={buttonClass(command, onlyIcon)}
        onClick={() => {
          if (!command.disabled) onCommand(command.id)
        }}
      >
        {renderContent(command)}
      </ToolbarPrimitive.Button>
    )
  }

  const moreIconOnly = display === "icon"
  const moreClass = buttonClass({ id: "", label: moreLabel }, moreIconOnly)
  const moreContent = moreIconOnly ? (
    <MoreHorizontalIcon aria-hidden="true" />
  ) : (
    <>
      {moreLabel}
      <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
    </>
  )

  return createPortal(
    <div data-slot="selection-toolbar-portal" data-ui-density={density} data-ui-theme={theme} className="contents">
      <div
        ref={measureRef}
        aria-hidden="true"
        inert
        data-slot="selection-toolbar-measure"
        className={cn(PANEL_CLASS, "invisible pointer-events-none fixed top-0 left-0", className)}
      >
        {barCommands.map((command) => (
          <span key={command.id} data-measure="bar" className={buttonClass(command, iconOnly(command))}>
            {renderContent(command)}
          </span>
        ))}
        {pinnedCommands.map((command) => (
          <span key={command.id} data-measure="pinned" className={buttonClass(command, iconOnly(command))}>
            {renderContent(command)}
          </span>
        ))}
        <span data-measure="more" className={moreClass}>
          {moreContent}
        </span>
      </div>

      <ToolbarPrimitive.Root
        ref={rootRef}
        data-slot="selection-toolbar"
        aria-label={label}
        aria-keyshortcuts="Alt+F10"
        data-side={position?.side}
        className={cn("fixed z-40", PANEL_CLASS, className)}
        style={{
          left: position?.left ?? 0,
          top: position?.top ?? 0,
          visibility: position ? undefined : "hidden",
        }}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
        onMouseDown={(event) => {
          event.stopPropagation()
          // 포인터로 눌러도 포커스가 작업 영역에서 떠나지 않게 한다. 포털된 메뉴의 누름은 건드리지 않는다.
          if (event.currentTarget.contains(event.target as Node)) event.preventDefault()
        }}
        onKeyDown={(event) => {
          const root = event.currentTarget
          // 포털된 메뉴에서 React 트리로 올라온 키는 메뉴의 몫이다.
          if (!root.contains(event.target as Node)) return
          switch (event.key) {
            case "Escape":
              event.preventDefault()
              event.stopPropagation()
              returnTarget()?.focus()
              return
            case "Home":
            case "End": {
              event.preventDefault()
              event.stopPropagation()
              const buttons = root.querySelectorAll<HTMLElement>("button")
              const target = event.key === "Home" ? buttons[0] : buttons[buttons.length - 1]
              target?.focus()
              return
            }
            case "ArrowLeft":
            case "ArrowRight":
            case "ArrowUp":
            case "ArrowDown":
            case "Enter":
            case " ":
              event.stopPropagation()
              return
            default:
              // 그 밖의 키(앱 전역 단축키)는 그대로 올려 보낸다.
              return
          }
        }}
      >
        {visibleBar.map(renderButton)}
        {menuCommands.length > 0 ? (
          <DropdownMenu>
            <ToolbarPrimitive.Button
              render={<DropdownMenuTrigger />}
              data-slot="selection-toolbar-more"
              aria-label={moreIconOnly ? moreLabel : undefined}
              title={moreIconOnly ? moreLabel : undefined}
              className={moreClass}
            >
              {moreContent}
            </ToolbarPrimitive.Button>
            <DropdownMenuContent
              align="end"
              data-slot="selection-toolbar-menu"
              className="w-auto"
              finalFocus={(type) => (type === "keyboard" ? true : returnTarget())}
            >
              {menuCommands.map((command) => (
                <DropdownMenuItem
                  key={command.id}
                  data-command={command.id}
                  disabled={command.disabled}
                  variant={command.variant === "destructive" ? "destructive" : "default"}
                  onClick={() => {
                    if (!command.disabled) onCommand(command.id)
                  }}
                >
                  {command.icon}
                  {command.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        {visiblePinned.map(renderButton)}
      </ToolbarPrimitive.Root>
    </div>,
    document.body
  )
}

export { SelectionToolbar, placeSelectionToolbar, fitSelectionToolbarCommands }
export type { SelectionToolbarRect, SelectionToolbarCommand, SelectionToolbarPlacement }
