import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  MarkdownBody,
  parseMarkdown,
  safeLinkHref,
  type MarkdownBodyProps,
  type MarkdownParse,
} from "./markdown-body";

const onLinkClick = () => {};

function render(text: string, props: Partial<MarkdownBodyProps> = {}) {
  return renderToStaticMarkup(createElement(MarkdownBody, { text, ...props }));
}

/** 콜백이 있는 그림 — 링크가 그려질 수 있는 상태에서 막혔는지 본다. */
const linked = (text: string) => render(text, { onLinkClick });
const streamed = (text: string) => render(text, { onLinkClick, streaming: true });

/** 태그를 걷어 낸 글자. 글자 참조는 React 가 만든 다섯만 되돌린다. */
function visible(html: string) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");
}

/** 요소의 이름만 순서대로. */
const elements = (html: string) => [...html.matchAll(/<([a-z0-9]+)/g)].map((match) => match[1]);
const hrefs = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1]);

describe("그리는 것", () => {
  it("문단 · 강조 · 지움줄 · 글 안 코드 · 줄바꿈 · 가로줄", () => {
    const html = render("**굵게** *기울임* ~~지움~~ `코드`  \n다음\n이어짐\n\n---");
    expect(elements(html)).toEqual(["div", "p", "strong", "em", "del", "code", "br", "hr"]);
    expect(html).toContain("<strong class=\"font-semibold\">굵게</strong>");
    expect(html).toMatch(/<del [^>]*>지움<\/del>/);
    expect(html).toMatch(/<code data-slot="markdown-inline-code"[^>]*>코드<\/code>/);
    expect(html).toContain("다음\n이어짐");
  });

  it("점 목록 · 번호 목록 · 중첩 목록", () => {
    expect(render("- a\n- b")).toMatch(/<ul class="[^"]*list-disc[^"]*"><li/);
    expect(render("1. a\n2. b")).not.toContain("start=");
    expect(render("3. a\n4. b")).toMatch(/<ol start="3"/);
    expect(elements(render("1. a\n   - b"))).toEqual(["div", "ol", "li", "div", "div", "ul", "li", "div", "div"]);
  });

  it("인용 안에 블록이 들어간다", () => {
    expect(elements(render("> 글\n>\n> - a"))).toEqual(["div", "blockquote", "p", "ul", "li", "div", "div"]);
  });

  it("표의 머리 · 행 · 정렬", () => {
    const html = render("| a | b | c | d |\n| :-- | :-: | --: | --- |\n| 1 | 2 | 3 | 4 |");
    expect(html).toMatch(/data-slot="markdown-table" role="group" aria-label="표" tabindex="0"/);
    const cells = [...html.matchAll(/<(th|td) [^>]*class="([^"]*)"[^>]*>([^<]*)</g)];
    expect(cells.map((cell) => cell[1] + cell[3])).toEqual(["tha", "thb", "thc", "thd", "td1", "td2", "td3", "td4"]);
    for (const row of [cells.slice(0, 4), cells.slice(4)]) {
      expect(row[0][2]).toContain("text-left");
      expect(row[1][2]).toContain("text-center");
      expect(row[2][2]).toContain("text-right");
      expect(row[3][2]).not.toMatch(/text-(center|right)/);
    }
  });

  it("작업 목록은 체크박스 없이 글자로 한 번만 보인다", () => {
    for (const text of ["- [ ] 할 일\n- [x] 한 일", "- [ ] 할 일\n\n- [x] 한 일"]) {
      const html = render(text);
      expect(html).not.toContain("<input");
      expect(visible(html)).toBe("[ ]할 일[x]한 일");
    }
  });

  it("물결표 하나는 지움줄이 아니다", () => {
    const html = render("약 10~20명, 30~40명");
    expect(html).not.toContain("<del");
    expect(visible(html)).toBe("약 10~20명, 30~40명");
  });

  it("빈 글과 공백뿐인 글은 루트만 그린다", () => {
    for (const text of ["", "  \n\n \t\n"]) {
      expect(elements(render(text))).toEqual(["div"]);
      expect(parseMarkdown(text, false).blocks).toEqual([]);
    }
  });
});

