import type { Page } from "@playwright/test";

/** 옛 WebKit 대신 이 브라우저의 field-sizing 을 끈다(#110 · #129). 페이지를 열기 전에 부른다. */
export async function disableFieldSizing(page: Page) {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...args: [string, string?]) =>
      args[0].includes("field-sizing") ? false : (supports as (...rest: unknown[]) => boolean)(...args);
  });
  // 첫 그림부터 꺼져 있어야 한다. 레이어 밖의 important 라 유틸리티 클래스를 이긴다.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.head) return;
      observer.disconnect();
      const style = document.createElement("style");
      style.textContent = "textarea { field-sizing: fixed !important; }";
      document.head.append(style);
    }).observe(document, { childList: true, subtree: true });
  });
}
