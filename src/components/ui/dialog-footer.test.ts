import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AlertDialogFooter } from "./alert-dialog";
import { DialogFooter } from "./dialog";

/**
 * #111 — 창의 바로 아래 자식에 음수 여백이 있으면 옛 WebKit 이 가로 스크롤 영역을 만든다.
 * 음수 여백이 여백 없는 칸 안에 있는지만 본다. 실제 배치는 e2e/dialog-footer.spec.ts 가 본다.
 */
describe.each([
  ["dialog-footer", DialogFooter],
  ["alert-dialog-footer", AlertDialogFooter],
] as const)("%s", (slot, Footer) => {
  const html = renderToStaticMarkup(createElement(Footer, { id: "actions", className: "justify-start" }, "동작"));

  it("바깥 칸은 grid 뿐이고 음수 여백 · className · props 는 안쪽 줄에 붙는다", () => {
    const [outer, inner] = html.match(/<div[^>]*>/g)!;
    expect(outer).toBe(`<div data-slot="${slot}-wrapper" class="grid">`);
    expect(inner).toContain(`data-slot="${slot}"`);
    expect(inner).toContain('id="actions"');
    const classes = inner.match(/class="([^"]*)"/)![1].split(" ");
    expect(classes).toEqual(expect.arrayContaining(["-mx-4", "-mb-4", "justify-start"]));
  });
});
