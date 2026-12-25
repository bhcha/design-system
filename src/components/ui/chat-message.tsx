"use client"

/**
 * ChatMessage — 대화 메시지 목록과 항목. 사용자 · 어시스턴트 · 알림 발화(`ChatMessage`)와
 * 도구 호출(`ChatToolCall`, 승인 요청 포함)을 한 목록(`ChatMessageList`)에 둔다.
 * 메시지 배열 · 상태 · 도구 실행 · 스크롤 · 입력 칸은 앱이 맡고, 컴포넌트는 넘겨받은 상태를 그린다.
 *
 * 해부도
 *   div[data-slot=chat-message-list-root]
 *   ├─ div[role=list][aria-label][data-slot=chat-message-list]
 *   │   ├─ div[role=listitem][data-slot=chat-message][data-sender][data-status][aria-busy(생성 중)]
 *   │   │   ├─ p[data-slot=chat-message-head]  발화자 글자 / 생성 중: 회전 아이콘(장식) + "생성 중"
 *   │   │   │                                   / 중단됨: span[data-slot=chat-message-stopped] 정지 아이콘(장식) + "중단됨"
 *   │   │   └─ div[data-slot=chat-message-body] 본문(사용자는 Card muted 면 안)
 *   │   └─ div[role=listitem][data-slot=chat-tool-call][data-state]
 *   │       └─ Card sm [role=group][aria-labelledby=머리]
 *   │           ├─ 머리  "도구 호출" + code[data-slot=chat-tool-name] · span[data-slot=chat-tool-state][tabindex=-1] > Badge
 *   │           ├─ 인자  "인자" + pre[data-slot=chat-tool-args]                   (args 가 있을 때)
 *   │           ├─ 버튼  div[data-slot=chat-tool-actions] 승인 · 거절 · 계속 허용(onApproveAlways 를 줄 때만)   (승인 대기일 때만)
 *   │           └─ 내용  div[data-slot=chat-tool-output] "결과" | "오류" + children (result · error 일 때만)
 *   └─ div[role=status][aria-live=polite][aria-atomic=true][data-slot=chat-message-status].sr-only > span(낭독 문장)
 *
 * 토큰
 *   항목 flex-col gap-1 · 머리 text-sm, 발화자 font-medium text-foreground, 생성 중 text-xs text-charcoal · 아이콘 size-3 motion-safe:animate-spin.
 *   중단됨 표시도 같은 토큰(text-xs text-charcoal · 아이콘 size-3, 회전 없음)이다.
 *   본문 어시스턴트 text-base text-foreground(면 없음) · 사용자 Card variant=muted size=sm · 알림 text-sm text-charcoal. 모두 whitespace-pre-wrap break-words.
 *   도구 카드 Card size=sm(1px hairline) · "도구 호출" text-xs text-charcoal · 이름 font-mono text-sm font-medium.
 *   인자 pre font-mono text-sm · rounded-inner · bg-muted · p-2(줄을 바꾸고 스크롤하지 않는다).
 *   버튼 Button sm(승인 default · 거절 outline · 계속 허용 ghost — 가장 약하게, 맨 끝에). 내용 캡션 결과 text-charcoal · 오류 text-destructive.
 *   상태 배지 — 승인 대기 warning + ShieldQuestion / 승인됨 muted + Check / 실행 중 muted + Loader2(회전) /
 *   결과 success + Check / 오류 danger + TriangleAlert / 거절됨 muted + Ban. 상태 줄 포커스 ui-focus.
 *   새 색 · 곡률 · 크기 없음.
 *
 * 상태
 *   메시지: 완료 / 생성 중(본문이 비어 있을 수 있다) / 중단됨(끝까지 가지 못하고 멈춘 응답). 발화자: 사용자 / 어시스턴트 / 알림.
 *   도구: 승인 대기 / 승인됨(앱이 state 를 넘기기 전) / 실행 중 / 결과 / 오류 / 거절됨.
 *
 * 키보드·ARIA
 *   목록 role=list + 이름, 항목 role=listitem. 생성 중인 항목은 aria-busy="true".
 *   낭독은 목록의 형제 role=status 한 곳이 맡는다 — 생성 시작 · 완료 · 중단 · 승인 요청 등장 · 결정에 한 문장씩.
 *   붙는 토큰과 처음부터 완료로 그려진 메시지는 낭독하지 않는다. 목록과 그 조상에는 aria-live 가 없다.
 *   도구 카드는 role=group 이고 이름이 "도구 호출 {name}" 이다. 버튼은 모두 보통 버튼이라 Tab 으로 닿고(승인 → 거절 → 계속 허용) Enter · Space 로 누른다.
 *   버튼은 모두 aria-describedby 로 도구 이름을 설명으로 갖는다.
 *   계속 허용은 승인과 같은 낭독 · 상태 줄 · 포커스 규칙을 따른다.
 *   승인 요청이 나타날 때 포커스 · 스크롤을 옮기지 않는다. 결정 뒤 포커스가 body 로 떨어졌으면 returnFocus(입력 칸)로,
 *   그것이 없거나 받지 못하면 그 항목의 상태 줄로 보낸다. 포커스가 다른 곳에 있으면 건드리지 않는다.
 *   앱이 줄 것 — returnFocus(입력 칸 ref), 항목마다 안정된 key(메시지 id).
 *
 * 수용 기준
 *   - 발화자가 글자로 읽힌다. 결과와 오류가 글자와 아이콘으로 다르다.
 *   - 토큰이 붙는 동안 낭독 영역의 문장은 바뀌지 않는다. 생성 시작과 끝(완료 · 중단)에 각각 한 번 바뀐다.
 *   - 승인 요청이 나타나도 포커스가 있던 곳에 그대로 있다.
 *   - 한 요청의 결정은 한 번만 전달된다. 결정 뒤 그 요청의 버튼이 없다.
 *   - onApproveAlways 를 주지 않으면 버튼은 승인 · 거절 둘이다.
 *   - 한 요청에서 onDecision 과 onApproveAlways 를 합쳐 한 번만 불린다.
 *   - 결정 뒤 document.activeElement 가 body 가 아니다.
 *   - 색 · 곡률 · 크기는 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import {
  BanIcon,
  CheckIcon,
  CircleStopIcon,
  Loader2Icon,
  ShieldQuestionIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

type ChatMessageSender = "user" | "assistant" | "notice"
type ChatMessageStatus = "streaming" | "complete" | "stopped"
type ChatToolState = "approval" | "running" | "result" | "error" | "denied"
type ChatToolDecision = "approve" | "deny"
/** 화면에 보이는 상태. approval 에서 결정이 났지만 앱이 state 를 아직 안 바꾼 동안이 approved / denied 다. */
type ChatToolDisplay = ChatToolState | "approved"

