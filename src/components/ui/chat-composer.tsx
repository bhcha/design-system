"use client"

/**
 * ChatComposer — 대화 입력기. 여러 줄 입력 칸 · 보내기 ↔ 중지 버튼 하나 · 첨부 목록과 삭제 · 앱의 동작 자리(actions).
 * 값 · 응답 상태 · 첨부 배열 · 실제 전송과 중지는 앱이 갖고, 컴포넌트는 키 · 누름을 걸러 콜백을 부른다.
 *
 * 해부도
 *   div[data-slot=chat-composer][data-status=idle|sending|responding]                      (layout=stacked, 기본)
 *   ├─ InputGroup (role=group, 이름 없음)
 *   │   ├─ InputGroupAddon block-start [data-slot=chat-composer-attachments-row]        (첨부가 있을 때만)
 *   │   │   └─ ul[aria-label=첨부][data-slot=chat-composer-attachments]
 *   │   │       └─ li[data-slot=chat-composer-attachment] > Item outline xs
 *   │   │           ├─ ItemMedia image [data-slot=chat-composer-attachment-media] {media}      (media 가 있을 때만, 장식)
 *   │   │           ├─ ItemContent: ItemTitle 이름 · ItemDescription 보조 글자(있을 때)
 *   │   │           └─ ItemActions: Button ghost icon-xs [data-slot=chat-composer-remove]
 *   │   │                 aria-label="{이름} 첨부 삭제" > XIcon(장식)                       (onRemoveAttachment 가 있을 때만)
 *   │   ├─ InputGroupTextarea [aria-label=label] rows=1 (data-slot=input-group-control)
 *   │   └─ InputGroupAddon block-end
 *   │       ├─ div[data-slot=chat-composer-actions] {actions}                              (비어 있어도 그린다)
 *   │       └─ Button sm [data-slot=chat-composer-submit][data-mode=send|stop]
 *   │             [aria-busy](보내는 중일 때만) [aria-describedby](sendBlocked 인 보내기 · 보내는 중일 때만)
 *   │             ArrowUpIcon | SquareIcon(장식) + "보내기" | "중지"   (보내는 중에는 Button loading 의 내용 구조)
 *   └─ div[role=status][aria-live=polite][aria-atomic=true][data-slot=chat-composer-status].sr-only > span(낭독 문장)
 *
 *   div[data-slot=chat-composer][data-status][data-layout=inline]                          (layout=inline)
 *   ├─ InputGroup (grid 세 열: actions · 입력 칸 · 버튼)
 *   │   ├─ InputGroupAddon block-start [data-slot=chat-composer-attachments-row]        (첨부가 있을 때만. 첫 행 전체, 안쪽은 위와 같다)
 *   │   ├─ div[data-slot=chat-composer-actions] {actions}                                  (actions 가 있을 때만)
 *   │   ├─ InputGroupTextarea [aria-label=label] rows=1                                    (stacked 와 같은 자리의 같은 요소)
 *   │   └─ Button icon-sm [data-slot=chat-composer-submit][data-mode=send|stop] aria-label="보내기" | "중지"
 *   │         ArrowUpIcon | SquareIcon(장식). 나머지 속성은 stacked 와 같다
 *   └─ div[role=status] …                                                                  (위와 같다)
 *
 * 토큰
 *   껍데기 InputGroup 그대로 — 1px border-input · rounded-control · bg-background, 포커스는 껍데기의 2px outline(ui-group-focus).
 *   입력 칸 InputGroupTextarea + field-sizing-content · max-h-40 · overflow-y-auto(최소 높이 min-h-16 은 Textarea 의 것).
 *   첨부 Item variant=outline size=xs + text-foreground(InputGroupAddon 의 text-muted-foreground 를 끊는다) · 이름 ItemTitle · 보조 글자 ItemDescription. 삭제 Button ghost icon-xs + XIcon.
 *   첨부 그림 ItemMedia variant=image + size-8(기존 간격 눈금) · rounded-sm, 아이콘은 size-4. 그림이 있는 항목의 글자만 wrap-anywhere(긴 이름이 그림 아래로 떨어지지 않는다).
 *   보내기 Button sm default + ArrowUpIcon, 막혔을 때 aria-disabled:bg-muted · aria-disabled:text-mute(Button 의 disabled 색과 같은 토큰).
 *   보내는 중 Button 의 loading 그대로 — 색은 default variant 그대로이고 막힘 색을 덮지 않는다. 새 토큰 없음.
 *   중지 같은 요소의 Button sm outline + SquareIcon.
 *   inline 껍데기 grid + p-0.5, 버튼 · actions 는 아래 끝(items-end), actions 최소 높이 min-h-control-sm.
 *   inline 입력 칸 min-h-0 · py-1 · pr-2 · pl-3.5(actions 가 있으면 pl-2) · 한 줄일 때 self-center.
 *   inline 의 긴 자리 글자는 placeholder:truncate + text-ellipsis(말줄임표는 입력 칸 자신에도 있어야 그려진다).
 *   터치에서는 pointer-coarse:min-h-control-touch · pointer-coarse:py-2.5. 최대 높이는 같은 max-h-40.
 *   inline 버튼 Button icon-sm(size-control-sm). variant 와 막힘 색은 stacked 와 같다.
 *   새 토큰 · 색 · 곡률 · 크기 없음.
 *
 * 상태
 *   대기 — 보낼 수 있음 / 빈 값(공백만 있는 값 포함)이라 보내기가 막힘(aria-disabled).
 *   allowAttachmentOnly 이고 첨부가 하나라도 있으면 빈 값도 보낼 수 있다. 응답 중 · 비활성의 막힘은 그대로다.
 *   앱이 막음(sendBlocked) — 글이 있어도 보내기가 막힌다(aria-disabled). 입력 칸은 계속 쓸 수 있고, 중지는 막지 않는다.
 *   보내는 중(status="sending") — 보내기를 누른 뒤 응답이 시작되기 전. 버튼은 처리 중(aria-busy)인 보내기다.
 *   값을 비워도 · 앱이 막아도 그대로이고, onStop 이 있어도 중지가 되지 않는다. 입력 칸은 계속 쓸 수 있다.
 *   응답 중(status="responding") — 버튼이 중지다. onStop 이 없으면 막힌 보내기로 남는다. 입력 칸은 계속 쓸 수 있다.
 *   비활성(disabled) — 입력 칸 · 버튼 · 삭제 버튼이 모두 네이티브 disabled. 언제나 이긴다(보내는 중의 aria-busy 도 꺼진다).
 *   배치 stacked(기본, 입력 칸 아래에 actions 와 버튼 줄) / inline(입력 칸 · actions · 버튼이 한 줄).
 *   inline 은 actions 가 비면 그 자리를 그리지 않는다. 글이 여러 줄이면 입력 칸만 자라고 actions 와 버튼은 아래 끝에 남는다.
 *   첨부 있음 / 없음(없으면 첨부 줄을 그리지 않는다). 첨부마다 그림 있음 / 없음(없으면 그림 자리를 그리지 않는다).
 *
 * 키보드·ARIA
 *   입력 칸에서 Enter 는 보내고 Shift+Enter 는 줄을 바꾼다. Alt · Ctrl · Meta 와 함께 누른 Enter 는 브라우저 기본 그대로다.
 *   조합 중(event.isComposing 이거나 keyCode 229)인 Enter 는 손대지 않는다. 반복(event.repeat) Enter 는 보내지 않는다.
 *   보낼 수 없는 맨 Enter 는 줄바꿈도 넣지 않는다. 응답 중의 Enter 는 보내지 않고 "응답이 끝나면 보낼 수 있습니다" 를 낭독한다.
 *   보내는 중의 Enter 도 같은 문장을 낭독한다. 앱이 막은 Enter 는 낭독하지 않는다 — 이유 문장은 앱의 것이다.
 *   Enter 와 버튼은 같은 판단(chatComposerSendability)을 쓴다 — 첨부만 보내기도 둘이 함께 열리고 함께 막힌다.
 *   보내기 ↔ 중지는 한 버튼 요소가 이름만 바꾼다(포커스가 그대로 남는다). 보이는 글자가 이름이고 아이콘은 장식이다.
 *   inline 의 버튼은 아이콘만 보이고 이름은 aria-label(labels.send · labels.stop)이다. 툴팁은 없다.
 *   실행 중 layout 을 바꿔도 입력 칸은 같은 요소다 — 값 · 포커스 · 선택이 남는다. 버튼은 다시 만들어진다.
 *   막힌 보내기는 aria-disabled 라 Tab 으로 닿고, 누름 · Enter · Space 는 아무 일도 하지 않는다.
 *   막힌 이유는 앱이 그린다. sendBlocked 이고 버튼이 보내기일 때만 sendBlockedDescribedBy 를 aria-describedby 로 잇는다.
 *   보내는 중의 버튼은 aria-busy · aria-disabled 이고 포커스를 받는다. 설명은 "보내는 중"(labels.sending)이다.
 *   중지로 넘어가면 같은 요소가 이 속성들을 떼고 포커스를 지킨다. 보내는 중의 시작은 낭독하지 않는다(진행 안내는 앱이 한다).
 *   버튼의 반복 Enter · Space 는 무시하고, 연속 누름(click 의 detail)에서 뜻이 바뀐 바로 다음 누름은 버린다.
 *   첨부 그림은 aria-hidden 이다 — 이름이 바로 옆에 글자로 있다. 버튼이나 링크를 넣지 않는다.
 *   첨부 목록은 ul + 이름 "첨부", 삭제 버튼 이름은 "{이름} 첨부 삭제". 지운 뒤 포커스가 body 로 떨어졌으면
 *   다음 삭제 버튼 → 없으면 앞 삭제 버튼 → 목록이 비면 입력 칸으로 보낸다. 포커스가 다른 곳에 있으면 건드리지 않는다.
 *   낭독은 입력기 옆 role=status 한 곳 — 버튼 뜻의 전환 · 응답 중이라 보내지 못함 · 첨부 삭제의 세 문장만 넣는다
 *   (응답의 시작 · 완료 · 중단은 ChatMessageList 가 알린다).
 *   ref 는 입력 칸(textarea)이다 — ChatToolCall 의 returnFocus 로 그대로 넘긴다.
 *   앱이 줄 것 — onSubmit 안에서 value 비우기 또는 status 바꾸기, status, 첨부마다 안정된 id.
 *   sendBlocked 인 동안 이유 요소를 그려 두고 그 id 를 준다. 보내는 중이 끝나면 status 를 responding 이나 idle 로 바꾼다.
 *   allowAttachmentOnly 를 켜면 글만 비워서는 다음 Enter 가 막히지 않는다 — onSubmit 안에서 status 를 바꾸거나 글과 첨부를 함께 비운다.
 *
 * 수용 기준
 *   - 응답 중에는 onSubmit 이 불리지 않는다. 입력은 계속할 수 있다.
 *   - 빈 값 · 공백만 있는 값은 보내지 않는다. 예외는 allowAttachmentOnly 이고 첨부가 있을 때뿐이다.
 *   - 조합 중인 Enter 와 반복 Enter 는 onSubmit 을 부르지 않는다.
 *   - 버튼의 뜻이 바뀌어도 버튼 요소가 같고, 한 번의 두 번 누름이 보내고 중지하지 않는다.
 *   - 첨부를 지운 뒤 document.activeElement 가 body 가 아니다.
 *   - sendBlocked 면 글이 있어도 onSubmit 이 불리지 않고 입력은 계속할 수 있다.
 *   - 보내는 중에는 버튼이 aria-busy 이고 포커스를 받으며 onSubmit 이 다시 불리지 않는다. 값을 비워도 그대로다.
 *   - 새 prop(sendBlocked · sendBlockedDescribedBy · status="sending")을 쓰지 않으면 DOM 이 전과 같다.
 *   - layout 을 주지 않으면 DOM 이 전과 같다.
 *   - inline 의 빈 입력은 정밀 포인터에서 기본 밀도 44px · compact 40px 이하이고, 터치에서 버튼은 44px 다.
 *   - inline 에서 글이 늘면 입력 칸이 max-h-40 까지 자라고 버튼 · actions 는 아래 끝에 남는다.
 *   - inline 의 버튼 이름은 labels.send 이고 응답 중에는 같은 요소가 labels.stop 이 된다.
 *   - 색 · 곡률 · 크기는 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { ArrowUpIcon, SquareIcon, XIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"

type ChatComposerStatus = "idle" | "sending" | "responding"
type ChatComposerLayout = "stacked" | "inline"
type ChatComposerMode = "send" | "stop"
type ChatComposerSendability = "ok" | "disabled" | "empty" | "app-blocked" | "sending" | "responding"
type ChatComposerAttachment = {
  id: string
  name: string
  meta?: string
  /** 이름 앞의 작은 그림이나 아이콘(img · svg 하나). 장식이라 보조 기술에는 숨긴다. 없으면 자리를 그리지 않는다. */
  media?: React.ReactNode
}

