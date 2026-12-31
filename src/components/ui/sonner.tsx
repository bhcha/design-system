"use client"

/**
 * shadcn/ui sonner (base-nova, sonner) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   <Toaster /> 하나를 둔다 → toast() 가 오른쪽 아래(기본)에 쌓인다 ─ 아이콘 · 제목 · 설명 · 액션
 *
 *   ToastNotification 은 종 · 제목 · 남은 초 · 닫기 단추 아래에 본문을 둔다.
 *   toast.custom 에 duration: Infinity 를 주고 ToastNotification 의 onDismiss 에서 toast.dismiss(id) 를 부른다.
 *
 * 토큰
 *   --normal-bg popover · --normal-text popover-foreground · --normal-border border(hairline) · --border-radius radius(12px)
 *   그림자: 기본 톤은 없음(shadow-none!), 앱 톤은 --shadow-popover · 두 밝기 모두 시맨틱 토큰을 따른다.
 *
 * 상태
 *   기본 / success / info / warning / error / loading
 *
 *   ToastNotification 은 포인터·포커스가 머물거나 문서가 숨거나 paused 이면 남은 시간을 보존한다.
 *
 * 키보드·ARIA
 *   sonner — 알림 영역은 aria-live 로 읽힌다. Alt+T 로 알림 영역으로 포커스 이동.
 *   액션 버튼에는 동작이 드러나는 라벨을 쓴다.
 *
 * 수용 기준
 *   - 기본 톤의 토스트에는 그림자가 없다. 앱 톤에서는 --shadow-popover 를 쓴다.
 *   - 알림은 스크린리더에 읽힌다. 남은 초는 매번 다시 읽히지 않는다.
 *   - 닫기나 시간 만료 중 먼저 일어난 동작만 onDismiss 를 부른다.
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { BellIcon, XIcon, CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="group tone-app:font-sans!"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          // sonner 의 규칙은 레이어 밖에 있어 !important 로 이긴다.
          // ToastNotification 은 자신의 여백과 그림자를 쓰고, 다른 맞춤 알림의 스타일은 유지한다.
          toast: "shadow-none! tone-app:rounded-container! tone-app:shadow-[var(--shadow-popover)]! tone-app:min-h-12! tone-app:px-3.5! tone-app:py-2.5! tone-app:text-base! has-[[data-slot=toast-notification]]:w-(--width) tone-app:has-[[data-slot=toast-notification]]:p-0! tone-app:has-[[data-slot=toast-notification]]:shadow-none!",
          actionButton: "tone-app:h-control-sm! tone-app:rounded-md! tone-app:px-2.5! tone-app:text-xs! tone-app:focus-visible:ring-2! tone-app:focus-visible:ring-ring! tone-app:focus-visible:ring-offset-2! tone-app:focus-visible:ring-offset-popover!",
          // sonner 의 밝은 테마 회색은 어두운 면에서 읽히지 않는다.
          description: "tone-app:text-muted-foreground!",
        },
      }}
      {...props}
    />
  )
}

type ToastNotificationProps = {
  title: string
  description: string
  /** 양수인 밀리초. 일시 정지한 시간은 제외한다. */
  duration?: number
  paused?: boolean
  onDismiss: () => void
}

function ToastNotification({
  title,
  description,
  duration = 5000,
  paused = false,
  onDismiss,
}: ToastNotificationProps) {
  const delay = Number.isFinite(duration) && duration > 0 ? duration : 5000
  const root = React.useRef<HTMLDivElement>(null)
  const dismissed = React.useRef(false)

  function dismiss() {
    if (dismissed.current) return
    dismissed.current = true
    onDismiss()
  }

  return (
    <div
      ref={root}
      data-slot="toast-notification"
      className="w-full rounded-container border bg-popover text-sm wrap-anywhere text-popover-foreground tone-app:shadow-popover"
    >
      <div className="flex items-center gap-2 border-b py-1.5 pr-1.5 pl-3">
        <BellIcon aria-hidden="true" className="size-control-icon shrink-0 text-muted-foreground" />
        <strong className="min-w-0 flex-1 font-semibold">{title}</strong>
        <Countdown key={delay} root={root} duration={delay} paused={paused} onEnd={dismiss} />
        <Button type="button" variant="ghost" size="icon-sm" aria-label="알림 닫기" onClick={dismiss}>
          <XIcon aria-hidden="true" />
        </Button>
      </div>
      <p className="p-3">{description}</p>
    </div>
  )
}

function Countdown({ root, duration, paused, onEnd }: {
  root: React.RefObject<HTMLDivElement | null>
  duration: number
  paused: boolean
  onEnd: () => void
}) {
  const remaining = React.useRef(duration)
  const [seconds, setSeconds] = React.useState(Math.ceil(duration / 1000))
  const finish = React.useEffectEvent(onEnd)

  React.useEffect(() => {
    const element = root.current
    if (paused || !element) return
    // Sonner의 목록 항목도 Tab으로 포커스를 받을 수 있다.
    const target = element.closest<HTMLElement>("[data-sonner-toast]") ?? element
    let deadline = 0
    let timeout: number
    let hovered = target.matches(":hover")
    let focused = target.matches(":focus-within")

    const tick = () => {
      const left = deadline - performance.now()
      if (left <= 0) {
        finish()
        return
      }
      const next = Math.ceil(left / 1000)
      setSeconds(next)
      timeout = window.setTimeout(tick, left - (next - 1) * 1000)
    }
    const stop = () => {
      if (!deadline) return
      remaining.current = deadline - performance.now()
      deadline = 0
      window.clearTimeout(timeout)
    }
    const update = () => {
      if (hovered || focused || document.hidden) {
        stop()
      } else if (!deadline) {
        deadline = performance.now() + remaining.current
        tick()
      }
    }
    const enter = () => { hovered = true; update() }
    const leave = () => { hovered = false; update() }
    const focus = () => { focused = true; update() }
    const blur = (event: FocusEvent) => {
      focused = event.relatedTarget instanceof Node && target.contains(event.relatedTarget)
      update()
    }
    target.addEventListener("pointerenter", enter)
    target.addEventListener("pointerleave", leave)
    target.addEventListener("focusin", focus)
    target.addEventListener("focusout", blur)
    document.addEventListener("visibilitychange", update)
    update()
    return () => {
      stop()
      target.removeEventListener("pointerenter", enter)
      target.removeEventListener("pointerleave", leave)
      target.removeEventListener("focusin", focus)
      target.removeEventListener("focusout", blur)
      document.removeEventListener("visibilitychange", update)
    }
  }, [root, paused])

  // 상위 알림 영역이 초마다 다시 읽히지 않도록 최초 표시 시간만 읽힌다.
  return (
    <span data-slot="toast-countdown" className="shrink-0 text-xs text-muted-foreground tabular-nums">
      <span className="sr-only">{Math.ceil(duration / 1000)}초 후 자동 닫힘</span>
      <span aria-hidden="true">{seconds}초 후 닫힘</span>
    </span>
  )
}

export { Toaster, ToastNotification, type ToastNotificationProps }
