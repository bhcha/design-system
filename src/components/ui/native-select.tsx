import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronDownIcon } from "lucide-react"

/**
 * NativeSelect — 네이티브 선택 컨트롤
 *
 * 해부도
 *   select + aria-hidden인 ▾ 표시자. className은 바깥 상자에 적용한다.
 * 토큰
 *   Input과 같은 rounded-control · h-control / sm / lg · ui-focus
 *   글자색 text-foreground 는 바깥 상자에 두고 select 가 물려받는다(비활성 text-mute · className 의 글자색도 바깥 상자의 것이다)
 * 상태
 *   기본 / focus / invalid(값 글자는 foreground 그대로) / disabled(text-mute)
 * 키보드·ARIA
 *   네이티브 select의 키보드·모바일·폼 제출 동작과 label/description을 보존한다.
 * 수용 기준
 *   기본 36px · sm 32px · lg 40px. 터치 최소 44px와 입력 글자 16px.
 *   포커스에도 border-input을 유지하고 오류는 border-destructive로 표현한다.
 */

type NativeSelectProps = Omit<React.ComponentProps<"select">, "size"> & {
  size?: "sm" | "default" | "lg"
}

function NativeSelect({
  className,
  size = "default",
  ...props
}: NativeSelectProps) {
  return (
    <div
      className={cn(
        "group/native-select relative w-fit text-foreground has-[select:disabled]:text-mute",
        className
      )}
      data-slot="native-select-wrapper"
      data-size={size}
    >
      <select
        data-slot="native-select"
        data-size={size}
        className={cn("ui-control ui-text-entry h-control w-full min-w-0 appearance-none rounded-control border border-input bg-background py-1 pr-10 pl-4 transition-colors duration-fast ui-focus select-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed aria-invalid:border-destructive data-[size=lg]:h-control-lg data-[size=sm]:h-control-sm data-[size=sm]:py-1 data-[size=sm]:pl-3 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50", size === "sm" ? "text-sm" : "text-base")}
        {...props}
      />
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-control-icon -translate-y-1/2 text-muted-foreground select-none" aria-hidden="true" data-slot="native-select-icon" />
    </div>
  )
}

function NativeSelectOption({
  className,
  ...props
}: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

function NativeSelectOptGroup({
  className,
  ...props
}: React.ComponentProps<"optgroup">) {
  return (
    <optgroup
      data-slot="native-select-optgroup"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
