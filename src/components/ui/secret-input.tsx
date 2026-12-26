"use client"

/**
 * SecretInput — 붙여넣기 전용 마스킹 비밀 입력. 기계가 낸 키 · 토큰을 한 번 받아 앱에 넘기고 칸을 비운다.
 * 값은 DOM 입력 요소의 value 에만 있다. 읽는 길은 핸들의 take() 하나다.
 * 기계가 낸 키 · 토큰용이다. 사람이 외워 치는 비밀번호에는 쓰지 않는다.
 *
 * 해부도
 *   Field[data-slot=secret-input][data-state=empty|filled][data-invalid(오류일 때)] (role=group, 이름 없음)
 *   ├─ FieldLabel htmlFor={id}                                         {label}
 *   ├─ input#id type=password [data-slot=secret-input-control]
 *   │     autocomplete=off · autocorrect=off · autocapitalize=none · spellcheck=false
 *   │     aria-describedby="[오류id] 안내id 상태id" · aria-invalid=true(오류일 때) · disabled · placeholder
 *   │     (name · value · defaultValue 속성 없음)
 *   ├─ FieldError#오류id                                               {error}   (error 가 있을 때만)
 *   ├─ FieldDescription#안내id [data-slot=secret-input-notice]          {notice}
 *   ├─ p#상태id [data-slot=secret-input-state]                          안내 | 길이 | 빈 줄
 *   └─ div[role=status][aria-live=polite][aria-atomic=true][data-slot=secret-input-status].sr-only > span(낭독 문장)
 *
 * 토큰
 *   입력 — Input 의 클래스(file: 제외) + TextInput 의 text-foreground · disabled:placeholder:text-mute.
 *     h-control · rounded-control · border-input-strong · bg-background · ui-focus · aria-invalid:border-destructive · disabled:bg-muted.
 *   라벨 FieldLabel · 안내 FieldDescription · 오류 FieldError 그대로. 상태 줄 min-h-5 text-sm text-charcoal(한 줄 자리를 늘 차지한다).
 *   새 색 · 곡률 · 크기 없음.
 *
 * 상태
 *   빈 칸(상태 줄 빈 줄) / 채움(`붙여넣음 · N자`) / 막힌 입력 안내(`직접 입력할 수 없습니다. 붙여넣어 주세요.`) /
 *   글자 없는 붙여넣기 안내(`붙여넣을 글자가 없습니다.`) / 오류(error — aria-invalid · FieldError) / 비활성(네이티브 disabled, 값은 그대로).
 *   안내는 붙여넣기 · 비우기 · take() · clear() · blur 에서 내려간다. 타이머로 내리지 않는다.
 *
 * 키보드·ARIA
 *   붙여넣기(Cmd/Ctrl+V · 문맥 메뉴 — paste 이벤트)만 값을 넣고, 이전 값을 통째로 바꾼다. 값을 다듬지 않는다.
 *   지우기 키(beforeinput 의 delete…)는 값을 전부 비운다 — 한 글자만 지우지 않는다.
 *   Enter(insertLineBreak · insertParagraph)는 지나간다 — 폼의 Enter 제출이 산다.
 *   그 밖의 입력(타자 · 끌어다 놓기 · 자동 고침 · 되돌리기 · 모르는 inputType)은 막히고 안내가 한 번 낭독된다.
 *   막지 못한 입력(조합 글자 · 스크립트가 넣고 input 을 낸 값)은 input · compositionend 에서 비운다.
 *   keydown 은 건드리지 않는다. 리스너는 전부 네이티브(addEventListener)다.
 *   aria-describedby 순서는 오류 → 안내 → 상태 줄. 오류는 role="alert". 낭독은 role=status 한 곳.
 *   앱이 부른 take() · clear() 는 낭독하지 않는다. 붙여넣기만 받으므로 보고 치는 사람 · 받아쓰기 사용자는 쓸 수 없다.
 *
 * 수용 기준
 *   - 값을 넣는 길은 붙여넣기뿐이고, 붙여넣으면 이전 값이 통째로 바뀐다.
 *   - 값을 React 상태 · prop · DOM 속성에 두지 않는다. 내보내는 곳은 take() 하나다.
 *   - take() 는 값을 한 번만 돌려주고 칸을 비운다. clear() 와 떼어짐도 칸을 비운다.
 *   - 안내 · 상태 줄 · 오류가 입력의 aria-describedby 로 이어진다.
 *   - 색 · 곡률 · 크기는 globals.css 의 시맨틱 토큰에서만 나온다.
 *   - (하지 못하는 것) 돌려준 문자열 · 클립보드 · 브라우저 메모리는 이 컴포넌트가 지우지 못한다.
 */

import * as React from "react"
import { cn } from "@/lib/utils"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"

type SecretInputHandle = {
  /** 지금 값을 돌려주고 같은 호출 안에서 칸을 비운다. 두 번째 take() 는 "" 다. */
  take(): string
  /** 값을 버리고 칸을 비운다. */
  clear(): void
  /** 입력에 포커스를 준다. */
  focus(): void
}

