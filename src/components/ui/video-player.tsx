"use client"

/**
 * VideoPlayer — 작업 화면 안에서 짧은 클립을 재생하고 원하는 장면으로 옮기는 플레이어.
 * 상태의 정본은 `<video>` 요소다. 바깥에서는 `ref` 로 조작하고 `<video>` 이벤트 prop 으로 듣는다.
 * 컨트롤 줄의 누름 · 키는 조상으로 올라가지 않고, 영상 면의 누름은 올라간다.
 * 캔버스 요소에 네이티브 리스너를 직접 건 앱은 `closest('[data-slot="video-player-controls"]')` 인 누름을 건너뛴다.
 * 자르기 · 이어 붙이기 · 프레임 추출은 하지 않는다.
 *
 * 해부도
 *   VideoPlayer(role=group)
 *     ─ video · 안내 칩(role=status)
 *     ─ 컨트롤 줄 ─ 버튼(재생/일시정지/다시 재생/다시 시도) · Slider(재생 위치) · 시간(현재 / 전체)
 *
 * 토큰
 *   면 bg-muted · rounded-container · ring-border.
 *   컨트롤 줄 bg-popover · rounded-container · ring-border · shadow-popover(메뉴 · 도구 모음과 같은 떠 있는 면).
 *   버튼 buttonVariants ghost · icon-sm(32px, rounded-control). 탐색 막대는 Slider 그대로.
 *   시간 text-xs · text-charcoal · tabular-nums. 전환 duration-fast. 포커스 ui-focus. 새 토큰 없음.
 *
 * 상태
 *   길이 확인 전(--:-- / --:--, 탐색 비활성) / 불러오는 중(300ms 뒤 안내) / 멈춤 / 재생 중(컨트롤 숨김 가능) /
 *   끝남 / 오류 / 컨트롤 보임 · 숨김 / 버튼 hover · focus
 *
 * 키보드·ARIA
 *   루트 role=group + aria-label(`label`). 버튼은 네이티브 button, 이름은 누르면 일어날 일(aria-pressed 없음).
 *   탐색 막대는 role=slider(썸의 input[type=range]), 이름 "재생 위치", aria-valuetext 는 보이는 시간 글자와 같다.
 *   Tab 으로 버튼 → 탐색 막대 순서. Space · Enter 로 전환, ← → 1초, Shift+방향키 · PageUp · PageDown 5초,
 *   Home · End 양 끝. 안내는 role=status. 숨은 컨트롤도 Tab 으로 닿고 닿으면 보인다.
 *
 * 수용 기준
 *   - 버튼 이름 · 탐색 막대 값 · 시간 글자는 `<video>` 의 paused · ended · currentTime · duration 과 일치한다.
 *   - 길이를 모르면 --:-- / --:-- 이고 NaN · Infinity · 00:00 / 00:00 을 그리지 않는다.
 *   - 포커스가 컨트롤 안에 있거나 포인터가 플레이어 위에 있거나 컨트롤을 누르고 있으면 숨지 않는다.
 *     재생 중이 아니면 항상 보인다.
 *   - 컨트롤 줄을 눌러도 조상의 pointerdown · click · dblclick · contextmenu 처리기와 방향키 처리기가 불리지 않는다.
 *   - 끝난 뒤 버튼을 누르면 처음부터 재생된다. 오류에서 버튼은 "다시 시도" 다.
 *   - 색 · 곡률은 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { CircleAlert, Pause, Play, RefreshCw, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button-variants"
import { Slider } from "@/components/ui/slider"
import { Spinner } from "@/components/ui/spinner"

/** 스토어가 읽는 요소의 모양. HTMLVideoElement 가 이 모양을 채운다. 단위 테스트는 가짜 객체를 넣는다. */
type VideoPlayerMedia = Pick<
  HTMLVideoElement,
  "paused" | "ended" | "seeking" | "currentTime" | "duration" | "readyState" | "networkState" | "error"
> &
  Partial<Pick<HTMLVideoElement, "preload">> &
  Pick<EventTarget, "addEventListener" | "removeEventListener">

type VideoPlayerSnapshot = {
  status: "ready" | "loading" | "error"
  playback: "playing" | "paused" | "ended"
  /** 초. 0 이상이고 duration 을 넘지 않는다. */
  currentTime: number
  /** 초. 유한한 양수일 때만 숫자, 아니면 null(길이 확인 전). */
  duration: number | null
}

type VideoPlayerLabels = {
  play: string
  pause: string
  replay: string
  retry: string
  seek: string
  loading: string
  error: string
  unknownTime: string
}

type VideoPlayerAction = "retry" | "replay" | "pause" | "play"

