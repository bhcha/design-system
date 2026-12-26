"use client"

/**
 * AudioWaveform — 음성 메모 하나를 다시 듣는 한 줄: 재생 버튼 · 파형 · 시간 · 빼기 (이슈 #125).
 * 소리를 읽거나 재생하지 않는다. 세기 값, 재생 여부, 위치, 길이는 모두 앱이 넘긴다. 시간 단위는 초다.
 *
 * 해부도
 *   루트(role=group) — variant outline(테두리 면) · plain(면 없음)
 *     ─ 재생/일시정지 버튼(Button ghost · icon-sm)
 *     ─ 파형 — 막대 × 폭에 들어가는 수 + 재생 위치 선. onSeek 이 있으면 Base UI Slider, 없으면 role=img
 *     ─ 시간(현재 / 전체) 또는 오류 글
 *     ─ 빼기 버튼(onRemove 가 있을 때)
 *
 * 토큰
 *   테두리 border-border · rounded-container · 여백 p-1. 버튼은 Button 그대로.
 *   재생한 막대와 위치 선 bg-foreground, 남은 막대 bg-muted-foreground · 어두운 쪽 bg-mute(둘 사이와 바탕 모두 3:1 이상).
 *   재생할 수 없을 때 버튼 글자 text-mute. 움직일 수 없을 때 재생한 막대 bg-mute · 남은 막대 bg-border. 시간 text-xs text-charcoal, 오류 text-destructive.
 *   막대 폭 w-0.5 · 간격 포함 w-1 · 높이 상자 h-6 · 누르는 자리 h-control-sm(터치 h-control-touch). 새 토큰 없음.
 *   막대의 높이와 위치 선의 자리는 데이터라 인라인 % 다.
 *
 * 상태
 *   멈춤 / 재생 중 / 끌고 있음(놓을 때까지 끄는 값을 보인다) / 길이 확인 전(--:-- / --:--) /
 *   불러오는 중(버튼 스피너) / 재생할 수 없음(오류 글, 빼기는 된다) / 비활성(빼기도 막힌다) / 보기만(onSeek 없음)
 *
 * 키보드·ARIA
 *   Tab 은 재생 → 파형 → 빼기. 재생 버튼의 이름은 누르면 일어날 일이다(aria-pressed 없음).
 *   파형은 role=slider(input[type=range]) 이고 aria-valuetext 가 보이는 시간 글자와 같다.
 *   ← → ↑ ↓ seekStep(1초), Shift+방향키 · PageUp · PageDown seekLargeStep(5초), Home · End 양 끝.
 *   누르거나 끌면 간격과 상관없이 그 자리로 간다. 시간축은 dir 과 상관없이 왼쪽에서 오른쪽이다.
 *   오류와 불러오는 중은 role=status 로 알린다. 재생 중의 시간은 알리지 않는다.
 *   파형에 포커스가 있는 채로 움직일 수 없게 되면 재생 버튼으로 옮긴다(disabled 는 버튼도 막혀 옮길 곳이 없다).
 *
 * 수용 기준
 *   - 폭이 좁으면 막대 수를 줄이고(구간의 최대값) 가로로 넘치지 않는다. 더 좁으면 시간 글자를 … 로 줄인다.
 *   - 세기는 0~100 으로 자르고 NaN 은 0 이다. 빈 배열이면 낮은 점 줄이다.
 *   - 길이가 유한한 양수가 아니면 NaN · Infinity 를 그리지 않고 옮길 수 없다.
 *   - 재생한 부분은 색과 위치 선 두 가지로 구별되고 강제 색상 모드에서도 구별된다.
 *   - 색 · 곡률은 globals.css 의 시맨틱 토큰에서만 나온다.
 */
