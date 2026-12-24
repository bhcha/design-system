"use client"

/**
 * shadcn/ui item (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Item·ItemGroup·Media·Content·Title·Description·Actions·Header·Footer
 *   누르는 행 — Item(render=button, muted, xs) > ItemMedia(render=span) · ItemContent(render=span)
 *
 * 토큰
 *   rounded-lg · variant default/outline/muted · size default/sm/xs
 *   muted 를 button 으로 그릴 때 — 글자 secondary-foreground · hover/누름 bg-accent ·
 *   비활성 bg-muted + text-mute · 최소 높이 min-h-control-sm(터치 min-h-control-touch).
 *   기본 바탕(bg-muted/50) · 곡률 · 여백은 다른 muted Item 과 같다.
 *
 * 상태
 *   기본 / hover(링크일 때 bg-muted · muted button 일 때 bg-accent) / active(muted button) / focus /
 *   disabled(muted button)
 *
 * 키보드·ARIA
 *   시맨틱 없음 — 목록이면 호출부가 ul/li 를 둔다
 *   button 으로 그릴 때 — type="button" 은 호출부가 render 에 준다(빠뜨리면 form 을 제출한다).
 *   안쪽은 render={<span />} 을 준 ItemMedia · ItemContent 만 쓴다(button 안에 div · p 를 둘 수 없다).
 *   이름은 ItemContent 의 문장이고, 아이콘에는 aria-hidden 을 준다.
 *
 * 수용 기준
 *   - 긴 텍스트가 줄바꿈된다
 *   - muted 를 button 으로 그리면 hover · 누름 · 포커스 · 비활성의 색이 Button secondary 와 같다
 *   - 누르는 행의 글이 길면 줄을 바꾸고 아이콘은 첫 줄에 남는다
 *   - 링크 · div 로 그린 Item 과 default · outline 의 button 은 바뀌지 않는다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */
import * as React from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

import { Separator } from "@/components/ui/separator"

function ItemGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="list"
      data-slot="item-group"
      className={cn(
        "group/item-group flex w-full flex-col gap-4 has-data-[size=sm]:gap-2.5 has-data-[size=xs]:gap-2",
        className
      )}
      {...props}
    />
  )
}

function ItemSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="item-separator"
      orientation="horizontal"
      className={cn("my-2", className)}
      {...props}
    />
  )
}

const itemVariants = cva(
  "group/item flex w-full flex-wrap items-center rounded-lg border text-sm transition-colors duration-fast ui-focus [a]:transition-colors [a]:hover:bg-muted",
  {
    variants: {
      variant: {
        default: "border-transparent",
        outline: "border-border",
        muted:
          "border-transparent bg-muted/50 [button]:min-h-control-sm [button]:content-center [button]:text-left [button]:text-secondary-foreground [button]:select-none [button]:hover:bg-accent [button]:active:bg-accent [button]:disabled:pointer-events-none [button]:disabled:bg-muted [button]:disabled:text-mute [button]:pointer-coarse:min-h-control-touch",
      },
      size: {
        default: "gap-2.5 px-3 py-2.5",
        sm: "gap-2.5 px-3 py-2.5",
        xs: "gap-2 px-2.5 py-2 in-data-[slot=dropdown-menu-content]:p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Item({
  className,
  variant = "default",
  size = "default",
  render,
  ...props
}: useRender.ComponentProps<"div"> & VariantProps<typeof itemVariants>) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(itemVariants({ variant, size, className })),
      },
      props
    ),
    render,
    state: {
      slot: "item",
      variant,
      size,
    },
  })
}

const itemMediaVariants = cva(
  "flex shrink-0 items-center justify-center gap-2 group-has-data-[slot=item-description]/item:translate-y-0.5 group-has-data-[slot=item-description]/item:self-start group-[button]/item:group-data-[variant=muted]/item:translate-y-0.5 group-[button]/item:group-data-[variant=muted]/item:self-start [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        icon: "[&_svg:not([class*='size-'])]:size-4",
        image:
          "size-10 overflow-hidden rounded-sm group-data-[size=sm]/item:size-8 group-data-[size=xs]/item:size-6 [&_img]:size-full [&_img]:object-cover",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function ItemMedia({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"div"> & VariantProps<typeof itemMediaVariants>) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(itemMediaVariants({ variant, className })),
      },
      props
    ),
    render,
    state: {
      slot: "item-media",
      variant,
    },
  })
}

function ItemContent({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "flex flex-1 flex-col gap-1 group-data-[size=xs]/item:gap-0 [&+[data-slot=item-content]]:flex-none",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "item-content",
    },
  })
}

function ItemTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-title"
      className={cn(
        "line-clamp-1 flex w-fit items-center gap-2 text-sm font-medium underline-offset-4",
        className
      )}
      {...props}
    />
  )
}

function ItemDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="item-description"
      className={cn(
        "line-clamp-2 text-left text-sm font-normal text-muted-foreground group-data-[size=xs]/item:text-xs [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
        className
      )}
      {...props}
    />
  )
}

function ItemActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-actions"
      className={cn("flex items-center gap-2", className)}
      {...props}
    />
  )
}

function ItemHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-header"
      className={cn(
        "flex basis-full items-center justify-between gap-2",
        className
      )}
      {...props}
    />
  )
}

function ItemFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-footer"
      className={cn(
        "flex basis-full items-center justify-between gap-2",
        className
      )}
      {...props}
    />
  )
}

export {
  Item,
  ItemMedia,
  ItemContent,
  ItemActions,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  ItemDescription,
  ItemHeader,
  ItemFooter,
}
