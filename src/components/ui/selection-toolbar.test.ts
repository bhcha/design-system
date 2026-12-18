import { describe, expect, it } from "vitest";
import { fitSelectionToolbarCommands, placeSelectionToolbar } from "./selection-toolbar";

const boundary = { width: 600, height: 400 };
const size = { width: 200, height: 40 };

function place(anchor: { x: number; y: number; width: number; height: number }, side?: "top" | "bottom") {
  return placeSelectionToolbar({ anchor, boundary, size, side });
}

describe("placeSelectionToolbar", () => {
  it("가운데 대상 — 위 가운데에 놓는다", () => {
    expect(place({ x: 200, y: 150, width: 100, height: 80 })).toEqual({ x: 150, y: 102, side: "top" });
  });

  it("위가 좁으면 아래로 뒤집는다", () => {
    const anchor = { x: 200, y: 40, width: 100, height: 80 };
    expect(place(anchor)).toEqual({ x: 150, y: anchor.y + anchor.height + 8, side: "bottom" });
  });

  it("위 · 아래 다 좁으면 먼저 고른 쪽의 안쪽 가장자리에 붙인다", () => {
    expect(place({ x: 200, y: 10, width: 100, height: 380 })).toEqual({ x: 150, y: 8, side: "top" });
  });

  it("bottom 우선에 아래가 좁으면 위로 간다", () => {
    const anchor = { x: 200, y: 300, width: 100, height: 80 };
    expect(place(anchor, "bottom")).toEqual({ x: 150, y: 300 - 8 - 40, side: "top" });
  });

  it("bottom 우선이고 아래에 자리가 있으면 아래다", () => {
    const anchor = { x: 200, y: 150, width: 100, height: 80 };
    expect(place(anchor, "bottom")).toEqual({ x: 150, y: 238, side: "bottom" });
  });

  it("가로는 작업 영역 안으로 민다", () => {
    expect(place({ x: 0, y: 150, width: 40, height: 40 })?.x).toBe(8);
    expect(place({ x: 560, y: 150, width: 40, height: 40 })?.x).toBe(600 - 8 - 200);
  });

  it("도구 모음이 작업 영역보다 넓으면 왼쪽 안쪽 가장자리에 붙인다", () => {
    const placed = placeSelectionToolbar({
      anchor: { x: 200, y: 150, width: 100, height: 80 },
      boundary,
      size: { width: 700, height: 40 },
    });
    expect(placed?.x).toBe(8);
  });

  it("대상이 작업 영역 밖이면 null, 한 픽셀이라도 겹치면 값을 돌려준다", () => {
    expect(place({ x: 700, y: 150, width: 100, height: 80 })).toBeNull();
    expect(place({ x: 200, y: -200, width: 100, height: 100 })).toBeNull();
    expect(place({ x: 200, y: -100, width: 100, height: 100 })).toBeNull();
    expect(place({ x: 599, y: 150, width: 100, height: 80 })).not.toBeNull();
    expect(place({ x: 200, y: -99, width: 100, height: 100 })).not.toBeNull();
  });

  it("반올림하지 않는다", () => {
    expect(place({ x: 200.5, y: 150, width: 101, height: 80 })?.x).toBe(151);
    expect(place({ x: 200.25, y: 150, width: 100, height: 80 })?.x).toBe(150.25);
  });
});

describe("fitSelectionToolbarCommands", () => {
  const base = { gap: 4, more: 80, forceMore: false };

  it("전부 들어가면 더 보기 없이 전부 남긴다 — 폭이 정확히 같아도 들어간 것이다", () => {
    // 100 + 100 + 60 + 4 × 2 = 268
    expect(fitSelectionToolbarCommands({ ...base, bar: [100, 100], pinned: [60], available: 268 })).toEqual({
      bar: 2,
      pinned: true,
    });
  });

  it("forceMore 면 넉넉해도 더 보기 폭을 넣어 계산한다", () => {
    expect(
      fitSelectionToolbarCommands({ ...base, forceMore: true, bar: [100, 100], pinned: [60], available: 1000 }),
    ).toEqual({ bar: 2, pinned: true });
    // 100 + 100 + 80 + 60 + 4 × 3 = 352 — 351 이면 bar 하나를 접는다.
    expect(
      fitSelectionToolbarCommands({ ...base, forceMore: true, bar: [100, 100], pinned: [60], available: 351 }),
    ).toEqual({ bar: 1, pinned: true });
  });

  it("좁혀 가면 bar 가 뒤에서부터 줄고 pinned 는 bar 0 까지 남는다", () => {
    const fit = (available: number) =>
      fitSelectionToolbarCommands({ ...base, bar: [100, 100, 100], pinned: [60], available });
    expect(fit(372)).toEqual({ bar: 3, pinned: true }); // 300 + 60 + 12
    expect(fit(371)).toEqual({ bar: 2, pinned: true }); // 200 + 80 + 60 + 12 = 352
    expect(fit(352)).toEqual({ bar: 2, pinned: true });
    expect(fit(351)).toEqual({ bar: 1, pinned: true }); // 100 + 80 + 60 + 8 = 248
    expect(fit(248)).toEqual({ bar: 1, pinned: true });
    expect(fit(247)).toEqual({ bar: 0, pinned: true }); // 80 + 60 + 4 = 144
    expect(fit(144)).toEqual({ bar: 0, pinned: true });
  });

  it("더 보기 + pinned 도 안 들어가면 더 보기만 남긴다", () => {
    expect(fitSelectionToolbarCommands({ ...base, bar: [100], pinned: [60], available: 143 })).toEqual({
      bar: 0,
      pinned: false,
    });
    expect(fitSelectionToolbarCommands({ ...base, bar: [100], pinned: [60], available: 10 })).toEqual({
      bar: 0,
      pinned: false,
    });
  });

  it("bar 가 비어 있는 경우", () => {
    expect(fitSelectionToolbarCommands({ ...base, bar: [], pinned: [60], available: 60 })).toEqual({
      bar: 0,
      pinned: true,
    });
    expect(fitSelectionToolbarCommands({ ...base, bar: [], pinned: [60], available: 59 })).toEqual({
      bar: 0,
      pinned: false,
    });
  });

  it("pinned 가 비어 있는 경우", () => {
    expect(fitSelectionToolbarCommands({ ...base, bar: [100, 100], pinned: [], available: 204 })).toEqual({
      bar: 2,
      pinned: true,
    });
    // 100 + 80 + 4 = 184
    expect(fitSelectionToolbarCommands({ ...base, bar: [100, 100], pinned: [], available: 203 })).toEqual({
      bar: 1,
      pinned: true,
    });
    expect(fitSelectionToolbarCommands({ ...base, bar: [100, 100], pinned: [], available: 80 })).toEqual({
      bar: 0,
      pinned: true,
    });
  });
});