type ChatMessageLabels = {
  /** 생성 중인 메시지에 보이는 글자. */
  streaming: string
  /** 낭독: `${speaker} ${streamingAnnounce}` */
  streamingAnnounce: string
  /** 낭독: `${speaker} ${completeAnnounce}` */
  completeAnnounce: string
  /** 끝까지 가지 못하고 멈춘 메시지에 보이는 글자. */
  stopped: string
  /** 낭독: `${speaker} ${stoppedAnnounce}` */
  stoppedAnnounce: string
  /** 도구 카드 머리의 글자. */
  toolCall: string
  args: string
  approval: string
  /** 낭독: `${approvalAnnounce} ${name}` */
  approvalAnnounce: string
  approve: string
  deny: string
  /** onApproveAlways 를 줄 때만 보이는 세 번째 버튼의 글자. */
  approveAlways: string
  approved: string
  denied: string
  running: string
  result: string
  error: string
}

const DEFAULT_LABELS: ChatMessageLabels = {
  streaming: "생성 중",
  streamingAnnounce: "응답 생성 중",
  completeAnnounce: "응답 완료",
  stopped: "중단됨",
  stoppedAnnounce: "응답 중단됨",
  toolCall: "도구 호출",
  args: "인자",
  approval: "승인 대기",
  approvalAnnounce: "도구 승인 요청",
  approve: "승인",
  deny: "거절",
  approveAlways: "이 대화에서 계속 허용",
  approved: "승인됨",
  denied: "거절됨",
  running: "실행 중",
  result: "결과",
  error: "오류",
}

