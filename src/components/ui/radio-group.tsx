"use client"

/**
 * RadioGroup — 새 화면에서 쓰지 않는다. 대신 radio-list · radio-card 를 쓴다.
 *
 * shadcn/ui radio-group (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   RadioGroup·RadioGroupItem
 *
 * 토큰
 *   시각 상자 size-control-icon rounded-full · 타깃 size-control-xs / 터치 44px · 1px border-input-strong · 선택 점 bg-primary
 *
 * 상태
 *   미선택 / 선택 / disabled / invalid
 *
 * 키보드·ARIA
 *   Base UI RadioGroup — 화살표 키 이동, 숨은 input 으로 폼 제출
 *
 * 수용 기준
 *   - 한 묶음 안에서 하나만 선택된다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { cn } from "@/lib/utils"

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("grid w-full gap-2", className)}
      {...props}
    />
  )
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn(
        "group/radio-group-item peer ui-control ui-focus relative flex size-control-xs shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed data-disabled:cursor-not-allowed",
        className
      )}
      {...props}
    >
      <span data-slot="radio-group-box" className="relative flex size-control-icon shrink-0 items-center justify-center rounded-full border border-input-strong transition-colors duration-fast group-data-checked/radio-group-item:border-primary group-data-checked/radio-group-item:bg-primary group-aria-invalid/radio-group-item:border-destructive group-data-disabled/radio-group-item:bg-muted">
        <RadioPrimitive.Indicator data-slot="radio-group-indicator" className="flex size-full items-center justify-center">
          <span className="ui-forced-dot size-2 rounded-full bg-primary-foreground group-data-disabled/radio-group-item:bg-mute" />
        </RadioPrimitive.Indicator>
      </span>
    </RadioPrimitive.Root>
  )
}

export { RadioGroup, RadioGroupItem }
