"use client"

/**
 * shadcn/ui popover (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Popover·Trigger·Content·Header·Title·Description
 *   arrow: Content 의 트리거 쪽 변에 꼬리가 붙는다(말풍선). 기본은 꼬리가 없다.
 *
 * 토큰
 *   bg-popover · ring-1 ring-border shadow-popover · rounded-lg · shadow-popover (적용 차이 16)
 *   꼬리 bg-popover · border-border — 면과 테두리가 Content 와 이어진다. 그림자는 없다
 *
 * 상태
 *   닫힘 / 열림
 *   강제 색상에서 arrow 를 켜면 바깥선 대신 테두리로 Content 와 꼬리를 한 줄로 두른다
 *
 * 키보드·ARIA
 *   Base UI Popover — 모달 아님, Esc 로 닫힘
 *   Esc 로 닫히면 포커스가 트리거로 돌아온다. open · onOpenChange 로 앱 상태에서 제어할 수 있다.
 *   꼬리는 장식이다 — aria-hidden 이고 누름을 받지 않는다. 포커스와 Esc 는 꼬리가 없을 때와 같다.
 *   side 의 inline-start · inline-end 는 Base UI DirectionProvider 의 방향을 따른다. dir 속성과 함께 준다.
 *
 * 수용 기준
 *   - 배경을 가리지 않는다
 *   - Esc 로 닫은 뒤 document.activeElement 가 트리거다.
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 *   - 꼬리는 어느 쪽에 떠도, 창 가장자리에서 밀리거나 뒤집혀도 트리거를 가리킨다.
 *   - arrow 를 켜면 Content 에 overflow 를 주지 않는다. 꼬리가 잘린다. 스크롤은 안쪽 칸에 준다.
 */

import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { cn } from "@/lib/utils"
import { useDensity } from "@/components/ui/density"
import { useThemeScope } from "@/components/ui/theme-scope"

function Popover({ ...props }: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

/** 꼬리가 둥근 모서리에 걸치지 않게 띄우는 거리. --radius-container 의 가장 큰 값(앱 톤)보다 크다. */
const ARROW_PADDING = 16
const SIDE_OFFSET = 4
/** 꼬리가 튀어나온 만큼 더 띄워 트리거에 닿지 않게 한다. */
const ARROW_SIDE_OFFSET = 12

/** 위와 왼쪽에만 테두리가 있는 네모다. 그 모서리가 트리거를 향하게 돌리고 Content 의 변에 반쯤 걸친다. */
const arrowClassName = cn(
  "pointer-events-none -z-10 size-2.5 border-t border-l border-border bg-popover bg-clip-padding",
  "data-[side=bottom]:top-0 data-[side=bottom]:-translate-y-1/2 data-[side=bottom]:rotate-45",
  "data-[side=top]:bottom-0 data-[side=top]:translate-y-1/2 data-[side=top]:-rotate-135",
  "data-[side=right]:left-0 data-[side=right]:-translate-x-1/2 data-[side=right]:-rotate-45",
  "data-[side=left]:right-0 data-[side=left]:translate-x-1/2 data-[side=left]:rotate-135",
  "data-[side=inline-end]:start-0 data-[side=inline-end]:ltr:-translate-x-1/2 data-[side=inline-end]:ltr:-rotate-45 data-[side=inline-end]:rtl:translate-x-1/2 data-[side=inline-end]:rtl:rotate-135",
  "data-[side=inline-start]:end-0 data-[side=inline-start]:ltr:translate-x-1/2 data-[side=inline-start]:ltr:rotate-135 data-[side=inline-start]:rtl:-translate-x-1/2 data-[side=inline-start]:rtl:-rotate-45"
)

function PopoverContent({
  className,
  children,
  arrow = false,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = arrow ? ARROW_SIDE_OFFSET : SIDE_OFFSET,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<
    PopoverPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  > & {
    /** 트리거를 가리키는 꼬리를 단다. sideOffset 의 기본값도 꼬리만큼 커진다. */
    arrow?: boolean
  }) {
  const density = useDensity()
  const theme = useThemeScope()
  return (
    <PopoverPrimitive.Portal data-ui-density={density} data-ui-theme={theme}>
      <PopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        arrowPadding={arrow ? ARROW_PADDING : undefined}
        className="isolate z-50"
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "z-50 flex w-72 origin-(--transform-origin) flex-col gap-2.5 rounded-container bg-popover p-2.5 text-sm text-popover-foreground ring-1 ring-border shadow-popover outline-hidden duration-fast data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:duration-exit data-closed:ease-exit data-closed:fade-out-0 data-closed:zoom-out-95",
            arrow && "relative isolate forced-colors:border forced-colors:outline-none",
            className
          )}
          {...props}
        >
          {children}
          {arrow && (
            <PopoverPrimitive.Arrow data-slot="popover-arrow" className={arrowClassName} />
          )}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-0.5 text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: PopoverPrimitive.Description.Props) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