type ChatComposerLabels = {
  send: string
  stop: string
  /** 보내는 중인 버튼의 설명. */
  sending: string
  /** 첨부 목록의 이름. */
  attachments: string
  /** 삭제 버튼 이름: `${name} ${remove}` */
  remove: string
  /** 낭독: `${name} ${removedAnnounce}` */
  removedAnnounce: string
  toStopAnnounce: string
  toSendAnnounce: string
  blockedAnnounce: string
}

const DEFAULT_LABELS: ChatComposerLabels = {
  send: "보내기",
  stop: "중지",
  sending: "보내는 중",
  attachments: "첨부",
  remove: "첨부 삭제",
  removedAnnounce: "첨부 삭제됨",
  toStopAnnounce: "보내기 버튼이 중지로 바뀌었습니다",
  toSendAnnounce: "중지 버튼이 보내기로 바뀌었습니다",
  blockedAnnounce: "응답이 끝나면 보낼 수 있습니다",
}

/** 지금 보낼 수 있는가. 이유를 함께 낸다. 앞의 것이 이긴다. */
function chatComposerSendability(input: {
  value: string
  status: ChatComposerStatus
  disabled: boolean
  /** 글 없이도 보낼 첨부가 있는가. 없으면 false 와 같다. */
  hasSendableAttachments?: boolean
  /** 앱이 보내기를 막았는가. 없으면 false 와 같다. */
  sendBlocked?: boolean
}): ChatComposerSendability {
  if (input.disabled) return "disabled"
  if (input.value.trim() === "" && !input.hasSendableAttachments) return "empty"
  if (input.sendBlocked) return "app-blocked"
  if (input.status === "sending") return "sending"
  if (input.status === "responding") return "responding"
  return "ok"
}