/** 메시지 상태 전환의 낭독 문장. 낭독하지 않으면 null. previous 는 첫 렌더에서 null. */
function chatStatusAnnouncement(input: {
  speaker: string
  previous: ChatMessageStatus | null
  next: ChatMessageStatus
  labels: Pick<ChatMessageLabels, "streamingAnnounce" | "completeAnnounce"> &
    Partial<Pick<ChatMessageLabels, "stoppedAnnounce">>
}): string | null {
  const { speaker, previous, next, labels } = input
  if (next === "streaming" && previous !== "streaming") return `${speaker} ${labels.streamingAnnounce}`
  if (previous === "streaming" && next === "complete") return `${speaker} ${labels.completeAnnounce}`
  if (previous === "streaming" && next === "stopped") {
    return `${speaker} ${labels.stoppedAnnounce ?? DEFAULT_LABELS.stoppedAnnounce}`
  }
  return null
}

/** 화면에 보이는 도구 상태. */
function chatToolDisplay(state: ChatToolState, decided: ChatToolDecision | null): ChatToolDisplay {
  if (state !== "approval" || decided === null) return state
  return decided === "approve" ? "approved" : "denied"
}

/** 승인 요청이 나타났을 때의 낭독 문장. 그 밖에는 null. */
function chatToolAnnouncement(input: {
  name: string
  previous: ChatToolDisplay | null
  next: ChatToolDisplay
  labels: Pick<ChatMessageLabels, "approvalAnnounce">
}): string | null {
  const { name, previous, next, labels } = input
  if (next === "approval" && previous !== "approval") return `${labels.approvalAnnounce} ${name}`
  return null
}

type ChatMessageContextValue = {
  announce: (text: string) => void
  labels: ChatMessageLabels
}

const ChatMessageContext = React.createContext<ChatMessageContextValue | null>(null)

function useChatContext() {
  const context = React.useContext(ChatMessageContext)
  return { announce: context?.announce, labels: context?.labels ?? DEFAULT_LABELS }
}

type ChatMessageListProps = Omit<React.ComponentProps<"div">, "role" | "aria-live"> & {
  /** 목록의 이름(aria-label). 예: "대화" */
  label: string
  /** 안쪽 항목이 쓰는 글자. 빠진 것은 기본 한국어. */
  labels?: Partial<ChatMessageLabels>
}

function ChatMessageList({ label, labels, className, children, ...props }: ChatMessageListProps) {
  const [message, setMessage] = React.useState({ seq: 0, text: "" })
  const announce = React.useCallback((text: string) => {
    setMessage((previous) => ({ seq: previous.seq + 1, text }))
  }, [])
  const merged = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels])
  const context = React.useMemo(() => ({ announce, labels: merged }), [announce, merged])

  return (
    <div data-slot="chat-message-list-root" className="flex flex-col">
      <div
        {...props}
        role="list"
        aria-label={label}
        data-slot="chat-message-list"
        className={cn("flex flex-col gap-4", className)}
      >
        <ChatMessageContext.Provider value={context}>{children}</ChatMessageContext.Provider>
      </div>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="chat-message-status"
        className="sr-only"
      >
        {message.text ? <span key={message.seq}>{message.text}</span> : null}
      </div>
    </div>
  )
}

type ChatMessageProps = Omit<React.ComponentProps<"div">, "role"> & {
  /** 발화자의 종류. HTML role 과 헷갈리지 않게 sender 라 부른다. */
  sender: ChatMessageSender
  /** 보이는 발화자 이름. 예: "나" · "어시스턴트" · "알림" */
  speaker: string
  /** 생성 중인 응답에 "streaming". */
  status?: ChatMessageStatus
}

