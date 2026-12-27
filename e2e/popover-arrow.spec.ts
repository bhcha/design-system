import { expect, test, type Page } from "@playwright/test";
import { animationsSettled } from "./settled";

/** #137 — 트리거를 가리키는 Popover 의 꼬리(arrow). */

const content = (page: Page) => page.locator('[data-slot="popover-content"]');
const arrow = (page: Page) => page.locator('[data-slot="popover-arrow"]');
const trigger = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function visit(page: Page, url = "/design") {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
}

/** 화면이 준비되기 전의 누름은 사라진다. 그 버튼에 React 가 붙을 때까지 기다린다. */
async function ready(page: Page, name: string) {
  await expect
    .poll(() => trigger(page, name).evaluate((node) => Object.keys(node).some((key) => key.startsWith("__reactProps"))), {
      timeout: 15_000,
    })
    .toBe(true);
}

async function press(page: Page, name: string) {
  await ready(page, name);
  await trigger(page, name).click();
  // 긴 카탈로그는 첫 누름의 처리가 늦다.
  await expect(content(page)).toBeVisible({ timeout: 15_000 });
  await animationsSettled(page);
}

/** 트리거를 화면 가운데에 두고 연다. 자리가 넉넉해 side 가 뒤집히지 않는다. */
async function open(page: Page, name: string) {
  await trigger(page, name).evaluate((node) => {
    Object.assign(node.style, { position: "fixed", top: "50%", left: "50%", zIndex: "49" });
  });
  await press(page, name);
}

async function geometry(page: Page, name: string) {
  const box = async (locator: ReturnType<typeof content>) => {
    const { x, y, width, height } = (await locator.boundingBox())!;
    return { left: x, top: y, right: x + width, bottom: y + height, cx: x + width / 2, cy: y + height / 2 };
  };
  return {
    side: await arrow(page).getAttribute("data-side"),
    trigger: await box(trigger(page, name)),
    popup: await box(content(page)),
    arrow: await box(arrow(page)),
  };
}

/** 꼬리의 중심이 면의 트리거 쪽 변에 있고, 끝이 트리거에 닿지 않으며, 트리거의 범위 안을 가리킨다. */
function expectPointing({ side, trigger, popup, arrow }: Awaited<ReturnType<typeof geometry>>) {
  const vertical = side === "top" || side === "bottom";
  const [center, from, to] = vertical ? [arrow.cx, trigger.left, trigger.right] : [arrow.cy, trigger.top, trigger.bottom];
  expect(center).toBeGreaterThan(from);
  expect(center).toBeLessThan(to);
  const edge = { top: popup.bottom, bottom: popup.top, left: popup.right, right: popup.left }[side as "top"];
  expect(Math.abs((vertical ? arrow.cy : arrow.cx) - edge)).toBeLessThanOrEqual(1);
  const gap = {
    top: trigger.top - arrow.bottom,
    bottom: arrow.top - trigger.bottom,
    left: trigger.left - arrow.right,
    right: arrow.left - trigger.right,
  }[side as "top"];
  expect(gap).toBeGreaterThan(0);
}

const SIDES = [
  ["위", "top", [0, 1]],
  ["아래", "bottom", [0, -1]],
  ["왼쪽", "left", [1, 0]],
  ["오른쪽", "right", [-1, 0]],
] as const;

for (const prefix of ["말풍선", "어두운 말풍선"]) {
  for (const [label, side, direction] of SIDES) {
    test(`${prefix} ${label} — 꼬리가 트리거를 가리키고 면 · 테두리가 이어진다`, async ({ page }) => {
      await visit(page);
      const name = `${prefix} ${label}`;
      await open(page, name);
      const measured = await geometry(page, name);
      expect(measured.side).toBe(side);
      expectPointing(measured);

      const look = await arrow(page).evaluate((node) => {
        const style = getComputedStyle(node);
        const popup = getComputedStyle(node.parentElement!);
        const [a, b, c, d] = new DOMMatrix(style.transform).toFloat64Array().filter((_, index) => [0, 1, 4, 5].includes(index));
        // 테두리가 있는 왼쪽 위 모서리가 향하는 쪽
        const rotate = new DOMMatrix(`rotate(${style.rotate === "none" ? "0deg" : style.rotate})`).multiply(new DOMMatrix([a, b, c, d, 0, 0]));
        const tip = rotate.transformPoint(new DOMPoint(-1, -1));
        return {
          face: [style.backgroundColor, popup.backgroundColor],
          line: style.borderTopColor,
          ring: popup.boxShadow,
          widths: [style.borderTopWidth, style.borderLeftWidth, style.borderBottomWidth, style.borderRightWidth],
          tip: [Math.round(tip.x / Math.SQRT2), Math.round(tip.y / Math.SQRT2)].map((value) => value + 0),
          hidden: node.getAttribute("aria-hidden"),
          events: style.pointerEvents,
        };
      });
      expect(look.face[0]).toBe(look.face[1]);
      expect(look.ring).toContain(`${look.line} 0px 0px 0px 1px`);
      expect(look.widths).toEqual(["1px", "1px", "0px", "0px"]);
      expect(look.tip).toEqual([...direction]);
      expect(look.hidden).toBe("true");
      expect(look.events).toBe("none");
    });
  }
}

