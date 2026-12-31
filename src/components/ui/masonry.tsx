"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Masonry — 길이가 다른 카드를 가장 짧은 열부터 채우는 그리드
 *
 * 해부도
 *   너비를 읽는 바깥 칸 > 그리드 > 항목별 칸 > 호출부가 준 카드
 * 토큰
 *   reading 폭부터 3열, 그 아래 1열. 가로와 세로 간격 모두 gap-4.
 * 상태
 *   측정 전에는 일반 그리드다. 컨테이너 너비와 각 항목 높이가 바뀌면 다시 배치한다.
 * 키보드·ARIA
 *   항목을 옮겨 붙이지 않는다. 문서 순서 · Tab 순서 · 기존 포커스를 유지한다.
 *   목록을 바꾸는 호출부는 각 자식에 고유하고 안정된 key를 준다.
 * 수용 기준
 *   - 열 높이가 같으면 읽기 방향의 앞쪽부터 채운다.
 *   - 그림이 로드되거나 카드를 펼쳐도 다음 카드와 겹치지 않는다.
 *   - 측정 API가 없는 환경에서도 모든 항목이 보인다.
 */

function masonryLayout(heights: number[], columns: number, gap: number) {
  const ends = Array.from({ length: columns }, () => 0);
  const positions = heights.map((height) => {
    const top = Math.min(...ends);
    const index = ends.indexOf(top);
    ends[index] = top + height + gap;
    return { gridColumn: index + 1, gridRow: 1, top };
  });
  return { positions, height: Math.max(...ends, gap) - gap };
}

export function Masonry({
  children,
  className,
  ...props
}: React.ComponentProps<"div"> & { children: React.ReactNode }) {
  const grid = React.useRef<HTMLDivElement>(null);
  const [layout, setLayout] = React.useState<ReturnType<typeof masonryLayout>>();

  React.useLayoutEffect(() => {
    const root = grid.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const cells = Array.from(root.children);
    // 열 번호를 직접 설정한 직후에는 gridTemplateColumns에 암시적 열도 섞인다.
    // 실제 분기 수는 컨테이너 쿼리에서 정한 값을 읽는다.
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(root);
      const columns = Number(style.getPropertyValue("--masonry-columns"));
      if (columns < 2 || !Number.isInteger(columns)) {
        setLayout(undefined);
        return;
      }
      const heights = cells.map((cell) => cell.getBoundingClientRect().height);
      setLayout(masonryLayout(heights, columns, parseFloat(style.rowGap)));
    });
    observer.observe(root);
    for (const cell of cells) observer.observe(cell);
    return () => observer.disconnect();
  }, [children]);

  return (
    <div data-slot="masonry" className={cn("@container/masonry", className)} {...props}>
      <div
        ref={grid}
        data-slot="masonry-grid"
        className="grid grid-cols-[repeat(var(--masonry-columns),minmax(0,1fr))] items-start gap-4 [--masonry-columns:1] @reading/masonry:[--masonry-columns:3]"
        style={{ height: layout?.height }}
      >
        {React.Children.map(React.Children.toArray(children), (child, index) => (
          <div
            data-slot="masonry-item"
            className="relative min-w-0"
            style={layout?.positions[index]}
          >
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
