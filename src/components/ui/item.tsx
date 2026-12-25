"use client"

/**
 * shadcn/ui item (base-nova, Base UI) — Ollama 테마. shadcn CLI 로 설치한 원본이다.
 *
 * 해부도
 *   Item·ItemGroup·Media·Content·Title·Description·Actions·Header·Footer
 *   ItemButton(icon?, children) = Item(render=button, muted, xs) > ItemMedia(span, aria-hidden) · ItemContent(span)
 *
 * 토큰
 *   rounded-lg · variant default/outline/muted · size default/sm/xs
 *   muted 를 button 으로 그릴 때 — 글자 secondary-foreground · hover/누름 bg-accent ·
 *   비활성 bg-muted + text-mute · 최소 높이 min-h-control-sm(터치 min-h-control-touch).
 *   기본 바탕(bg-muted/50) · 곡률 · 여백은 다른 muted Item 과 같다.
 *   앱 톤의 Card 안 기본 크기(누르는 줄 · label 안 제외) — 최소 높이 52 · 왼쪽 14 · 오른쪽 10(테두리 1 포함) ·
 *   제목 base · 설명 자르지 않음 · 내용과 동작 사이 20
 *   ItemGroup 간격 — 16 · Item 이 sm 이면 10 · xs 면 8. ItemSeparator 를 직접 자식으로 두면 0 이고 선의 위아래 여백도 0
 *
 * 상태
 *   기본 / hover(링크일 때 bg-muted · muted button 일 때 bg-accent) / active(muted button) / focus /
 *   disabled(muted button)
 *
 * 키보드·ARIA
 *   시맨틱 없음 — 목록이면 호출부가 ul/li 를 둔다
 *   ItemGroup 은 role="list" 다. 안의 Item 에 role="listitem" 을 준다. 안의 ItemSeparator 는 장식이라 aria-hidden 이고,
 *   밖의 ItemSeparator 는 role="separator" 그대로다.
 *   누르는 행 — 화면은 ItemButton 을 쓴다(화면 lint 가 raw button 을 막는다).
 *   ItemButton 은 type="button" 고정이고 안쪽을 span 으로 그린다. 이름은 children 의 문장이고 아이콘 자리는 aria-hidden 이다.
 *   components/ui 안에서 muted Item 을 직접 button 으로 그릴 때는 type="button" 과 render={<span />} 을 준
 *   ItemMedia · ItemContent 를 스스로 챙긴다.
 *
 * 수용 기준
 *   - 긴 텍스트가 줄바꿈된다
 *   - muted 를 button 으로 그리면 hover · 누름 · 포커스 · 비활성의 색이 Button secondary 와 같다
 *   - 누르는 행의 글이 길면 줄을 바꾸고 아이콘은 첫 줄에 남는다
 *   - ItemButton 은 form 안에서 제출하지 않고, button 안에 div · p 가 없다
 *   - 링크 · div 로 그린 Item 과 default · outline 의 button 은 바뀌지 않는다
 *   - 앱 톤의 Card 안 기본 크기 줄은 설명을 자르지 않고, Card 밖 · button · a · label 안 · sm · xs · 기본 톤은 바뀌지 않는다
 *   - 구분선으로 나눈 ItemGroup 은 행이 붙어 쌓이고, 구분선 없는 묶음과 묶음 밖 ItemSeparator(위아래 8)는 그대로다
 *   - 행 안의 작은 Select 처럼 Item 이 아닌 것의 data-size 는 묶음 간격을 바꾸지 않는다
 *   - 색·곡률·크기는 globals.css 의 shadcn 시맨틱 토큰에서만 나온다.
 */
import * as React from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

import { Separator } from "@/components/ui/separator"

/** ItemGroup(role=list) 안인지. list 는 구분선(role=separator)을 자식으로 가질 수 없다. */
const ItemGroupContext = React.createContext(false)

