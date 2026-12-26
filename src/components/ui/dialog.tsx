"use client"

/**
 * shadcn/ui dialog (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Dialog·Trigger·Content·Header·Title·Description·Footer·Close
 *   Content 는 오른쪽 위 X 버튼을 기본으로 그리고, Footer 는 showCloseButton 일 때만 닫기 버튼을 그린다.
 *   Footer 는 바깥 칸(dialog-footer-wrapper) 안에 그린다. 창의 여백을 덮는 음수 여백이 창의 바로 아래 자식에
 *   있으면 옛 WebKit(Safari 17–18)이 그만큼을 가로 스크롤 영역으로 더해 창이 옆으로 밀린다. 바깥 칸은 grid 다. 창에 높이를 줘
 *   칸이 늘어나면 안쪽 줄도 함께 늘어 창 끝에 닿는다. contents 로 바꾸면 안쪽 줄이 다시 바로 아래 자식이 되어 밀린다.
 *   Footer 의 className 은 안쪽 줄에 붙는다. 창 안의 자리(mt-auto · sticky · order-* · col-span-* · hidden)는
 *   DialogContent 의 className 에서 바깥 칸에 준다: `[&>[data-slot=dialog-footer-wrapper]]:mt-auto`. README 의 "창의 버튼 줄 자리".
 *
 * 토큰
 *   bg-popover · ring-1 ring-border shadow-dialog · rounded-xl(12px) · 오버레이 bg-overlay · shadow-dialog
 *
 * 상태
 *   닫힘 / 열림 · showCloseButton(Content 기본 true, Footer 기본 false)
 *
 * 키보드·ARIA
 *   Base UI Dialog — 포커스 가둠, Esc, 트리거로 포커스 복귀
 *   닫기 버튼의 이름은 closeLabel(기본 "닫기")이다. Footer 에서는 보이는 글자이기도 하다.
 *
 * 수용 기준
 *   - 버튼 줄이 있어도 창이 가로로 스크롤되지 않는다
 *   - 창에 높이를 줘도 버튼 줄이 창의 아래 끝에 닿는다
 *   - 제목이 있어야 한다(접근 가능한 이름)
 *   - 닫기 버튼 둘을 함께 두면 closeLabel 로 이름을 구별할 수 있다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "@/lib/utils"
import { useDensity } from "@/components/ui/density"
import { useThemeScope } from "@/components/ui/theme-scope"

import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  const density = useDensity()
  const theme = useThemeScope()
  return <DialogPrimitive.Portal data-slot="dialog-portal" data-ui-density={density} data-ui-theme={theme} {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-overlay duration-fast data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:duration-exit data-closed:ease-exit data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  closeLabel = "닫기",
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  /** 오른쪽 위 닫기 버튼의 접근 가능한 이름. showCloseButton 이 false 면 쓰이지 않는다. */
  closeLabel?: string
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-var(--spacing)*8)] max-h-[calc(100dvh-var(--spacing)*8)] overflow-y-auto -translate-x-1/2 -translate-y-1/2 gap-4 rounded-container bg-popover p-4 text-sm text-popover-foreground ring-1 ring-border shadow-dialog duration-medium outline-none sm:max-w-96 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:duration-exit data-closed:ease-exit data-closed:fade-out-0 data-closed:zoom-out-95 tone-app:[--radius-xl:var(--radius-control)]",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-2 right-2"
                size="icon-sm"
              />
            }
          >
            <XIcon
            />
            <span className="sr-only">{closeLabel}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  closeLabel = "닫기",
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
  /** 닫기 버튼에 보이는 글자. showCloseButton 이 true 일 때만 쓰인다. */
  closeLabel?: string
}) {
  return (
    <div data-slot="dialog-footer-wrapper" className="grid">
      <div
        data-slot="dialog-footer"
        className={cn(
          "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end tone-app:border-t-0 tone-app:bg-transparent tone-app:pt-1",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close render={<Button variant="outline" />}>
            {closeLabel}
          </DialogPrimitive.Close>
        )}
      </div>
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "text-base font-medium tone-app:text-xl tone-app:font-semibold tone-app:tracking-heading",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
