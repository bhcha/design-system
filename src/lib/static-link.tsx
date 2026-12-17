import type * as React from "react";

/**
 * StaticLink — `next/link` 대체 모듈 (Next 가 없는 React · Vite 용)
 *
 * 컴포넌트 소스의 `import Link from "next/link"` 는 그대로 두고, 쓰는 쪽 번들러가
 * `next/link` 를 이 파일로 별칭한다. Next 앱은 이 파일을 import 하지 않는다.
 *   vite.config.ts   resolve.alias  { find: /^next\/link$/, replacement: "<src>/lib/static-link.tsx" }
 *   tsconfig.json    paths          "next/link": ["./src/lib/static-link.tsx"]
 *
 * 하는 일은 하나다. Next 전용 prop(prefetch · replace · scroll · shallow · passHref ·
 * legacyBehavior · locale · onNavigate)을 걸러 내고 나머지를 <a> 에 그대로 펼친다.
 * 클라이언트 이동은 없다 — 누르면 브라우저 기본 이동이다. ref 는 React 19 의 prop 으로 통과한다.
 * 이 파일이 주석이 아니라 import 로 시작하는 이유: shadcn CLI 가 설치하면서 맨 앞 주석을 지운다.
 */
export type StaticLinkProps = Omit<React.ComponentProps<"a">, "href"> & {
  href: string;
  prefetch?: boolean | "auto" | null;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
  passHref?: boolean;
  legacyBehavior?: boolean;
  locale?: string | false;
  onNavigate?: (event: { preventDefault: () => void }) => void;
};

/** <a> 로 내보내면 안 되는 Next 전용 prop. DOM 속성으로 새면 React 가 경고한다. */
const NEXT_ONLY_PROPS = [
  "prefetch",
  "replace",
  "scroll",
  "shallow",
  "passHref",
  "legacyBehavior",
  "locale",
  "onNavigate",
] as const;

export default function StaticLink(props: StaticLinkProps) {
  const anchorProps: Record<string, unknown> = { ...props };
  for (const key of NEXT_ONLY_PROPS) delete anchorProps[key];
  return <a {...(anchorProps as React.ComponentProps<"a">)} />;
}
