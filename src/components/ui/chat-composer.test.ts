import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chatComposerAttachmentLabel,
  chatComposerAttachmentReason,
  chatComposerAttachmentShape,
  chatComposerButton,
  chatComposerDropAnnouncement,
  chatComposerFocusAfterRemove,
  chatComposerHasActions,
  chatComposerInvalidAnnouncement,
  chatComposerKeyAction,
  chatComposerModeAnnouncement,
  chatComposerNeedsHeightFallback,
  chatComposerPressGuard,
  chatComposerSendability,
  chatComposerSubmitPlacement,
  chatComposerWideTileRow,
} from "./chat-composer";

// 기대값은 모두 손으로 적은 글자다 — 피검사 함수로 계산하지 않는다.

describe("chatComposerSendability", () => {
  it("비활성 · 빈 값(공백만 포함) · 응답 중 · 보낼 수 있음을 앞의 것부터 가린다", () => {
    expect(chatComposerSendability({ value: "", status: "idle", disabled: false })).toBe("empty");
    expect(chatComposerSendability({ value: "  \n ", status: "idle", disabled: false })).toBe("empty");
    expect(chatComposerSendability({ value: "질문", status: "idle", disabled: false })).toBe("ok");
    expect(chatComposerSendability({ value: "질문", status: "responding", disabled: false })).toBe("responding");
    expect(chatComposerSendability({ value: "", status: "responding", disabled: false })).toBe("empty");
    expect(chatComposerSendability({ value: "질문", status: "idle", disabled: true })).toBe("disabled");
    expect(chatComposerSendability({ value: "", status: "responding", disabled: true })).toBe("disabled");
  });

  it("글 없이도 보낼 첨부가 있으면 빈 값이 막히지 않고, 응답 중과 비활성은 그대로 막는다", () => {
    for (const value of ["", "  \n "]) {
      const input = { value, hasSendableAttachments: true };
      expect(chatComposerSendability({ ...input, status: "idle", disabled: false })).toBe("ok");
      expect(chatComposerSendability({ ...input, status: "responding", disabled: false })).toBe("responding");
      expect(chatComposerSendability({ ...input, status: "idle", disabled: true })).toBe("disabled");
    }
    expect(
      chatComposerSendability({ value: "", status: "idle", disabled: false, hasSendableAttachments: false }),
    ).toBe("empty");
  });

  it("앱의 막힘은 비활성 · 빈 값 다음이고 보내는 중 · 응답 중보다 앞이다", () => {
    const blocked = { disabled: false, sendBlocked: true };
    expect(chatComposerSendability({ ...blocked, value: "질문", status: "idle" })).toBe("app-blocked");
    expect(chatComposerSendability({ ...blocked, value: "질문", status: "sending" })).toBe("app-blocked");
    expect(chatComposerSendability({ ...blocked, value: "질문", status: "responding" })).toBe("app-blocked");
    expect(chatComposerSendability({ ...blocked, value: "", status: "idle" })).toBe("empty");
    expect(chatComposerSendability({ ...blocked, value: "질문", status: "idle", disabled: true })).toBe("disabled");
    expect(
      chatComposerSendability({ ...blocked, value: "", status: "idle", hasSendableAttachments: true }),
    ).toBe("app-blocked");
    expect(chatComposerSendability({ value: "질문", status: "idle", disabled: false, sendBlocked: false })).toBe("ok");
  });

  it("보내는 중은 비활성 · 빈 값 다음에 막는다", () => {
    expect(chatComposerSendability({ value: "질문", status: "sending", disabled: false })).toBe("sending");
    expect(chatComposerSendability({ value: "", status: "sending", disabled: false })).toBe("empty");
    expect(chatComposerSendability({ value: "질문", status: "sending", disabled: true })).toBe("disabled");
    expect(
      chatComposerSendability({ value: "", status: "sending", disabled: false, hasSendableAttachments: true }),
    ).toBe("sending");
  });
});