type ChatComposerKeyEvent = {
  key: string
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  repeat: boolean
  isComposing: boolean
  keyCode: number
}

/** 입력 칸 keydown 의 처리. pass 는 손대지 않음(preventDefault 없음). 나머지 셋은 preventDefault 를 부른다. */
function chatComposerKeyAction(
  event: ChatComposerKeyEvent,
  sendability: ChatComposerSendability,
): "pass" | "swallow" | "blocked" | "send" {
  if (event.key !== "Enter") return "pass"
  if (event.isComposing || event.keyCode === 229) return "pass"
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return "pass"
  if (event.repeat) return "swallow"
  if (sendability === "ok") return "send"
  if (sendability === "responding" || sendability === "sending") return "blocked"
  return "swallow"
}

/** 버튼의 뜻 · 막힘 · 처리 중. 보내는 중은 값이 비워져도 남도록 sendability 보다 status 를 먼저 본다. */
function chatComposerButton(input: {
  status: ChatComposerStatus
  hasStop: boolean
  sendability: ChatComposerSendability
}): { mode: ChatComposerMode; blocked: boolean; busy: boolean } {
  if (input.status === "responding" && input.hasStop) return { mode: "stop", blocked: false, busy: false }
  if (input.status === "sending" && input.sendability !== "disabled") return { mode: "send", blocked: true, busy: true }
  return { mode: "send", blocked: input.sendability !== "ok", busy: false }
}

