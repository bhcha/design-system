"use client"

/**
 * DatePicker — 버튼에서 여는 달력으로 날짜(와 시간)를 고르는 칸 (이슈 #143)
 *
 * Popover · Button · Calendar(plain) · Select 의 조립이다. 여기서 정하는 것은 값, 확정하기 전의 값, 여닫기, 포커스뿐이다.
 *
 * 해부도
 *   Button(달력 아이콘 · 고른 날짜 또는 자리표시 글) → PopoverContent
 *     Calendar variant="plain" — 늘 여섯 줄이라 달을 넘겨도 높이와 화살표 자리가 그대로다
 *     아래 줄 — withTime: 시간 이름 · Select · 지우기 · 설정 / 날짜만: 값이 있을 때 지우기
 *   name 을 주면 숨은 input 이 값을 폼에 싣는다.
 *
 * 토큰
 *   Button outline(기본) 또는 ghost(도구 모음) · weight normal · 자리표시 글 text-muted-foreground
 *   앱 톤의 ghost 는 가리킴 · 펼침 · 포커스에서 글자색이 바뀌므로 자리표시 글도 버튼의 색을 따른다.
 *   팝오버 여백 p-3 + 칸 44px × 7 = 폭 332px · 줄 32px(Calendar plain) · 아래 줄 구분선 border-border
 *
 * 상태
 *   빈 값 / 값 있음 / 열림 / aria-invalid / disabled / readOnly(열리지 않지만 포커스를 받고 값을 폼에 싣는다)
 *   variant 는 버튼의 모양만 바꾼다. 가리킴 · 펼침 · 포커스 · 오류 · 비활성은 같은 variant 의 Button 과 같다.
 *   날짜만: 날짜를 누르면 바로 정해지고 닫힌다. 고른 날을 다시 누르면 값은 그대로이고 닫힌다.
 *   withTime: 날짜와 시간은 고르는 중의 값이고 설정을 눌러야 정해진다. Esc 나 바깥을 누르면 버린다.
 *   형식이 틀렸거나 달력에 없는 날(2026-02-30)은 빈 값으로 보인다. min · max 밖의 값은 고치지 않고 그대로 보인다.
 *
 * 키보드·ARIA
 *   열면 고른 날, 없으면 오늘, 둘 다 고를 수 없으면 그 달의 첫 고를 수 있는 날에 포커스가 간다.
 *   화살표로 날짜, PageUp/PageDown 으로 달, Home/End 로 주의 처음과 끝, Enter 로 고르기, Esc 로 닫기.
 *   닫히면 포커스가 버튼으로 돌아온다. 열려 있는 시간 목록에서 Esc 는 목록만 닫는다.
 *   버튼의 이름은 라벨이고 고른 날짜는 설명(aria-describedby)으로도 읽힌다 — 라벨이 버튼의 글자를 덮어도 값이 남는다.
 *
 * 수용 기준
 *   - 운영체제의 날짜 · 시간 선택기가 뜨지 않는다(type="date" · "time" 을 쓰지 않는다).
 *   - 폭 520 창에서 잘리지 않는다. 창이 달력보다 낮을 때만 팝오버 안에서 스크롤한다.
 *   - 버튼의 글자는 값에서만 만든다. "오늘"은 열 때 기기의 날짜로 읽어 서버와 어긋나지 않는다.
 *   - 색·곡률·크기는 globals.css 의 시맨틱 토큰에서만 나온다.
 */
import * as React from "react"
import { format as formatDate } from "date-fns"
import { CalendarIcon } from "lucide-react"
import type { DayPickerLocale } from "react-day-picker/locale"
import { ko } from "react-day-picker/locale/ko"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type DatePickerLabels = {
  /** 팝오버의 접근 가능한 이름 */
  dialog: string
  time: string
  apply: string
  clear: string
  am: string
  pm: string
}

const DEFAULT_LABELS: DatePickerLabels = {
  dialog: "날짜 선택",
  time: "시간",
  apply: "설정",
  clear: "지우기",
  am: "오전",
  pm: "오후",
}

function pickLabels(labels?: Partial<DatePickerLabels>): DatePickerLabels {
  const given = Object.entries(labels ?? {}).filter(([, text]) => text?.trim())
  return { ...DEFAULT_LABELS, ...Object.fromEntries(given) }
}

type DateTimeParts = { date: string; time: string | null }

const pad = (value: number, length = 2) => String(value).padStart(length, "0")

