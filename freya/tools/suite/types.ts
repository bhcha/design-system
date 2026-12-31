import type { ComponentType } from "react";

// 검사에는 실제 화면에서 읽은 값만 사용한다. 이름이 다른 슬롯은 양쪽 식별자를 함께 적는다.
export type Name = string | { web: string; native: string };
export type Pixel = {
  slot: string;
  index: number;
  left: number;
  token: string | { default: string; app: string };
};
export type Check = {
  pixels?: Pixel[]; // 슬롯 왼쪽 변의 가운데에서 left만큼 떨어진 곳의 색 (배경 위에 합성)
  geometry?: Name[]; // 표본에 지정하면 모든 단계, 조작에 지정하면 직후의 대응 슬롯 개수와 위치·크기를 비교
  events?: string[]; // 해당 조작에서 앱으로 보낸 콜백 순서와 값
  texts?: string[]; // 화면의 글자·폼 값·접근성 이름 또는 값에 포함된 문자열
  rowOffsets?: { within: Name; row: Name; top: number }[]; // 영역 위쪽 경계에서 본문 행까지의 세로 거리(px)
  apart?: { left: Name; right: Name; gap: number; maxGap?: number }[];
  absent?: string[];
  ordered?: string[];
  slots?: Name[]; // data-slot과 class_name
  missing?: Name[];
  roles?: Name[]; // 소문자
  states?: {
    slot: Name;
    key: "checked" | "selected" | "expanded" | "disabled" | "pressed" | "focused" | "current";
    value: boolean;
    index?: number;
  }[];
};
export type Step = Check & {
  click?: Name; // 글자, @슬롯, #역할 중 하나
  hover?: Name;
  rightClick?: Name;
  wheel?: Name;
  deltaY?: number; // 휠 입력의 세로 이동 거리(px), 양수가 아래 방향
  index?: number;
  selectOption?: string; // 웹의 OS 선택 창은 Playwright의 selectOption으로 선택 결과만 검증
  key?: string; // Tab, Enter, Space, Escape, ArrowDown, End, a 등
};
export type Example = Check & {
  render: ComponentType;
  steps?: Step[];
  props?: Record<string, unknown>; // 기본 갤러리 입력을 바꿀 때 Freya Request로 전달
  width?: number;
  height?: number;
};
