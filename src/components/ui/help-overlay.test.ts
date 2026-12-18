import { describe, expect, it } from "vitest";
import {
  clipHelpRect,
  placeHelpBadges,
  placeHelpPanel,
  type HelpOverlayBadge,
  type HelpOverlayRect,
} from "./help-overlay";

describe("clipHelpRect", () => {
  const rect = { x: 10, y: 20, width: 100, height: 50 };

  it("자르는 사각형이 없으면 그대로다", () => {
    expect(clipHelpRect(rect, [])).toEqual(rect);
  });

  it("한 사각형과 부분 교차하면 교차 사각형, 둘이면 연속 교차다", () => {
    expect(clipHelpRect(rect, [{ x: 50, y: 0, width: 200, height: 40 }])).toEqual({
      x: 50,
      y: 20,
      width: 60,
      height: 20,
    });
    expect(
      clipHelpRect(rect, [
        { x: 50, y: 0, width: 200, height: 40 },
        { x: 0, y: 30, width: 80, height: 100 },
      ]),
    ).toEqual({ x: 50, y: 30, width: 30, height: 10 });
  });

  it("완전히 벗어나거나 0.5px 만 남으면 null, 정확히 1px 남으면 사각형이다", () => {
    expect(clipHelpRect(rect, [{ x: 500, y: 500, width: 10, height: 10 }])).toBeNull();
    expect(clipHelpRect(rect, [{ x: 109.5, y: 0, width: 100, height: 100 }])).toBeNull();
    expect(clipHelpRect(rect, [{ x: 109, y: 0, width: 100, height: 100 }])).toEqual({
      x: 109,
      y: 20,
      width: 1,
      height: 50,
    });
  });
});

describe("placeHelpPanel", () => {
  const viewport = { width: 1280, height: 900 };
  const size = { width: 320, height: 260 };
  const margin = 16;

  /** 테스트 쪽에서 같은 식으로 다시 계산한 여섯 후보의 비용. */
  function costs(targets: readonly HelpOverlayRect[]) {
    const clampTo = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));
    const xs = {
      center: (viewport.width - size.width) / 2,
      end: viewport.width - margin - size.width,
      start: margin,
    };
    const ys = { top: margin, bottom: viewport.height - margin - size.height };
    const points = [
      ["bottom", xs.center, ys.bottom],
      ["bottom-end", xs.end, ys.bottom],
      ["bottom-start", xs.start, ys.bottom],
      ["top-end", xs.end, ys.top],
      ["top-start", xs.start, ys.top],
      ["top", xs.center, ys.top],
    ] as const;
    return points.map(([placement, rx, ry]) => {
      const x = clampTo(rx, margin, viewport.width - margin - size.width);
      const y = clampTo(ry, margin, viewport.height - margin - size.height);
      let cost = 0;
      for (const t of targets) {
        const w = Math.min(x + size.width, t.x + t.width) - Math.max(x, t.x);
        const h = Math.min(y + size.height, t.y + t.height) - Math.max(y, t.y);
        if (w > 0 && h > 0) cost += (w * h) / (t.width * t.height);
      }
      return { placement, cost };
    });
  }

  it("대상이 없으면 아래 가운데다", () => {
    expect(placeHelpPanel({ targets: [], viewport, size })).toEqual({ x: 480, y: 624, placement: "bottom" });
  });

  it("예제의 세 사각형에서는 여섯 후보 중 비용이 가장 작은(같으면 앞선) 후보를 고른다", () => {
    const targets = [
      { x: 0, y: 56, width: 240, height: 844 },
      { x: 264, y: 176, width: 608, height: 572 },
      { x: 896, y: 56, width: 384, height: 844 },
    ];
    const all = costs(targets);
    const min = Math.min(...all.map((c) => c.cost));
    const placed = placeHelpPanel({ targets, viewport, size });
    expect(placed.placement).toBe(all.find((c) => c.cost === min)!.placement);
  });

  it("아래 가운데의 작은 대상은 가리지 않는 첫 후보(오른쪽 아래)로 피한다", () => {
    const targets = [{ x: 600, y: 700, width: 40, height: 40 }];
    expect(placeHelpPanel({ targets, viewport, size })).toEqual({ x: 944, y: 624, placement: "bottom-end" });
  });

  it("비용이 같으면 순서가 앞선 후보이고, 패널이 뷰포트보다 크면 좌표가 margin 이다", () => {
    // 화면 전체를 덮는 대상 — 모든 후보의 비용이 같다.
    const full = [{ x: 0, y: 0, width: 1280, height: 900 }];
    expect(placeHelpPanel({ targets: full, viewport, size }).placement).toBe("bottom");
    expect(
      placeHelpPanel({ targets: [], viewport: { width: 200, height: 100 }, size }),
    ).toEqual({ x: 16, y: 16, placement: "bottom" });
  });
});