import * as React from "react"
import { DirectionProvider } from "@base-ui/react/direction-provider"
import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { CircleAlert, Pause, Play, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type AudioWaveformLabels = {
  play: string
  pause: string
  /** 파형의 이름. */
  seek: string
  /** 빼기 버튼 이름의 뒤 — `{label} {remove}`. */
  remove: string
  loading: string
  error: string
  /** 길이를 모를 때 시간 대신 읽는 글. */
  unknownTime: string
}

type AudioWaveformProps = Omit<
  React.ComponentProps<"div">,
  "children" | "role" | "aria-label" | "aria-labelledby"
> & {
  /** 줄의 이름. 예: "음성 메모". */
  label: string
  /** 세기 값 0~100. 개수는 자유다. 가장 큰 값에 맞춰 키우지 않는다. */
  peaks: readonly number[]
  playing: boolean
  /** 재생 버튼을 누르면 바꿀 값으로 부른다. 끝난 뒤 처음으로 돌리는 일은 앱이 한다. */
  onPlayingChange: (playing: boolean) => void
  /** 재생 위치(초). */
  currentTime: number
  /** 전체 길이(초). 유한한 양수가 아니면 길이 확인 전이다. */
  duration: number | null | undefined
  /** 주면 파형으로 위치를 옮긴다. 끄는 동안 이어서 부른다. 없으면 보기만 한다. */
  onSeek?: (seconds: number) => void
  /** 끌기를 놓거나 키를 눌러 위치가 정해졌을 때 한 번 부른다. */
  onSeekCommit?: (seconds: number) => void
  /** 방향키 간격(초). */
  seekStep?: number
  /** Shift+방향키 · PageUp · PageDown 간격(초). */
  seekLargeStep?: number
  /** 주면 빼기 버튼을 그린다. 뺀 뒤의 포커스는 앱이 옮긴다. */
  onRemove?: () => void
  status?: "ready" | "loading" | "error"
  disabled?: boolean
  /** plain 은 Card · Item 안처럼 이미 면이 있는 자리에 쓴다. */
  variant?: "outline" | "plain"
  labels?: Partial<AudioWaveformLabels>
}

const DEFAULT_LABELS: AudioWaveformLabels = {
  play: "재생",
  pause: "일시정지",
  seek: "재생 위치",
  remove: "빼기",
  loading: "소리를 불러오는 중",
  error: "재생할 수 없음",
  unknownTime: "길이 확인 전",
}

/** 폭을 재기 전(서버 렌더 포함)에 그리는 막대 수의 위. */
const UNMEASURED_BARS = 64
/** 빈 배열일 때의 점 수. */
const EMPTY_BARS = 32
/** 포인터가 옮기는 가장 작은 간격(초). 방향키 간격은 seekStep 이 따로 정한다. */
const FINE_STEP = 0.01

function positive(value: number | null | undefined, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback
}

/** 없는 값 · 빈 글자 · 공백뿐인 글자는 기본값으로 돌린다. */
function resolveLabels(labels: Partial<AudioWaveformLabels> | undefined): AudioWaveformLabels {
  const next = { ...DEFAULT_LABELS }
  for (const key of Object.keys(next) as (keyof AudioWaveformLabels)[]) {
    const value = labels?.[key]
    if (value && value.trim() !== "") next[key] = value
  }
  return next
}

/** 초 → `mm:ss`(1시간 이상이거나 withHours 면 `h:mm:ss`). 초는 내림. */
function formatAudioTime(seconds: number, withHours = false): string {
  const total = Math.floor(seconds)
  const pad = (n: number) => String(n).padStart(2, "0")
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
  return withHours || total >= 3600 ? `${Math.floor(total / 3600)}:${rest}` : rest
}

/** 0~100 으로 자른다. NaN 은 0, 빈 배열은 0 으로 채운 점 줄. */
function normalizeAudioPeaks(peaks: readonly number[]): number[] {
  if (peaks.length === 0) return Array.from({ length: EMPTY_BARS }, () => 0)
  return peaks.map((peak) => (Number.isNaN(peak) ? 0 : Math.min(100, Math.max(0, peak))))
}

/** 막대 수에 맞춰 묶는다. 짧은 말소리가 사라지지 않게 구간의 최대값을 쓴다. */
function resampleAudioPeaks(peaks: readonly number[], count: number): number[] {
  if (count >= peaks.length) return [...peaks]
  return Array.from({ length: count }, (_, index) => {
    const from = Math.floor((index * peaks.length) / count)
    const to = Math.floor(((index + 1) * peaks.length) / count)
    let highest = 0
    for (let at = from; at < to; at += 1) highest = Math.max(highest, peaks[at])
    return highest
  })
}

/** 폭에 들어가는 막대 수. pitch 는 막대와 간격을 더한 폭이고 간격은 그 절반이다. */
function audioWaveformBarCount(width: number, pitch: number, total: number): number {
  if (!(width > 0) || !(pitch > 0)) return Math.min(total, UNMEASURED_BARS)
  return Math.max(1, Math.min(total, Math.floor((width + pitch / 2) / pitch)))
}

/** 막대와 재생 위치. 파형을 옮길 수 있든 없든 모양이 같다. */
function Bars({ peaks, progress, dimmed }: { peaks: readonly number[]; progress: number; dimmed: boolean }) {
  const boxRef = React.useRef<HTMLSpanElement>(null)
  const pitchRef = React.useRef<HTMLSpanElement>(null)
  const [count, setCount] = React.useState(() => Math.min(peaks.length, UNMEASURED_BARS))
  const total = peaks.length

  React.useLayoutEffect(() => {
    const box = boxRef.current
    const pitch = pitchRef.current
    if (!box || !pitch) return
    const measure = () =>
      setCount(audioWaveformBarCount(box.clientWidth, pitch.getBoundingClientRect().width, total))
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [total])

  const bars = resampleAudioPeaks(peaks, count)
  return (
    <span
      ref={boxRef}
      aria-hidden="true"
      data-slot="audio-waveform-bars"
      className="pointer-events-none relative flex h-6 w-full items-center justify-between overflow-hidden"
    >
      <span ref={pitchRef} className="invisible absolute w-1" />
      {bars.map((peak, index) => {
        const played = (index + 0.5) / bars.length <= progress
        return (
          <span
            key={index}
            data-slot="audio-waveform-bar"
            data-state={played ? "played" : "rest"}
            className={cn(
              "min-h-0.5 w-0.5 min-w-0 rounded-full",
              played
                ? cn("ui-forced-dot", dimmed ? "bg-mute" : "bg-foreground")
                : cn(
                    "forced-colors:bg-[GrayText] forced-colors:forced-color-adjust-none",
                    dimmed ? "bg-border" : "bg-muted-foreground dark:bg-mute"
                  )
            )}
            style={{ height: `${peak}%` }}
          />
        )
      })}
    </span>
  )
}

function AudioWaveform({
  label,
  peaks,
  playing,
  onPlayingChange,
  currentTime,
  duration,
  onSeek,
  onSeekCommit,
  seekStep,
  seekLargeStep,
  onRemove,
  status = "ready",
  disabled = false,
  variant = "outline",
  labels: labelOverrides,
  className,
  ...props
}: AudioWaveformProps) {
  const labels = resolveLabels(labelOverrides)
  const errorId = React.useId()
  const toggleRef = React.useRef<HTMLButtonElement>(null)
  const seekFocusedRef = React.useRef(false)
  /** 끄는 동안의 값. 재생이 밀어 올리는 위치와 다투지 않게 놓을 때까지 이것을 보인다. */
  const [held, setHeld] = React.useState<number | null>(null)
  const lastSeekRef = React.useRef(0)

  const length = positive(duration, 0)
  const known = length > 0
  const ready = status === "ready" && !disabled
  const active = playing && ready
  const failed = status === "error"
  const seekDisabled = !ready || !known
  if (seekDisabled && held !== null) setHeld(null)

  const clamp = (seconds: number) => Math.min(length, Math.max(0, Number.isNaN(seconds) ? 0 : seconds))
  const position = clamp(held ?? currentTime)
  const progress = known ? position / length : 0
  const step = positive(seekStep, 1)
  const withHours = length >= 3600
  const timeText = known ? `${formatAudioTime(position, withHours)} / ${formatAudioTime(length, withHours)}` : "--:-- / --:--"
  const spokenTime = known ? timeText : labels.unknownTime

  const bars = React.useMemo(() => normalizeAudioPeaks(peaks), [peaks])

  // Base UI 는 비활성이 된 파형의 포커스를 먼저 뺀다. 그때의 blur 는 아래 onBlur 가 지나쳐 여기까지 남는다.
  React.useLayoutEffect(() => {
    if (!seekDisabled || !seekFocusedRef.current) return
    seekFocusedRef.current = false
    // 파형이 사라지며 blur 를 놓쳤을 수 있다. 다른 곳에 있는 포커스는 끌어오지 않는다.
    if (document.activeElement !== document.body) return
    toggleRef.current?.focus({ preventScroll: true })
  }, [seekDisabled])

  function seek(value: number, reason: string) {
    let next = value
    if (reason === "keyboard" || reason === "input-change") {
      // 방향키와 보조 기술의 한 칸은 FINE_STEP 만큼 온다. 화면이 정한 간격으로 넓힌다.
      const moved = value - position
      if (moved !== 0 && Math.abs(moved) < FINE_STEP * 2) next = position + Math.sign(moved) * step
    } else {
      setHeld(clamp(next))
    }
    lastSeekRef.current = clamp(next)
    onSeek?.(lastSeekRef.current)
  }

  const line = cn("w-0.5 rounded-full forced-colors:bg-[Highlight] forced-colors:forced-color-adjust-none", seekDisabled ? "bg-mute" : "bg-foreground")
  const picture = <Bars peaks={bars} progress={progress} dimmed={!ready} />

  return (
    <div
      {...props}
      role="group"
      aria-label={label}
      data-slot="audio-waveform"
      data-status={status}
      data-playing={active ? "" : undefined}
      className={cn(
        "flex w-full min-w-0 items-center gap-2",
        variant === "outline" && "rounded-container border border-border p-1",
        variant === "outline" && !onRemove && "pe-3",
        className
      )}
    >
      <Button
        ref={toggleRef}
        variant="ghost"
        size="icon-sm"
        data-slot="audio-waveform-toggle"
        aria-label={active ? labels.pause : labels.play}
        aria-describedby={failed ? errorId : undefined}
        loading={status === "loading"}
        loadingLabel={labels.loading}
        disabled={disabled || failed}
        focusableWhenDisabled={failed && !disabled}
        className={cn(failed && "text-mute hover:bg-transparent hover:text-mute")}
        onClick={() => onPlayingChange(!active)}
      >
        {active ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </Button>

      {onSeek ? (
        <DirectionProvider direction="ltr">
          <SliderPrimitive.Root
            dir="ltr"
            onFocus={() => {
              seekFocusedRef.current = true
            }}
            onBlur={(event) => {
              if (!(event.target as HTMLInputElement).disabled) seekFocusedRef.current = false
            }}
            data-slot="audio-waveform-seek"
            className="min-w-8 flex-1"
            value={position}
            min={0}
            max={known ? length : 1}
            step={FINE_STEP}
            largeStep={positive(seekLargeStep, 5)}
            disabled={seekDisabled}
            onValueChange={(value, details) => seek(value, details.reason)}
            onValueCommitted={() => {
              setHeld(null)
              onSeekCommit?.(lastSeekRef.current)
            }}
          >
            <SliderPrimitive.Control
              data-slot="audio-waveform-control"
              className="relative flex h-control-sm w-full touch-none items-center rounded-control select-none ui-group-focus pointer-coarse:h-control-touch"
            >
              <SliderPrimitive.Track className="w-full">{picture}</SliderPrimitive.Track>
              <SliderPrimitive.Thumb
                data-slot="audio-waveform-thumb"
                getAriaLabel={() => labels.seek}
                getAriaValueText={() => spokenTime}
                className={cn("h-6", line)}
              />
            </SliderPrimitive.Control>
          </SliderPrimitive.Root>
        </DirectionProvider>
      ) : (
        <div
          role="img"
          dir="ltr"
          aria-label={`${labels.seek}, ${spokenTime}`}
          data-slot="audio-waveform-view"
          className="relative flex h-control-sm min-w-8 flex-1 items-center"
        >
          {picture}
          <span
            aria-hidden="true"
            className={cn("absolute h-6 -translate-x-1/2", line)}
            style={{ left: `${progress * 100}%` }}
          />
        </div>
      )}

      {failed ? null : (
        // 시간은 파형의 이름 · 값으로 읽힌다.
        <span
          aria-hidden="true"
          data-slot="audio-waveform-time"
          className="min-w-0 truncate text-xs text-charcoal tabular-nums"
        >
          {timeText}
        </span>
      )}
      <span
        role="status"
        data-slot="audio-waveform-status"
        className={cn(failed ? "flex min-w-0 items-center gap-1 text-xs text-destructive" : "sr-only")}
      >
        {failed ? (
          <>
            <CircleAlert aria-hidden="true" className="size-control-icon shrink-0" />
            <span id={errorId} className="truncate">
              {labels.error}
            </span>
          </>
        ) : status === "loading" ? (
          labels.loading
        ) : null}
      </span>

      {onRemove ? (
        <Button
          variant="ghost"
          size="icon-sm"
          data-slot="audio-waveform-remove"
          aria-label={`${label} ${labels.remove}`}
          disabled={disabled}
          onClick={onRemove}
        >
          <XIcon aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  )
}

export {
  AudioWaveform,
  audioWaveformBarCount,
  formatAudioTime,
  normalizeAudioPeaks,
  resampleAudioPeaks,
  type AudioWaveformLabels,
  type AudioWaveformProps,
}
