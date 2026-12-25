import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/utils"

/**
 * Input — 한 줄 입력 (design.md 적용 차이 11–15)
 *
 * 해부도
 *   Base UI Input이 네이티브 input을 렌더한다.
 * 토큰
 *   bg-background · text-foreground · border-input-strong · rounded-control · h-control · ui-focus
 * 상태
 *   기본 / focus / aria-invalid(값 글자는 foreground 그대로) / disabled(text-mute) / readOnly
 * 키보드·ARIA
 *   네이티브 폼 제출·label·description 연결 보존. 붙여넣기를 막지 않는다.
 * 수용 기준
 *   기본 36px, compact 범위 32px. 터치 최소 44px와 입력 글자 16px.
 *   오류는 border-destructive, 포커스는 불투명 2px outline 한 겹.
 */

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "ui-control ui-text-entry h-control w-full min-w-0 rounded-control border border-input-strong bg-background px-4 py-1 text-base text-foreground transition-colors duration-fast ui-focus file:inline-flex file:h-control-xs file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-mute aria-invalid:border-destructive dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 tone-app:not-data-[slot=input-group-control]:px-3 tone-app:font-normal tone-app:dark:not-data-[slot=input-group-control]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

export { Input }
