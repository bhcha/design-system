"use client"

/**
 * ContextMenu — 누른 위치(뷰포트 좌표)에 여는 메뉴. 트리거 없이 `point` 로 여닫는다.
 * 패널과 항목은 dropdown-menu.tsx 의 부품을 그대로 쓰고, 가상 앵커만 넘긴다.
 * 좌표는 뷰포트 기준(MouseEvent.clientX · clientY)이다. 캔버스 좌표로 바꾸는 일(확대 · 이동 · 스크롤 보정)과
 * 고른 명령으로 항목을 만드는 일은 호출부(앱)가 한다.
 *
 * 해부도
 *   ContextMenuArea(작업 영역, 선택)
 *   ContextMenu(Root → DropdownMenuContent 의 Positioner · Popup) ─ Group · Label · Item · Separator
 *
 * 토큰
 *   패널 · 항목은 dropdown-menu.tsx 와 같다 — bg-popover · rounded-container · ring-border · shadow-popover ·
 *   rounded-menu-item · focus bg-accent · 위험 항목 text-destructive · 비활성 text-mute.
 *   영역은 ui-focus(--ring) · rounded-container 뿐이다. 새 토큰 없음.
 *
 * 상태
 *   닫힘 / 열림(지점 기준, 가장자리에서 뒤집히거나 밀림) / 항목 highlight / 비활성 / 위험
 *
 * 키보드·ARIA
 *   role=menu(aria-label = `label`) · group · menuitem · separator. 영역은 role=group · tabIndex 0.
 *   영역에서 Shift+F10 · ContextMenu 키로 연다(포커스된 요소의 중심). 방향키 · Home · End 로 이동,
 *   Enter · Space 실행, Esc 로 닫으면 포커스가 열기 전 요소(또는 `finalFocus`)로 돌아온다.
 *   비활성 항목은 aria-disabled 로 포커스는 받지만 실행되지 않는다.
 *   키보드로 연 직후 포커스는 패널에 있고 첫 방향키가 첫 항목으로 간다.
 *   ContextMenuArea 없이 쓰면 포커스를 받지 않은 채 열릴 수 있으니 `finalFocus` 로 작업 영역을 준다.
 *
 * 수용 기준
 *   - 패널 왼쪽 위가 `point` 에 온다(가장자리 제외). 패널이 뷰포트 밖으로 나가지 않는다.
 *   - `onCommand` 의 좌표는 받은 `point` 와 같다(패널이 안쪽으로 밀려도).
 *   - 비활성 항목은 `onCommand` 를 부르지 않는다. 바깥 클릭은 `onCommand` 없이 닫는다.
 *   - 메뉴는 동시에 하나다(상태가 `point` 하나). 열린 채 바깥을 우클릭하면 브라우저 기본 메뉴 대신 닫기를 요청한다.
 *   - 색 · 곡률은 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import { cn } from "@/lib/utils"
import {
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

/** 뷰포트 기준 CSS px — MouseEvent.clientX · clientY 와 같은 좌표계. */
type ContextMenuPoint = { x: number; y: number }

type ContextMenuRequest = {
  point: ContextMenuPoint
  source: "pointer" | "double-click" | "keyboard"
  /** 몸짓이 시작된 요소. 빈 곳인지 기존 항목인지는 호출부가 closest() 등으로 가린다. */
  target: Element
}

type ContextMenuContextValue = {
  point: ContextMenuPoint
  onCommand?: (command: string, point: ContextMenuPoint) => void
}

const ContextMenuContext = React.createContext<ContextMenuContextValue | null>(null)

const CONTENT_SELECTOR = '[data-slot="context-menu-content"]'

function ContextMenu({
  point,
  onClose,
  onCommand,
  label,
  finalFocus,
  className,
  children,
}: {
  /** 값이 있으면 그 지점에 열고 null 이면 닫는다. */
  point: ContextMenuPoint | null
  /** Escape · 바깥 클릭 · 명령 선택 · 바깥 우클릭으로 닫힐 때. 호출부가 point 를 null 로 돌린다. */
  onClose: () => void
  /** 활성 항목이 선택됐을 때. point 는 열 때 받은 값 그대로다. */
  onCommand?: (command: string, point: ContextMenuPoint) => void
  /** 패널의 aria-label. 트리거가 없어 이름을 줄 곳이 없다. */
  label: string
  /** 닫힌 뒤 포커스를 돌려줄 요소. 생략하면 열기 전에 포커스가 있던 요소. */
  finalFocus?: React.RefObject<HTMLElement | null>
  className?: string
  children: React.ReactNode
}) {
  const open = point !== null

  // 닫히는 애니메이션 동안 앵커가 (0,0) 으로 튀지 않게 마지막 좌표를 쥔다.
  // 값으로 비교해 호출부가 매번 새 객체를 줘도 반복해서 갱신하지 않는다.
  const [held, setHeld] = React.useState<ContextMenuPoint>(() => point ?? { x: 0, y: 0 })
  if (point !== null && (point.x !== held.x || point.y !== held.y)) {
    setHeld({ x: point.x, y: point.y })
  }

  const { x, y } = held
  const anchor = React.useMemo(
    () => ({
      getBoundingClientRect: () => DOMRect.fromRect({ x, y, width: 0, height: 0 }),
    }),
    [x, y]
  )

  const context = React.useMemo<ContextMenuContextValue>(
    () => ({ point: { x, y }, onCommand }),
    [x, y, onCommand]
  )

  // 열린 동안 다른 곳의 우클릭 — 브라우저 기본 메뉴를 막고 닫기를 요청한다.
  // 이벤트 전파는 막지 않는다. 작업 영역에 닿으면 호출부가 새 좌표로 다시 열어 같은 메뉴가 옮겨 간다.
  // 우클릭 누름이 먼저 메뉴를 닫으면, 그 몸짓의 contextmenu 까지 막고 뗀다(다음 누름이 오면 그냥 뗀다).
  const closeFromOutside = React.useEffectEvent(() => onClose())
  React.useEffect(() => {
    if (!open) return
    let rightPress = false
    let closed = false
    const detach = () => {
      window.removeEventListener("pointerdown", onPointerDown, true)
      document.removeEventListener("contextmenu", onContextMenu, true)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (closed) return detach()
      rightPress = event.button === 2
    }
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault()
      rightPress = false
      if (closed) return detach()
      const target = event.target
      if (target instanceof Element && target.closest(CONTENT_SELECTOR)) return
      closeFromOutside()
    }
    window.addEventListener("pointerdown", onPointerDown, true)
    document.addEventListener("contextmenu", onContextMenu, true)
    return () => {
      closed = true
      if (!rightPress) detach()
    }
  }, [open])

  return (
    <ContextMenuContext.Provider value={context}>
      <MenuPrimitive.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
      >
        <DropdownMenuContent
          anchor={anchor}
          positionMethod="fixed"
          side="bottom"
          align="start"
          sideOffset={0}
          alignOffset={0}
          data-slot="context-menu-content"
          aria-label={label}
          finalFocus={finalFocus}
          className={cn("w-auto", className)}
        >
          {children}
        </DropdownMenuContent>
      </MenuPrimitive.Root>
    </ContextMenuContext.Provider>
  )
}

