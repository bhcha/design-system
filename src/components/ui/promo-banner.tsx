import { XIcon } from "lucide-react";
import { createElement, useId } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * PromoBanner — 안내 · 광고 띠
 *
 * 상태와 무관한 안내 · 광고 글을 한 줄 띠로 보인다. 오류 · 상태는 Alert, 동작의 결과는 ResultCallout,
 * 페이지 구획 사이의 큰 제목 + 동작은 CtaStripDark 를 쓴다.
 *
 * 해부도
 *   내용 있음(title 이 있다)
 *     section(Card) ─ 자리 잡이(reserve 일 때만, 보이지 않음)
 *                   └ 본체 ─ (그림 3:2) · 글[ 배지 + 제목 / (본문) ] · (동작 하나) · (닫기)
 *   내용 없음 + reserve — div[aria-hidden] ─ 자리 잡이. 면 · 테두리가 없다.
 *   내용 없음 — 아무것도 그리지 않는다.
 *   자리 잡이와 본체는 grid 한 칸에 겹친다. 띠의 높이는 둘 중 큰 쪽이다.
 *
 * 토큰
 *   면 bg-card · ring-1 ring-border(Card) · rounded-lg · 칸 여백 p-3 · 간격 gap-3 · 동작이 글 아래면 gap-2
 *   배지 안내 secondary · 광고 outline · 제목 text-sm font-semibold · 본문 text-sm text-muted-foreground
 *   그림 w-15 aspect-3/2(60 × 40px) rounded-sm bg-muted · 닫기 Button ghost icon-sm
 *   자리 높이(기본 밀도 / 터치 / compact)
 *     띠 폭 768px 이상 — 본문 2줄 84 / 84 / 67.2px · 1줄 64 / 68 / 51.2px
 *     띠 폭 768px 미만 — 본문 2줄 124 / 136 / 105.6px · 1줄 104 / 116 / 89.6px
 *
 * 상태
 *   data-state=filled(내용 있음) | reserved(자리만). 내용도 reserve 도 없으면 요소가 없다.
 *   띠 폭(컨테이너) 768px 이상은 한 줄 배치, 미만은 동작이 글 아래로 간다. 화면 폭이 아니라 띠 폭을 본다.
 *   닫기 있음 / 없음(onClose) · 그림 있음 / 없음(media)
 *   띠는 부모 폭을 채운다. 폭이 내용에서 정해지는 부모 안에 두지 않는다.
 *
 * 키보드·ARIA
 *   이름이 "배지 글자 + 제목" 인 region(section + aria-labelledby). 낭독 영역이 아니라 뒤늦게 와도 읽히지 않는다.
 *   제목은 p 다. 화면의 제목 구조에 넣을 때만 headingLevel 로 h2~h6 을 고른다.
 *   Tab 은 동작 → 닫기 차례다. 닫은 뒤 포커스는 옮기지 않는다. 필요하면 앱이 onClose 에서 옮긴다.
 *   그림의 대체 글은 넘기는 쪽이 정한다(장식이면 alt="").
 *
 * 수용 기준
 *   - 이름이 "배지 글자 + 제목" 인 region 이고, role="alert" · role="status" · aria-live 가 없다.
 *   - reserve 를 켜면 내용이 오기 전 · 온 뒤 · 닫은 뒤의 높이가 같다(조건: 제목 한 줄 · 본문 reserveLines 줄 이하 ·
 *     동작 size="sm" 하나 · className 으로 안쪽 여백과 글자 크기를 바꾸지 않음). 넘으면 자르지 않고 내용만큼 늘어난다.
 *   - 자리만 있을 때는 보조 기술에 보이지 않고 포커스를 받지 않는다.
 *   - 닫기는 onClose 만 부른다. 닫힘 상태와 포커스는 앱이 정한다.
 *   - 같은 이름의 띠 둘을 한 화면에 두지 않는다. 동작은 하나, 이름은 짧게 쓴다(버튼 글자는 줄바꿈하지 않는다).
 */
export type PromoBannerLabels = {
  /** kind="notice" 의 배지 글자. 기본 "안내" */
  notice: string;
  /** kind="ad" 의 배지 글자. 기본 "광고" */
  ad: string;
  /** 닫기 버튼의 접근 가능한 이름. 기본 "닫기" */
  close: string;
};

const DEFAULT_LABELS: PromoBannerLabels = { notice: "안내", ad: "광고", close: "닫기" };

/** 빈 글자 · 공백뿐인 글자는 기본값을 쓴다. 준 글자는 다듬지 않는다. */
function pickLabel(value: string | undefined, fallback: string) {
  return value && value.trim() !== "" ? value : fallback;
}

export type PromoBannerProps = {
  /** 종류. 배지 글자와 region 의 이름 앞머리를 정한다. 기본값이 없다(광고가 안내로 잘못 표시되지 않게). */
  kind: "notice" | "ad";
  /** 제목. 없거나 빈 글자 · 공백뿐이면 내용이 없는 것이다. 이때 나머지 내용도 그리지 않는다. */
  title?: string | null;
  /** 본문 한두 줄. */
  description?: React.ReactNode;
  /** 동작 하나 — `<Button size="sm">` 또는 `<ButtonLink size="sm">`. */
  action?: React.ReactNode;
  /** 그림 한 장 — `<img>` 또는 next/image(`fill`). 3:2 자리를 꽉 채운다. */
  media?: React.ReactNode;
  /** 넘기면 닫기 버튼이 생긴다. 닫힘 상태는 앱이 갖는다. */
  onClose?: () => void;
  /** 자리 잡기. 내용이 없어도 자리를 차지하고, 내용이 있어도 그 높이 아래로 줄지 않는다. 기본 false */
  reserve?: boolean;
  /** reserve 가 잡아 둘 본문 줄 수. 기본 2 */
  reserveLines?: 1 | 2;
  /** 제목을 제목 요소(h2~h6)로 그린다. 기본은 `<p>` 다. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  labels?: Partial<PromoBannerLabels>;
  /** 배치용(폭 · 바깥 여백). 가장 바깥 요소에 붙는다. */
  className?: string;
};

const BOX = "@container grid w-full";
// 여백을 바깥이 아니라 칸에 준다 — 컨테이너 조건(@md)이 띠의 폭 그대로를 재게.
const CELL = "col-start-1 row-start-1 min-w-0 p-3";
const MAIN = "flex min-w-0 flex-col gap-2 @md:flex-row @md:items-center @md:gap-3";

/** 제목 한 줄 + 본문 lines 줄 + 동작(sm) 하나의 높이. 본체와 같은 class 라 밀도 · 터치 · 폭을 함께 따른다. */
function Sizer({ lines }: { lines: 1 | 2 }) {
  return (
    <div
      aria-hidden="true"
      data-slot="promo-banner-sizer"
      className={cn(CELL, MAIN, "pointer-events-none invisible select-none")}
    >
      <div className="flex min-w-0 flex-1 flex-col text-sm">
        <span>&nbsp;</span>
        <span>&nbsp;</span>
        {lines === 2 ? <span>&nbsp;</span> : null}
      </div>
      <span className="ui-control block h-control-sm" />
    </div>
  );
}

export function PromoBanner({
  kind,
  title,
  description,
  action,
  media,
  onClose,
  reserve = false,
  reserveLines = 2,
  headingLevel,
  labels,
  className,
}: PromoBannerProps) {
  const id = useId();
  const badgeId = `${id}-badge`;
  const titleId = `${id}-title`;
  const hasContent = typeof title === "string" && title.trim() !== "";

  if (!hasContent) {
    if (!reserve) return null;
    return (
      <div
        aria-hidden="true"
        data-slot="promo-banner"
        data-state="reserved"
        className={cn(BOX, className)}
      >
        <Sizer lines={reserveLines} />
      </div>
    );
  }

  const badgeLabel = pickLabel(kind === "ad" ? labels?.ad : labels?.notice, DEFAULT_LABELS[kind]);

  return (
    <Card
      render={<section aria-labelledby={`${badgeId} ${titleId}`} />}
      data-slot="promo-banner"
      data-state="filled"
      data-kind={kind}
      className={cn(BOX, "ui-forced-surface gap-0 rounded-lg p-0", className)}
    >
      {reserve ? <Sizer lines={reserveLines} /> : null}
      <div
        data-slot="promo-banner-body"
        className={cn(CELL, "flex items-start gap-3 self-center @md:items-center")}
      >
        {media ? (
          <div
            data-slot="promo-banner-media"
            className="relative aspect-3/2 w-15 shrink-0 overflow-hidden rounded-sm bg-muted [&_img]:absolute [&_img]:inset-0 [&_img]:size-full [&_img]:object-cover"
          >
            {media}
          </div>
        ) : null}
        <div data-slot="promo-banner-main" className={cn(MAIN, "flex-1")}>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex min-w-0 items-start gap-2">
              <Badge id={badgeId} variant={kind === "ad" ? "outline" : "secondary"}>
                {badgeLabel}
              </Badge>
              {createElement(
                headingLevel ? `h${headingLevel}` : "p",
                {
                  id: titleId,
                  "data-slot": "promo-banner-title",
                  className: "min-w-0 text-sm font-semibold wrap-break-word",
                },
                title,
              )}
            </div>
            {description ? (
              <p data-slot="promo-banner-description" className="text-sm wrap-break-word text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          {action ? (
            <div data-slot="promo-banner-action" className="flex max-w-full shrink-0 *:max-w-full">
              {action}
            </div>
          ) : null}
        </div>
        {onClose ? (
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            aria-label={pickLabel(labels?.close, DEFAULT_LABELS.close)}
            onClick={onClose}
          >
            <XIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
