"use client"

/**
 * shadcn/ui calendar (base-nova, react-day-picker) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Nav(◀ ▶ ghost pill) · Caption(월) · Weekdays · Weeks ─ Day(원형 버튼)
 *   variant="plain": 머리줄의 왼쪽이 Caption, 오른쪽 끝이 Nav 다. 날짜 칸은 면도 테두리도 없는 버튼이다.
 *   DatePicker 가 이것을 쓴다. 톤을 따라 저절로 바뀌지 않는다 — 기본값은 두 톤 모두 default 다.
 *
 * 토큰
 *   셀 크기 --cell-size = spacing(8) · 셀 곡률 rounded-full · 오늘 bg-accent · 선택 bg-primary text-primary-foreground
 *   범위 중간 bg-accent · 바깥 날짜 text-muted-foreground · 비활성 text-mute · 그림자 없음
 *   plain — 칸 폭 control-touch · 줄 높이 control-md · 칸 곡률 rounded-control. 일곱 칸은 308px 이고 안쪽 여백은 놓는 쪽이 준다.
 *     글자는 남은 날 foreground → 다른 달 charcoal → 지난 날 muted-foreground → 고를 수 없는 날 mute 로 흐려진다.
 *     오늘 status-info + semibold(누르는 색이 아니라 날짜의 상태 — design.md 적용 차이 3) · 고른 날 bg-primary text-primary-foreground
 *
 * 상태
 *   기본 / 오늘 / 선택(단일·범위 시작·중간·끝) / 바깥 날짜 / 비활성 / 키보드 포커스(ring-2 ring-ring)
 *   plain — 기본 / hover / 오늘 / 선택 / 다른 달 / 지난 날 / 비활성 / 키보드 포커스(ui-focus).
 *     겹치면 선택 > 비활성 > 오늘 > 지난 날 > 다른 달 순서로 하나만 칠한다. 오늘을 고르면 선택 면에 굵은 글자다.
 *     mode 는 single · multiple 과 captionLayout="label" 만 다룬다. 범위와 드롭다운 머리줄은 default 를 쓴다.
 *
 * 키보드·ARIA
 *   react-day-picker — 격자 role=grid. 화살표로 날짜 이동, PageUp/Down 월 이동, Home/End 주의 처음·끝, Enter 선택.
 *   날짜 버튼마다 전체 날짜가 aria-label 로 붙는다. locale 은 date-fns 로캘을 넘긴다.
 *
 * 수용 기준
 *   - 날짜 셀은 원형(9999px)이다.
 *   - 비활성 날짜는 opacity 가 아니라 text-mute 다.
 *   - plain 의 지난 날은 고를 수 있어도 흐리다. 고를 수 있는지는 disabled 가 정한다.
 *   - plain 의 줄은 밀도와 상관없이 32px 이고, 터치에서는 칸이 44 × 44 다.
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */
import * as React from "react"
import { cn } from "@/lib/utils"
import {
  DayPicker,
  getDefaultClassNames,
  useDayPicker,
  type DayButton,
  type Locale,
} from "react-day-picker"

import { Button, buttonVariants } from "@/components/ui/button"
import { ChevronLeftIcon, ChevronRightIcon, ChevronDownIcon } from "lucide-react"

/**
 * DayPicker 에 넘기는 조각은 모듈에 한 번만 만든다. 렌더 안에서 만들면 Calendar 가 다시 그려질 때마다
 * 달력이 통째로 새로 붙어, 포커스가 있던 날짜 버튼이 사라진다.
 */
type Parts = NonNullable<React.ComponentProps<typeof DayPicker>["components"]>

const CalendarRoot: NonNullable<Parts["Root"]> = ({ className, rootRef, ...props }) => (
  <div data-slot="calendar" ref={rootRef} className={cn(className)} {...props} />
)

const CalendarChevron: NonNullable<Parts["Chevron"]> = ({ className, orientation, ...props }) => {
  const Icon =
    orientation === "left" ? ChevronLeftIcon : orientation === "right" ? ChevronRightIcon : ChevronDownIcon
  return <Icon className={cn("size-4", className)} {...props} />
}

const CalendarWeekNumber: NonNullable<Parts["WeekNumber"]> = ({ children, ...props }) => (
  <td {...props}>
    <div className="flex size-(--cell-size) items-center justify-center text-center">{children}</div>
  </td>
)

