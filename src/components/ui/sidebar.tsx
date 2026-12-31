"use client"

/**
 * shadcn/ui sidebar (base-nova) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   SidebarProvider ─ Sidebar(Header · Content ─ Group(Label·Action·Content ─ Menu ─ MenuItem ─ MenuButton·MenuAction·MenuBadge·MenuSub) · SidebarSeparator · Footer · Rail) · SidebarInset · SidebarTrigger
 *
 * 토큰
 *   bg-sidebar(surface-soft) · text-sidebar-foreground · 항목 hover/활성 bg-sidebar-accent · 경계 sidebar-border(hairline)
 *   floating/inset 은 rounded-lg + ring-1 hairline — 그림자 없음 · 포커스 ui-focus(2px outline, --ring)
 *   폭 spacing×64(256px) · 아이콘 spacing×12(48px) · 모바일 18rem(Sheet) — Density compact 에서 폭·아이콘 폭도 0.8배
 *   앱 톤(적용 차이 22): 나머지 행의 글자·아이콘 muted-foreground · 고른 행 sidebar-accent 면에 sidebar-accent-foreground(선 없음)
 *   · 올린 면 accent · 행 곡률 rounded-control
 *   Sidebar 의 default · md 는 앱 톤에서만 치수가 달라진다. lg 는 두 톤에 적용한다.
 *     default  행 control-sm · text-sm · 고른 행만 500 · 좌우 8 · 행 사이 2 · 묶음 이름 text-xs 500
 *     md       행 control-md · text-base · 모두 500 · 좌우 10 · 행 사이 4 · 묶음 이름 text-sm 450(설정 화면)
 *     lg       행 control · 좌우 8 · 아이콘과 글자 사이 12 · 행 사이 4 · 묶음 좌우 16 · 묶음 이름 text-xs 600
 *
 * 상태
 *   펼침 / 접힘(icon·offcanvas) / 모바일(Sheet) / 항목 활성(data-active) / 비활성(text-mute)
 *   offcanvas 접힘은 화면 밖으로 미끄러진 뒤 visibility 로 숨고 SidebarRail 만 남는다. 펼 때는 바로 보인다.
 *   앱 톤에서 고른 행은 올리거나 눌러도 면이 그대로다. 강제 색상에서는 고른 행을 Highlight 면으로 구분한다.
 *   이때 forced-color-adjust 를 꺼야 브라우저가 글자 뒤에 까는 바탕 상자가 HighlightText 글자를 가리지 않는다.
 *   그 행의 MenuAction 은 ButtonFace 면을 깔고 포커스 테두리를 안쪽에 그려, 행 위에서도 행 밖(터치)에서도 보인다.
 *
 * 키보드·ARIA
 *   Ctrl/⌘+B 로 열고 닫는다. SidebarTrigger 는 sr-only "사이드바 열기·닫기" 라벨을 가진다.
 *   이 숨은 글자와 SidebarRail 의 aria-label · title 은 `labels.toggle` 로 바꾼다(없거나 빈 글자면 기본값).
 *   호출자가 준 aria-label · title 이 이긴다: Trigger 는 aria-label 이 이름이 되고, Rail 은 그 값으로 바뀐다.
 *   isActive 는 모양만 바꾼다. 현재 위치는 호출자가 aria-current 로 알린다(page 인지 true 인지는 화면이 안다).
 *   메뉴는 ul/li 다. 모바일에서는 Sheet(Dialog)라 포커스 가둠·Esc 가 있다.
 *   모바일 서랍의 이름은 숨은 제목 "사이드바", 설명은 "모바일 사이드바를 표시합니다."다. Sidebar 의
 *   `labels.mobileTitle` · `labels.mobileDescription` 으로 바꾼다(없거나 빈 글자면 기본값). Sidebar 에 준 aria-label 은
 *   서랍의 이름이 되지 않는다. 데스크톱과 collapsible="none" 에는 서랍이 없어 labels 가 쓰이지 않는다.
 *   모바일 서랍은 항목을 골라도 스스로 닫히지 않는다(고르기인지 하위 메뉴 여닫기인지 모른다). 앱이 setOpenMobile(false) 로 닫는다.
 *   offcanvas 로 접힐 때 포커스가 안에 있으면 같은 Provider 안, offcanvas 로 접힌 사이드바 밖의 첫 SidebarTrigger 로 옮긴다.
 *   그런 버튼이 없으면 포커스를 푼다. 레일에 있으면 그대로 두고, 다시 펴도 되돌리지 않는다.
 *   데스크톱 기본(collapsible=offcanvas/icon)은 fixed·h-svh 로 화면 전체에 붙는다. 상자 안에 담으려면 collapsible="none".
 *
 * 수용 기준
 *   - MenuBadge 가 있으면 아이콘 · 이름(span) · 수량 · 동작을 한 줄에 둔다. 긴 이름만 줄인다.
 *     하위 메뉴는 다음 줄 전체를 쓰고, 터치에서는 동작 단추가 메뉴 단추와 겹치지 않는다.
 *   - 색은 sidebar-* 시맨틱 토큰에서만 나온다.
 *   - 그림자가 없다(hairline 링만).
 *   - offcanvas 로 접힌 사이드바 안의 컨트롤은 포커스를 받지 않고, 레일은 눌러서 다시 펼 수 있다.
 *   - 가로 SidebarSeparator 는 좌우 spacing×2(8px) 여백을 두고 부모 안에 그려진다.
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 *   - labels 는 어느 갈래에서도 DOM 속성으로 나가지 않는다.
 *   - size="md" 의 클래스는 모두 앱 톤 변형이다. 접힌 아이콘 모드의 정사각 칸은 md 에서도 그대로다.
 */
