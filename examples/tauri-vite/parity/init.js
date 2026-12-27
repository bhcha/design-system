// 처음 폭을 재는 컴포넌트가 마운트되기 전에 고정 스크롤바와 애니메이션의 영향을 없앤다.
// 검사 빌드와 Playwright만 이 스크립트를 각 프레임의 문서 시작 시점에 주입한다.
(() => {
  const style = document.createElement("style");
  style.textContent = "html { overflow: hidden !important } * { transition: none !important; animation: none !important }";
  if (document.head) {
    document.head.append(style);
  } else {
    const observer = new MutationObserver(() => {
      if (!document.head) return;
      observer.disconnect();
      document.head.append(style);
    });
    observer.observe(document, { childList: true, subtree: true });
  }
  window.__parityErrors = [];
  window.addEventListener("error", (event) => window.__parityErrors.push(event.message));
  window.addEventListener("unhandledrejection", (event) => window.__parityErrors.push(String(event.reason)));
})();