describe("제목 단계", () => {
  const text = "# a\n\n## b\n\n###### c";
  const headings = (html: string) => [...html.matchAll(/<(h\d) [^>]*data-depth="(\d)"/g)].map((m) => m[1] + ":" + m[2]);

  it("기본값은 h3 부터이고 h6 에서 멈춘다", () => {
    expect(headings(render(text))).toEqual(["h3:1", "h4:2", "h6:6"]);
  });
  it("headingLevel 로 내린다", () => {
    expect(headings(render(text, { headingLevel: 2 }))).toEqual(["h2:1", "h3:2", "h6:6"]);
  });
});

describe("코드 블록", () => {
  const parts = (html: string) => ({
    head: html.match(/data-slot="markdown-code-language"[^>]*>([^<]*)</)?.[1],
    scroll: html.match(/data-slot="markdown-code-scroll" role="group" aria-label="([^"]*)" tabindex="0"/)?.[1],
    button: html.match(/<button[^>]*aria-label="([^"]*)"/)?.[1],
  });

  it("언어가 있으면 이름에 쓰고, 정보 문자열은 첫 낱말만 쓴다", () => {
    const names = { head: "ts", scroll: "ts 코드", button: "ts 코드 복사" };
    expect(parts(render("```ts\nx\n```"))).toEqual(names);
    expect(parts(render('```ts title="x"\nx\n```'))).toEqual(names);
  });

  it("언어가 없거나 들여쓴 코드면 labels.code 다", () => {
    const names = { head: "코드", scroll: "코드", button: "코드 복사" };
    expect(parts(render("```\nx\n```"))).toEqual(names);
    expect(parts(render("    x"))).toEqual(names);
  });

  it("코드 안의 HTML 과 글자 참조는 쓴 그대로 보인다", () => {
    const html = render("```\n<b>x</b> &amp; &#39;\n```\n\n`<i> &amp;`");
    expect(html).toContain("<code>&lt;b&gt;x&lt;/b&gt; &amp;amp; &amp;#39;</code>");
    expect(html).toContain("&lt;i&gt; &amp;amp;</code>");
  });
});

describe("HTML", () => {
  it("요소와 속성이 되지 않고 글자로 보인다", () => {
    const text = [
      '<div onclick="x()">블록</div>',
      "글 <b>굵게</b> <img src=x onerror=alert(1)> <a href='https://a.example'>a</a>",
      "<script>alert(1)</script>",
      "<iframe src=\"javascript:alert(1)\"></iframe>",
      "- <svg onload=alert(1)>\n",
      "| <style>*{}</style> |\n| --- |\n| <b>칸</b> |",
      "# <u>제목</u>",
    ].join("\n\n");
    const html = linked(text);
    for (const name of ["script", "img", "b", "iframe", "svg", "style", "u", "a"]) {
      expect(elements(html), name).not.toContain(name);
    }
    // 태그 안에는 이벤트 속성이 없고, 글자로만 있다.
    expect(html.match(/<[^>]*\son[a-z]+=/g)).toBeNull();
    expect(html).toContain("&lt;b&gt;굵게&lt;/b&gt;");
    expect(visible(html)).toContain("<script>alert(1)</script>");
    expect(visible(html)).toContain("<img src=x onerror=alert(1)>");
  });

  it("글자 참조로 숨긴 태그도 요소가 되지 않는다", () => {
    const html = linked("&lt;script&gt;alert(1)&lt;/script&gt; &#60;img src=x&#62; &#x3c;b&#x3e;");
    expect(elements(html)).toEqual(["div", "p"]);
    expect(visible(html)).toBe("<script>alert(1)</script> <img src=x> <b>");
  });

  it("아는 글자 참조만 바꾸고 나머지는 그대로 둔다", () => {
    expect(visible(render("a &amp; b &lt; c &#39; &#x27; &unknown;"))).toBe("a & b < c ' ' &unknown;");
    expect(visible(render("&constructor; &toString;"))).toBe("&constructor; &toString;");
    expect(visible(render("&#0; &#xD800; &#x110000;"))).toBe("\ufffd \ufffd \ufffd");
  });

  it("해석기가 버티지 못할 만큼 깊은 글은 글자 그대로 보인다", () => {
    const text = ">".repeat(20000);
    for (const streaming of [true, false]) expect(visible(render(text, { streaming }))).toBe(text);
  });
});

