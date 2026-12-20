"use client"

import * as React from "react"

/**
 * ThemeScope — 어두운 테마 범위. 안쪽 컴포넌트의 색 토큰을 어두운 값으로 바꾼다 (이슈 #24).
 *
 * 화면 일부를 어둡게 할 때 쓴다. 화면 전체는 이 컴포넌트가 아니라 `<html data-ui-theme="dark">` 로 켠다
 * — 이 래퍼는 상자를 만들지 않아 body 배경과 문서의 color-scheme 이 밝은 채로 남기 때문이다.
 * 값은 globals.css 의 "어두운 테마 범위" 블록(design.md 적용 차이 20)이 정한다 — 이 파일은 속성만 단다.
 *
 * 해부도
 *   <div data-ui-theme="dark" class="contents">  ← 상자를 만들지 않고 면을 칠하지 않는다(안쪽 컴포넌트가 칠한다)
 *     children
 *   포털(Dialog·AlertDialog·Sheet·Drawer·Popover·Tooltip·Select·Combobox·DropdownMenu·
 *   HoverCard·NavigationMenu·GuidedTour·HelpOverlay·SelectionToolbar)은 useThemeScope() 로
 *   같은 값을 자기 포털 요소에 단다.
 *
 * 토큰
 *   dark — background #171717 · foreground #ffffff · popover #202020 · border #2c2c2c ·
 *   상태 색 · 구문 색 · 반전 면 묶음까지 색 토큰만 바뀐다. 곡률 · 간격 · 서체 · 그림자 · 포커스 링은 그대로다.
 *   범위 요소 자신에 color-scheme: dark 와 color: var(--foreground) 가 걸린다.
 *
 * 상태
 *   dark 하나. "light" 값은 없다 — 어두운 범위 안에 밝은 범위를 다시 두지 않는다.
 *   범위 밖 포털은 값이 없어 속성을 달지 않고 부모(html·body)를 따른다.
 *
 * 키보드·ARIA
 *   시맨틱 없음 — 역할·포커스 순서를 바꾸지 않는다.
 *
 * 수용 기준
 *   - 범위 안의 면 · 글자 · 테두리가 어두운 값이고, 범위 밖은 바뀌지 않는다.
 *   - 포털로 열린 대화상자·팝오버·선택 목록도 연 곳의 범위를 따른다.
 *   - 색을 정하지 않은 글자도 범위의 foreground 를 따른다.
 *   - 색은 globals.css 의 시맨틱 토큰에서만 나온다.
 */

export type ThemeScopeValue = "dark"

const ThemeScopeContext = React.createContext<ThemeScopeValue | undefined>(undefined)

function ThemeScope({
  value,
  children,
}: {
  value: ThemeScopeValue
  children: React.ReactNode
}) {
  return (
    <ThemeScopeContext.Provider value={value}>
      <div data-slot="theme-scope" data-ui-theme={value} className="contents">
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
