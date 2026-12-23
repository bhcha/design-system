import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Dialog, DialogFooter } from "./dialog";

// Content 와 Sheet 는 포털이라 서버 HTML 이 비어 있다. 그쪽은 e2e/interaction-states.spec.ts 가 본다.
function render(props: ComponentProps<typeof DialogFooter>) {
  return renderToStaticMarkup(createElement(Dialog, null, createElement(DialogFooter, props)));
}

function buttonTexts(html: string) {
  return [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((match) => match[1]);
}

describe("DialogFooter 닫기 버튼의 글자", () => {
  it("기본은 '닫기' 이고 closeLabel 을 주면 그 글자다. DOM 속성으로 새지 않는다", () => {
    const named = render({ showCloseButton: true, closeLabel: "안내 닫기" });

    expect(buttonTexts(render({ showCloseButton: true }))).toEqual(["닫기"]);
    expect(buttonTexts(named)).toEqual(["안내 닫기"]);
    expect(named).not.toMatch(/closeLabel/i);
  });

  it("showCloseButton 이 없으면 closeLabel 을 줘도 버튼을 그리지 않는다", () => {
    const html = render({ closeLabel: "안내 닫기" });

    expect(html).toContain('data-slot="dialog-footer"');
    expect(buttonTexts(html)).toEqual([]);
    expect(html).not.toMatch(/closeLabel|안내 닫기/i);
  });
});