describe("링크", () => {
  it("주소 · rel 만 달고 target · title 은 달지 않는다", () => {
    const html = linked('[a](https://a.example/x "제목")');
    const tag = html.match(/<a [^>]*>/)?.[0] ?? "";
    expect(tag).toContain('href="https://a.example/x"');
    expect(tag).toContain('rel="noopener noreferrer"');
    expect(tag).not.toMatch(/target=|title=/);
  });

  it("자동 링크 — 꺾쇠 · 맨 주소 · 전자우편", () => {
    expect(hrefs(linked("<https://a.example/x> https://b.example/y me@c.example <me@d.example>"))).toEqual([
      "https://a.example/x",
      "https://b.example/y",
      "mailto:me@c.example",
      "mailto:me@d.example",
    ]);
  });

  it("콜백이 없으면 링크를 그리지 않는다", () => {
    const html = render("[a](https://a.example) <https://b.example> ![c](https://c.example/c.png) [d][1]\n\n[1]: https://d.example");
    expect(html).not.toContain("<a");
    expect(visible(html)).toBe("a https://b.example c d");
  });

  it("링크 안의 그림과 주소는 글자다 — a 가 겹치지 않는다", () => {
    const badge = linked("[![배지](https://i.example/a.png)](https://o.example/)");
    expect(hrefs(badge)).toEqual(["https://o.example/"]);
    expect(visible(badge)).toBe("배지");
    expect(hrefs(linked("[a <https://in.example> b](https://o.example/)"))).toEqual(["https://o.example/"]);
  });

  /** 브라우저가 실행하거나 문서를 바꾸는 주소와 그 변장. 모두 어떤 문법으로 와도 링크가 되면 안 된다. */
  const HOSTILE = [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,x",
    "DATA:text/html;base64,PHNjcmlwdD4=",
    "vbscript:x",
    "VBScript:x",
    "file:///etc/passwd",
    "blob:https://a.example/x",
    "javascript&colon;alert(1)",
    "javascript&#58;alert(1)",
    "&#106;avascript:alert(1)",
    "&#x6A;avascript:alert(1)",
    "java&Tab;script:alert(1)",
    "java&#10;script:alert(1)",
    "data&#x3a;text/html,x",
    "javascript&amp;colon;alert(1)",
    "javascript&amp;#58;alert(1)",
    "&amp;#106;avascript:alert(1)",
    "&#38;#x6A;avascript:alert(1)",
    "&nbsp;javascript:alert(1)",
    "&#1;javascript:alert(1)",
    "&#x64;ata:text/html,x",
    "&#118;bscript:x",
    "https://a.example&#10;/x",
    "https://user&#64;evil.example/",
    "https:&#47;&#47;user&#58;pw&#64;evil.example/",
    "vbscript&colon;x",
    "javascript%3Aalert(1)",
    "\u0001javascript:alert(1)",
    "java\u0000script:alert(1)",
    "\u00a0javascript:alert(1)",
    "\u200bjavascript:alert(1)",
    "\ufeffjavascript:alert(1)",
    "//evil.example",
    "/rel",
    "#x",
  ];
  const FORMS: [string, (href: string) => string][] = [
    ["링크", (href) => `[글](${href})`],
    ["앞뒤 공백", (href) => `[글](  ${href}  )`],
    ["꺾쇠 주소", (href) => `[글](<${href}>)`],
    ["꺾쇠 안 공백과 탭", (href) => `[글](< \t${href} >)`],
    ["제목이 있는 링크", (href) => `[글](${href} "제목")`],
    ["자동 링크", (href) => `<${href}>`],
    ["참조 링크", (href) => `[글][1]\n\n[1]: ${href}`],
    ["참조 링크(꺾쇠)", (href) => `[글][1]\n\n[1]: <${href}>`],
    ["짧은 참조 링크", (href) => `[글]\n\n[글]: ${href}`],
    ["그림", (href) => `![글](${href})`],
    ["참조 그림", (href) => `![글][1]\n\n[1]: ${href}`],
    ["링크 안의 그림", (href) => `[![글](${href})](${href})`],
  ];

  it.each(FORMS)("위험한 주소는 %s(으)로 와도 링크가 되지 않는다", (_, form) => {
    for (const href of HOSTILE) {
      for (const html of [linked(form(href)), streamed(form(href)), streamed(form(href).slice(0, -1))]) {
        // "<" 로 시작하는 주소 조각이 글자로 남는 것은 괜찮다. 요소와 href 속성이 없어야 한다.
        expect(elements(html), JSON.stringify(href)).not.toContain("a");
        expect(elements(html), JSON.stringify(href)).not.toContain("img");
        expect(html.match(/<[^>]*\s(href|src)=/), JSON.stringify(href)).toBeNull();
      }
    }
  });

  it("같은 문법에 안전한 주소를 넣으면 링크가 된다", () => {
    for (const [name, form] of FORMS) {
      expect(hrefs(linked(form("https://a.example/x"))), name).toEqual(["https://a.example/x"]);
    }
  });
});

