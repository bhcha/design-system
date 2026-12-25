import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Textarea — 여러 줄 입력
 *
 * 해부도
 *   네이티브 textarea
 * 토큰
 *   bg-background · text-foreground · border-input-strong · rounded-control · px-4 py-2 · ui-focus
 * 상태
 *   기본 / focus / aria-invalid(값 글자는 foreground 그대로) / disabled(text-mute) / readOnly
 * 키보드·ARIA
 *   네이티브 textarea의 label/description과 붙여넣기 동작을 보존한다.
 * 수용 기준
 *   입력 계열 공통 8px 곡률. 오류 테두리와 2px 포커스를 함께 식별한다.
 *   터치 입력 글자는 16px 이상이며 사용자가 크기를 조절할 수 있다.
 */

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "ui-control ui-text-entry flex min-h-16 w-full rounded-control border border-input-strong bg-background px-4 py-2 text-base text-foreground transition-colors duration-fast ui-focus placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-mute aria-invalid:border-destructive dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 tone-app:not-data-[slot=input-group-control]:px-3 tone-app:font-normal tone-app:dark:not-data-[slot=input-group-control]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
