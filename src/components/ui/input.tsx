"use client"

import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/utils"

/**
 * Input — 한 줄 입력 (design.md 적용 차이 11–15)
 *
 * 해부도
 *   Base UI Input이 네이티브 input을 렌더한다. 마스크도 입력 하나로 편집·제출한다.
 * 토큰
 *   bg-background · text-foreground · border-input-strong · rounded-control · h-control · ui-focus
 * 상태
 *   기본 / focus / aria-invalid(값 글자는 foreground 그대로) / disabled(text-mute) / readOnly
 *   plain 은 읽기 전용이다. 좌우 여백 없이 면과 테두리를 투명하게 하고 높이·포커스·오류 표시는 유지한다.
 *   file 은 기본 선택 버튼과 파일 이름을 세로선과 여백으로 구분한다.
 * 키보드·ARIA
 *   네이티브 폼 제출·label·description 연결 보존. 붙여넣기를 막지 않는다.
 *   mask 는 숫자 자리를 #으로 쓴다. 편집 뒤 선택 밖의 숫자를 보존하고 커서를 복원한다.
 * 수용 기준
 *   기본 36px, compact 범위 32px. 터치 최소 44px와 입력 글자 16px.
 *   오류는 border-destructive, 포커스는 불투명 2px outline 한 겹.
 *   마스크가 있는 text·tel 의 value·defaultValue·onChange·제출값은 구분 기호를 포함한다.
 *   자리수와 구분 기호만 처리한다. 날짜·전화번호의 유효성은 사용하는 화면에서 검사한다.
 */

type InputProps = React.ComponentProps<"input"> & {
  /** plain 은 값을 복사하고 폼에 제출할 수 있는 읽기 전용 표시다. */
  variant?: "default" | "plain"
  /** text·tel 전용. 숫자 자리는 #, 구분 기호는 괄호·빗금·붙임표·마침표·공백이다. */
  mask?: string
}

function digits(text: string) {
  return text.normalize("NFKC").replace(/\D/g, "")
}

// 구분 기호 다음에 들어갈 숫자가 있을 때 그 기호까지 채운다.
function format(mask: string, input: string) {
  const numbers = digits(input)
  let index = 0
  let result = ""
  for (const slot of mask) {
    if (index >= numbers.length) break
    result += slot === "#" ? numbers[index++] : slot
  }
  return result
}

function applyMask(input: HTMLInputElement, mask: string, inputType: string, collapsed = false) {
  const raw = input.value
  const cursor = input.selectionStart ?? raw.length
  // 삽입·붙여넣기가 남은 자릿수를 넘어도 커서 뒤에 있던 숫자는 자르지 않는다.
  const suffix = raw.slice(cursor)
  const tail = digits(suffix)
  const capacity = mask.split("#").length - 1
  const head = digits(raw.slice(0, cursor)).slice(0, Math.max(0, capacity - tail.length))
  const numbers = head + tail
  let count = head.length
  let formatted = format(mask, numbers)

  // 선택 없이 기호를 지울 때만 이웃한 숫자까지 지워 같은 자리에 갇히지 않게 한다.
  const backward = inputType === "deleteContentBackward"
  if (
    collapsed &&
    (backward || inputType === "deleteContentForward") &&
    mask[cursor] !== "#" &&
    formatted.slice(0, cursor) + formatted.slice(cursor + 1) === raw
  ) {
    const remove = backward ? count - 1 : count
    if (remove >= 0) {
      formatted = format(mask, numbers.slice(0, remove) + numbers.slice(remove + 1))
      count = remove
    }
  }

  if (raw === formatted) return
  input.value = formatted
  if (formatted.endsWith(suffix)) {
    const next = formatted.length - suffix.length
    input.setSelectionRange(next, next)
    return
  }
  let next = 0
  while (next < formatted.length && count > 0) {
    if (mask[next++] === "#") count--
  }
  input.setSelectionRange(next, next)
}

function Input({ className, type, variant = "default", mask, readOnly, ...props }: InputProps) {
  const plain = variant === "plain"
  const [composition, setComposition] = React.useState<string | null>(null)
  const collapsed = React.useRef(false)
  const masked = mask && mask.includes("#") && /^[#()/. -]+$/.test(mask) &&
    (!type || type === "text" || type === "tel")
    ? mask
    : undefined

  const maskProps: React.ComponentProps<"input"> | undefined = masked ? {
    inputMode: props.inputMode ?? "numeric",
    value: props.value == null ? undefined : composition ?? format(masked, String(props.value)),
    defaultValue: props.defaultValue == null ? undefined : format(masked, String(props.defaultValue)),
    onFocus(event) {
      // change 시점에는 선택 영역이 사라진다. 가상 키보드도 동작하도록 네이티브 이벤트에서 읽는다.
      const input = event.currentTarget
      function rememberSelection() {
        collapsed.current = input.selectionStart === input.selectionEnd
      }
      input.addEventListener("beforeinput", rememberSelection)
      input.addEventListener("blur", () => input.removeEventListener("beforeinput", rememberSelection), { once: true })
      props.onFocus?.(event)
    },
    onChange(event) {
      const native = event.nativeEvent as InputEvent
      // IME 조합을 가로채면 미완성 문자가 끊어지고 확정한 숫자가 두 번 들어간다.
      if (native.isComposing) {
        setComposition(event.currentTarget.value)
        return
      }
      setComposition(null)
      applyMask(event.currentTarget, masked, native.inputType, collapsed.current)
      props.onChange?.(event)
    },
    onCompositionEnd(event) {
      const input = event.currentTarget
      setComposition(null)
      applyMask(input, masked, "insertCompositionText")
      props.onCompositionEnd?.(event)
      // 일부 브라우저는 조합 확정 뒤 별도의 input 이벤트를 보내지 않는다.
      props.onChange?.({
        ...event, target: input, type: "change",
        preventDefault: () => event.preventDefault(),
        stopPropagation: () => event.stopPropagation(),
      })
    },
  } : undefined
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      readOnly={plain || readOnly}
      className={cn(
        "ui-control ui-text-entry h-control w-full min-w-0 rounded-control border border-input-strong bg-background px-4 py-1 text-base text-foreground transition-colors duration-fast ui-focus file:inline-flex file:h-control-xs file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-mute aria-invalid:border-destructive dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 tone-app:not-data-[slot=input-group-control]:px-3 tone-app:font-normal tone-app:dark:not-data-[slot=input-group-control]:bg-muted",
        type === "file" && "file:mr-3 file:cursor-pointer file:border-r file:border-border file:pr-3 disabled:file:text-mute",
        plain && "px-0 tone-app:not-data-[slot=input-group-control]:px-0 border-transparent bg-transparent disabled:bg-transparent dark:bg-transparent dark:disabled:bg-transparent tone-app:dark:not-data-[slot=input-group-control]:bg-transparent",
        className
      )}
      {...props}
      {...maskProps}
    />
  )
}

export { Input }