function LocaleDayButton(props: React.ComponentProps<typeof DayButton>) {
  return <CalendarDayButton locale={useDayPicker().dayPickerProps.locale} {...props} />
}

const defaultComponents: Parts = {
  Root: CalendarRoot,
  Chevron: CalendarChevron,
  DayButton: LocaleDayButton,
  WeekNumber: CalendarWeekNumber,
}
const plainComponents: Parts = { ...defaultComponents, DayButton: PlainDayButton }

/** plain 의 배치. 날짜 칸의 색은 PlainDayButton 이 하나만 고른다 — 여기 today · outside · disabled 에는 두지 않는다. */
function plainClassNames(): React.ComponentProps<typeof DayPicker>["classNames"] {
  const base = getDefaultClassNames()
  const arrow = cn(
    buttonVariants({ variant: "ghost", size: "icon-md" }),
    "aria-disabled:pointer-events-none aria-disabled:text-mute tone-app:not-disabled:not-data-disabled:aria-disabled:text-mute"
  )
  return {
    root: cn("w-fit", base.root),
    months: cn("flex flex-col gap-4", base.months),
    month: cn("grid grid-cols-[1fr_auto] items-center gap-y-1", base.month),
    month_caption: cn("flex min-h-control-md items-center ps-4", base.month_caption),
    caption_label: cn("text-sm font-medium select-none", base.caption_label),
    nav: cn("flex items-center gap-1", base.nav),
    button_previous: cn(arrow, base.button_previous),
    button_next: cn(arrow, base.button_next),
    month_grid: cn("col-span-2 border-collapse", base.month_grid),
    weekdays: cn("flex", base.weekdays),
    weekday: cn("w-control-touch py-1 text-xs font-normal text-muted-foreground select-none", base.weekday),
    week: cn("flex", base.week),
    day: cn("w-control-touch p-0 text-center select-none", base.day),
    today: base.today,
    outside: base.outside,
    disabled: base.disabled,
    hidden: cn("invisible", base.hidden),
  }
}