/** 연속 누름에서 뜻이 바뀐 바로 다음 누름을 버린다. previous 는 직전에 실제로 동작한 누름(없으면 null). true = 동작한다. */
function chatComposerPressGuard(
  previous: { mode: ChatComposerMode; detail: number } | null,
  press: { mode: ChatComposerMode; detail: number },
): boolean {
  if (
    previous !== null &&
    press.detail > 1 &&
    press.detail === previous.detail + 1 &&
    press.mode !== previous.mode
  ) {
    return false
  }
  return true
}

/** 버튼의 뜻이 바뀌었을 때의 낭독 문장. previous 는 첫 렌더에서 null. */
function chatComposerModeAnnouncement(input: {
  previous: ChatComposerMode | null
  next: ChatComposerMode
  labels: Pick<ChatComposerLabels, "toStopAnnounce" | "toSendAnnounce">
}): string | null {
  const { previous, next, labels } = input
  if (previous === "send" && next === "stop") return labels.toStopAnnounce
  if (previous === "stop" && next === "send") return labels.toSendAnnounce
  return null
}

/** index 자리의 첨부가 지워진 뒤 포커스가 갈 곳. remaining 은 지운 뒤 남은 개수. */
function chatComposerFocusAfterRemove(index: number, remaining: number): number | "input" {
  if (remaining <= 0) return "input"
  return Math.min(index, remaining - 1)
}

