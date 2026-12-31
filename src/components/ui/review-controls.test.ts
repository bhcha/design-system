import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ResultCallout } from "./result-callout";
import { Sidebar, SidebarProvider } from "./sidebar";
import { ToastNotification } from "./sonner";

describe("상태 안내", () => {
  it("기본은 강조선이 있는 세로 배치이고 처음부터 보이는 내용은 자동 낭독하지 않는다", () => {
    const html = renderToStaticMarkup(createElement(ResultCallout, { title: "안내" }, "좌석이 있습니다."));
    expect(html).toContain("border-l-2");
    expect(html).toContain("flex-col");
    expect(html).not.toContain("role=");
    expect(html).not.toContain("aria-live=");
  });

  it("한 줄 안내도 live를 켰을 때만 결과를 알리며 제목과 본문 사이를 띄운다", () => {
    const html = renderToStaticMarkup(createElement(ResultCallout, { layout: "inline", live: true, title: "완료" }, "접수했습니다."));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain("border-l-2");
    expect(html).toContain('완료</div> <div data-slot="alert-description"');
  });
});

describe("토스트의 남은 시간", () => {
  it.each([[undefined, 5], [1200, 2], [0, 5], [Infinity, 5]])("%s 밀리초는 처음에 %s초로 보인다", (duration, seconds) => {
    const onDismiss = vi.fn();
    const html = renderToStaticMarkup(createElement(ToastNotification, {
      title: "전시 일정", description: "신청이 열렸습니다.", duration, onDismiss,
    }));
    expect(html).toContain(`<span aria-hidden="true">${seconds}초 후 닫힘</span>`);
    expect(html).toContain(`${seconds}초 후 자동 닫힘`);
    expect(html).toContain('aria-label="알림 닫기"');
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe("넓은 간격의 사이드바", () => {
  it.each(["none", "icon", "offcanvas"] as const)("%s 형태도 lg 치수를 자식에 전달한다", (collapsible) => {
    const html = renderToStaticMarkup(createElement(SidebarProvider, null, createElement(Sidebar, { collapsible, size: "lg" })));
    expect(html).toMatch(/<div[^>]*data-slot="sidebar"[^>]*data-size="lg"|<div[^>]*data-size="lg"[^>]*data-slot="sidebar"/);
  });
});
