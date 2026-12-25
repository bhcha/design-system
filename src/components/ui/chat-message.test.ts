import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ChatMessageList,
  ChatToolCall,
  chatStatusAnnouncement,
  chatToolAnnouncement,
  chatToolDisplay,
  type ChatToolDecision,
  type ChatToolDisplay,
  type ChatToolState,
} from "./chat-message";

const statusLabels = { streamingAnnounce: "응답 생성 중", completeAnnounce: "응답 완료" };

describe("chatStatusAnnouncement", () => {
  const speaker = "어시스턴트";

  it("생성 중이 되면 생성 시작을 알린다 — 처음 그릴 때도, 완료에서 돌아올 때도", () => {
    expect(chatStatusAnnouncement({ speaker, previous: null, next: "streaming", labels: statusLabels })).toBe(
      "어시스턴트 응답 생성 중",
    );
    expect(
      chatStatusAnnouncement({ speaker, previous: "complete", next: "streaming", labels: statusLabels }),
    ).toBe("어시스턴트 응답 생성 중");
  });

  it("생성 중에서 완료가 되면 완료를 알린다", () => {
    expect(
      chatStatusAnnouncement({ speaker, previous: "streaming", next: "complete", labels: statusLabels }),
    ).toBe("어시스턴트 응답 완료");
  });

  it("처음부터 완료 · 완료 유지 · 생성 중 유지(토큰이 붙는 동안)는 알리지 않는다", () => {
    expect(chatStatusAnnouncement({ speaker, previous: null, next: "complete", labels: statusLabels })).toBeNull();
    expect(
      chatStatusAnnouncement({ speaker, previous: "complete", next: "complete", labels: statusLabels }),
    ).toBeNull();
    expect(
      chatStatusAnnouncement({ speaker, previous: "streaming", next: "streaming", labels: statusLabels }),
    ).toBeNull();
  });

  it("글자를 바꾸면 문장이 바뀐다", () => {
    expect(
      chatStatusAnnouncement({
        speaker,
        previous: null,
        next: "streaming",
        labels: { ...statusLabels, streamingAnnounce: "writing" },
      }),
    ).toBe("어시스턴트 writing");
  });
});

describe("chatToolDisplay", () => {
  // 손으로 적은 표 — 행은 state, 열은 decided(null · approve · deny).
  const table: [ChatToolState, ChatToolDisplay, ChatToolDisplay, ChatToolDisplay][] = [
    ["approval", "approval", "approved", "denied"],
    ["running", "running", "running", "running"],
    ["result", "result", "result", "result"],
    ["error", "error", "error", "error"],
    ["denied", "denied", "denied", "denied"],
  ];
  const decisions: (ChatToolDecision | null)[] = [null, "approve", "deny"];

  it("열다섯 칸이 표와 같다", () => {
    expect(table).toHaveLength(5);
    for (const [state, ...expected] of table) {
      decisions.forEach((decided, index) => {
        expect(chatToolDisplay(state, decided), `${state} × ${decided}`).toBe(expected[index]);
      });
    }
  });
});

describe("chatToolAnnouncement", () => {
  const name = "delete_file";
  const labels = { approvalAnnounce: "도구 승인 요청" };

  it("승인 대기가 나타나면 한 번 알린다", () => {
    expect(chatToolAnnouncement({ name, previous: null, next: "approval", labels })).toBe(
      "도구 승인 요청 delete_file",
    );
    expect(chatToolAnnouncement({ name, previous: "running", next: "approval", labels })).toBe(
      "도구 승인 요청 delete_file",
    );
  });

  it("승인 대기 유지 · 결정 · 결과 · 오류는 이 함수가 알리지 않는다", () => {
    const silent: [ChatToolDisplay | null, ChatToolDisplay][] = [
      ["approval", "approval"],
      ["approval", "approved"],
      ["approval", "denied"],
      [null, "result"],
      ["running", "error"],
    ];
    for (const [previous, next] of silent) {
      expect(chatToolAnnouncement({ name, previous, next, labels }), `${previous} → ${next}`).toBeNull();
    }
  });
});