const DEFAULT_LABELS: VideoPlayerLabels = {
  play: "재생",
  pause: "일시정지",
  replay: "다시 재생",
  retry: "다시 시도",
  seek: "재생 위치",
  loading: "영상을 불러오는 중",
  error: "영상을 열 수 없습니다",
  unknownTime: "길이 확인 전",
}

const MEDIA_EVENTS = [
  "loadstart",
  "loadedmetadata",
  "durationchange",
  "loadeddata",
  "canplay",
  "canplaythrough",
  "play",
  "playing",
  "pause",
  "waiting",
  "seeking",
  "seeked",
  "timeupdate",
  "ended",
  "error",
  "emptied",
  "suspend",
  "stalled",
  "progress",
] as const

/** HTMLMediaElement.HAVE_FUTURE_DATA · NETWORK_LOADING — 단위 테스트(node)에는 전역 상수가 없다. */
const HAVE_FUTURE_DATA = 3
const NETWORK_LOADING = 2

/** 요소가 아직 없을 때와 서버 렌더의 스냅숏. */
const INITIAL_SNAPSHOT: VideoPlayerSnapshot = {
  status: "ready",
  playback: "paused",
  currentTime: 0,
  duration: null,
}

/** 초 → `mm:ss`(1시간 이상이거나 withHours 면 `h:mm:ss`). 알 수 없는 값은 `--:--`. 초는 내림. */
function formatVideoTime(seconds: number | null, withHours = false): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "--:--"
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  if (withHours || total >= 3600) return `${h}:${pad(m)}:${pad(s)}`
  return `${pad(Math.floor(total / 60))}:${pad(s)}`
}

function readVideoPlayerSnapshot(media: VideoPlayerMedia, loadingShown: boolean): VideoPlayerSnapshot {
  const duration = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : null
  let currentTime = Number.isFinite(media.currentTime) ? Math.max(0, media.currentTime) : 0
  if (duration !== null) currentTime = Math.min(currentTime, duration)
  const playback: VideoPlayerSnapshot["playback"] =
    media.ended || (media.paused && duration !== null && currentTime >= duration)
      ? "ended"
      : media.paused
        ? "paused"
        : "playing"
  const status: VideoPlayerSnapshot["status"] =
    media.error != null ? "error" : loadingShown ? "loading" : "ready"
  return { status, playback, currentTime, duration }
}

/** 버튼을 누르면 일어날 일. 오류 > 끝남 > 재생 중 > 멈춤 순서로 정한다. */
function videoPlayerAction(snapshot: VideoPlayerSnapshot): VideoPlayerAction {
  if (snapshot.status === "error") return "retry"
  if (snapshot.playback === "ended") return "replay"
  if (snapshot.playback === "playing") return "pause"
  return "play"
}

function sameSnapshot(a: VideoPlayerSnapshot, b: VideoPlayerSnapshot) {
  return (
    a.status === b.status &&
    a.playback === b.playback &&
    a.currentTime === b.currentTime &&
    a.duration === b.duration
  )
}

/**
 * `<video>` 의 미디어 이벤트를 듣고 스냅숏을 내주는 작은 스토어(useSyncExternalStore 용).
 * 첫 구독자가 생길 때 리스너를 걸고 마지막이 떠날 때 뗀다. 건 직후 한 번 다시 읽는다.
 * 기다리는 중이 loadingDelay(기본 300ms)를 넘기면 status 가 "loading" 이 된다.
 */
function createVideoPlayerStore(media: VideoPlayerMedia, options?: { loadingDelay?: number }) {
  const loadingDelay = options?.loadingDelay ?? 300
  const listeners = new Set<() => void>()
  let loadingShown = false
  let timer: ReturnType<typeof setTimeout> | null = null
  let snapshot = readVideoPlayerSnapshot(media, false)

  const isWaiting = () =>
    media.error == null &&
    media.readyState < HAVE_FUTURE_DATA &&
    // WebKit 은 preload="none" 으로 멈춰 있을 때도 NETWORK_LOADING 을 보고할 수 있다.
    (!media.paused || media.seeking || (media.preload !== "none" && media.networkState === NETWORK_LOADING))

  function clearTimer() {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  function publish() {
    const next = readVideoPlayerSnapshot(media, loadingShown)
    if (sameSnapshot(next, snapshot)) return
    snapshot = next
    for (const listener of [...listeners]) listener()
  }

  function sync() {
    if (isWaiting()) {
      if (!loadingShown && timer === null) {
        timer = setTimeout(() => {
          timer = null
          if (!isWaiting()) return
          loadingShown = true
          publish()
        }, loadingDelay)
      }
    } else {
      clearTimer()
      loadingShown = false
    }
    publish()
  }

  const onEvent = () => sync()

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      if (listeners.size === 1) {
        for (const type of MEDIA_EVENTS) media.addEventListener(type, onEvent)
        sync()
      }
      return () => {
        if (!listeners.delete(listener) || listeners.size > 0) return
        for (const type of MEDIA_EVENTS) media.removeEventListener(type, onEvent)
        clearTimer()
      }
    },
    getSnapshot() {
      return snapshot
    },
    /** 요소를 직접 바꾼 뒤(탐색 · 재생 호출) 곧바로 다시 읽는다. */
    sync,
  }
}

