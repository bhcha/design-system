import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * WindowTitlebar — 데스크톱 창 상단 띠
 *
 * 기본 제목 표시줄을 숨긴 Tauri 창에서 macOS 창 버튼 자리를 비우고, 창을 끄는 영역이 된다.
 * `<div>` 하나이고 훅이 없다. `SidebarHeader` 안과 본문 위 양쪽에 놓는다.
 *
 * 해부도
 *   ┌──────────────┬──────────────────────────────┐
 *   │ 창 버튼 자리 │ 자식(도구 · 제목 · 배지)     │
 *   └──────────────┴──────────────────────────────┘
 *   창 버튼 자리는 왼쪽 여백이다. 버튼은 OS 가 그린다.
 *
 * 토큰
 *   높이 --control-sm(32px, 최소) · 창 버튼 자리 --control-lg × 2(80px) · 자리가 없을 때 pl-2
 *   간격 gap-1 · 오른쪽 여백 pr-2 · 글자 --text-sm · 배경 없음(놓인 면이 비친다)
 *   OS 창 버튼은 밀도에 따라 줄지 않으므로 높이와 자리를 spacing 배수로 적지 않는다.
 *   왼쪽 여백의 전이는 --duration-medium · linear — 사이드바가 여닫히는 동안 도구가 창 버튼 밑을 지나지 않게 사이드바와 같다.
 *
 * 상태
 *   - controlsInset true(기본): 왼쪽에 창 버튼 자리를 비운다.
 *   - controlsInset false: 비우지 않는다 — 브라우저 · 전체 화면 · 펼친 사이드바 옆의 본문.
 *   - SidebarHeader 안: 머리의 안쪽 여백을 상쇄해 사이드바의 모서리에서 시작한다.
 *   - collapsible="icon" 으로 접힌 사이드바 안: 창 버튼만으로 자리가 없어 자식을 숨긴다.
 *   끌기는 Tauri 2.11 이상이고 `core:window:allow-start-dragging` 권한이 있을 때만 듣는다.
 *
 * 키보드·ARIA
 *   - 역할과 이름이 없고 Tab 정지점이 아니다. 끌기는 포인터 전용이다.
 *   - 자식은 네이티브 버튼 · 링크를 쓴다. 누를 수 있는 요소 위에서는 창이 끌리지 않는다.
 *   - `onClick` 만 단 `div` 위에서는 창이 끌린다. 그런 자식은 `data-tauri-drag-region="false"` 로 감싼다.
 *   - 안에는 24px 버튼(`size="icon-xs"`)을 쓴다. 위아래 4px 이 남아 포커스 표시가 잘리지 않는다.
 *
 * 수용 기준
 *   - `data-tauri-drag-region="deep"` 이 있고, 호출부가 다른 값을 넘겨도 바뀌지 않는다.
 *   - 높이 32px. 첫 내용이 왼쪽에서 80px, `controlsInset={false}` 면 8px 뒤에 시작한다. compact 에서도 32px · 80px 이다.
 *   - `SidebarHeader` 안에서 사이드바의 왼쪽 위 모서리에서 시작한다.
 *   - 사이드바를 접고 펼치는 동안에도 본문 띠의 내용이 창 왼쪽에서 80px 안으로 들어가지 않는다.
 *   - 안의 버튼이 마우스와 Enter 로 한 번씩 눌리고, 포커스 표시가 띠를 벗어나지 않는다.
 *   - Tab 정지점이 아니고 역할이 없다. axe 위반이 없다.
 *   - `collapsible="icon"` 으로 접으면 머리 띠의 자식이 보이지 않는다.
 */
export type WindowTitlebarProps = React.ComponentProps<"div"> & {
  /** 왼쪽에 macOS 창 버튼 자리를 비운다. 기본 true. 브라우저 · 전체 화면에서는 false. */
  controlsInset?: boolean;
};

export function WindowTitlebar({ controlsInset = true, className, ...props }: WindowTitlebarProps) {
  return (
    <div
      {...props}
      data-slot="window-titlebar"
      data-controls-inset={controlsInset}
      data-tauri-drag-region="deep"
      className={cn(
        "flex min-h-control-sm min-w-0 shrink-0 items-center gap-1 pr-2 text-sm select-none",
        "transition-[padding-left] duration-medium ease-linear",
        controlsInset ? "pl-[calc(var(--control-lg)*2)]" : "pl-2",
        "in-data-[slot=sidebar-header]:-mx-2 in-data-[slot=sidebar-header]:-mt-2",
        "group-data-[collapsible=icon]:[&>*]:hidden",
        className,
      )}
    />
  );
}
