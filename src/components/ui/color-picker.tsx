"use client"

import * as React from "react"
import { CheckIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

/**
 * ColorPicker — 팔레트와 색상 미세 조정
 *
 * 해부도
 *   legend · 미리보기와 HEX 입력 · 색상표 · 색조/채도/명도/불투명도 슬라이더
 * 토큰
 *   rounded-control · border-input-strong · text-foreground · ui-focus.
 *   견본과 슬라이더의 색은 사용자가 고르는 데이터에서 계산한다.
 * 상태
 *   기본 / 선택(체크 표시) / 편집 중 / 잘못된 HEX / 비활성 / 초기화
 * 키보드·ARIA
 *   이름 있는 fieldset, 색 이름과 aria-pressed가 있는 버튼, 단위가 있는 슬라이더.
 *   방향키로 각 채널 조정. HEX 편집 중 Escape로 마지막 색 복구.
 * 수용 기준
 *   제어·비제어 모두 HEX 6자리 또는 알파 포함 8자리를 쓴다.
 *   불투명할 때는 6자리를 전달한다. 초기값을 포함해 유효하지 않은 입력은 제출을 막는다.
 */

type ColorPickerProps = {
  label: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  name?: string
  disabled?: boolean
  className?: string
}

type Color = { hue: number; saturation: number; brightness: number; opacity: number }

const channels = [
  ["hue", "색조", 360, "°"],
  ["saturation", "채도", 100, "%"],
  ["brightness", "명도", 100, "%"],
  ["opacity", "불투명도", 100, "%"],
] as const

// RGB → HSV. 연산 도중에는 반올림하지 않아 알파를 움직여도 원본 RGB가 유지된다.
function parseHex(value?: string): Color | undefined {
  if (!value || !/^#[\da-f]{6}([\da-f]{2})?$/i.test(value)) return
  const [r, g, b, a = 1] = value.slice(1).match(/../g)!.map((pair) => parseInt(pair, 16) / 255)
  const max = Math.max(r, g, b)
  const range = max - Math.min(r, g, b)
  let sector = 0
  if (range > 0) {
    if (max === r) sector = (g - b) / range
    else if (max === g) sector = 2 + (b - r) / range
    else sector = 4 + (r - g) / range
  }
  return {
    hue: (sector * 60 + 360) % 360,
    saturation: max === 0 ? 0 : 100 * range / max,
    brightness: max * 100,
    opacity: a * 100,
  }
}

function toHex({ hue, saturation, brightness, opacity }: Color) {
  const byte = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0")
  const rgb = [5, 3, 1].map((offset) => {
    const k = (offset + hue / 60) % 6
    return byte(brightness / 100 * (1 - saturation / 100 * Math.max(0, Math.min(k, 4 - k, 1))))
  })
  return "#" + rgb.join("") + (opacity === 100 ? "" : byte(opacity / 100))
}

const hues = [
  ["빨강", 0], ["주황", 30], ["노랑", 50], ["초록", 135],
  ["청록", 175], ["파랑", 215], ["보라", 265], ["분홍", 325],
] as const
const palette: Array<[string, Color]> = hues.map(([label, hue]) => [
  label, { hue, saturation: 80, brightness: 90, opacity: 100 },
])
palette.push(
  ["검정", { hue: 0, saturation: 0, brightness: 0, opacity: 100 }],
  ["진회색", { hue: 0, saturation: 0, brightness: 35, opacity: 100 }],
  ["연회색", { hue: 0, saturation: 0, brightness: 75, opacity: 100 }],
  ["흰색", { hue: 0, saturation: 0, brightness: 100, opacity: 100 }],
)
const initial = palette[5][1]

// 미지정일 때만 기본색을 쓴다. 명시한 빈 값과 잘못된 HEX는 직접 고칠 수 있게 남긴다.
function readColor(value?: string) {
  return value === undefined ? initial : parseHex(value) ?? value
}

function channelFill(color: Color, channel: keyof Color, max: number) {
  const base = channel === "hue"
    ? { ...color, saturation: 100, brightness: 100, opacity: 100 }
    : { ...color, opacity: 100 }
  const stops = channel === "hue" ? [0, 60, 120, 180, 240, 300, max] : [0, max]
  return `linear-gradient(to right, ${stops.map((stop) => toHex({ ...base, [channel]: stop })).join(", ")})`
}

function ColorPicker({
  label, name, value, defaultValue, onValueChange, disabled, className,
}: ColorPickerProps) {
  const id = React.useId()
  const group = React.useRef<HTMLFieldSetElement>(null)
  const [local, setLocal] = React.useState(() => readColor(value ?? defaultValue))
  const [draft, setDraft] = React.useState<{ base: string; text: string } | null>(null)
  // 같은 HEX로 되돌아오는 제어 입력도 무채색의 색조와 투명도 조절 전의 정밀도를 보존한다.
  const selected = value === undefined ? local : readColor(value)
  const hex = typeof selected === "string" ? selected : toHex(selected)
  const color = typeof selected === "string" ? initial
    : typeof local !== "string" && toHex(local) === hex ? local : selected
  const editing = draft?.base === hex
  const invalid = editing || typeof selected === "string"

  React.useEffect(() => {
    const form = group.current?.form
    if (!form) return
    function reset(event: Event) {
      queueMicrotask(() => {
        if (event.defaultPrevented) return
        setLocal(readColor(value ?? defaultValue))
        setDraft(null)
      })
    }
    form.addEventListener("reset", reset)
    return () => form.removeEventListener("reset", reset)
  }, [defaultValue, value])

  function select(next: Color) {
    setDraft(null)
    setLocal(next)
    const output = toHex(next)
    if (hex !== output) onValueChange?.(output)
  }

  return (
    <fieldset ref={group} data-slot="color-picker" disabled={disabled} className={cn("w-full min-w-0", className)}>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-control shrink-0 overflow-hidden rounded-control border border-input-strong"
            style={{
              backgroundImage: "conic-gradient(var(--border) 25%, var(--background) 0 50%, var(--border) 0 75%, var(--background) 0)",
              backgroundSize: "calc(var(--spacing) * 2) calc(var(--spacing) * 2)",
            }}
          >
            {typeof selected !== "string" && <span className="block size-full" style={{ backgroundColor: hex }} />}
          </span>
          <Input
            aria-label={`${label} HEX`}
            aria-invalid={invalid}
            aria-describedby={invalid ? id : undefined}
            className="font-mono"
            name={invalid ? undefined : name}
            value={editing ? draft.text : hex}
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
            required
            pattern="#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?"
            onChange={(event) => {
              const text = event.currentTarget.value
              const parsed = parseHex(text)
              if (parsed) select(parsed)
              else setDraft({ base: hex, text })
            }}
            onKeyDown={(event) => {
              if (editing && event.key === "Escape") {
                event.preventDefault()
                setDraft(null)
              }
            }}
          />
        </div>
        {invalid && <p id={id} className="text-sm text-destructive"># 뒤에 16진수 6자리 또는 8자리를 입력하세요.</p>}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {palette.map(([title, swatch]) => {
            const code = toHex(swatch)
            return (
              <Button
                key={code}
                type="button"
                variant="outline"
                size="icon"
                className="w-full"
                data-slot="color-swatch"
                data-color={code}
                disabled={disabled}
                style={{ backgroundColor: code }}
                aria-label={`${title} ${code}`}
                aria-pressed={hex === code}
                onClick={() => select(swatch)}
              >
                {hex === code && <CheckIcon className="rounded-full bg-background text-foreground" aria-hidden="true" />}
              </Button>
            )
          })}
        </div>
        <div className="grid gap-1">
          {channels.map(([key, title, max, unit]) => {
            const amount = Math.round(color[key])
            return (
              <div key={key} className="flex items-center gap-3 text-sm">
                <span className="w-14 shrink-0">{title}</span>
                <Slider
                  className="min-w-0 [&>div]:min-h-8 pointer-coarse:[&>div]:min-h-control-touch [&_[data-slot=slider-track]]:[background-image:var(--channel-fill)] [&_[data-slot=slider-range]]:bg-transparent"
                  style={{ "--channel-fill": channelFill(color, key, max) } as React.CSSProperties}
                  disabled={disabled}
                  max={max}
                  value={[amount]}
                  getAriaLabel={() => `${label} ${title}`}
                  getAriaValueText={() => `${amount}${unit}`}
                  onValueChange={(next) => select({ ...color, [key]: typeof next === "number" ? next : next[0] })}
                />
                <span className="w-12 shrink-0 text-right tabular-nums">{amount}{unit}</span>
              </div>
            )
          })}
        </div>
      </div>
    </fieldset>
  )
}

export { ColorPicker }