describe("placeHelpBadges", () => {
  const viewport = { width: 1000, height: 800 };
  const size = { width: 24, height: 24 };

  function overlaps(a: HelpOverlayBadge, b: HelpOverlayBadge, gap = 4) {
    return Math.abs(a.x - b.x) < size.width + gap && Math.abs(a.y - b.y) < size.height + gap;
  }

  function row(count: number, stride: number, side: number, x0 = 100, y0 = 100) {
    return Array.from({ length: count }, (_, i) => ({
      id: `t${i}`,
      rect: { x: x0 + i * stride, y: y0, width: side, height: side },
    }));
  }

  it("대상 하나는 왼쪽 위 모서리에 붙는다", () => {
    const [badge] = placeHelpBadges({
      targets: [{ id: "a", rect: { x: 200, y: 300, width: 80, height: 40 } }],
      viewport,
      size,
    });
    expect(badge).toEqual({
      id: "a",
      x: 200,
      y: 300,
      anchor: "top-left",
      shift: 0,
      leaderTo: null,
      forced: false,
    });
  });

  it("뷰포트 왼쪽 위 모서리의 대상은 중심이 (16, 16) 으로 가둬진다", () => {
    const [badge] = placeHelpBadges({
      targets: [{ id: "a", rect: { x: 0, y: 0, width: 80, height: 40 } }],
      viewport,
      size,
    });
    expect(badge).toMatchObject({ x: 16, y: 16, anchor: "top-left", shift: 0 });
  });

  it("40px 간격으로 나란한 32px 대상 셋은 모두 왼쪽 위다", () => {
    const badges = placeHelpBadges({ targets: row(3, 40, 32), viewport, size });
    expect(badges.map((b) => b.anchor)).toEqual(["top-left", "top-left", "top-left"]);
    expect(badges.map((b) => b.shift)).toEqual([0, 0, 0]);
  });

  it("26px 간격으로 나란한 24px 대상 셋 — 둘째는 오른쪽 위, 셋째는 위로 한 칸 밀리고 이음선이 왼쪽 위에 닿는다", () => {
    const targets = row(3, 26, 24);
    const [first, second, third] = placeHelpBadges({ targets, viewport, size });
    expect(first).toMatchObject({ anchor: "top-left", shift: 0 });
    expect(second).toMatchObject({ anchor: "top-right", shift: 0 });
    expect(third).toMatchObject({ anchor: "top-left", shift: 1, forced: false });
    expect(third.y).toBe(targets[2].rect.y - 28);
    expect(third.x).toBe(targets[2].rect.x);
    expect(third.leaderTo).toEqual({ x: targets[2].rect.x, y: targets[2].rect.y });
  });

  it("2행 × 7열의 촘촘한 열넷이 모두 놓이고 서로 겹치지 않으며 뷰포트 안에 있다", () => {
    const targets = Array.from({ length: 14 }, (_, i) => ({
      id: `t${i}`,
      rect: { x: 100 + (i % 7) * 26, y: 100 + Math.floor(i / 7) * 26, width: 24, height: 24 },
    }));
    const badges = placeHelpBadges({ targets, viewport, size });
    expect(badges).toHaveLength(14);
    expect(badges.filter((b) => b.forced)).toHaveLength(0);
    for (let i = 0; i < badges.length; i += 1) {
      for (let j = i + 1; j < badges.length; j += 1) {
        expect(overlaps(badges[i], badges[j]), `${i} · ${j}`).toBe(false);
      }
      const b = badges[i];
      expect(b.x - 12).toBeGreaterThanOrEqual(4);
      expect(b.y - 12).toBeGreaterThanOrEqual(4);
      expect(b.x + 12).toBeLessThanOrEqual(viewport.width - 4);
      expect(b.y + 12).toBeLessThanOrEqual(viewport.height - 4);
    }
  });

  it("장애물이 첫 자리를 덮으면 다음 자리로 간다", () => {
    const [badge] = placeHelpBadges({
      targets: [{ id: "a", rect: { x: 200, y: 300, width: 80, height: 40 } }],
      viewport,
      size,
      obstacles: [{ x: 150, y: 250, width: 60, height: 60 }],
    });
    expect(badge.anchor).toBe("top-right");
  });

  it("품는 대상은 서로를 막지 않고, 품지 않는 이웃 대상의 안쪽 자리는 건너뛴다", () => {
    // 큰 캔버스 안의 작은 컷 — 컷의 왼쪽 위는 캔버스 안쪽이지만 그대로 쓴다.
    const nested = placeHelpBadges({
      targets: [
        { id: "canvas", rect: { x: 100, y: 100, width: 400, height: 300 } },
        { id: "cut", rect: { x: 200, y: 200, width: 60, height: 40 } },
      ],
      viewport,
      size,
    });
    expect(nested[1]).toMatchObject({ anchor: "top-left", x: 200, y: 200 });

    // 첫 대상의 왼쪽 위가 겹쳐 놓인 이웃(품지 않음)의 안쪽이면 건너뛴다.
    const neighbour = placeHelpBadges({
      targets: [
        { id: "a", rect: { x: 200, y: 200, width: 100, height: 100 } },
        { id: "b", rect: { x: 150, y: 150, width: 100, height: 100 } },
      ],
      viewport,
      size,
    });
    expect(neighbour[0].anchor).toBe("top-right");
  });

  it("사방이 막힌 대상은 첫 자리에 강제로 놓인다", () => {
    const [badge] = placeHelpBadges({
      targets: [{ id: "a", rect: { x: 200, y: 300, width: 80, height: 40 } }],
      viewport,
      size,
      maxShift: 0,
      obstacles: [{ x: 150, y: 250, width: 200, height: 150 }],
    });
    expect(badge).toEqual({
      id: "a",
      x: 200,
      y: 300,
      anchor: "top-left",
      shift: 0,
      leaderTo: null,
      forced: true,
    });
  });

  it("같은 입력이면 결과가 같고, 길이 · 순서가 입력과 같다", () => {
    const input = { targets: row(5, 26, 24), viewport, size };
    const a = placeHelpBadges(input);
    const b = placeHelpBadges(input);
    expect(a).toEqual(b);
    expect(a.map((badge) => badge.id)).toEqual(input.targets.map((t) => t.id));
  });
});