type VideoPlayerStore = ReturnType<typeof createVideoPlayerStore>

type VideoPlayerProps = Omit<
  React.ComponentProps<"video">,
  "controls" | "src" | "className" | "children" | "preload"
> & {
  /** 영상 주소. `<video src>` 로 준다. */
  src: string
  /** 플레이어(role=group)의 aria-label. 보이는 제목은 앱이 따로 그린다. */
  label: string
  preload?: "none" | "metadata" | "auto"
  /** 방향키 · 끌기 간격(초). */
  seekStep?: number
  /** Shift+방향키 · PageUp · PageDown 간격(초). */
  seekLargeStep?: number
  /** 이름 · 안내 문구. */
  labels?: Partial<VideoPlayerLabels>
  /** 루트에 더한다(크기 · 비율). */
  className?: string
  /** `<video>` 안에 그린다(`<track>` 용). `<source>` 로 주소를 주는 것은 지원하지 않는다. */
  children?: React.ReactNode
}

/** 컨트롤 줄이 조상으로 올려 보내지 않는 키. 그 밖의 키(Tab · Escape · 앱 단축키)는 올라간다. */
const CONTROL_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  " ",
  "Enter",
])

const ACTION_ICONS: Record<VideoPlayerAction, React.ComponentType<{ "aria-hidden"?: boolean }>> = {
  play: Play,
  pause: Pause,
  replay: RotateCcw,
  retry: RefreshCw,
}

const subscribeNothing = () => () => {}
const getInitialSnapshot = () => INITIAL_SNAPSHOT

function assignRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value)
  else if (ref) (ref as React.RefObject<T | null>).current = value
}

/** 버튼 한 번의 동작. play() 가 거부한 Promise(자동 재생 정책 등)는 삼킨다 — 스냅숏이 요소 상태를 그대로 보인다. */
function applyVideoPlayerAction(media: HTMLVideoElement, action: VideoPlayerAction) {
  switch (action) {
    case "play":
      media.play()?.catch(() => {})
      break
    case "pause":
      media.pause()
      break
    case "replay":
      media.currentTime = 0
      media.play()?.catch(() => {})
      break
    case "retry":
      media.load()
      break
  }
}

function seekVideo(media: HTMLVideoElement, seconds: number) {
  media.currentTime = seconds
}