describe("chatStatusAnnouncement — 중단됨(stopped)", () => {
  const speaker = "어시스턴트";

  it("생성 중에서 중단되면 중단을 알린다 — 글자를 주지 않으면 기본 글자", () => {
    expect(chatStatusAnnouncement({ speaker, previous: "streaming", next: "stopped", labels: statusLabels })).toBe(
      "어시스턴트 응답 중단됨",
    );
    expect(
      chatStatusAnnouncement({
        speaker,
        previous: "streaming",
        next: "stopped",
        labels: { ...statusLabels, stoppedAnnounce: "halted" },
      }),
    ).toBe("어시스턴트 halted");
  });

  it("처음부터 중단 · 완료에서 중단 · 중단 유지 · 중단에서 완료는 알리지 않는다", () => {
    expect(chatStatusAnnouncement({ speaker, previous: null, next: "stopped", labels: statusLabels })).toBeNull();
    expect(
      chatStatusAnnouncement({ speaker, previous: "complete", next: "stopped", labels: statusLabels }),
    ).toBeNull();
    expect(
      chatStatusAnnouncement({ speaker, previous: "stopped", next: "stopped", labels: statusLabels }),
    ).toBeNull();
    expect(
      chatStatusAnnouncement({ speaker, previous: "stopped", next: "complete", labels: statusLabels }),
    ).toBeNull();
  });

  it("중단에서 다시 생성하면 생성 시작을 알린다", () => {
    expect(
      chatStatusAnnouncement({ speaker, previous: "stopped", next: "streaming", labels: statusLabels }),
    ).toBe("어시스턴트 응답 생성 중");
  });
});

describe("ChatToolCall — 계속 허용(onApproveAlways)", () => {
  type ToolProps = ComponentProps<typeof ChatToolCall>;

  function buttons(props: Partial<ToolProps>, labels?: ComponentProps<typeof ChatMessageList>["labels"]) {
    const html = renderToStaticMarkup(
      createElement(
        ChatMessageList,
        { label: "대화", labels },
        createElement(ChatToolCall, { name: "read_file", state: "approval", ...props }),
      ),
    );
    return [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((match) => match[1].replaceAll(/<[^>]*>/g, ""));
  }

  it("결정 타입은 두 값 그대로이고, 두 값만 받는 함수를 onDecision 에 넘길 수 있다(컴파일 검사)", () => {
    const onlyTwo: Exclude<ChatToolDecision, "approve" | "deny"> extends never ? true : false = true;
    const seen: string[] = [];
    const narrow = (decision: "approve" | "deny") => void seen.push(decision);
    const onDecision: ToolProps["onDecision"] = narrow;
    onDecision?.("approve");
    expect(onlyTwo).toBe(true);
    expect(seen).toEqual(["approve"]);
  });

  it("주지 않으면 버튼이 승인 · 거절 둘이고, 글자만 줘도 보이지 않는다", () => {
    expect(buttons({})).toEqual(["승인", "거절"]);
    expect(buttons({}, { approveAlways: "항상 허용" })).toEqual(["승인", "거절"]);
  });

  it("주면 맨 끝에 기본 글자로 보이고 labels 로 글자를 바꾼다", () => {
    const onApproveAlways = () => {};
    expect(buttons({ onApproveAlways })).toEqual(["승인", "거절", "이 대화에서 계속 허용"]);
    expect(buttons({ onApproveAlways }, { approveAlways: "항상 허용" })).toEqual(["승인", "거절", "항상 허용"]);
  });

  it("승인 대기가 아니면 버튼이 없다", () => {
    for (const state of ["running", "result", "error", "denied"] as const) {
      expect(buttons({ state, onApproveAlways: () => {} }), state).toEqual([]);
    }
  });
});
