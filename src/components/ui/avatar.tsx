"use client"

/**
 * shadcn/ui avatar (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Avatar(shape circle·square, size sm·default·lg·xl) > AvatarImage·AvatarFallback(tone muted·violet)·AvatarBadge
 *   AvatarGroup > Avatar 여럿 + AvatarGroupCount
 *
 * 토큰
 *   크기: sm 24 / default 32 / lg 40 / xl 56 · xl 글자 text-3xl
 *   곡률: 원형 rounded-full. 네모는 크기마다 sm rounded-sm / default rounded-md / lg rounded-control / xl rounded-container
 *   대체 글자: muted 는 bg-muted, violet 은 avatar-violet 면에 avatar-violet-foreground 글자
 *
 * 상태
 *   이미지 / 대체 글자 · 원형(기본) / 네모 · muted(기본) / violet
 *   violet 은 면 색을 가장자리까지 지키려고 1px 테두리 선을 그리지 않는다
 *
 * 키보드·ARIA
 *   이미지에는 alt. 이니셜 마크는 code-avatar
 *   뿌리는 역할 없는 span 이다. 이름이 옆에 글로 있으면 쓰는 쪽이 aria-hidden 을 넘긴다
 *
 * 수용 기준
 *   - 사진과 대체 글자는 뿌리 모양(원 · 네모)으로 잘리고 밖으로 넘치지 않는다
 *   - 기본값(circle · muted, sm · default · lg)의 모양은 전과 같다. 새 값의 class 는 기존 class 뒤에만 덧붙인다
 *   - 네모 xl 의 곡률은 앱 톤에서 14px, 기본 톤에서 12px 이다
 *   - 묶음의 수(AvatarGroupCount)는 묶음 안 아바타의 크기와 모양을 따른다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar"
import { cn } from "@/lib/utils"

function Avatar({
  className,
  shape = "circle",
  size = "default",
  ...props
}: AvatarPrimitive.Root.Props & {
  shape?: "circle" | "square"
  size?: "default" | "sm" | "lg" | "xl"
}) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-shape={shape}
      data-size={size}
      className={cn(
        "group/avatar relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken data-[size=lg]:size-10 data-[size=sm]:size-6 dark:after:mix-blend-lighten",
        "data-[size=xl]:size-14 data-[shape=square]:rounded-md data-[shape=square]:data-[size=sm]:rounded-sm data-[shape=square]:data-[size=lg]:rounded-control data-[shape=square]:data-[size=xl]:rounded-container data-[shape=square]:after:rounded-[inherit]",
        "has-[[data-tone=violet]]:after:hidden",
        className
      )}
      {...props}
    />
  )
}

function AvatarImage({ className, ...props }: AvatarPrimitive.Image.Props) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn(
        "aspect-square size-full rounded-full object-cover",
        "group-data-[shape=square]/avatar:rounded-[inherit]",
        className
      )}
      {...props}
    />
  )
}

function AvatarFallback({
  className,
  tone = "muted",
  ...props
}: AvatarPrimitive.Fallback.Props & {
  tone?: "muted" | "violet"
}) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      data-tone={tone}
      className={cn(
        "flex size-full items-center justify-center rounded-full bg-muted text-sm text-muted-foreground group-data-[size=sm]/avatar:text-xs",
        "group-data-[shape=square]/avatar:rounded-[inherit] group-data-[size=xl]/avatar:text-3xl",
        "data-[tone=violet]:bg-avatar-violet data-[tone=violet]:text-avatar-violet-foreground",
        className
      )}
      {...props}
    />
  )
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "absolute right-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground bg-blend-color ring-2 ring-background select-none",
        "group-data-[size=sm]/avatar:size-2 group-data-[size=sm]/avatar:[&>svg]:hidden",
        "group-data-[size=default]/avatar:size-2.5 group-data-[size=default]/avatar:[&>svg]:size-2",
        "group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2",
        "group-data-[size=xl]/avatar:size-4 group-data-[size=xl]/avatar:[&>svg]:size-2.5",
        className
      )}
      {...props}
    />
  )
}

function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "group/avatar-group flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background",
        className
      )}
      {...props}
    />
  )
}

function AvatarGroupCount({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground ring-2 ring-background group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6 [&>svg]:size-4 group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 group-has-data-[size=sm]/avatar-group:[&>svg]:size-3",
        "group-has-data-[size=xl]/avatar-group:size-14 group-has-data-[size=xl]/avatar-group:text-xl group-has-data-[size=xl]/avatar-group:[&>svg]:size-6",
        "group-has-data-[shape=square]/avatar-group:rounded-md group-has-data-[shape=square]/avatar-group:group-has-data-[size=sm]/avatar-group:rounded-sm group-has-data-[shape=square]/avatar-group:group-has-data-[size=lg]/avatar-group:rounded-control group-has-data-[shape=square]/avatar-group:group-has-data-[size=xl]/avatar-group:rounded-container",
        className
      )}
      {...props}
    />
  )
}

export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarBadge,
}
