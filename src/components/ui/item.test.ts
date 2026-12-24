import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Item, ItemContent, ItemMedia } from "./item";

/** 그린 결과의 바깥 태그 이름 · 속성(적힌 차례대로) · class 낱말. */
function root(element: ReactElement) {
  const [, tag, rest] = renderToStaticMarkup(element).match(/^<([a-z]+)([^>]*)>/) ?? [];
  const attributes = [...(rest ?? "").matchAll(/([a-z-]+)="([^"]*)"/g)].map(
    ([, name, value]) => [name, value.replaceAll("&amp;", "&").replaceAll("&gt;", ">").replaceAll("&#x27;", "'")] as const,
  );
  const values = Object.fromEntries(attributes);
  return { tag, names: attributes.map(([name]) => name), values, className: values.class, words: (values.class ?? "").split(" ") };
}

/** 누르는 행을 더하기 전(cf22afb)의 class 글자. */
const ITEM_BASE =
  "group/item flex w-full flex-wrap items-center rounded-lg border text-sm transition-colors duration-fast ui-focus [a]:transition-colors [a]:hover:bg-muted";
const ITEM_VARIANT = { default: "border-transparent", outline: "border-border" } as const;
const ITEM_SIZE = {
  default: "gap-2.5 px-3 py-2.5",
  xs: "gap-2 px-2.5 py-2 in-data-[slot=dropdown-menu-content]:p-0",
} as const;
const MEDIA_HEAD =
  "flex shrink-0 items-center justify-center gap-2 group-has-data-[slot=item-description]/item:translate-y-0.5 group-has-data-[slot=item-description]/item:self-start";
const MEDIA_ADDED =
  "group-[button]/item:group-data-[variant=muted]/item:translate-y-0.5 group-[button]/item:group-data-[variant=muted]/item:self-start";
const MEDIA_VARIANT = {
  default: "bg-transparent",
  icon: "[&_svg:not([class*='size-'])]:size-4",
  image:
    "size-10 overflow-hidden rounded-sm group-data-[size=sm]/item:size-8 group-data-[size=xs]/item:size-6 [&_img]:size-full [&_img]:object-cover",
} as const;
const CONTENT =
  "flex flex-1 flex-col gap-1 group-data-[size=xs]/item:gap-0 [&+[data-slot=item-content]]:flex-none";

const PRESSABLE = [
  "[button]:min-h-control-sm",
  "[button]:content-center",
  "[button]:text-left",
  "[button]:text-secondary-foreground",
  "[button]:select-none",
  "[button]:hover:bg-accent",
  "[button]:active:bg-accent",
  "[button]:disabled:pointer-events-none",
  "[button]:disabled:bg-muted",
  "[button]:disabled:text-mute",
  "[button]:pointer-coarse:min-h-control-touch",
];

const ELEMENTS = [
  { tag: "div", render: undefined },
  { tag: "a", render: createElement("a", { href: "#" }) },
  { tag: "button", render: createElement("button", { type: "button" }) },
];

describe("Item", () => {
  const unchanged = ELEMENTS.flatMap((element) =>
    (["default", "outline"] as const).flatMap((variant) =>
      (["default", "xs"] as const).map((size) => ({ ...element, variant, size })),
    ),
  );

  it.each(unchanged)("$variant · $size 를 $tag 로 그린 class 는 누르는 행을 더하기 전과 같다", ({ tag, render, variant, size }) => {
    const item = root(createElement(Item, { variant, size, render }));

    expect(item.tag).toBe(tag);
    expect(item.className).toBe(`${ITEM_BASE} ${ITEM_VARIANT[variant]} ${ITEM_SIZE[size]}`);
    expect(item.words.filter((word) => word.startsWith("[button]:"))).toEqual([]);
  });

  it.each(ELEMENTS)("muted 를 $tag 로 그리면 기존 class 를 지키고 button 전용 class 만 더 갖는다", ({ tag, render }) => {
    const item = root(createElement(Item, { variant: "muted", size: "xs", render }));

    expect(item.tag).toBe(tag);
    expect(item.words.filter((word) => word.startsWith("[button]:"))).toEqual(PRESSABLE);
    expect(item.words.filter((word) => !word.startsWith("[button]:")).join(" ")).toBe(
      `${ITEM_BASE} border-transparent bg-muted/50 ${ITEM_SIZE.xs}`,
    );
  });
});

describe("ItemMedia · ItemContent", () => {
  it.each(["default", "icon", "image"] as const)("ItemMedia %s 는 render 가 없으면 div 이고 첫 줄 정렬 class 둘만 더해졌다", (variant) => {
    const media = root(createElement(ItemMedia, { variant }));

    expect(media.tag).toBe("div");
    expect([...media.names].sort()).toEqual(["class", "data-slot", "data-variant"]);
    expect(media.values["data-slot"]).toBe("item-media");
    expect(media.values["data-variant"]).toBe(variant);
    expect(media.className).toBe(`${MEDIA_HEAD} ${MEDIA_ADDED} [&_svg]:pointer-events-none ${MEDIA_VARIANT[variant]}`);
  });

  it("ItemContent 는 render 가 없으면 div 이고 class 가 전과 같다", () => {
    const content = root(createElement(ItemContent));

    expect(content.tag).toBe("div");
    expect([...content.names].sort()).toEqual(["class", "data-slot"]);
    expect(content.values["data-slot"]).toBe("item-content");
    expect(content.className).toBe(CONTENT);
  });

  it.each([
    { name: "ItemMedia", part: ItemMedia, slot: "item-media" },
    { name: "ItemContent", part: ItemContent, slot: "item-content" },
  ])("$name 에 render 로 span 을 주면 태그만 바뀌고 호출부의 속성이 전달된다", ({ part, slot }) => {
    const plain = root(createElement(part));
    const span = root(createElement(part, { render: createElement("span") }));
    expect(span.tag).toBe("span");
    expect(span.values).toEqual(plain.values);
    expect(span.values["data-slot"]).toBe(slot);

    const passed = root(
      createElement(part, { render: createElement("span"), className: "mt-4", "aria-hidden": true }),
    );
    expect(passed.className).toBe(`${plain.className} mt-4`);
    expect(passed.values["aria-hidden"]).toBe("true");
  });
});