function ItemGroup({ className, ...props }: React.ComponentProps<"div">) {
  const group = (
    <div
      role="list"
      data-slot="item-group"
      className={cn(
        "group/item-group flex w-full flex-col gap-4 not-has-[>[data-slot=item-separator]]:has-[[data-slot=item][data-size=sm]]:gap-2.5 not-has-[>[data-slot=item-separator]]:has-[[data-slot=item][data-size=xs]]:gap-2 has-[>[data-slot=item-separator]]:gap-0",
        className
      )}
      {...props}
    />
  )
  return <ItemGroupContext.Provider value={true}>{group}</ItemGroupContext.Provider>
}

function ItemSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  const decorative = React.useContext(ItemGroupContext)
  return (
    <Separator
      aria-hidden={decorative || undefined}
      data-slot="item-separator"
      orientation="horizontal"
      className={cn("my-2 tone-app:in-data-[slot=card]:bg-background [[data-slot=item-group]>&]:my-0", className)}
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
          "border-transparent bg-muted/50 [button]:min-h-control-sm [button]:content-center [button]:text-left [button]:text-secondary-foreground [button]:select-none [button]:hover:bg-accent [button]:active:bg-accent [button]:disabled:pointer-events-none [button]:disabled:bg-muted [button]:disabled:text-mute [button]:pointer-coarse:min-h-control-touch tone-app:bg-muted tone-app:data-[size=xs]:py-1.5 tone-app:[button]:hover:bg-accent tone-app:[button]:active:bg-accent",
      },
      size: {
        default: "gap-2.5 px-3 py-2.5 tone-app:min-h-11.5 tone-app:px-3.75 tone-app:py-2.25 tone-app:in-data-[slot=card]:not-[a,button,label_*]:min-h-13 tone-app:in-data-[slot=card]:not-[a,button,label_*]:gap-x-5 tone-app:in-data-[slot=card]:not-[a,button,label_*]:pr-2.25 tone-app:in-data-[slot=card]:not-[a,button,label_*]:pl-3.25",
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
  "flex shrink-0 items-center justify-center gap-2 group-has-data-[slot=item-description]/item:translate-y-0.5 group-has-data-[slot=item-description]/item:self-start group-[button]/item:group-data-[variant=muted]/item:translate-y-0.5 group-[button]/item:group-data-[variant=muted]/item:self-start [&_svg]:pointer-events-none tone-app:group-data-[variant=muted]/item:text-muted-foreground tone-app:in-data-[slot=card]:group-[[data-size=default]:not(a,button,label_*)]/item:-mr-2.5",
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
          "flex flex-1 flex-col gap-1 group-data-[size=xs]/item:gap-0 [&+[data-slot=item-content]]:flex-none tone-app:group-data-[size=default]/item:gap-0",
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
        "line-clamp-1 flex w-fit items-center gap-2 text-sm font-medium underline-offset-4 tone-app:group-data-[size=default]/item:text-charcoal tone-app:in-data-[slot=card]:group-[[data-size=default]:not(a,button,label_*)]/item:text-base",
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
        "line-clamp-2 text-left text-sm font-normal text-muted-foreground group-data-[size=xs]/item:text-xs [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary tone-app:group-data-[size=default]/item:text-xs tone-app:in-data-[slot=card]:group-[[data-size=default]:not(a,button,label_*)]/item:line-clamp-none",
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

type ItemButtonProps = Omit<React.ComponentProps<"button">, "type"> & {
  /** 첫 줄 앞의 아이콘. 장식이다(aria-hidden). */
  icon?: React.ReactNode
}

/** 문장이 들어가는 누르는 행. children 에는 글과 인라인 요소만 넣는다. */
function ItemButton({ icon, className, children, ...props }: ItemButtonProps) {
  return (
    <Item
      variant="muted"
      size="xs"
      render={<button {...props} type="button" />}
      className={className}
    >
      {icon ? (
        <ItemMedia variant="icon" aria-hidden="true" render={<span />}>
          {icon}
        </ItemMedia>
      ) : null}
      <ItemContent render={<span />} className="block min-w-0 break-words">
        {children}
      </ItemContent>
    </Item>
  )
}

export type { ItemButtonProps }
export {
  Item,
  ItemButton,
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
