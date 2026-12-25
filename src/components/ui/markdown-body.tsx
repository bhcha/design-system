"use client"

/**
 * MarkdownBody — 모델이 쓴 마크다운 글을 대화 본문으로 그린다(이슈 #66). 클라이언트에서 돌고 Next 가 필요 없다.
 * 글은 믿을 수 없는 입력이다. HTML 은 글자로 보이고, 그림은 부르지 않으며, 링크는 onLinkClick 으로만 알린다.
 *
 * 해부도
 *   div[data-slot=markdown-body][data-streaming]
 *   ├─ h{n}[data-slot=markdown-heading][data-depth]      제목 — # 이 headingLevel 단계가 된다
 *   ├─ p · ul · ol · blockquote · hr                      문단 · 목록 · 인용 · 가로줄
 *   ├─ div[data-slot=markdown-table][role=group][tabindex=0] > table   표 — 넘치면 이 상자가 가로로 스크롤한다
 *   └─ Card muted sm[data-slot=markdown-code]             코드 블록
 *       ├─ 머리  span[data-slot=markdown-code-language] 언어 이름 · CopyButton
 *       └─ div[data-slot=markdown-code-scroll][role=group][tabindex=0] > pre > code
 *   글 안: strong · em · del · code[data-slot=markdown-inline-code] · a[data-slot=markdown-link] · br
 *
 * 토큰
 *   글자 크기와 색은 부모에게서 받는다(ChatMessage 본문 text-base text-foreground). 블록 사이 gap-3, 앱 톤 gap-2.
 *   제목 # text-xl · ## text-lg · ### 아래 text-base, 모두 font-semibold. 첫 블록이 아니면 mt-2.
 *   목록 ps-6 · 항목 gap-1 · 표식 text-charcoal. 인용 border-l-2 border-hairline-strong ps-3 text-charcoal.
 *   글 안 코드 rounded-inner bg-muted px-1 font-mono text-sm. 링크 underline underline-offset-2(색은 둘레 글자).
 *   코드 블록 Card muted sm(앱 톤 rounded-control) · 언어 font-mono text-xs text-charcoal · 코드 font-mono text-sm.
 *   표 text-sm · 머리 font-medium · 행 border-b · 칸 min-w-24. 새 색 · 곡률 · 크기 없음.
 *
 * 상태
 *   완료(기본) / 받는 중(streaming) — 받는 중에는 끝에서 덜 닫힌 강조 · 글 안 코드 · 링크를 닫힌 것으로 그린다.
 *   링크: onLinkClick 이 있고 주소가 http · https · mailto 면 링크, 아니면 글자. 링크 안의 그림 · 주소는 글자다.
 *   코드 블록: 언어 있음 / 없음(labels.code) · 복사 대기 / 복사됨 / 복사 실패.
 *
 * 키보드·ARIA
 *   링크는 a[href] 라 Tab 으로 닿고 Enter 로 누르며 화면 낭독기가 링크로 읽는다. 누르면 이동을 막고 onLinkClick 만 부른다.
 *   코드와 표의 스크롤 상자는 role=group + 이름 + tabindex=0 이라 화살표 키로 가로 스크롤한다.
 *   복사 버튼의 이름은 "{언어} {labels.code} {labels.copy}" 이고 결과는 CopyButton 의 aria-live 가 읽는다.
 *   제목은 실제 h 요소다. headingLevel(기본 3)로 페이지의 제목 구조 아래에 놓는다.
 *   aria-live 를 두지 않는다 — 낭독은 ChatMessageList 가 맡는다.
 *
 * 수용 기준
 *   - 제목 · 목록 · 표 · 인용 · 링크 · 글 안 코드 · 코드 블록(언어 이름 · 복사)이 그려진다.
 *   - 글 속 HTML 은 요소가 되지 않고 글자로 보인다. img 요소가 생기지 않는다.
 *   - 링크를 누르면 onLinkClick 이 한 번 불리고 문서는 이동하지 않는다. javascript: 주소는 링크가 되지 않는다.
 *   - 받는 중에 글이 늘어도 앞의 블록은 다시 그려지지 않고 포커스 · 복사됨 상태가 남는다.
 *   - 넓은 표와 긴 코드 줄은 자기 상자 안에서만 가로로 스크롤한다.
 *   - 색 · 곡률 · 크기는 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { Marked, Tokenizer, type Token, type Tokens } from "marked"
import remend from "remend"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { CopyButton } from "@/components/ui/copy-button"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type MarkdownBodyLabels = {
  /** 언어가 없는 코드 블록의 이름이자, 코드 스크롤 상자 이름의 뒷말. */
  code: string
  /** 복사 버튼 이름의 뒷말 — "{언어} {code} {copy}". */
  copy: string
  copied: string
  failed: string
  /** 표 스크롤 상자의 이름. */
  table: string
  /** 대체 글자가 없는 그림 자리에 보이는 글자. */
  image: string
}