describe("chatComposerKeyAction", () => {
  const base = {
    key: "Enter",
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    repeat: false,
    isComposing: false,
    keyCode: 13,
  };

  // [설명, 바꾼 것, sendability, 기대]
  const table: [
    string,
    Partial<typeof base>,
    "ok" | "disabled" | "empty" | "app-blocked" | "sending" | "responding",
    string,
  ][] = [
    ["맨 Enter", {}, "ok", "send"],
    ["다른 키", { key: "a" }, "ok", "pass"],
    ["조합 중", { isComposing: true }, "ok", "pass"],
    ["keyCode 229", { keyCode: 229 }, "ok", "pass"],
    ["조합 중 + 반복", { isComposing: true, repeat: true }, "ok", "pass"],
    ["Shift", { shiftKey: true }, "ok", "pass"],
    ["Shift + 반복", { shiftKey: true, repeat: true }, "ok", "pass"],
    ["Alt", { altKey: true }, "ok", "pass"],
    ["Ctrl", { ctrlKey: true }, "ok", "pass"],
    ["Meta", { metaKey: true }, "ok", "pass"],
    ["반복", { repeat: true }, "ok", "swallow"],
    ["응답 중", {}, "responding", "blocked"],
    ["응답 중 + 반복", { repeat: true }, "responding", "swallow"],
    ["빈 값", {}, "empty", "swallow"],
    ["비활성", {}, "disabled", "swallow"],
    ["응답 중 + keyCode 229", { keyCode: 229 }, "responding", "pass"],
    ["보내는 중", {}, "sending", "blocked"],
    ["보내는 중 + 반복", { repeat: true }, "sending", "swallow"],
    ["보내는 중 + keyCode 229", { keyCode: 229 }, "sending", "pass"],
    ["앱이 막음", {}, "app-blocked", "swallow"],
    ["앱이 막음 + Shift", { shiftKey: true }, "app-blocked", "pass"],
  ];

  it("스물한 줄이 표와 같다", () => {
    expect(table).toHaveLength(21);
    for (const [name, change, sendability, expected] of table) {
      expect(chatComposerKeyAction({ ...base, ...change }, sendability), name).toBe(expected);
    }
  });
});

describe("chatComposerButton", () => {
  it("응답 중이고 중지가 있으면 중지, 그 밖에는 보내기이고 보낼 수 없으면 막힌다", () => {
    expect(chatComposerButton({ status: "idle", hasStop: true, sendability: "ok" })).toEqual({
      mode: "send",
      blocked: false,
      busy: false,
    });
    expect(chatComposerButton({ status: "idle", hasStop: true, sendability: "empty" })).toEqual({
      mode: "send",
      blocked: true,
      busy: false,
    });
    expect(chatComposerButton({ status: "responding", hasStop: true, sendability: "responding" })).toEqual({
      mode: "stop",
      blocked: false,
      busy: false,
    });
    expect(chatComposerButton({ status: "responding", hasStop: true, sendability: "empty" })).toEqual({
      mode: "stop",
      blocked: false,
      busy: false,
    });
    expect(chatComposerButton({ status: "responding", hasStop: false, sendability: "responding" })).toEqual({
      mode: "send",
      blocked: true,
      busy: false,
    });
    expect(chatComposerButton({ status: "idle", hasStop: true, sendability: "disabled" })).toEqual({
      mode: "send",
      blocked: true,
      busy: false,
    });
  });

  it("보내는 중이면 값이 비거나 앱이 막아도 처리 중인 보내기이고, 중지가 되지 않는다", () => {
    const busySend = { mode: "send", blocked: true, busy: true };
    expect(chatComposerButton({ status: "sending", hasStop: false, sendability: "sending" })).toEqual(busySend);
    expect(chatComposerButton({ status: "sending", hasStop: false, sendability: "empty" })).toEqual(busySend);
    expect(chatComposerButton({ status: "sending", hasStop: false, sendability: "app-blocked" })).toEqual(busySend);
    expect(chatComposerButton({ status: "sending", hasStop: true, sendability: "sending" })).toEqual(busySend);
  });

  it("보내는 중이어도 비활성이면 처리 중이 아니다", () => {
    expect(chatComposerButton({ status: "sending", hasStop: true, sendability: "disabled" })).toEqual({
      mode: "send",
      blocked: true,
      busy: false,
    });
  });

  it("앱의 막힘은 보내기만 막고 중지는 막지 않는다", () => {
    expect(chatComposerButton({ status: "responding", hasStop: true, sendability: "app-blocked" })).toEqual({
      mode: "stop",
      blocked: false,
      busy: false,
    });
    expect(chatComposerButton({ status: "idle", hasStop: true, sendability: "app-blocked" })).toEqual({
      mode: "send",
      blocked: true,
      busy: false,
    });
  });
});

