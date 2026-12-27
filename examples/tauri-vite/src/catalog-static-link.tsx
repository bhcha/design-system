import StaticLink, { type StaticLinkProps } from "./lib/static-link";

// 카탈로그 경로를 정적 진입점에 연결한다. 해시와 쿼리는 새 탭에서 열어도 보존한다.
function catalogHref(href: string) {
  if (!/^\/design(?:[?#/]|$)/.test(href)) return href;
  const url = new URL(href, window.location.href);
  if (url.pathname === "/design") return `/${url.search}${url.hash}`;
  if (!["/design/tone-page", "/design/theme-page"].includes(url.pathname)) return href;
  url.searchParams.set("view", url.pathname.split("/").pop()!);
  return `/${url.search}${url.hash}`;
}

export default function CatalogLink({ href, ...props }: StaticLinkProps) {
  return <StaticLink {...props} href={catalogHref(href)} />;
}
