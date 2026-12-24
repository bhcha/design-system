import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PromoBanner, type PromoBannerProps } from "./promo-banner";

function render(props: PromoBannerProps) {
  return renderToStaticMarkup(createElement(PromoBanner, props));
}

function count(html: string, part: string) {
  return html.split(part).length - 1;
}

/** 여는 태그 하나 — data-slot 으로 찾는다. 없으면 undefined. */
function tag(html: string, slot: string) {
  return html.match(new RegExp(`<[a-z0-9]+ [^>]*data-slot="${slot}"[^>]*>`))?.[0];
}

/** aria-labelledby 가 가리키는 두 요소의 태그 이름과 글자. 마크업에 없는 id 는 undefined 로 드러난다. */
function labelled(html: string) {
  const ids = tag(html, "promo-banner")?.match(/aria-labelledby="([^"]*)"/)?.[1].split(" ") ?? [];
  return ids.map((id) => {
    const found = html.match(new RegExp(`<([a-z0-9]+)(?: [^>]*)? id="${id}"[^>]*>([^<]*)<`));
    return found ? { tag: found[1], text: found[2] } : undefined;
  });
}

const TITLE = "팀 요금제 첫 달 무료";
const ACTION = createElement("a", { href: "/plans", "data-probe": "action" }, "자세히 보기");
const EMPTY_TITLES = [undefined, null, "", "   "];

describe("PromoBanner — 내용이 있을 때", () => {
  it.each([
    { kind: "notice", badge: "안내" },
    { kind: "ad", badge: "광고" },
  ] as const)("kind=$kind 는 배지 '$badge' 와 제목으로 이름 붙은 section 이다", ({ kind, badge }) => {
    const html = render({ kind, title: TITLE, description: "본문 한 줄", action: ACTION });
    const root = tag(html, "promo-banner");

    expect(html.startsWith("<section ")).toBe(true);
    expect(root).toContain('data-state="filled"');
    expect(root).toContain(`data-kind="${kind}"`);
    expect(labelled(html).map((part) => part?.text)).toEqual([badge, TITLE]);
    expect(html).toContain(`${tag(html, "promo-banner-description")}본문 한 줄</p>`);
    expect(count(html, 'data-probe="action"')).toBe(1);
    expect(html).toMatch(/data-slot="promo-banner-action"[^>]*><a [^>]*data-probe="action"/);
  });

  it("본문 · 동작 · 그림을 주지 않으면 그 자리가 없다", () => {
    const html = render({ kind: "notice", title: TITLE });

    expect(tag(html, "promo-banner-description")).toBeUndefined();
    expect(tag(html, "promo-banner-action")).toBeUndefined();
    expect(tag(html, "promo-banner-media")).toBeUndefined();
  });

  it("그림은 promo-banner-media 안에 한 번 나온다", () => {
    const media = createElement("img", { src: "/x.svg", alt: "" });
    const html = render({ kind: "ad", title: TITLE, media });

    expect(count(html, "<img ")).toBe(1);
    expect(html).toContain(`${tag(html, "promo-banner-media")}<img `);
  });

  it("제목은 기본이 p 이고 headingLevel 을 주면 그 제목 요소이며, 이름은 어느 쪽이든 이어진다", () => {
    expect(labelled(render({ kind: "ad", title: TITLE }))[1]).toEqual({ tag: "p", text: TITLE });
    expect(labelled(render({ kind: "ad", title: TITLE, headingLevel: 3 }))[1]).toEqual({
      tag: "h3",
      text: TITLE,
    });
  });

  it("띠 둘의 id 넷이 모두 다르다", () => {
    const html = renderToStaticMarkup(
      createElement(
        Fragment,
        null,
        createElement(PromoBanner, { kind: "ad", title: "하나" }),
        createElement(PromoBanner, { kind: "ad", title: "둘" }),
      ),
    );
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);

    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });
});

