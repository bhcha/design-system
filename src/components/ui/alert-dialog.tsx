"use client"

/**
 * shadcn/ui alert-dialog (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   AlertDialog — 되돌리기 어려운 동작 확인
 *   Footer 는 바깥 칸(alert-dialog-footer-wrapper) 안에 그린다. 창의 여백을 덮는 음수 여백이 창의 바로 아래 자식에
 *   있으면 옛 WebKit(Safari 17–18)이 그만큼을 가로 스크롤 영역으로 더해 창이 옆으로 밀린다. 바깥 칸은 grid 다. 창에 높이를 줘
 *   칸이 늘어나면 안쪽 줄도 함께 늘어 창 끝에 닿는다. contents 로 바꾸면 안쪽 줄이 다시 바로 아래 자식이 되어 밀린다.
 *   Footer 의 className 은 안쪽 줄에 붙는다. 창 안의 자리(mt-auto · sticky · order-* · col-span-* · hidden)는
 *   AlertDialogContent 의 className 에서 바깥 칸에 준다: `[&>[data-slot=alert-dialog-footer-wrapper]]:mt-auto`. README 의 "창의 버튼 줄 자리".
 *
 * 토큰
 *   Dialog 와 같은 면 · Action=Button default · Cancel=Button outline
 *
 * 상태
 *   닫힘 / 열림
 *
 * 키보드·ARIA
 *   role="alertdialog" · 백드롭 클릭으로 닫히지 않는다
 *
 * 수용 기준
 *   - 버튼 줄이 있어도 창이 가로로 스크롤되지 않는다
 *   - 창에 높이를 줘도 버튼 줄이 창의 아래 끝에 닿는다
 *   - 취소가 기본 동작이다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog"
import { cn } from "@/lib/utils"
import { useDensity } from "@/components/ui/density"
import { useThemeScope } from "@/components/ui/theme-scope"

import { Button } from "@/components/ui/button"

function AlertDialog({ ...props }: AlertDialogPrimitive.Root.Props) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />
}

function AlertDialogTrigger({ ...props }: AlertDialogPrimitive.Trigger.Props) {
  return (
    <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
  )
}

function AlertDialogPortal({ ...props }: AlertDialogPrimitive.Portal.Props) {
  const density = useDensity()
  const theme = useThemeScope()
  return <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" data-ui-density={density} data-ui-theme={theme} {...props} />
}

function AlertDialogOverlay({
  className,
  ...props
}: AlertDialogPrimitive.Backdrop.Props) {
  return (
    <AlertDialogPrimitive.Backdrop
      data-slot="alert-dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-overlay duration-fast data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:duration-exit data-closed:ease-exit data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogContent({
  className,
  size = "default",
  ...props
}: AlertDialogPrimitive.Popup.Props & {
  size?: "default" | "sm"
}) {
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogPrimitive.Popup
        data-slot="alert-dialog-content"
        data-size={size}
        className={cn(
          "group/alert-dialog-content fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-var(--spacing)*8)] max-h-[calc(100dvh-var(--spacing)*8)] overflow-y-auto -translate-x-1/2 -translate-y-1/2 gap-4 rounded-container bg-popover p-4 text-popover-foreground ring-1 ring-border shadow-dialog duration-medium outline-none data-[size=default]:max-w-80 data-[size=sm]:max-w-80 data-[size=default]:sm:max-w-96 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:duration-exit data-closed:ease-exit data-closed:fade-out-0 data-closed:zoom-out-95 tone-app:[--radius-xl:var(--radius-control)]",
          className
        )}
        {...props}
      />
    </AlertDialogPortal>
  )
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn(
        "grid grid-rows-[auto_1fr] place-items-center gap-1.5 text-center has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] has-data-[slot=alert-dialog-media]:gap-x-4 sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-left sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div data-slot="alert-dialog-footer-wrapper" className="grid">
      <div
        data-slot="alert-dialog-footer"
        className={cn(
          "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:justify-end tone-app:border-t-0 tone-app:bg-transparent tone-app:pt-1",
          className
        )}
        {...props}
      />
    </div>
  )
}

function AlertDialogMedia({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-media"
      className={cn(
        "mb-2 inline-flex size-10 items-center justify-center rounded-md bg-muted sm:group-data-[size=default]/alert-dialog-content:row-span-2 *:[svg:not([class*='size-'])]:size-6",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn(
        "text-base font-medium tone-app:text-xl tone-app:font-semibold tone-app:tracking-heading sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn(
        "text-sm text-balance text-muted-foreground md:text-pretty *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogAction({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="alert-dialog-action"
      className={cn(className)}
      {...props}
    />
  )
}

function AlertDialogCancel({
  className,
  variant = "outline",
  size = "default",
  ...props
}: AlertDialogPrimitive.Close.Props &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-cancel"
      className={cn(className)}
      render={<Button variant={variant} size={size} />}
      {...props}
    />
  )
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
}
