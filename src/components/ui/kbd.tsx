import { cn } from "@/lib/utils"

/**
 * shadcn/ui kbd (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   키보드 키 표시
 *
 * 토큰
 *   기본 톤 rounded-sm(6px) · bg-muted · text-xs font-medium(본문 글꼴) · 높이 20.
 *   앱 톤 높이 16 · rounded-inner(4px) · 좌우 6 · text-xs(12px) font-normal font-mono, 어두운 면 foreground 8%.
 *   툴팁 안은 두 톤이 같다.
 *
 * 상태
 *   정적
 *
 * 키보드·ARIA
 *   <kbd> 시맨틱
 *
 * 수용 기준
 *   - 한 줄
 *   - 앱 톤에서 글과 기호가 섞여도 한 줄이고 높이는 16 이다
 *   - 툴팁 안에서는 앱 톤에서도 기본 톤 모양이다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-sm bg-muted px-1 font-sans text-xs font-medium text-muted-foreground select-none in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 [&_svg:not([class*='size-'])]:size-3 tone-app:not-in-data-[slot=tooltip-content]:h-4 tone-app:not-in-data-[slot=tooltip-content]:min-w-4 tone-app:not-in-data-[slot=tooltip-content]:rounded-inner tone-app:not-in-data-[slot=tooltip-content]:px-1.5 tone-app:not-in-data-[slot=tooltip-content]:font-mono tone-app:not-in-data-[slot=tooltip-content]:font-normal tone-app:not-in-data-[slot=tooltip-content]:whitespace-nowrap tone-app:dark:not-in-data-[slot=tooltip-content]:bg-foreground/8",
        className
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup }
