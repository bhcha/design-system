import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * SidePanel — 우측 상세 패널
 *
 * shadcn 기반
 *   패널 면은 shadcn `Card`(CardHeader · CardTitle · CardAction · CardContent)다.
 *   <aside> 가 위치(고정 레일)와 랜드마크를 맡고, 그 안을 Card 가 전고로 채운다.
 *   Card 의 떠 있는 카드 모양(곡률 · ring · 위아래 패딩)은 레일에 맞게 덮는다 —
 *   레일은 화면 가장자리에 붙는 면이라 곡률이 없고 경계는 aside 의 좌측 1px 선이다.
 *   닫기는 shadcn Button `variant="secondary" size="icon-sm"`(32px) 한 벌이다.
 *   `closeHref` 는 같은 변형의 ButtonLink(<a>), `onClose` 는 Button(<button>) —
 *   두 분기가 buttonVariants 를 공유하므로 hover·크기가 갈라질 수 없다.
 *   Sheet 는 쓰지 않는다 — Sheet 는 모달(포커스 가둠·배경 가림)이고 이 패널은 아니다.
 *
 * 근거: ADS 사이드 패널 해부도(고정 폭 · 헤더에 overline + 제목 + 닫기 · 스크롤되는 본문)
 * + 작업 도구(이슈 트래커)의 항목 상세 패널 패턴. 시각 값은 전부
 * design.md 토큰 — 그림자 대신 1px 테두리와 표면 색으로 분리한다.
 *
 * 모달이 아니다
 *   이 패널은 본문 옆에 나란히 서서 목록과 함께 보인다. 배경을 가리지도, 포커스를
 *   가두지도 않는다. 포커스를 가둬야 하는 흐름에는 Dialog 를 쓴다.
 *
 * 해부도
 *   <aside> 앞에 형제로 투명 스페이서(<div aria-hidden>)가 있다 — lg 이상에서 패널의 자리를 지킨다.
 *   <aside>
 *   ┌ Card ──────────────────────────────────────┐
 *   │ CardHeader                                 │
 *   │  [overline]  CardAction [headerActions…] ✕ │
 *   │  CardTitle(h2) — 글 또는 요소              │
 *   ├────────────────────────────────────────────┤
 *   │ CardContent — 스크롤(scroll) · 채움(fill)  │
 *   └────────────────────────────────────────────┘
 *   떠 있는 변형(floating)은 <aside> 가 네 변 테두리 · 곡률을 갖고 안의 Card 를 잘라 낸다.
 *
 * 닫기는 헤더 우상단에 **항상** 있다 (작업 도구 계열)
 *   선택이 URL 에 있는 이 앱에서 닫기는 이동이므로 `closeHref`(링크)가 기본이고,
 *   클라이언트 상태로 여닫는 자리만 `onClose` 를 쓴다.
 *
 * 전고 고정 레일이다 (작업 도구 계열)
 *   lg 이상에서 `fixed`(top=상단 띠, bottom=0)로 붙이고, 흐름에서 빠진 자리는
 *   투명 스페이서가 지킨다. sticky 로는 패널 하단이 스크롤 전 화면 밖으로 잘린다.
 *   폭은 320px, 2xl(1280px) 이상에서는 384px.
 *
 * 떠 있는 변형 (variant="floating")
 *   레일과 같은 폭 · 같은 고정 배치에서 화면 오른쪽 · 바닥 · 위쪽으로 12px(--spacing × 3)
 *   물러난 면이다. 네 변 1px 테두리(level 1 hairline)와 컨테이너 곡률 12px(적용 차이 11)을
 *   갖고, 그림자는 없다(적용 차이 16 — 그림자는 메뉴 · Popover · Tooltip · 모달의 것이다).
 *   aside 에 overflow-hidden 을 준다 — 안의 Card 는 rounded-none 이라 이것이 없으면
 *   둥근 모서리 밖으로 사각 면이 나온다.
 *   topOffset — nav(기본): 상단 띠(global-nav 56px) 아래부터. none: 상단 띠가 없는 셸,
 *   화면 위에서부터. 두 변형 모두에 듣는다. 60px 띠(GlobalNav layout="docs")는 다루지 않는다.
 *   lg 미만에서는 두 변형 모두 흐름 안에 전폭으로 내려온다. 떠 있는 변형은 네 변 테두리와
 *   곡률을 그대로 가진 카드 모양이 된다.
 *
 * 자리 지킴 (spacer)
 *   padded(기본)는 패널을 둔 행의 바깥에 오른쪽 패딩 24px(p-6)이 있다고 보고 그만큼 뺀다(AppShell 의 본문).
 *   flush 는 행이 패딩 없이 화면 오른쪽 끝까지 찰 때 쓴다 — 패널이 차지한 폭을 다 비워 옆 영역의
 *   오른쪽 끝이 패널의 왼쪽 선에 닿는다. 틈이 필요하면 행에 gap 을 준다. 두 변형 모두에 듣는다.
 *   none 은 자리 지킴이를 그리지 않는다 — 패널이 본문 위에 겹쳐 뜬다(캔버스처럼 뒤가 넓은 화면).
 *
 * 머리 동작 (headerActions)
 *   닫기 왼쪽에 놓는 아이콘 버튼 한두 개의 자리다. DOM 순서도 동작 → 닫기라 Tab 이
 *   동작에 먼저 닿는다. 권장 모양은 Button variant="ghost" size="icon-sm" + 아이콘(aria-hidden).
 *
 * 제목 (title · titleOverflow)
 *   제목은 글이나 요소(메뉴 버튼 등)를 받는다. titleOverflow="wrap"(기본)은 긴 제목의 줄을
 *   바꾸고, "truncate" 는 한 줄에 두고 넘치면 말줄임한다. CSS 로만 줄이므로 전체 글이 DOM 에 남는다.
 *   제목이 메뉴 버튼이면 truncate 를 쓰고 버튼 안의 글을 <span className="truncate"> 로 감싼다 —
 *   버튼은 제목 폭으로 묶이고 글만 줄어 화살표가 남는다. wrap 의 긴 버튼은 머리 동작을 덮는다.
 *   호출부가 지킬 것 두 가지:
 *   - 제목 버튼에 다른 뜻의 aria-label 을 주지 않는다. 버튼의 이름이 곧 패널의 이름이 된다.
 *   - 제목 버튼을 음수 여백으로 당기지 않는다. 4px 를 넘으면 배경과 포커스 표시가 잘린다.
 *
 * 채움 본문 (bodyLayout="fill")
 *   본문이 헤더 아래 남은 높이를 채우는 flex 열이 되고 스스로는 스크롤하지 않는다.
 *   스크롤할 자식(예: ScrollArea)에 min-h-0 flex-1 을 주면 그 자식만 스크롤하고 나머지 자식
 *   (예: 입력기)은 바닥 패딩 위에 붙는다. 패딩 p-4 는 남긴다 — 스크롤 자식의 포커스
 *   표시가 패널 가장자리에서 잘리지 않는다. 높이가 정해진 패널(lg 이상의 고정 배치)에서만
 *   채운다. lg 미만에서 높이가 필요하면 호출부가 className 으로 준다.
 *
 * 앱 톤 (design.md 적용 차이 22)
 *   떠 있는 변형만 달라진다. 폭 332px, 오른쪽 · 아래 16px, 높이는 720px 와 쓸 수 있는 높이 가운데 작은 쪽이고
 *   바닥에 붙는다. 곡률 rounded-panel, 그림자 --shadow-dialog, 머리는 아래 선 없이 최소 44px 다.
 *
 * 토큰
 *   폭 w-80(320px) · 2xl w-96(384px) · 배경 --color-background
 *   좌측 테두리 --color-border · 헤더 하단 --color-border · 패딩 p-4(Card 간격 단위)
 *   층위 20 — globals.css 의 "층위(z-index) 사다리" 중 **본문 위 크롬**. 상단 global-nav(56px) 아래 top-14 부터.
 *   overline --text-xs + uppercase + --color-charcoal · 제목 --text-base + font-semibold
 *   닫기 Button secondary/icon-sm — --color-secondary 면 · hover --color-accent · press scale 0.95
 *   떠 있는 변형 — 여백 --spacing × 3(right-3 · bottom-3) · 곡률 --radius-container ·
 *   네 변 테두리 --color-border · 위 top-17(띠 14 + 여백 3) / topOffset="none" 은 top-3.
 *   레일의 topOffset="none" 은 top-0. 층위는 두 변형 모두 20.
 *   스페이서 폭 — 레일 w-74 · 2xl w-90, 떠 있는 변형 w-77 · 2xl w-93(레일 + 여백 12px).
 *     spacer="flush" 는 레일 w-80 · 2xl w-96, 떠 있는 변형 w-83 · 2xl w-99(24px 을 빼지 않는다).
 *   머리 동작 간격 gap-1 · 채움 본문 gap-4 p-4(Card 간격 단위)
 *   제목 truncate — 자르는 경계를 --spacing-focus-clearance 만큼 넓힌다(글의 위치는 그대로다).
 *
 * 상태
 *   열림 / 닫힘(호출부가 렌더링 여부로 제어) · 닫기 hover / focus-visible / press
 *   variant rail(기본) / floating · topOffset nav(기본) / none ·
 *   bodyLayout scroll(기본) / fill · titleOverflow wrap(기본) / truncate · 머리 동작 있음 / 없음 ·
 *   spacer padded(기본) / flush / none
 *
 * 키보드·ARIA
 *   <aside aria-labelledby=제목id>. 닫기는 아이콘만 있으므로 aria-label(closeLabel)을 단다.
 *   패널이 열릴 때 포커스를 옮기지 않는다 — 목록 탐색의 흐름을 끊지 않기 위해서다.
 *   Tab 순서는 머리 동작(왼쪽부터) → 닫기 → 본문이다. 머리 동작은 아이콘만 있으므로
 *   호출부가 버튼마다 aria-label 을 준다 — ReactNode 자리라 컴포넌트가 강제하지 못한다.
 *   제목을 줄여도 패널의 이름은 전체 제목이다. 제목이 버튼이면 Tab 순서는
 *   제목 → 머리 동작 → 닫기 → 본문이다.
 *   스페이서는 aria-hidden 이고 내용이 없다. spacer 는 Tab 순서와 패널의 이름을 바꾸지 않는다.
 *   fill 에서 스크롤 영역의 키보드 접근은 스크롤하는 자식(ScrollArea 의 뷰포트)이 맡는다.
 *
 * 수용 기준
 *   - closeHref 나 onClose 를 주면 헤더 우상단에 ✕ 이 있고 접근 가능한 이름이 closeLabel 이다.
 *   - lg 이상에서 페이지 스크롤과 무관하게 상단 띠 아래~화면 바닥에 항상 온전히 보인다.
 *   - 긴 본문에서 패널(CardContent)만 스크롤한다.
 *   - 좁은 폭(850px 미만)에서는 본문 아래로 내려온다.
 *   - variant · topOffset · headerActions · bodyLayout · titleOverflow · spacer 를 주지 않으면 DOM 이 이전과 같다.
 *   - 떠 있는 변형은 lg 이상에서 화면 오른쪽 · 바닥에서 12px, 위에서 12px(none) 또는
 *     띠 아래 12px(nav) 안쪽에 놓이고 네 변 1px 테두리 · 12px 곡률이다. 그림자가 없다.
 *   - 머리 동작은 닫기 왼쪽에 있고 Tab 이 닫기보다 먼저 닿는다.
 *   - fill 에서 본문은 스크롤하지 않고, 높이가 정해진 패널에서 마지막 자식이 바닥 패딩
 *     위에 붙는다. lg 미만에서는 높이가 내용만큼이다.
 *   - title 에 요소를 넘길 수 있고 h2 안에 그려진다. aside 에 title 속성은 없다.
 *   - truncate 에서 긴 제목은 한 줄이고 말줄임된다. 패널의 이름은 전체 제목이다.
 *   - truncate 에서 머리 동작과 닫기의 위치는 제목의 길이 · 종류와 무관하게 같다.
 *   - truncate 에서 메뉴 버튼 제목은 제목 자리 안에 있고 포커스 표시가 잘리지 않는다.
 *   - spacer 를 주지 않으면 "padded" 와 같고, 스페이서의 폭이 두 변형 모두 이전과 같다.
 *   - 화면 오른쪽 끝까지 차는 행에서 flush 를 주면 lg 이상에서 옆 영역의 오른쪽 끝과 패널의
 *     왼쪽 끝이 같다. 두 변형, 기본 · compact 밀도 모두 그렇다.
 *   - none 은 스페이서 요소가 없다.
 *   - lg 미만에서는 flush 도 스페이서가 없고 패널이 영역 아래에 전폭으로 놓인다.
 */
export type SidePanelProps = Omit<React.ComponentProps<"aside">, "title"> & {
  /** 제목 id — aria-labelledby 대상. */
  id: string;
  overline?: React.ReactNode;
  /** 패널 제목. 글이나 요소(메뉴 버튼 등)를 받는다. 패널의 접근 가능한 이름이 된다. */
  title: React.ReactNode;
  /**
   * wrap — 긴 제목이 줄을 바꾼다(기본). truncate — 한 줄에 두고 넘치면 말줄임한다. 접근 가능한 이름은 전체 제목이다.
   * 제목이 버튼이면 truncate 를 쓰고, 버튼 안의 글을 <span className="truncate"> 로 감싼다.
   */
  titleOverflow?: "wrap" | "truncate";
  /** 닫기 링크 주소 — 선택 파라미터를 지운 주소를 준다. 서버 컴포넌트용 기본형. */
  closeHref?: string;
  /** 클라이언트 상태로 여닫는 자리의 닫기 콜백. closeHref 와 함께 주지 않는다. */
  onClose?: () => void;
  closeLabel?: string;
  /** rail — 화면 가장자리에 붙는 전고 레일(기본). floating — 사방 여백 · 컨테이너 곡률 · 1px 테두리의 떠 있는 면. */
  variant?: "rail" | "floating";
  /** nav — 상단 띠(global-nav 56px) 아래부터(기본). none — 상단 띠가 없는 셸: 화면 위에서부터. */
  topOffset?: "nav" | "none";
  /** 닫기 왼쪽에 놓는 동작 — 아이콘 버튼 한두 개. 버튼마다 aria-label 을 준다. */
  headerActions?: React.ReactNode;
  /** scroll — 본문 전체가 스크롤한다(기본). fill — 본문이 남은 높이를 채우는 flex 열이 되고 스크롤은 자식이 맡는다. */
  bodyLayout?: "scroll" | "fill";
  /**
   * 흐름에서 빠진 패널의 자리를 지키는 폭(lg 이상).
   * padded — 패널을 둔 행의 바깥에 오른쪽 패딩 24px(p-6)이 있다. 그만큼 뺀다(기본).
   * flush — 행이 패딩 없이 화면 오른쪽 끝까지 찬다. 패널이 차지한 폭을 다 비운다.
   * none — 자리를 지키지 않는다. 패널이 본문 위에 겹쳐 뜬다.
   */
  spacer?: "padded" | "flush" | "none";
};

/** 닫기 버튼 — 두 분기가 같은 shadcn 변형을 쓴다. press 축소만 덧붙인다. */
const CLOSE_VARIANT = { variant: "secondary", size: "icon-sm" } as const;
const CLOSE_EXTRA = {
  rail: "active:scale-95",
  floating:
    "active:scale-95 tone-app:not-hover:bg-transparent tone-app:not-hover:text-muted-foreground",
} as const;

/** 변형마다 클래스를 통째로 고른다 — 레일의 클래스 목록은 이전과 같은 토큰 · 같은 순서다. */
const SPACER = {
  rail: {
    padded: "hidden shrink-0 lg:block lg:w-74 2xl:w-90",
    flush: "hidden shrink-0 lg:block lg:w-80 2xl:w-96",
  },
  floating: {
    padded: "hidden shrink-0 lg:block lg:w-77 2xl:w-93 tone-app:lg:w-81",
    flush: "hidden shrink-0 lg:block lg:w-83 2xl:w-99 tone-app:lg:w-87",
  },
} as const;
const SURFACE = {
  rail: [
    "flex w-full shrink-0 flex-col border-t border-border bg-background",
    "lg:fixed lg:right-0 lg:bottom-0 lg:z-20 lg:w-80 lg:border-t-0 lg:border-l",
    "2xl:w-96",
  ],
  floating: [
    "flex w-full shrink-0 flex-col overflow-hidden rounded-container border border-border bg-background",
    "lg:fixed lg:right-3 lg:bottom-3 lg:z-20 lg:w-80",
    "2xl:w-96",
    "tone-app:rounded-panel tone-app:lg:right-4 tone-app:lg:bottom-4 tone-app:lg:w-83 tone-app:lg:shadow-[var(--shadow-dialog)]",
  ],
} as const;
const TOP = {
  rail: { nav: "lg:top-14", none: "lg:top-0" },
  // 앱 톤은 바닥에 붙이고 높이를 정한다 — 180 = 720px, 8 = 위아래 16px 씩, 22 = 거기에 상단 띠 56px.
  floating: {
    nav: "lg:top-17 tone-app:lg:top-auto tone-app:lg:h-[min(calc(var(--spacing)*180),calc(100dvh-var(--spacing)*22))]",
    none: "lg:top-3 tone-app:lg:top-auto tone-app:lg:h-[min(calc(var(--spacing)*180),calc(100dvh-var(--spacing)*8))]",
  },
} as const;
const BODY = {
  scroll: "min-h-0 flex-1 overflow-y-auto p-4",
  fill: "flex min-h-0 flex-1 flex-col gap-4 p-4",
} as const;
/** wrap 의 클래스 목록은 이전과 같은 토큰 · 같은 순서다. */
const TITLE = {
  wrap: "text-base font-semibold break-words text-foreground",
  truncate:
    "-m-focus-clearance truncate p-focus-clearance text-base font-semibold text-foreground *:max-w-full",
} as const;

export function SidePanel({
  className,
  id,
  overline,
  title,
  titleOverflow = "wrap",
  closeHref,
  onClose,
  closeLabel = "패널 닫기",
  variant = "rail",
  topOffset = "nav",
  headerActions,
  bodyLayout = "scroll",
  spacer = "padded",
  children,
  ...props
}: SidePanelProps) {
  const titleId = `${id}-title`;
  const floating = variant === "floating";
  const close = closeHref ? (
    <ButtonLink
      href={closeHref}
      aria-label={closeLabel}
      {...CLOSE_VARIANT}
      className={CLOSE_EXTRA[variant]}
    >
      <span aria-hidden="true" className="text-base">
        ✕
      </span>
    </ButtonLink>
  ) : onClose ? (
    <Button
      aria-label={closeLabel}
      onClick={onClose}
      {...CLOSE_VARIANT}
      className={CLOSE_EXTRA[variant]}
    >
      <span aria-hidden="true" className="text-base">
        ✕
      </span>
    </Button>
  ) : null;
  // 머리가 한 줄이면 동작을 그 줄의 가운데에 둔다. overline 이 있으면 두 줄에 걸친 채로 둔다.
  const actionTone = floating ? cn("tone-app:self-center", overline ? undefined : "tone-app:row-end-2") : undefined;
  return (
    <>
      {/* fixed 는 흐름에서 빠진다 — 목록이 패널 밑으로 흐르지 않게 자리를 지킨다.
          폭은 패널 폭 − 본문 우측 패딩 24px(296 · 360). 본문 패딩이 패널 아래 깔리는
          몫을 빼야 목록과 패널 사이가 본문 리듬과 같은 24px 이 된다 — 패널 폭
          그대로 두면 갭이 48px 로 벌어지고, 1441px 에서 패널이 384px 로
          커지는 순간 목록 컨테이너가 736px 아래로 떨어져 뷰포트를 넓혔는데 열이
          접히는 6px 역전 구간(1441~1446)이 생겼다.
          떠 있는 변형은 같은 식에 여백 12px 을 더한다(308 · 372).
          spacer="flush" 는 본문 패딩이 없는 행이라 24px 을 빼지 않는다. */}
      {spacer === "none" ? null : <div aria-hidden="true" className={SPACER[variant][spacer]} />}

      <aside
        aria-labelledby={titleId}
        className={cn(
          ...SURFACE[variant],
          TOP[variant][topOffset],
          className,
        )}
        {...props}
      >
        <Card className="min-h-0 flex-1 gap-0 rounded-none bg-transparent py-0 text-base ring-0">
          <CardHeader
            className={cn(
              "gap-x-2 gap-y-0.5 border-b border-border py-4",
              floating &&
                "tone-app:min-h-11 tone-app:content-center tone-app:items-center tone-app:border-b-0 tone-app:pt-2 tone-app:pr-2 tone-app:pb-1 tone-app:pl-4",
            )}
          >
            {overline ? (
              <p className="text-xs font-medium text-charcoal uppercase">
                {overline}
              </p>
            ) : null}
            <CardTitle className="min-w-0">
              <h2
                id={titleId}
                className={cn(TITLE[titleOverflow], floating && "tone-app:font-medium")}
              >
                {title}
              </h2>
            </CardTitle>

            {headerActions ? (
              <CardAction className={cn("flex items-center gap-1", actionTone)}>
                {headerActions}
                {close}
              </CardAction>
            ) : close ? (
              <CardAction className={actionTone}>{close}</CardAction>
            ) : null}
          </CardHeader>

          <CardContent className={cn(BODY[bodyLayout], floating && "tone-app:px-2.75 tone-app:pt-1 tone-app:pb-1.5")}>
            {children}
          </CardContent>
        </Card>
      </aside>
    </>
  );
}
