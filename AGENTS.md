# AGENTS.md

이 저장소에서 일하는 에이전트가 지킬 규칙이다.

## 0. 최우선 — 열린 이슈부터 확인한다

어떤 작업이든 시작하기 전에 처리되지 않은 요청이 있는지 먼저 본다.

```bash
gh issue list --repo bhcha/design-system --state open
```

1. 열린 이슈가 있으면 받은 지시를 시작하기 전에 목록(번호·제목·라벨)을 사용자에게 보여 주고,
   이슈부터 처리할지 지시한 작업을 먼저 할지 묻는다. 사용자가 고르기 전에는 어느 쪽도 시작하지 않는다.
2. 이슈를 처리할 때는 [요청 처리 과정](REQUESTS.md#처리-과정)을 따른다.
   - 설계 첫 항목에 **만들기 전 판단**을 적는다. 쓸 제품 화면과 시도한 조합을 확인하고,
     토큰 값 → 있는 variant·조합 → 새 prop → 새 파일 순서로 검토해 해결되는 단계에서 멈춘다.
   - 정보가 모자라면 댓글로 묻고 `needs-info` 를 단다.
   - 시작하면 `in-progress` 를 단다.
   - 커밋 메시지에 `Closes #번호` 를 넣고, 무엇으로 해결했는지 이슈에 댓글로 남긴다.
3. `gh` 가 로그인되어 있지 않거나 네트워크가 없어 확인하지 못하면, 확인하지 못했다고 사용자에게 알린다.
   확인 없이 넘어가지 않는다.

## 기본 규칙

1. **시각 정본은 `design.md` 다.** 색·서체·곡률·간격·컴포넌트 모양은 여기서 정한다.
   원문과 다르게 쓰는 부분은 `design.md` 의 "이 앱에서의 적용 차이" 목록에만 둔다.
   목록에 없는 차이를 새로 만들지 않는다.
2. **토큰은 `src/app/globals.css` 에만 둔다.** 이름은 shadcn 시맨틱 이름
   (`--background` · `--primary` · `--border` …)을 쓴다. 컴포넌트·화면 코드에 hex·rgb 색이나
   px 값을 직접 쓰지 않는다.
3. **화면(페이지)은 `src/components/ui` 를 조립만 한다.** 화면이 정하는 것은 배치·간격·글자뿐이다.
   raw 요소에 배경·테두리·곡률·그림자·링을 입혀 카드나 버튼을 따로 만들지 않는다.
   lint 가 이를 막고, 위반이 있으면 `next dev` · `next build` 가 시작을 거부한다.
4. **필요한 것이 없으면 `components/ui` 에 컴포넌트나 variant 를 추가한다.**
   - 파일 머리에 스펙 주석을 단다. 다음 다섯 항목이 반드시 있어야 한다(단위 테스트가 검사한다):
     `해부도` · `토큰` · `상태` · `키보드·ARIA` · `수용 기준`
   - `/design` 카탈로그(`src/app/design`)에 표본을 추가한다. `components/ui` 의 모든 파일이
     카탈로그에서 import 되어야 한다(단위 테스트가 검사한다).

## 서버·클라이언트 경계

- **서버 컴포넌트에서 쓰는 shadcn cva 는 `*-variants.ts` 로 분리한다.**
  `"use client"` 모듈에서 내보낸 함수는 서버 컴포넌트가 호출할 수 없다.
  예: `badge-variants.ts` · `tabs-variants.ts`.
- **서버에서 ReactNode 를 받아 목록 옆에 렌더하는 `"use client"` 컴포넌트는 안정된 key 를 준다.**
  배열 index 나 매 렌더 바뀌는 값을 key 로 쓰면 하이드레이션 뒤 상태가 엉뚱한 항목에 붙는다.

## 함정

1. **Tailwind v4 `@theme` 순서** — `--color-*: initial;` 은 `@theme inline` 시맨틱 색 정의보다
   **앞**에 둔다. 뒤에 두면 `bg-primary` 같은 시맨틱 색까지 함께 지워진다.
2. **cascade layer** — 전역 기본값(`html` · `body` · 요소 선택자 스타일)은 반드시 `@layer base` 안에 둔다.
   레이어 밖에 두면 utilities 레이어를 이겨서 컴포넌트에서 조정할 수 없게 된다.

## 컴포넌트를 추가하거나 고칠 때마다

수정 전 [카탈로그 비교 절차](tools/catalog/README.md)에 따라 `before`를 저장한다. 이미 작업 중이면 기준 커밋을 별도 작업 폴더에 열어 저장한다.
공개 입력이나 동작을 바꿀 때는 [공통 명세](foundation/README.md)에서 의도한 변경을 먼저 정한다. 상속한 웹 속성은 실제 사용이 확인된 경우에만 공통으로 올린다.
`npm run foundation:draft`로 구현과 차이를 검토한다. 초안을 통째로 덮어쓰지 않는다.

1. `src/components/ui` 와 `src/app/globals.css` 에서 한 번만 수정한다. `examples/tauri-vite` 의 동기화된 사본은 빌드 때 교체된다.
2. `src/app/design` 에 변경된 variant · 상태를 실제로 렌더하는 `<Specimen name="이름.tsx" state="…">` 을 둔다.
   제목에 파일명이 없거나 여러 UI를 묶으면 `covers="이름 다른이름"` 으로 실제 사용하는 항목을 명시한다. 표본 이름과 상태 조합을 구분한다.
3. 입력 · 포커스 · 열고 닫기처럼 달라진 동작은 `examples/tauri-vite/parity/probe.js` 에서 두 런타임이 같은 결과를 내는지 검증한다.
   실제 키 입력은 Playwright 시나리오에도 추가한다. OS 단축키 · 한글 조합 · 창 끌기 등은 대상 앱에서 직접 확인하고 미확인 항목을 남긴다.
4. 변경한 UI를 실제 조합에 놓고 같은 단계의 시작점 · 관계별 간격 · 정보 위계 · 긴 한글과 영문 · 세 자리 이상 수량을 확인한다.
   밝게와 어둡게, 좁은 폭에서도 텍스트 · 배지 · 보조 동작의 충돌을 검사한다. 양쪽에 같은 결함이 있어도 실패하도록
   변경과 관련된 기대값을 공용 검사에 추가한다. 예시는 `/design#composition`과 `checkComposition`을 본다.
5. `npm run registry:build` 뒤 `after`를 저장한다. `npm run catalog:compare`로 화면과 공개 속성·토큰 차이를 확인한다.
   `npm run catalog:check`가 보고한 차이가 의도한 변경이면 `npm run catalog:update`로 목록을 갱신해 함께 커밋한다.
6. `npm run check:all` 을 돌린다. 레지스트리 · 표본 누락, 두 환경의 차이가 있으면 해당 표본부터 고치고 다시 검사한다.
   다음 [검사 범위와 실행법](README.md#웹과-tauri-동등성)을 따른다. 변경한 화면의 기존 스냅샷 검사는 별도로 유지한다.

## 토큰과 컴포넌트 변경을 Freya에 인계할 때

- React 웹과 Tauri는 같은 UI 코드를 쓴다. Freya는 같은 토큰과 공통 명세를 읽어 별도로 구현하고 검증한다.
  Freya 구현은 해당 작업을 맡은 세션에서 진행한다.
- 토큰이나 컴포넌트를 추가·수정하면 `src/app/globals.css`의 조건별 토큰, [공통 명세](foundation/README.md)의
  입력·기본값·상태별 동작, 실제 표본 가운데 무엇이 달라지는지 확인한다.
  `references.tokensByItem`은 설치 항목별 참조 목록이다. 상태별로 어느 부분에 어떤 토큰을 쓰는지는 동작 명세와 표본에서 확인한다.
- 인계할 때는 고정한 커밋에서 `npm run catalog:check`로 검증한 `build/foundation.json`의 버전과 출처,
  변경한 컴포넌트 ID와 토큰, 비교할 장면 ID와 기대 동작을 남긴다. 생성 파일은 직접 고치지 않는다.
  공통 명세에 없는 동작이나 웹 전용 입력은 구분해서 적는다.
- Freya 구현을 맡은 세션은 [항목별 비교 순서](freya/README.md#하나를-고치고-비교하는-순서)에 따라 고친 상태의 입력과 기대값을 추가한다.
  `npm run freya:compare`로 전체를 대조한다. X11이 없으면 `npm run freya:compare:headless`로 검사하고 CI의 실제 창 결과를 따로 확인한다.
- React 웹·Tauri 검사 결과와 Freya 실측 결과를 구분한다. Freya에서 같은 기준을 확인하지 못한 항목은
  미구현·미측정·차이 있음 중 해당 상태와 근거를 남긴다. 카탈로그 등재만으로 세 환경의 동등성을 판정하지 않는다.

## 검증

작업을 마치기 전에 돌린다.

```bash
npm run lint
npm run check:guards
npm run typecheck
npm run test
npm run e2e        # 화면을 바꿨을 때
npm run check      # 위 단계(e2e 제외)와 build 를 한 번에
npm run check:all  # check + 실제 Tauri와 Chromium 비교 + 정적 웹 상호작용 검사 + 표본 캡처 검사
```

## 교차 리뷰 부르기

구현한 쪽이 반대쪽에 리뷰를 맡긴다. 자기가 구현한 것을 자기가 리뷰하는 것으로 대신하지 않는다.

- Claude 가 구현하면 PR 에 `impl:claude` 라벨을 붙이고 `@codex review` 댓글을 단다. 고친 커밋을 올린 뒤에도 같은 댓글을 다시 단다.
- Codex 가 구현하면 PR 에 `review:claude` 라벨을 붙인다. 한 PR 에는 한쪽만 부른다.
- PR 본문에 목표, 범위, 범위 밖, 돌린 검사와 못 돌린 검사를 적는다. 리뷰하는 쪽은 이것을 기준으로 본다.
- critical 과 high 만 고친다. medium 과 low 는 고치지 않고 PR 에 남겨 두었다가 나중에 모아서 고친다. critical 이나 high 를 고치는 줄에서 함께 풀리는 것은 예외다.
- 받아들이지 않는 지적에는 그 자리에 근거를 답한다.

## Code Review Rules

PR 을 리뷰하는 에이전트가 따른다. 구현하지 않은 쪽이 리뷰한다. 리뷰할 때는 맨 위의 "열린 이슈부터 확인한다"를 하지 않는다.

### 무엇을 지적하나

- PR 본문의 목표와 범위, 연결된 이슈, `design.md` 에 견준다. 범위 밖의 개선, 취향, 전부터 있던 문제는 지적으로 올리지 않는다.
- 사실로 확인한 것만 올린다. 파일과 줄, 깨지는 입력이나 상태, 그 결과를 적는다.
- 심각도는 넷이다. critical 과 high 만 병합을 막는다.
  - critical(P0): 비밀이나 개인정보 노출, 가져다 쓰는 앱의 빌드나 화면이 통째로 깨짐, 사용자가 입력한 것을 잃음.
  - high(P1): PR 이 약속한 동작이 깨짐, 알리지 않은 공개 prop · 이름 · 토큰의 변경이나 제거, 키보드나 스크린 리더로 쓸 수 없게 됨, 시험을 지우거나 약하게 해서 통과시킴.
  - medium, low: 그 밖의 것. 많아야 다섯 개를 한 줄씩 적는다.

### 이 저장소에서 꼭 볼 것

- 컴포넌트는 레지스트리로 여러 앱에 설치된다. 이미 설치한 앱이 코드를 고쳐야 하는 변경이면 PR 본문에 적혀 있어야 한다.
- 색, 서체, 곡률, 간격은 토큰으로만 쓴다. `design.md` 에 없는 차이를 새로 만들지 않는다.
- 공개 저장소다. 개인정보, 로컬 경로, 다른 제품의 이름과 그림이 들어가지 않는다.

### 다시 볼 때와 끝

- 다시 리뷰할 때는 앞에서 나온 critical 과 high 가 고쳐졌는지, 고친 커밋이 새 문제를 만들었는지만 본다.
- 구현한 쪽이 근거를 적고 받아들이지 않은 지적은 새 증거가 없으면 다시 올리지 않는다.
- 마지막 커밋에 critical 과 high 가 없으면 끝이다. 다섯 번 리뷰해도 남으면 멈추고 사용자에게 묻는다.
- 리뷰하는 쪽은 코드를 고치거나 push, 승인, 병합하지 않는다.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