describe("chatComposerPressGuard", () => {
  it("연속 누름에서 뜻이 바뀐 바로 다음 누름만 버린다", () => {
    expect(chatComposerPressGuard(null, { mode: "send", detail: 1 })).toBe(true);
    expect(chatComposerPressGuard({ mode: "send", detail: 1 }, { mode: "stop", detail: 2 })).toBe(false);
    expect(chatComposerPressGuard({ mode: "stop", detail: 1 }, { mode: "send", detail: 2 })).toBe(false);
  });

  it("따로 누른 두 번 · 뜻이 같은 연속 누름 · 키보드(detail 0) · 바로 다음이 아닌 누름 · 직전 없음은 동작한다", () => {
    expect(chatComposerPressGuard({ mode: "send", detail: 1 }, { mode: "stop", detail: 1 })).toBe(true);
    expect(chatComposerPressGuard({ mode: "send", detail: 1 }, { mode: "send", detail: 2 })).toBe(true);
    expect(chatComposerPressGuard({ mode: "send", detail: 0 }, { mode: "stop", detail: 0 })).toBe(true);
    expect(chatComposerPressGuard({ mode: "send", detail: 1 }, { mode: "stop", detail: 3 })).toBe(true);
    expect(chatComposerPressGuard(null, { mode: "stop", detail: 2 })).toBe(true);
  });
});

describe("chatComposerModeAnnouncement", () => {
  const labels = {
    toStopAnnounce: "보내기 버튼이 중지로 바뀌었습니다",
    toSendAnnounce: "중지 버튼이 보내기로 바뀌었습니다",
  };

  it("보내기 ↔ 중지가 바뀔 때만 한 문장을 낸다", () => {
    expect(chatComposerModeAnnouncement({ previous: "send", next: "stop", labels })).toBe(
      "보내기 버튼이 중지로 바뀌었습니다",
    );
    expect(chatComposerModeAnnouncement({ previous: "stop", next: "send", labels })).toBe(
      "중지 버튼이 보내기로 바뀌었습니다",
    );
    expect(chatComposerModeAnnouncement({ previous: null, next: "send", labels })).toBeNull();
    expect(chatComposerModeAnnouncement({ previous: null, next: "stop", labels })).toBeNull();
    expect(chatComposerModeAnnouncement({ previous: "send", next: "send", labels })).toBeNull();
    expect(chatComposerModeAnnouncement({ previous: "stop", next: "stop", labels })).toBeNull();
  });

  it("글자를 바꾸면 그 글자가 나온다", () => {
    const custom = { toStopAnnounce: "now stop", toSendAnnounce: "now send" };
    expect(chatComposerModeAnnouncement({ previous: "send", next: "stop", labels: custom })).toBe("now stop");
    expect(chatComposerModeAnnouncement({ previous: "stop", next: "send", labels: custom })).toBe("now send");
  });
});

describe("chatComposerFocusAfterRemove", () => {
  it("다음 → 없으면 앞(마지막) → 목록이 비면 입력 칸", () => {
    expect(chatComposerFocusAfterRemove(1, 2)).toBe(1);
    expect(chatComposerFocusAfterRemove(2, 2)).toBe(1);
    expect(chatComposerFocusAfterRemove(0, 1)).toBe(0);
    expect(chatComposerFocusAfterRemove(0, 0)).toBe("input");
  });
});

describe("chatComposerHasActions", () => {
  it("React 가 아무것도 그리지 않는 값이면 자리가 없다", () => {
    for (const actions of [undefined, null, false, true, ""]) {
      expect(chatComposerHasActions(actions)).toBe(false);
    }
  });

  it("그릴 것이 있으면 자리가 있다", () => {
    for (const actions of ["글자", 0, createElement("button"), [createElement("button", { key: "a" })]]) {
      expect(chatComposerHasActions(actions)).toBe(true);
    }
  });
});

