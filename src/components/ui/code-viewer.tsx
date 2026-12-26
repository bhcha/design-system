import { use, useMemo } from "react"
import { createCssVariablesTheme, createHighlighterCore, type HighlighterCore } from "shiki/core"
import { createOnigurumaEngine } from "shiki/engine/oniguruma"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { CopyButton } from "@/components/ui/copy-button"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/**
 * CodeViewer — 읽기 전용 코드 보기 (이슈 #3 · #103). 구문 강조는 Shiki 가 한다.
 *
 * "use client" 가 없는 한 파일이다. Next 서버 화면에서는 서버 컴포넌트로 돌아 브라우저로 가는 JS 가
 * 복사 버튼(CopyButton)뿐이고, Vite · Tauri 나 클라이언트 컴포넌트 안에서는 브라우저에서 돈다.
 * shiki 는 4.5.x 로 묶는다 — 4.6 부터 WASM 을 풀 때 Response.bytes 를 써서 Safari 18 · Chrome 132 미만에서 색이 모두 사라진다.
 * 문법은 쓰는 언어만 따로 불러온다. 언어마다 처음 한 번 멈추므로(use) Suspense 로 감싼다.
 * 편집은 이 컴포넌트의 책임이 아니다(별도 Editor 로 요청한다). 실행 결과를 보여 주는 자리도 아니다.
 *
 * 해부도
 *   Card(figure)
 *     [ 파일명 · 언어 배지 ··· actions · 복사 ]  ← 머리
 *     ─ Separator ─
 *     [ 줄 번호 │ 코드 ]  ← 본문(내부 스크롤, 포커스 가능)
 *     [ footer — 출처 링크·설명 ]  (선택)
 *
 * 토큰
 *   면 bg-muted · 머리 글자 text-sm · 코드 font-mono text-sm(14px/20px)
 *   줄 번호 --color-mute 계열이 아니라 --color-muted-foreground(대비 4.5:1)
 *   강조 줄 --color-status-info-soft + 줄 번호 --color-foreground
 *   구문 색 --color-syntax-{keyword·string·constant·function·comment·punctuation}
 *   (Shiki css-variables 테마의 토큰 이름을 이 유틸리티로 바꾼다 — 인라인 style 없음)
 *
 * 상태
 *   기본 / 빈 값(code="") / 로딩(CodeViewerSkeleton — Suspense fallback) / 오류(error)
 *   언어가 한 번 준비되면 code 가 바뀌어도 다시 멈추지 않는다.
 *   문법을 불러오지 못하면(오프라인 · CSP) 색 없이 원문을 보이고 콘솔에 남긴다. 브라우저는 새로 고칠 때까지, 서버는 다시 띄울 때까지 다시 불러오지 않는다.
 *   줄 바꿈 wrap(기본 끔 — 가로 스크롤) · 강조 범위 highlight · 시작 줄 startLine
 *   복사 결과 — 2초 동안 복사 버튼 앞에 글로도 보인다(CopyButton resultDisplay="text")
 *   fill — 부모 높이를 채우고 본문만 스크롤한다(ResizablePanel 안에서 쓴다)
 *
 * 키보드·ARIA
 *   <figure> + <figcaption>(파일명). 본문 스크롤 영역은 role="group" + tabIndex 0 + aria-label 이라
 *   키보드로 스크롤할 수 있고 포커스가 보인다(ring-2 ring-ring).
 *   이름과 상태 글은 labels 로 바꾼다. 글 안의 {title} 은 파일 이름(없으면 언어 이름)이 된다.
 *   줄 번호는 aria-hidden + select-none — 읽기와 선택·복사에서 빠진다.
 *   각 줄에 id `{id}-L{n}` 이 있어 `href="#{id}-L{n}"` 로 강조 줄로 이동할 수 있다.
 *
 * 수용 기준
 *   - 복사하면 줄 번호 없이 원문 그대로가 복사된다.
 *   - 긴 SQL 은 wrap 이 꺼져 있으면 가로로, 켜져 있으면 줄을 바꿔 보인다. 문서 전체는 늘지 않는다.
 *   - 빈 값·오류는 코드처럼 보이지 않는다.
 *   - 구문 색은 코드 면 위에서 4.5:1 이상이다.
 *   - 좁은 폭에서도 파일 이름이 먼저 줄어 복사 버튼과 결과 글이 보인다. actions 때문에 글 자리가 없으면 아이콘이 결과를 알린다.
 *   - labels 를 주지 않으면 한글 기본값이고, 복사 버튼은 어느 때나 하나다.
 *   - Next 없이(Vite) 그려도 같은 DOM 이고, 쓰지 않는 언어의 문법은 불러오지 않는다.
 */

