import type * as React from "react";
import { badgeVariants } from "@/components/ui/badge-variants";
import { cn } from "@/lib/utils";

/**
 * ThumbnailButton — 그림 전체를 눌러 고르는 썸네일
 *
 * 네이티브 `<button>` 하나다. 훅이 없어 서버 컴포넌트에서도 그대로 쓴다.
 * `ChoiceCard` 는 글자가 중심인 선택지이고, 이것은 그림이 중심인 선택지 · 동작이다.
 *
 * 해부도
 *   <button>
 *   ┌───────────────────┐
 *   │ [표시]        [✓] │  그림 면 — media 가 ratio 비율의 면을 꽉 채운다(object-cover)
 *   │                   │  표시(badge, 선택)는 왼쪽 위, ✓ 는 선택일 때만 오른쪽 위
 *   ├───────────────────┤
 *   │ 이름              │  caption(선택) — 한 줄, 넘치면 말줄임
 *   └───────────────────┘
 *
 * 토큰
 *   곡률 바깥 --radius-lg(12px) · 그림 면 --radius-sm(6px) = 12 − 테두리 2 − 여백 4
 *   여백 p-1 · 간격 gap-1
 *   테두리 2px — 기본 --color-border, 선택 --color-primary (굵기 고정, 레이아웃 점프 없음)
 *   배경 기본 --color-background · hover --color-accent · 선택 --color-selected · 그림 면 --color-muted
 *   표시 Badge outline + --color-background(불투명 — 어떤 그림 위에서도 글자 대비를 지킨다)
 *   ✓ --color-primary 면 + --color-primary-foreground 글자 · 이름 --text-sm + font-medium
 *
 * 상태
 *   기본 / hover / focus-visible / 선택 / 비활성 / 누름
 *   - 선택: 테두리 색 · 배경 · ✓ 셋으로 보인다. ✓ 자리는 늘 비워 두어 표시와 겹치지 않는다.
 *   - focus-visible: ui-focus(불투명 2px outline)
 *   - 비활성: muted 면 · mute 글자 · 그림 50% 투명
 *   - 누름: `scale(0.95)` — choice-card · option-chip 과 같은 값
 *
 * 키보드·ARIA
 *   - Enter · Space 로 누른다(네이티브 버튼). 비활성은 Tab 이 건너뛴다.
 *   - `label` 이 접근 가능한 이름 전체다. 안쪽 글자와 그림의 alt 는 따로 읽히지 않으므로
 *     보이는 caption 과 badge 의 뜻을 모두 담는다. 예: `label="바닷가 등대, 영상 15초"`.
 *   - `selected` 를 넘기면 `aria-pressed` 가 붙는 선택 버튼이고, 넘기지 않으면 속성이 없는 동작 버튼이다.
 *   - 여럿이면 호출부가 `role="group"` + `aria-label` 로 감싼다.
 *   - 안에 상호작용 요소(`<video controls>` 포함)를 넣지 않는다.
 *
 * 수용 기준
 *   - 버튼마다 `label` 과 같은 이름을 갖고, 안에 다른 상호작용 요소가 없다.
 *   - `selected` 를 넘긴 버튼만 `aria-pressed`(true/false)를 갖는다.
 *   - 선택은 테두리 색 · 배경 · ✓ 로 보이고 크기가 변하지 않는다. hover 배경은 선택 배경과 다르다.
 *   - Enter 와 Space 가 각각 한 번 누르고, 키보드 포커스에 2px outline 이 보인다.
 *   - 그림과 영상이 `ratio` 비율의 면을 꽉 채운다.
 *   - 그림과 영상 위를 눌러도 버튼이 눌린다.
 */
export type ThumbnailButtonProps = Omit<
  React.ComponentProps<"button">,
  "aria-label" | "aria-labelledby" | "aria-pressed" | "children" | "type"
> & {
  /** 접근 가능한 이름 전체. 보이는 caption 과 badge 의 뜻을 함께 담는다. */
  label: string;
  /** 그림 하나 — next/image · <img> · controls 없는 <video>. 그림의 alt 는 "" 로 둔다. */
  media: React.ReactNode;
  /** 그림 면의 가로 ÷ 세로. 기본 3/2. 양수만. */
  ratio?: number;
  /** 왼쪽 위의 짧은 표시(번호 · 재생 시간). */
  badge?: React.ReactNode;
  /** 그림 아래의 이름. 한 줄, 넘치면 말줄임. */
  caption?: React.ReactNode;
  /** 넘기면 선택 버튼(aria-pressed), 넘기지 않으면 그냥 동작 버튼. */
  selected?: boolean;
  // JSX 는 하이픈이 든 속성을 Omit 만으로는 막지 않는다. never 로 적어야 컴파일 오류가 난다.
  "aria-label"?: never;
  "aria-labelledby"?: never;
  "aria-pressed"?: never;
};

export function ThumbnailButton({
  label,
  media,
  ratio = 3 / 2,
  badge,
  caption,
  selected,
  className,
  ...props
}: ThumbnailButtonProps) {
  return (
    <button
      {...props}
      type="button"
      aria-label={label}
      aria-pressed={selected}
      data-slot="thumbnail-button"
      className={cn(
        "group/thumbnail relative flex w-full min-w-0 flex-col gap-1 rounded-lg border-2 p-1 text-left select-none",
        "ui-focus ui-control transition-transform duration-fast active:scale-95",
        "disabled:pointer-events-none disabled:border-border disabled:bg-muted disabled:text-mute",
        selected ? "border-primary bg-selected" : "border-border bg-background hover:bg-accent",
        className,
      )}
    >
      <span
        data-slot="thumbnail-button-media"
        style={{ aspectRatio: ratio }}
        className={cn(
          "pointer-events-none relative block w-full shrink-0 overflow-hidden rounded-sm bg-muted group-disabled/thumbnail:opacity-50",
          "[&_img]:absolute [&_img]:inset-0 [&_img]:size-full [&_img]:object-cover",
          "[&_video]:absolute [&_video]:inset-0 [&_video]:size-full [&_video]:object-cover",
        )}
      >
        {media}
      </span>
      {badge || badge === 0 ? (
        <span className="pointer-events-none absolute inset-x-2 top-2 flex pr-7">
          <span
            data-slot="thumbnail-button-badge"
            className={cn(
              badgeVariants({ variant: "outline" }),
              "max-w-full shrink bg-background tabular-nums group-disabled/thumbnail:text-mute",
            )}
          >
            <span className="truncate">{badge}</span>
          </span>
        </span>
      ) : null}
      {selected ? (
        <span
          data-slot="thumbnail-button-check"
          aria-hidden="true"
          className="pointer-events-none absolute top-2 right-2 flex size-5 items-center justify-center rounded-full border border-background bg-primary text-xs font-semibold text-primary-foreground"
        >
          ✓
        </span>
      ) : null}
      {caption || caption === 0 ? (
        <span
          data-slot="thumbnail-button-caption"
          className="block w-full truncate px-1 text-sm font-medium"
        >
          {caption}
        </span>
      ) : null}
    </button>
  );
}
