"use client"

/**
 * shadcn/ui scroll-area (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   스스로 스크롤하는 영역 + 얇은 스크롤바. 스크롤바는 영역의 오른쪽 끝에서 내용 위에 겹쳐 놓인다
 *
 * 토큰
 *   스크롤바 bg-border · rounded-full · 폭 w-2.5
 *   stable 의 빈 자리 pe-2.5 — 스크롤바 폭과 같은 값이어야 한다. 한쪽을 바꾸면 함께 바꾼다
 *
 * 상태
 *   스크롤 / 스크롤 없음
 *   scrollbarGutter: overlay(기본 — 막대가 내용 위에 겹친다) /
 *     stable(막대 폭만큼 오른쪽을 늘 비운다. 넘치지 않아도 비워 두어 내용 폭이 바뀌지 않는다)
 *
 * 키보드·ARIA
 *   Base UI ScrollArea — 뷰포트가 tabIndex=0 이라 Tab 으로 들어가 화살표로 스크롤한다
 *   포커스 링은 스크롤바까지 감싼다. scrollbarGutter 는 Tab 순서와 이름을 바꾸지 않는다
 *
 * 수용 기준
 *   - 내용이 넘칠 때만 스크롤바가 보인다
 *   - scrollbarGutter 를 주지 않으면 overlay 이고, 내용 폭이 뷰포트 폭과 같다
 *   - stable 은 세로로 넘칠 때 내용의 오른쪽 끝이 스크롤바의 왼쪽 끝을 넘지 않는다(기본 · compact 밀도)
 *   - stable 의 내용 폭은 넘칠 때와 넘치지 않을 때가 같다
 *   - 폭을 꽉 채우는 글 · 그림에는 stable 을 쓴다. 내용에 따로 준 오른쪽 여백은 지운다
 *   - 한계: 가로로도 넘치면 stable 이어도 가로 스크롤 중간에는 내용이 스크롤바와 겹친다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area"
import { cn } from "@/lib/utils"

type ScrollAreaProps = ScrollAreaPrimitive.Root.Props & {
  /**
   * 세로 막대의 자리.
   * overlay — 막대가 내용 위에 겹친다(기본).
   * stable — 막대 폭만큼 오른쪽을 늘 비운다. 넘치지 않을 때도 비워 두어 내용 폭이 바뀌지 않는다.
   */
  scrollbarGutter?: "overlay" | "stable"
}

function ScrollArea({
  className,
  children,
  scrollbarGutter = "overlay",
  ...props
}: ScrollAreaProps) {
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn("relative", className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        data-slot="scroll-area-viewport"
        // 키보드 사용자가 스크롤할 수 있도록 뷰포트를 탭 순서에 넣는다(axe scrollable-region-focusable).
        tabIndex={0}
        className={cn(
          "size-full rounded-[inherit] transition-[color,box-shadow] ui-focus",
          scrollbarGutter === "stable" && "pe-2.5"
        )}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "flex touch-none p-px transition-colors select-none data-horizontal:h-2.5 data-horizontal:flex-col data-horizontal:border-t data-horizontal:border-t-transparent data-vertical:h-full data-vertical:w-2.5 data-vertical:border-l data-vertical:border-l-transparent",
        className
      )}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        data-slot="scroll-area-thumb"
        className="relative flex-1 rounded-full bg-border"
      />
    </ScrollAreaPrimitive.Scrollbar>
  )
}

export { ScrollArea, ScrollBar }
