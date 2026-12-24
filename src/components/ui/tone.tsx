"use client"

import * as React from "react"

/**
 * Tone — 앱 톤. 이 화면이 떠 있는 동안 문서 전체의 글꼴 · 글자 단계 · 간격 · 곡률 · 색을 데스크톱 앱의 값으로 바꾼다.
 *
 * 톤은 문서 단위다 — 화면 일부만 켜지 않는다. 앱의 모든 화면이면 `<html data-ui-tone="app">` 으로 켜고
 * 이 컴포넌트를 쓰지 않는다. 여러 화면 가운데 한 화면이면 그 화면을 감싼다.
 * 값은 globals.css 의 "앱 톤" 블록(design.md 적용 차이 21)이 정한다 — 이 파일은 속성만 단다.
 *
 * 해부도
 *   <div data-slot="tone" data-ui-tone="app" class="contents">  ← 상자를 만들지 않고 면을 칠하지 않는다
 *     children
 *   <html> 의 속성은 건드리지 않는다. globals.css 의 :root:has(…) 가 이 표시를 본다 — 서버 HTML 만으로 첫 그림부터
 *   톤이 걸리고, body 에 직접 연 포털도 문서의 자손이라 같은 값을 받는다.
 *
 * 토큰
 *   globals.css 의 앱 톤 블록 전부. 클래스에 박힌 여백 · 글자 단계는 각 컴포넌트의 tone-app: 변형이 정한다.
 *   어둡게는 ThemeScope(data-ui-theme)가 따로 정한다 — 두 속성은 함께 쓴다.
 *   톤 안에서는 Density 의 두 값이 같은 결과가 된다.
 *
 * 상태
 *   app 하나. 떠 있는 동안만이다. 떠나거나 <Activity> 로 숨기면 문서가 돌아온다.
 *   둘 이상 떠 있으면 마지막 하나가 사라질 때까지 톤이 남는다.
 *   처음부터 숨긴 <Activity mode="hidden"> 안에는 두지 않는다(한 번도 보이지 않아 정리되지 않는다).
 *
 * 키보드·ARIA
 *   시맨틱 없음 — 역할 · 포커스 순서를 바꾸지 않는다.
 *
 * 수용 기준
 *   - 첫 그림부터(JS 없이도) 톤이 걸리고, 화면을 떠나면 문서가 기본 톤으로 돌아온다.
 *   - 대화상자 · 메뉴 · 선택 목록 · 알림도 톤을 따른다.
 *   - 켜지 않은 문서는 아무것도 바뀌지 않는다.
 */

export type ToneValue = "app"

/** 화면이 보이는 동안만 표시를 둔다. 떠난 화면을 DOM 에 숨겨 남길 때도 이 정리 함수가 불린다(ThemeScope 와 같다). */
function holdTone(node: HTMLDivElement) {
  node.setAttribute("data-ui-tone", "app")
  return () => node.removeAttribute("data-ui-tone")
}

function Tone({ value, children }: { value: ToneValue; children: React.ReactNode }) {
  return (
    <div ref={holdTone} data-slot="tone" data-ui-tone={value} className="contents">
      {children}
    </div>
  )
}

export { Tone }