type SecretInputIntent = "pass" | "clear" | "block"

type SecretInputLabels = {
  /** 상태 줄 · 낭독: `${filled} · ${n}${lengthUnit}` */
  filled: string
  lengthUnit: string
  blocked: string
  pasteEmpty: string
  /** 낭독만 — 사용자가 지웠을 때. */
  cleared: string
}

const DEFAULT_LABELS: SecretInputLabels = {
  filled: "붙여넣음",
  lengthUnit: "자",
  blocked: "직접 입력할 수 없습니다. 붙여넣어 주세요.",
  pasteEmpty: "붙여넣을 글자가 없습니다.",
  cleared: "지웠습니다",
}

const DEFAULT_NOTICE = "붙여넣기로만 넣을 수 있습니다. 값은 보관하지 않고, 제출하면 이 칸에서 지웁니다."

/** beforeinput 의 inputType 을 어떻게 다룰지. 허용 목록 방식 — 모르는 값은 막는다. */
function secretInputIntent(inputType: string): SecretInputIntent {
  if (inputType === "insertLineBreak" || inputType === "insertParagraph") return "pass"
  if (inputType.startsWith("delete")) return "clear"
  return "block"
}

/** 상태 줄 · 붙여넣기 낭독의 문장. 길이는 input.value.length(UTF-16 단위)다. */
function secretInputStateText(
  length: number,
  labels: Pick<SecretInputLabels, "filled" | "lengthUnit">,
): string {
  if (length <= 0) return ""
  return `${labels.filled} · ${length}${labels.lengthUnit}`
}

type SecretInputMessage = null | "blocked" | "pasteEmpty"

type SecretInputProps = {
  /** 보이는 라벨. 입력의 이름이다. */
  label: React.ReactNode
  /** 늘 보이는 안내. null · undefined 면 기본 문장. */
  notice?: React.ReactNode
  /** 있으면 오류 문장을 그리고 입력을 aria-invalid 로 한다. */
  error?: React.ReactNode
  /** 입력을 네이티브 disabled 로 한다. 값은 건드리지 않는다. */
  disabled?: boolean
  placeholder?: string
  /** 빈 ↔ 채움이 바뀔 때. 값은 넘기지 않는다. */
  onFilledChange?: (filled: boolean) => void
  labels?: Partial<SecretInputLabels>
  /** 입력 요소의 id. 없으면 useId. */
  id?: string
  /** 뿌리 요소에 더한다. */
  className?: string
  /** 명령형 핸들(입력 요소가 아니다). */
  ref?: React.Ref<SecretInputHandle>
}

