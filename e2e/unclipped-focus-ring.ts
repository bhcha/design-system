import { expect, type Locator } from "@playwright/test";

/** 포커스 링 전체가 실제 스크롤 클리핑 영역 안에 있어야 한다. */
export async function expectUnclippedFocusRing(control: Locator) {
  await expect(control).toBeFocused();
  const geometry = await control.evaluate((node) => {
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const clearances: number[] = [];
    for (let ancestor = node.parentElement; ancestor; ancestor = ancestor.parentElement) {
      const overflow = getComputedStyle(ancestor);
      const bounds = ancestor.getBoundingClientRect();
      const left = bounds.left + ancestor.clientLeft;
      const top = bounds.top + ancestor.clientTop;
      if (/(auto|scroll|hidden|clip)/.test(overflow.overflowX)) {
        clearances.push(rect.left - left, left + ancestor.clientWidth - rect.right);
      }
      if (/(auto|scroll|hidden|clip)/.test(overflow.overflowY)) {
        clearances.push(rect.top - top, top + ancestor.clientHeight - rect.bottom);
      }
    }
    return {
      focusVisible: node.matches(":focus-visible"),
      outlineWidth: style.outlineWidth,
      outlineOffset: style.outlineOffset,
      clearances,
    };
  });
  expect(geometry.focusVisible).toBe(true);
  expect(geometry.outlineWidth).toBe("2px");
  expect(geometry.outlineOffset).toBe("2px");
  expect(geometry.clearances.length).toBeGreaterThan(0);
  for (const clearance of geometry.clearances) expect(clearance).toBeGreaterThanOrEqual(4);
}
