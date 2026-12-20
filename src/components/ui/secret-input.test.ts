import { describe, expect, it } from "vitest";
import { secretInputIntent, secretInputStateText } from "./secret-input";

// 기대값은 모두 손으로 적은 글자다 — 피검사 함수로 계산하지 않는다.

describe("secretInputIntent", () => {
  it("Enter(insertLineBreak · insertParagraph)는 지나간다", () => {
    expect(secretInputIntent("insertLineBreak")).toBe("pass");
    expect(secretInputIntent("insertParagraph")).toBe("pass");
  });

  it("delete 로 시작하는 것은 모두 통째로 비운다", () => {
    for (const inputType of [
      "deleteContentBackward",
      "deleteContentForward",
      "deleteWordBackward",
      "deleteSoftLineBackward",
      "deleteByCut",
      "deleteByDrag",
    ]) {
      expect(secretInputIntent(inputType), inputType).toBe("clear");
    }
  });

  it("타자 · 끌어다 놓기 · 자동 고침 · 조합 · 되돌리기 · 브라우저 붙여넣기는 막는다", () => {
    for (const inputType of [
      "insertText",
      "insertReplacementText",
      "insertFromDrop",
      "insertFromYank",
      "insertTranspose",
      "insertCompositionText",
      "insertFromComposition",
      "insertFromPaste",
      "historyUndo",
      "historyRedo",
      "formatBold",
    ]) {
      expect(secretInputIntent(inputType), inputType).toBe("block");
    }
  });

  it("빈 문자열과 모르는 값도 막는다(허용 목록 방식)", () => {
    expect(secretInputIntent("")).toBe("block");
    expect(secretInputIntent("somethingNew")).toBe("block");
  });
});

describe("secretInputStateText", () => {
  const ko = { filled: "붙여넣음", lengthUnit: "자" };

  it("길이가 0 이하면 빈 줄이다", () => {
    expect(secretInputStateText(0, ko)).toBe("");
    expect(secretInputStateText(-1, ko)).toBe("");
  });

  it("길이를 글자 수로 적는다", () => {
    expect(secretInputStateText(16, ko)).toBe("붙여넣음 · 16자");
    expect(secretInputStateText(1, ko)).toBe("붙여넣음 · 1자");
  });

  it("글자를 바꿀 수 있다", () => {
    expect(secretInputStateText(7, { filled: "pasted", lengthUnit: " chars" })).toBe("pasted · 7 chars");
  });
});
