import { describe, expect, it } from "vitest";
import { compareReports } from "../../examples/tauri-vite/parity/assertions.mjs";

const report = (attrs = {}) => ({
  reducedMotion: "no-preference",
  viewport: { width: 1280, height: 800 },
  specimens: [{
    name: "button.tsx / 기본",
    components: ["button"],
    slots: [{ tag: "button", hasBox: true, gap: "8px", color: [0, 0, 0, 255], padding: "4px", ...attrs }],
  }],
});

describe("웹과 Tauri 동등성 판정", () => {
  it("양쪽에서 함께 빠진 새 컴포넌트와 한쪽만 없는 표본을 모두 잡는다", () => {
    expect(() => compareReports(["button", "input"], report(), report())).toThrow("표본 누락 [input]");
    const native = report();
    native.specimens.push({ ...native.specimens[0], name: "button.tsx / 선택" });
    expect(() => compareReports(["button"], report(), native)).toThrow("표본·상태 불일치");
  });

  it("전체 목록이 같아도 표본별로 다른 컴포넌트를 가리키면 실패한다", () => {
    const web = report();
    web.specimens.push({ ...web.specimens[0], name: "input.tsx", components: ["input"] });
    const native = structuredClone(web);
    native.specimens[0].components = ["input"];
    native.specimens[1].components = ["button"];
    expect(() => compareReports(["button", "input"], web, native)).toThrow("표본별 컴포넌트 불일치");
  });

  it("다른 요소 수와 중복 상태를 거부한다", () => {
    const native = report();
    native.specimens[0].slots = [];
    expect(() => compareReports(["button"], report(), native)).toThrow("요소 수");
    native.specimens.push(native.specimens[0]);
    expect(() => compareReports(["button"], report(), native)).toThrow("중복");
  });

  it("동작 줄이기 설정이 다르거나 양쪽에서 누락되면 실패한다", () => {
    const native = { ...report(), reducedMotion: "reduce" };
    expect(compareReports(["button"], native, native)).toBe(1);
    expect(() => compareReports(["button"], report(), native)).toThrow("동작 줄이기 설정 불일치");
    const missing = { ...report(), reducedMotion: undefined };
    expect(() => compareReports(["button"], missing, missing)).toThrow("동작 줄이기 설정 누락");
  });

  it.each([{ label: "선택" }, { value: "other" }, { selected: false }])(
    "배치되지 않은 option의 문구, 값, 선택 상태도 비교한다 (%o)", (change) => {
      const option = { tag: "option", hasBox: false, gap: null, label: "첫째", value: "one", selected: true };
      expect(() => compareReports(["button"], report(option), report({ ...option, ...change })))
        .toThrow(Object.keys(change)[0]);
    },
  );

  it.each([
    { hasBox: false }, { gap: "normal" },
    { padding: "5px" }, { color: [0, 0, 1, 255] }, { "aria-pressed": "true" }, { role: "tab" },
  ])("표본과 달라진 속성을 오류에 표시한다 (%o)", (change) => {
    expect(() => compareReports(["button"], report(), report(change))).toThrow(
      new RegExp(`button.tsx / 기본.*${Object.keys(change)[0]}`),
    );
  });

  it("반투명 색 합성의 채널당 1단계 반올림만 허용한다", () => {
    const withAlpha = (red: number, alpha = 8) => report({ background: [red, 0, 0, alpha] });
    expect(compareReports(["button"], withAlpha(255), withAlpha(223))).toBe(1);
    expect(() => compareReports(["button"], withAlpha(255), withAlpha(191))).toThrow("background");
    expect(() => compareReports(["button"], withAlpha(255), withAlpha(255, 9))).toThrow("background");
  });
});
