import { describe, expect, it } from "vitest";
import {
  guidedTourStepText,
  maskGuidedTour,
  placeGuidedTour,
  type GuidedTourLabels,
  type GuidedTourRect,
  type GuidedTourSide,
} from "./guided-tour";

const viewport = { width: 1000, height: 800 };

function area(rect: GuidedTourRect) {
  return rect.width * rect.height;
}

describe("maskGuidedTour", () => {
  it("가운데 대상 — 구멍은 대상 + 8px, 띠 넷과 구멍이 뷰포트를 정확히 덮는다", () => {
    const { hole, panels } = maskGuidedTour({
      target: { x: 200, y: 300, width: 100, height: 40 },
      viewport,
      padding: 8,
    });
    expect(hole).toEqual({ x: 192, y: 292, width: 116, height: 56 });
    expect(panels.top).toEqual({ x: 0, y: 0, width: 1000, height: 292 });
    expect(panels.bottom).toEqual({ x: 0, y: 348, width: 1000, height: 452 });
    expect(panels.left).toEqual({ x: 0, y: 292, width: 192, height: 56 });
    expect(panels.right).toEqual({ x: 308, y: 292, width: 692, height: 56 });
    const sum = area(panels.top) + area(panels.right) + area(panels.bottom) + area(panels.left) + area(hole!);
    expect(sum).toBe(viewport.width * viewport.height);
  });

  it("소수 좌표 — 구멍 경계는 정수다(왼쪽 · 위 내림, 오른쪽 · 아래 올림)", () => {
    const { hole } = maskGuidedTour({
      target: { x: 200.4, y: 300.6, width: 100.2, height: 40.3 },
      viewport,
    });
    expect(hole).toEqual({ x: 192, y: 292, width: 117, height: 57 });
  });

  it("뷰포트 가장자리에 걸친 대상 — 구멍 왼쪽은 0, 왼쪽 띠 폭은 0", () => {
    const { hole, panels } = maskGuidedTour({
      target: { x: -20, y: 300, width: 100, height: 40 },
      viewport,
    });
    expect(hole?.x).toBe(0);
    expect(panels.left.width).toBe(0);
    expect(hole?.width).toBe(88);
  });

  it("뷰포트 밖 대상 · 대상 없음 — 구멍이 없고 위 띠가 뷰포트 전체다", () => {
    for (const target of [{ x: 1200, y: 300, width: 100, height: 40 }, null]) {
      const { hole, panels } = maskGuidedTour({ target, viewport });
      expect(hole).toBeNull();
      expect(panels.top).toEqual({ x: 0, y: 0, width: 1000, height: 800 });
      for (const edge of ["right", "bottom", "left"] as const) {
        expect(area(panels[edge])).toBe(0);
      }
    }
  });
});

describe("placeGuidedTour", () => {
  const size = { width: 288, height: 200 };

  function place(target: GuidedTourRect | null, side?: GuidedTourSide) {
    return placeGuidedTour({ target, viewport, size, side });
  }

  it("오른쪽에 자리가 있으면 오른쪽, 대상 위 끝에 맞춘다", () => {
    expect(place({ x: 100, y: 100, width: 200, height: 100 })).toEqual({ x: 312, y: 100, side: "right" });
  });

  it("오른쪽이 좁으면 왼쪽", () => {
    expect(place({ x: 600, y: 100, width: 200, height: 100 })).toEqual({
      x: 600 - 12 - 288,
      y: 100,
      side: "left",
    });
  });

  it("좌우가 다 좁으면 아래, 아래도 좁으면 위", () => {
    expect(place({ x: 250, y: 100, width: 500, height: 100 })).toEqual({ x: 250, y: 212, side: "bottom" });
    expect(place({ x: 250, y: 500, width: 500, height: 200 })).toEqual({
      x: 250,
      y: 500 - 12 - 200,
      side: "top",
    });
  });

  it("bottom 우선이면 bottom → top → right → left 순서다", () => {
    expect(place({ x: 100, y: 100, width: 200, height: 100 }, "bottom").side).toBe("bottom");
    expect(place({ x: 100, y: 500, width: 200, height: 200 }, "bottom").side).toBe("top");
    expect(place({ x: 100, y: 100, width: 200, height: 600 }, "bottom").side).toBe("right");
    expect(place({ x: 600, y: 100, width: 200, height: 600 }, "bottom").side).toBe("left");
  });

  it("넷 다 모자란 큰 대상 — 여유 − 필요가 가장 큰 쪽이고 좌표는 뷰포트 안이다", () => {
    // 여유 − 필요: right 1000-950-8-300 = -258, left 40-8-300 = -268, bottom 800-770-8-212 = -190, top 30-8-212 = -190
    const placed = place({ x: 40, y: 30, width: 910, height: 740 });
    expect(placed.side).toBe("bottom");
    expect(placed.x).toBeGreaterThanOrEqual(8);
    expect(placed.y).toBeGreaterThanOrEqual(8);
    expect(placed.x + size.width).toBeLessThanOrEqual(viewport.width - 8);
    expect(placed.y + size.height).toBeLessThanOrEqual(viewport.height - 8);
  });

  it("아래로 넘치면 vh − 8 − h, 위로 넘치면 8, 카드가 뷰포트보다 크면 8 에 가둔다", () => {
    expect(place({ x: 100, y: 700, width: 100, height: 40 }).y).toBe(800 - 8 - 200);
    expect(place({ x: 100, y: -50, width: 100, height: 40 }).y).toBe(8);
    const big = placeGuidedTour({
      target: { x: 100, y: 100, width: 50, height: 50 },
      viewport: { width: 200, height: 150 },
      size,
    });
    expect([big.x, big.y]).toEqual([8, 8]);
  });

  it("대상이 없으면 가운데", () => {
    expect(place(null)).toEqual({ x: (1000 - 288) / 2, y: (800 - 200) / 2, side: "center" });
  });
});

describe("guidedTourStepText", () => {
  const labels: GuidedTourLabels = {
    previous: "이전",
    next: "다음",
    finish: "완료",
    skip: "건너뛰기",
    progress: (c, t) => `${c} / ${t}`,
    progressSr: (c, t) => `${t}단계 중 ${c}단계`,
    todo: "할 일",
    done: "완료",
    missingTarget: "안내할 대상이 지금 화면에 없습니다.",
  };

  it("설명 단계", () => {
    expect(
      guidedTourStepText({ id: "a", title: "스토리보드", description: "컷이 순서대로 놓여 있습니다." }, 0, 3, labels),
    ).toBe("3단계 중 1단계. 스토리보드. 컷이 순서대로 놓여 있습니다.");
  });

  it("직접 해보는 단계 — 미완료와 완료", () => {
    const step = {
      id: "b",
      kind: "action" as const,
      title: "컷을 선택해 보세요",
      description: "컷 하나를 누릅니다.",
      task: "원하는 컷 하나 선택",
      completedText: "컷을 선택했습니다",
    };
    expect(guidedTourStepText({ ...step, completed: false }, 1, 3, labels)).toBe(
      "3단계 중 2단계. 컷을 선택해 보세요. 컷 하나를 누릅니다. 할 일: 원하는 컷 하나 선택",
    );
    expect(guidedTourStepText({ ...step, completed: true }, 1, 3, labels)).toBe(
      "3단계 중 2단계. 컷을 선택해 보세요. 컷 하나를 누릅니다. 완료: 컷을 선택했습니다",
    );
  });
});