function VideoPlayer({
  src,
  label,
  preload = "metadata",
  seekStep = 1,
  seekLargeStep = 5,
  labels: labelOverrides,
  className,
  children,
  ref,
  playsInline = true,
  ...videoProps
}: VideoPlayerProps) {
  const labels = { ...DEFAULT_LABELS, ...labelOverrides }
  const [media, setMedia] = React.useState<HTMLVideoElement | null>(null)
  const [hovered, setHovered] = React.useState(false)
  const [focusInside, setFocusInside] = React.useState(false)
  const [pressing, setPressing] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const toggleRef = React.useRef<HTMLButtonElement>(null)
  /** 스토어 알림 시점(리렌더 전)에 포커스가 탐색 막대 안이었는가. */
  const seekHadFocusRef = React.useRef(false)
  const releasePressRef = React.useRef<(() => void) | null>(null)

  const setVideo = React.useCallback(
    (node: HTMLVideoElement | null) => {
      setMedia(node)
      assignRef(ref, node)
    },
    [ref]
  )

  const store = React.useMemo<VideoPlayerStore | null>(
    () => (media ? createVideoPlayerStore(media) : null),
    [media]
  )

  const subscribe = React.useCallback(
    (listener: () => void) => {
      if (!store) return subscribeNothing()
      return store.subscribe(() => {
        const active = document.activeElement
        seekHadFocusRef.current = Boolean(
          active &&
            rootRef.current?.contains(active) &&
            active.closest('[data-slot="video-player-seek"]')
        )
        listener()
      })
    },
    [store]
  )

  const snapshot = React.useSyncExternalStore(
    subscribe,
    store ? store.getSnapshot : getInitialSnapshot,
    getInitialSnapshot
  )
  const { status, playback, currentTime, duration } = snapshot
  const action = videoPlayerAction(snapshot)
  const seekDisabled = duration === null || status === "error"
  const controlsVisible =
    playback !== "playing" || status !== "ready" || hovered || focusInside || pressing

  // 포커스가 탐색 막대 안에 있는 채로 비활성이 되면(재생 중 오류, src 교체) 재생 버튼으로 옮긴다.
  React.useLayoutEffect(() => {
    if (!seekDisabled || !seekHadFocusRef.current) return
    seekHadFocusRef.current = false
    toggleRef.current?.focus({ preventScroll: true })
  }, [seekDisabled])

  // 언마운트 때 누름 해제 리스너를 뗀다.
  React.useEffect(() => () => releasePressRef.current?.(), [])

  const withHours = duration !== null && duration >= 3600
  const timeText =
    duration === null
      ? labels.unknownTime
      : `${formatVideoTime(currentTime, withHours)} / ${formatVideoTime(duration, withHours)}`

  function runAction() {
    if (!media || !store) return
    applyVideoPlayerAction(media, action)
    store.sync()
  }

  function seek(value: number | readonly number[]) {
    if (!media || !store || duration === null) return
    const next = Array.isArray(value) ? value[0] : value
    if (typeof next !== "number" || !Number.isFinite(next)) return
    seekVideo(media, Math.min(duration, Math.max(0, next)))
    store.sync()
  }

  function startPress() {
    setPressing(true)
    if (releasePressRef.current) return
    const detach = () => {
      window.removeEventListener("pointerup", release, true)
      window.removeEventListener("pointercancel", release, true)
      releasePressRef.current = null
    }
    const release = () => {
      detach()
      setPressing(false)
    }
    window.addEventListener("pointerup", release, true)
    window.addEventListener("pointercancel", release, true)
    releasePressRef.current = detach
  }

  const ActionIcon = ACTION_ICONS[action]
  const actionLabel = labels[action]

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label}
      data-slot="video-player"
      data-status={status}
      data-playback={playback}
      data-controls={controlsVisible ? "visible" : "hidden"}
      className={cn(
        "group/video-player relative aspect-video w-full min-w-60 overflow-hidden rounded-container bg-muted ring-1 ring-border",
        className
      )}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setHovered(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "touch") setHovered(false)
      }}
      onFocus={() => setFocusInside(true)}
      onBlur={(event) => {
        const next = event.relatedTarget
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setFocusInside(false)
      }}
    >
      <video
        {...videoProps}
        ref={setVideo}
        data-slot="video-player-media"
        src={src}
        preload={preload}
        playsInline={playsInline}
        className="absolute inset-0 size-full object-contain"
      >
        {children}
      </video>

      <div
        role="status"
        data-slot="video-player-status"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        {status === "loading" ? (
          <span className="flex items-center gap-2 rounded-control bg-popover px-3 py-2 text-sm text-popover-foreground ring-1 ring-border">
            <Spinner aria-hidden="true" />
            {labels.loading}
          </span>
        ) : status === "error" ? (
          <span className="flex items-center gap-2 rounded-control bg-popover px-3 py-2 text-sm text-popover-foreground ring-1 ring-border">
            <CircleAlert aria-hidden="true" className="size-4" />
            {labels.error}
          </span>
        ) : null}
      </div>

      <div
        data-slot="video-player-controls"
        className="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-container bg-popover p-1 pe-3 text-popover-foreground ring-1 ring-border shadow-popover transition-opacity duration-fast group-data-[controls=hidden]/video-player:opacity-0"
        onPointerDown={(event) => {
          event.stopPropagation()
          startPress()
        }}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
        onKeyDown={(event) => {
          if (CONTROL_KEYS.has(event.key)) event.stopPropagation()
        }}
      >
        <button
          ref={toggleRef}
          type="button"
          data-slot="video-player-toggle"
          data-action={action}
          aria-label={actionLabel}
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          onClick={runAction}
        >
          <ActionIcon aria-hidden />
        </button>
        <Slider
          data-slot="video-player-seek"
          className="min-w-12 flex-1"
          value={[duration === null ? 0 : currentTime]}
          min={0}
          max={duration ?? 1}
          step={seekStep}
          largeStep={seekLargeStep}
          disabled={seekDisabled}
          getAriaLabel={() => labels.seek}
          getAriaValueText={() => timeText}
          onValueChange={seek}
        />
        <span
          data-slot="video-player-time"
          className="shrink-0 text-xs whitespace-nowrap text-charcoal tabular-nums"
        >
          {duration === null ? (
            <>
              <span aria-hidden="true">--:-- / --:--</span>
              <span className="sr-only">{labels.unknownTime}</span>
            </>
          ) : (
            timeText
          )}
        </span>
      </div>
    </div>
  )
}

export {
  VideoPlayer,
  formatVideoTime,
  readVideoPlayerSnapshot,
  videoPlayerAction,
  createVideoPlayerStore,
}
export type { VideoPlayerProps, VideoPlayerLabels, VideoPlayerSnapshot, VideoPlayerMedia }