/** inline 에서 actions 자리를 그릴지. React 가 아무것도 그리지 않는 값이면 false. 빈 것을 그리는 컴포넌트는 알 수 없다. */
function chatComposerHasActions(actions: React.ReactNode): boolean {
  return actions !== null && actions !== undefined && typeof actions !== "boolean" && actions !== ""
}

type ChatComposerProps = Omit<React.ComponentProps<"div">, "onSubmit" | "children" | "ref"> & {
  /** 입력 칸의 이름(aria-label). 예: "메시지 입력" */
  label: string
  value: string
  onValueChange: (value: string) => void
  /** 보낼 때 한 번. 인자는 value 그대로다(다듬지 않는다). 앱이 이 안에서 값을 비우거나 status 를 바꾼다. */
  onSubmit: (value: string) => void
  /** 중지를 누를 때. 없으면 응답 중에도 버튼이 막힌 보내기로 남는다. */
  onStop?: () => void
  /** 보내기를 누른 뒤 응답이 시작되기 전에는 "sending", 응답을 기다리는 동안 "responding". */
  status?: ChatComposerStatus
  /** 앱이 정하는 보내기 막힘. 입력 칸은 그대로 쓰고 보내기 버튼과 Enter 만 막는다. 중지는 막지 않는다. 기본 false. */
  sendBlocked?: boolean
  /** 막힌 이유를 적은 앱 요소의 id. sendBlocked 인 동안 보내기 버튼의 aria-describedby 로 넘긴다. */
  sendBlockedDescribedBy?: string
  /** 입력 칸 · 버튼 · 삭제 버튼을 모두 네이티브 disabled 로 한다. */
  disabled?: boolean
  placeholder?: string
  /** 붙은 자료. 비면 첨부 줄을 그리지 않는다. 앱이 안정된 id 를 준다. */
  attachments?: ChatComposerAttachment[]
  /** 삭제 버튼을 누를 때. 없으면 삭제 버튼을 그리지 않는다. */
  onRemoveAttachment?: (id: string) => void
  /** 첨부가 하나라도 있으면 빈 글(공백만 있는 글 포함)도 보낼 수 있게 한다. 기본 false. */
  allowAttachmentOnly?: boolean
  /**
   * "stacked"(기본)는 입력 칸 아래에 actions 와 버튼 줄을 둔다.
   * "inline" 은 actions · 입력 칸 · 아이콘 버튼을 한 줄에 둔다. 좁은 패널에 쓴다.
   */
  layout?: ChatComposerLayout
  /** 앱의 "파일 첨부" 버튼 등. stacked 는 아래 줄 왼쪽, inline 은 입력 칸 왼쪽이고 비면 자리가 없다. */
  actions?: React.ReactNode
  labels?: Partial<ChatComposerLabels>
  /** 입력 칸 요소. ChatToolCall 의 returnFocus 로 넘긴다. */
  ref?: React.Ref<HTMLTextAreaElement>
}

const NO_ATTACHMENTS: ChatComposerAttachment[] = []