/** 시간대 없는 날짜 글자를 그 기기의 자정으로 바꾼다. 달력에 없는 날은 undefined. */
export function parseDate(value: string | null | undefined): Date | undefined {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return undefined
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(2000, 0, 1)
  date.setFullYear(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined
}

export function toDateValue(date: Date) {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "YYYY-MM-DD" 또는 "YYYY-MM-DDTHH:mm" 을 나눈다. 어느 한쪽이라도 틀리면 null. */
export function parseValue(value: string | null | undefined): DateTimeParts | null {
  const [date, time, ...rest] = (value ?? "").split("T")
  if (rest.length || !parseDate(date)) return null
  if (time === undefined) return { date, time: null }
  return isTime(time) ? { date, time } : null
}

function isTime(time: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

/** "13:05" → "오후 01:05". 웹뷰마다 다른 Intl 의 글자를 쓰지 않는다. */
export function formatTime(time: string, { am, pm }: Pick<DatePickerLabels, "am" | "pm">) {
  const [hour, minute] = time.split(":").map(Number)
  return `${hour < 12 ? am : pm} ${pad(hour % 12 || 12)}:${pad(minute)}`
}

/** 하루를 step 분으로 나눈 시간. 단계에 없는 값(09:07)은 제자리에 끼워 넣어 반올림하지 않는다. */
export function timeOptions(step: number, current: string) {
  const times = Array.from({ length: Math.ceil(1440 / step) }, (_, index) => {
    const minutes = index * step
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
  })
  return times.includes(current) ? times : [...times, current].sort()
}

export type DatePickerProps = {
  /** "YYYY-MM-DD", withTime 이면 "YYYY-MM-DDTHH:mm". 비어 있으면 null. 시간대가 없는 값이다. */
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
  /** 달력 아래에 시간과 설정 버튼을 둔다. */
  withTime?: boolean
  /** 값에 시간이 없을 때 처음 보이는 시간. "HH:mm" */
  defaultTime?: string
  /** 시간 목록의 간격(분) */
  minuteStep?: 5 | 10 | 15 | 30 | 60
  /** 고를 수 있는 첫 날과 마지막 날. "YYYY-MM-DD" */
  min?: string
  max?: string
  /** 오늘 전을 고르지 못하게 한다. 지난 날은 주지 않아도 흐리게 보인다. */
  disablePast?: boolean
  /** 오늘로 볼 날. "YYYY-MM-DD". 주지 않으면 열 때 기기의 날짜를 읽는다. */
  today?: string
  /** 고른 값을 비울 수 있게 한다. */
  clearable?: boolean
  placeholder?: string
  locale?: DayPickerLocale
  labels?: Partial<DatePickerLabels>
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** 폼에 실을 이름 */
  name?: string
  disabled?: boolean
  readOnly?: boolean
  /** 버튼의 모양. 폼 칸은 outline, 테두리 없는 버튼과 나란히 놓는 도구 모음은 ghost. */
  variant?: "outline" | "ghost"
  size?: "sm" | "md" | "default" | "lg"
  align?: React.ComponentProps<typeof PopoverContent>["align"]
  id?: string
  className?: string
  "aria-label"?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  "aria-invalid"?: React.AriaAttributes["aria-invalid"]
}

function DatePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  withTime = false,
  defaultTime = "09:00",
  minuteStep = 30,
  min,
  max,
  disablePast = false,
  today,
  clearable = true,
  placeholder = "날짜 선택",
  locale = ko,
  labels: labelsProp,
  open: openProp,
  onOpenChange,
  name,
  disabled = false,
  readOnly = false,
  variant = "outline",
  size = "default",
  align = "start",
  className,
  "aria-describedby": describedBy,
  ...props
}: DatePickerProps) {
  const labels = pickLabels(labelsProp)
  const valueId = React.useId()
  const content = React.useRef<HTMLDivElement>(null)

  const [ownValue, setOwnValue] = React.useState(defaultValue)
  const parts = parseValue(valueProp === undefined ? ownValue : valueProp)
  const date = parseDate(parts?.date)
  const time = withTime ? (parts?.time ?? null) : null

  const [ownOpen, setOwnOpen] = React.useState(false)
  const open = (openProp ?? ownOpen) && !disabled && !readOnly
  // 닫히는 동안 다시 열어도 버린 초안이 남지 않게, 열 때마다 새 화면으로 시작한다.
  const [session, setSession] = React.useState({ open, count: 0 })
  if (session.open !== open) setSession({ open, count: session.count + (open ? 1 : 0) })

  function setOpen(next: boolean) {
    setOwnOpen(next)
    onOpenChange?.(next)
  }

  function commit(next: string | null) {
    const current = parts && (time ? `${parts.date}T${time}` : parts.date)
    if (next !== current) {
      setOwnValue(next)
      onValueChange?.(next)
    }
    setOpen(false)
  }

  const text = date
    ? [formatDate(date, "PPP (EEE)", { locale }), time && formatTime(time, labels)].filter(Boolean).join(" ")
    : placeholder

  const trigger = (
    <Button
      {...props}
      data-slot="date-picker"
      variant={variant}
      weight="normal"
      size={size}
      disabled={disabled}
      aria-disabled={readOnly || undefined}
      aria-describedby={[describedBy, valueId].filter(Boolean).join(" ")}
      className={cn("max-w-full min-w-0 justify-start", className)}
    />
  )
  const face = (
    <>
      {readOnly ? null : <CalendarIcon aria-hidden="true" />}
      <span
        id={valueId}
        className={cn(
          "truncate",
          !date && !disabled && "text-muted-foreground",
          !date && !disabled && variant === "ghost" && "tone-app:text-inherit"
        )}
      >
        {text}
      </span>
    </>
  )

  return (
    <>
      {readOnly ? (
        React.cloneElement(trigger, undefined, face)
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={trigger}>{face}</PopoverTrigger>
          <PopoverContent
            align={align}
            aria-label={labels.dialog}
            className="max-h-(--available-height) w-auto gap-0 overflow-y-auto p-3"
            initialFocus={() =>
              content.current?.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]:not(:disabled)') ?? true
            }
          >
            <DatePickerPanel
              key={session.count}
              ref={content}
              initial={parts}
              withTime={withTime}
              defaultTime={isTime(defaultTime) ? defaultTime : "09:00"}
              minuteStep={minuteStep}
              min={min}
              max={max}
              disablePast={disablePast}
              today={today}
              clearable={clearable}
              locale={locale}
              labels={labels}
              onCommit={commit}
            />
          </PopoverContent>
        </Popover>
      )}
      {name ? (
        <input
          type="hidden"
          name={name}
          disabled={disabled}
          value={parts ? (time ? `${parts.date}T${time}` : parts.date) : ""}
        />
      ) : null}
    </>
  )
}