const DEFAULT_LABELS: MarkdownBodyLabels = {
  code: "코드",
  copy: "복사",
  copied: "복사됨",
  failed: "복사 실패",
  table: "표",
  image: "그림",
}

/** 이름으로 쓰이는 글자라 없는 값 · 빈 글자 · 공백뿐인 글자는 기본값으로 돌린다. */
function pickLabel(value: string | undefined, fallback: string) {
  return value && value.trim() !== "" ? value : fallback
}

/** 표 하나의 칸(열 × 행) 상한. 10열 × 1,000행이라 사람이 읽을 표는 걸리지 않는다. 해석기가 모자란 칸을 채우므로 짧은 글도 수백만 칸이 된다. */
const MAX_CELLS = 10_000

const markdown = new Marked({
  gfm: true,
  breaks: false,
  tokenizer: {
    // 물결표 하나(10~20명)는 지움줄이 아니다. 둘(~~)은 해석기의 규칙(false)에 맡긴다.
    del: (src) => (/^~(?!~)/.test(src) ? undefined : false),
    // 칸을 만들기 전에 센다. 넘으면 literal 토큰으로 돌려 받은 줄 그대로 글자로 보인다.
    table(src) {
      const raw = src.includes("\n") ? this.rules.block.table.exec(src)?.[0] : undefined
      if (!raw) return false
      // 해석기와 같은 줄만 뗀다. trimEnd 는 해석기가 행으로 세는 NBSP · 전각 빈칸 줄까지 지운다.
      const lines = raw.replace(/\n+[ \t]*$/, "").split("\n")
      const columns = lines[1].match(/-+/g)?.length ?? 0
      if (columns * (lines.length - 2) <= MAX_CELLS) return false
      // 머리와 구분 줄의 칸 수가 다르면 표가 아니다 — 해석기가 문단으로 읽게 둔다.
      if (!Tokenizer.prototype.table.call(this, `${lines[0]}\n${lines[1]}\n`)) return false
      return { type: "literal", raw, text: raw } as unknown as Tokens.Table
    },
  },
})

/** 끝만 고친다 — 글 가운데를 바꾸는 규칙(물결표 · 비교 기호)과 수식은 끈다. */
const REPAIR = {
  linkMode: "text-only",
  katex: false,
  inlineKatex: false,
  singleTilde: false,
  comparisonOperators: false,
} as const

type MarkdownBlock = {
  /** 원문에서 이 블록이 시작하는 자리. 전체를 다시 읽은 결과면 -1. */
  start: number
  /** 실제로 읽은 글(받는 중의 마지막 블록은 끝을 고친 글). 같으면 같은 그림이다. */
  lexed: string
  tokens: Token[]
}

type MarkdownParse = {
  /** 받은 글 그대로. */
  input: string
  /** 줄 끝을 \n 으로 맞춘 글. */
  source: string
  streaming: boolean
  blocks: MarkdownBlock[]
  /** 다음에 다시 읽기 시작할 자리 — reopenAt 이 정한다. */
  openStart: number
  /** 참조 링크 정의를 모은 글. 비어 있지 않으면 매번 전체를 읽는다. */
  defs: string
}