describe("링크의 주소와 이름", () => {
  it("주소의 글자 참조를 한 번만 풀어 넘긴다", () => {
    const forms = ["[x](URL)", "![x](URL)", "<URL>", "[x][1]\n\n[1]: URL"];
    for (const form of forms) {
      for (const [url, href] of [
        ["https://a.example/?q=1&amp;y=2", "https://a.example/?q=1&amp;y=2"],
        ["https://a.example/?q=1&#38;y=2", "https://a.example/?q=1&amp;y=2"],
        ["https://a.example/?q=1&amp;amp;y=2", "https://a.example/?q=1&amp;amp;y=2"],
      ]) {
        // 오른쪽은 React 가 속성에 쓴 꼴이다 — &amp; 하나가 글자 & 하나다.
        expect(hrefs(linked(form.replace("URL", url))), form + url).toEqual([href]);
      }
    }
  });

  it("그리고 나면 보이는 글자가 없는 링크도 주소를 보인다", () => {
    for (const empty of ["**&nbsp;**", "` `", "*\u200b*", "~~**&#8203;**~~"]) {
      const html = linked(`[${empty}](https://a.example/?a=1&amp;b=2)`);
      expect(hrefs(html), empty).toEqual(["https://a.example/?a=1&amp;b=2"]);
      expect(visible(html), empty).toBe("https://a.example/?a=1&b=2");
    }
    for (const [label, seen] of [["**굵게**", "굵게"], ["`&nbsp;`", "&nbsp;"], ["\\*", "*"], ["<b>", "<b>"], ["![](x)", "그림"]]) {
      expect(visible(linked(`[${label}](https://a.example/)`)), label).toBe(seen);
    }
  });

  it("링크가 되지 못할 주소는 이름 대신 보이지 않는다", () => {
    expect(visible(streamed("글 \\!["))).toBe("글 !");
    expect(visible(linked("글 [](javascript:alert(1))"))).toBe("글 ");
  });

  it("보이는 글자가 없는 링크는 주소를 이름으로 보인다", () => {
    for (const empty of ["", " ", "&nbsp;", "\u200b", "&#8203;", "\u3164"]) {
      const html = linked(`[${empty}](https://a.example/x)`);
      expect(hrefs(html), JSON.stringify(empty)).toEqual(["https://a.example/x"]);
      expect(visible(html), JSON.stringify(empty)).toBe("https://a.example/x");
    }
    expect(visible(linked("[글](https://a.example/x)"))).toBe("글");
    expect(visible(linked("[![](https://i.example/a.png)](https://a.example/x)"))).toBe("그림");
  });
});