describe("PromoBanner — 내용이 없을 때", () => {
  it.each(EMPTY_TITLES)("title=%j 이고 reserve 가 없으면 아무것도 그리지 않는다", (title) => {
    expect(render({ kind: "ad", title, description: "본문", action: ACTION })).toBe("");
  });

  it.each(EMPTY_TITLES)("title=%j 이고 reserve 면 보조 기술에 보이지 않는 자리만 있다", (title) => {
    const html = render({
      kind: "ad",
      title,
      reserve: true,
      description: "본문",
      action: ACTION,
      media: createElement("img", { src: "/x.svg", alt: "" }),
      onClose: () => undefined,
    });
    const root = tag(html, "promo-banner");

    expect(html.startsWith("<div ")).toBe(true);
    expect(root).toContain('aria-hidden="true"');
    expect(root).toContain('data-state="reserved"');
    for (const part of ["<section", "aria-labelledby", " id=", "<button", "role=", "본문", "data-probe", "<img"]) {
      expect(html).not.toContain(part);
    }
  });
});

describe("PromoBanner — reserve 의 자리 잡이", () => {
  it.each([
    { reserveLines: undefined, lines: 3 },
    { reserveLines: 2, lines: 3 },
    { reserveLines: 1, lines: 2 },
  ] as const)("reserveLines=$reserveLines 면 글 줄이 $lines 개이고 내용이 있든 없든 같다", ({ reserveLines, lines }) => {
    const sizers = [undefined, TITLE].map((title) => {
      const html = render({ kind: "ad", title, reserve: true, reserveLines });
      expect(count(html, 'data-slot="promo-banner-sizer"')).toBe(1);
      expect(tag(html, "promo-banner-sizer")).toContain('aria-hidden="true"');
      expect(count(html, "<span>\u00a0</span>")).toBe(lines);
      return html.slice(html.indexOf(tag(html, "promo-banner-sizer")!)).split('<div data-slot="promo-banner-body"')[0];
    });

    // 자리만 있을 때는 바깥 div 의 닫는 태그가 하나 더 붙는다.
    expect(sizers[0]).toBe(`${sizers[1]}</div>`);
  });

  it("reserve 가 없으면 자리 잡이가 없다", () => {
    expect(tag(render({ kind: "ad", title: TITLE }), "promo-banner-sizer")).toBeUndefined();
  });
});

describe("PromoBanner — 닫기와 글자", () => {
  /** 닫기 버튼의 이름. 버튼이 하나가 아니면 던진다. */
  function closeName(html: string) {
    expect(count(html, "<button")).toBe(1);
    return html.match(/<button[^>]* aria-label="([^"]*)"/)?.[1];
  }

  it("onClose 를 넘기면 '닫기' 버튼이 하나 있고, 넘기지 않으면 버튼이 없다", () => {
    expect(closeName(render({ kind: "ad", title: TITLE, onClose: () => undefined }))).toBe("닫기");
    expect(render({ kind: "ad", title: TITLE })).not.toContain("<button");
  });

  it("labels 로 배지와 닫기 이름을 바꾸고, labels 는 DOM 에 나오지 않는다", () => {
    const html = render({
      kind: "ad",
      title: TITLE,
      labels: { ad: "AD", close: "Dismiss" },
      onClose: () => undefined,
    });

    expect(labelled(html)[0]?.text).toBe("AD");
    expect(closeName(html)).toBe("Dismiss");
    expect(html).not.toContain("labels=");
  });

  it.each([{ ad: "", close: "   " }, { ad: undefined, close: undefined }, {}])(
    "labels=%j 처럼 비면 기본 글자를 쓴다",
    (labels) => {
      const html = render({ kind: "ad", title: TITLE, labels, onClose: () => undefined });

      expect(labelled(html)[0]?.text).toBe("광고");
      expect(closeName(html)).toBe("닫기");
    },
  );

  it("안내에는 labels.ad 가 쓰이지 않는다", () => {
    expect(labelled(render({ kind: "notice", title: TITLE, labels: { ad: "AD" } }))[0]?.text).toBe("안내");
  });
});

describe("PromoBanner — 낭독", () => {
  it.each([TITLE, undefined])("title=%j 의 마크업에 알림 역할도 낭독 영역도 없다", (title) => {
    const html = render({ kind: "ad", title, reserve: true, onClose: () => undefined });

    expect(html).not.toBe("");
    expect(html).not.toMatch(/role="(alert|status)"|aria-live/);
  });

  it("Alert 를 가져다 쓰지 않는다", () => {
    const source = readFileSync(path.join(process.cwd(), "src/components/ui/promo-banner.tsx"), "utf8");
    expect(source).not.toContain("components/ui/alert");
  });
});