/** 토큰 나무의 깊이 상한. 목록 한 겹이 둘(목록 · 항목)이라 목록 100겹이다. 사람이 쓰는 글은 열 겹 안팎이다. */
const MAX_DEPTH = 200

/** 한 층씩 내려가며 본다 — 재귀로 세면 이 검사가 먼저 넘친다. */
function tooDeep(token: Token) {
  let level: Partial<Tokens.Generic>[] = [token]
  for (let depth = 0; level.length > 0; depth++) {
    if (depth > MAX_DEPTH) return true
    level = level.flatMap((node) => [node.tokens, node.items, node.header, node.rows?.flat()].flatMap((next) => next ?? []))
  }
  return false
}

/** 중첩이 상한을 넘은 블록은 글자 그대로 보인다(그리는 재귀가 넘친다). 수천 겹이면 해석기가 예외를 던지므로 그 글 전체가 글자다. */
function lex(source: string): { tokens: Token[]; links: Record<string, unknown> } {
  try {
    const tokens = markdown.lexer(source)
    const plain = (raw: string): Token => ({ type: "literal", raw, text: raw })
    return { tokens: tokens.map((token) => (tooDeep(token) ? plain(token.raw) : token)), links: tokens.links }
  } catch {
    return { tokens: [{ type: "html", raw: source, text: source, pre: false, block: true }], links: {} }
  }
}

const isBlock = (token: Token) => token.type !== "space" && token.type !== "def"

/** 받은 글자 그대로 보이는 블록 — 코드와 상한을 넘은 블록. 받는 중에도 끝을 고치지 않는다. */
const isLiteral = (token?: Token) => token?.type === "code" || token?.type === "literal"

function lexFrom(source: string, from: number) {
  const { tokens, links } = lex(source.slice(from))
  const blocks: MarkdownBlock[] = []
  let offset = from
  for (const token of tokens) {
    const start = offset
    offset += token.raw.length
    if (isBlock(token)) blocks.push({ start, lexed: token.raw, tokens: [token] })
  }
  // 인용 · 목록 안의 정의도 글 전체에 걸리므로 맨 위 def 토큰이 아니라 해석기가 모은 표를 본다.
  const defs = Object.keys(links).length > 0 ? JSON.stringify(links) : ""
  return { blocks, defs, exact: offset === source.length }
}

/** 한 줄이나 닫는 울타리로 끝나, 뒤에 무엇이 와도 늘어나지 않는 블록. */
const CLOSED = new Set(["heading", "hr", "code"])

/**
 * 글이 늘어나면 다시 읽기 시작할 자리. 줄이 다 오기 전에는 블록의 경계가 바뀐다 —
 * "2" 는 문단이지만 "2. b" 는 앞 번호 목록의 항목이고, "#" 은 제목이지만 "#태그" 는 앞 문단의 이어진 줄이다.
 * 표는 둘째 줄까지 와야 정해지고, 제목 밑줄(---)은 빈 줄 없이 이어진 앞 줄을 모두 삼킨다.
 * 그래서 앞이 빈 줄이거나 닫힌 블록이고, 시작 뒤로 온전한 줄이 둘 이상 온 마지막 블록부터 읽는다.
 */
function reopenAt(source: string, blocks: MarkdownBlock[]) {
  const lastBreak = source.lastIndexOf("\n")
  const settled = lastBreak > 0 ? source.lastIndexOf("\n", lastBreak - 1) : -1
  for (let index = blocks.length - 1; index > 0; index--) {
    const { start } = blocks[index]
    if (start > settled) continue
    const before = blocks[index - 1]
    if (CLOSED.has(before.tokens[0].type)) return start
    const text = source.slice(before.start, start)
    if (/\n[ \t]*\n/.test(text.slice(text.trimEnd().length))) return start
  }
  return 0
}