import * as React from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { PanelLeftIcon } from "lucide-react"

const SIDEBAR_COOKIE_NAME = "sidebar_state"
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7
// 폭은 spacing 배수라 Density compact 에서 함께 줄어든다(256px → 204.8px). 모바일 Sheet 는 그대로다.
const SIDEBAR_WIDTH = "calc(var(--spacing) * 64)"
const SIDEBAR_WIDTH_MOBILE = "18rem"
const SIDEBAR_WIDTH_ICON = "calc(var(--spacing) * 12)"
const SIDEBAR_KEYBOARD_SHORTCUT = "b"

type SidebarContextProps = {
  state: "expanded" | "collapsed"
  open: boolean
  setOpen: (open: boolean) => void
  openMobile: boolean
  setOpenMobile: (open: boolean) => void
  isMobile: boolean
  toggleSidebar: () => void
}

const SidebarContext = React.createContext<SidebarContextProps | null>(null)

function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.")
  }

  return context
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const isMobile = useIsMobile()
  const [openMobile, setOpenMobile] = React.useState(false)

  // This is the internal state of the sidebar.
  // We use openProp and setOpenProp for control from outside the component.
  const [_open, _setOpen] = React.useState(defaultOpen)
  const open = openProp ?? _open
  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value
      if (setOpenProp) {
        setOpenProp(openState)
      } else {
        _setOpen(openState)
      }

      // This sets the cookie to keep the sidebar state.
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`
    },
    [setOpenProp, open]
  )

  // Helper to toggle the sidebar.
  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open)
  }, [isMobile, setOpen, setOpenMobile])

  // Adds a keyboard shortcut to toggle the sidebar.
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault()
        toggleSidebar()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [toggleSidebar])

  // We add a state so that we can do data-state="expanded" or "collapsed".
  // This makes it easier to style the sidebar with Tailwind classes.
  const state = open ? "expanded" : "collapsed"

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleSidebar,
    }),
    [state, open, setOpen, isMobile, openMobile, setOpenMobile, toggleSidebar]
  )

  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        data-slot="sidebar-wrapper"
        style={
          {
            "--sidebar-width": SIDEBAR_WIDTH,
            "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
            ...style,
          } as React.CSSProperties
        }
        className={cn(
          "group/sidebar-wrapper flex min-h-svh w-full has-data-[variant=inset]:bg-sidebar",
          className
        )}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  )
}

type SidebarLabels = {
  /** 여닫는 버튼의 이름. SidebarTrigger 의 숨은 글자, SidebarRail 의 aria-label · title 이다. */
  toggle: string
}

const DEFAULT_LABELS: SidebarLabels = { toggle: "사이드바 열기·닫기" }

/** 좁은 창(768px 미만)에서 Sidebar 가 여는 서랍(Sheet)의 글자. 데스크톱과 collapsible="none" 에서는 쓰이지 않는다. */
type SidebarMobileLabels = {
  /** 서랍의 이름. 화면에는 보이지 않고 화면 낭독기가 읽는다. */
  mobileTitle: string
  /** 서랍의 설명. 화면에는 보이지 않고 화면 낭독기가 읽는다. */
  mobileDescription: string
}

const DEFAULT_MOBILE_LABELS: SidebarMobileLabels = {
  mobileTitle: "사이드바",
  mobileDescription: "모바일 사이드바를 표시합니다.",
}

/** 버튼 · 서랍의 하나뿐인 이름이라 없는 값 · 빈 글자 · 공백뿐인 글자는 기본값으로 돌린다. */
function pickLabel(value: string | undefined, fallback: string) {
  return value && value.trim() !== "" ? value : fallback
}

function Sidebar({
  side = "left",
  variant = "sidebar",
  collapsible = "offcanvas",
  size = "default",
  className,
  children,
  dir,
  labels,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "left" | "right"
  variant?: "sidebar" | "floating" | "inset"
  collapsible?: "offcanvas" | "icon" | "none"
  /** 메뉴의 치수. md 는 앱 톤의 설정 화면용, lg 는 탐색과 그룹이 많은 화면용이다. */
  size?: "default" | "md" | "lg"
  /** 좁은 창에서 여는 서랍의 이름과 설명. 없는 키 · 빈 글자는 기본값이다. */
  labels?: Partial<SidebarMobileLabels>
}) {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar()
  const rootRef = React.useRef<HTMLDivElement>(null)
  const offcanvasCollapsed = collapsible === "offcanvas" && !isMobile && state === "collapsed"

  // offcanvas 로 접히면 안이 숨는다. 포커스가 그 안에 남지 않게 밖의 여닫는 버튼으로 옮긴다.
  React.useEffect(() => {
    const root = rootRef.current
    const active = document.activeElement
    if (!offcanvasCollapsed || !root || !(active instanceof HTMLElement) || !root.contains(active)) return
    // 레일은 접힌 뒤에도 보인다.
    if (active.closest('[data-slot="sidebar-rail"]')) return
    const triggers = root
      .closest('[data-slot="sidebar-wrapper"]')
      ?.querySelectorAll<HTMLElement>('[data-slot="sidebar-trigger"]')
    for (const trigger of Array.from(triggers ?? [])) {
      // 함께 접히는 다른 사이드바의 버튼도 곧 숨는다.
      if (trigger.closest('[data-slot="sidebar"][data-collapsible="offcanvas"]')) continue
      trigger.focus()
      if (document.activeElement === trigger) return
    }
    active.blur()
  }, [offcanvasCollapsed])

  if (collapsible === "none") {
    return (
      <div
        data-slot="sidebar"
        data-size={size}
        className={cn(
          "group/sidebar flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
        <SheetContent
          dir={dir}
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          data-size={size}
          className="group/sidebar w-(--sidebar-width) bg-sidebar p-0 text-sidebar-foreground [&>button]:hidden"
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
          side={side}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{pickLabel(labels?.mobileTitle, DEFAULT_MOBILE_LABELS.mobileTitle)}</SheetTitle>
            <SheetDescription>
              {pickLabel(labels?.mobileDescription, DEFAULT_MOBILE_LABELS.mobileDescription)}
            </SheetDescription>
          </SheetHeader>
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <div
      ref={rootRef}
      className="group group/sidebar peer hidden text-sidebar-foreground md:block"
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-variant={variant}
      data-side={side}
      data-size={size}
      data-slot="sidebar"
    >
      {/* This is what handles the sidebar gap on desktop */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          "relative w-(--sidebar-width) bg-transparent transition-[width] duration-medium ease-linear",
          "group-data-[collapsible=offcanvas]:w-0",
          "group-data-[side=right]:rotate-180",
          variant === "floating" || variant === "inset"
            ? "group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
            : "group-data-[collapsible=icon]:w-(--sidebar-width-icon)"
        )}
      />
      <div
        data-slot="sidebar-container"
        data-side={side}
        className={cn(
          "fixed inset-y-0 z-10 hidden h-svh w-(--sidebar-width) transition-[left,right,width,visibility] duration-medium ease-linear group-data-[collapsible=offcanvas]:invisible data-[side=left]:left-0 data-[side=left]:group-data-[collapsible=offcanvas]:left-[calc(var(--sidebar-width)*-1)] data-[side=right]:right-0 data-[side=right]:group-data-[collapsible=offcanvas]:right-[calc(var(--sidebar-width)*-1)] md:flex",
          // Adjust the padding for floating and inset variants.
          variant === "floating" || variant === "inset"
            ? "p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]"
            : "group-data-[collapsible=icon]:w-(--sidebar-width-icon) border-sidebar-border group-data-[side=left]:border-r group-data-[side=right]:border-l",
          className
        )}
        {...props}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="flex size-full flex-col bg-sidebar group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:ring-1 group-data-[variant=floating]:ring-sidebar-border"
        >
          {children}
        </div>
      </div>
    </div>
  )
}

function SidebarTrigger({
  className,
  onClick,
  labels,
  ...props
}: React.ComponentProps<typeof Button> & { labels?: Partial<SidebarLabels> }) {
  const { toggleSidebar } = useSidebar()

  return (
    <Button
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon-sm"
      className={cn(className)}
      onClick={(event) => {
        onClick?.(event)
        toggleSidebar()
      }}
      {...props}
    >
      <PanelLeftIcon aria-hidden="true" />
      <span className="sr-only">
        {pickLabel(labels?.toggle, DEFAULT_LABELS.toggle)}
      </span>
    </Button>
  )
}

function SidebarRail({
  className,
  labels,
  ...props
}: React.ComponentProps<"button"> & { labels?: Partial<SidebarLabels> }) {
  const { toggleSidebar } = useSidebar()
  const toggleLabel = pickLabel(labels?.toggle, DEFAULT_LABELS.toggle)

  return (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label={toggleLabel}
      tabIndex={-1}
      onClick={toggleSidebar}
      title={toggleLabel}
      className={cn(
        "absolute inset-y-0 z-20 hidden w-4 transition-all ease-linear group-data-[side=left]:-right-4 group-data-[side=right]:left-0 after:absolute after:inset-y-0 after:start-1/2 after:w-[2px] hover:after:bg-sidebar-border sm:flex ltr:-translate-x-1/2 rtl:-translate-x-1/2",
        "in-data-[side=left]:cursor-w-resize in-data-[side=right]:cursor-e-resize",
        "[[data-side=left][data-state=collapsed]_&]:cursor-e-resize [[data-side=right][data-state=collapsed]_&]:cursor-w-resize",
        "group-data-[collapsible=offcanvas]:visible group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full hover:group-data-[collapsible=offcanvas]:bg-sidebar",
        "[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
        "[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
        className
      )}
      {...props}
    />
  )
}

function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn(
        "relative flex w-full flex-1 flex-col bg-background md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-lg md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-border md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2",
        className
      )}
      {...props}
    />
  )
}

function SidebarInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      className={cn("h-control-sm w-full bg-background text-sidebar-foreground", className)}
      {...props}
    />
  )
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn("flex flex-col gap-2 p-2 group-[[data-size=lg]:not([data-collapsible=icon])]/sidebar:p-4", className)}
      {...props}
    />
  )
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn("flex flex-col gap-2 p-2 group-[[data-size=lg]:not([data-collapsible=icon])]/sidebar:p-4", className)}
      {...props}
    />
  )
}

function SidebarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn("mx-2 bg-sidebar-border data-horizontal:w-auto group-[[data-size=lg]:not([data-collapsible=icon])]/sidebar:mx-4", className)}
      {...props}
    />
  )
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(
        "no-scrollbar flex min-h-0 flex-1 flex-col gap-0 overflow-auto group-data-[collapsible=icon]:overflow-hidden",
        "group-data-[size=lg]/sidebar:gap-2",
        className
      )}
      {...props}
    />
  )
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn("relative flex w-full min-w-0 flex-col p-2 group-[[data-size=lg]:not([data-collapsible=icon])]/sidebar:px-4 group-data-[size=lg]/sidebar:gap-1", className)}
      {...props}
    />
  )
}

function SidebarGroupLabel({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div"> & React.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "flex h-control-sm pointer-coarse:min-h-control-touch pointer-coarse:pr-control-touch shrink-0 items-center rounded-md px-2 text-xs font-medium text-muted-foreground ring-sidebar-ring ui-focus transition-[margin,opacity] duration-medium ease-linear group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 [&>svg]:size-control-icon [&>svg]:shrink-0 tone-app:**:data-[slot=badge]:bg-transparent tone-app:**:data-[slot=badge]:font-normal tone-app:**:data-[slot=badge]:text-muted-foreground tone-app:group-data-[size=md]/sidebar:pl-2.5 tone-app:group-data-[size=md]/sidebar:pointer-fine:pr-2.5 tone-app:group-data-[size=md]/sidebar:text-sm tone-app:group-data-[size=md]/sidebar:font-book",
          "group-data-[size=lg]/sidebar:px-0 group-data-[size=lg]/sidebar:font-semibold group-data-[size=lg]/sidebar:text-sidebar-foreground group-data-[size=lg]/sidebar:pointer-coarse:pr-control-touch",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-group-label",
      sidebar: "group-label",
    },
  })
}

function SidebarGroupAction({
  className,
  render,
  ...props
}: useRender.ComponentProps<"button"> & React.ComponentProps<"button">) {
  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        className: cn(
          "ui-control absolute top-3 right-3 group-data-[size=lg]/sidebar:right-4 pointer-coarse:top-2 pointer-coarse:right-2 flex size-control-xs items-center justify-center rounded-md p-0 text-sidebar-foreground ring-sidebar-ring ui-focus transition-transform group-data-[collapsible=icon]:hidden  hover:bg-sidebar-accent hover:text-sidebar-accent-foreground tone-app:hover:bg-accent [&>svg]:size-control-icon [&>svg]:shrink-0",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-group-action",
      sidebar: "group-action",
    },
  })
}

function SidebarGroupContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn("w-full text-sm", className)}
      {...props}
    />
  )
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn("flex w-full min-w-0 flex-col gap-0 tone-app:gap-0.5 tone-app:group-data-[size=md]/sidebar:gap-1 group-data-[size=lg]/sidebar:gap-1 tone-app:group-data-[size=lg]/sidebar:gap-1", className)}
      {...props}
    />
  )
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn(
        "group/menu-item relative",
        // 버튼과 수량이 같은 열을 공유한다. 수량·동작은 내용 너비, 이름만 남은 너비다.
        "has-[>[data-sidebar=menu-badge]]:grid has-[>[data-sidebar=menu-badge]]:grid-cols-[auto_minmax(0,1fr)_auto_auto]",
        // CollapsibleContent 등으로 감싼 하위 메뉴도 아이콘 열의 너비를 늘리지 않는다.
        "[&>:has([data-sidebar=menu-sub])]:col-span-full [&>:has([data-sidebar=menu-sub])]:min-w-0",
        className
      )}
      {...props}
    />
  )
}

const sidebarMenuButtonVariants = cva(
  "peer/menu-button group/menu-button ui-control flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm ring-sidebar-ring ui-focus transition-[width,height,padding] group-has-data-[sidebar=menu-action]/menu-item:pr-8 pointer-coarse:group-has-data-[sidebar=menu-action]/menu-item:w-[calc(100%-var(--control-touch))] pointer-coarse:group-has-data-[sidebar=menu-action]/menu-item:pr-2 group-data-[collapsible=icon]:size-control-sm! group-data-[collapsible=icon]:p-2! hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:text-mute aria-disabled:pointer-events-none aria-disabled:text-mute data-open:hover:bg-sidebar-accent data-open:hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground [&_svg]:size-control-icon [&_svg]:shrink-0 [&>span:last-child]:truncate tone-app:rounded-control tone-app:not-data-active:not-disabled:not-aria-disabled:text-muted-foreground tone-app:not-data-active:not-disabled:not-aria-disabled:hover:text-sidebar-accent-foreground tone-app:not-data-active:not-disabled:not-aria-disabled:active:text-sidebar-accent-foreground tone-app:hover:bg-accent tone-app:active:bg-accent tone-app:data-active:hover:bg-sidebar-accent tone-app:data-active:active:bg-sidebar-accent tone-app:forced-colors:data-active:bg-[Highlight] tone-app:forced-colors:data-active:hover:bg-[Highlight] tone-app:forced-colors:data-active:active:bg-[Highlight] tone-app:forced-colors:data-active:text-[HighlightText] tone-app:forced-colors:data-active:forced-color-adjust-none",
  {
    variants: {
      variant: {
        default: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        outline:
          "bg-background ring-1 ring-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      },
      size: {
        // 동작 단추가 있는 행은 md 에서도 오른쪽 32px 을 비운다.
        default:
          "h-control-sm text-sm tone-app:group-data-[size=md]/sidebar:h-control-md tone-app:group-data-[size=md]/sidebar:px-2.5 tone-app:group-data-[size=md]/sidebar:pointer-fine:group-has-data-[sidebar=menu-action]/menu-item:pr-8 tone-app:group-data-[size=md]/sidebar:text-base tone-app:group-data-[size=md]/sidebar:font-medium group-data-[size=lg]/sidebar:h-control group-data-[size=lg]/sidebar:[&>svg:first-child]:mr-1",
        sm: "h-control-sm text-xs",
        lg: "h-12 text-sm group-data-[collapsible=icon]:p-0!",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function SidebarMenuButton({
  render,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  className,
  ...props
}: useRender.ComponentProps<"button"> &
  React.ComponentProps<"button"> & {
    isActive?: boolean
    tooltip?: string | React.ComponentProps<typeof TooltipContent>
  } & VariantProps<typeof sidebarMenuButtonVariants>) {
  const { isMobile, state } = useSidebar()
  const comp = useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        className: cn(
          sidebarMenuButtonVariants({ variant, size }),
          // 아이콘 없는 행은 이름이 앞의 두 칸을 쓴다. 배지를 눌러도 메뉴가 열리도록 배경과 클릭 영역은 유지한다.
          "group-has-[>[data-sidebar=menu-badge]]/menu-item:grid col-span-full row-start-1 grid-cols-subgrid [&>span:only-child]:col-span-2",
          // 터치에서 별도 열에 놓인 동작 버튼은 메뉴의 클릭 영역에서도 제외한다.
          "pointer-coarse:group-has-[>[data-sidebar=menu-badge]]/menu-item:col-end-4 pointer-coarse:group-has-[>[data-sidebar=menu-badge]]/menu-item:w-full!",
          className
        ),
      },
      props
    ),
    // Tooltip.Trigger 는 disabled 를 툴팁 비활성으로 가져간다 — 버튼 자신에게도 남긴다(이슈 #12).
    render: !tooltip
      ? render
      : <TooltipTrigger render={render ?? <button type="button" disabled={props.disabled} />} />,
    state: {
      slot: "sidebar-menu-button",
      sidebar: "menu-button",
      size,
      active: isActive,
    },
  })

  if (!tooltip) {
    return comp
  }

  if (typeof tooltip === "string") {
    tooltip = {
      children: tooltip,
    }
  }

  return (
    <Tooltip>
      {comp}
      <TooltipContent
        side="right"
        align="center"
        hidden={state !== "collapsed" || isMobile}
        {...tooltip}
      />
    </Tooltip>
  )
}

function SidebarMenuAction({
  className,
  render,
  showOnHover = false,
  ...props
}: useRender.ComponentProps<"button"> &
  React.ComponentProps<"button"> & {
    showOnHover?: boolean
  }) {
  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        className: cn(
          "ui-control absolute top-1 right-1 pointer-coarse:top-0 pointer-coarse:right-0 flex size-control-xs items-center justify-center rounded-md p-0 text-sidebar-foreground ring-sidebar-ring ui-focus transition-transform group-data-[collapsible=icon]:hidden peer-hover/menu-button:text-sidebar-accent-foreground pointer-fine:peer-data-[size=default]/menu-button:top-1 pointer-fine:peer-data-[size=lg]/menu-button:top-3 pointer-fine:peer-data-[size=sm]/menu-button:top-1  hover:bg-sidebar-accent hover:text-sidebar-accent-foreground tone-app:hover:bg-accent [&>svg]:size-control-icon [&>svg]:shrink-0",
          "group-data-[size=lg]/sidebar:pointer-fine:peer-data-[size=default]/menu-button:top-[calc((var(--control-default)-var(--control-xs))/2)] group-has-[>[data-sidebar=menu-badge]]/menu-item:static col-start-4 row-start-1 self-center pointer-fine:group-has-[>[data-sidebar=menu-badge]]/menu-item:mr-1",
          "tone-app:forced-colors:peer-data-active/menu-button:bg-[ButtonFace] tone-app:forced-colors:peer-data-active/menu-button:hover:bg-[ButtonFace] tone-app:forced-colors:peer-data-active/menu-button:focus-visible:-outline-offset-4",
          showOnHover &&
            "group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 peer-data-active/menu-button:text-sidebar-accent-foreground aria-expanded:opacity-100 md:opacity-0",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-menu-action",
      sidebar: "menu-action",
    },
  })
}

function SidebarMenuBadge({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      className={cn(
        "pointer-events-none col-start-3 row-start-1 mx-1 flex h-5 min-w-5 items-center justify-center self-center rounded-md px-1 text-xs font-medium whitespace-nowrap text-sidebar-foreground tabular-nums select-none group-data-[collapsible=icon]:hidden",
        "peer-hover/menu-button:text-sidebar-accent-foreground peer-data-active/menu-button:text-sidebar-accent-foreground tone-app:font-normal tone-app:peer-not-data-active/menu-button:text-muted-foreground tone-app:peer-data-[size=default]/menu-button:h-control-sm tone-app:group-data-[size=md]/sidebar:peer-data-[size=default]/menu-button:h-control-md",
        "tone-app:forced-colors:peer-data-active/menu-button:text-[HighlightText] tone-app:forced-colors:peer-data-active/menu-button:forced-color-adjust-none",
        className
      )}
      {...props}
    />
  )
}

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<"div"> & {
  showIcon?: boolean
}) {
  // Random width between 50 to 90%.
  const [width] = React.useState(() => {
    return `${Math.floor(Math.random() * 40) + 50}%`
  })

  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn(
        "flex h-control-sm items-center gap-2 rounded-md px-2 tone-app:group-data-[size=md]/sidebar:h-control-md tone-app:group-data-[size=md]/sidebar:px-2.5 group-data-[size=lg]/sidebar:h-control group-data-[size=lg]/sidebar:gap-3",
        className
      )}
      {...props}
    >
      {showIcon && (
        <Skeleton
          className="size-control-icon rounded-md"
          data-sidebar="menu-skeleton-icon"
        />
      )}
      <Skeleton
        className="h-4 max-w-(--skeleton-width) flex-1"
        data-sidebar="menu-skeleton-text"
        style={
          {
            "--skeleton-width": width,
          } as React.CSSProperties
        }
      />
    </div>
  )
}

function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(
        "col-span-full mx-3.5 flex min-w-0 translate-x-px flex-col gap-1 border-l border-sidebar-border px-2.5 py-0.5 group-data-[collapsible=icon]:hidden",
        "group-data-[size=lg]/sidebar:mr-0 group-data-[size=lg]/sidebar:ml-4 group-data-[size=lg]/sidebar:py-1 group-data-[size=lg]/sidebar:pr-0 group-data-[size=lg]/sidebar:pl-[calc(var(--control-icon)-var(--spacing))]",
        className
      )}
      {...props}
    />
  )
}

function SidebarMenuSubItem({
  className,
  ...props
}: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      className={cn("group/menu-sub-item relative group-data-[size=lg]/sidebar:-ml-px", className)}
      {...props}
    />
  )
}

function SidebarMenuSubButton({
  render,
  size = "md",
  isActive = false,
  className,
  ...props
}: useRender.ComponentProps<"a"> &
  React.ComponentProps<"a"> & {
    size?: "sm" | "md"
    isActive?: boolean
  }) {
  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(
      {
        className: cn(
          "ui-control flex h-7 min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-md px-2 text-sidebar-foreground ring-sidebar-ring ui-focus group-data-[collapsible=icon]:hidden hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:text-mute aria-disabled:pointer-events-none aria-disabled:text-mute data-[size=md]:text-sm data-[size=sm]:text-xs data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground [&>span:last-child]:truncate [&>svg]:size-control-icon [&>svg]:shrink-0 [&>svg]:text-sidebar-accent-foreground tone-app:rounded-control tone-app:[&>svg]:text-inherit tone-app:not-data-active:not-disabled:not-aria-disabled:text-muted-foreground tone-app:not-data-active:not-disabled:not-aria-disabled:hover:text-sidebar-accent-foreground tone-app:not-data-active:not-disabled:not-aria-disabled:active:text-sidebar-accent-foreground tone-app:hover:bg-accent tone-app:active:bg-accent tone-app:data-active:hover:bg-sidebar-accent tone-app:data-active:active:bg-sidebar-accent",
          "group-data-[size=lg]/sidebar:h-control-md group-data-[size=lg]/sidebar:border-0 group-data-[size=lg]/sidebar:px-2 tone-app:group-data-[size=lg]/sidebar:px-2 group-data-[size=lg]/sidebar:data-active:font-medium",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-menu-sub-button",
      sidebar: "menu-sub-button",
      size,
      active: isActive,
    },
  })
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
}

export type { SidebarLabels, SidebarMobileLabels }