describe("safeLinkHref", () => {
  it.each([
    ["https://a.b/c", "https://a.b/c"],
    ["HTTP://A.B", "http://a.b/"],
    ["mailto:a@b.co", "mailto:a@b.co"],
    [" https://a.b", "https://a.b/"],
    ["\n\thttps://a.b\t", "https://a.b/"],
  ])("%j 는 %j 가 된다", (input, output) => {
    expect(safeLinkHref(input)).toBe(output);
  });

  it.each([
    "javascript:alert(1)",
    " JAVASCRIPT:alert(1)",
    "java\tscript:x",
    "java\nscript:x",
    "\u0001javascript:x",
    "javascript&colon;x",
    "data:text/html,x",
    "vbscript:x",
    "file:///etc/passwd",
    "tel:1",
    "myapp://x",
    "//a.b",
    "/x",
    "#x",
    "http:/a.b",
    "https:a.b",
    "https://",
    "https://a.b/한글 x",
    "https://a.b/\tx",
    "https://a.b/\u0000",
    "https://a.b/\u007f",
    "https://user:pw@a.b/",
    "https://user@a.b/",
    "",
    "   ",
  ])("%j 는 null 이다", (input) => {
    expect(safeLinkHref(input)).toBeNull();
  });
});

describe("지움줄", () => {
  it("링크 주소와 글 안 코드 속의 물결표는 닫는 표식이 아니다", () => {
    expect(hrefs(linked("~~see [doc](https://a.example/~~a)~~"))).toEqual(["https://a.example/~~a"]);
    expect(render("~~a `b~~c` d~~")).toMatch(/<del [^>]*>a <code [^>]*>b~~c<\/code> d<\/del>/);
    expect(render("값을 ~~지움~~은")).toMatch(/<del [^>]*>지움<\/del>은/);
  });

  it("닫히지 않은 표식이 많아도 오래 걸리지 않는다", () => {
    const started = performance.now();
    parseMarkdown("~~a ".repeat(25000), false);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe("상한", () => {
  const table = (columns: number, rows: number) =>
    `|${"a|".repeat(columns)}\n|${"-|".repeat(columns)}\n${"x|\n".repeat(rows)}`;

  it("10,000칸까지는 표이고, 넘으면 받은 줄 그대로 글자로 보인다", () => {
    expect(render(table(10, 1000)).match(/<td/g)).toHaveLength(10_000);
    for (const text of [table(10, 1001), table(1000, 1000)]) {
      for (const streaming of [true, false]) {
        const html = render(`앞\n\n${text}\n# 뒤`, { streaming });
        expect(elements(html)).toEqual(["div", "p", "p", "h3"]);
        expect(html).toContain('<p class="whitespace-pre-wrap">');
        expect(visible(html)).toBe(`앞${text.trimEnd()}뒤`);
      }
    }
  });

  it("해석기가 행으로 세는 빈칸 줄도 상한에 든다", () => {
    const head = table(200, 0);
    for (const row of ["\u00a0", "\ufeff", "\u3000", "\v", "\f", "x|"]) {
      const html = render(head + `${row}\n`.repeat(200));
      expect(elements(html), JSON.stringify(row)).toEqual(["div", "p"]);
      expect(render(table(10, 0) + `${row}\n`.repeat(1000)).match(/<td/g), JSON.stringify(row)).toHaveLength(10_000);
    }
  });

  it("표 뒤의 빈 줄은 행으로 세지 않는다", () => {
    for (const after of ["\n", "\n\n\n", "\n\n뒤", "\n# 뒤"]) {
      expect(render(table(10, 1000) + after).match(/<td/g), JSON.stringify(after)).toHaveLength(10_000);
    }
  });

  it("머리와 구분 줄의 칸 수가 달라 표가 아닌 글은 길어도 문단으로 그린다", () => {
    const rest = `\n|${"-|".repeat(100)}\n${"x\n".repeat(101)}`;
    const html = render(`**머리**${rest}`);
    expect(html).toMatch(/<strong[^>]*>머리<\/strong>/);
    expect(html).not.toContain("whitespace-pre-wrap");
    expect(visible(render(`|a\\|b|${rest}`))).toMatch(/^\|a\|b\|/);
  });

  it("상한을 넘은 블록이 맨 끝이면 받는 중에도 글자를 고치지 않는다", () => {
    for (const block of [table(100, 101), "- ".repeat(110)]) {
      for (const before of ["", "[r]: https://r.example\n\n"]) {
        const text = `${block}arr = [1,2 **굵`;
        expect(visible(streamed(before + text))).toBe(text);
      }
    }
    expect(visible(streamed("<div>\n앞 **굵"))).toBe("<div>\n앞 **굵**");
  });

  it("너무 깊은 중첩은 그 블록만 글자로 보이고 화면이 죽지 않는다", () => {
    for (const unit of ["- ", "1. ", "> ", "- > "]) {
      for (const count of [300, 1200, 1400, 1600]) {
        for (const streaming of [true, false]) {
          expect(visible(render(`${unit.repeat(count)}끝`, { streaming })), unit + count).toContain(`${unit}끝`);
        }
      }
    }
    expect(elements(render(`# 앞\n\n${"> ".repeat(300)}끝\n\n뒤`))).toEqual(["div", "h3", "p", "p"]);
  });

  it("상한 안의 중첩은 그대로 그린다", () => {
    const list = Array.from({ length: 90 }, (_, depth) => `${"  ".repeat(depth)}- a`).join("\n");
    expect(render(list).match(/<ul/g)).toHaveLength(90);
    expect(render(`${"> ".repeat(150)}a`).match(/<blockquote/g)).toHaveLength(150);
  });
});

describe("그림", () => {
  it("부르지 않고 대체 글자를 링크 규칙으로 그린다", () => {
    const text = "![그림 1](https://img.example/a.png)";
    expect(linked(text)).not.toContain("<img");
    expect(hrefs(linked(text))).toEqual(["https://img.example/a.png"]);
    expect(visible(linked(text))).toBe("그림 1");
    expect(elements(render(text))).toEqual(["div", "p"]);
    expect(visible(render(text))).toBe("그림 1");
  });

  it("대체 글자가 비면 labels.image 다", () => {
    expect(visible(render("![](https://img.example/a.png)"))).toBe("그림");
  });
});

describe("labels", () => {
  const text = "```\nx\n```\n\n| a |\n| --- |\n| 1 |\n\n![](https://img.example/a.png)";

  it("주면 그 글자를 쓴다", () => {
    const html = render(text, { labels: { code: "Code", copy: "copy", table: "Table", image: "Image" } });
    expect(html).toContain('aria-label="Code copy"');
    expect(html).toContain('aria-label="Code"');
    expect(html).toContain('aria-label="Table"');
    expect(html).toContain(">Image</p>");
  });

  it("없는 값 · 빈 글자 · 공백뿐이면 기본값이다", () => {
    const base = render(text);
    expect(base).toContain('aria-label="코드 복사"');
    for (const empty of ["", "  ", undefined]) {
      const labels = { code: empty, copy: empty, copied: empty, failed: empty, table: empty, image: empty };
      expect(render(text, { labels })).toBe(base);
    }
  });
});

describe("받는 중", () => {
  it("data-streaming 은 받는 중에만 있다", () => {
    expect(render("a", { streaming: true })).toMatch(/^<div data-slot="markdown-body" data-streaming=""/);
    expect(render("a")).not.toContain("data-streaming");
  });

  it("울타리만 온 코드 블록", () => {
    const html = streamed("글\n\n```ts");
    expect(html).toMatch(/data-slot="markdown-code-language"[^>]*>ts</);
    expect(html).toContain("<code></code>");
    expect(html).toContain('aria-label="ts 코드 복사"');
  });

  it("표는 구분 줄이 와야 표이고, 덜 온 행은 빈 칸으로 채운다", () => {
    expect(elements(streamed("| a | b |"))).toEqual(["div", "p"]);
    expect(elements(streamed("| a | b |\n| --- | --"))).toContain("table");
    const row = streamed("| a | b |\n| --- | --- |\n| 1 ");
    expect(elements(row).filter((name) => name === "td")).toHaveLength(2);
    expect(visible(row)).toBe("ab1");
  });

  it("맨 끝이 코드 블록이면 코드의 글자를 고치지 않는다", () => {
    for (const before of ["", "글\n\n", "[r]: https://r.example\n\n"]) {
      for (const code of ["arr = [1,2", "test **kwargs"]) {
        expect(streamed(`${before}    ${code}`)).toContain(`<code>${code}</code>`);
      }
    }
  });

  it("강조와 글 안 코드는 닫힌 것으로 그린다", () => {
    const html = streamed("앞 **굵게 그리고 *기울");
    expect(html).toMatch(/<strong[^>]*>굵게 그리고 <em[^>]*>기울<\/em><\/strong>/);
    expect(visible(html)).toBe("앞 굵게 그리고 기울");
    expect(streamed("글 `코")).toMatch(/<code data-slot="markdown-inline-code"[^>]*>코<\/code>/);
  });

  it("덜 온 링크와 그림은 글자만 보인다", () => {
    for (const [text, seen] of [
      ["보라 [문서](https://exam", "보라 문서"],
      ["보라 [문", "보라 문"],
      ["![대체](http://x", "대체"],
    ]) {
      expect(streamed(text)).not.toContain("<a");
      expect(visible(streamed(text))).toBe(seen);
    }
  });

  it("받는 중이 아니면 덜 닫힌 표식이 글자로 보인다", () => {
    expect(visible(render("앞 **굵게 그리고 *기울"))).toBe("앞 **굵게 그리고 *기울");
  });
});

/** 그림에 쓰이는 것만 견준다 — 읽은 글과 토큰 나무. */
const shape = (parsed: MarkdownParse) => parsed.blocks.map((block) => [block.lexed, block.tokens]);

const DOCUMENTS: Record<string, string> = {
  "목록 안의 코드 · 표 · 인용": `앞글 **굵게** 와 [링크](https://a.example).

# 제목

1. 하나
2. 둘
   - 안쪽

     \`\`\`js
     const x = 1

     \`\`\`
3. 셋

> 인용
이어진 줄
> - 목록

| a | b |
| --- | --: |
| 1 | 2 |
| 3 |

끝`,
  "들여쓴 코드 · setext · HTML": `제목
===

글
---

    code

    more

<div>
<b>x</b>

</div>

<!-- 주석

끝 -->

- a

  느슨한 문단
- b
***
~~~
열린 울타리
`,
  CRLF: "# a\r\n\r\n- x\r\n- y\r\n\r\n```ts\r\ncode\r\n```\r\n\r\n끝\r글",
  "앞머리 공백": "\n\n   \n    code\n\n글 `a` ~~b~~\n\n* * *\n+ x\n",
  "참조 링크": "[a][1] 글\n\n다음 [b]\n\n[1]: https://r.example\n[b]: <https://b.example> '제목'\n\n[a][1] 끝",
  "빈 줄로 띄운 번호 목록": "순서:\n\n1. 하나\n\n2. 둘\n\n10. 셋\n\n끝",
  "줄이 덜 와서 다른 블록처럼 보이는 글": "문단\n#해시태그 글\n\n- a\n*강조* 글\n\n- b\n---x\n\n글\n| a | b |\n| --- | ---x\n\n> c\n**굵게**",
  "제목 밑줄이 앞 줄을 삼키는 글": "글\n2. b\n3. c\n---\n\n끝",
  "인용 안의 정의": "[r] 글\n\n다음\n\n> [r]: https://q.example\n\n끝 [r]",
};

describe("parseMarkdown", () => {
  for (const [name, text] of Object.entries(DOCUMENTS)) {
    it(`늘려 가며 읽은 것이 처음부터 읽은 것과 같다 — ${name}`, () => {
      for (const streaming of [true, false]) {
        for (const step of [1, 2, 3, 7, 13]) {
          let previous: MarkdownParse | undefined;
          for (let end = step; end < text.length + step; end += step) {
            const part = text.slice(0, end);
            previous = parseMarkdown(part, streaming, previous);
            expect(shape(previous), JSON.stringify(part)).toEqual(shape(parseMarkdown(part, streaming)));
          }
          const done = parseMarkdown(text, false, previous);
          expect(shape(done)).toEqual(shape(parseMarkdown(text, false)));
        }
      }
    });
  }

  it("읽은 글이 같은 앞 블록은 같은 객체다", () => {
    const text = DOCUMENTS["목록 안의 코드 · 표 · 인용"];
    let previous = parseMarkdown("", true);
    let kept = 0;
    for (let end = 1; end <= text.length; end++) {
      const next = parseMarkdown(text.slice(0, end), true, previous);
      const count = Math.min(previous.blocks.length, next.blocks.length) - 1;
      for (let index = 0; index < count; index++) {
        if (next.blocks[index].lexed !== previous.blocks[index].lexed) continue;
        expect(next.blocks[index]).toBe(previous.blocks[index]);
        kept++;
      }
      previous = next;
    }
    expect(kept).toBeGreaterThan(text.length);
  });

  it("긴 글이 늘어날 때 끝의 몇 블록만 다시 읽는다", () => {
    const text = "## 제목\n\n문단 **굵게**\n\n- a\n- b\n\n".repeat(200);
    const first = parseMarkdown(text, true);
    expect(text.length - first.openStart).toBeLessThan(40);
    const next = parseMarkdown(`${text}끝`, true, first);
    expect(next.blocks.slice(0, 590).every((block, index) => block === first.blocks[index])).toBe(true);
  });

  it("앞 글과 이어지지 않으면 처음부터 읽는다", () => {
    const previous = parseMarkdown("# a\n\nb\n\nc", true);
    expect(shape(parseMarkdown("다른 글", true, previous))).toEqual(shape(parseMarkdown("다른 글", true)));
  });

  it("참조 정의가 오면 앞 문단의 링크가 풀리고 정의 줄은 그려지지 않는다", () => {
    const before = "[a][1] 글\n\n다음\n\n";
    const text = `${before}[1]: https://r.example`;
    let previous: MarkdownParse | undefined;
    for (let end = 1; end <= text.length; end++) previous = parseMarkdown(text.slice(0, end), false, previous);
    expect(parseMarkdown(before, false).defs).toBe("");
    expect(previous!.defs).not.toBe("");
    const paragraph = previous!.blocks[0].tokens[0] as { tokens: { type: string; href: string }[] };
    expect(paragraph.tokens[0]).toMatchObject({ type: "link", href: "https://r.example" });
    expect(visible(linked(text))).toBe("a 글다음");
  });

  it("받는 중에 고친 참조 주소는 끝난 뒤의 defs 와 다르다", () => {
    // 블록은 읽은 글과 defs 가 같으면 다시 그리지 않는다. 주소가 달라졌으면 defs 도 달라야 한다.
    const text = "[x][ref]\n\n[ref]: https://a[b.net/path";
    const during = parseMarkdown(text, true);
    const done = parseMarkdown(text, false, during);
    const href = (parsed: MarkdownParse) => (parsed.blocks[0].tokens[0] as { tokens: { href: string }[] }).tokens[0].href;
    expect(href(during)).not.toBe(href(done));
    expect(during.defs).not.toBe(done.defs);
  });

  it("CRLF 는 LF 와 같은 블록을 낸다", () => {
    const text = "a\r\nb\r\n\r\n- x";
    expect(shape(parseMarkdown(text, false))).toEqual(shape(parseMarkdown(text.replaceAll("\r\n", "\n"), false)));
  });
});
