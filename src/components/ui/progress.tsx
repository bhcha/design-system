"use client"

/**
 * shadcn/ui progress (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본에 단계 막대 ProgressSteps 를 더했다.
 *
 * 해부도
 *   Root ─ (Label · Value) · Track(pill) ─ Indicator
 *   ProgressSteps[role=img] ─ (글자) · 트랙 ─ 막대 × steps(지난 · 현재 · 남은)
 *
 * 토큰
 *   트랙 h-1 rounded-full bg-border(hairline) · 채움 bg-primary · 라벨 text-sm font-medium · 값 text-sm text-muted-foreground tabular-nums
 *   ProgressSteps — 막대 h-1 rounded-full · 현재 w-6 bg-primary · 지난 w-3 bg-charcoal · 남은 w-3 bg-mute · 글자 text-xs text-charcoal tabular-nums
 *   밝은 테마에서 남은 막대는 바탕 대비 2.5:1 이다. 단계 수를 눈으로 꼭 전해야 하면 글자(children)를 함께 둔다.
 *
 * 상태
 *   진행 중(value) / 완료(100) / 불확정(value=null)
 *   ProgressSteps — 막대마다 data-state=past | current | upcoming. 단계가 바뀌면 길이와 색이 옮겨 간다. 완료 상태는 없다.
 *
 * 키보드·ARIA
 *   Base UI Progress — role=progressbar · aria-valuenow. ProgressLabel 이 이름이 된다(없으면 aria-label).
 *   ProgressSteps — role=img · aria-label(기본 "3단계 중 2단계"). 안쪽은 모두 aria-hidden 이고 포커스를 받지 않는다.
 *   단계가 바뀌었다는 알림(live region)은 넣지 않는다. 단계를 바꾸는 화면이 맡는다.
 *
 * 수용 기준
 *   - 트랙과 채움이 hairline 위에서 구분된다.
 *   - 진행 막대에 이름이 있다.
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 *   - ProgressSteps: 낭독기에는 이름 한 번("3단계 중 2단계")만 읽히고 막대와 보이는 글자는 읽히지 않는다.
 *   - ProgressSteps: 현재 단계는 길이로, 지난 · 남은 단계는 자리로도 구분된다(색에만 기대지 않는다. 강제 색상에서도 보인다).
 *   - ProgressSteps: 범위를 벗어난 current 는 첫 · 마지막 단계로 붙고, steps 가 1 미만이면 그리지 않는다.
 *   - ProgressSteps: 좁은 폭에서 막대가 줄어들 뿐 넘치거나 두 줄이 되지 않는다.
 */
import * as React from "react"
import { Progress as ProgressPrimitive } from "@base-ui/react/progress"
import { cn } from "@/lib/utils"

function Progress({
  className,
  children,
  value,
  ...props
}: ProgressPrimitive.Root.Props) {
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      className={cn("flex flex-wrap gap-3", className)}
      {...props}
    >
      {children}
      <ProgressTrack>
        <ProgressIndicator />
      </ProgressTrack>
    </ProgressPrimitive.Root>
  )
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      className={cn(
        "relative flex h-1 w-full items-center overflow-x-hidden rounded-full bg-border",
        className
      )}
      data-slot="progress-track"
      {...props}
    />
  )
}

function ProgressIndicator({
  className,
  ...props
}: ProgressPrimitive.Indicator.Props) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      className={cn("h-full bg-primary transition-all", className)}
      {...props}
    />
  )
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
  return (
    <ProgressPrimitive.Label
      className={cn("text-sm font-medium", className)}
      data-slot="progress-label"
      {...props}
    />
  )
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
  return (
    <ProgressPrimitive.Value
      className={cn(
        "ml-auto text-sm text-muted-foreground tabular-nums",
        className
      )}
      data-slot="progress-value"
      {...props}
    />
  )
}

type ProgressStepsProps = Omit<React.ComponentProps<"div">, "role" | "children"> & {
  /** 전체 단계 수. 1 미만이거나 유한한 수가 아니면 그리지 않는다. */
  steps: number
  /** 현재 단계. 1부터 센다. 범위를 벗어나면 첫 · 마지막 단계로 붙는다. */
  current: number
  /** 낭독기에 읽히는 글자. 기본은 `${steps}단계 중 ${current}단계`. */
  "aria-label"?: string
  /** 막대 앞에 보이는 글자(예: "2 / 3 단계"). 낭독되지 않는다. */
  children?: React.ReactNode
}

const stepBarClass = {
  past: "w-3 bg-charcoal ui-forced-dot tone-app:w-4.5",
  current: "w-6 bg-primary ui-forced-dot tone-app:w-7",
  upcoming: "w-3 bg-mute ui-forced-surface tone-app:w-4.5 tone-app:bg-border",
}

function ProgressSteps({
  steps,
  current,
  className,
  children,
  "aria-label": ariaLabel,
  ...props
}: ProgressStepsProps) {
  const total = Math.floor(steps)
  if (!Number.isFinite(total) || total < 1) return null
  const raw = Math.floor(current)
  const now = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), total) : 1
  const hasLabel = children != null && typeof children !== "boolean" && children !== ""

  return (
    <div
      data-slot="progress-steps"
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1",
        className
      )}
      {...props}
      role="img"
      aria-label={ariaLabel || `${total}단계 중 ${now}단계`}
    >
      {hasLabel ? (
        <span
          data-slot="progress-steps-label"
          aria-hidden="true"
          className="shrink-0 text-xs text-charcoal tabular-nums tone-app:text-muted-foreground"
        >
          {children}
        </span>
      ) : null}
      <span
        data-slot="progress-steps-track"
        aria-hidden="true"
        className="flex max-w-full min-w-0 items-center gap-1 tone-app:gap-1.5"
      >
        {Array.from({ length: total }, (_, index) => {
          const step = index + 1
          const state = step < now ? "past" : step === now ? "current" : "upcoming"
          return (
            <span
              key={index}
              data-slot="progress-steps-bar"
              data-state={state}
              className={cn(
                "h-1 min-w-1 shrink rounded-full transition-all",
                stepBarClass[state]
              )}
            />
          )
        })}
      </span>
    </div>
  )
}

export {
  Progress,
  ProgressTrack,
  ProgressIndicator,
  ProgressLabel,
  ProgressValue,
  ProgressSteps,
}