function ContextMenuGroup(props: React.ComponentProps<typeof DropdownMenuGroup>) {
  return <DropdownMenuGroup data-slot="context-menu-group" {...props} />
}

function ContextMenuLabel(props: React.ComponentProps<typeof DropdownMenuLabel>) {
  return <DropdownMenuLabel data-slot="context-menu-label" {...props} />
}

function ContextMenuSeparator(props: React.ComponentProps<typeof DropdownMenuSeparator>) {
  return <DropdownMenuSeparator data-slot="context-menu-separator" {...props} />
}

function ContextMenuItem({
  command,
  onClick,
  disabled,
  ...props
}: React.ComponentProps<typeof DropdownMenuItem> & {
  /** onCommand 로 전달할 명령 이름. */
  command: string
}) {
  const context = React.useContext(ContextMenuContext)
  return (
    <DropdownMenuItem
      data-slot="context-menu-item"
      data-command={command}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event)
        if (disabled || !context) return
        context.onCommand?.(command, context.point)
      }}
      {...props}
    />
  )
}

/**
 * Shift+F10 · ContextMenu 키를 메뉴 요청으로 바꾼다. 그 밖의 키는 null.
 * 좌표는 대상(포커스된 요소)의 사각형 중심이다. 대상에 getBoundingClientRect 가 없으면 null.
 */
function contextMenuRequestFromKey(event: {
  key: string
  shiftKey: boolean
  target: EventTarget | null
}): ContextMenuRequest | null {
  const isMenuKey = event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)
  if (!isMenuKey) return null
  const target = event.target as Partial<Element> | null
  if (!target || typeof target.getBoundingClientRect !== "function") return null
  const rect = target.getBoundingClientRect()
  return {
    point: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    source: "keyboard",
    target: target as Element,
  }
}

function ContextMenuArea({
  onMenuRequest,
  openOnDoubleClick = false,
  disabled = false,
  onContextMenu,
  onDoubleClick,
  onKeyDown,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** 메뉴를 열어 달라는 몸짓(우클릭 · 두 번 클릭 · Shift+F10 · ContextMenu 키)이 있을 때. */
  onMenuRequest: (request: ContextMenuRequest) => void
  /** 두 번 클릭도 요청으로 친다. */
  openOnDoubleClick?: boolean
  /** 요청을 내지 않고 브라우저 기본 동작에 맡긴다. */
  disabled?: boolean
}) {
  // 호출부 처리기가 막았을 때만 요청을 거른다. 열린 메뉴의 문서 리스너가 먼저 막은 우클릭은
  // 새 지점에서 다시 여는 요청으로 이어져야 하므로, 처리기 전후의 defaultPrevented 를 비교한다.
  function callerPrevented<E extends React.SyntheticEvent>(
    event: E,
    handler: ((event: E) => void) | undefined
  ) {
    const before = event.defaultPrevented
    handler?.(event)
    return !before && event.defaultPrevented
  }

  return (
    <div
      data-slot="context-menu-area"
      role="group"
      tabIndex={0}
      className={cn("rounded-container ui-focus", className)}
      onContextMenu={(event) => {
        if (callerPrevented(event, onContextMenu) || disabled) return
        event.preventDefault()
        onMenuRequest({
          point: { x: event.clientX, y: event.clientY },
          source: "pointer",
          target: event.target as Element,
        })
      }}
      onDoubleClick={(event) => {
        if (callerPrevented(event, onDoubleClick) || disabled || !openOnDoubleClick) return
        onMenuRequest({
          point: { x: event.clientX, y: event.clientY },
          source: "double-click",
          target: event.target as Element,
        })
      }}
      onKeyDown={(event) => {
        if (callerPrevented(event, onKeyDown) || disabled) return
        const request = contextMenuRequestFromKey(event)
        if (!request) return
        event.preventDefault()
        onMenuRequest(request)
      }}
      {...props}
    />
  )
}

export {
  ContextMenu,
  ContextMenuArea,
  ContextMenuGroup,
  ContextMenuLabel,
  ContextMenuItem,
  ContextMenuSeparator,
  contextMenuRequestFromKey,
}
export type { ContextMenuPoint, ContextMenuRequest }
