"use client"

/**
 * shadcn/ui checkbox (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   24px 타깃 안의 16px 체크 상자. 터치는 실제 타깃이 44px로 넓어진다.
 *
 * 토큰
 *   시각 상자 size-control-icon rounded-inner(4px), 실제 타깃 size-control-xs / 터치 44px · 1px border-input-strong · 체크 시 bg-primary text-primary-foreground · 비활성 bg-muted text-mute
 *
 * 상태
 *   미선택 / 선택 / indeterminate / disabled / invalid
 *
 * 키보드·ARIA
 *   Base UI Checkbox — Space 로 토글, 숨은 input 으로 폼 제출
 *
 * 수용 기준
 *   - 선택은 체크, 부분 선택은 가로선으로 구분한다. 비활성 색은 부분 선택보다 우선한다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { cn } from "@/lib/utils"
import { CheckIcon, MinusIcon } from "lucide-react"

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "group/checkbox peer ui-control ui-focus relative flex size-control-xs shrink-0 items-center justify-center rounded-inner disabled:cursor-not-allowed data-disabled:cursor-not-allowed",
        className
      )}
      {...props}
    >
      <span data-slot="checkbox-box" className="flex size-control-icon shrink-0 items-center justify-center rounded-inner border border-input-strong transition-colors duration-fast group-data-checked/checkbox:border-primary group-data-checked/checkbox:bg-primary group-data-checked/checkbox:text-primary-foreground group-data-indeterminate/checkbox:border-primary group-[[data-indeterminate]:not([data-disabled])]/checkbox:bg-primary group-[[data-indeterminate]:not([data-disabled])]/checkbox:text-primary-foreground group-aria-invalid/checkbox:border-destructive group-data-disabled/checkbox:bg-muted group-data-disabled/checkbox:text-mute">
        <CheckboxPrimitive.Indicator
          data-slot="checkbox-indicator"
          className="grid place-content-center text-current transition-none [&>svg]:size-control-icon-sm"
          render={(indicatorProps, state) => (
            <span {...indicatorProps}>
              {state.indeterminate
                ? <MinusIcon data-slot="checkbox-mixed" aria-hidden="true" />
                : <CheckIcon data-slot="checkbox-check" aria-hidden="true" />}
            </span>
          )}
        />
      </span>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