test("arrow 를 주지 않으면 꼬리가 없고 트리거와 4px 떨어진다", async ({ page }) => {
  await visit(page);
  await open(page, "Popover");
  await expect(arrow(page)).toHaveCount(0);
  const popup = (await content(page).boundingBox())!;
  const button = (await trigger(page, "Popover").boundingBox())!;
  expect(Math.abs(popup.y - (button.y + button.height) - 4)).toBeLessThanOrEqual(1);
});

test("자리가 없어 뒤집히거나 창 가장자리에서 밀려도 트리거를 가리킨다", async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 700 });
  await visit(page);
  await trigger(page, "말풍선 위").evaluate((node) => {
    // 왼쪽 위 구석에 붙여 뒤집힘과 밀림을 함께 만든다.
    Object.assign(node.style, { position: "fixed", top: "8px", left: "8px", zIndex: "49" });
  });
  await press(page, "말풍선 위");
  const measured = await geometry(page, "말풍선 위");
  expect(measured.side).toBe("bottom");
  expect(measured.popup.left).toBeGreaterThanOrEqual(0);
  expect(measured.popup.cx - measured.trigger.cx).toBeGreaterThan(40);
  expectPointing(measured);
  // 둥근 모서리(12px)에 걸치지 않는다.
  expect(measured.arrow.left - measured.popup.left).toBeGreaterThanOrEqual(12);
});

test("inline 쪽은 글 방향에 맞는 물리 쪽과 같은 모양이다", async ({ page }) => {
  await visit(page);
  await open(page, "말풍선 오른쪽");
  const looks = await arrow(page).evaluate((node) => {
    const look = (side: string, dir: string) => {
      node.closest<HTMLElement>("[data-base-ui-portal]")!.dir = dir;
      node.setAttribute("data-side", side);
      const { rotate, translate, transform, left, right } = getComputedStyle(node);
      return { rotate, translate, transform, left, right };
    };
    return {
      right: look("right", "ltr"),
      left: look("left", "ltr"),
      endLtr: look("inline-end", "ltr"),
      startLtr: look("inline-start", "ltr"),
      endRtl: look("inline-end", "rtl"),
      startRtl: look("inline-start", "rtl"),
    };
  });
  expect(looks.right).not.toEqual(looks.left);
  expect(looks.endLtr).toEqual(looks.right);
  expect(looks.startLtr).toEqual(looks.left);
  expect(looks.endRtl).toEqual(looks.left);
  expect(looks.startRtl).toEqual(looks.right);
});

test("강제 색상에서 면과 꼬리를 같은 테두리로 두르고 바깥선을 겹치지 않는다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await visit(page);
  await open(page, "말풍선 아래");
  expectPointing(await geometry(page, "말풍선 아래"));
  const [popup, tail] = await arrow(page).evaluate((node) =>
    [node.parentElement!, node].map((element) => {
      const style = getComputedStyle(element);
      return { line: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`, face: style.backgroundColor, outline: style.outlineStyle };
    }),
  );
  expect(popup.line).toMatch(/^1px solid/);
  expect(tail).toEqual({ ...popup, outline: tail.outline });
  expect(popup.outline).toBe("none");
});

test("앱 톤의 반투명 테두리와 큰 곡률에서도 이어진다", async ({ page }) => {
  await visit(page, "/design/tone-page");
  await open(page, "말풍선 열기");
  expectPointing(await geometry(page, "말풍선 열기"));
  const look = await arrow(page).evaluate((node) => ({
    face: getComputedStyle(node).backgroundColor,
    line: getComputedStyle(node).borderTopColor,
    popupFace: getComputedStyle(node.parentElement!).backgroundColor,
    ring: getComputedStyle(node.parentElement!).boxShadow,
  }));
  expect(look.face).toBe(look.popupFace);
  expect(look.ring).toContain(`${look.line} 0px 0px 0px 1px`);
});

test("말풍선 안의 버튼에 Tab 으로 닿고 Escape 로 닫으면 포커스가 트리거로 돌아온다", async ({ page }) => {
  await visit(page);
  await ready(page, "말풍선 아래");
  await trigger(page, "말풍선 아래").focus();
  await page.keyboard.press("Enter");
  const action = content(page).getByRole("button", { name: "설정하기" });
  await expect(content(page)).toBeVisible({ timeout: 15_000 });
  if (!(await action.evaluate((node) => node === document.activeElement))) await page.keyboard.press("Tab");
  await expect(action).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(content(page)).toHaveCount(0);
  await expect(trigger(page, "말풍선 아래")).toBeFocused();
});
