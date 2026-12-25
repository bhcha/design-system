import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: ["control", "control-xs", "control-sm", "control-md", "control-lg", "control-touch", "control-icon", "control-icon-sm", "focus-clearance"],
      radius: ["control", "container", "inner", "menu-item", "search"],
      shadow: ["popover", "dialog"],
    },
    classGroups: {
      duration: [{ duration: ["fast", "medium", "exit"] }],
      ease: [{ ease: ["standard", "exit"] }],
    },
  },
});

/**
 * shadcn/ui 표준 클래스 결합 함수.
 *
 * 토큰 이름이 shadcn 규약(text-sm · bg-primary …)과 Tailwind 기본 타입 스케일을 그대로
 * 따른다. 역할별 크기·곡률·그림자·모션 이름도 등록해 뒤의 variant가 정확히 덮어쓴다.
 * design.md 고유 색(charcoal · mute · on-dark …)은 tailwind-merge 가 색으로 취급한다.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
