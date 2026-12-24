import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormField, type FormFieldLabels, type FormFieldProps } from "./form-field";

/** #47 — 필수 표시의 글자를 밖에서 바꾼다. */
describe("FormField labels", () => {
  const render = (labels?: Partial<FormFieldLabels>, required = true) => {
    const props: FormFieldProps = {
      label: "이름",
      required,
      labels,
      controlId: "c",
      children: createElement("input"),
    };
    return renderToStaticMarkup(createElement(FormField, props));
  };

  it("주지 않으면 필수 를 그린다", () => {
    expect(render()).toContain(
      '<span class="text-sm font-medium text-destructive">필수</span>',
    );
  });

  it("required 가 아니면 labels.required 를 줘도 그리지 않는다", () => {
    expect(render(undefined, false)).not.toMatch(/<span class="[^"]*text-destructive/);
    expect(render({ required: "Required" }, false)).toBe(render(undefined, false));
  });

  it("준 글자가 label 안, 컨트롤 앞의 필수 표시에 쓰인다", () => {
    const html = render({ required: "Required" });
    const mark = html.indexOf(
      '<span class="text-sm font-medium text-destructive">Required</span>',
    );
    expect(mark).toBeGreaterThan(html.indexOf("<label"));
    expect(html.indexOf("<input")).toBeGreaterThan(mark);
    expect(html.indexOf("</label>")).toBeGreaterThan(html.indexOf("<input"));
    expect(html).not.toContain("필수");
    expect(html).not.toContain("labels=");
  });

  it.each<[string, Partial<FormFieldLabels>]>([
    ["없는 키", {}],
    ["undefined", { required: undefined }],
    ["빈 글자", { required: "" }],
    ["공백뿐인 글자", { required: "  " }],
  ])("%s 는 labels 를 주지 않은 것과 마크업이 같다", (_, labels) => {
    expect(render(labels)).toBe(render());
  });
});
