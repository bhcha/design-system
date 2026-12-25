import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "./alert";

const ENTITIES: Record<string, string> = { "&amp;": "&", "&gt;": ">", "&lt;": "<", "&#x27;": "'", "&quot;": '"' };

/** 그린 결과의 바깥 태그 이름 · 속성(적힌 차례대로) · class 낱말. */
function root(element: ReactElement) {
  const [, tag, rest] = renderToStaticMarkup(element).match(/^<([a-z]+)([^>]*)>/) ?? [];
  const attributes = [...(rest ?? "").matchAll(/([a-z-]+)="([^"]*)"/g)].map(
    ([, name, value]) => [name, value.replaceAll(/&(?:amp|gt|lt|#x27|quot);/g, (entity) => ENTITIES[entity])] as const,
  );
  const values = Object.fromEntries(attributes);
  return { tag, names: attributes.map(([name]) => name), values, words: (values.class ?? "").split(" ") };
}

/** AlertAction 을 흐름 안으로 옮기기 전(7017b1a)의 class 글자. */
const ALERT_BASE =
  "group/alert relative grid w-full gap-0.5 rounded-lg border px-2.5 py-2 text-left text-sm has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4";
const ALERT_DEFAULT = "bg-card text-card-foreground";
const ALERT_DESTRUCTIVE =
  "bg-card text-destructive *:data-[slot=alert-description]:text-destructive/90 *:[svg]:text-current";
const TITLE_BASE =
  "font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground";
const DESCRIPTION_BASE =
  "text-sm text-balance text-muted-foreground md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4";

/** AlertAction 이 있을 때만 걸리던 낱말. 새 조건으로 바뀌며 빠졌다. */
const REMOVED = ["has-data-[slot=alert-action]:relative", "has-data-[slot=alert-action]:pr-18"];

describe("동작 없는 Alert 는 그대로다", () => {
  it.each<{ name: string; element: ReactElement; base: string; removed: string[]; tone: string[] }>([
    { name: "Alert default", element: createElement(Alert), base: `${ALERT_BASE} ${ALERT_DEFAULT}`, removed: REMOVED, tone: [] },
    {
      name: "Alert destructive",
      element: createElement(Alert, { variant: "destructive" }),
      // 바탕에도 있는 *:[svg]:text-current 는 tailwind-merge 가 뒤의 것만 남긴다.
      base: `${ALERT_BASE.replace(" *:[svg]:text-current", "")} ${ALERT_DESTRUCTIVE}`,
      removed: REMOVED,
      tone: ["tone-app:border-status-danger/35", "tone-app:bg-status-danger-soft"],
    },
    { name: "AlertTitle", element: createElement(AlertTitle), base: TITLE_BASE, removed: [], tone: [] },
    { name: "AlertDescription", element: createElement(AlertDescription), base: DESCRIPTION_BASE, removed: [], tone: [] },
  ])("$name 에 더한 class 는 모두 직계 AlertAction 을 조건으로 하고, 나머지는 차례까지 전과 같다", ({ element, base, removed, tone }) => {
    const { words } = root(element);
    const before = base.split(" ");
    // 앱 톤(design.md 적용 차이 22)에서만 듣는 class 는 경우마다 정확한 목록으로 따로 본다.
    expect(words.filter((word) => word.startsWith("tone-app:"))).toEqual(tone);
    const added = words.filter((word) => !before.includes(word) && !tone.includes(word));

    expect(added.length).toBeGreaterThan(0);
    expect(
      added.filter((word) => !(word.includes("has-[>[data-slot=") && word.includes("[data-slot=alert-action]]"))),
    ).toEqual([]);
    expect(before.filter((word) => !words.includes(word))).toEqual(removed);
    expect(words.filter((word) => before.includes(word))).toEqual(before.filter((word) => !removed.includes(word)));
  });

  it("바깥 속성의 차례와 role, 자식의 차례가 전과 같다", () => {
    const element = createElement(
      Alert,
      null,
      createElement(AlertTitle, null, "제목"),
      createElement(AlertDescription, null, "설명"),
    );
    const alert = root(element);

    expect(alert.tag).toBe("div");
    expect(alert.names).toEqual(["data-slot", "role", "class"]);
    expect(alert.values.role).toBe("alert");
    expect(renderToStaticMarkup(element).replaceAll(/ class="[^"]*"/g, "")).toBe(
      '<div data-slot="alert" role="alert"><div data-slot="alert-title">제목</div><div data-slot="alert-description">설명</div></div>',
    );
  });

  it("role 을 덮어쓸 수 있다", () => {
    expect(root(createElement(Alert, { role: "status" })).values.role).toBe("status");
  });
});

describe("AlertAction", () => {
  it("흐름 안의 div 이고 자리를 고정하는 class 가 없다", () => {
    const action = root(createElement(AlertAction));

    expect(action.tag).toBe("div");
    expect(action.values["data-slot"]).toBe("alert-action");
    for (const word of ["absolute", "top-2", "right-2"]) expect(action.words).not.toContain(word);
    expect(action.words).toEqual(expect.arrayContaining(["flex", "flex-wrap", "max-w-full"]));
  });

  it("className 은 기존 class 뒤에 붙는다", () => {
    const plain = root(createElement(AlertAction));
    const custom = root(createElement(AlertAction, { className: "mt-4" }));
    expect(custom.words).toEqual([...plain.words, "mt-4"]);
  });
});
