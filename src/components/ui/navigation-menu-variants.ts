import { cva } from "class-variance-authority"

/**
 * shadcn NavigationMenu 트리거 스타일 — 서버에서도 부를 수 있도록 navigation-menu.tsx("use client")에서 분리했다.
 * 서버 컴포넌트가 next/link 에 같은 pill 모양을 입힐 때 여기서 가져온다.
 * pill(rounded-control) · h-control · hover/열림 bg-accent · 포커스 ui-focus · 비활성 text-mute.
 */
export const navigationMenuTriggerStyle = cva(
  "group/navigation-menu-trigger inline-flex h-control w-max items-center justify-center rounded-control px-4 py-1.5 text-sm font-medium transition-colors duration-fast ui-control ui-focus hover:bg-accent focus:bg-accent  disabled:pointer-events-none disabled:text-mute data-popup-open:bg-accent data-open:bg-accent"
)
