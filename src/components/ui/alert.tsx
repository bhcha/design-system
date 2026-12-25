import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

/**
 * shadcn/ui alert (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Alert > (svg) · AlertTitle · AlertDescription · AlertAction
 *   AlertAction 은 마지막 자식이다. 버튼이 여럿이면 AlertAction 하나에 나란히 둔다.
 *
 *   자리가 되면 글 오른쪽 · 세로 가운데
 *   ┌──────────────────────────────────────────────┐
 *   │ 연결 목록을 불러오지 못했습니다.    [다시 시도] │
 *   └──────────────────────────────────────────────┘
 *   자리가 모자라면 글 아래 줄 · 글 열에 맞춘 왼쪽
 *   ┌────────────────────────────┐
 *   │ 요청을 처리하지 못했습니다.  │
 *   │ 연결 상태를 확인하세요.      │
 *   │ [다시 연결]                 │
 *   └────────────────────────────┘
 *
 * 토큰
 *   rounded-lg · 1px border · bg-card · variant destructive
 *   글과 동작 사이 가로 gap-x-3 · 세로 gap-y-2 · 버튼 사이 gap-2
 *
 * 상태
 *   default / destructive
 *   동작 옆 / 아래 — 글이 한 줄에 다 들어가고도 버튼 자리가 남을 때만 옆이다.
 *   제목과 설명이 둘 다 있으면 늘 아래다.
 *
 * 키보드·ARIA
 *   role="alert" — 즉시 읽힌다. 덜 급한 안내는 result-callout 이 live=polite 로 감싼다
 *   DOM · 낭독 · Tab 차례는 글 → 동작이다. 기준선을 맞추는 보이지 않는 글자는 읽히지 않는다.
 *
 * 수용 기준
 *   - 색만으로 의미를 전달하지 않는다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 *   - 버튼이 상자 밖으로 나가지 않고, 이름 길이와 상관없이 글과 겹치지 않는다.
 *   - AlertAction 이 없는 Alert 의 모양은 AlertAction 의 영향을 받지 않는다.
 *   - 버튼 이름은 짧게 쓴다. 버튼 하나가 상자 안쪽 폭보다 길면 글자가 버튼 밖으로 넘친다.
 *   - 동작이 있을 때 아이콘은 기본 크기(size-4)로, 자식은 해부도의 차례로 둔다.
 *   - Alert · AlertAction 에 자리나 여백을 덮어쓰는 className(absolute · top-* · pr-* 등)을 주지 않는다.
 */

const alertVariants = cva(
  "group/alert relative grid w-full gap-0.5 rounded-lg border px-2.5 py-2 text-left text-sm has-[>[data-slot=alert-action]]:flex has-[>[data-slot=alert-action]]:flex-wrap has-[>[data-slot=alert-action]]:items-baseline has-[>[data-slot=alert-action]]:gap-x-3 has-[>[data-slot=alert-action]]:gap-y-2 has-[>svg]:has-[>[data-slot=alert-action]]:gap-x-3 has-[>svg]:has-[>[data-slot=alert-action]]:pl-8.5 has-[>[data-slot=alert-action]]:*:[svg]:-my-1 has-[>[data-slot=alert-action]]:*:[svg]:-mr-1 has-[>[data-slot=alert-action]]:*:[svg]:-ml-6 has-[>[data-slot=alert-action]]:*:[svg]:shrink-0 has-[>[data-slot=alert-action]]:*:[svg]:translate-y-0.75 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-card text-card-foreground",
        destructive:
          "bg-card text-destructive *:data-[slot=alert-description]:text-destructive/90 *:[svg]:text-current tone-app:border-status-danger/35 tone-app:bg-status-danger-soft",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "font-medium group-has-[>[data-slot=alert-action]]/alert:-mr-px group-has-[>[data-slot=alert-action]]/alert:max-w-full group-has-[>[data-slot=alert-action]]/alert:min-w-0 group-has-[>[data-slot=alert-action]]/alert:flex-auto group-has-[>[data-slot=alert-action]]/alert:wrap-break-word group-has-[>[data-slot=alert-title]~[data-slot=alert-description]~[data-slot=alert-action]]/alert:-mb-1.5 group-has-[>[data-slot=alert-title]~[data-slot=alert-description]~[data-slot=alert-action]]/alert:basis-full group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-sm text-balance text-muted-foreground group-has-[>[data-slot=alert-action]]/alert:-mr-px group-has-[>[data-slot=alert-action]]/alert:max-w-full group-has-[>[data-slot=alert-action]]/alert:min-w-0 group-has-[>[data-slot=alert-action]]/alert:flex-auto group-has-[>[data-slot=alert-action]]/alert:wrap-break-word group-has-[>[data-slot=alert-title]~[data-slot=alert-description]~[data-slot=alert-action]]/alert:basis-full group-has-[>[data-slot=alert-action]]/alert:has-[br,p~p]:basis-full md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4",
        className
      )}
      {...props}
    />
  )
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn(
        "flex max-w-full flex-wrap items-center gap-2 *:max-w-full before:invisible before:-mr-2 before:w-0 before:content-['x']",
        className
      )}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
