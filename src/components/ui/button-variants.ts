import { cva, type VariantProps } from "class-variance-authority"

/**
 * Button 의 시각 변형(cva). 지시어 없는 순수 모듈이라 서버 컴포넌트가 직접 호출할 수 있다.
 * 링크·skip-link·nav 처럼 Button 을 그리지 않고 모양만 빌리는 곳은 여기서 import 한다.
 *
 * 곡률 rounded-control(8px — pill 아님) · 높이 h-control 계열 · 아이콘 size-control-icon 계열.
 * 포커스는 ui-focus(불투명 파랑 2px outline + 2px offset, forced-colors 대체) 하나로 그린다.
 * ui-control 은 coarse pointer 에서 최소 44px 터치 영역을 레이아웃으로 확보한다.
 * relative 는 loading 덮개(absolute)의 기준이다.
 * tone-app: 은 앱 톤(적용 차이 22)에서만 듣는다. 비활성은 not-disabled · not-data-disabled 로 비켜 간다.
 * 주 단추의 면은 aria-disabled 만 단 단추(ChatComposer 보내기 · GuidedTour 다음)의 비활성 면을 이기지 않게 not-aria-disabled 도 본다.
 * weight 는 글자 굵기만 바꾼다. normal(400)은 동작 이름이 아니라 내용(첨부한 글의 첫 줄 등)을 보이는 버튼에만 쓴다.
 * google 은 design.md 적용 차이 19 — 여백과 로고는 ui-google-mark 가 갖는다. GoogleSignInButton 전용.
 */
const buttonVariants = cva(
  "group/button ui-control ui-focus relative inline-flex shrink-0 items-center justify-center rounded-control border border-transparent bg-clip-padding text-sm whitespace-nowrap transition-colors duration-fast ease-standard select-none disabled:pointer-events-none disabled:border-transparent disabled:bg-muted disabled:text-mute data-loading:cursor-progress aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-control-icon tone-app:[&_svg:not([data-slot=button-spinner])]:opacity-70",
  {
    variants: {
      variant: {
        // 어두운 앱 톤의 주 단추만 반투명이다(카드 위 #dadada). --primary 는 그림 위에 놓이는 컴포넌트도 쓰므로 불투명으로 둔다.
        default:
          "bg-primary text-primary-foreground active:bg-primary-active data-pressed:bg-primary-active tone-app:dark:not-disabled:not-data-disabled:not-aria-disabled:bg-foreground/85 tone-app:dark:not-disabled:not-data-disabled:not-aria-disabled:active:bg-primary-active tone-app:dark:not-disabled:not-data-disabled:not-aria-disabled:data-pressed:bg-primary-active",
        outline:
          "border-hairline-strong bg-background text-foreground hover:bg-muted active:bg-accent aria-expanded:bg-muted tone-app:dark:bg-input/30 tone-app:dark:bg-clip-border tone-app:dark:disabled:bg-muted tone-app:not-disabled:not-data-disabled:text-charcoal tone-app:not-disabled:not-data-disabled:hover:bg-accent tone-app:not-disabled:not-data-disabled:aria-expanded:bg-accent",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent aria-expanded:bg-accent tone-app:not-disabled:not-data-disabled:hover:bg-raised tone-app:not-disabled:not-data-disabled:aria-expanded:bg-raised",
        ghost:
          "text-foreground hover:bg-muted aria-expanded:bg-muted tone-app:not-disabled:not-data-disabled:text-muted-foreground tone-app:not-disabled:not-data-disabled:hover:bg-accent tone-app:not-disabled:not-data-disabled:hover:text-foreground tone-app:not-disabled:not-data-disabled:focus-visible:text-foreground tone-app:not-disabled:not-data-disabled:aria-expanded:bg-accent tone-app:not-disabled:not-data-disabled:aria-expanded:text-foreground",
        destructive:
          "bg-status-danger-soft text-destructive hover:bg-status-danger-soft/80",
        link: "text-foreground underline underline-offset-4",
        "on-dark": "bg-background text-foreground hover:bg-muted active:bg-accent",
        google:
          "ui-google-mark border-brand-google-stroke bg-brand-google-fill text-brand-google-ink hover:bg-brand-google-neutral active:bg-brand-google-neutral disabled:bg-brand-google-neutral",
      },
      size: {
        default:
          "h-control gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4 tone-app:gap-1.5 tone-app:px-3 tone-app:text-base tone-app:has-data-[icon=inline-end]:pr-2 tone-app:has-data-[icon=inline-start]:pl-2",
        xs: "h-control-xs gap-1 px-3 text-xs [&_svg:not([class*='size-'])]:size-control-icon-sm tone-app:px-1.5",
        sm: "h-control-sm gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 tone-app:px-2.5 tone-app:text-base tone-app:has-data-[icon=inline-end]:pr-2 tone-app:has-data-[icon=inline-start]:pl-2",
        md: "h-control-md gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 tone-app:px-3 tone-app:text-base tone-app:has-data-[icon=inline-end]:pr-2 tone-app:has-data-[icon=inline-start]:pl-2",
        lg: "h-control-lg gap-2 px-6 tone-app:text-base",
        icon: "size-control",
        "icon-xs": "size-control-xs [&_svg:not([class*='size-'])]:size-control-icon-sm",
        "icon-sm": "size-control-sm",
        "icon-md": "size-control-md",
        "icon-lg": "size-control-touch",
        google: "h-control-lg tone-app:text-base",
      },
      weight: {
        medium: "font-medium",
        normal: "font-normal",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      weight: "medium",
    },
  }
)

type ButtonVariantProps = VariantProps<typeof buttonVariants>

export { buttonVariants, type ButtonVariantProps }
