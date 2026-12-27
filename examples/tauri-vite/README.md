# Tauri 2 · React 19 · Vite 예제

React 웹과 Tauri의 시작 화면은 같은 컴포넌트 카탈로그(`/`)다. 소스는 저장소 루트의 `src/components/ui` 와 `src/app/design` 이다.
Vite가 만드는 `dist/` 는 웹 배포 폴더이자 Tauri가 넣는 프런트엔드다. 앱용 화면을 별도로 작성하지 않는다.

- `/` 에서 공용 표본을 확인한다. `/?view=theme-page`, `/?view=tone-page`, `/?view=tone-page&theme=light` 는 문서 전체에 적용하는 표본이다.
- `/canvas.html` 은 기존 캔버스 예제다. 좌측 메뉴, 중앙 캔버스 자리, 우측 대화 패널의 배치와 조작을 확인한다.
- `/guarantee.html` 과 `/tone.html` 은 기존 상호작용 테스트 전용 화면이다.

## 실행

```bash
npm ci
npm run dev          # Vite 개발 서버 (http://localhost:1420)
npm run build        # tsc --noEmit + vite build → dist/
npm run preview      # dist 를 정적 서버로 연다
npm run tauri dev    # 데스크톱 창으로 연다 (Rust 필요)
npm run tauri build  # 앱 묶음을 만든다 (Rust 필요)
```

저장소 루트에서 `npm ci` 와 `npm --prefix examples/tauri-vite ci` 로 의존성을 설치한다.
웹만 만들 때는 `npm run build:web`, 두 결과물은 `npm run build:both` 로 만든다.
macOS에서 `npm run build:both -- --bundles app` 을 실행하면 이 폴더에 `dist/` 와 `src-tauri/target/release/bundle/macos/*.app` 이 생긴다.
`e2e:example` 은 `dist` 를 `vite preview` 로 띄워 Playwright 로 검사한다 — 먼저 `example:build` 를 돌린다.

`npm run dev` · `npm run build` 는 시작 전에 `npm run sync` 를 돌린다.
`scripts/sync-design-system.mjs` 가 저장소의 레지스트리 정의를 따라 필요한 파일을
`src/components/ui` · `src/lib` · `src/app` · `src/hooks` 로 복사한다. 공용 표본과 `public/design-samples` 의 로컬 자료도 복사한다.
이 경로의 사본은 매번 교체하며 git이 무시한다. 원본에서만 수정한다.
실제 프로젝트는 이 스크립트 대신 `shadcn add` 로 받아 커밋한다 — 저장소 README 의 "Vite · Tauri 에서 쓰기".