describe("chatComposerAttachmentReason", () => {
  const labels = { invalidAttachment: "보낼 수 없는 첨부" };

  it("invalid 가 아니면 이유 글을 줘도 null 이다", () => {
    expect(chatComposerAttachmentReason({}, labels)).toBeNull();
    expect(chatComposerAttachmentReason({ invalidReason: "너무 큽니다" }, labels)).toBeNull();
    expect(chatComposerAttachmentReason({ invalid: false, invalidReason: "너무 큽니다" }, labels)).toBeNull();
  });

  it("invalid 면 이유 글을, 없거나 공백뿐이면 기본 글자를 낸다", () => {
    expect(chatComposerAttachmentReason({ invalid: true, invalidReason: "너무 큽니다" }, labels)).toBe("너무 큽니다");
    for (const invalidReason of [undefined, "", "  \n "]) {
      expect(chatComposerAttachmentReason({ invalid: true, invalidReason }, labels)).toBe("보낼 수 없는 첨부");
    }
    expect(chatComposerAttachmentReason({ invalid: true }, { invalidAttachment: "not accepted" })).toBe("not accepted");
  });
});

describe("chatComposerInvalidAnnouncement", () => {
  const labels = { invalidAttachment: "보낼 수 없는 첨부" };
  const note = { id: "a", name: "회의록.md" };
  const big = { id: "b", name: "큰파일.zip", invalid: true, invalidReason: "20MB 를 넘어 보낼 수 없습니다" };
  const exe = { id: "c", name: "설치.exe", invalid: true };

  it("첫 렌더는 invalid 첨부가 있어도 낭독하지 않는다", () => {
    expect(chatComposerInvalidAnnouncement({ previous: null, attachments: [note, big], labels })).toBeNull();
  });

  it("새로 invalid 가 된 첨부만 이름과 이유로 읽고, 여럿이면 배열 순서로 잇는다", () => {
    const none = new Set<string>();
    expect(chatComposerInvalidAnnouncement({ previous: none, attachments: [note, big], labels })).toBe(
      "큰파일.zip 20MB 를 넘어 보낼 수 없습니다",
    );
    expect(chatComposerInvalidAnnouncement({ previous: new Set(["b"]), attachments: [big, exe], labels })).toBe(
      "설치.exe 보낼 수 없는 첨부",
    );
    expect(chatComposerInvalidAnnouncement({ previous: none, attachments: [exe, note, big], labels })).toBe(
      "설치.exe 보낼 수 없는 첨부, 큰파일.zip 20MB 를 넘어 보낼 수 없습니다",
    );
  });

  it("이미 invalid 였던 것 · 이유만 바뀐 것 · 풀린 것 · invalid 가 없는 것은 읽지 않는다", () => {
    const previous = new Set(["b"]);
    expect(chatComposerInvalidAnnouncement({ previous, attachments: [note, big], labels })).toBeNull();
    expect(
      chatComposerInvalidAnnouncement({ previous, attachments: [{ ...big, invalidReason: "다른 이유" }], labels }),
    ).toBeNull();
    expect(
      chatComposerInvalidAnnouncement({ previous, attachments: [{ ...big, invalid: false }], labels }),
    ).toBeNull();
    expect(chatComposerInvalidAnnouncement({ previous: new Set(), attachments: [note], labels })).toBeNull();
  });
});

describe("chatComposerDropAnnouncement", () => {
  const labels = { dropActiveAnnounce: "파일을 놓아 첨부할 수 있습니다" };

  it("꺼져 있다가 켜질 때만 한 문장을 낸다", () => {
    expect(chatComposerDropAnnouncement({ previous: false, next: true, labels })).toBe(
      "파일을 놓아 첨부할 수 있습니다",
    );
    expect(chatComposerDropAnnouncement({ previous: null, next: true, labels })).toBeNull();
    expect(chatComposerDropAnnouncement({ previous: null, next: false, labels })).toBeNull();
    expect(chatComposerDropAnnouncement({ previous: true, next: true, labels })).toBeNull();
    expect(chatComposerDropAnnouncement({ previous: true, next: false, labels })).toBeNull();
    expect(chatComposerDropAnnouncement({ previous: false, next: false, labels })).toBeNull();
  });

  it("글자를 바꾸면 그 글자가 나온다", () => {
    expect(
      chatComposerDropAnnouncement({ previous: false, next: true, labels: { dropActiveAnnounce: "drop here" } }),
    ).toBe("drop here");
  });
});

