import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Input } from "./input";
import { ColorPicker } from "./color-picker";

describe("일반 입력과 마스크", () => {
  it("plain만 자동으로 읽기 전용이 되고 폼의 이름과 값은 보존된다", () => {
    const plain = renderToStaticMarkup(createElement(Input, { variant: "plain", name: "code", defaultValue: "AB-01" }));
    expect(plain).toContain('readOnly=""');
    expect(plain).toContain('name="code"');
    expect(plain).toContain('value="AB-01"');
    expect(plain).not.toContain("disabled=");
    expect(renderToStaticMarkup(createElement(Input))).not.toContain("readOnly=");
  });

  it("초깃값과 제어 값은 HTML을 받을 때부터 구분 기호가 있다", () => {
    const date = renderToStaticMarkup(createElement(Input, { mask: "####/##/##", defaultValue: "２０２６-12-311" }));
    expect(date).toContain('value="2026/12/31"');
    expect(date).toContain('inputMode="numeric"');
    const phone = renderToStaticMarkup(createElement(Input, { type: "tel", mask: "(###) ####-####", value: "01012345678" }));
    expect(phone).toContain('value="(010) 1234-5678"');
    expect(phone).not.toContain("mask=");
  });

  it("마스크 적용 대상이 아닌 형식에는 기본 입력과 자동 완성을 남긴다", () => {
    const html = renderToStaticMarkup(createElement(Input, { type: "email", mask: "###", defaultValue: "a@example.org" }));
    expect(html).toContain('value="a@example.org"');
    expect(html).not.toContain("inputMode=");
  });
});

describe("색상 제출값", () => {
  it.each([
    ["#0800FF80", "#0800ff80"],
    ["#FF0000FF", "#ff0000"],
    ["#00000000", "#00000000"],
    ["#cceeaa", "#cceeaa"],
  ])("%s를 선택하면 폼 이름이 붙은 값은 %s 하나다", (value, expected) => {
    const html = renderToStaticMarkup(createElement(ColorPicker, { label: "표지", name: "ink", value }));
    expect(html.match(/name="ink"/g)).toHaveLength(1);
    expect(html.match(/<input[^>]+name="ink"[^>]*>/)?.[0]).toContain(`value="${expected}"`);
  });

  it("비활성인 경우 견본, 슬라이더, HEX 입력을 폼에서 모두 제외한다", () => {
    const html = renderToStaticMarkup(createElement(ColorPicker, { label: "표지", disabled: true }));
    expect(html).toMatch(/<fieldset[^>]+disabled=""/);
    expect(html.match(/<(?:input|button)\b[^>]*>/g)?.every((tag) => tag.includes('disabled=""'))).toBe(true);
  });

  it.each(["value", "defaultValue"] as const)("%s가 빈 값이거나 잘못된 HEX면 기본색으로 제출하지 않는다", (prop) => {
    for (const text of ["", "#xyz", "red"]) {
      const html = renderToStaticMarkup(createElement(ColorPicker, { label: "표지", name: "ink", [prop]: text }));
      const input = html.match(/<input[^>]+aria-label="표지 HEX"[^>]*>/)?.[0];
      expect(input).toContain(`value="${text}"`);
      expect(input).toContain('aria-invalid="true"');
      expect(input).toContain("required");
      expect(html).not.toContain('name="ink"');
      expect(html).not.toContain('aria-pressed="true"');
    }
  });
});
