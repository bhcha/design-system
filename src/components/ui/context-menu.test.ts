import { describe, expect, it } from "vitest";
import { contextMenuRequestFromKey } from "./context-menu";

/**
 * context-menu.tsx 의 키 판정 — Shift+F10 · ContextMenu 키만 메뉴 요청이 되고,
 * 좌표는 포커스된 대상 사각형의 중심이다. DOM 없이 getBoundingClientRect 만 가진 가짜 대상을 쓴다.
 */

const rect = { left: 100, top: 40, width: 200, height: 80 };
const target = {
  getBoundingClientRect: () => ({ ...rect, right: 300, bottom: 120, x: 100, y: 40 }),
} as unknown as EventTarget;

describe("contextMenuRequestFromKey", () => {
  it("ContextMenu 키는 대상 중심 좌표의 키보드 요청이다", () => {
    const request = contextMenuRequestFromKey({ key: "ContextMenu", shiftKey: false, target });
    expect(request).toEqual({ point: { x: 200, y: 80 }, source: "keyboard", target });
  });

  it("Shift+F10 도 같은 요청이다", () => {
    const request = contextMenuRequestFromKey({ key: "F10", shiftKey: true, target });
    expect(request).toEqual({ point: { x: 200, y: 80 }, source: "keyboard", target });
  });

  it("F10 단독 · Enter · Shift+F9 는 요청이 아니다", () => {
    expect(contextMenuRequestFromKey({ key: "F10", shiftKey: false, target })).toBeNull();
    expect(contextMenuRequestFromKey({ key: "Enter", shiftKey: false, target })).toBeNull();
    expect(contextMenuRequestFromKey({ key: "F9", shiftKey: true, target })).toBeNull();
  });

  it("대상이 없거나 사각형을 갖지 않으면 null 이다", () => {
    expect(contextMenuRequestFromKey({ key: "ContextMenu", shiftKey: false, target: null })).toBeNull();
    expect(
      contextMenuRequestFromKey({ key: "F10", shiftKey: true, target: {} as EventTarget }),
    ).toBeNull();
  });
});