describe("chatComposerAttachmentShape", () => {
  const media = createElement("img", { alt: "" });

  it("mediaDisplay 가 tile 이고 그릴 그림이 있을 때만 타일이다", () => {
    expect(chatComposerAttachmentShape({ media, mediaDisplay: "tile" })).toBe("tile");
    expect(chatComposerAttachmentShape({ media })).toBe("row");
    expect(chatComposerAttachmentShape({ media, mediaDisplay: "inline" })).toBe("row");
    for (const empty of [undefined, null, false]) {
      expect(chatComposerAttachmentShape({ media: empty, mediaDisplay: "tile" })).toBe("row");
    }
  });

  it("받지 못하는 첨부는 이유 글이 들어가는 넓은 행이다", () => {
    expect(chatComposerAttachmentShape({ media, mediaDisplay: "tile", invalid: true })).toBe("row");
  });
});

describe("chatComposerWideTileRow", () => {
  const media = createElement("img", { alt: "" });
  const tile = { media, mediaDisplay: "tile" as const };

  it("타일이 셋 이상일 때만 껍데기를 넓힌다", () => {
    expect(chatComposerWideTileRow([])).toBe(false);
    expect(chatComposerWideTileRow([tile, tile])).toBe(false);
    expect(chatComposerWideTileRow([tile, tile, tile])).toBe(true);
    expect(chatComposerWideTileRow([tile, tile, tile, tile])).toBe(true);
  });

  it("넓은 행(파일 · 받지 못하는 그림 · 미리보기가 없는 그림)은 세지 않는다", () => {
    expect(
      chatComposerWideTileRow([tile, tile, { media }, { ...tile, invalid: true }, { mediaDisplay: "tile" }]),
    ).toBe(false);
    expect(chatComposerWideTileRow([tile, { media }, tile, tile])).toBe(true);
  });
});

describe("chatComposerAttachmentLabel", () => {
  it("보조 글자가 있으면 이름 뒤에 붙이고 없으면 이름만이다", () => {
    expect(chatComposerAttachmentLabel({ name: "a.png", meta: "2KB" })).toBe("a.png, 2KB");
    expect(chatComposerAttachmentLabel({ name: "a.png", meta: "" })).toBe("a.png");
    expect(chatComposerAttachmentLabel({ name: "a.png" })).toBe("a.png");
  });
});

describe("chatComposerSubmitPlacement", () => {
  it("이름 버튼은 한 줄 배치에서만 듣고, 두 줄 배치는 submitDisplay 를 무시한다", () => {
    expect(chatComposerSubmitPlacement("stacked", "icon")).toBe("stacked");
    expect(chatComposerSubmitPlacement("stacked", "label")).toBe("stacked");
    expect(chatComposerSubmitPlacement("inline", "icon")).toBe("inline-icon");
    expect(chatComposerSubmitPlacement("inline", "label")).toBe("inline-label");
  });
});

describe("chatComposerNeedsHeightFallback", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("field-sizing 이 없을 때만 재고, 있으면 재지 않는다", () => {
    vi.stubGlobal("ResizeObserver", class {});
    vi.stubGlobal("CSS", { supports: () => false });
    expect(chatComposerNeedsHeightFallback()).toBe(true);
    vi.stubGlobal("CSS", { supports: () => true });
    expect(chatComposerNeedsHeightFallback()).toBe(false);
  });

  it("CSS 가 없거나 escape 만 있는 시험용 DOM 에서는 던지지 않고 재지 않는다", () => {
    vi.stubGlobal("ResizeObserver", class {});
    vi.stubGlobal("CSS", undefined);
    expect(chatComposerNeedsHeightFallback()).toBe(false);
    vi.stubGlobal("CSS", { escape: String });
    expect(chatComposerNeedsHeightFallback()).toBe(false);
  });

  it("ResizeObserver 가 없으면 재지 않는다", () => {
    vi.stubGlobal("CSS", { supports: () => false });
    vi.stubGlobal("ResizeObserver", undefined);
    expect(chatComposerNeedsHeightFallback()).toBe(false);
  });
});
