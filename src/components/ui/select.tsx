"use client"

/**
 * shadcn/ui select (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Trigger(pill: Value(글자 상자 select-value-text) + ▾) → Content(Popup) ─ Group·Label·Item(✓)·Separator·ScrollUp/Down
 *
 * 토큰
 *   트리거 rounded-control · h-control(default) / h-control-sm(sm) / h-control-md(md) / h-control-lg(lg) · 1px border-input · bg-background · text-foreground
 *   앱 톤 트리거는 단추와 같은 text-base · font-medium, 안쪽 여백 왼쪽 pl-2.5 · 오른쪽 pr-3, 어두운 면 bg-input/30
 *   목록 bg-popover · rounded-lg · ring-1 ring-border shadow-popover · 그림자 없음 · 항목 focus bg-accent
 *
 * 상태
 *   기본 / placeholder(text-muted-foreground) / 열림 / focus-visible(border-foreground + ring-2 ring-ring) / aria-invalid(값 글자는 foreground 그대로) / disabled(bg-muted text-mute)
 *   긴 값과 긴 자리표시 글은 … 로 줄인다.
 *
 * 키보드·ARIA
 *   Base UI Select — 트리거 role=combobox, 목록 role=listbox. 화살표·타이핑 검색·Enter 선택·Esc 닫기.
 *   트리거가 button 이라 `Label htmlFor` 대신 SelectTrigger 에 aria-label 또는 aria-labelledby 로 이름을 준다.
 *
 * 수용 기준
 *   - 트리거는 곡률 9999px pill 이다.
 *   - 비활성은 opacity 가 아니라 bg-muted · text-mute 다.
 *   - 칸보다 긴 값 · 자리표시 글은 … 로 줄고 화살표는 밀려나지 않는다.
 *   - 넘치지 않는 값의 모양은 글자 상자로 감싸기 전과 같다.
 *   - SelectValue 에 render 를 직접 주면 감싸지 않는다.
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */
import * as React from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"
import { cn } from "@/lib/utils"
import { useDensity } from "@/components/ui/density"
import { useThemeScope } from "@/components/ui/theme-scope"
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from "lucide-react"

const Select = SelectPrimitive.Root

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  )
}

/**
 * 값 안의 맨 글자를 줄임 상자로 감싼다. `text-overflow` 는 flex 항목이 된 맨 글자에는 듣지 않는다.
 * 이어진 글자는 한 상자에 모으고(여러 값의 ", " 사이가 벌어지지 않게), 요소는 그대로 둔다.
 */
function wrapValueText(children: React.ReactNode): React.ReactNode {
  const out: React.ReactNode[] = []
  let text = ""
  const flush = () => {
    // 요소 사이의 공백은 CSS 가 그리지 않는다. 감싸면 flex 항목이 되어 간격이 한 번 더 들어간다.
    if (/^[ \t\r\n]+$/.test(text)) {
      out.push(text)
    } else if (text !== "") {
      out.push(
        <span key={`text-${out.length}`} data-slot="select-value-text">
          {text}
        </span>
      )
    }
    text = ""
  }
  const visit = (nodes: React.ReactNode, path: string) => {
    React.Children.toArray(nodes).forEach((child) => {
      if (child == null || typeof child === "boolean") return
      if (typeof child === "string" || typeof child === "number" || typeof child === "bigint") {
        text += child
        return
      }
      if (!React.isValidElement<{ children?: React.ReactNode }>(child)) {
        flush()
        out.push(child)
        return
      }
      // toArray 는 준 key 를 지키고 없으면 자리 번호를 준다. 서로 다른 Fragment 의 같은 key 는 path 가 가른다.
      const key = `${path}${child.key}`
      if (child.type === React.Fragment) {
        visit(child.props.children, `${key}:`)
        return
      }
      flush()
      out.push(React.cloneElement(child, { key }))
    })
  }
  visit(children, "")
  flush()
  return out
}

function renderSelectValue({ children, ...props }: React.ComponentProps<"span">) {
  return <span {...props}>{wrapValueText(children)}</span>
}

function SelectValue({
  className,
  render = renderSelectValue,
  ...props
}: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("flex flex-1 text-left", className)}
      render={render}
      {...props}
    />
  )
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: "sm" | "md" | "default" | "lg"
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "ui-control ui-text-entry ui-focus flex w-fit items-center justify-between gap-1.5 rounded-control border border-input bg-background py-1 pr-3 pl-4 text-sm whitespace-nowrap text-foreground transition-colors duration-fast select-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-mute aria-invalid:border-destructive data-placeholder:text-muted-foreground data-[size=default]:h-control data-[size=sm]:h-control-sm data-[size=md]:h-control-md data-[size=lg]:h-control-lg data-[size=sm]:pl-3 data-[size=sm]:pr-2.5 *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:overflow-hidden [&_[data-slot=select-value]>span:not(:empty,[data-slot]:not([data-slot=select-value-text]))]:min-w-0 [&_[data-slot=select-value]>span:not(:empty,[data-slot]:not([data-slot=select-value-text]))]:truncate *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 hover:bg-muted dark:aria-invalid:border-destructive/50 tone-app:pr-3 tone-app:pl-2.5 tone-app:text-base tone-app:ui-text-entry tone-app:font-medium tone-app:dark:bg-input/30 tone-app:dark:disabled:bg-muted tone-app:dark:not-disabled:hover:bg-accent [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-control-icon",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon
        render={
          <ChevronDownIcon className="pointer-events-none size-control-icon text-muted-foreground" />
        }
      />
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  alignItemWithTrigger = true,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
  >) {
  const density = useDensity()
  const theme = useThemeScope()
  return (
    <SelectPrimitive.Portal data-ui-density={density} data-ui-theme={theme}>
      <SelectPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        className="isolate z-50"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          data-align-trigger={alignItemWithTrigger}
          className={cn("relative isolate z-50 max-h-(--available-height) w-(--anchor-width) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-container bg-popover text-popover-foreground ring-1 ring-border shadow-popover duration-fast data-[align-trigger=true]:animate-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:duration-exit data-closed:ease-exit data-closed:fade-out-0 data-closed:zoom-out-95", className )}
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={cn("px-1.5 py-1 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-1.5 rounded-menu-item py-1 pr-8 pl-1.5 text-sm ui-control ui-focus tone-app:focus-visible:-outline-offset-2 select-none focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:text-mute [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-control-icon *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
        {children}
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator
        render={
          <span className="pointer-events-none absolute right-2 flex size-control-icon items-center justify-center" />
        }
      >
        <CheckIcon className="pointer-events-none" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({
  className,
  ...props
}: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      className={cn(
        "top-0 z-10 flex w-full cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-control-icon",
        className
      )}
      {...props}
    >
      <ChevronUpIcon
      />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      className={cn(
        "bottom-0 z-10 flex w-full cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-control-icon",
        className
      )}
      {...props}
    >
      <ChevronDownIcon
      />
    </SelectPrimitive.ScrollDownArrow>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
