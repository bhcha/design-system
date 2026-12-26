"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Textarea — 여러 줄 입력
 *
 * 해부도
 *   네이티브 textarea
 *   autoSize 이고 field-sizing 이 없는 웹뷰(Safari 26.2 미만)에서만 바로 뒤에 높이를 재는 숨은 사본(aria-hidden)이 붙는다.
 * 토큰
 *   default — bg-background · text-foreground · border-input-strong · rounded-control · px-4 py-2 · ui-focus
 *   plain — 면과 테두리만 투명하고 나머지는 같다. 상자 크기도 같다.
 *   autoSize — field-sizing-content · 최소 높이 한 줄(글 한 줄 + 여백, 터치 control-touch). 한도는 화면이 max-h-* 로 준다.
 * 상태
 *   기본 / focus / aria-invalid(값 글자는 foreground 그대로) / disabled(text-mute) / readOnly
 *   plain 의 오류는 이때만 보이는 border-destructive, 비활성은 글자색만이고 면을 깔지 않는다. 읽기 전용은 평소와 같다.
 * 키보드·ARIA
 *   네이티브 textarea의 label/description과 붙여넣기 동작을 보존한다.
 *   숨은 사본은 이름 · id · name · 설명이 없고 폼에 들어가지 않는다.
 * 수용 기준
 *   입력 계열 공통 8px 곡률. 오류 테두리와 2px 포커스를 함께 식별한다.
 *   터치 입력 글자는 16px 이상이며 사용자가 크기를 조절할 수 있다(autoSize 는 글이 크기를 정하므로 손잡이가 없다).
 *   variant 와 autoSize 를 주지 않으면 DOM 이 전과 같다.
 *   plain 은 이미 면이 있는 Card 안에 쓴다. 포커스는 자기 둘레의 2px outline 한 겹이라 둘레에 4px 이상이 있어야 잘리지 않는다.
 *   plain 은 강제 색상 모드에서 칸의 경계가 시스템 색으로 보인다(투명 테두리).
 *   autoSize 는 한 줄에서 시작해 글 · 폭에 맞춰 자라고 줄며, max-h-* 를 넘으면 안에서 스크롤한다. field-sizing 이 없어도 같다.
 *   autoSize 에는 style 로 height · flexBasis · overflowY 를 주지 않는다(보완이 쓰는 자리다).
 */

/** 화면을 그리지 않는 시험용 DOM 은 재지 않는다. CSS 가 없거나, escape 만 채운 CSS 이거나, ResizeObserver 가 없다. */
function textareaNeedsHeightFallback(): boolean {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") return false
  if (typeof ResizeObserver === "undefined") return false
  return !CSS.supports("field-sizing", "content")
}

/**
 * 글의 높이를 재는 사본. 입력 칸을 줄였다 재면 옆의 대화 목록이 그 사이 늘어나 스크롤 자리를 잃는다.
 * 넣고 뺄 때마다 문서의 스타일을 다시 계산하므로 입력 칸 뒤에 붙여 둔다. 자리를 차지하지 않고 읽히지도 않는다.
 */
function createHeightProbe(input: HTMLTextAreaElement) {
  const probe = input.cloneNode(false) as HTMLTextAreaElement
  // 같은 id 가 둘이 되거나, 빈 사본이 폼 값에 들어가거나 required 로 제출을 막지 않게 한다.
  for (const { name } of [...probe.attributes]) {
    if (name.startsWith("aria-") || PROBE_DROPS.has(name)) probe.removeAttribute(name)
  }
  probe.setAttribute("aria-hidden", "true")
  probe.tabIndex = -1
  // 껍데기가 비활성 입력이 있는지 본다. 사본은 늘 활성이다.
  probe.disabled = false
  Object.assign(probe.style, {
    position: "absolute",
    visibility: "hidden",
    height: "0",
    minHeight: "0",
    maxHeight: "none",
    flex: "none",
    overflow: "hidden",
  })
  return probe
}

const PROBE_DROPS = new Set(["id", "name", "required", "form", "autofocus", "placeholder", "minlength", "maxlength", "data-testid"])

/** 이 폭과 글에서 스크롤 없이 다 보이는 테두리 상자의 높이. */
function measureHeight(input: HTMLTextAreaElement, probe: HTMLTextAreaElement, text: string) {
  if (probe.previousSibling !== input) input.after(probe)
  probe.className = input.className
  probe.style.width = getComputedStyle(input).width
  probe.value = text
  const height = probe.scrollHeight + probe.offsetHeight - probe.clientHeight
  // 쓰던 글을 문서에 두 벌 두지 않는다.
  probe.value = ""
  return height
}

/** 세로 flex 의 flex-1 자식은 height 대신 flex-basis 를 듣는다. 가로 flex 에서는 폭이 되므로 주지 않는다. */
function inColumnFlex(input: HTMLTextAreaElement) {
  if (!input.parentElement) return false
  const { display, flexDirection } = getComputedStyle(input.parentElement)
  return display.endsWith("flex") && flexDirection.startsWith("column")
}

/**
 * field-sizing 이 없는 웹뷰에서 입력 칸의 높이를 글에 맞춘다. 있으면 아무것도 하지 않는다.
 * value 를 주지 않으면(비제어) 입력 이벤트에서 잰다. emptyText 는 빈 칸일 때 대신 재는 글(여러 줄 안내 글)이고,
 * layoutKey 가 바뀌면 다시 잰다.
 */
