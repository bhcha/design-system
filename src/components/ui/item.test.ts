import { createElement, type ComponentProps, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Item, ItemActions, ItemButton, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "./item";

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

/** Card 안의 기본 크기 줄에만 듣는 앞머리. 누르는 줄(a · button · label 안)은 class 가 있어도 선택자가 맞지 않는다. */
const CARD_ROW = "tone-app:in-data-[slot=card]:not-[a,button,label_*]:";
const CARD_PART = "tone-app:in-data-[slot=card]:group-[[data-size=default]:not(a,button,label_*)]/item:";
/** 앱 톤(design.md 적용 차이 22)에서만 듣는 class. 이 목록 밖의 class 는 전과 같아야 한다. */
const TONE_SIZE = {
  default: [
    "tone-app:min-h-11.5",
    "tone-app:px-3.75",
    "tone-app:py-2.25",
    `${CARD_ROW}min-h-13`,
    `${CARD_ROW}gap-x-5`,
    `${CARD_ROW}pr-2.25`,
    `${CARD_ROW}pl-3.25`,
  ],
  xs: [],
} as const;
const TONE_MUTED = [
  "tone-app:bg-muted",
  "tone-app:data-[size=xs]:py-1.5",
  "tone-app:[button]:hover:bg-accent",
  "tone-app:[button]:active:bg-accent",
];
const TONE_MEDIA = ["tone-app:group-data-[variant=muted]/item:text-muted-foreground", `${CARD_PART}-mr-2.5`];
const TONE_CONTENT = ["tone-app:group-data-[size=default]/item:gap-0"];
const isTone = (word: string) => word.startsWith("tone-app:");
const withoutTone = (words: string[]) => words.filter((word) => !isTone(word)).join(" ");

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
    expect(item.words.filter(isTone)).toEqual(TONE_SIZE[size]);
    expect(withoutTone(item.words)).toBe(`${ITEM_BASE} ${ITEM_VARIANT[variant]} ${ITEM_SIZE[size]}`);
    expect(item.words.filter((word) => word.startsWith("[button]:"))).toEqual([]);
  });

  it.each(ELEMENTS)("muted 를 $tag 로 그리면 기존 class 를 지키고 button 전용 class 만 더 갖는다", ({ tag, render }) => {
    const item = root(createElement(Item, { variant: "muted", size: "xs", render }));

    expect(item.tag).toBe(tag);
    expect(item.words.filter((word) => word.startsWith("[button]:"))).toEqual(PRESSABLE);
    expect(item.words.filter(isTone)).toEqual(TONE_MUTED);
    expect(withoutTone(item.words.filter((word) => !word.startsWith("[button]:")))).toBe(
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
    expect(media.words.filter(isTone)).toEqual(TONE_MEDIA);
    expect(withoutTone(media.words)).toBe(`${MEDIA_HEAD} ${MEDIA_ADDED} [&_svg]:pointer-events-none ${MEDIA_VARIANT[variant]}`);
  });

  it("ItemContent 는 render 가 없으면 div 이고 class 가 전과 같다", () => {
    const content = root(createElement(ItemContent));

    expect(content.tag).toBe("div");
    expect([...content.names].sort()).toEqual(["class", "data-slot"]);
    expect(content.values["data-slot"]).toBe("item-content");
    expect(content.words.filter(isTone)).toEqual(TONE_CONTENT);
    expect(withoutTone(content.words)).toBe(CONTENT);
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

describe("앱 톤의 Card 안 기본 크기 줄", () => {
  it.each(ELEMENTS)("sm 을 $tag 로 그리면 앱 톤 class 가 하나도 없다", ({ render }) => {
    expect(root(createElement(Item, { size: "sm", render })).words.filter(isTone)).toEqual([]);
  });

  it("ItemTitle 은 Card 안에서 base 글자가 되는 class 만 더 갖는다", () => {
    const title = root(createElement(ItemTitle));

    expect(title.words.filter(isTone)).toEqual(["tone-app:group-data-[size=default]/item:text-charcoal", `${CARD_PART}text-base`]);
    expect(withoutTone(title.words)).toBe("line-clamp-1 flex w-fit items-center gap-2 text-sm font-medium underline-offset-4");
  });

  it("ItemDescription 은 Card 안에서 자르지 않는 class 만 더 갖는다", () => {
    const description = root(createElement(ItemDescription));

    expect(description.words.filter(isTone)).toEqual([
      "tone-app:group-data-[size=default]/item:text-xs",
      `${CARD_PART}line-clamp-none`,
    ]);
    expect(withoutTone(description.words)).toBe(
      "line-clamp-2 text-left text-sm font-normal text-muted-foreground group-data-[size=xs]/item:text-xs [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
    );
  });

  it("ItemActions 에는 앱 톤 class 가 없어 화면이 준 ml-auto 를 이기지 않는다", () => {
    expect(root(createElement(ItemActions, { className: "ml-auto" })).words).toEqual(["flex", "items-center", "gap-2", "ml-auto"]);
  });

  it("Card 안에서만 듣는 class 는 모두 기본 크기 · 누르지 않는 줄이라는 조건을 함께 갖는다", () => {
    const sizes = ["default", "sm", "xs"] as const;
    const words = [
      ...(["default", "outline", "muted"] as const).flatMap((variant) => sizes.map((size) => createElement(Item, { variant, size }))),
      ...(["default", "icon", "image"] as const).map((variant) => createElement(ItemMedia, { variant })),
      createElement(ItemTitle),
      createElement(ItemDescription),
    ]
      .flatMap((element) => root(element).words)
      .filter((word) => word.includes("in-data-[slot=card]"));

    expect(words.length).toBeGreaterThan(0);
    expect(words.filter((word) => !word.startsWith(CARD_ROW) && !word.startsWith(CARD_PART))).toEqual([]);
  });
});

describe("ItemGroup · ItemSeparator", () => {
  const DIVIDED = "has-[>[data-slot=item-separator]]:";

  it("크기 간격은 구분선이 없을 때 Item 의 크기만 보고, 구분선이 있으면 0 이다", () => {
    const group = root(createElement(ItemGroup));
    expect(group.values).toMatchObject({ role: "list", "data-slot": "item-group" });
    expect(group.words.filter((word) => word.includes("gap-"))).toEqual([
      "gap-4",
      `not-${DIVIDED}has-[[data-slot=item][data-size=sm]]:gap-2.5`,
      `not-${DIVIDED}has-[[data-slot=item][data-size=xs]]:gap-2`,
      `${DIVIDED}gap-0`,
    ]);
  });

  it("ItemSeparator 는 묶음의 직접 자식일 때만 여백이 0 이다", () => {
    const separator = root(createElement(ItemSeparator));
    // 묶음과 카드의 선택자가 이 이름을 본다.
    expect(separator.values["data-slot"]).toBe("item-separator");
    expect(separator.words.filter((word) => word.includes("my-"))).toEqual(["my-2", "[[data-slot=item-group]>&]:my-0"]);
  });

  it("list 의 자식이 될 수 없는 구분선은 묶음 안에서만 보조 기술에서 빠진다", () => {
    const inside = renderToStaticMarkup(createElement(ItemGroup, null, createElement(ItemSeparator)));
    expect(inside).toMatch(/<div(?=[^>]*data-slot="item-separator")(?=[^>]*aria-hidden="true")[^>]*>/);
    const outside = root(createElement(ItemSeparator));
    expect(outside.names).not.toContain("aria-hidden");
    expect(outside.values.role).toBe("separator");
  });
});

describe("ItemButton", () => {
  const SENTENCE = "회의 제목을 주간 회의로";
  const markup = (props: ComponentProps<typeof ItemButton>) => renderToStaticMarkup(createElement(ItemButton, props));
  /** button 안의 글자 그대로의 마크업에서 class 만 뺀 것. 자식의 차례와 태그가 그대로 드러난다. */
  const inside = (html: string) => html.replace(/^<button[^>]*>/, "").replace(/<\/button>$/, "").replaceAll(/ class="[^"]*"/g, "");
  const ICON = createElement("svg");

  it("muted · xs Item 을 type=button 인 button 으로 그린 것과 요소와 class 가 같다", () => {
    const button = root(createElement(ItemButton, null, SENTENCE));
    const item = root(createElement(Item, { variant: "muted", size: "xs", render: createElement("button", { type: "button" }) }));

    expect(button.tag).toBe("button");
    expect(button.values).toEqual({
      type: "button",
      "data-slot": "item",
      "data-variant": "muted",
      "data-size": "xs",
      class: item.className,
    });
  });

  it("안쪽은 span 뿐이다 — 아이콘 자리(aria-hidden) 다음에 문장이 온다", () => {
    const html = markup({ icon: ICON, children: SENTENCE });

    expect(inside(html)).toMatch(
      /^<span (?=[^>]*data-slot="item-media")(?=[^>]*data-variant="icon")(?=[^>]*aria-hidden="true")[^>]*><svg><\/svg><\/span><span data-slot="item-content">회의 제목을 주간 회의로<\/span>$/,
    );
    expect(html).not.toMatch(/<(div|p)[ >]/);
  });

  it("icon 을 주지 않으면 아이콘 자리가 없고, 긴 낱말을 끊는 class 가 글에 있다", () => {
    const html = markup({ children: SENTENCE });

    expect(inside(html)).toBe(`<span data-slot="item-content">${SENTENCE}</span>`);
    const words = html.match(/<span[^>]*class="([^"]*)"/)?.[1].split(" ");
    // flex 면 섞어 넣은 인라인 요소가 조각마다 한 줄이 된다.
    expect(words).toEqual(expect.arrayContaining(["block", "min-w-0", "break-words"]));
    expect(words).not.toContain("flex");
  });

  it("button 의 속성은 button 에, className 은 그 class 끝에 붙는다", () => {
    const plain = root(createElement(ItemButton, null, SENTENCE));
    const props = { disabled: true, id: "row", "aria-describedby": "why", "data-testid": "row", className: "mt-4" };
    const html = markup({ ...props, children: SENTENCE });
    const button = root(createElement(ItemButton, props, SENTENCE));

    expect(button.names).toContain("disabled");
    expect(button.values).toMatchObject({ id: "row", "aria-describedby": "why", "data-testid": "row" });
    expect(button.className).toBe(`${plain.className} mt-4`);
    expect(inside(html)).toBe(`<span data-slot="item-content">${SENTENCE}</span>`);
  });

  it("type 은 받지 않고, 억지로 넘겨도 button 이다", () => {
    // @ts-expect-error type 은 받지 않는다.
    const forced = createElement(ItemButton, { type: "submit" }, SENTENCE);
    expect(root(forced).values.type).toBe("button");
  });
});
