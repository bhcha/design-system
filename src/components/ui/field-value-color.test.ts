import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Input } from "./input";
import { InputGroupInput, InputGroupTextarea } from "./input-group";
import { NativeSelect } from "./native-select";
import { Select, SelectTrigger } from "./select";
import { SidebarInput } from "./sidebar";
import { Textarea } from "./textarea";

/** 값 글자색을 정하는 요소의 클래스. NativeSelect 는 바깥 상자, SelectTrigger 는 단추다. */
const classes = (node: React.ReactNode, tag: string) =>
  renderToStaticMarkup(node).match(new RegExp(`<${tag}\\b[^>]*?class="([^"]*)"`))![1].split(" ");

const CONTROLS: [string, (className?: string) => string[], string][] = [
  ["Input", (className) => classes(createElement(Input, { className }), "input"), "disabled:text-mute"],
  ["Textarea", (className) => classes(createElement(Textarea, { className }), "textarea"), "disabled:text-mute"],
  ["NativeSelect", (className) => classes(createElement(NativeSelect, { className }), "div"), "has-[select:disabled]:text-mute"],
  [
    "SelectTrigger",
    (className) => classes(createElement(Select, null, createElement(SelectTrigger, { className })), "button"),
    "disabled:text-mute",
  ],
];

/** Field 는 오류일 때 글자색을 text-destructive 로 바꾸고, 색을 정하지 않은 자식은 그것을 물려받는다. */
describe("값 글자색 — 오류 필드의 색을 물려받지 않는다(이슈 #84)", () => {
  it.each(CONTROLS)("%s 는 text-foreground 를 갖고 비활성 글자색을 지킨다", (_, render, disabled) => {
    expect(render()).toContain("text-foreground");
    expect(render()).toContain(disabled);
  });

  it.each(CONTROLS)("%s 의 className 으로 준 글자색이 이긴다", (_, render, disabled) => {
    const given = render("text-charcoal");
    expect(given).toContain("text-charcoal");
    expect(given).not.toContain("text-foreground");
    expect(given).toContain(disabled);
  });

  it("NativeSelect 의 select 에는 글자색을 두지 않는다 — 두면 바깥 상자의 비활성 색을 가린다", () => {
    const select = classes(createElement(NativeSelect), "select");
    expect(select).not.toContain("text-foreground");
  });

  it("고르지 않은 SelectTrigger 의 보조 글자색이 남는다", () => {
    expect(CONTROLS[3][1]()).toContain("data-placeholder:text-muted-foreground");
  });

  it.each([
    ["InputGroupInput", createElement(InputGroupInput), "input"],
    ["InputGroupTextarea", createElement(InputGroupTextarea), "textarea"],
  ])("%s 는 묶음의 비활성 글자색(has-disabled)을 그대로 따른다", (_, node, tag) => {
    expect(classes(node, tag)).toContain("text-foreground");
    expect(classes(node, tag)).toContain("group-has-disabled/input-group:text-mute");
  });

  it("SidebarInput 은 옆 메뉴의 글자색을 지킨다", () => {
    const given = classes(createElement(SidebarInput), "input");
    expect(given).toContain("text-sidebar-foreground");
    expect(given).not.toContain("text-foreground");
  });
});
