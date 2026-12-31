import { cva, type VariantProps } from "class-variance-authority";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

/**
 * ResultCallout — 결과·알림 블록
 *
 * 기반 primitive: shadcn Alert (Alert · AlertTitle · AlertDescription)
 *   Alert 의 해부도(제목 + 본문)를 쓰고, 테두리 상자 대신 톤 배경으로
 *   덮어쓴다. 시각 값은 design.md 토큰.
 *
 * 해부도
 *   ┃ [AlertTitle (선택)]
 *   ┃ [AlertDescription]
 *   inline 은 [AlertTitle] [AlertDescription] 한 문단이다.
 *
 * 토큰
 *   info    --color-status-info-soft / --color-status-info
 *   ok      --color-status-ok-soft / --color-status-ok
 *   warn    --color-status-warn-soft / --color-status-warn
 *   danger  --color-status-danger-soft / --color-status-danger
 *   neutral --color-muted / --color-charcoal
 *   stacked 는 좌측 2px 강조선 + --radius-sm + p-3, inline 은 선 없이 rounded-control + p-4
 *   제목 font-semibold · 본문은 톤 글자색을 물려받는다
 *
 * 상태
 *   tone 으로 성격을, layout 으로 제목과 본문 배치를 바꾼다.
 *
 * 키보드·ARIA
 *   Alert primitive 의 기본 `role="alert"`(assertive)는 **쓰지 않는다** — 항상 끈다.
 *   **동작의 결과로 나타나는** 알림에는 `live` 를 켠다 — `role="status"` +
 *   `aria-live="polite"` 가 붙는다. 처음부터 있던 안내문에는 켜지 않는다
 *   (불필요한 낭독을 만들지 않기 위해).
 *   톤은 색이지만 의미는 제목·본문 텍스트가 전달한다.
 *
 * 수용 기준
 *   - 색만으로 성격을 전달하지 않는다.
 *   - live 를 켠 경우에만 스크린 리더가 자동으로 읽는다(role="alert" 가 남지 않는다).
 */
const calloutVariants = cva(
  "w-auto border-0 text-base",
  {
    variants: {
      layout: {
        stacked: "flex flex-col gap-1 rounded-sm border-l-2 p-3",
        inline: "block rounded-control p-4 wrap-anywhere",
      },
      tone: {
        neutral: "border-border bg-muted text-charcoal",
        info: "border-status-info bg-status-info-soft text-status-info",
        ok: "border-status-ok bg-status-ok-soft text-status-ok",
        warn: "border-status-warn bg-status-warn-soft text-status-warn",
        danger: "border-status-danger bg-status-danger-soft text-status-danger",
      },
    },
    defaultVariants: { tone: "neutral", layout: "stacked" },
  },
);

export type ResultCalloutProps = React.ComponentProps<"div"> &
  VariantProps<typeof calloutVariants> & {
    title?: React.ReactNode;
    /** 동작의 결과로 나타나는 알림이면 켠다. */
    live?: boolean;
  };

export function ResultCallout({
  className,
  tone,
  layout,
  title,
  live = false,
  children,
  ...props
}: ResultCalloutProps) {
  return (
    <Alert
      // Alert 는 role="alert" 를 기본으로 붙인다. 명시적으로 덮어 live 일 때만 status 가 된다.
      role={live ? "status" : undefined}
      aria-live={live ? "polite" : undefined}
      className={cn(calloutVariants({ tone, layout }), className)}
      {...props}
    >
      {title ? (
        <AlertTitle className={cn("font-semibold", layout === "inline" && "inline")}>
          {title}
        </AlertTitle>
      ) : null}
      {title && layout === "inline" ? " " : null}
      <AlertDescription className={cn(
        "text-base text-current text-wrap md:text-wrap [&_p:not(:last-child)]:mb-0",
        layout === "inline" && "inline",
      )}>
        {children}
      </AlertDescription>
    </Alert>
  );
}

export { calloutVariants };