function ChatMessage({
  sender,
  speaker,
  status = "complete",
  className,
  children,
  ...props
}: ChatMessageProps) {
  const { announce, labels } = useChatContext()
  const previous = React.useRef<ChatMessageStatus | null>(null)

  React.useEffect(() => {
    const text = chatStatusAnnouncement({ speaker, previous: previous.current, next: status, labels })
    previous.current = status
    if (text) announce?.(text)
  }, [announce, labels, speaker, status])

  const streaming = status === "streaming"
  const text =
    sender === "notice"
      ? "text-sm text-charcoal whitespace-pre-wrap break-words"
      : "text-base text-foreground whitespace-pre-wrap break-words"

  return (
    <div
      {...props}
      role="listitem"
      data-slot="chat-message"
      data-sender={sender}
      data-status={status}
      aria-busy={streaming ? true : undefined}
      className={cn("flex flex-col gap-1", className)}
    >
      <p data-slot="chat-message-head" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-foreground tone-app:text-xs tone-app:text-muted-foreground">{speaker}</span>
        {streaming ? (
          <span className="inline-flex items-center gap-1 text-xs text-charcoal">
            <Loader2Icon aria-hidden="true" className="size-3 motion-safe:animate-spin" />
            {labels.streaming}
          </span>
        ) : null}
        {status === "stopped" ? (
          <span data-slot="chat-message-stopped" className="inline-flex items-center gap-1 text-xs text-charcoal">
            <CircleStopIcon aria-hidden="true" className="size-3" />
            {labels.stopped}
          </span>
        ) : null}
      </p>
      <div data-slot="chat-message-body">
        {sender === "user" ? (
          <Card variant="muted" size="sm" className="tone-app:rounded-control">
            <CardContent className={text}>{children}</CardContent>
          </Card>
        ) : (
          <div className={text}>{children}</div>
        )}
      </div>
    </div>
  )
}

const TOOL_BADGE: Record<
  ChatToolDisplay,
  {
    variant: "warning" | "muted" | "success" | "danger"
    Icon: typeof CheckIcon
    label: keyof ChatMessageLabels
    spin?: boolean
  }
> = {
  approval: { variant: "warning", Icon: ShieldQuestionIcon, label: "approval" },
  approved: { variant: "muted", Icon: CheckIcon, label: "approved" },
  running: { variant: "muted", Icon: Loader2Icon, label: "running", spin: true },
  result: { variant: "success", Icon: CheckIcon, label: "result" },
  error: { variant: "danger", Icon: TriangleAlertIcon, label: "error" },
  denied: { variant: "muted", Icon: BanIcon, label: "denied" },
}

type ChatToolCallProps = Omit<React.ComponentProps<"div">, "role"> & {
  /** 도구 이름. 예: "read_file" */
  name: string
  /** 인자. 앱이 미리 문자열로 만든다(예: JSON.stringify(v, null, 2)). 없으면 인자 칸을 그리지 않는다. */
  args?: string
  state: ChatToolState
  /** state="approval" 에서 버튼을 누르면 요청 하나에 한 번 불린다. */
  onDecision?: (decision: ChatToolDecision) => void
  /** 주면 승인 대기에 "계속 허용" 버튼이 보인다. 그 버튼을 누르면 onDecision 대신 이것이 한 번 불린다. */
  onApproveAlways?: () => void
  /** 결정 뒤 포커스가 사라졌을 때 보낼 곳(입력 칸). */
  returnFocus?: React.RefObject<HTMLElement | null>
}

