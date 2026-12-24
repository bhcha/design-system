import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InstallSnippet, type InstallSnippetLabels } from "./install-snippet";

/** #47 — 복사 버튼의 이름과 낭독을 밖에서 바꾼다. 누른 뒤의 상태는 e2e 가 본다. */
describe("InstallSnippet labels", () => {
  const render = (labels?: Partial<InstallSnippetLabels>) =>
    renderToStaticMarkup(createElement(InstallSnippet, { command: "npm i", labels }));

  it("주지 않으면 버튼 이름은 명령 복사이고 낭독 영역은 비어 있다", () => {
    const html = render();
    expect(html.match(/aria-label="[^"]*"/g)).toEqual(['aria-label="명령 복사"']);
    expect(html).toContain('<span aria-live="polite" class="sr-only"></span>');
  });

  it("준 글자가 버튼 이름이 되고 labels 는 DOM 으로 새지 않는다", () => {
    const html = render({ copy: "Copy command" });
    expect(html.match(/aria-label="[^"]*"/g)).toEqual(['aria-label="Copy command"']);
    expect(html).not.toContain("명령 복사");
    expect(html).not.toContain("labels=");
  });

  it.each<[string, Partial<InstallSnippetLabels>]>([
    ["없는 키", {}],
    ["undefined", { copy: undefined }],
    ["빈 글자", { copy: "" }],
    ["공백뿐인 글자", { copy: "  " }],
    ["대기 중에 쓰이지 않는 키만", { copied: "Copied" }],
  ])("%s 는 labels 를 주지 않은 것과 마크업이 같다", (_, labels) => {
    expect(render(labels)).toBe(render());
  });
});