function Calendar({
  variant = "default",
  modifiers,
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  locale,
  formatters,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"]
  /** plain 은 달 이름이 왼쪽에 있고 칸에 면이 없는 달력이다. buttonVariant 는 쓰지 않는다. */
  variant?: "default" | "plain"
}) {
  const defaultClassNames = getDefaultClassNames()

  if (variant === "plain") {
    return (
      <DayPicker
        navLayout="after"
        showOutsideDays={showOutsideDays}
        className={cn(String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`, String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`, className)}
        locale={locale}
        formatters={formatters}
        modifiers={{ past: { before: props.today ?? new Date() }, ...modifiers }}
        classNames={{ ...plainClassNames(), ...classNames }}
        components={{ ...plainComponents, ...components }}
        {...props}
      />
    )
  }

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "group/calendar bg-background p-2 [--cell-radius:var(--radius-full)] [--cell-size:--spacing(8)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      locale={locale}
      modifiers={modifiers}
      formatters={{
        formatMonthDropdown: (date) =>
          date.toLocaleString(locale?.code, { month: "short" }),
        ...formatters,
      }}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),
        months: cn(
          "relative flex flex-col gap-4 md:flex-row",
          defaultClassNames.months
        ),
        month: cn("flex w-full flex-col gap-4", defaultClassNames.month),
        nav: cn(
          "absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
          defaultClassNames.nav
        ),
        button_previous: cn(
          buttonVariants({ variant: buttonVariant }),
          "size-(--cell-size) p-0 select-none aria-disabled:text-mute",
          defaultClassNames.button_previous
        ),
        button_next: cn(
          buttonVariants({ variant: buttonVariant }),
          "size-(--cell-size) p-0 select-none aria-disabled:text-mute",
          defaultClassNames.button_next
        ),
        month_caption: cn(
          "flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
          defaultClassNames.month_caption
        ),
        dropdowns: cn(
          "flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium",
          defaultClassNames.dropdowns
        ),
        dropdown_root: cn(
          "relative rounded-(--cell-radius)",
          defaultClassNames.dropdown_root
        ),
        dropdown: cn(
          "absolute inset-0 bg-popover opacity-0",
          defaultClassNames.dropdown
        ),
        caption_label: cn(
          "font-medium select-none",
          captionLayout === "label"
            ? "text-sm"
            : "flex items-center gap-1 rounded-(--cell-radius) text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground",
          defaultClassNames.caption_label
        ),
        month_grid: cn("w-full border-collapse", defaultClassNames.month_grid),
        weekdays: cn("flex", defaultClassNames.weekdays),
        weekday: cn(
          "flex-1 rounded-(--cell-radius) text-xs font-normal text-muted-foreground select-none",
          defaultClassNames.weekday
        ),
        week: cn("mt-2 flex w-full", defaultClassNames.week),
        week_number_header: cn(
          "w-(--cell-size) select-none",
          defaultClassNames.week_number_header
        ),
        week_number: cn(
          "text-xs text-muted-foreground select-none",
          defaultClassNames.week_number
        ),
        day: cn(
          "group/day relative aspect-square h-full w-full rounded-(--cell-radius) p-0 text-center select-none [&:last-child[data-selected=true]_button]:rounded-r-(--cell-radius)",
          props.showWeekNumber
            ? "[&:nth-child(2)[data-selected=true]_button]:rounded-l-(--cell-radius)"
            : "[&:first-child[data-selected=true]_button]:rounded-l-(--cell-radius)",
          defaultClassNames.day
        ),
        range_start: cn(
          "relative isolate z-0 rounded-l-(--cell-radius) bg-accent after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-accent",
          defaultClassNames.range_start
        ),
        range_middle: cn("rounded-none", defaultClassNames.range_middle),
        range_end: cn(
          "relative isolate z-0 rounded-r-(--cell-radius) bg-accent after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-accent",
          defaultClassNames.range_end
        ),
        today: cn(
          "rounded-(--cell-radius) bg-accent text-foreground data-[selected=true]:rounded-none",
          defaultClassNames.today
        ),
        outside: cn(
          "text-muted-foreground aria-selected:text-muted-foreground",
          defaultClassNames.outside
        ),
        disabled: cn(
          "text-mute",
          defaultClassNames.disabled
        ),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        ...defaultComponents,
        ...components,
      }}
      {...props}
    />
  )
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  locale,
  ...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
  const defaultClassNames = getDefaultClassNames()

  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  return (
    <Button
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString(locale?.code)}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        "relative isolate z-10 flex aspect-square size-auto w-full min-w-(--cell-size) flex-col gap-1 border-0 font-normal group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:ring-2 group-data-[focused=true]/day:ring-ring data-[range-end=true]:rounded-(--cell-radius) data-[range-end=true]:rounded-r-(--cell-radius) data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-accent data-[range-middle=true]:text-foreground data-[range-start=true]:rounded-(--cell-radius) data-[range-start=true]:rounded-l-(--cell-radius) data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground [&>span]:text-xs [&>span]:text-muted-foreground",
        defaultClassNames.day,
        className
      )}
      {...props}
    />
  )
}

/** 겹치는 상태에서 하나만 고른다. 유틸리티끼리는 명시도가 같아 나란히 두면 CSS 순서가 이긴다. */
function plainDayClass(modifiers: React.ComponentProps<typeof DayButton>["modifiers"]) {
  if (modifiers.selected)
    return cn("ui-forced-surface bg-primary text-primary-foreground", modifiers.today ? "font-semibold" : "font-medium")
  if (modifiers.disabled) return cn("text-mute", modifiers.today && "font-semibold")
  return cn(
    "hover:bg-muted tone-app:hover:bg-accent",
    modifiers.today
      ? "font-semibold text-status-info"
      : modifiers.past
        ? "text-muted-foreground"
        : modifiers.outside
          ? "text-charcoal"
          : "text-foreground"
  )
}

/** Button 을 쓰지 않는다. ghost 의 앱 톤 글자색은 명시도가 높아 날짜의 밝기 단계를 덮는다. */
function PlainDayButton({ className, day, modifiers, ...props }: React.ComponentProps<typeof DayButton>) {
  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  return (
    <button
      ref={ref}
      type="button"
      data-slot="calendar-day"
      data-day={day.isoDate}
      className={cn(
        "ui-control ui-focus relative flex h-control-md w-full items-center justify-center rounded-control text-sm tabular-nums transition-colors duration-fast focus-visible:z-10",
        plainDayClass(modifiers),
        className
      )}
      {...props}
    />
  )
}

export { Calendar, CalendarDayButton }