/**
 * 글을 맨 위 블록으로 나눈다. previous 가 이 글의 앞부분이면 끝의 몇 블록만 다시 읽는다.
 * 읽은 글이 같은 블록은 이전과 같은 객체를 돌려준다.
 */
function parseMarkdown(text: string, streaming: boolean, previous?: MarkdownParse): MarkdownParse {
  const source = text.replace(/\r\n?/g, "\n")
  let kept: MarkdownBlock[] = []
  let from = 0
  if (previous && previous.defs === "" && source.startsWith(previous.source)) {
    from = previous.openStart
    kept = previous.blocks.filter((block) => block.start < from)
  }
  let tail = lexFrom(source, from)
  if (from > 0 && (tail.defs !== "" || !tail.exact)) {
    kept = []
    tail = lexFrom(source, 0)
  }

  if (tail.defs !== "" || !tail.exact) {
    // 참조 링크는 글 전체에서 풀린다 — 나눠 읽지 않는다.
    const tailToken = tail.blocks[tail.blocks.length - 1]?.tokens[0]
    const read = lex(streaming && !isLiteral(tailToken) ? remend(source, REPAIR) : source)
    const blocks = read.tokens
      .filter(isBlock)
      .map((token) => ({ start: -1, lexed: token.raw, tokens: [token] }))
    return { input: text, source, streaming, blocks, openStart: 0, defs: JSON.stringify(read.links) }
  }

  const blocks = [...kept, ...tail.blocks]
  const openStart = reopenAt(source, blocks)
  const last = blocks[blocks.length - 1]
  // 코드의 글자는 고치지 않는다 — 복사 버튼의 값이기도 하다.
  if (streaming && last && !isLiteral(last.tokens[0])) {
    const raw = source.slice(last.start)
    const repaired = remend(raw, REPAIR)
    if (repaired !== raw) {
      blocks[blocks.length - 1] = {
        start: last.start,
        lexed: repaired,
        tokens: lex(repaired).tokens.filter(isBlock),
      }
    }
  }
  if (previous && previous.defs === "") {
    for (let index = kept.length; index < blocks.length; index++) {
      const before = previous.blocks[index]
      if (before && before.start === blocks[index].start && before.lexed === blocks[index].lexed) blocks[index] = before
    }
  }
  return { input: text, source, streaming, blocks, openStart, defs: "" }
}

/** 링크로 그려도 되는 주소면 정규화한 주소를, 아니면 null 을 돌려준다. http · https · mailto 만 받는다. */
function safeLinkHref(href: string): string | null {
  const value = href.trim()
  if (value === "" || /[\u0000-\u0020\u007f]/.test(value)) return null
  if (!/^(https?:\/\/|mailto:)/i.test(value)) return null
  try {
    const url = new URL(value)
    if (url.username !== "" || url.password !== "") return null
    if (url.protocol === "http:" || url.protocol === "https:") return url.hostname ? url.href : null
    return url.protocol === "mailto:" ? url.href : null
  } catch {
    return null
  }
}

/** Map 이어야 한다 — 객체면 &constructor; 가 원형의 함수를 꺼낸다. */
const NAMED = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", "\u00a0"],
])