function ChatToolCall({
  name,
  args,
  state,
  onDecision,
  onApproveAlways,
  returnFocus,
  className,
  children,
  ...props
}: ChatToolCallProps) {
  const { announce, labels } = useChatContext()
  const [decided, setDecided] = React.useState<ChatToolDecision | null>(null)
  const decidedRef = React.useRef<ChatToolDecision | null>(null)
  const rescuePending = React.useRef(false)
  const stateRef = React.useRef<HTMLSpanElement>(null)
  const previousDisplay = React.useRef<ChatToolDisplay | null>(null)
  const id = React.useId()
  const headId = `${id}-head`
  const nameId = `${id}-name`

  // approval 을 벗어나면 결정을 비운다. 같은 항목이 다시 approval 이 되면 새 요청이다.
  const [seenState, setSeenState] = React.useState(state)
  if (seenState !== state) {
    setSeenState(state)
    if (state !== "approval") setDecided(null)
  }
  React.useEffect(() => {
    if (state !== "approval") decidedRef.current = null
  }, [state])

  const display = chatToolDisplay(state, decided)

  React.useEffect(() => {
    const text = chatToolAnnouncement({ name, previous: previousDisplay.current, next: display, labels })
    previousDisplay.current = display
    if (text) announce?.(text)
  }, [announce, display, labels, name])

  // 결정으로 버튼이 지워진 커밋에서 한 번 — 포커스가 body 로 떨어졌을 때만 옮긴다.
  React.useLayoutEffect(() => {
    if (!rescuePending.current) return
    rescuePending.current = false
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    const target = returnFocus?.current
    if (target?.isConnected) {
      target.focus()
      if (document.activeElement === target) return
    }
    stateRef.current?.focus()
  })

  function decide(decision: ChatToolDecision, always = false) {
    if (decidedRef.current !== null) return
    decidedRef.current = decision
    rescuePending.current = true
    setDecided(decision)
    if (always) onApproveAlways?.()
    else onDecision?.(decision)
    announce?.(`${name} ${decision === "approve" ? labels.approved : labels.denied}`)
  }

  const badge = TOOL_BADGE[display]
  const output = state === "result" || state === "error"

  return (
    <div
      {...props}
      role="listitem"
      data-slot="chat-tool-call"
      data-state={display}
      className={className}
    >
      <Card size="sm" role="group" aria-labelledby={headId} className="tone-app:rounded-control tone-app:bg-muted">
        <CardContent className="flex flex-wrap items-center justify-between gap-2">
          <span id={headId} className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs text-charcoal">{labels.toolCall}</span>{" "}
            <code
              id={nameId}
              data-slot="chat-tool-name"
              className="font-mono text-sm font-medium text-foreground break-all"
            >
              {name}
            </code>
          </span>
          <span
            ref={stateRef}
            tabIndex={-1}
            data-slot="chat-tool-state"
            className="inline-flex rounded-full ui-focus"
          >
            <Badge variant={badge.variant}>
              <badge.Icon
                aria-hidden="true"
                className={badge.spin ? "motion-safe:animate-spin" : undefined}
              />
              {labels[badge.label]}
            </Badge>
          </span>
        </CardContent>
        {args ? (
          <CardContent className="flex flex-col gap-1">
            <p className="text-xs text-charcoal">{labels.args}</p>
            <pre
              data-slot="chat-tool-args"
              className="rounded-inner bg-muted p-2 font-mono text-sm text-foreground whitespace-pre-wrap break-all"
            >
              {args}
            </pre>
          </CardContent>
        ) : null}
        {display === "approval" ? (
          <CardContent data-slot="chat-tool-actions" className="flex flex-wrap gap-2">
            <Button size="sm" aria-describedby={nameId} onClick={() => decide("approve")}>
              {labels.approve}
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-describedby={nameId}
              onClick={() => decide("deny")}
            >
              {labels.deny}
            </Button>
            {onApproveAlways ? (
              <Button
                size="sm"
                variant="ghost"
                aria-describedby={nameId}
                onClick={() => decide("approve", true)}
              >
                {labels.approveAlways}
              </Button>
            ) : null}
          </CardContent>
        ) : null}
        {output ? (
          <CardContent data-slot="chat-tool-output" className="flex flex-col gap-1">
            <p className={cn("text-xs", state === "error" ? "text-destructive" : "text-charcoal")}>
              {state === "error" ? labels.error : labels.result}
            </p>
            <div className="text-sm text-foreground whitespace-pre-wrap break-words">{children}</div>
          </CardContent>
        ) : null}
      </Card>
    </div>
  )
}

export {
  ChatMessageList,
  ChatMessage,
  ChatToolCall,
  chatStatusAnnouncement,
  chatToolAnnouncement,
  chatToolDisplay,
}
export type {
  ChatMessageSender,
  ChatMessageStatus,
  ChatToolState,
  ChatToolDecision,
  ChatToolDisplay,
  ChatMessageLabels,
}
