"use client"

/**
 * shadcn/ui switch (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   [ 트랙(pill) [썸(원)] ] — 켜면 썸이 오른쪽으로 간다
 *
 * 토큰
 *   트랙 rounded-full · 켜짐 bg-primary · 꺼짐 bg-hairline-strong(앱 톤 bg-input-strong) · 썸 bg-background
 *   size default 20×36px(h-5 w-9) · sm 16×28px(h-4 w-7) — 간격 토큰만 쓴다
 *   포커스 ui-focus · 실제 타깃 높이 24px / 터치 최소 44px · 가상 요소로 영역을 겹치지 않는다.
 *
 * 상태
 *   꺼짐 / 켜짐 / focus-visible / aria-invalid / disabled(트랙 bg-muted · 썸 bg-mute — opacity 아님)
 *
 * 키보드·ARIA
 *   Base UI Switch — role="switch" · aria-checked · Space 로 전환.
 *   Root 가 span 이라 `Label htmlFor` 로 이름이 붙지 않는다 → aria-label 또는
 *   aria-labelledby(라벨 텍스트의 id)로 이름을 준다.
 *
 * 수용 기준
 *   - 트랙·썸 모두 곡률 9999px.
 *   - 비활성은 opacity 가 아니라 토큰(bg-muted · bg-mute)이다.
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */
import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "@/lib/utils"

function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch ui-control ui-focus relative inline-flex h-control-xs shrink-0 items-center justify-center rounded-full data-[size=default]:w-10 data-[size=sm]:w-8 data-disabled:cursor-not-allowed",
        className
      )}
      {...props}
    >
      <span data-slot="switch-track" className="ui-forced-surface inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors duration-fast group-data-[size=default]/switch:h-5 group-data-[size=default]/switch:w-9 group-data-[size=sm]/switch:h-4 group-data-[size=sm]/switch:w-7 group-data-checked/switch:bg-primary group-data-unchecked/switch:bg-hairline-strong tone-app:group-[[data-unchecked]:not([data-disabled])]/switch:bg-input-strong group-data-disabled/switch:bg-muted group-data-disabled/switch:ring-1 group-data-disabled/switch:ring-border">
        <SwitchPrimitive.Thumb
          data-slot="switch-thumb"
          className="ui-forced-dot pointer-events-none block rounded-full bg-background transition-transform duration-fast group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 group-data-[size=default]/switch:data-checked:translate-x-4 group-data-[size=sm]/switch:data-checked:translate-x-3 data-unchecked:translate-x-0 group-data-disabled/switch:bg-mute"
        />
      </span>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