export type CodeLanguage =
  | "sql"
  | "python"
  | "java"
  | "json"
  | "typescript"
  | "tsx"
  | "javascript"
  | "bash"
  | "yaml"
  | "turtle"
  | "text"

const LANGUAGE_LABEL: Record<CodeLanguage, string> = {
  sql: "SQL",
  python: "Python",
  java: "Java",
  json: "JSON",
  typescript: "TypeScript",
  tsx: "TSX",
  javascript: "JavaScript",
  bash: "Bash",
  yaml: "YAML",
  turtle: "Turtle",
  text: "Text",
}

const THEME_NAME = "design-system"
const theme = createCssVariablesTheme({ name: THEME_NAME, variablePrefix: "--shiki-" })

/** Shiki css-variables 테마가 내는 색 이름 → 토큰 유틸리티. */
const TOKEN_CLASS: Record<string, string> = {
  "var(--shiki-token-keyword)": "text-syntax-keyword",
  "var(--shiki-token-string)": "text-syntax-string",
  "var(--shiki-token-string-expression)": "text-syntax-string",
  "var(--shiki-token-constant)": "text-syntax-constant",
  "var(--shiki-token-function)": "text-syntax-function",
  "var(--shiki-token-comment)": "text-syntax-comment",
  "var(--shiki-token-punctuation)": "text-syntax-punctuation",
  "var(--shiki-token-link)": "text-syntax-keyword",
}

type Token = { content: string; className: string }

type Highlighted = Exclude<CodeLanguage, "text">

