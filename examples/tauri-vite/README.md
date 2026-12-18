# Tauri 2 · React 19 · Vite 예제

Next 없이 이 디자인 시스템을 쓰는 최소 데스크톱 앱이다.
좌측 메뉴 · 중앙 캔버스 자리 · 우측 대화 패널 세 영역이 있고, 메뉴 선택 · 패널 여닫기 · 도구 선택은 모두 앱 상태(`useState`)로 동작한다.
캔버스 그리기와 대화 전송은 구현하지 않는다. 실제 앱은 캔버스 자리(`data-testid="canvas"`)에 자기 캔버스를 넣는다.

## 실행

```bash
npm install
npm run dev          # Vite 개발 서버 (http://localhost:1420)
npm run build        # tsc --noEmit + vite build → dist/
npm run preview      # dist 를 정적 서버로 연다
npm run tauri dev    # 데스크톱 창으로 연다 (Rust 필요)
npm run tauri build  # 앱 묶음을 만든다 (Rust 필요)
```

저장소 루트에서는 `npm run example:install` · `npm run example:build` · `npm run e2e:example` 로 같은 일을 한다.
`e2e:example` 은 `dist` 를 `vite preview` 로 띄워 Playwright 로 검사한다 — 먼저 `example:build` 를 돌린다.

`npm run dev` · `npm run build` 는 시작 전에 `npm run sync` 를 돌린다.
`scripts/sync-design-system.mjs` 가 저장소의 레지스트리 정의를 따라 필요한 파일을
`src/components/ui` · `src/lib` · `src/app` 으로 복사한다(바이트 그대로, git 무시).
실제 프로젝트는 이 스크립트 대신 `shadcn add` 로 받아 커밋한다 — 저장소 README 의 "Vite · Tauri 에서 쓰기".

`tauri dev` · `tauri build` 에는 Rust(`cargo` · `rustc`)와 운영체제별 Tauri 준비물이 필요하다
(https://tauri.app/start/prerequisites/). macOS(Apple Silicon)에서 `npx tauri build --bundles app` 으로 앱을 만들어 실행해 봤다.
Windows · Linux 묶음과 서명 · 배포는 검증하지 않았다. 화면은 `vite build` 산출물로도 검사한다.

## 의존성

| 패키지 | 왜 |
|---|---|
| `react` · `react-dom` 19 | 컴포넌트 |
| `@base-ui/react` · `class-variance-authority` · `clsx` · `tailwind-merge` · `lucide-react` | 컴포넌트가 import 한다 |
| `tailwindcss` 4 · `@tailwindcss/vite` | 토큰과 유틸리티 (PostCSS 대신 Vite 플러그인) |
| `tw-animate-css` · `shadcn` | `globals.css` 가 `@import` 한다 |
| `pretendard` | 한글 서체 (`globals.css` 가 불러온다) |
| `@fontsource-variable/inter` · `@fontsource/nunito` | 본문 · 제목 서체 self-host (`fonts-static.css` 가 불러온다) |
| `@vitejs/plugin-react` · `vite` · `typescript` | 번들 · 타입 검사 |
| `@tauri-apps/cli` | `npm run tauri` |

`next` 는 없다.

## `next/link` 별칭 — 두 곳

링크를 그리는 컴포넌트(`ButtonLink` · `IconButtonLink` · `SideNav` 링크 항목 · `GlobalNav` 링크)는
`import Link from "next/link"` 를 그대로 둔다. 번들러와 타입 검사기에서 `next/link` 를
`<a>` 를 그리는 `src/lib/static-link.tsx` 로 돌린다. 하나라도 빠지면 "next/link 를 찾을 수 없다" 오류로 드러난다.

`vite.config.ts`

```ts
resolve: {
  alias: [
    { find: /^next\/link$/, replacement: `${src}/lib/static-link.tsx` },
    { find: "@", replacement: src },
  ],
},
```

`tsconfig.json`

```json
"paths": { "@/*": ["./src/*"], "next/link": ["./src/lib/static-link.tsx"] }
```

Vitest 처럼 같은 소스를 읽는 다른 도구에도 같은 별칭을 준다.

## CSS 와 서체

`src/index.css` 에서 순서대로 불러온다.

```css
@import "./app/globals.css";      /* 토큰 · Tailwind · Pretendard */
@import "./lib/fonts-static.css"; /* --font-inter · --font-nunito (Inter · Nunito self-host) */
```

`globals.css` 의 서체 선언은 `var(--font-inter)` · `var(--font-nunito)` 에 기댄다. Next 에서는 `next/font` 가
이 두 변수를 `<html>` 에 심고, Vite 에서는 `fonts-static.css` 가 정의한다. 빠뜨리면 서체 선언 전체가 무효가 된다.
서체 파일은 모두 `dist/assets` 로 복사되고 외부 주소를 쓰지 않는다.

이 예제의 `index.css` 에는 `@source "./components/ui"` · `@source "./lib"` 두 줄이 더 있다.
복사본이 git 무시 대상이라 Tailwind 가 자동으로 훑지 않기 때문이다. 받아서 커밋하는 실제 프로젝트에는 필요 없다.

## 라우터 없이 쓰기

- `SideNav` — 항목에 `href` 대신 `id` 를 주면 `<button>` 동작 항목이 된다. 선택은 `current`, 누름은 `onItemSelect`.
- `SidePanel` — `onClose` 로 닫고, 열림은 렌더 여부로 정한다. `closeHref` 는 쓰지 않는다.
- `Popover` — `open` · `onOpenChange` 로 제어한다. Esc 로 닫으면 포커스가 트리거로 돌아온다.
- `IconButton` 을 `PopoverTrigger` 의 `render` 로 쓸 때 아이콘은 `IconButton` 의 자식으로 넣는다.
- 주소를 바꾸는 `ButtonLink` · `IconButtonLink` 는 쓰지 않거나 `#` 주소만 쓴다(전체 새로고침 이동이 된다).

## 캔버스 메뉴

캔버스 자리는 `ContextMenuArea` 로 감쌌고, 그 위에 `ContextMenu` 하나를 둔다.

- 여는 법 세 가지 — 빈 곳이나 `기존 항목` 우클릭, 빈 곳 두 번 클릭, 캔버스에 포커스를 두고 `Shift+F10`(또는 `ContextMenu` 키).
  빈 곳은 항목 추가 목록(메모 · 이미지 · 영상 · 참고 자료 불러오기…), 기존 항목은 편집 · 복제 · 붙여넣기(비활성) · 삭제를 보여 준다.
- `onCommand(command, point)` 의 `point` 는 처음 누른 뷰포트 좌표다. 메뉴가 가장자리에서 안쪽으로 펼쳐져도 바뀌지 않는다.
  예제는 마지막 명령과 그 좌표를 캔버스 안내 줄에 글자로 보여 준다.
- 앱이 맡는 일 — 뷰포트 좌표를 캔버스 좌표로 바꾸는 일(확대 · 이동 · 스크롤 보정)과 고른 명령으로 항목을 만들어 놓는 일. 이 예제는 둘 다 하지 않는다.
