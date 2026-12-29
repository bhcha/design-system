import { expect, type Locator, type Page } from "@playwright/test";

/** 느린 기계에서는 그려진 뒤에도 잠시 누름이 듣지 않는다. React 가 그 요소에 붙을 때까지 기다린다. */
export async function hydrated(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))))
    .toBe(true);
}

/**
 * 끝이 있는 CSS 애니메이션 · 전환이 모두 끝날 때까지 기다린다.
 * 대화상자의 오버레이는 팝업의 형제라 팝업만 보면 놓친다. 그래서 문서 전체를 본다.
 * 끝없이 도는 것(스피너 · Skeleton)과 멈춘 것은 기다리지 않는다.
 * 요소가 화면에 붙은 것을 확인한 뒤에 부른다.
 */
export async function animationsSettled(page: Page) {
  await page.evaluate(async () => {
    const pending = () =>
      document.getAnimations().filter((animation) => {
        if (animation.playState !== "running") return false;
        const end = animation.effect?.getComputedTiming().endTime;
        return typeof end === "number" && Number.isFinite(end);
      });
    for (let running = pending(); running.length > 0; running = pending()) {
      await Promise.all(running.map((animation) => animation.finished.catch(() => null)));
    }
  });
}