/** 문법은 쓰는 언어만 따로 불러온다 — 번들러가 언어마다 조각을 나눈다. */
const LANGUAGE_MODULE = {
  sql: () => import("shiki/langs/sql.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  bash: () => import("shiki/langs/bash.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  turtle: () => import("shiki/langs/turtle.mjs"),
} satisfies Record<Highlighted, () => Promise<unknown>>

let core: Promise<HighlighterCore> | undefined
const loaded = new Map<Highlighted, Promise<HighlighterCore | null>>()

/**
 * 언어 하나가 준비된 하이라이터. 같은 언어는 같은 Promise 를 돌려줘 use 가 다시 멈추지 않는다.
 * 불러오지 못하면 null 이고 그 결과도 남긴다 — 지우고 새 Promise 를 주면 그릴 때마다 다시 멈춰 끝나지 않는다.
 */
function loadLanguage(language: Highlighted): Promise<HighlighterCore | null> {
  let ready = loaded.get(language)
  if (!ready) {
    core ??= createHighlighterCore({
      themes: [theme],
      langs: [],
      engine: createOnigurumaEngine(import("shiki/wasm")),
    })
    ready = Promise.all([core, LANGUAGE_MODULE[language]()])
      .then(async ([highlighter, grammar]) => {
        await highlighter.loadLanguage(grammar.default)
        return highlighter
      })
      .catch((reason: unknown) => {
        console.error(`CodeViewer: ${language} 문법을 불러오지 못해 색 없이 보인다.`, reason)
        return null
      })
    loaded.set(language, ready)
  }
  return ready
}

/** highlighter 가 없으면(text · 불러오지 못함) 색 없이 줄만 나눈다. */
function tokenize(highlighter: HighlighterCore | null, code: string, language: CodeLanguage): Token[][] {
  if (!highlighter) return code.split("\n").map((line) => [{ content: line, className: "" }])
  const { tokens } = highlighter.codeToTokens(code, { lang: language, theme: THEME_NAME })
  return tokens.map((line) =>
    line.map((token) => ({
      content: token.content,
      className: cn(
        (token.color && TOKEN_CLASS[token.color]) || "text-foreground",
        // FontStyle.Italic = 1
        (token.fontStyle ?? 0) & 1 ? "italic" : undefined
      ),
    }))
  )
}

/** [3, [10, 12]] → 3 · 10 · 11 · 12 */
function highlightedLines(highlight: CodeViewerProps["highlight"]): Set<number> {
  const lines = new Set<number>()
  for (const entry of highlight ?? []) {
    if (typeof entry === "number") lines.add(entry)
    else for (let n = entry[0]; n <= entry[1]; n++) lines.add(n)
  }
  return lines
}

/** 글자만 든 객체라 서버 컴포넌트에서 넘길 수 있다. 글 안의 `{title}` 은 머리에 보이는 이름으로 바뀐다. */
export type CodeViewerLabels = {
  /** 본문 스크롤 영역의 이름. */
  code: string
  /** 복사 버튼의 대기 이름. */
  copy: string
  /** 복사한 뒤 2초 동안 보이는 글이자 버튼 이름 · 낭독. */
  copied: string
  /** 복사하지 못했을 때 2초 동안 보이는 글이자 버튼 이름 · 낭독. */
  failed: string
  /** code 가 비었을 때 보이는 글. */
  empty: string
}

const DEFAULT_LABELS: CodeViewerLabels = {
  code: "{title} 코드",
  copy: "{title} 복사",
  copied: "복사됨",
  failed: "복사 실패",
  empty: "표시할 코드가 없다.",
}

/** 없는 값 · 빈 글자 · 공백뿐인 글자는 기본값으로 돌린다. */
function resolveLabel(labels: Partial<CodeViewerLabels> | undefined, key: keyof CodeViewerLabels, title: string) {
  const value = labels?.[key]
  const template = value && value.trim() !== "" ? value : DEFAULT_LABELS[key]
  // replace 는 파일 이름의 `$&` 같은 글자를 치환 문법으로 읽는다.
  return template.split("{title}").join(title)
}

export type CodeViewerProps = {
  code: string
  language: CodeLanguage
  /** 머리에 보이는 파일 이름. 없으면 언어 이름을 쓴다. */
  filename?: string
  /** 줄 앵커 접두어 — `{id}-L{n}`. 한 화면에 둘 이상이면 서로 달라야 한다. */
  id?: string
  /** 첫 줄의 번호. 파일 일부를 보여 줄 때 원본 줄 번호를 맞춘다. */
  startLine?: number
  /** 강조할 줄(원본 줄 번호). 숫자 하나 또는 [시작, 끝]. */
  highlight?: readonly (number | readonly [number, number])[]
  /** 긴 줄을 바꿔 보인다. 끄면 가로 스크롤. */
  wrap?: boolean
  /** 부모 높이를 채우고 본문만 스크롤한다. 끄면 본문 최대 높이 24rem. */
  fill?: boolean
  /** 오류 문구. 있으면 코드 대신 보인다. */
  error?: string
  /** 머리 오른쪽, 복사 버튼 앞에 놓을 것. */
  actions?: React.ReactNode
  /** 본문 아래 — 출처 링크·설명. */
  footer?: React.ReactNode
  /** 박힌 글자 바꾸기 — 예: `{ copy: "Copy {title}" }`. */
  labels?: Partial<CodeViewerLabels>
  className?: string
}

export function CodeViewer({
  code,
  language,
  filename,
  id = "code",
  startLine = 1,
  highlight,
  wrap = false,
  fill = false,
  error,
  actions,
  footer,
  labels,
  className,
}: CodeViewerProps) {
  const title = filename ?? LANGUAGE_LABEL[language]
  const label = (key: keyof CodeViewerLabels) => resolveLabel(labels, key, title)
  const empty = code.trim() === ""
  const highlighter = language === "text" || error || empty ? null : use(loadLanguage(language))
  // 브라우저에서는 부모가 다시 그려질 때마다 돌므로, 원문과 언어가 그대로면 다시 나누지 않는다.
  const lines = useMemo(
    () => (error || empty ? [] : tokenize(highlighter, code.replace(/\n$/, ""), language)),
    [highlighter, code, language, error, empty]
  )
  const marked = highlightedLines(highlight)

  return (
    <Card
      render={<figure />}
      data-slot="code-viewer"
      variant="muted"
      className={cn("gap-0 py-0", fill && "h-full", className)}
    >
      <div className="flex items-center gap-2 px-4 py-2">
        {/* 좁으면 파일 이름이 먼저 다 줄고, 그래도 모자랄 때만 복사 결과 글이 준다. 버튼은 줄지 않는다. */}
        <figcaption className="min-w-0 shrink-[9999] truncate font-mono text-sm text-foreground">
          {title}
        </figcaption>
        {filename ? <Badge variant="muted">{LANGUAGE_LABEL[language]}</Badge> : null}
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {actions}
          {!error && !empty ? (
            <CopyButton
              value={code}
              label={label("copy")}
              labels={{ copied: label("copied"), failed: label("failed") }}
              resultDisplay="text"
            />
          ) : null}
        </div>
      </div>
      <Separator />

      {error ? (
        <p role="alert" className="px-4 py-6 text-sm text-status-danger">
          {error}
        </p>
      ) : empty ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{label("empty")}</p>
      ) : (
        <div
          role="group"
          tabIndex={0}
          aria-label={label("code")}
          className={cn(
            "overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            fill ? "min-h-0 flex-1" : "max-h-96"
          )}
        >
          <pre className={cn("py-3 font-mono text-sm", wrap ? "whitespace-pre-wrap" : "w-max min-w-full")}>
            <code className="grid">
              {lines.map((tokens, index) => {
                const n = startLine + index
                const on = marked.has(n)
                return (
                  <span
                    key={n}
                    id={`${id}-L${n}`}
                    data-highlighted={on ? "" : undefined}
                    className={cn("flex scroll-mt-12 pr-4", on && "bg-status-info-soft")}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "w-12 shrink-0 pr-4 text-right select-none",
                        on ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {n}
                    </span>
                    <span className={cn("min-w-0", wrap && "break-words")}>
                      {tokens.length === 0 || (tokens.length === 1 && tokens[0].content === "")
                        ? " "
                        : tokens.map((token, t) => (
                            <span key={t} className={token.className}>
                              {token.content}
                            </span>
                          ))}
                    </span>
                  </span>
                )
              })}
            </code>
          </pre>
        </div>
      )}

      {footer ? (
        <>
          <Separator />
          <div className="px-4 py-3 text-sm text-charcoal">{footer}</div>
        </>
      ) : null}
    </Card>
  )
}

/** 로딩 — `<Suspense fallback={<CodeViewerSkeleton />}>` 로 쓴다. 다른 언어의 화면은 `filename` 에 그 언어의 글을 준다. */
export function CodeViewerSkeleton({
  filename = "불러오는 중",
  lines = 6,
}: {
  filename?: string
  lines?: number
}) {
  return (
    <Card render={<figure aria-busy="true" />} variant="muted" className="gap-0 py-0">
      <div className="flex items-center gap-2 px-4 py-2">
        <figcaption className="font-mono text-sm text-muted-foreground">{filename}</figcaption>
      </div>
      <Separator />
      <div className="flex flex-col gap-2 px-4 py-4">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={cn("h-4", i % 3 === 2 ? "w-1/2" : "w-3/4")} />
        ))}
      </div>
    </Card>
  )
}
