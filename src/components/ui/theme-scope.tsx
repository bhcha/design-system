"use client"

import * as React from "react"

/**
 * ThemeScope — 어두운 테마 범위. 안쪽 컴포넌트의 색 토큰을 어두운 값으로 바꾼다 (이슈 #24).
 *
 * 기본(`extent="content"`)은 감싼 내용만 어둡게 한다 — 이 래퍼는 상자를 만들지 않아 body 배경과 문서의
 * color-scheme 은 밝은 채로 남는다. 여러 화면 가운데 한 화면만 전체를 어둡게 할 때는 그 화면에서
 * `extent="page"` 를 준다(이슈 #32). 앱의 모든 화면이 어두우면 `<html data-ui-theme="dark">` 로 켠다.
 * 값은 globals.css 의 "어두운 테마 범위" 블록(design.md 적용 차이 20)이 정한다 — 이 파일은 속성만 단다.
 *
 * 해부도
 *   <div data-ui-theme="dark" class="contents">  ← 상자를 만들지 않고 면을 칠하지 않는다(안쪽 컴포넌트가 칠한다)
 *     children
 *   extent="page" 는 같은 요소에 data-ui-theme-extent="page" 를 더 단다. <html> 의 속성은 건드리지 않고
 *   globals.css 의 :root:has(…) 가 이 표시를 본다 — 서버 HTML 만으로 첫 그림부터 어둡다.
 *   포털(Dialog·AlertDialog·Sheet·Drawer·Popover·Tooltip·Select·Combobox·DropdownMenu·
 *   HoverCard·NavigationMenu·GuidedTour·HelpOverlay·SelectionToolbar)은 useThemeScope() 로
 *   같은 값을 자기 포털 요소에 단다.
 *
 * 토큰
 *   dark — background #171717 · foreground #ffffff · popover #202020 · border #2c2c2c ·
 *   상태 색 · 구문 색 · 반전 면 묶음까지 색 토큰만 바뀐다. 곡률 · 간격 · 서체 · 그림자 · 포커스 링은 그대로다.
 *   범위 요소 자신에 color-scheme: dark 와 color: var(--foreground) 가 걸린다.
 *   extent="page" — <html> 도 같은 색 토큰과 color-scheme: dark 를 받는다(body 바탕 · 문서 스크롤 막대 ·
 *   body 에 직접 연 포털 · 범위 밖 요소의 dark: 변형).
 *
 * 상태
 *   dark 하나. "light" 값은 없다 — 어두운 범위 안에 밝은 범위를 다시 두지 않는다.
 *   범위 밖 포털은 값이 없어 속성을 달지 않고 부모(html·body)를 따른다.
 *   extent="page" 는 화면이 보이는 동안만이다. 떠나거나 <Activity> 로 숨기면 문서가 돌아온다.
 *   둘 이상 떠 있으면 마지막 하나가 사라질 때까지 어둡다.
 *   - loading.tsx 가 있거나 화면이 늦게 오면 page.tsx 가 아니라 그 경로의 layout.tsx 에서 감싼다.
 *   - 처음부터 숨긴 <Activity mode="hidden"> 안에는 두지 않는다. 한 번도 보이지 않아 정리되지 않으므로
 *     문서가 어두워진다.
 *
 * 키보드·ARIA
 *   시맨틱 없음 — 역할·포커스 순서를 바꾸지 않는다. extent="page" 도 바뀌는 것 없음.
 *
 * 수용 기준
 *   - 범위 안의 면 · 글자 · 테두리가 어두운 값이고, 범위 밖은 바뀌지 않는다.
 *   - 포털로 열린 대화상자·팝오버·선택 목록도 연 곳의 범위를 따른다.
 *   - 색을 정하지 않은 글자도 범위의 foreground 를 따른다.
 *   - extent 를 주지 않으면 body 바탕과 문서의 color-scheme 은 바뀌지 않는다.
 *   - extent="page" 는 첫 그림부터(JS 없이도) body 바탕과 문서의 color-scheme 까지 어둡고, 화면을 떠나면 돌아온다.
 *   - 색은 globals.css 의 시맨틱 토큰에서만 나온다.
 */

export type ThemeScopeValue = "dark"

const ThemeScopeContext = React.createContext<ThemeScopeValue | undefined>(undefined)

/**
 * 화면이 보이는 동안만 표시를 둔다. Activity(Next cacheComponents)는 떠난 화면을 DOM 에 숨겨 남기는데,
 * 그때 이 정리 함수가 불려 다음 화면이 어두워지지 않는다. 첫 HTML 의 표시는 JSX 속성이 맡는다.
 */
function holdPage(node: HTMLDivElement) {
  node.setAttribute("data-ui-theme-extent", "page")
  return () => node.removeAttribute("data-ui-theme-extent")
}

function ThemeScope({
  value,
  extent = "content",
  children,
}: {
  value: ThemeScopeValue
  /** content — 감싼 내용만(기본). page — 이 범위가 떠 있는 동안 문서 전체(body 바탕 · color-scheme · body 아래 포털). */
  extent?: "content" | "page"
  children: React.ReactNode
}) {
  return (
    <ThemeScopeContext.Provider value={value}>
      <div
        ref={extent === "page" ? holdPage : undefined}
        data-slot="theme-scope"
        data-ui-theme={value}
        data-ui-theme-extent={extent === "page" ? "page" : undefined}
        className="contents"
      >
        {children}
      </div>
    </ThemeScopeContext.Provider>
  )
}

/** 가장 가까운 ThemeScope 의 값. 범위 밖이면 undefined — 포털에 속성을 달지 않는다. */
function useThemeScope() {
  return React.useContext(ThemeScopeContext)
}

export { ThemeScope, useThemeScope }