/** 글자 참조(&amp; · &#39; · &#x27;)를 글자로 바꾼다. 모르는 이름은 그대로 둔다. */
function decodeEntities(text: string) {
  if (!text.includes("&")) return text
  return text.replace(/&(#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body[0] !== "#") return NAMED.get(body) ?? whole
    const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
    if (code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return "\ufffd"
    return String.fromCodePoint(code)
  })
}

type MarkdownContextValue = {
  click: ((href: string, event: React.MouseEvent<HTMLAnchorElement>) => void) | null
  labels: MarkdownBodyLabels
  headingLevel: number
}

const MarkdownContext = React.createContext<MarkdownContextValue>({
  click: null,
  labels: DEFAULT_LABELS,
  headingLevel: 3,
})

/** 링크 안의 그림 · 자동 링크는 글자로 둔다. a 가 겹치면 한 번 눌러 콜백이 두 번 불린다. */
const InsideLink = React.createContext(false)

/** 빈칸과 보이지 않는 글자(폭 없는 빈칸 등) 말고 하나라도 있는가. 없는 링크는 이름이 없으므로 주소를 보인다. */
const VISIBLE = /[^\s\p{C}\p{Default_Ignorable_Code_Point}]/u

/** 토큰이 그리는 글자가 하나라도 보이는가. 그림은 늘 글자(대체 글자나 labels.image)를 그린다. */
function named(tokens: Token[] = []): boolean {
  return tokens.some((token) => {
    if (token.type === "image") return true
    if ("tokens" in token && token.tokens) return named(token.tokens)
    if (token.type === "text") return VISIBLE.test(decodeEntities(token.text as string))
    if (token.type === "codespan" || token.type === "escape") return VISIBLE.test(token.text as string)
    return VISIBLE.test(token.raw)
  })
}

/** 이름 없는 링크가 대신 보일 주소. 링크가 되지 못할 주소는 보이지 않는다. */
const shownHref = (href: string) => (safeLinkHref(decodeEntities(href)) ? decodeEntities(href) : null)

function MarkdownLink({ href, children }: { href: string; children: React.ReactNode }) {
  const { click } = React.useContext(MarkdownContext)
  const inside = React.useContext(InsideLink)
  const safe = click && !inside ? safeLinkHref(decodeEntities(href)) : null
  if (!click || !safe) return <>{children}</>
  return (
    <a
      data-slot="markdown-link"
      href={safe}
      rel="noopener noreferrer"
      className="rounded-sm underline underline-offset-2"
      onClick={(event) => {
        event.preventDefault()
        click(safe, event)
      }}
      onAuxClick={(event) => {
        if (event.button !== 1) return
        event.preventDefault()
        click(safe, event)
      }}
    >
      <InsideLink.Provider value={true}>{children}</InsideLink.Provider>
    </a>
  )
}

function MarkdownImage({ token }: { token: Tokens.Image }) {
  const { labels } = React.useContext(MarkdownContext)
  return <MarkdownLink href={token.href}>{token.text.trim() === "" ? labels.image : token.text}</MarkdownLink>
}

function inline(tokens: Token[] | undefined): React.ReactNode {
  if (!tokens) return null
  return tokens.map((token, index) => {
    switch (token.type) {
      case "text":
        return "tokens" in token && token.tokens ? (
          <React.Fragment key={index}>{inline(token.tokens)}</React.Fragment>
        ) : (
          decodeEntities(token.text as string)
        )
      case "escape":
        return token.text as string
      case "strong":
        return (
          <strong key={index} className="font-semibold">
            {inline(token.tokens)}
          </strong>
        )
      case "em":
        return (
          <em key={index} className="italic">
            {inline(token.tokens)}
          </em>
        )
      case "del":
        return (
          <del key={index} className="line-through">
            {inline(token.tokens)}
          </del>
        )
      case "codespan":
        return (
          <code
            key={index}
            data-slot="markdown-inline-code"
            className="rounded-inner bg-muted px-1 font-mono text-sm break-words"
          >
            {token.text as string}
          </code>
        )
      case "br":
        return <br key={index} />
      case "link":
        return (
          <MarkdownLink key={index} href={token.href as string}>
            {(named(token.tokens) ? null : shownHref(token.href as string)) ?? inline(token.tokens)}
          </MarkdownLink>
        )
      case "image":
        return <MarkdownImage key={index} token={token as Tokens.Image} />
      case "checkbox":
        // 느슨한 작업 목록은 문단 안에 온다. 글자는 li 가 이미 그렸다.
        return null
      default:
        // html 과 모르는 것은 받은 글자 그대로 보인다.
        return token.raw
    }
  })
}

const HEADING_SIZE = ["text-xl", "text-lg", "text-base"] as const

function MarkdownHeading({ token }: { token: Tokens.Heading }) {
  const { headingLevel } = React.useContext(MarkdownContext)
  const Tag = `h${Math.min(6, headingLevel + token.depth - 1)}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
  return (
    <Tag
      data-slot="markdown-heading"
      data-depth={token.depth}
      className={cn("font-semibold not-first:mt-2", HEADING_SIZE[Math.min(token.depth, 3) - 1])}
    >
      {inline(token.tokens)}
    </Tag>
  )
}

function MarkdownCode({ token }: { token: Tokens.Code }) {
  const { labels } = React.useContext(MarkdownContext)
  const language = (token.lang ?? "").trim().split(/\s+/)[0]
  const name = language ? `${language} ${labels.code}` : labels.code
  return (
    <Card data-slot="markdown-code" variant="muted" size="sm" className="gap-0 py-0 tone-app:rounded-control">
      <div className="flex items-center gap-2 py-1 ps-3 pe-1">
        <span data-slot="markdown-code-language" className="min-w-0 flex-1 truncate font-mono text-xs text-charcoal">
          {language || labels.code}
        </span>
        <CopyButton
          value={token.text}
          label={`${name} ${labels.copy}`}
          labels={{ copied: labels.copied, failed: labels.failed }}
        />
      </div>
      <div
        data-slot="markdown-code-scroll"
        role="group"
        aria-label={name}
        tabIndex={0}
        className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <pre className="w-max min-w-full px-3 pb-3 font-mono text-sm text-foreground">
          <code>{token.text}</code>
        </pre>
      </div>
    </Card>
  )
}

const ALIGN = { left: "text-left", center: "text-center", right: "text-right" } as const

function MarkdownTable({ token }: { token: Tokens.Table }) {
  const { labels } = React.useContext(MarkdownContext)
  return (
    <div
      data-slot="markdown-table"
      role="group"
      aria-label={labels.table}
      tabIndex={0}
      className="overflow-x-auto rounded-inner ui-focus"
    >
      <table className="w-full text-sm">
        <TableHeader>
          <TableRow>
            {token.header.map((cell, index) => (
              <TableHead key={index} className={cn("min-w-24", cell.align ? ALIGN[cell.align] : undefined)}>
                {inline(cell.tokens)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {token.rows.map((row, r) => (
            <TableRow key={r}>
              {row.map((cell, index) => (
                <TableCell
                  key={index}
                  className={cn("align-top whitespace-normal", cell.align ? ALIGN[cell.align] : undefined)}
                >
                  {inline(cell.tokens)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </table>
    </div>
  )
}

function blocks(tokens: Token[]): React.ReactNode {
  return tokens.map((token, index) => {
    switch (token.type) {
      case "space":
      case "def":
      case "checkbox":
        return null
      case "heading":
        return <MarkdownHeading key={index} token={token as Tokens.Heading} />
      case "paragraph":
        return <p key={index}>{inline(token.tokens)}</p>
      case "text":
        return <div key={index}>{inline("tokens" in token && token.tokens ? token.tokens : [token])}</div>
      case "code":
        return <MarkdownCode key={index} token={token as Tokens.Code} />
      case "table":
        return <MarkdownTable key={index} token={token as Tokens.Table} />
      case "blockquote":
        return (
          <blockquote key={index} className="flex flex-col gap-2 border-l-2 border-hairline-strong ps-3 text-charcoal">
            {blocks(token.tokens ?? [])}
          </blockquote>
        )
      case "list": {
        const list = token as Tokens.List
        const Tag = list.ordered ? "ol" : "ul"
        return (
          <Tag
            key={index}
            start={list.ordered && typeof list.start === "number" && list.start !== 1 ? list.start : undefined}
            className={cn(
              "flex min-w-0 list-outside flex-col gap-1 ps-6 marker:text-charcoal",
              list.ordered ? "list-decimal" : "list-disc",
            )}
          >
            {list.items.map((item, i) => (
              <li key={i} className={cn("min-w-0", item.task && "flex gap-1")}>
                {item.task ? <span className="font-mono text-sm">{item.checked ? "[x]" : "[ ]"}</span> : null}
                <div className="flex min-w-0 flex-col gap-1">{blocks(item.tokens)}</div>
              </li>
            ))}
          </Tag>
        )
      }
      case "hr":
        return <hr key={index} className="border-border" />
      default:
        // html 블록과 모르는 것은 받은 글자 그대로 보인다.
        return (
          <p key={index} className="whitespace-pre-wrap">
            {token.raw.replace(/\n+$/, "")}
          </p>
        )
    }
  })
}

const MarkdownBlockView = React.memo(
  function MarkdownBlockView({ block }: { block: MarkdownBlock; defs: string }) {
    return <>{blocks(block.tokens)}</>
  },
  (previous, next) =>
    previous.block === next.block || (previous.block.lexed === next.block.lexed && previous.defs === next.defs),
)

type MarkdownBodyProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** 마크다운 글. 받는 중이면 지금까지 받은 글 전체를 준다. */
  text: string
  /** 글이 아직 늘어나는 중이다. 끝에서 덜 닫힌 문법을 닫힌 것으로 그린다. */
  streaming?: boolean
  /** 링크를 눌렀을 때. 주면 링크가 그려지고, 컴포넌트는 스스로 이동하지 않는다. 안 주면 링크는 글자로 보인다. */
  onLinkClick?: (href: string, event: React.MouseEvent<HTMLAnchorElement>) => void
  /** 글의 `#` 이 될 제목 단계. `##` 은 그다음 단계이고 6 에서 멈춘다. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
  labels?: Partial<MarkdownBodyLabels>
}

function MarkdownBody({
  text,
  streaming = false,
  onLinkClick,
  headingLevel = 3,
  labels,
  className,
  ...props
}: MarkdownBodyProps) {
  const [parsed, setParsed] = React.useState(() => parseMarkdown(text, streaming))
  let current = parsed
  if (current.input !== text || current.streaming !== streaming) {
    current = parseMarkdown(text, streaming, parsed)
    setParsed(current)
  }

  const handler = React.useRef(onLinkClick)
  React.useLayoutEffect(() => {
    handler.current = onLinkClick
  })
  const linked = Boolean(onLinkClick)
  const code = pickLabel(labels?.code, DEFAULT_LABELS.code)
  const copy = pickLabel(labels?.copy, DEFAULT_LABELS.copy)
  const copied = pickLabel(labels?.copied, DEFAULT_LABELS.copied)
  const failed = pickLabel(labels?.failed, DEFAULT_LABELS.failed)
  const table = pickLabel(labels?.table, DEFAULT_LABELS.table)
  const image = pickLabel(labels?.image, DEFAULT_LABELS.image)
  const context = React.useMemo<MarkdownContextValue>(
    () => ({
      click: linked ? (href, event) => handler.current?.(href, event) : null,
      labels: { code, copy, copied, failed, table, image },
      headingLevel,
    }),
    [linked, code, copy, copied, failed, table, image, headingLevel],
  )

  return (
    <div
      {...props}
      data-slot="markdown-body"
      data-streaming={streaming ? "" : undefined}
      className={cn("flex min-w-0 flex-col gap-3 break-words whitespace-normal tone-app:gap-2", className)}
    >
      <MarkdownContext.Provider value={context}>
        {current.blocks.map((block, index) => (
          <MarkdownBlockView key={index} block={block} defs={current.defs} />
        ))}
      </MarkdownContext.Provider>
    </div>
  )
}

export { MarkdownBody, parseMarkdown, safeLinkHref }
export type { MarkdownBodyProps, MarkdownBodyLabels, MarkdownBlock, MarkdownParse }