type PanelProps = Required<Pick<DatePickerProps, "withTime" | "defaultTime" | "disablePast" | "clearable" | "locale">> &
  Pick<DatePickerProps, "min" | "max" | "today"> & {
    ref: React.Ref<HTMLDivElement>
    minuteStep: number
    initial: DateTimeParts | null
    labels: DatePickerLabels
    onCommit: (value: string | null) => void
  }

/** 열려 있는 동안만 있는 안쪽. 초안과 "오늘"은 붙을 때 한 번 정한다. */
function DatePickerPanel({
  ref,
  initial: initialProp,
  withTime,
  defaultTime,
  minuteStep,
  min,
  max,
  disablePast,
  today: todayProp,
  clearable,
  locale,
  labels,
  onCommit,
}: PanelProps) {
  const timeId = React.useId()
  const [initial] = React.useState(initialProp)
  const [today] = React.useState(() => parseDate(todayProp) ?? new Date())
  const [draft, setDraft] = React.useState(initial?.date ?? null)
  const [time, setTime] = React.useState(initial?.time ?? defaultTime)

  const selected = parseDate(draft)
  const first = parseDate(min)
  const last = parseDate(max)
  const from = disablePast && (!first || first < today) ? today : first
  const canClear = clearable && initial !== null

  const clear = canClear ? (
    <Button variant="ghost" size="md" onClick={() => onCommit(null)}>
      {labels.clear}
    </Button>
  ) : null
  const times = timeOptions(minuteStep, time).map((option) => ({ value: option, label: formatTime(option, labels) }))

  return (
    <div ref={ref} data-slot="date-picker-panel" className="flex flex-col">
      <Calendar
        variant="plain"
        mode="single"
        required
        fixedWeeks
        locale={locale}
        today={today}
        selected={selected}
        defaultMonth={selected ?? today}
        startMonth={from}
        endMonth={last}
        disabled={[...(from ? [{ before: from }] : []), ...(last ? [{ after: last }] : [])]}
        onSelect={(next) => {
          const date = toDateValue(next)
          if (withTime) setDraft(date)
          else onCommit(date)
        }}
      />
      {withTime ? (
        <div className="-mx-3 mt-2 flex items-center gap-2 border-t border-border px-3 pt-3">
          <span id={timeId} className="ps-1 text-sm text-charcoal">
            {labels.time}
          </span>
          <Select items={times} value={time} onValueChange={(next) => next && setTime(next)}>
            <SelectTrigger size="md" aria-labelledby={timeId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} align="start" className="max-h-[min(--spacing(64),var(--available-height))]">
              {times.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ms-auto flex items-center gap-1">
            {clear}
            <Button size="md" disabled={!draft} onClick={() => draft && onCommit(`${draft}T${time}`)}>
              {labels.apply}
            </Button>
          </div>
        </div>
      ) : clear ? (
        <div className="-mx-3 mt-2 flex border-t border-border px-3 pt-3">{clear}</div>
      ) : null}
    </div>
  )
}

export { DatePicker }