`tauri dev` · `tauri build` 에는 Rust(`cargo` · `rustc`)와 운영체제별 Tauri 준비물이 필요하다
(https://tauri.app/start/prerequisites/). macOS(Apple Silicon)에서 `npx tauri build --bundles app` 으로 앱을 만들어 실행해 봤다.
Windows · Linux 묶음과 배포용 서명 · 공증은 검증하지 않았다. 화면은 `vite build` 산출물로도 검사한다.

## 동등성 검사

저장소 루트에서 최초 한 번 `npx playwright install chromium` 을 실행한다.

- `npm run check:parity` 는 `parity` 기능을 켠 디버그 앱을 만든다. 릴리스에는 검사 스크립트나 결과 전송 명령이 없다.
  macOS에서 검사 창이 완전히 가려지면 첫 화면 갱신이 멈출 수 있어 측정 중에만 검사 창을 다른 창 위에 띄운다.
  `parity/compare.mjs` 가 앱을 실행한 뒤 같은 `dist` 를 Chromium에서 연다. 양쪽에서 `parity/probe.js` 를 실행한다.
- UI 파일 추가 시 레지스트리와 전시 목록을 대조한다. 파일명이 제목에 없으면 `covers` 로 연결한다.
  비어 있거나 같은 이름 · 상태가 중복된 표본, 측정 시간 초과, 등록되지 않은 항목도 실패다.
- 표본의 본문과 바로 아래 요소, 모든 `data-slot` 의 태그 · 역할 · 일부 ARIA 상태 · 글자 · 배경 · 간격 · 가시성 · 불투명도 · 테두리 두께와 곡률을 비교한다.
  글자는 크기 · 행간 · 굵기 · 색을 잰다. 테두리 두께 · 곡률 · 패딩 · gap은 0.001 CSS px, 바깥 여백은 0.01 CSS px 단위, 불투명 색과 알파는 완전 일치,
  반투명 색은 알파를 곱한 sRGB 채널당 최대 1단계(0~255)를 허용한다.
- 첫 명령과 마크다운 검색 결과를 선택해도 초기 화면이 문서 상단에 있는지 확인한다.
- 네이티브 `option` 은 표시 문구 · 값 · 현재 선택 상태도 비교한다. 배치 상자와 자식 요소가 모두 없는 `option` 에 한해 엔진 기본값이 다른 `gap` 을 제외한다.
- Tauri에서 읽은 `prefers-reduced-motion` 설정을 Chromium에 적용한 뒤 두 환경의 실제 설정과 로딩 표시 등 렌더링 결과를 비교한다.
- 검사할 때만 `parity/init.js` 가 스크롤바와 애니메이션을 끈다. 양쪽 표시 폭을 맞춘 뒤 파형 막대 수 등 반응형 결과까지 비교한다.
  스크롤바가 차지하는 실제 폭 · 글꼴 래스터화 · 동작 중인 애니메이션 · OS 입력기와 창 제어는 직접 검토한다.
- 동작을 바꿀 때는 `probe.js` 에 해당 상태의 조작과 기대 결과를 추가한다. 키보드 등 실제 입력 테스트는 `e2e/` 에 둔다.
  `npm run check:all` 은 저장소 검사와 위 비교, 정적 웹의 Playwright 시나리오를 실행한다. Next 사이트의 화면 회귀 검사는 `npm run e2e` 로 따로 실행한다.

## 의존성

| 패키지 | 왜 |
|---|---|
| `react` · `react-dom` 19 | 컴포넌트 |
| `@base-ui/react` · `class-variance-authority` · `clsx` · `tailwind-merge` · `lucide-react` | 컴포넌트가 import 한다 |
| `tailwindcss` 4 · `@tailwindcss/vite` | 토큰과 유틸리티 (PostCSS 대신 Vite 플러그인) |
| `tw-animate-css` · `shadcn` | `globals.css` 가 `@import` 한다 |
| `pretendard` | 한글 서체 (`globals.css` 가 불러온다) |
| `@fontsource-variable/inter` · `@fontsource/nunito` | 본문 · 제목 서체 self-host (`fonts-static.css` 가 불러온다) |
| `@fontsource-variable/geist` | 앱 톤의 영문 · 숫자 서체 self-host (`fonts-static.css` 가 불러온다) |
| `sonner` | `sonner` 컴포넌트(알림)가 import 한다 |
| `marked` · `remend` | `markdown-body` 가 import 한다(마크다운 해석 · 받는 중의 덜 닫힌 문법 고치기) |
| `@codemirror/state` · `@codemirror/view` · `@codemirror/search` | 예제 화면이 직접 import 한다. `markdown-editor` 는 import 하지 않는다 |
| `@dagrejs/dagre` · `@xyflow/react` | 그래프 배치와 표시 |
| `date-fns` · `react-day-picker` | 달력과 날짜 |
| `input-otp` · `react-resizable-panels` | 일회용 코드와 패널 크기 조절 |
| `cmdk` | `command` 가 import 한다 |
| `shiki` | `code-viewer` 가 import 한다(구문 강조. 쓰는 언어의 문법과 WASM 만 조각으로 불러온다) |
| `@vitejs/plugin-react` · `vite` · `typescript` | 번들 · 타입 검사 |
| `@tauri-apps/cli` | `npm run tauri` |

`next` 는 없다.

## Next 별칭

`vite.config.ts` 와 `tsconfig.json` 양쪽에서 같은 별칭을 지정한다. `next/link` 는 `src/catalog-static-link.tsx` 에서
카탈로그 경로를 정적 주소로 바꾼 뒤 `src/lib/static-link.tsx` 에 넘긴다. `next/image` 는 `src/lib/static-image.tsx` 에서
그림의 크기와 `fill` 배치를 처리한다. 일반 프로젝트의 설정은 [저장소 README](../../README.md#vite--tauri-에서-쓰기)에 있다.

## CSS 와 서체

`src/index.css` 에서 순서대로 불러온다.

```css
@import "./app/globals.css";      /* 토큰 · Tailwind · Pretendard */
@import "./lib/fonts-static.css"; /* --font-inter · --font-nunito (Inter · Nunito self-host) */
```

`globals.css` 의 서체 선언은 `var(--font-inter)` · `var(--font-nunito)` 에 기댄다. Next 에서는 `next/font` 가
이 두 변수를 `<html>` 에 심고, Vite 에서는 `fonts-static.css` 가 정의한다. 빠뜨리면 서체 선언 전체가 무효가 된다.
서체 파일은 모두 `dist/assets` 로 복사되고 외부 주소를 쓰지 않는다.

이 예제의 `index.css` 에는 `@source "./components/ui"` · `@source "./lib"` · `@source "./app/design"` 세 줄이 더 있다.
복사본이 git 무시 대상이라 Tailwind 가 자동으로 훑지 않기 때문이다. 받아서 커밋하는 실제 프로젝트에는 필요 없다.

## 라우터 없이 쓰기

- `Sidebar` — `SidebarMenuButton` 의 `onClick` 으로 고르고 `isActive` · `aria-current` 로 선택을 알린다. 접기는 상단의 `SidebarTrigger`(Ctrl/⌘+B).
  좁은 창의 서랍은 고른 뒤 `useSidebar().setOpenMobile(false)` 로 닫고, 하위 메뉴를 여닫는 버튼에서는 부르지 않는다.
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

## 선택 도구 모음

캔버스 안 작업대(`data-testid="stage"`)에 항목 셋(이미지 · 스토리보드 3×3 · 영상 클립)이 있고, 그 곁에 `SelectionToolbar` 하나를 둔다.

- 고르는 법 — 항목을 누르면 선택되고 그 위에 도구 모음이 뜬다. 빈 곳을 누르면 선택이 풀리고 도구 모음이 사라진다.
- 이동 · 확대 — 빈 곳을 끌거나, 캔버스에 포커스를 두고 방향키를 누르면(40px씩) 캔버스가 움직인다. 상단 띠의 `축소` · `확대` 버튼은 25%씩 바꾼다(50–200%).
  도구 모음은 항목을 따라가고, 위에 자리가 없으면 항목 아래로 간다. 창 크기를 바꿔도 작업대 안에 머문다.
- 종류별 명령 — 이미지: 크게 보기 · 생성 · 삭제. 스토리보드: 크게 보기 · 컷 분리 · `더 보기`(내보내기 · 잠금(비활성)) · 삭제.
  영상 클립: 재생 · 첫 프레임 · 마지막 프레임 · 편집(비활성) · 삭제를 아이콘만으로 보여 준다(이름은 `title` 로 보인다).
  작업대가 좁으면 뒤쪽 명령부터 `더 보기` 메뉴로 들어간다.
- 키보드 — 캔버스에 포커스를 두고 `Option+F10`(`Alt+F10`)으로 들어가 ← → · Home · End 로 옮기고 Return 으로 실행한다. Escape 는 캔버스로 돌아간다.
- 컷 줄 — 작업대 왼쪽 위의 `01` · `02` · `03`(이름 `컷 01`–`컷 03`)은 버튼이라 키보드로도 고를 수 있다(Tab 으로 닿아 Return).
  컷을 고르면 크게 보기 · 생성 · 삭제 도구 모음이 뜬다. Tab 순서는 영상 플레이어 다음이다.
- 도구를 눌러도 선택 · 캔버스 위치 · 포커스는 그대로다. 안내 줄의 `캔버스 누름` 은 늘지 않고, `도구 명령` 에 고른 명령과 대상, 횟수가 남는다.
- 앱이 맡는 일 — 캔버스 좌표를 작업대 좌표로 바꾸는 일(`월드 좌표 × 확대 + 이동`)과 명령의 실제 처리(컷 분리 · 프레임 추출 · 삭제).
  이 예제는 명령과 대상을 글자로 기록할 뿐 항목을 실제로 지우거나 나누지 않는다.

## 영상 플레이어

작업대 왼쪽 아래에 `영상 클립 · 15초` 와 `VideoPlayer` 하나가 있다. 15초 시험 영상(`public/sample-clip.webm`)을 실제로 재생한다.

- 재생 · 일시정지 · 탐색 · 다시 재생 — 컨트롤 줄의 버튼으로 재생 · 일시정지하고, 끝까지 재생하면 버튼이 `다시 재생` 으로 바뀌어 처음부터 재생한다.
  탐색 막대(`재생 위치`)를 누르거나 끌면 그 장면으로 옮긴다. 재생 중이 아니면 멈춘 채 옮긴다.
- 키 — 버튼은 Space · Return 으로 전환한다. 탐색 막대는 ← → 1초, Shift+방향키 · PageUp · PageDown 5초, Home · End 양 끝이다.
- 재생 중 포인터가 플레이어 밖으로 나가면 컨트롤 줄이 숨는다(포커스가 컨트롤 안에 있거나 컨트롤을 누르고 있으면 숨지 않는다). 멈추면 늘 보인다.
- 컨트롤 줄을 누르거나 끌어도 안내 줄의 `캔버스 누름` · `이동` 은 그대로다. 영상 면을 누르면 캔버스가 빈 곳 누름으로 받는다.
- 시험 영상 — ffmpeg `testsrc`(합성 시험 무늬, 화면에 현재 초가 보인다)로 만든 VP9/WebM 47KB, 소리 없음.
  Playwright Chromium 과 macOS 27 의 Tauri WKWebView 에서 재생 · 탐색을 확인했다. 그 밖의 OS · WebView 는 확인하지 않았다.
  WKWebView 는 재생 전 첫 장면을 그리지 않았다(영상 면이 비어 있다).
- 앱이 맡는 일 — 실제 클립 주소를 넘기는 일, 자르기 · 이어 붙이기 · 프레임 추출. 도구 모음의 `재생` 명령은 플레이어와 잇지 않았다(글자로 기록만 한다).

## 투어

상단 띠의 `투어 시작`(나침반 아이콘)을 누르면 `GuidedTour` 가 열린다. 자동으로 열리지 않는다.
강조된 곳 둘레가 어두워지고 옆에 안내 카드(`1 / 3` · 제목 · 설명 · 할 일)가 뜬다.

1. 항목을 추가해 보세요 — 캔버스 빈 곳을 우클릭해 항목 추가 메뉴를 연다(`Shift+F10` 도 된다). 메뉴가 열리면 할 일이 `✓ 메뉴를 열었습니다` 로 바뀌고 `다음` 이 켜진다.
2. 컷을 선택해 보세요 — 컷 줄에서 컷 하나(예: `02`)를 누른다. 고르면 `✓ 컷을 선택했습니다` 로 바뀐다.
3. 도구를 확인하세요 — 고른 컷 위의 도구 모음이 강조된다. 선택을 풀어 도구 모음이 사라지면 화면 전체가 어두워지고 "안내할 대상이 지금 화면에 없습니다." 가 보인다.

- 어두운 곳도 그대로 눌린다(상단의 `확대` · `대화 패널` 등). 투어는 바깥 누름으로 닫히지 않는다.
- 키 — 열리면 카드로 포커스가 간다. `F6` 으로 카드와 강조된 대상을 오간다. 카드 안에서 Escape 를 누르면 끝나고 캔버스로 돌아간다.
  메뉴 · 도구 모음 · 캔버스에 포커스가 있을 때의 Escape 는 그쪽 동작만 하고 투어는 그대로다.
- `완료` 를 누르면 고른 컷과 도구 모음이 그대로 남는다. 안내 줄의 `투어` 에 진행 중 · 완료 · 건너뜀이 보인다.
- 앱이 맡는 일 — 조작 감지(메뉴를 열었는지 · 컷을 골랐는지를 앱 상태로 `completed` 에 넘긴다), 첫 실행 저장, 다시 띄울 시점. 이 예제는 저장하지 않는다.
- Playwright Chromium 과 macOS 27 의 Tauri WKWebView 에서 위 흐름을 확인했다.

## 도움말

상단 띠의 `투어 시작` 바로 오른쪽 두 버튼이 `도움말`(물음표 아이콘)과 `전체 도움말`(번호 목록 아이콘)이다. 누르면 `HelpOverlay` 가 열린다.
화면이 옅게 어두워지고 대상마다 번호 표식이 붙으며, 패널에 같은 번호의 이름 · 설명 목록이 보인다.

- `도움말` — 기본 셋: 1 프로젝트 목록 · 2 항목 추가(캔버스 영역, 빈 곳을 우클릭해 넣는다) · 3 대화 패널.
- `전체 도움말` — 열넷: 프로젝트 목록 · 투어 · 축소 · 확대 · 대화 패널 여닫기 · 선택 · 도형 · 지우기 도구 · 항목 추가 · 스토리보드 컷 ·
  이미지 항목 · 스토리보드 항목 · 영상 미리보기 · 대화 패널. 목록은 패널 안에서 굴러간다.
- 짚기 — 목록 줄에 포인터를 올리거나 ↑ ↓ Home End 로 고르면 그 번호가 뒤집힌 색이 되고 대상 둘레에 윤곽이 생긴다.
- 닫기 — `닫기` · Escape · 바깥 누름. 연 버튼으로 포커스가 돌아오고, 프로젝트 · 선택 · 이동 · 확대는 그대로다.
- `투어 다시 보기` — 도움말을 닫은 뒤 투어 1단계를 연다. 투어 중에 도움말을 열면 투어가 건너뜀으로 끝난다(두 안내가 함께 뜨지 않게 하는 일은 앱이 한다).
- 대화 패널을 닫고 도움말을 열면 3번은 번호를 지킨 채 빈 원과 "지금 화면에 없음" 으로 적힌다. 캔버스를 위로 옮겨 작업대 밖으로 나간 항목도 같다.
- Playwright Chromium 에서 위 흐름을 모두 검사했다. macOS 27 의 Tauri WKWebView 에서는 번호 표시 · 줄 짚기 · 창 크기 · 낮은 창 ·
  `닫기` · Escape 복귀 · 대화 패널을 닫은 뒤의 3번 · 전체 열넷 · 방향키 · Tab · `투어 다시 보기` · 투어 중 열기를 손으로 확인했다.
  바깥 누름으로 닫기, 작업대 밖으로 나간 항목, 열린 채 대상이 사라지는 경우는 Chromium e2e 에서만 확인했다.

## 앱 톤 화면

`tone.html` 은 앱 톤을 검사하는 진입점이다. `<html data-ui-tone="app" data-ui-theme="dark">` 로 앱 톤을 켠 작은 화면이다(`src/ToneScreen.tsx`).
`npm run preview` 로 띄워 `/tone.html` 로 연다. `e2e/tone.spec.ts` 가 서체 파일(Geist · Pretendard)과 톤의 값, 카드 안 메모(`Textarea` 의 `plain` · `autoSize`), 폭 520 창의 말풍선(`Popover` 의 `arrow`)을, `e2e/date-picker.spec.ts` 가 폭 520 창의 날짜 고르기(`DatePicker`)를 Playwright Chromium 에서 검사한다.
Tauri WKWebView 에서는 확인하지 않았다.

## 보증 목록 화면

`guarantee.html` 은 상호작용 검사 진입점이다. 저장소 README 의 지원 범위 중 온보딩 · 연결 · 대화 스물일곱과 대화 `chat-message` · `chat-composer` 둘, 비밀 입력 `secret-input`, Google 로그인 `google-sign-in-button`, 셸 · 연결 · 대화 열(`bullet-list` · `empty` · `input-group` · `density` · `sheet` · `sidebar` · `choice-card` · `count-badge` · `field` · `result-callout`)을 한 번씩 그린다(`src/GuaranteeScreen.tsx`).
그 뒤에 떠 있는 대화 패널 `side-panel` 구역이 하나 더 있다 — 이 화면에는 상단 띠가 없어 `topOffset="none"` 을 그대로 본다.
그 뒤에 어두운 테마 범위 `theme-scope` 구역이 있고, 그다음은 그림을 눌러 고르는 썸네일 `thumbnail-button` 구역, 데스크톱 창 상단 띠 `window-titlebar` 구역, 한 상자 안에서 하나를 고르는 행 목록 `radio-list` 구역, 진행 막대와 단계 막대 `progress` 구역, 안내 · 광고 띠 `promo-banner` 구역이 차례로 있다. 이어서 트리 보기 `tree-view` 구역, 마크다운 편집기 `markdown-editor` 구역, 상세 화면의 `tabs` · `combobox` · `command` · `code-viewer` 구역과 음성 메모 파형 `audio-waveform` 구역이 있고, 맨 끝에 새 화면에서 쓰지 않는 `side-nav` · `app-shell` 구역이 있다.
대화 본문의 마크다운 `markdown-body` 구역은 `chat-message` 구역 바로 뒤에 있다.
`npm run build` 뒤 `npm run preview` 로 띄워 `/guarantee.html` 로 연다. 캔버스 예제에서 가는 링크는 없다.

- 구역마다 `data-target` 이 레지스트리 이름과 같다. 전체 목록은 공용 카탈로그가 검사한다. 캔버스 예제는 `canvas.html` 에 있다.
  그중 `side-panel` 만 이 화면에도 구역이 있다(캔버스 예제의 대화 패널은 레일, 이 화면의 구역은 떠 있는 변형).
- Label 로 감싼 체크박스 · 스위치 — `<Label><Checkbox />…</Label>` · `<Label><Switch />…</Label>` 처럼 감싸면 라벨 글자 전체가 컨트롤의 이름이 된다
  (컨트롤에 `aria-label` · `id` 를 주지 않는다). 라벨 글자를 누르면 한 번 바뀌고, 컨트롤에 포커스를 두고 Space 를 눌러도 바뀐다. Tab 으로 닿는다.
- `e2e/guarantee.spec.ts` 가 빌드 산출물을 Playwright Chromium 으로 검사한다 — 구역 · 외부 주소 없음 · Label 로 감싼 체크박스 · 스위치(이름 · 라벨 누름 · Space · 켜진 색) ·
  AlertDialog · Dialog · DropdownMenu 의 키보드 열기와 포커스 복귀 · Tooltip · Select · Collapsible · 토스트 · RadioCard 방향키 · FormField 설명 연결 · 클립보드 복사 · ScrollArea 키보드 스크롤.
- macOS 27 의 Tauri WKWebView(창 주소를 `guarantee.html` 로 바꾼 `tauri build`)에서 손으로 확인했다 — 서체 · 토큰 색과 끝까지 스크롤 ·
  체크박스 · 스위치의 라벨 누름과 Tab · Space · 포커스 링 · `연결 끊기` · `고지 보기` 를 Return 으로 열고 Escape 로 닫으면 버튼으로 포커스 복귀 ·
  `계정 메뉴` 항목 고르기 · `모델` 선택(목록이 창 안에 놓인다) · 오른쪽 아래 토스트가 뜨고 사라짐 · `도움` 에 키보드 포커스가 가면 툴팁 ·
  `명령 복사` 가 `복사됨` 이 되고 시스템 클립보드에 명령이 들어감 · `고급 설정` 펼치기 · 접기 · 라디오 카드 ↓ 이동 · ScrollArea 스크롤(막대 끌기).
  WKWebView 는 버튼 · 카드를 눌러도 포커스를 주지 않으므로 키보드 확인은 Tab 으로 닿은 뒤 했다. ↓ 로 옮긴 라디오 카드에는 포커스 링이 보이지 않았다(Tab 으로 닿은 카드에는 보인다).
- 대화 메시지 구역(`chat-message`) — 고정 넷(사용자 · 알림 · `read_file` 결과 · `run_tests` 오류) 아래에 조작으로 항목이 생긴다.
  - `응답 시작` 은 어시스턴트 메시지를 생성 중으로 더하고(있으면 본문을 비우고 되돌린다), `토큰 추가` 는 고정 조각을 하나씩 붙이고, `응답 완료` 는 완료로 바꾼다.
  - `승인 요청 띄우기` 는 0.8초 뒤 승인 대기 요청을 더한다(첫 번째 `delete_file`, 그다음부터 `send_email`). 누른 뒤 입력 칸으로 옮겨 가 있는 동안 요청이 나타나게 하려는 지연이다.
  - `입력 잠금` 은 입력 칸을 비활성으로 한다(생성 중 잠긴 입력기 흉내). 입력 칸 `질문 입력` 은 포커스 확인용 자리이고 보내기 버튼은 없다(입력기는 `chat-composer` 구역).
  - 앱(이 화면)이 맡는 일은 메시지 상태 · 도구 실행 · 스크롤 · 입력기다. `거절` 이면 그 요청을 `denied` 로 바꾸고, `승인` 이면 상태를 그대로 둔다(실행은 예제 범위가 아니다).
    기록 줄이 마지막 결정과 횟수를 보인다.
  - `e2e/chat-message.spec.ts` 가 Playwright Chromium 에서 발화자 글자 · 결과와 오류 · 생성 시작과 완료의 낭독 한 번씩 · 요청 묶음 · Shift+Tab · Enter · Space ·
    요청이 나타나도 입력 칸 포커스 유지 · 답한 뒤 입력 칸(잠겨 있으면 상태 줄)으로 포커스 · 같은 순간 여러 번 누름 · 모양 토큰을 검사한다.
  - Tauri WKWebView 에서는 손으로 확인하지 않았다.
- 대화 입력기 구역(`chat-composer`) — 고정 알림 하나 아래에 보낸 글 · 어시스턴트 메시지 · 승인 요청이 생기고, 그 아래에 입력기가 있다.
  - 입력기 `메시지 입력` 은 처음에 첨부 셋(`README.md` 2KB · `design.md` 41KB · `capture.png` 310KB)을 갖는다. 아래 줄 왼쪽의 `파일 첨부` 는
    파일 고르기를 흉내 내 `notes-1.txt` 부터 하나씩 더한다(실제 파일은 다루지 않는다).
  - 보내면(Enter 또는 `보내기`) 이 화면이 같은 처리기에서 사용자 메시지와 생성 중인 어시스턴트 메시지를 더하고, 입력 칸과 첨부를 비우고, 응답 중으로 바꾼다.
    `중지` 는 생성 중인 메시지를 `중단됨`(`stopped`)으로 바꾸고 대기로 돌린다. `응답 끝내기` 는 완료로 바꾼다.
  - `승인 요청 추가` 는 승인 대기 `delete_file` 요청을 곧바로 더한다. 요청의 `returnFocus` 는 입력기의 ref 다. `거절` 이면 그 요청을 `denied` 로 바꾼다.
  - `입력기 잠금` 은 입력기를 `disabled` 로 한다. 기록 줄이 보냄 · 중지 · 첨부 삭제 횟수와 마지막으로 보낸 글(JSON 글자)을 보인다.
  - `e2e/chat-composer.spec.ts` 가 Playwright Chromium 에서 여러 줄 입력과 Enter · Shift+Enter · 빈 값과 공백 막기 · 한 버튼의 이름 전환과 응답 중 Enter 막기 · 낭독 ·
    두 번 누름과 길게 누름 · 조합 중 Enter(합성 이벤트와 CDP 로 만든 조합) · 승인에서 넘어온 반복 Enter · 첨부와 지운 뒤 포커스 · 그림 타일(터치에서 가운데를 눌러도 남는지 포함) · 잠금 · 높이 · 모양 토큰을 검사한다.
    CDP 조합은 macOS 한글 입력기가 내는 이벤트 순서를 재현하지 않는다.
  - Tauri WKWebView 에서는 손으로 확인하지 않았다(한글 입력기 · 입력 칸이 자라는지 포함).
- 비밀 입력 구역(`secret-input`) — 폼 안에 비밀 입력 `접속 토큰` 과 버튼 줄, 그 아래 기록 줄, 대화상자를 여는 버튼이 있다.
  - 맞는 값은 가짜 토큰 `tok-example-0001`(16자)이다. 가짜 연결 함수가 이 값과 같은지만 본다. 화면은 받은 값을 상태에 넣지 않고 그리지 않는다 — 읽은 횟수 · 길이 · 결과만 기록한다.
  - `토큰 제출`(또는 칸에서 Return)은 `take()` 로 값을 한 번 읽고, 틀리면 오류 문장을 주고 칸에 포커스를 돌린다. 칸이 비어 있으면 `토큰 제출` 이 꺼진다.
    `입력 취소` 는 `clear()`, `다시 읽기` 는 `take()` 를 한 번 더 부른다(이미 비어 길이 0 이 기록된다), `입력 잠금` 은 칸을 `disabled` 로 한다.
  - 기록 줄이 읽음 횟수 · 마지막 길이 · 결과(`none` · `connected` · `failed`) · 채움을 보인다.
  - `대화상자에서 넣기` 는 비밀 입력 `대화상자 토큰` 이 든 대화상자를 연다. 닫으면 내용이 떼어지며 칸이 비워진다(제출 버튼은 없다).
  - `e2e/secret-input.spec.ts` 가 Playwright Chromium 에서 타자 막기와 한 번 낭독 · 실제 붙여넣기(클립보드 권한 + Cmd/Ctrl+V)와 통째로 바꾸기 · 줄바꿈 제거 ·
    Backspace · Delete 의 전체 비우기 · Enter 제출 · 제출 · 실패 · 취소 · 대화상자 닫힘 · 잠금 · 이름과 속성 · Tab · 모양 토큰을 검사하고,
    문서의 HTML · 콘솔 · 이 칸과 그 조상의 React 상태 · prop 에 붙여넣은 값이 없음을 본다(React 내부 구조 `__reactFiber$` 에 기댄다).
    끌어다 놓기 · 자동 고침 · 되돌리기는 합성 이벤트로, 조합 글자는 CDP 로 만든 조합으로만 본다.
  - Tauri WKWebView 는 아직 확인하지 않았다(`beforeinput` · `paste` · 한글 입력기 · Return 제출 포함). 앱은 빌드만 했고 손으로 확인하지 않았다.
- Google 로그인 구역(`google-sign-in-button`) — 로그인 줄, 조작 줄, 기록 줄, 넓은 버튼이 차례로 있다. 실제 로그인은 하지 않는다.
  - 로그인 줄에 `Google 계정으로 로그인` 과, 비중을 견주는 `이메일로 로그인`(`Button variant="outline" size="lg"`, 누르면 아무 일도 없다)이 있다.
  - `Google 계정으로 로그인` 을 누르면 시도 수가 늘고 처리 중이 된다. 타이머가 없다 — 조작 줄의 `로그인 완료 처리`(`signed-in`) · `로그인 실패 처리`(`failed`)가 처리 중을 끝낸다.
    `Google 버튼 잠금` 은 버튼을 `disabled` 로 한다(`aria-pressed`).
  - 기록 줄이 시도 횟수와 상태(`idle` · `pending` · `signed-in` · `failed`)를 보인다.
  - 넓은 버튼은 폭 320px 칸 안의 `Google 계정으로 계속하기`(`action="continue"` · `className="w-full"`)다. 로고는 왼쪽 12px 에 남고 글자가 남은 자리 가운데에 선다.
  - `e2e/google-sign-in-button.spec.ts` 가 Playwright Chromium 에서 색(손으로 적은 Google 값) · 로고 바이트의 SHA-256 과 canvas 다섯 점의 색 · 로고가 요소가 아님 ·
    치수(로고 20px · 자리 · 글자 앞 42px · 뒤 12px · 높이 40 · 곡률 · 글자) · 넓은 버튼 · 이름 · 옆 버튼과의 높이 · hover · 눌림 · Tab · Enter · Space · 포커스 표시 ·
    처리 중(자리 · 포커스 · 이름 · 로고 유지, 다시 실행 안 됨) · 비활성(면 · 테두리 · 글자 · opacity · filter · 로고 그대로 · Tab 이 건너뜀) · 강제 색상 에뮬레이션의 계산 값을 검사한다.
    로고의 모양, 강제 색상 모드에서 로고 안쪽이 그려지는지는 이 검사가 보지 못한다.
  - **Tauri WKWebView 는 아직 확인하지 않았다** — 로고 자산이 `foreignObject` 안의 `conic-gradient` 에 기대므로 WKWebView 에서 로고가 그려지는지가 가장 큰 미확인 위험이다.
    앱은 빌드만 했고 손으로 확인하지 않았다.
- 셸 · 연결 · 대화 구역(Google 로그인 구역 다음의 열) — 구역마다 하나씩 그린다.
  - `bullet-list` — 이름이 `사용 조건` 인 목록에 항목 둘.
  - `empty` — `연결이 없습니다` 제목 · 설명과 `연결 추가` 버튼.
  - `input-group` — 앞 글자 `질문` · 입력 칸 `묶음 질문 입력` · 뒤 버튼 `묶음 보내기`. 버튼을 누르면 아래 `보냄 N회` 가 는다.
  - `density` — `Density value="compact"` 안의 `작업 화면 버튼` 과 밖의 `기본 화면 버튼`.
  - `sheet` — `Density value="compact"` 안에서 여는 `작업 패널` 과 밖에서 여는 `기본 패널`.
  - `sidebar` — `Density value="compact"` 안의 `SidebarProvider`(`defaultOpen={false}`). 메뉴는 `작업 공간` 아래 `대화` · `연결` 이고, 트리거는 `사이드바 열기·닫기` 다.
    768px 미만에서는 트리거가 `Sheet`(`dialog` 이름 `사이드바`)를 열고, 그 포털이 셸과 같은 `data-ui-density="compact"` 를 받는다.
    이 폭에서는 compact 여도 값이 기본 밀도다(compact 값은 768px 이상 · fine pointer 에서만 바뀐다). 768px 이상에서는 화면 왼쪽에 붙는 패널이 열리고 Ctrl/⌘+B 로도 여닫는다.
  - `choice-card` — 라디오 카드 `구독` · `API 키`(이 화면의 상태로 고른다)와 `#target-count-badge` 로 가는 `ChoiceCardLink`(`prefetch="auto"` — 문자열 값이라 걸러지지 않으면 DOM 속성으로 남는다).
  - `count-badge` — `9`(읽는 글자 `9건`)와 `0`(단위 `개`).
  - `field` — `작업 공간 이름` 입력 칸에 설명 · 오류 문장이 이어진다.
  - `result-callout` — 처음부터 있는 진행 안내 `브라우저에서 로그인을 기다리는 중` 은 역할이 없다. `계정 확인 마치기` 를 누르면 나타나는 `계정을 확인했습니다` 는 `live` 라 `status` · `polite` 다.
  - `e2e/shell-targets.spec.ts` 가 Playwright Chromium 에서 검사한다 — 열 구역이 그려짐 · 600px 폭에서 트리거가 연 `사이드바` 대화상자(Enter 로 열기, `data-mobile`,
    가장 가까운 `data-ui-density` 가 `#root` 밖의 Sheet 포털이고 `compact` 임, `--spacing` 이 셸 본문과 같음, Escape 로 닫고 트리거로 포커스 복귀) ·
    1280px 폭에서 같은 트리거가 대화상자 없이 왼쪽 패널을 열고(`data-state` · 화면 안에 들어옴 · `--sidebar` 면 색) Ctrl/⌘+B 로 닫음 ·
    `작업 패널` 의 포털이 `compact` 이고 `--spacing` 3.2px, `기본 패널` 은 밀도 속성이 없고 4px, 둘 다 Escape 로 트리거에 포커스 복귀 ·
    `Density` 안팎의 `--spacing` 과 버튼 높이(32 · 36) · `result-callout` 구역에 `alert` 가 없음(같은 화면 `alert` 구역의 `Alert` 로 조회를 대조)과 진행 안내에 `role` · `aria-live` 가 없음,
    누른 뒤 `status` 하나 · `polite` · `assertive` 없음, 왼쪽 2px 강조선과 톤 배경 · 목록과 항목 수 · 빈 상태 글자 · addon 누름으로 입력 포커스와 Enter 로 묶음 버튼 ·
    라디오 카드 Space 전환과 테두리 색 · 링크가 `<a>` 이고 `prefetch` 속성이 없으며 Enter 로 해시만 바뀌고 선택이 남음 · 개수 표시의 보이는 숫자와 읽는 글자 · 0 의 굵기 ·
    입력 칸 이름 · `aria-describedby` 의 두 문장 · 라벨 누름으로 포커스 · 오류가 `alert` 임. 모든 검사에서 콘솔 오류 · 실패한 요청이 없다.
  - 터치 기기(`pointer: coarse`)의 밀도, 모바일 사이드바 `Sheet` 의 폭은 검사하지 않았다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.** 앱은 빌드만 했고 손으로 확인하지 않았다.
- 떠 있는 대화 패널 구역(`side-panel`) — 조작 줄 · 기록 줄 아래에 패널이 열린다. 패널은 **처음에 닫혀 있다**(열면 `fixed` 로 화면 오른쪽을 덮는다).
  - 조작 줄(`aria-pressed`): `떠 있는 패널` 은 패널을 열고 닫는다. `상단 띠 자리 비우기` 는 `topOffset` 을 `nav` 로(켜짐) · `none` 으로(꺼짐, 처음) 바꾼다.
    `레일` 은 `variant` 를 `rail` 로(켜짐) · `floating` 으로(꺼짐, 처음) 바꾼다.
  - 패널 `떠 있는 패널` 은 `bodyLayout="fill"` 이다. 머리 동작은 `대화 기록`(동작 없음) · `새 대화`(기록을 비운다) 순이고 그 오른쪽에 닫기가 있다.
    본문은 `ScrollArea` 안의 기록(처음 알림 서른 줄)과 입력기 `패널 메시지 입력` 이다. 보내면 기록에 한 줄이 더해진다.
  - 기록 줄이 새 대화 · 보냄 횟수를 보인다.
  - `e2e/side-panel.spec.ts` 가 Playwright Chromium(1600×900 · 1000×700 · 800×900)에서 검사한다 — 처음 닫힘 · 띠 없는 화면의 위치(위 · 오른쪽 · 바닥 여백 12px, 폭) ·
    네 변 1px 테두리와 색 · 곡률 · 그림자 없음 · 둥근 모서리 바깥 점이 패널이 아님(안쪽 점은 패널) · 띠 자리 전환의 위치 · 레일 전환(가장자리 · 왼쪽 선만 · 곡률 0 · 띠 자리) ·
    스페이서 폭 · 머리 버튼의 순서 · 간격 · 높이 · 제목과 겹치지 않음 · Tab 순서 · `새 대화` 와 닫기 · 기록만 스크롤하고 본문은 스크롤하지 않음 ·
    입력기가 바닥 패딩 위에 있고 기록을 비우거나 보내도 자리가 같음 · 800px 폭에서 흐름 안 전폭 배치와 테두리 · 곡률. 모든 검사에서 콘솔 오류 · 실패한 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다**(둥근 모서리 잘라 내기 · 채움 본문의 높이 포함). 앱은 빌드만 했고 손으로 확인하지 않았다.
- 어두운 테마 범위 구역(`theme-scope`) — 위에 `화면 전체 어둡게` 토글(`aria-pressed`) 하나, 아래에 `ThemeScope value="dark"` 로 감싼 카드가 있다.
  - 카드 안: 색을 정하지 않은 글자 · charcoal 글자, 상태 Badge 넷(승인 · 검토 중 · 확인 필요 · 반려), 오류 `FormField`,
    포털 넷(`어두운 대화상자` · `어두운 팝오버` · `실행 위치 (어두운 범위)` 선택 · `어두운 메뉴`), Google 버튼(기본 · 비활성).
    상태 표시는 Badge 상태 variant 로 보인다.
  - 토글은 `<html>` 에 `data-ui-theme="dark"` 를 달고 뗀다(예제 화면이라 DOM API 로 다룬다. 구역이 사라지면 뗀다). 처음에는 밝다 — `canvas.html` · `guarantee.html` 은 모두 밝게 시작한다.
  - 그 옆의 `이 화면만 어둡게` 는 `ThemeScope extent="page"` 로 감싼 짧은 글을 넣고 빼고, `감춰 두기` 는 그 글을 `<Activity>` 로 숨긴다. 떠 있는 동안만 문서 전체가 어둡고, 숨기거나 빼면 돌아오는 것을 같은 스펙이 검사한다.
  - `e2e/theme-scope.spec.ts` 가 Playwright Chromium 에서 빌드 산출물(theme-static 의 `globals.css`)을 검사한다 — 범위 안 카드 면 · 글자가 범위 토큰 값이고 범위 밖과 다름 ·
    색을 정하지 않은 글자 · 상태 Badge 넷과 오류 글자의 대비 4.5:1 이상 · 범위 안에서 연 Dialog · Popover · Select · DropdownMenu 의 면이 범위의 popover 이고 포털이 `data-ui-theme` 을 닮 ·
    Google 버튼(기본 · 비활성)이 Google 구역의 같은 상태와 같음 · 토글로 body 바탕과 `color-scheme` 이 바뀌고 되돌아옴. 모든 검사에서 콘솔 오류가 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다**(스크롤 막대 · 네이티브 목록 · 창 가장자리 · Sonner 토스트 포함). 앱은 빌드만 했고 손으로 확인하지 않았다.
- 썸네일 구역(`thumbnail-button`) — `<img>` 를 넣은 선택 버튼 `장면 01, 등대`(처음 선택) · `장면 02, 바다` 와 `<video>` 를 넣은 동작 버튼 `영상 추가, 15초` 가 있다. 동작 버튼을 누르면 아래 `영상 추가 N회` 가 는다.
  - `e2e/shell-targets.spec.ts` 가 Playwright Chromium 에서 검사한다 — `<img>` · `<video>` 가 그림 면을 채움 · Space 로 선택이 바뀜 · 동작 버튼에 `aria-pressed` 가 없고 누르면 횟수가 늚. 콘솔 오류 · 실패한 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 창 상단 띠 구역(`window-titlebar`) — `Density value="compact"` 안에 창 버튼 자리를 비운 띠와 비우지 않은 띠가 하나씩 있다. 위 띠의 버튼 `띠에서 새 문서` 를 누르면 아래 `띠에서 새 문서 N회` 가 는다.
  - 예제 창은 기본 제목 표시줄을 쓰고 끌기 권한이 없다. 그래서 이 창에서는 띠를 끌어도 창이 움직이지 않는다. 창 설정과 권한은 저장소 README 의 "데스크톱 창 상단 띠 — WindowTitlebar" 에 있다.
  - `e2e/shell-targets.spec.ts` 가 Playwright Chromium 에서 검사한다 — compact 에서도 높이 32px · 창 버튼 자리 80px · 버튼이 마우스와 Enter 로 눌림. 콘솔 오류 · 실패한 요청이 없다.
  - **실제 Tauri 창에서의 끌기와 WKWebView 는 아직 확인하지 않았다.**
- 행 목록 구역(`radio-list`) — `실행 위치` 에서 `이 기기`(처음 선택) · `원격 서버` · `팀 서버`(비활성, 설명 대신 이유) 중 하나를 고른다. 고르면 아래 `고른 값: …` 이 바뀐다.
  - `e2e/shell-targets.spec.ts` 가 Playwright Chromium 에서 검사한다 — 행을 눌러 고름 · 방향키로 옮김 · 고른 행의 바탕 · 비활성 이유가 설명으로 이어짐. 콘솔 오류 · 실패한 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 진행 막대 구역(`progress`) — 이어진 막대 `내려받기 진행률`(40%)과 단계 막대 `1 / 3 단계` 가 있다. `다음 단계로` 를 누르면 현재 막대가 한 칸 옮겨 가고 3단계에서 멈춘다.
  - `e2e/shell-targets.spec.ts` 가 Playwright Chromium 에서 검사한다 — 이어진 막대의 이름과 값 · 단계 막대가 `3단계 중 1단계` 라는 이름 하나로 읽힘 · 누르면 이름 · 글자 · 현재 막대가 함께 바뀜 · 현재 막대의 색과 두 배 길이. 콘솔 오류 · 실패한 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 안내 · 광고 띠 구역(`promo-banner`) — 처음에는 빈 자리와 그 아래 글만 있다. `내용 도착` 을 누르면 광고 띠 `팀 요금제 첫 달 무료`(그림 · `자세히 보기` · `닫기`)가 그 자리에 들어오고, `닫기` 를 누르면 다시 빈 자리가 된다.
  - `e2e/shell-targets.spec.ts` 가 Playwright Chromium 에서 검사한다 — 오기 전 · 온 뒤 · 닫은 뒤의 높이가 같음 · 빈 자리가 보조 기술에 보이지 않음 · 띠의 이름이 배지 글자와 제목임 · 그림이 60 × 40px 자리를 채움 · 알림으로 낭독하는 속성이 없음. 콘솔 오류 · 실패한 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 대화 본문 구역(`markdown-body`) — 처음에는 비어 있다. `끝까지` 를 누르면 제목 · 굵게 · 링크 · 두 열 표 · `ts` 코드 블록 · 글자로 보이는 `<b>HTML</b>` 이 나온다. `처음부터` 뒤 `아홉 글자 더` 로 받는 중의 모습을 한 걸음씩 보고, 누른 링크는 아래 `누른 링크` 에 적힌다(이동하지 않는다).
  - `e2e/markdown-body.spec.ts` 가 Playwright Chromium 에서 검사한다 — 제목 · 표 · 복사 버튼 · HTML 이 요소가 되지 않음 · 링크 클릭과 가운데 클릭이 콜백으로만 옴 · 글이 늘어도 코드 블록의 요소가 그대로임 · 화면 밖 주소로 가는 요청이 없음. 콘솔 오류 · 실패한 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 트리 보기 구역(`tree-view`) — 창고를 펼치면 테이블을 읽고, 더 보기로 다음 쪽을 읽는다.
  - `e2e/tree-view.spec.ts` 가 Playwright Chromium 에서 검사한다 — 화살표로 펼치기와 읽기 한 번 · 더 보기 · Enter 로 고르기. 콘솔 오류 · 실패한 요청 · 화면 밖 주소로 가는 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 마크다운 편집기 구역(`markdown-editor`) — CodeMirror 6 을 붙인 원문 편집 칸 하나.
  - `e2e/markdown-editor.spec.ts` 가 Playwright Chromium 에서 검사한다 — 문법 색 · 찾은 곳 · 서체가 토큰 값이고, 키보드 포커스가 틀에 보이며, 글을 고칠 수 있음. 콘솔 오류 · 실패한 요청 · 화면 밖 주소로 가는 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 음성 메모 파형 구역(`audio-waveform`) — 소리 없이 재생 여부와 위치만 화면이 갖는 줄 하나와, 그 위의 녹음 줄(`AudioWaveformRecording`) 하나.
  - `e2e/audio-waveform.spec.ts` 가 Playwright Chromium 에서 검사한다 — 재생과 일시정지 · 화살표와 누르기로 위치 옮기기 · 빼기 · 녹음 일시정지와 계속. 콘솔 오류 · 실패한 요청 · 화면 밖 주소로 가는 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 상세 화면 구역(`tabs` · `combobox` · `command` · `code-viewer`) — 탭 넷, 2,000개 가운데 고르는 컬럼 검색, 용어 명령 목록, SQL · YAML · Turtle 을 바꿔 보는 코드 보기.
  - `e2e/detail-targets.spec.ts` 가 Playwright Chromium 에서 검사한다 — 탭의 화살표와 Enter · 2,000개에서 좁혀 고르기와 `limit` · 명령 목록의 거르기와 실행 · 코드의 구문 색과 줄 번호, 원문 그대로 복사 · 고른 언어의 문법만 불러옴. 콘솔 오류 · 실패한 요청 · 화면 밖 주소로 가는 요청이 없다.
  - **Tauri WKWebView 는 아직 확인하지 않았다.**
- 스크린 리더가 실제로 읽는 소리, Windows · Linux WebView 는 확인하지 않았다.
