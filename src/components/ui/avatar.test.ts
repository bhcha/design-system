import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as avatar from "./avatar";

const { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage } = avatar;

/** 그린 결과에서 data-slot 이 slot 인 요소의 태그 이름과 속성. */
function part(element: ReactElement, slot: string) {
  const tags = [...renderToStaticMarkup(element).matchAll(/<([a-z]+)((?: [a-z-]+="[^"]*")*)>/g)];
  const found = tags.filter(([, , rest]) => rest.includes(` data-slot="${slot}"`));
  expect(found, `data-slot="${slot}" 인 요소는 하나다`).toHaveLength(1);
  const [, tag, rest] = found[0];
  const values: Record<string, string> = Object.fromEntries(
    [...rest.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, name, value]) => [
      name,
      value.replaceAll("&gt;", ">").replaceAll("&amp;", "&"),
    ]),
  );
  return { tag, values };
}

/** 네모 · xl · 채운 색을 더하기 전(f00eb1f)의 class 글자. */
const BEFORE = {
  avatar:
    "group/avatar relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken data-[size=lg]:size-10 data-[size=sm]:size-6 dark:after:mix-blend-lighten",
  "avatar-image": "aspect-square size-full rounded-full object-cover",
  "avatar-fallback":
    "flex size-full items-center justify-center rounded-full bg-muted text-sm text-muted-foreground group-data-[size=sm]/avatar:text-xs",
  "avatar-badge":
    "absolute right-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground bg-blend-color ring-2 ring-background select-none group-data-[size=sm]/avatar:size-2 group-data-[size=sm]/avatar:[&>svg]:hidden group-data-[size=default]/avatar:size-2.5 group-data-[size=default]/avatar:[&>svg]:size-2 group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2",
  "avatar-group":
    "group/avatar-group flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background",
  "avatar-group-count":
    "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground ring-2 ring-background group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6 [&>svg]:size-4 group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 group-has-data-[size=sm]/avatar-group:[&>svg]:size-3",
} as const;

/** 새 값에서만 듣는 변형. 덧붙인 class 는 모두 이 가운데 하나로 시작해야 기본 모양이 그대로다. */
const NEW_VALUE_ONLY =
  /^(group-has-|group-|has-\[)?(data-)?\[(shape=square|size=xl|tone=violet|data-tone=violet)\]/;

function expectBeforeThenNewValuesOnly(className: string, before: string) {
  expect(className.startsWith(before)).toBe(true);
  const added = className.slice(before.length).split(" ").filter(Boolean);
  expect(added.filter((word) => !NEW_VALUE_ONLY.test(word))).toEqual([]);
}

describe("Avatar", () => {
  it("기본값은 원형 default 이고 전의 class 뒤에 새 값 전용 class 만 붙는다", () => {
    const { tag, values } = part(createElement(Avatar), "avatar");

    expect(tag).toBe("span");
    expect(values["data-shape"]).toBe("circle");
    expect(values["data-size"]).toBe("default");
    expectBeforeThenNewValuesOnly(values.class, BEFORE.avatar);
  });

  it.each([
    { slot: "avatar-fallback", element: createElement(Avatar, null, createElement(AvatarFallback, null, "AT")) },
    { slot: "avatar-badge", element: createElement(AvatarBadge) },
    { slot: "avatar-group", element: createElement(AvatarGroup) },
    { slot: "avatar-group-count", element: createElement(AvatarGroupCount) },
  ] as const)("$slot 은 전의 class 뒤에 새 값 전용 class 만 붙는다", ({ slot, element }) => {
    expectBeforeThenNewValuesOnly(part(element, slot).values.class, BEFORE[slot]);
  });

  it("avatar-image 는 전의 class 뒤에 새 값 전용 class 만 붙는다", () => {
    // 사진은 브라우저에서 다 받은 뒤에만 그려지므로 서버 HTML 대신 넘기는 속성을 본다.
    const { props } = AvatarImage({ src: "/a.svg", alt: "" }) as ReactElement<Record<string, string>>;

    expect(props["data-slot"]).toBe("avatar-image");
    expectBeforeThenNewValuesOnly(props.className, BEFORE["avatar-image"]);
  });

  it("shape · size · tone 은 data 속성으로 나간다", () => {
    const element = createElement(
      Avatar,
      { shape: "square", size: "xl" },
      createElement(AvatarFallback, { tone: "violet" }, "G"),
    );

    expect(part(element, "avatar").values).toMatchObject({ "data-shape": "square", "data-size": "xl" });
    expect(part(element, "avatar-fallback").values["data-tone"]).toBe("violet");
  });

  it("tone 을 주지 않은 대체 글자는 muted 다", () => {
    const element = createElement(Avatar, null, createElement(AvatarFallback, null, "AT"));

    expect(part(element, "avatar-fallback").values["data-tone"]).toBe("muted");
  });

  it("역할 · 이름 · className 은 뿌리에 그대로 전달되고, 주지 않으면 역할이 없다", () => {
    const named = part(createElement(Avatar, { role: "img", "aria-label": "길동", className: "mt-2" }), "avatar").values;
    expect(named).toMatchObject({ role: "img", "aria-label": "길동" });
    expect(named.class.split(" ")).toContain("mt-2");

    expect(part(createElement(Avatar, { "aria-hidden": true }), "avatar").values["aria-hidden"]).toBe("true");
    expect(part(createElement(Avatar), "avatar").values).not.toHaveProperty("role");
  });

  it("내보내는 이름은 여섯 개 그대로다", () => {
    expect(Object.keys(avatar).sort()).toEqual([
      "Avatar",
      "AvatarBadge",
      "AvatarFallback",
      "AvatarGroup",
      "AvatarGroupCount",
      "AvatarImage",
    ]);
  });
});
