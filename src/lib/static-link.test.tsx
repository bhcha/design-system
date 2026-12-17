import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StaticLink from "./static-link";

/**
 * static-link.tsx — Next 가 없는 번들에서 next/link 를 대신하는 <a>.
 * Next 앱은 이 파일을 쓰지 않으므로 여기서 직접 그려 본다.
 */
describe("StaticLink", () => {
  it("href · className · aria · data 속성을 <a> 에 그대로 넘긴다", () => {
    const html = renderToStaticMarkup(
      <StaticLink
        href="#chat"
        className="text-primary"
        aria-label="대화"
        aria-current="page"
        data-slot="button"
      >
        대화
      </StaticLink>,
    );
    expect(html).toMatch(/^<a [^>]*>대화<\/a>$/);
    expect(html).toContain('href="#chat"');
    expect(html).toContain('class="text-primary"');
    expect(html).toContain('aria-label="대화"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('data-slot="button"');
  });

  it("Next 전용 prop 이 DOM 속성으로 새지 않는다", () => {
    const html = renderToStaticMarkup(
      <StaticLink
        href="/"
        prefetch={false}
        replace
        scroll={false}
        shallow
        passHref
        legacyBehavior={false}
        locale="ko"
        onNavigate={() => {}}
      >
        처음
      </StaticLink>,
    );
    expect(html).toBe('<a href="/">처음</a>');
  });
});