function useTextareaAutosize(
  inputRef: React.RefObject<HTMLTextAreaElement | null>,
  {
    enabled = true,
    value,
    emptyText = "",
    layoutKey = "",
  }: { enabled?: boolean; value?: unknown; emptyText?: string; layoutKey?: string } = {},
) {
  const probeRef = React.useRef<HTMLTextAreaElement | null>(null)
  const frameRef = React.useRef(0)
  const uncontrolled = value === undefined || value === null

  const fit = React.useCallback(() => {
    const input = inputRef.current
    // 숨어 있으면 폭이 없다. 다시 보일 때 잰다.
    if (!enabled || !input || input.clientWidth === 0 || !textareaNeedsHeightFallback()) return
    probeRef.current ??= createHeightProbe(input)
    const height = measureHeight(input, probeRef.current, input.value || emptyText)
    const limit = parseFloat(getComputedStyle(input).maxHeight)
    input.style.height = `${height}px`
    input.style.flexBasis = inColumnFlex(input) ? `${height}px` : ""
    // 폭을 차지하는 스크롤 막대가 옛 높이에서 잠깐 생기면 줄이 더 바뀌어 막대가 남는다. 한도를 넘을 때만 스크롤을 켠다.
    input.style.overflowY = height > limit ? "" : "hidden"
  }, [inputRef, enabled, emptyText])

  // 끄면 넣었던 높이를 거둔다. 아래에서 다시 재기 전에 지나가야 해서 먼저 둔다.
  React.useLayoutEffect(() => {
    const input = inputRef.current
    if (!enabled || !input || !textareaNeedsHeightFallback()) return
    return () => {
      // 예약해 둔 재기가 끈 뒤에 돌아 높이를 다시 넣지 않게 한다.
      cancelAnimationFrame(frameRef.current)
      Object.assign(input.style, { height: "", flexBasis: "", overflowY: "" })
    }
  }, [inputRef, enabled])

  React.useLayoutEffect(() => {
    fit()
  }, [fit, value, layoutKey])

  React.useEffect(() => {
    const input = inputRef.current
    if (!enabled || !input || !textareaNeedsHeightFallback()) return
    let width = -1
    const schedule = () => {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = requestAnimationFrame(fit)
    }
    // 여기서 바꾼 높이로 다시 불리면 폭이 같아 그친다. 숨었다 보이는 것은 0 에서 바뀐 폭으로 온다.
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return
      width = entry.contentRect.width
      schedule()
    })
    observer.observe(input)
    // reset 은 값이 비기 전에 온다. 다음 프레임에 잰다.
    const onReset = (event: Event) => {
      if (event.target === input.form) schedule()
    }
    document.addEventListener("reset", onReset)
    if (uncontrolled) input.addEventListener("input", fit)
    // 시험용 DOM 에는 document.fonts 가 없을 수 있다.
    document.fonts?.addEventListener("loadingdone", schedule)
    return () => {
      cancelAnimationFrame(frameRef.current)
      observer.disconnect()
      document.removeEventListener("reset", onReset)
      input.removeEventListener("input", fit)
      document.fonts?.removeEventListener("loadingdone", schedule)
      probeRef.current?.remove()
      probeRef.current = null
    }
  }, [inputRef, enabled, uncontrolled, fit])
}

const BOXED =
  "ui-control ui-text-entry flex min-h-16 w-full rounded-control border border-input-strong bg-background px-4 py-2 text-base text-foreground transition-colors duration-fast ui-focus placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-mute aria-invalid:border-destructive dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 tone-app:not-data-[slot=input-group-control]:px-3 tone-app:font-normal tone-app:dark:not-data-[slot=input-group-control]:bg-muted"
// 테두리를 없애지 않고 투명하게 둔다. 오류와 강제 색상에서 같은 자리에 나타난다.
const PLAIN =
  "ui-control ui-text-entry flex min-h-16 w-full rounded-control border border-transparent bg-transparent px-4 py-2 text-base text-foreground transition-colors duration-fast ui-focus placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:text-mute aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 tone-app:px-3 tone-app:font-normal"
const AUTO_SIZE =
  "field-sizing-content min-h-control-xs resize-none overflow-y-auto pointer-coarse:min-h-control-touch"

type TextareaProps = React.ComponentProps<"textarea"> & {
  /** plain 은 면과 테두리가 없다. Card 처럼 이미 면이 있는 자리에 쓴다. */
  variant?: "default" | "plain"
  /** 한 줄에서 시작해 글에 맞춰 자란다. 한도는 `max-h-*` 클래스로 준다. */
  autoSize?: boolean
}

function Textarea({ className, variant = "default", autoSize = false, rows, ref, ...props }: TextareaProps) {
  const inputRef = React.useRef<HTMLTextAreaElement | null>(null)
  const setInputRef = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      inputRef.current = node
      if (typeof ref === "function") return ref(node)
      if (ref) ref.current = node
    },
    [ref],
  )
  const classes = cn(variant === "plain" ? PLAIN : BOXED, autoSize && AUTO_SIZE, className)
  useTextareaAutosize(inputRef, {
    enabled: autoSize,
    value: props.value,
    emptyText: props.placeholder,
    layoutKey: classes,
  })

  return (
    <textarea
      data-slot="textarea"
      data-variant={variant === "plain" ? "plain" : undefined}
      ref={setInputRef}
      rows={rows ?? (autoSize ? 1 : undefined)}
      className={classes}
      {...props}
    />
  )
}

export { Textarea, textareaNeedsHeightFallback, useTextareaAutosize, type TextareaProps }
