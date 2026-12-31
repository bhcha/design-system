import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * MarkdownEditorSurface — CodeMirror 6 을 붙일 편집기 틀과 엔진 테마(이슈 #104). 엔진은 쓰는 쪽이 갖는다.
 *
 * 해부도
 *   div[data-slot=markdown-editor] 틀 — ref 의 요소를 EditorView 의 parent 로 준다. children 은 받지 않는다
 *   └─ .cm-editor > .cm-scroller > .cm-content > .cm-line   (엔진이 넣는다. 모양은 markdownEditorTheme 이 정한다)
 *   markdownEditorTheme — EditorView.theme() 에 그대로 넘기는 객체. 엔진의 style 은 레이어 밖이라 utilities 로는 이기지 못한다
 *
 * 토큰
 *   틀 — Textarea 와 같다: rounded-control · border-input-strong · bg-background(어두운 쪽 bg-input/30, 어두운 앱 톤 bg-muted)
 *   여백 — 가로는 .cm-line(16px, 앱 톤 12px), 세로는 .cm-content(8px). 틀에 주면 스크롤 막대가 테두리에서 떨어진다
 *   글 — --font-mono · --text-sm, 터치에서는 16px 이상(적용 차이 12)
 *   문법 색 — --color-syntax-* 여섯 · --foreground · --color-charcoal
 *   찾은 곳 --color-status-warn-soft, 고른 찾은 곳 --color-status-info-soft + 2px 외곽선. 강제 색상에서는 둘 다 외곽선
 *   @theme inline 의 이름(--color-foreground 등)은 :root 에서 풀려 어두운 범위를 따라오지 못한다. 쓰지 않는다
 *
 * 상태
 *   기본 / 포커스(틀의 2px 외곽선) / 읽기 전용(엔진 상태를 보고 면이 바뀐다. 전역 ::selection 이 보이는 면이어야 한다)
 *   높이 — 부모의 높이를 채운다. 부모에 높이가 없으면 글 높이만큼 자란다
 *
 * 키보드·ARIA
 *   엔진의 .cm-content 가 role=textbox · aria-multiline 이다. 이름과 tabindex="0" 은 쓰는 쪽이 EditorView.contentAttributes 로 준다
 *   (EditorView.editable 을 끄면 글 칸이 Tab 순서에서 빠진다).
 *   읽기 전용은 EditorState.readOnly.of(true) 와 EditorView.editable.of(false) 를 함께 준다. 하나만 주면 접근성 트리에 읽기 전용으로 나오지 않는다(Chromium).
 *   이때 브라우저의 키보드 선택이 없어지므로 keymap.of(defaultKeymap) 을 확장에 넣는다.
 *   글 안에 키보드 포커스가 있으면 틀에 포커스가 보인다. Tab 을 글에 넣을지는 엔진 설정이 정한다.
 *
 * 수용 기준
 *   - 색·크기는 globals.css 의 토큰에서만 나온다.
 *   - 틀을 바탕 · 카드 · popover 위에 두면 문법 색은 기본 · 읽기 전용 · 찾은 곳의 면 위에서 4.5:1 이상이다.
 *   - 줄 높이가 캐럿의 자리에 따라 달라지지 않는다. .cm-line 에 margin 이 없고, 문법 클래스는 글자 크기와 줄 높이를 바꾸지 않는다.
 *   - 이 파일은 CodeMirror 를 import 하지 않는다.
 */

export type MarkdownEditorThemeRule = { readonly [property: string]: string }
export type MarkdownEditorTheme = {
  readonly [selector: string]:
    | MarkdownEditorThemeRule
    | { readonly [selector: string]: MarkdownEditorThemeRule }
}

/**
 * EditorView.theme(markdownEditorTheme) 으로 쓴다. `{ dark: true }` 는 주지 않는다 — 값이 토큰이라 테마를 따라간다.
 * 컴포넌트 밖에서 한 번만 만든다. 부를 때마다 스타일 규칙이 새로 생기고 편집기를 없애도 남는다.
 * 한 span 에 클래스가 여럿이면 뒤에 적은 것이 이긴다. 차례를 바꾸지 않는다.
 */
export const markdownEditorTheme = {
  "&": { flexGrow: "1", minHeight: "0" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "var(--font-mono)",
    fontSize: "var(--text-sm)",
    lineHeight: "var(--text-sm--line-height)",
  },
  ".cm-content": {
    padding: "calc(var(--spacing) * 2) 0",
    caretColor: "var(--foreground)",
  },
  ".cm-line": { padding: "0 var(--markdown-editor-inset, calc(var(--spacing) * 4))" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
  ".cm-specialChar": { color: "var(--color-status-danger)" },
  ".cm-searchMatch": { backgroundColor: "var(--color-status-warn-soft)" },
  ".cm-searchMatch-selected": {
    backgroundColor: "var(--color-status-info-soft)",
    outline: "var(--focus-width) solid var(--color-status-info)",
  },
  // display: none 은 쓰지 않는다. 엔진이 패널의 자리로 스크롤 여유를 재므로, 자리가 없으면 캐럿이 화면 밖에 남는다.
  ".cm-panels": { height: "0", overflow: "hidden", border: "none", visibility: "hidden" },

  ".cm-md-heading": { color: "var(--foreground)", fontWeight: "var(--font-weight-semibold)" },
  ".cm-md-strong": { fontWeight: "var(--font-weight-semibold)" },
  ".cm-md-emphasis": { fontStyle: "italic" },
  ".cm-md-strikethrough": { textDecoration: "line-through" },
  ".cm-md-quote": { color: "var(--color-charcoal)" },
  ".cm-md-code": { color: "var(--color-syntax-constant)" },
  ".cm-md-link": { color: "var(--color-syntax-keyword)" },
  ".cm-md-url": { color: "var(--color-syntax-keyword)", textDecoration: "underline" },
  ".cm-md-strikethrough.cm-md-url": { textDecoration: "line-through underline" },
  ".cm-md-label": { color: "var(--color-syntax-function)" },
  ".cm-md-string": { color: "var(--color-syntax-string)" },
  ".cm-md-escape": { color: "var(--color-syntax-constant)" },
  ".cm-md-entity": { color: "var(--color-syntax-constant)" },
  ".cm-md-task": { color: "var(--color-syntax-keyword)" },
  ".cm-md-rule": { color: "var(--color-syntax-comment)" },
  ".cm-md-comment": { color: "var(--color-syntax-comment)", fontStyle: "italic" },
  ".cm-md-meta": { color: "var(--color-syntax-punctuation)" },
  ".cm-md-mark": { color: "var(--color-syntax-comment)" },

  // 강제 색상은 배경을 지운다. 찾은 곳을 테두리로 알린다.
  "@media (forced-colors: active)": {
    ".cm-searchMatch": { outline: "thin solid CanvasText" },
    ".cm-searchMatch-selected": { outline: "var(--focus-width) solid Highlight" },
  },
  "@media (pointer: coarse)": {
    ".cm-scroller": {
      fontSize: "max(var(--control-text-min), var(--text-base))",
      lineHeight: "var(--text-base--line-height)",
    },
  },
} as const satisfies MarkdownEditorTheme

export type MarkdownEditorSurfaceProps = Omit<React.ComponentProps<"div">, "children">

function MarkdownEditorSurface({ className, ...props }: MarkdownEditorSurfaceProps) {
  return (
    <div
      data-slot="markdown-editor"
      className={cn(
        "flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-control border border-input-strong bg-background text-foreground transition-colors duration-fast ui-group-focus",
        "[--markdown-editor-inset:--spacing(4)] tone-app:[--markdown-editor-inset:--spacing(3)]",
        "has-[.cm-content[aria-readonly=true]]:bg-muted has-[.cm-content[contenteditable=false]]:bg-muted",
        "dark:bg-input/30 dark:has-[.cm-content[aria-readonly=true]]:bg-muted dark:has-[.cm-content[contenteditable=false]]:bg-muted",
        "tone-app:dark:bg-muted tone-app:dark:has-[.cm-content[aria-readonly=true]]:bg-input/80 tone-app:dark:has-[.cm-content[contenteditable=false]]:bg-input/80",
        className
      )}
      {...props}
    />
  )
}

export { MarkdownEditorSurface }
