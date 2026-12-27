import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { ButtonLink } from "./button-link";
import { buttonVariants } from "./button-variants";

const WEIGHT = /^font-(medium|normal)$/;
const words = (value: string) => value.split(" ");
const weights = (value: string) => words(value).filter((word) => WEIGHT.test(word));
/** 그린 결과의 바깥 태그 이름 · 속성 글자 · class. */
const root = (html: string) => {
  const [, tag = "", attributes = ""] = html.match(/^<([a-z]+)([^>]*)>/) ?? [];
  return { tag, attributes, className: attributes.match(/class="([^"]*)"/)?.[1] ?? "" };
};

describe("Button 의 weight", () => {
  it("주지 않으면 500 이고, normal 은 400 하나만 남는다", () => {
    expect(weights(buttonVariants())).toEqual(["font-medium"]);
    expect(weights(buttonVariants({ variant: "ghost", size: "sm", weight: "normal" }))).toEqual(["font-normal"]);
  });

  it("굵기 말고는 아무 class 도 바뀌지 않는다", () => {
    const rest = (weight: "medium" | "normal") =>
      words(buttonVariants({ variant: "ghost", size: "sm", weight })).filter((word) => !WEIGHT.test(word));
    expect(rest("normal")).toEqual(rest("medium"));
  });

  it("Button 과 ButtonLink(링크 · 비활성)가 받고 DOM 속성으로 흘리지 않는다", () => {
    const button = root(renderToStaticMarkup(createElement(Button, { weight: "normal" }, "글")));
    const link = root(renderToStaticMarkup(createElement(ButtonLink, { href: "/a", weight: "normal" }, "글")));
    const disabled = root(renderToStaticMarkup(createElement(ButtonLink, { href: "/a", weight: "normal", disabled: true }, "글")));
    expect([button.tag, link.tag, disabled.tag]).toEqual(["button", "a", "button"]);
    for (const { attributes, className } of [button, link, disabled]) {
      expect(weights(className)).toEqual(["font-normal"]);
      expect(attributes).not.toMatch(/ weight=/);
    }
  });
});