function ChatComposer({
  label,
  value,
  onValueChange,
  onSubmit,
  onStop,
  status = "idle",
  sendBlocked = false,
  sendBlockedDescribedBy,
  disabled = false,
  placeholder,
  attachments = NO_ATTACHMENTS,
  onRemoveAttachment,
  allowAttachmentOnly = false,
  layout = "stacked",
  actions,
  labels,
  ref,
  className,
  ...props
}: ChatComposerProps) {
  const merged = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels])
  const [message, setMessage] = React.useState({ seq: 0, text: "" })
  const announce = React.useCallback((text: string) => {
    setMessage((previous) => ({ seq: previous.seq + 1, text }))
  }, [])

  const rootRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLTextAreaElement | null>(null)
  const setInputRef = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      inputRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  const sendability = chatComposerSendability({
    value,
    status,
    disabled,
    hasSendableAttachments: allowAttachmentOnly && attachments.length > 0,
    sendBlocked,
  })
  const { mode, blocked, busy } = chatComposerButton({ status, hasStop: onStop !== undefined, sendability })

  // 뜻이 바뀐 커밋에서 한 번 낭독한다. 첫 렌더 · 같은 뜻의 다시 그리기는 낭독하지 않는다.
  const previousMode = React.useRef<ChatComposerMode | null>(null)
  React.useEffect(() => {
    const text = chatComposerModeAnnouncement({ previous: previousMode.current, next: mode, labels: merged })
    previousMode.current = mode
    if (text) announce(text)
  }, [announce, merged, mode])

  // 직전에 실제로 동작한 누름.
  const lastPress = React.useRef<{ mode: ChatComposerMode; detail: number } | null>(null)

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const action = chatComposerKeyAction(
      {
        key: event.key,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        repeat: event.repeat,
        isComposing: event.nativeEvent.isComposing,
        keyCode: event.keyCode,
      },
      sendability,
    )
    if (action === "pass") return
    event.preventDefault()
    if (action === "blocked") announce(merged.blockedAnnounce)
    if (action === "send") onSubmit(value)
  }

  function handleButtonKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault()
  }

  function handleButtonClick(event: React.MouseEvent<HTMLElement>) {
    if (blocked || disabled) return
    const press = { mode, detail: event.detail }
    if (!chatComposerPressGuard(lastPress.current, press)) {
      lastPress.current = null
      return
    }
    lastPress.current = press
    if (mode === "send") onSubmit(value)
    else onStop?.()
  }

  // 첨부 삭제 — 앱이 실제로 지운 커밋에서 한 번 낭독하고, 포커스가 body 로 떨어졌으면 옮긴다.
  const pendingRemove = React.useRef<{ id: string; index: number; name: string } | null>(null)
  React.useLayoutEffect(() => {
    const pending = pendingRemove.current
    if (!pending) return
    if (attachments.some((attachment) => attachment.id === pending.id)) return
    pendingRemove.current = null
    announce(`${pending.name} ${merged.removedAnnounce}`)
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    const target = chatComposerFocusAfterRemove(pending.index, attachments.length)
    if (target === "input") {
      inputRef.current?.focus()
      return
    }
    const buttons = rootRef.current?.querySelectorAll<HTMLElement>('[data-slot="chat-composer-remove"]')
    buttons?.[target]?.focus()
  })

  function remove(attachment: ChatComposerAttachment, index: number) {
    pendingRemove.current = { id: attachment.id, index, name: attachment.name }
    onRemoveAttachment?.(attachment.id)
  }

  const inline = layout === "inline"
  const hasActions = chatComposerHasActions(actions)
  const submitLabel = mode === "send" ? merged.send : merged.stop
  const submit = (
    <Button
      type="button"
      size={inline ? "icon-sm" : "sm"}
      variant={mode === "send" ? "default" : "outline"}
      data-slot="chat-composer-submit"
      data-mode={mode}
      // stacked 는 보이는 글자가 이름이다. inline 은 아이콘만 보여 이름을 따로 준다.
      aria-label={inline ? submitLabel : undefined}
      // Button 은 disabled 가 loading 을 이긴다. 보내는 중에는 막힘을 loading 에 맡긴다.
      disabled={disabled || (blocked && !busy)}
      focusableWhenDisabled={!disabled}
      // false 를 넘기면 Button 의 내용 구조가 바뀐다. 보내는 중이 아니면 넘기지 않은 것과 같게 둔다.
      loading={busy ? true : undefined}
      loadingLabel={merged.sending}
      aria-describedby={sendBlocked && mode === "send" ? sendBlockedDescribedBy : undefined}
      className={cn(
        inline && "col-start-3 tone-app:rounded-full",
        !busy && "aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-mute",
        inline && !busy && "tone-app:aria-disabled:bg-secondary tone-app:aria-disabled:text-muted-foreground",
      )}
      onKeyDown={handleButtonKeyDown}
      onClick={handleButtonClick}
    >
      {mode === "send" ? (
        <ArrowUpIcon aria-hidden="true" data-icon={inline ? undefined : "inline-start"} />
      ) : (
        <SquareIcon aria-hidden="true" data-icon={inline ? undefined : "inline-start"} />
      )}
      {inline ? null : submitLabel}
    </Button>
  )

  return (
    <div
      {...props}
      ref={rootRef}
      data-slot="chat-composer"
      data-status={status}
      data-layout={inline ? "inline" : undefined}
      className={cn("flex flex-col", className)}
    >
      {/* 자식의 네 자리(첨부 줄 · inline actions · 입력 칸 · 버튼 쪽)를 두 배치가 함께 쓴다.
          순서가 바뀌면 layout 을 바꿀 때 입력 칸이 다시 마운트되어 포커스와 조합이 끊긴다. */}
      <InputGroup className={inline ? "grid grid-cols-[auto_minmax(0,1fr)_auto] items-end p-0.5 tone-app:rounded-[calc(var(--spacing)*5)] tone-app:p-1.25 tone-app:not-has-disabled:bg-card" : undefined}>
        {attachments.length > 0 ? (
          <InputGroupAddon
            align="block-start"
            data-slot="chat-composer-attachments-row"
            className={inline ? "col-span-full" : undefined}
          >
            <ul
              aria-label={merged.attachments}
              data-slot="chat-composer-attachments"
              className="flex w-full flex-wrap gap-2"
            >
              {attachments.map((attachment, index) => (
                <li key={attachment.id} data-slot="chat-composer-attachment" className="max-w-full">
                  <Item variant="outline" size="xs" className="w-auto text-foreground">
                    {attachment.media ? (
                      <ItemMedia
                        variant="image"
                        aria-hidden="true"
                        data-slot="chat-composer-attachment-media"
                        className="relative group-data-[size=xs]/item:size-8 [&_svg:not([class*='size-'])]:size-4"
                      >
                        {attachment.media}
                      </ItemMedia>
                    ) : null}
                    <ItemContent className={attachment.media ? "wrap-anywhere" : undefined}>
                      <ItemTitle>{attachment.name}</ItemTitle>
                      {attachment.meta ? <ItemDescription>{attachment.meta}</ItemDescription> : null}
                    </ItemContent>
                    {onRemoveAttachment ? (
                      <ItemActions>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          data-slot="chat-composer-remove"
                          aria-label={`${attachment.name} ${merged.remove}`}
                          disabled={disabled}
                          onClick={() => remove(attachment, index)}
                        >
                          <XIcon aria-hidden="true" />
                        </Button>
                      </ItemActions>
                    ) : null}
                  </Item>
                </li>
              ))}
            </ul>
          </InputGroupAddon>
        ) : null}
        {inline && hasActions ? (
          <div data-slot="chat-composer-actions" className="col-start-1 flex min-h-control-sm items-center gap-1 tone-app:[&_button]:rounded-full tone-app:[&_button:not(:hover,:disabled,[data-disabled],[aria-expanded=true],.bg-primary,.bg-status-danger-soft,.bg-brand-google-fill)]:bg-secondary">
            {actions}
          </div>
        ) : null}
        <InputGroupTextarea
          ref={setInputRef}
          aria-label={label}
          rows={1}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            "field-sizing-content max-h-40 overflow-y-auto",
            inline &&
              "col-start-2 min-h-0 self-center py-1 pr-2 text-ellipsis placeholder:truncate pointer-coarse:min-h-control-touch pointer-coarse:py-2.5",
            inline && (hasActions ? "pl-2" : "pl-3.5"),
          )}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        {inline ? (
          submit
        ) : (
          <InputGroupAddon align="block-end" className="justify-between">
            <div data-slot="chat-composer-actions" className="flex items-center gap-1">
              {actions}
            </div>
            {submit}
          </InputGroupAddon>
        )}
      </InputGroup>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="chat-composer-status"
        className="sr-only"
      >
        {message.text ? <span key={message.seq}>{message.text}</span> : null}
      </div>
    </div>
  )
}

export {
  ChatComposer,
  chatComposerSendability,
  chatComposerKeyAction,
  chatComposerButton,
  chatComposerPressGuard,
  chatComposerModeAnnouncement,
  chatComposerFocusAfterRemove,
  chatComposerHasActions,
}
export type {
  ChatComposerStatus,
  ChatComposerLayout,
  ChatComposerAttachment,
  ChatComposerLabels,
  ChatComposerMode,
  ChatComposerProps,
}