function SecretInput({
  label,
  notice,
  error,
  disabled = false,
  placeholder,
  onFilledChange,
  labels,
  id,
  className,
  ref,
}: SecretInputProps) {
  const merged = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels])
  const generatedId = React.useId()
  const inputId = id ?? `${generatedId}-control`
  const errorId = `${inputId}-error`
  const noticeId = `${inputId}-notice`
  const stateId = `${inputId}-state`

  // React 상태는 길이 · 안내 종류 · 낭독 문장뿐이다. 값 문자열은 어디에도 담지 않는다.
  const [length, setLength] = React.useState(0)
  const [message, setMessageState] = React.useState<SecretInputMessage>(null)
  const [announcement, setAnnouncement] = React.useState({ seq: 0, text: "" })

  const inputRef = React.useRef<HTMLInputElement>(null)
  // 연달아 오는 이벤트가 렌더를 기다리지 않고 안내 종류를 보도록 거울을 둔다(값이 아니다).
  const messageRef = React.useRef<SecretInputMessage>(null)
  // 처리기가 최신 prop 을 보도록 한다.
  const latest = React.useRef({ labels: merged, onFilledChange })
  React.useLayoutEffect(() => {
    latest.current = { labels: merged, onFilledChange }
  })

  const handlers = React.useMemo(() => {
    function setMessage(next: SecretInputMessage) {
      messageRef.current = next
      setMessageState(next)
    }
    function announce(text: string) {
      setAnnouncement((previous) => ({ seq: previous.seq + 1, text }))
    }
    /** 칸을 비운다. 비우기 전에 값이 있었으면 true. */
    function empty(node: HTMLInputElement, keepMessage = false): boolean {
      const had = node.value !== ""
      node.value = ""
      setLength(0)
      if (!keepMessage) setMessage(null)
      if (had) latest.current.onFilledChange?.(false)
      return had
    }
    function block() {
      if (messageRef.current === "blocked") return
      setMessage("blocked")
      announce(latest.current.labels.blocked)
    }
    function pasteEmpty() {
      setMessage("pasteEmpty")
      announce(latest.current.labels.pasteEmpty)
    }
    return { setMessage, announce, empty, block, pasteEmpty }
  }, [])

  React.useImperativeHandle(
    ref,
    () => ({
      take() {
        const node = inputRef.current
        if (!node) return ""
        const taken = node.value
        handlers.empty(node)
        return taken
      },
      clear() {
        const node = inputRef.current
        if (node) handlers.empty(node)
      },
      focus() {
        inputRef.current?.focus()
      },
    }),
    [handlers],
  )

  // 리스너만 건다. 값을 지우는 정리를 갖지 않는다(떼어질 때 비우기는 아래 effect 가 한다).
  React.useEffect(() => {
    const node = inputRef.current
    if (!node) return

    function onPaste(event: ClipboardEvent) {
      event.preventDefault()
      const target = event.currentTarget as HTMLInputElement
      const text = event.clipboardData?.getData("text/plain") ?? ""
      // 글자가 없거나 줄바꿈뿐이면(한 줄 입력은 줄바꿈을 지운다) 값을 건드리지 않는다.
      if (text.replace(/[\r\n]/g, "") === "") {
        handlers.pasteEmpty()
        return
      }
      const had = target.value !== ""
      target.value = text
      // 한 줄 입력은 줄바꿈을 브라우저가 지운다 — 지운 뒤의 길이를 읽는다.
      const nextLength = target.value.length
      setLength(nextLength)
      handlers.setMessage(null)
      handlers.announce(secretInputStateText(nextLength, latest.current.labels))
      if (!had) latest.current.onFilledChange?.(true)
    }

    function onBeforeInput(event: InputEvent) {
      const intent = secretInputIntent(event.inputType ?? "")
      if (intent === "pass") return
      event.preventDefault()
      if (intent === "clear") {
        if (handlers.empty(event.currentTarget as HTMLInputElement)) {
          handlers.announce(latest.current.labels.cleared)
        }
        return
      }
      handlers.block()
    }

    // 막지 못한 입력(조합 글자 · 스크립트 · 자동 채움)은 남기지 않는다.
    function onUnblocked(event: Event) {
      // 안내가 이미 떠 있으면 그대로 두고 다시 낭독하지 않는다.
      handlers.empty(event.currentTarget as HTMLInputElement, true)
      handlers.block()
    }

    function onDrop(event: DragEvent) {
      event.preventDefault()
      handlers.block()
    }

    function onBlur() {
      handlers.setMessage(null)
    }

    node.addEventListener("paste", onPaste)
    node.addEventListener("beforeinput", onBeforeInput)
    node.addEventListener("input", onUnblocked)
    node.addEventListener("compositionend", onUnblocked)
    node.addEventListener("drop", onDrop)
    node.addEventListener("blur", onBlur)
    return () => {
      node.removeEventListener("paste", onPaste)
      node.removeEventListener("beforeinput", onBeforeInput)
      node.removeEventListener("input", onUnblocked)
      node.removeEventListener("compositionend", onUnblocked)
      node.removeEventListener("drop", onDrop)
      node.removeEventListener("blur", onBlur)
    }
  }, [handlers])

  // 떼어질 때 칸을 비운다. 의존 배열이 비어 있어 다시 그리기에서는 돌지 않는다.
  React.useEffect(() => {
    const node = inputRef.current
    return () => {
      if (node) node.value = ""
    }
  }, [])

  const hasError = error !== undefined && error !== null && error !== false
  const stateText =
    message === "blocked"
      ? merged.blocked
      : message === "pasteEmpty"
        ? merged.pasteEmpty
        : secretInputStateText(length, merged)
  const describedBy = [hasError ? errorId : null, noticeId, stateId].filter(Boolean).join(" ")

  return (
    <Field
      data-slot="secret-input"
      data-state={length > 0 ? "filled" : "empty"}
      data-invalid={hasError ? "true" : undefined}
      className={className}
    >
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <input
        ref={inputRef}
        id={inputId}
        type="password"
        data-slot="secret-input-control"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby={describedBy}
        aria-invalid={hasError ? true : undefined}
        disabled={disabled}
        placeholder={placeholder}
        className={cn(
          "ui-control ui-text-entry h-control w-full min-w-0 rounded-control border border-input-strong bg-background px-4 py-1 text-base text-foreground transition-colors duration-fast ui-focus placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-mute disabled:placeholder:text-mute aria-invalid:border-destructive dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 tone-app:px-3 tone-app:font-normal tone-app:dark:bg-muted",
        )}
      />
      {hasError ? <FieldError id={errorId}>{error}</FieldError> : null}
      <FieldDescription id={noticeId} data-slot="secret-input-notice">
        {notice ?? DEFAULT_NOTICE}
      </FieldDescription>
      <p id={stateId} data-slot="secret-input-state" className="min-h-5 text-sm text-charcoal">
        {stateText}
      </p>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="secret-input-status"
        className="sr-only"
      >
        {announcement.text ? <span key={announcement.seq}>{announcement.text}</span> : null}
      </div>
    </Field>
  )
}

export { SecretInput, secretInputIntent, secretInputStateText }
export type { SecretInputHandle, SecretInputIntent, SecretInputLabels, SecretInputProps }
