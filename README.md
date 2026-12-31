# design-system

개인 디자인 시스템이다. 세 가지를 묶었다.

- **컴포넌트** — shadcn/ui(Base UI, `base-nova` 스타일) 원본과 그 위에 조립한 복합 컴포넌트
- **토큰** — `design.md`(Ollama 분석 원문 + 적용 차이)를 `src/app/globals.css` 의 shadcn 시맨틱 변수로 옮긴 값
- **lint** — 토큰 밖의 값과 컴포넌트 밖에서 새로 만든 UI를 오류로 막는 ESLint 설정 묶음

Next.js 16 · React 19 · Tailwind CSS v4 기반이다.

## Freya 네이티브 UI

[Freya 작업 공간](freya/README.md)은 같은 저장소의 React 카탈로그와 공통 명세를 읽는다.
`npm run freya:watch`로 토큰과 구현 목록을 동기화한다. `npm run freya:compare`는 React와 Freya를 각각 실행해 화면과 동작을 비교한다.
[설치 항목 137종의 비교 범위](freya/README.md#같은-입력으로-검사하는-범위)와 [최초 통합 당시의 실행 화면](freya/evidence/README.md)을 참고한다.
X11이 없는 환경은 `npm run freya:compare:headless`로 검사하고 `build/freya/index.html`에서 결과를 확인한다.

## 실행

```bash
npm install            # 첫 설치에서 실패하면 npm install --legacy-peer-deps
npm run dev
```

첫 설치 때 npm 의존성 해석기 버그로 peer 충돌이 날 수 있다. 그때는 `--legacy-peer-deps` 를 붙인다.

- `http://localhost:3000/design` — 컴포넌트 카탈로그(전 컴포넌트의 상태 표본)
- `http://localhost:3000/mockup` — Folio 프로젝트 라이브러리 목업
- `http://localhost:3000/mockup/docs` — Folio 문서 시스템 목업

### 카탈로그에서 조합을 고르는 법

| 화면 | 조합과 사용 기준 |
|---|---|
| `/design#controls` | 도구 모음은 `ButtonGroup`으로 동작별로 묶는다. 메뉴가 많은 화면은 `Sidebar size="lg"`로 이름과 하위 메뉴의 시작점을 맞춘다. |
| `/design#controls` | 화면에 남는 알림은 `ResultCallout layout="inline"`을 쓴다. 남은 시간을 보여 주는 알림은 아래 예처럼 `ToastNotification`에서만 시간을 잰다. |
| `/design#field-patterns` | 복사와 제출이 필요한 읽기 전용 값은 `Input variant="plain"`으로 표시한다. 파일은 `type="file"`, 여러 파일은 `multiple`을 함께 쓴다. 검색 돋보기와 입력 칸 사이는 `InputGroupAddon`과 `Separator`로 나눈다. |
| `/design#field-patterns` | `Input mask="####/##/##"`는 text와 tel에서 숫자 자리를 채운다. 변경 이벤트와 폼 제출 값 모두 구분 기호가 들어간다. 날짜 유효성은 사용하는 화면에서 검사한다. `ColorPicker`는 HEX 6자리 또는 불투명도를 포함한 8자리를 쓴다. |
| `/design#content-patterns` | 표지는 `CardMedia`, 본문 안 사진은 `placement="inset"`, 테두리를 공유하는 목록은 `CardGroup`, 높이가 다른 자료 모음은 `Masonry`를 쓴다. 출처가 있는 짧은 인용은 `QuoteBlock variant="plain"`을 쓴다. |
| `/design#content-patterns` | `VideoDialog`에 영상 파일 경로를 준다. 외부 플레이어는 앱과 다른 신뢰할 수 있는 HTTPS 출처를 `embedOrigin`에 고정하고 해당 출처의 삽입 주소를 `src`로 전달한다. 플레이어는 자기 출처에서 스크립트와 저장소를 사용할 수 있다. 사용자 입력에서 허용 출처를 만들지 않는다. |
| `/design#collaboration` · `/design#service` | 대화·프로필·사진 선택·업무 보드·주문·재고·예약·결제는 화면의 상태와 기존 UI를 조합한 예제다. 서버에 전송하거나 저장하지 않는다. |
| `/design#map` | [Natural Earth 세계 지도](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/)를 로컬 SVG 경로로 표시한다. 지점 다섯 곳의 예시 수치는 키보드로 선택할 수 있는 범례에도 제공한다. |

알림을 표시할 때는 화면에 `Toaster`를 한 번 두고 `sonner`의 `toast.custom`을 호출한다. 닫기와 시간 만료 모두 같은 알림을 지운다. 알림 위에 포인터나 키보드 초점이 있으면 남은 시간이 유지된다.

```tsx
toast.custom(
  (id) => (
    <ToastNotification
      title="저장 완료"
      description="수정한 내용을 저장했습니다."
      duration={5000}
      onDismiss={() => toast.dismiss(id)}
    />
  ),
  { duration: Infinity },
)
```

### HTML 목업

[`public/mockups/project-library.html`](public/mockups/project-library.html)을 브라우저에서 바로 열 수 있다.
기존 UI 컴포넌트와 토큰으로 만든 프로젝트 라이브러리이며, 검색·필터·즐겨찾기·보기 전환·상세 보기·프로젝트 추가가 동작한다.
CSS·JavaScript·서체를 포함한 단일 파일이라 서버나 인터넷 연결이 필요 없다. 샘플 데이터의 변경은 새로고침하면 초기화된다.

화면 소스는 `src/app/mockup/project-library.tsx`다. 수정 후 다시 내보내려면:

```bash
npm run build
npm run mockup:export
```

[`public/mockups/docs-library.html`](public/mockups/docs-library.html)은 왼쪽 메뉴가 있는 문서형 목업이다.
대웅 문서 시스템 샘플의 탐색 구조를 참고하고, 이 저장소의 컴포넌트와 시각 토큰을 사용한다.
상단 고정 카테고리, 접이식 왼쪽 문서 메뉴, 읽는 위치를 표시하는 오른쪽 목차, 문서 검색(Ctrl/⌘+K), 모바일 메뉴가 동작한다.
상단 메뉴는 60px + 48px, 좌·우 열은 240px·208px, 본문 컨테이너는 최대 900px이다.
1280px 미만에서는 오른쪽 목차를 숨기고 1024px 미만에서는 왼쪽 메뉴를 서랍으로 연다.
추가한 문서용 탐색과 상단 변형은 `/design#app-frame`에서 볼 수 있으며, 적용 차이는 `design.md` 10번에 기록했다.
본문 10개는 문서 작성 예시이며, 실제 조직의 공식 정책이 아니다. 서체와 실행 코드를 포함해 오프라인에서도 열 수 있다.

```bash
npm run build
npm run mockup:export -- docs
```

### 문서 화면 컴포넌트

승인한 문서 목업의 배치를 공통 컴포넌트로 제공한다. `/design#app-frame`에 조립 예제와 상태 표본이 있다.

| 역할 | 컴포넌트 | 사용 기준 |
|------|----------|-----------|
| 문서 상단 | `GlobalNav layout="docs"` | 60px 상단바, 1440px 안쪽 폭 |
| 카테고리 | `LinkTabs variant="docs"` | 상단바 아래 고정, 좁은 화면에서 가로 스크롤 |
| 3열 배치 | `DocsShell` | 좌측·본문·우측 폭, 고정 위치, 탐색 영역 스크롤을 담당 |
| 문서 목록 | `DocsSideNav` | 현재 카테고리의 문서만 전달, `defaultOpen`으로 그룹의 초기 상태 지정 |
| 본문 목차 | `DocsToc` | 현재 문서의 주요 절만 전달, 읽는 절에 `current: true` |
| 모바일 메뉴 | `DocsMobileMenu` | 기본 버튼은 1024px 미만, 문서 선택·Esc·배경 클릭으로 닫기 |
| 본문 절 | `DocsSection` | H2 제목과 앵커 여백, 고정 메뉴에 제목이 가리지 않도록 처리 |
| 문서 이동 | `DocsPager` | 전체 카드 링크, 이전·다음 중 존재하는 방향만 전달 |

작업 화면의 옆 메뉴는 `Sidebar`로 만들고, 문서 읽기 화면은 `DocsShell`·`DocsSideNav`를 쓴다.
`AppShell`·`SideNav`는 새 화면에서 쓰지 않는다. 대신 `sidebar`를 쓴다.
색상·서체·버튼·카드는 기존 시스템을 공유한다. 문서 URL과 현재 위치의 출처는 호출하는 화면이 관리한다.
`DocsToc`는 목차의 모양과 의미를 담당하며 스크롤 감지나 라우터를 내장하지 않는다.

```tsx
import { GlobalNav } from "@/components/ui/global-nav";
import { LinkTabs } from "@/components/ui/link-tabs";
import { DocsMobileMenu } from "@/components/ui/docs-mobile-menu";
import { DocsSideNav, DocsToc } from "@/components/ui/docs-navigation";
import { DocsPager } from "@/components/ui/docs-pager";
import { DocsShell, DocsSection } from "@/components/ui/docs-shell";
import { SkipLink } from "@/components/ui/skip-link";

const groups = [{
  id: "writing", label: "문서 만들기",
  items: [{ label: "작성 안내", href: "/docs/writing", current: true }],
}];

export function WritingGuide() {
  return <>
    <SkipLink targetId="docs-main" />
    <GlobalNav layout="docs" brand={<span className="flex items-center gap-3">
      <DocsMobileMenu title="작성 가이드" groups={groups} />Docs
    </span>} />
    <LinkTabs variant="docs" label="문서 카테고리" current="guide"
      items={[{ value: "guide", label: "작성 가이드", href: "/docs/writing" }]} />
    <DocsShell articleLabelledBy="guide-title"
      sidebar={<DocsSideNav title="작성 가이드" groups={groups} />}
      toc={<DocsToc items={[{ label: "문서의 구조", href: "#structure", current: true }]} />}>
      <h1 id="guide-title" className="font-heading text-3xl font-semibold sm:text-4xl">작성 안내</h1>
      <DocsSection id="structure" title="문서의 구조"><p>목적부터 다음 행동까지 정리합니다.</p></DocsSection>
      <DocsPager next={{ label: "검토와 공유", href: "/docs/review" }} />
    </DocsShell>
  </>;
}
```

`DocsMobileMenu`는 기본적으로 자체 상태를 쓰며 필요하면 `open`·`onOpenChange`로 제어한다.
`DocsShell`의 `mainId`를 바꾸면 `SkipLink`와 메뉴의 `returnFocusId`도 같은 값으로 맞춘다.
카탈로그처럼 기존 main 안에 셸을 넣을 때는 `contentAs="section" sticky={false}`를 사용한다.
개별 설치는 `@bhcha/docs-shell`, `@bhcha/docs-navigation`, `@bhcha/docs-mobile-menu`, `@bhcha/docs-pager`로 받는다.
레지스트리 배포 전에는 이 저장소의 로컬 소스와 생성된 `public/r` 파일을 기준으로 검토한다.

`next dev` · `next build` 는 시작할 때 lint 를 돌리고, 위반이 하나라도 있으면 시작하지 않는다.
잠깐 끄려면 `DESIGN_SYSTEM_LINT=off npm run dev`.

## 스크립트

| 명령 | 하는 일 |
|------|---------|
| `npm run lint` | `src` · `tools` · `e2e` ESLint (경고 0개 기준) |
| `npm run check:guards` | lint 규칙이 심어 둔 위반을 실제로 잡는지 검사 |
| `npm run typecheck` | `next typegen` 뒤 `tsc --noEmit` |
| `npm run test` | Vitest 단위 테스트 (토큰 · 카탈로그 등재 · 스펙 주석) |
| `npm run e2e` | Playwright (카탈로그 · 토큰 · 접근성). `npm run build` 뒤 실행하며, 기본 포트 3210이 사용 중이면 `E2E_PORT=43210 npm run e2e` |
| `npm run registry:build` | `registry.json` 과 `public/r/*.json` 을 다시 만든다 (컴포넌트·토큰·lint 를 바꾼 뒤) |
| `npm run catalog:build` | 설치 항목, 컴포넌트, 속성, 토큰과 표본을 추출하고 [공통 명세](foundation/README.md)와 대조해 `build/catalog.json`, `build/foundation.json`, 버튼·체크박스·스위치 장면을 생성 |
| `npm run foundation:draft` | 현재 구현의 속성 분류를 검토용 `build/interfaces.proposed.json`으로 저장 |
| `npm run foundation:web` | 버튼·체크박스·스위치의 치수, 상태, 토큰, 키보드와 클릭을 Chromium에서 공통 명세와 대조 |
| `npm run catalog:check` | 추출 결과를 승인된 목록과 대조하고 추출·비교 테스트 실행 |
| `npm run catalog:update` | 검토한 변경을 `tools/catalog/catalog.lock.json`에 기록 |
| `npm run catalog:capture -- <새 폴더>` | 해당 시점의 카탈로그, 웹 빌드, 기본·보충 표본과 조작 상태를 저장 |
| `npm run catalog:compare -- <폴더>` | `before`와 `after`를 비교해 오프라인 목업을 만들고 전 항목 탐색 검사 |
| `npm run catalog:live -- <폴더>` | 두 웹 빌드를 나란히 조작하는 로컬 비교 화면 실행 |
| `npm run check` | lint → check:guards → typecheck → test → catalog:check → build 를 한 번에 |
| `npm run example:install` | `examples/tauri-vite` 의 의존성 설치 (`next` 없음) |
| `npm run example:build` | 예제를 Next 없이 빌드 (`tsc --noEmit` + `vite build`) |
| `npm run e2e:example` | 예제의 `dist` 를 정적 서버로 띄워 Playwright 로 검사 (`example:build` 뒤에) |
| `npm run build:web` | React 카탈로그를 한 번 빌드해 `examples/tauri-vite/dist/` 에 출력 |
| `npm run build:both` | 같은 웹 빌드를 실행하고 그 `dist/` 를 Tauri에 내장해 앱도 생성 |
| `npm run check:parity` | 검사 전용 Tauri 앱과 Chromium에서 같은 빌드의 표본과 동작 비교 |
| `npm run check:all` | `check` → 버튼·체크박스·스위치 실측 → `check:parity` → `e2e:example` → 현재 빌드의 표본과 캡처 검증 |

[카탈로그 추출 규격과 전후 비교 방법](tools/catalog/README.md)을 참고한다. 바꾸기 전에 먼저 `before`를 저장한다.

## 웹과 Tauri 동등성

React UI 정본은 `src/components/ui`, 토큰은 `src/app/globals.css`, 공용 표본은 `src/app/design` 이다.
정적 웹과 데스크톱은 `examples/tauri-vite/index.html` 과 `src/catalog.tsx` 를 공유한다.
Tauri의 `beforeBuildCommand` 가 Vite를 한 번 실행한다. `frontendDist` 가 가리키는 `../dist` 를 그대로 웹 서버의 루트에 배포할 수 있다.
기존 Next.js 사이트(`npm run build`, `/design`)와 Next용 `@bhcha/all` 도 유지한다.

처음에는 Node.js와 [Tauri 빌드 도구](https://v2.tauri.app/start/prerequisites/)를 준비하고 저장소 루트에서 실행한다.
실제 앱 창을 열 수 있는 환경이 필요하다. 자동 비교의 기준 환경은 macOS다.

```bash
npm ci
npm --prefix examples/tauri-vite ci
npx playwright install chromium
npm run build:both -- --bundles app  # macOS에서 dist와 .app을 한 번에 생성
npm --prefix examples/tauri-vite run preview  # 웹에서 확인
```

컴포넌트를 하나 추가하거나 수정할 때마다 다음 순서로 검토한다.

1. `src/app/design` 에서 변경된 상태를 `<Specimen name="button.tsx" state="비활성">` 같은 표본으로 실제 표시한다.
   제목에 이름이 없는 경우 `covers="button-link"` 로 연결한다. 등록 이름은 파일명에서 확장자를 뺀 값이다.
   변형 파일(`*-variants.ts`)과 토큰의 변경도 사용하는 컴포넌트의 표본에서 확인한다.
2. 동작이 달라지면 [공용 검사](examples/tauri-vite/parity/probe.js)에 두 환경에서 실행할 조작과 기대 결과를 추가한다.
   키보드 입력은 Playwright에서, OS 단축키 · 입력기 · 창 조작은 실제 앱에서도 확인한다.
3. [화면 조합 기준](design.md)을 적용해 정렬 · 간격 · 겹침 · 숫자와 설명의 위계를 두 환경에서 각각 검사한다.
   변경한 조합에 맞게 긴 한글과 영문, 세 자리 이상의 수량, 좁은 폭, 밝은 화면과 어두운 화면을 포함한다.
   예를 들어 [/design#composition](http://localhost:3000/design#composition)에서 보조 동작과 측정선을 켜고,
   사진집 이름이 줄어도 수량과 동작 버튼은 그대로 보이는지 확인한다. 공용 검사의 `checkComposition`은
   이 예시의 사이드바 48건과 본문 8건을 자동으로 확인한다. 320px 창에서 수치 설명(`InfoPopover`)을 열고
   양쪽 여백이 5px씩 남는지, 본문이 가로로 넘치지 않는지도 확인한다. 다른 화면은 해당 조합의 검사를 함께 추가한다.
4. `npm run registry:build` 로 설치 파일을 갱신한다. 변경 후 목업과 추출 차이를 검토한 뒤 의도한 차이만 `npm run catalog:update`로 반영한다.
   `npm run check:all` 로 검증한다. 화면을 바꿨으면 `npm run e2e` 도 돌린다.
   빠르게 차이만 재현하려면 `npm run check:parity` 를 쓴다. [CI](.github/workflows/parity.yml)도 push와 PR에서 `check:all` 을 실행한다.
5. 실패한 표본 이름 · 상태 · 속성으로 두 화면을 대조한다. 화면별로 컴포넌트 사본을 수정하지 않는다.
   비교를 통과하면 `examples/tauri-vite/test-results/parity.md` 와 GitHub Actions 실행 요약에서 컴포넌트별로 일치한 표본을 볼 수 있다.
   PR에는 바꾼 컴포넌트마다 검사 결과와 확인하지 못한 동작을 적는다.

검사는 레지스트리 전체와 표본 이름, 비어 있는 표본, 하위 요소 수, 역할과 상태, 글자 크기 · 행간 · 굵기, 곡률 · 패딩, 글자색 · 배경색을 비교한다.
이미지 로드, 재생 전 영상 대기, 체크박스와 스위치 전환·복원, 부분 선택 표시와 비활성 색, 대화상자 열기 · 입력 포커스 · 닫기, 페이지 테마와 톤 전환도 확인한다.
[세부 범위](examples/tauri-vite/README.md#동등성-검사)를 참고한다. 모든 조작이나 화면 픽셀 전체가 같다는 보장은 없다.

## 폴더

```
design.md                  시각 정본 (컬러·타이포·곡률·간격·컴포넌트)
src/app/globals.css        토큰 (shadcn 시맨틱 이름)
src/components/ui/         shadcn 원본 + 복합 컴포넌트
src/app/design/            /design 카탈로그
src/lib/                   cn()·서체·토큰 JS 미러와 테스트
tools/design-system-lint/  다른 프로젝트에서 쓸 수 있는 lint 묶음
tools/eslint-rules/        자체 가드 규칙 (lint 묶음이 쓴다)
tools/registry/            shadcn 레지스트리 생성기
tools/catalog/             공개 API·토큰 추출과 전후 비교 도구
registry.json · public/r/  shadcn 레지스트리 (생성물 — 직접 고치지 않는다)
e2e/                       Playwright 테스트
examples/tauri-vite/       React 웹 · Tauri 공용 빌드와 동등성 검사
```

## 다른 프로젝트에서 쓰기

**정본은 이 GitHub 저장소의 `main` 이다.** https://github.com/bhcha/design-system

shadcn 레지스트리로 배포한다. 쓰는 프로젝트는 `shadcn` CLI 로 컴포넌트·토큰·lint 를 받는다.
받은 파일은 쓰는 프로젝트의 코드가 되지만, 기준은 언제나 이 저장소의 `main` 이다.

**전제** — 기본은 Next.js(App Router) · React 19 · Tailwind CSS v4 · `src/` 폴더 · `@/*` → `./src/*` 경로 별칭.
컴포넌트가 `next/link` · `next/font` 를 쓴다.
Next 가 없는 React · Vite(예: Tauri 2)는 아래 "Vite · Tauri 에서 쓰기"를 따른다.

### 1. 레지스트리 등록

`npx shadcn@latest init` 을 한 적이 없으면 먼저 한다(`components.json` 이 생긴다).
그다음 `components.json` 에 레지스트리를 추가한다.

```json
{
  "registries": {
    "@bhcha": "https://raw.githubusercontent.com/bhcha/design-system/main/public/r/{name}.json"
  }
}
```

### 2. 설치

```bash
npx shadcn@latest add @bhcha/all --overwrite   # 토큰(theme) + 모든 컴포넌트
npx shadcn@latest add @bhcha/lint               # 디자인 시스템 lint (선택)
```

하나씩 받을 수도 있다. 처음 한 번은 `theme` 을 받고, 그다음 필요한 컴포넌트를 받는다.
컴포넌트가 쓰는 다른 컴포넌트와 npm 패키지는 함께 설치된다.

```bash
npx shadcn@latest add @bhcha/theme --overwrite
npx shadcn@latest add @bhcha/button @bhcha/card @bhcha/badge
```

`components.json` 을 고치지 않고 주소로 받아도 된다.

```bash
npx shadcn@latest add https://raw.githubusercontent.com/bhcha/design-system/main/public/r/button.json
```

| 항목 | 내용 |
|---|---|
| `theme` | `src/app/globals.css`(토큰 — 쓰는 프로젝트의 파일을 **덮어쓴다**) · `src/lib/fonts.ts` · `src/lib/design-tokens.ts` · Pretendard(npm) |
| `<컴포넌트 이름>` | `src/components/ui/<이름>.tsx` 하나와 그것이 쓰는 컴포넌트·패키지. 이름은 파일 이름과 같다 |
| `theme-static` | Next 없이 쓰는 토큰과 서체 — `globals.css` · `src/lib/fonts-static.css`(Inter · Nunito self-host) · `src/lib/design-tokens.ts`. `theme` 대신 받는다 |
| `static-link` | `src/lib/static-link.tsx` — Next 가 없는 번들에서 `next/link` 를 대신하는 `<a>` |
| `theme-scope` | `src/components/ui/theme-scope.tsx` — 화면 일부를 어두운 테마로 켜는 범위. 값은 `theme` · `theme-static` 의 `globals.css` 에 있다 |
| `all` | `theme` 과 모든 컴포넌트 |
| `lint` | `tools/design-system-lint/` · `tools/eslint-rules/` 와 ESLint 의존성 |

### 새 화면에서 쓰지 않는 컴포넌트

아래 컴포넌트는 다른 컴포넌트와 겹치거나 지금 쓰는 제품이 없다. 새 화면에서 쓰지 않는다. 파일과 레지스트리 항목은 남아 있고,
지울지는 따로 정한다. 앱 톤 조정 대상에서도 뺀다(`design.md` 22번).

| 컴포넌트 | 대신 쓸 것 |
|---|---|
| `lozenge` | Badge 의 상태 variant |
| `radio-group` | radio-list · radio-card |
| `drawer` | sheet · side-panel |
| `order-list` | item · progress · numbered-steps |
| `history-list` | item · progress · numbered-steps |
| `gap-checklist` | item · progress · numbered-steps |
| `flow-steps` | item · progress · numbered-steps |
| `stage-flow` | item · progress · numbered-steps |
| `miller-columns` | table · data-table |
| `miller-navigator` | table · data-table |
| `data-grid` | table · data-table |
| `data-grid-selectable` | table · data-table |
| `graph-view` | 지금 쓰는 제품 없음 |
| `resizable` | 지금 쓰는 제품 없음 |
| `text-input` | input · textarea · select · native-select |
| `side-nav` | sidebar |
| `app-shell` | sidebar |

### 3. 서체 연결

`theme` 이 넣은 `fontVariables` 를 `<html>` 에 단다(Inter·Nunito 를 `next/font` 로 불러온다).
한글 Pretendard 는 `globals.css` 가 npm 패키지에서 불러오므로 따로 할 일이 없다.

제목(`font-heading`)은 `<html lang="ko">` 에서 영문 · 숫자까지 Pretendard 로, 그 밖의 언어에서 Nunito 로 그린다(`design.md` 적용 차이 21).
`lang` 이 없으면 한글 화면이어도 Nunito 가 먼저다.
한글 화면만 있는 프로젝트는 쓰지 않는 파일을 미리 받지 않게 `fonts.ts` 의 Nunito 에 `preload: false` 를 줘도 된다.

`fontVariables` 에는 Geist 도 들어 있으며, 앱 톤을 켠 화면에서만 받는다(미리 불러오지 않는다).
앱 톤에서는 제목과 본문 모두 Geist + Pretendard 이고, `lang="ko"` 의 제목 규칙(적용 차이 21)을 따르지 않는다(적용 차이 22).

```tsx
// src/app/layout.tsx
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
```

### Vite · Tauri 에서 쓰기

React 19 · Vite 웹과 Tauri 2 앱은 `@bhcha/all-static` 으로 같은 컴포넌트를 받는다.
컴포넌트 코드 수정 없이 번들러와 타입 검사기에서 Next 전용 링크 · 이미지의 별칭을 지정한다.

- **지원 범위** — `registry:ui` 전체. `all` 과 `all-static` 을 같은 목록에서 생성한다.
  `tools/registry/static-targets.mjs` 도 이 목록을 읽는다. 새 UI 추가 시 별도 목록에 등록할 필요가 없다.
  - 기존 앱과의 호환을 위해 남긴 항목도 검사한다. 카탈로그의 ‘새 화면에서 쓰지 않음’ 표시는 계속 적용된다.
    새 화면에는 `app-shell` · `side-nav` 대신 `sidebar` 를 쓴다.
  - `Figure` 는 정적 빌드에서 `static-image` 를 통해 원본 이미지를 쓴다. `priority` 는 즉시 로딩과 높은 요청 우선순위로 연결한다.
    Next 앱은 기존 `next/image` 의 최적화를 유지한다.
  - `use-mobile` 은 `sidebar` 가 끌어오는 훅이고 `src/hooks/use-mobile.ts` 로 설치된다.
  - `badge-variants.ts` · `button-variants.ts` · `navigation-menu-variants.ts` · `tabs-variants.ts` 는 따로 받는 이름이 없다. `badge` · `button` · `navigation-menu` · `tabs` 에 담겨 함께 온다.
  - **밀도** — `Density value="compact"` 는 768px 이상 · fine pointer 에서만 값이 바뀐다. `Sheet` 를 비롯한 포털은 연 곳의 `data-ui-density` 를 이어받는다.
    사이드바가 `Sheet` 로 바뀌는 768px 미만에서는 속성은 이어지지만 값은 기본 밀도다.
  - **result-callout** — 기본은 역할이 없고, `live` 를 주면 `role="status"` · `aria-live="polite"` 다. `role="alert"` 는 쓰지 않는다. 실패 · 차단은 `Alert` 를 쓴다.
  - `ChoiceCardLink` 는 `next/link` 별칭(`static-link`)을 쓴다.
  - `sonner` 항목은 npm 패키지 `sonner` 를 함께 설치한다. `<Toaster />` 를 앱에 한 번 두고, `toast()` 는 `sonner` 패키지에서 import 한다.
  - **code-viewer** — `"use client"` 가 없는 한 파일이라 Next 서버 화면과 Vite 에서 같은 이름으로 쓴다. 언어마다 처음 한 번 문법을 불러오느라 멈추므로
    `<Suspense fallback={<CodeViewerSkeleton />}>` 로 감싼다. 그 뒤에는 `code` 가 바뀌어도 멈추지 않는다.
    언어는 `sql` · `yaml` · `turtle` · `python` · `java` · `json` · `typescript` · `tsx` · `javascript` · `bash` · `text` 다. 쓰는 언어의 문법만 조각으로 불러온다.
    구문 분석은 WebAssembly(파일 요청 없이 번들에 든다)로 한다. CSP 를 켠 앱은 `script-src` 에 `'wasm-unsafe-eval'` 이 필요하다.
    문법을 불러오지 못하면 색 없이 원문을 보이고 콘솔에 오류를 남긴다.
    이름과 상태 글은 `labels` 로 바꾼다(아래 "박힌 글자"). `CodeViewerSkeleton` 의 글은 `filename` 으로 바꾼다.
    `shiki` 는 `~4.5.0` 으로 설치한다. 4.6 부터는 `Response.bytes` 가 없는 웹뷰(Safari 18 · Chrome 132 미만)에서 구문 색이 모두 사라진다.
  - **combobox · command** — 가상 스크롤이 없다. 수천 개에서 고를 때 `Combobox` 는 `limit` 으로 그리는 수를 줄인다(예제는 2,000개에 `limit={50}`).
    `Command` 에는 그런 값이 없어 항목을 앱이 줄여 넘긴다. 수천 개를 한 번에 그렸을 때의 성능은 재지 않았다.
  - **Label** — `Checkbox` · `Switch` 를 `Label` 로 감싸면 라벨 글자가 컨트롤의 이름이 되고, 라벨을 눌러도 Space 를 눌러도 바뀐다.
    확인 범위는 [예제 README 의 "보증 목록 화면"](examples/tauri-vite/README.md#보증-목록-화면) 에 있다.
- **설치** — `main` 에 공개된 레지스트리를 사용한다. 전체 묶음에는 `theme-static` · `static-link` · `static-image` 가 포함된다.

  ```bash
  npx shadcn@latest add @bhcha/all-static
  ```

  필요한 컴포넌트만 받으려면 `@bhcha/theme-static`, 두 어댑터와 필요한 항목을 개별 설치한다.

- **링크와 이미지 별칭** — `next/link` 는 `static-link.tsx`, `next/image` 는 `static-image.tsx` 로 연결한다.
  번들러와 타입 검사기 두 곳에 모두 둔다(Vitest 같은 다른 도구도 같은 별칭이 필요하다).

  ```ts
  // vite.config.ts
  import { fileURLToPath, URL } from "node:url";
  import tailwindcss from "@tailwindcss/vite";
  import react from "@vitejs/plugin-react";
  import { defineConfig } from "vite";

  const src = fileURLToPath(new URL("./src", import.meta.url));

  export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: /^next\/image$/, replacement: `${src}/lib/static-image.tsx` },
        { find: /^next\/link$/, replacement: `${src}/lib/static-link.tsx` },
        { find: "@", replacement: src },
      ],
    },
  });
  ```

  ```json
  // tsconfig.json 의 compilerOptions
  "paths": {
    "@/*": ["./src/*"],
    "next/link": ["./src/lib/static-link.tsx"],
    "next/image": ["./src/lib/static-image.tsx"]
  }
  ```

- **CSS · 서체** — CSS 진입 파일에서 `globals.css` 다음에 `fonts-static.css` 를 불러온다.
  `fonts-static.css` 가 `next/font` 대신 `--font-inter` · `--font-nunito` 와 앱 톤의 `--font-geist` 를 정의한다(npm 패키지에서 self-host, 외부 주소 없음).

  ```css
  @import "./app/globals.css";
  @import "./lib/fonts-static.css";
  ```

- **라우터가 없으면** — 옆 메뉴(`SidebarMenuButton`)는 `onClick` 으로 앱 상태를 바꾸고 `isActive` 와 `aria-current` 로 선택을 알린다.
  좁은 창의 서랍은 고른 뒤 `useSidebar().setOpenMobile(false)` 로 닫고, 하위 메뉴를 여닫는 버튼에서는 부르지 않는다. `SidePanel` 은 `onClose`,
  `Popover` 는 `open` · `onOpenChange` 로 앱 상태에서 제어한다.
  주소를 바꾸는 `closeHref` · `ButtonLink` · `IconButtonLink` 는 쓰지 않거나 `#` 주소만 쓴다.
- **예제** — [`examples/tauri-vite/`](examples/tauri-vite/README.md). 설치 · 실행 · Tauri 골격과 검증 범위가 거기 있다.

### 밀도 — compact (선택)

작업 화면(워크벤치)처럼 한 화면에 더 많이 보여야 하면 앱 셸 전체를 `Density` 로 감싼다.
브라우저 배율이나 `zoom`·`transform: scale()` 대신 간격 토큰이 0.8배, 글자가 타입 스케일
한 단계 아래(최소 12px)가 된다. 768px 이상 정밀 포인터 환경에서만 적용한다.
컨트롤 높이는 간격 배율과 분리했다. 기본 36px는 compact에서 32px가 되고, 명시적인
sm(32px)·lg(40px)·아이콘(16px)은 줄어들지 않는다. 터치 환경에서는 실제 컨트롤 영역을
최소 44px로 넓히며 입력 글자는 16px 이상을 유지한다.

```tsx
// src/app/layout.tsx
import { Density } from "@/components/ui/density";

<body>
  <Density value="compact">{children}</Density>
</body>
```

- `SidebarProvider` 처럼 크기 변수를 정하는 컴포넌트보다 **바깥**에 둔다.
- 포털로 열리는 대화상자·팝오버·툴팁·메뉴도 연 곳의 밀도를 따른다.
- 컴포넌트마다 `size` 를 골라 맞추지 않는다. 기본 밀도로 되돌릴 곳은 `<Density value="default">`.
- 값과 예외는 `design.md` 적용 차이 9·11–18, 표본은 `/design#density`와 `/design#astryx`.

### 어두운 테마 — data-ui-theme (선택)

데스크톱 작업 도구처럼 어두운 화면을 기본으로 쓰면 `data-ui-theme="dark"` 범위를 켠다.
범위 안에서는 색 토큰만 바뀐다(곡률 · 간격 · 서체 · 그림자 · 포커스 링은 그대로). 값은 `design.md` 적용 차이 20 이다.
기본은 밝은 테마이며, 범위를 켜지 않은 화면은 바뀌지 않는다.

- **화면 전체** — `<html>` 에 속성을 단다. 첫 그림부터 어둡고, body 바탕 · 문서 스크롤 막대 · body 아래 포털이 모두 따라온다.

  ```tsx
  // Next — src/app/layout.tsx  (Vite · Tauri 는 index.html 의 <html>)
  <html lang="ko" data-ui-theme="dark">
  ```

  Tauri 창 자체의 배경색은 앱 설정(`tauri.conf.json`)이 맡는다.
- **한 화면만 전체** — 여러 화면 가운데 하나만 어두우면 그 화면을 `ThemeScope extent="page"` 로 감싼다. `<html>` 을 고치지 않아도
  그 화면이 떠 있는 동안 body 바탕 · 문서의 `color-scheme` · body 아래 포털까지 어둡고, 떠나면 돌아온다. 서버 HTML 만으로 첫 그림부터 어둡다.

  ```tsx
  // Next — src/app/studio/layout.tsx
  import { ThemeScope } from "@/components/ui/theme-scope";

  export default function StudioLayout({ children }: { children: React.ReactNode }) {
    return (
      <ThemeScope value="dark" extent="page">
        {children}
      </ThemeScope>
    );
  }
  ```

  - `loading.tsx` 가 있거나 화면이 늦게 오면 `page.tsx` 가 아니라 그 경로의 `layout.tsx` 에서 감싼다. `page.tsx` 안에서 감싸면 로딩 화면이 밝다.
  - 처음부터 숨긴 `<Activity mode="hidden">` 안에는 두지 않는다. 보이지 않는데도 문서가 어두워진다. 보였다가 숨긴 화면은 괜찮다.
  - 앱의 모든 화면이 어두우면 위의 `<html data-ui-theme="dark">` 를 쓴다.
  - CSS `:has()` 를 쓴다 — Chrome · Edge 105, Safari 15.4, Firefox 121 부터. Tailwind CSS v4 의 지원 범위(Chrome 111 · Safari 16.4 · Firefox 128) 안이다.
  - 표본은 `/design/theme-page`, 검사는 `e2e/page-theme.spec.ts`.
- **화면 일부** — `ThemeScope` 로 감싼다. 상자를 만들지 않고 면을 칠하지 않는다 — 면은 안쪽 컴포넌트(Card 등)가 칠한다.
  안에서 연 Dialog · Popover · Select · DropdownMenu · Tooltip 같은 포털도 같은 범위를 따른다.

  ```tsx
  import { ThemeScope } from "@/components/ui/theme-scope";

  <ThemeScope value="dark">
    <Card>…</Card>
  </ThemeScope>
  ```

  `extent` 없이 화면 전체를 감싸지 않는다 — body 바탕과 문서 스크롤 막대가 밝은 채로 남는다. 앱의 모든 화면은 `<html>` 로, 한 화면만 전체는 `extent="page"` 로 켠다.
- **규칙**
  - `:root` 변수를 hex 로 덮어쓰지 않는다. 이미 덮어쓴 프로젝트는 **범위를 켜기 전에 자기 덮어쓰기를 지운다** —
    남겨 두면 그 값이 계속 이기고, 반전 면(`surface-dark` 묶음)을 바탕으로 읽는 덮어쓰기는 바탕을 흰색으로 만든다.
  - `.dark` 클래스는 쓰지 않는다. shadcn 컴포넌트의 `dark:` 변형도 `data-ui-theme="dark"` 범위를 따른다.
  - 어두운 범위 안에 밝은 범위를 다시 두지 않는다(`"light"` 값이 없다).
  - 시스템 설정(`prefers-color-scheme`)을 따라 자동으로 바꾸지 않는다. 원하면 앱이 `matchMedia` 로 `<html>` 속성을 단다.
  - 반전 면(`surface-dark` · `nav` · `on-dark` · `on-dark-mute` · `on-dark-border`)은 범위 안에서 함께 뒤집혀 흰 면 + 어두운 글자가 된다.
  - Google 로그인 버튼은 어두운 범위에서도 Light 테마 그대로다(적용 차이 19).
  - `GraphView`(React Flow)는 어두운 범위에서 보증하지 않는다. `THEME_COLOR`(`<meta name="theme-color">`)는 밝은 값 하나다.
  - `createPortal` 을 직접 쓰는 앱 코드는 `ThemeScope` 안쪽 범위를 잇지 못한다(`<html>` 에 켜거나 `extent="page"` 를 주면 문제없다).
- **갱신** — 값이 `globals.css` 에 있으므로 `theme`(또는 `theme-static`)과 포털 컴포넌트를 함께 갱신한다.
  `extent="page"` 는 `theme`(또는 `theme-static`)과 `theme-scope` 를 **함께** 받아야 한다. 하나만 받으면 듣지 않는다.
- **확인 범위** — Playwright Chromium 에서 범위 안 카드 · 주 버튼 · 보조 글자의 계산 값, 색을 정하지 않은 글자, 상태 색 · 오류 글자의 대비,
  범위 안에서 연 Dialog · Popover · Select · DropdownMenu · Tooltip 의 면과 포털 속성, 범위 밖 포털이 밝은 것, `<html>` 에 켠 경우의 body 바탕 ·
  `color-scheme`, Google 버튼, 반전 면을 검사했다(`e2e/theme-scope.spec.ts`, 예제 `e2e/theme-scope.spec.ts`). 값 블록의 완전성과 대비는 단위 테스트가 본다.
  표본은 `/design#theme`.
  **macOS Tauri WKWebView 는 손으로 확인하지 않았다** — 스크롤 막대 · 네이티브 목록 · 창 가장자리의 모양은 Chromium 에서도 재지 않았다.

### 앱 톤 — data-ui-tone (선택)

데스크톱 앱처럼 촘촘한 화면은 `data-ui-tone="app"` 으로 두 번째 톤을 켠다. 글꼴(Geist · Pretendard) · 글자 단계 · 간격 · 곡률 · 색이
문서 전체에서 바뀐다. 켜지 않은 문서는 달라지지 않는다. 값은 `design.md` 적용 차이 22 이다.

- **앱의 모든 화면** — `<html>` 에 속성을 단다. 밝기는 어두운 테마로 따로 정하며, 이 톤은 어두운 쪽이 기준이다.

  ```tsx
  // Next — src/app/layout.tsx  (Vite · Tauri 는 index.html 의 <html>)
  <html lang="ko" data-ui-tone="app" data-ui-theme="dark" className={fontVariables}>
  ```

- **한 화면만** — 그 화면의 `layout.tsx` 를 `Tone` 으로 감싼다. 떠 있는 동안 문서 전체와 포털이 톤을 받고, 떠나면 돌아온다.

  ```tsx
  import { ThemeScope } from "@/components/ui/theme-scope";
  import { Tone } from "@/components/ui/tone";

  <Tone value="app">
    <ThemeScope value="dark" extent="page">{children}</ThemeScope>
  </Tone>
  ```

- **규칙**
  - 화면 일부에만 켜지 않는다. 톤은 문서 단위다. 앱 코드에서 `data-ui-tone` 속성은 `<html>` 에만 직접 쓴다(lint `guards/tone-via-component`).
  - 컴포넌트에 여백이나 글자 크기를 덧써 맞추지 않는다. 톤이 정한다. `Density` 의 두 값은 톤 안에서 같다.
  - 처음부터 숨긴 `<Activity mode="hidden">` 안에는 두지 않는다.
- **갱신** — `theme`(Vite 는 `theme-static`)과 쓰는 컴포넌트를 함께 받는다. 하나만 받으면 여백과 글자 단계가 어긋난다.
- **확인 범위** — Playwright Chromium 에서 `next build`(`e2e/app-tone.spec.ts`)와 Vite 빌드(예제 `tone.html`)를 검사했다.
  표본은 `/design/tone-page`. 정적 웹과 macOS Tauri의 밝은 톤과 어두운 톤은 `check:parity` 에서 비교한다.

### 상호작용과 폼

일반 컨트롤은 8px, 컨테이너는 12px 곡률이다. 원형 아이콘 버튼과 칩·코드 pill은 유지한다.
`Button loading={pending}`은 기존 자리를 유지하면서 중복 실행을 막고 키보드 포커스를 지킨다.
`loadingLabel`로 처리 중 설명을 지정한다. 진행·결과의 실시간 안내는 버튼 밖 `role="status"`에서
제공한다. 폼의 pending은 해당 폼 내부에서 `useFormStatus`로 연결한다.

동작 이름이 아니라 내용(첨부한 글의 첫 줄 등)을 보이는 버튼은 `weight="normal"`로 글자를 보통 굵기(400)로 그린다.
기본은 `medium`(500)이고, 굵기 말고는 아무것도 바뀌지 않는다. `ButtonLink`도 받는다. 한 줄로 줄이려면 안쪽 글자에 `truncate`를 준다.

```tsx
<Button variant="ghost" size="sm" weight="normal" className="max-w-full justify-start" onClick={openText}>
  <span className="truncate">{firstLine}</span>
</Button>
```

아이콘 버튼의 알림 점은 `notice`에 뜻을 글자로 넘겨 붙인다. 점은 장식이고 뜻은 버튼 이름 끝에 더해진다.

```tsx
<Button variant="ghost" size="icon-sm" aria-label="앱 업데이트" notice={hasUpdate ? "새 버전 있음" : undefined}>
  <Download aria-hidden="true" />
</Button>
// 이름: "앱 업데이트, 새 버전 있음"
```

`size`가 icon 계열인 `Button`과 `IconButton`에서만 쓴다. 다른 크기에서는 아무것도 바뀌지 않는다.
`aria-label`은 반드시 준다. 툴팁은 버튼에 이름을 주지 않고 글자도 자동으로 바뀌지 않으므로,
툴팁이 있으면 `앱 업데이트, 새 버전 있음`처럼 이름과 뜻을 직접 함께 적는다.

`FormField`는 단일 컨트롤에 id·aria-describedby·오류 상태를 자동 연결한다. 기존 id와 설명은
보존하며 `disabledReason`은 비활성 이유를 보이는 문구로 제공한다. 감싸개 안에 입력이 있으면
함수 children으로 연결 속성을 실제 입력에 펼친다. 네이티브 `required`는 컨트롤에 직접 지정한다.
동작 표본은 `/design#interaction-states`에 있다. 스타일 함수를 서버에서 부르는 코드는
`button-variants.ts`에서 `buttonVariants`를 가져온다.

`text-input`(`TextInput` · `Textarea` · `Select`)은 새 화면에서 쓰지 않는다. `textarea` · `select` 와 내보내는 이름이 겹친다.
한 줄 입력은 `input`, 여러 줄은 `textarea`, 고르기는 `select`(목록을 여는 칸)나 `native-select`(네이티브)를 쓴다.
오류는 `aria-invalid` 로 준다(`FormField` 의 `error` 는 자동으로 단다). 작은 크기는 `className="h-control-sm"`, 큰 크기는
`className="h-control-lg"` 이고 `NativeSelect` 는 `size="sm" | "lg"` 다.

이미 면이 있는 Card 안의 메모는 `variant="plain"` 과 `autoSize` 를 쓴다. 둘은 따로도 쓸 수 있다.

```tsx
<Card size="sm">
  <CardContent>
    <Textarea variant="plain" autoSize className="max-h-48" aria-label="메모" placeholder="할 일을 적습니다." />
  </CardContent>
</Card>
```

- `variant="plain"` — 면과 테두리가 없다. 키보드 포커스는 칸 둘레의 2px 한 겹이라 칸 밖으로 4px 이상 비어 있어야 잘리지 않는다(CardContent 의 여백이면 된다). 오류(`aria-invalid`)일 때만 테두리가 보인다. `InputGroup` 으로 감싸지 않는다.
- `autoSize` — 한 줄(`rows` 를 주면 그 줄 수가 아니라 글이 정한다)에서 시작해 글과 폭에 맞춰 자라고 줄며, `max-h-*` 를 넘으면 안에서 스크롤한다. `max-h-*` 를 주지 않으면 끝없이 자란다. 크기 손잡이는 없다.
- `field-sizing: content` 가 없는 웹뷰(Safari 26.2 미만)에서는 컴포넌트가 글의 높이를 재어 `style` 의 `height` · `flexBasis` · `overflowY` 로 맞춘다. 앱은 이 셋을 주지 않는다. 이때 바로 뒤에 숨은 `textarea` 가 하나 더 있으니 입력 칸은 `ref` 나 역할(`textbox`)로 찾고, 부모의 간격은 `space-y-*` · `divide-y` 가 아니라 `gap-*` 으로 준다.
- 값을 화면이 갖지 않을 때(비제어) `ref.current.value = …` 로 이벤트 없이 바꾼 글은 다음 입력이나 폭 변경 때 맞는다. 폼의 `reset` 은 바로 맞는다.
- 확인 범위 — Playwright Chromium 과 `field-sizing` 을 끈 Chromium 에서 검사했다(`e2e/textarea-autosize.spec.ts`). 실제 구형 WebKit · macOS Tauri WKWebView 와 한글 입력기는 손으로 확인하지 않았다.

한 줄에 버튼이 여럿이라 어느 버튼의 이야기인지 가리켜야 하면 `PopoverContent` 에 `arrow` 를 준다. 기본은 꼬리가 없다.

```tsx
<Popover>
  <PopoverTrigger render={<Button variant="outline" size="sm" />}>내보내기</PopoverTrigger>
  <PopoverContent arrow side="top">
    <PopoverTitle>저장할 곳이 없습니다</PopoverTitle>
    <PopoverDescription>폴더를 정하면 바로 내보낼 수 있습니다.</PopoverDescription>
    <Button size="sm" className="self-start">설정하기</Button>
  </PopoverContent>
</Popover>
```

- 꼬리는 면의 바깥으로 나온다. `PopoverContent` 에 `overflow-*` 를 주면 잘리므로 스크롤은 안쪽 칸에 준다.
- `sideOffset` 의 기본값이 4 에서 12 로 커진다. 직접 줄 때는 꼬리(약 7px)보다 크게 준다.
- 확인 범위 — Playwright Chromium 에서 검사했다(`e2e/popover-arrow.spec.ts`). macOS Tauri WKWebView 와 실제 Windows 고대비 화면은 손으로 확인하지 않았다.

박힌 글자는 `labels` 로 바꾼다. 주지 않은 키 · 빈 글자는 한글 기본값을 쓴다.
`InstallSnippet` 은 `copy` · `copied` · `failed`(복사 버튼의 이름과 낭독), `FormField` 는 `required`(라벨 옆의 "필수". 컨트롤 이름에도 붙는다),
`SidebarTrigger` · `SidebarRail` 은 `toggle`(Trigger 의 숨은 글자, Rail 의 `aria-label` · `title`)이다.
`Sidebar` 는 `mobileTitle` · `mobileDescription`(768px 미만에서 여는 서랍의 이름과 설명. 기본 "사이드바" · "모바일 사이드바를 표시합니다.")이다.
넓은 창과 `collapsible="none"` 에서는 쓰이지 않고, `Sidebar` 에 준 `aria-label` 은 서랍의 이름이 되지 않는다.
`CodeViewer` 는 `code`(코드 영역의 이름) · `copy`(복사 버튼의 이름) · `copied` · `failed`(복사 결과. 2초 동안 보이고 낭독된다) · `empty`(빈 값)다.
글 안의 `{title}` 은 파일 이름(없으면 언어 이름)이 된다. 빼면 한 화면의 여러 코드가 같은 이름이 되니 `code` · `copy` 에는 넣는다.
글자만 든 객체라 서버 컴포넌트에서 넘길 수 있다. `SidebarTrigger` 에 `aria-label` 을 주면 그것이 이름이 된다.

```tsx
<InstallSnippet command="npm run build" labels={{ copy: "Copy command", copied: "Copied", failed: "Copy failed" }} />
<FormField label="Project name" required labels={{ required: "Required" }}>…</FormField>
<SidebarTrigger labels={{ toggle: "Toggle sidebar" }} />
<CodeViewer
  code={sql}
  language="sql"
  filename="top.sql"
  labels={{ code: "{title} code", copy: "Copy {title}", copied: "Copied", failed: "Copy failed", empty: "No code to show." }}
/>
<Sidebar labels={{ mobileTitle: "Settings menu", mobileDescription: "Choose a settings page." }}>…</Sidebar>
```

### 창의 버튼 줄 자리 — DialogFooter · AlertDialogFooter

버튼 줄은 바깥 칸(`dialog-footer-wrapper` · `alert-dialog-footer-wrapper`) 안에 그려진다. 옛 WebKit(Safari 17–18)에서 창이 옆으로 밀리지 않게 하기 위해서다.
`DialogFooter` 의 `className` 은 안쪽 줄에 붙으므로 `justify-start` · `gap-*` · `p-*` · `bg-*` 는 그대로 쓴다.
**창 안의 자리를 정하던 클래스는 듣지 않는다.** `DialogContent` 의 `className` 으로 옮겨 바깥 칸에 준다. `AlertDialogContent` 에서는 이름이 `alert-dialog-footer-wrapper` 다.

| 전에 `DialogFooter` 에 주던 것 | 이제 `DialogContent` 에 줄 것 |
|---|---|
| `mt-auto` (`flex flex-col` 창) | `[&>[data-slot=dialog-footer-wrapper]]:mt-auto` |
| `sticky bottom-0` · `sticky -bottom-4` | `[&>[data-slot=dialog-footer-wrapper]]:sticky [&>[data-slot=dialog-footer-wrapper]]:bottom-0` |
| `order-first` | `[&>[data-slot=dialog-footer-wrapper]]:order-first` |
| `col-span-2` | `[&>[data-slot=dialog-footer-wrapper]]:col-span-2` |
| `hidden sm:flex` | `[&>[data-slot=dialog-footer-wrapper]]:hidden sm:[&>[data-slot=dialog-footer-wrapper]]:grid` |

- 자리를 정하는 다른 클래스(`self-*` · `row-*` · `shrink-*`, `sticky` 와 함께 쓰던 `z-*`)도 같은 방법으로 옮긴다.
- 늘 숨길 것이면 `hidden` 대신 `DialogFooter` 를 그리지 않는다. 안쪽 줄만 숨기면 빈 칸의 간격(16px)이 남는다.
- 바깥 칸을 `contents` 로 바꾸지 않는다. 옛 WebKit 에서 창이 다시 밀린다.

### 누른 위치에 여는 메뉴 — ContextMenu

`ContextMenu` 는 트리거 없이 `point`(뷰포트 좌표, `null` 이면 닫힘)로 여닫는 메뉴다. 패널과 항목은
`DropdownMenu` 와 같은 모양이고, 가장자리에서는 화면 안쪽으로 뒤집히거나 밀린다. 항목은 `command` 이름을 갖고,
고르면 `onCommand(command, point)` 가 불린다. `point` 는 패널이 안쪽으로 옮겨져도 처음 받은 좌표 그대로다.
`ContextMenuArea` 는 포커스 가능한 작업 영역으로, 우클릭 · (`openOnDoubleClick` 일 때) 두 번 클릭 ·
`Shift+F10` · `ContextMenu` 키를 `onMenuRequest({ point, source, target })` 하나로 모은다.
빈 곳과 기존 항목의 목록은 호출부가 `target` 을 보고 다른 자식을 그려서 나눈다.

```tsx
const [menu, setMenu] = useState<{ point: ContextMenuPoint; onItem: boolean } | null>(null);

<ContextMenuArea aria-label="캔버스" openOnDoubleClick
  onMenuRequest={({ point, target }) =>
    setMenu({ point, onItem: target.closest("[data-canvas-item]") !== null })}>
  {/* 캔버스 */}
</ContextMenuArea>
<ContextMenu label="캔버스 메뉴" point={menu?.point ?? null} onClose={() => setMenu(null)}
  onCommand={(command, point) => addItem(command, toCanvas(point))}>
  {menu?.onItem
    ? <ContextMenuItem command="delete" variant="destructive">삭제</ContextMenuItem>
    : <ContextMenuItem command="note">메모</ContextMenuItem>}
</ContextMenu>
```

좌표는 뷰포트 기준(`clientX` · `clientY`)이다. 캔버스 좌표로 바꾸는 일(확대 · 이동 · 스크롤 보정)과 항목을 만드는 일은
앱이 맡는다. 자기 이벤트 체계가 있는 캔버스는 `ContextMenuArea` 없이 `point` 만 넘겨도 되며, 이때는
`finalFocus` 로 작업 영역을 주어 Escape 뒤 포커스가 돌아갈 곳을 정한다. 동작 표본은 `/design#interaction-states` 에 있다.

### 선택을 따라가는 도구 모음 — SelectionToolbar

`SelectionToolbar` 는 선택한 객체 옆에 떠서 따라가는 명령 줄(`role="toolbar"`)이다. 넘기는 것은 데이터 둘이다.
`anchor` 는 선택 영역 사각형(`null` 이면 숨김)이고, `commands` 는 명령 배열이다. 명령을 고르면 `onCommand(id)` 가 한 번 불린다.
대상은 앱이 가진 현재 선택이다. `anchor` 는 `boundary`(작업 영역) 요소의 보이는 사각형 왼쪽 위에서 잰 CSS px 다.
`boundary` 를 주지 않으면 뷰포트 기준이다. `owner` 는 선택을 가진 작업 영역(포커스 가능)이다.

```tsx
const item = items.find((i) => i.id === selectedId);
// 캔버스 좌표 → 작업 영역 좌표: 월드 좌표 × 확대 + 이동
const anchor = item
  ? { x: item.x * zoom + pan.x, y: item.y * zoom + pan.y, width: item.w * zoom, height: item.h * zoom }
  : null;

<ContextMenuArea ref={canvasRef} aria-label="캔버스" onMenuRequest={openMenu}>
  <div ref={stageRef}>{/* 캔버스 */}</div>
</ContextMenuArea>
<SelectionToolbar label="선택 도구" owner={canvasRef} boundary={stageRef} anchor={anchor}
  commands={commandsFor(item)} onCommand={(id) => run(id, selectedId)} />
```

누가 위치를 다시 계산하게 하나

| 바뀌는 것 | 누가 | 어떻게 |
|---|---|---|
| 캔버스 이동 · 확대 · 축소, 선택 변경 | 앱 | 새 `anchor` · `commands` 를 넘긴다(앱 상태) |
| 창 크기, 페이지 스크롤, 작업 영역이 화면에서 옮겨짐 · 크기 바뀜 | 컴포넌트 | `resize` · `scroll` · `ResizeObserver(boundary)` 에서 `boundary` 사각형을 다시 읽는다 |
| 도구 모음 자신의 크기(명령 · 서체 · 밀도) | 컴포넌트 | `ResizeObserver` 로 다시 잰다 |

- **배치** — 기본은 대상 위 가운데(`side="top"`)다. 위에 자리가 없으면 아래로 뒤집히고(`data-side="bottom"`),
  가로는 작업 영역 안으로 밀린다. 대상이 작업 영역 밖으로 완전히 나가면 숨는다.
- **좁을 때** — 한 줄을 유지하고 들어가지 않는 명령을 뒤에서부터 `더 보기` 메뉴로 옮긴다. 명령의 `placement` 로 정한다.
  `bar`(기본)는 줄에 놓고 좁으면 접힌다. `pinned` 는 `더 보기` 뒤에 남는다(삭제 같은 명령). `menu` 는 넓어도 항상 메뉴에 둔다.
  `더 보기 + pinned` 도 들어가지 않으면 `더 보기` 만 남는다.
- **`display`** — `label`(기본)은 아이콘(있으면) + 글자, `icon` 은 아이콘만 그리고 글자를 `aria-label` · `title` 로 준다.
- **키** — `owner` 안에서 `Alt+F10`(macOS 는 `Option+F10`)으로 들어간다. ← → 로 옮기고(끝에서 돈다) `Home` · `End` 는 양 끝,
  Enter · Space 로 실행한다. `Escape` 는 들어오기 전 자리(없으면 `owner`)로 돌아간다. 비활성 명령은 포커스는 받고 실행되지 않는다.
- **앱이 지킬 것**
  - JSX 는 캔버스 요소 밖(형제)에 둔다. 도구 모음은 `document.body` 로 포털되고 누름 · 클릭 · 두 번 클릭 · 우클릭은
    루트에서 전파를 멈춘다. 도구를 눌러도 선택이 풀리거나 캔버스가 끌리지 않고, 포커스도 작업 영역에 남는다.
  - `owner` 는 포커스를 받을 수 있어야 한다(`ContextMenuArea` 처럼 `tabIndex=0`).
  - 문서 전체에서 캡처 단계로 바깥 누름을 듣는 앱은 `event.target.closest('[data-slot^="selection-toolbar"]')` 인 누름을 건너뛴다.
  - DOM 요소를 고르는 앱은 `요소 사각형 − boundary 사각형` 으로 `anchor` 를 만들고, 자기 레이아웃이 바뀔 때(스크롤 등) 다시 잰다.
- 명령의 실제 처리(컷 분리 · 프레임 추출 · 삭제 등)는 앱의 몫이다. 동작 표본은 `/design#interaction-states` 에 있다.

### 캔버스 안 영상 플레이어 — VideoPlayer

`VideoPlayer` 는 작업 화면 안에서 짧은 클립을 재생하고 원하는 장면으로 옮기는 플레이어다. 넘기는 것은 `src`(영상 주소)와
`label`(플레이어 `role="group"` 의 이름)이다. 상태의 정본은 `<video>` 요소다. 버튼 · 탐색 막대 · 시간은 요소의
`paused` · `ended` · `currentTime` · `duration` 을 읽어 그린다. 바깥에서 조작할 때는 `ref`(`HTMLVideoElement`)를 쓰고,
알림은 `<video>` 이벤트 prop(`onPlay` · `onPause` · `onTimeUpdate` · `onEnded` · `onError` …)으로 받는다.

```tsx
const videoRef = useRef<HTMLVideoElement>(null);

<p>영상 클립 · 15초</p>
<VideoPlayer label="영상 클립 미리보기" src={clip.url} ref={videoRef}
  onEnded={() => markWatched(clip.id)} />
```

- **버튼** — 이름은 누르면 일어날 일이다. 멈춤 `재생`, 재생 중 `일시정지`, 끝남 `다시 재생`(처음부터), 열 수 없음 `다시 시도`.
- **키** — 버튼은 Space · Enter 로 전환한다. 탐색 막대(`재생 위치`)는 ← → 1초, Shift+방향키 · PageUp · PageDown 5초,
  Home · End 는 양 끝이다(`seekStep` · `seekLargeStep` 으로 바꾼다).
- **시간** — `mm:ss / mm:ss`(1시간 이상이면 `h:mm:ss`)이고 탐색 막대의 `aria-valuetext` 와 같다.
  길이를 알기 전에는 `--:-- / --:--` 이고 탐색 막대가 비활성이다.
- **컨트롤 줄** — 재생 중이고 포인터가 플레이어 밖이며 포커스가 컨트롤 밖이고 컨트롤을 누르고 있지 않을 때만 숨는다.
  포커스가 컨트롤 안에 있으면 숨지 않는다. 숨은 컨트롤도 Tab 으로 닿고, 닿으면 보인다.
- **앱이 지킬 것**
  - 컨트롤 줄의 누름 · 클릭 · 두 번 클릭 · 우클릭과 컨트롤이 쓰는 키는 React 조상으로 올라가지 않는다.
    영상 면의 누름은 올라간다(앱이 영상 면으로 항목을 고르거나 옮길 수 있다).
  - 캔버스 요소에 네이티브 리스너를 직접 건 앱은 `event.target.closest('[data-slot="video-player-controls"]')` 인 누름을 건너뛴다.
  - 플레이어의 최소 폭은 240px 이다.
- **영상 파일** — 재생할 수 있는 코덱은 WebView 가 정한다. 예제 클립은 VP9/WebM 이고 Playwright Chromium 과
  macOS 27 의 Tauri WKWebView 에서 재생 · 탐색을 확인했다. 그 밖의 OS · WebView 는 확인하지 않았다.
  서버가 Range 요청에 답하지 않으면 Chromium 에서 탐색이 처음으로 돌아간다(실험으로 확인했다).
  WKWebView 는 `preload="metadata"` 에서 재생 전 첫 장면을 그리지 않았다. 필요하면 `poster` 를 준다.
- 자르기 · 이어 붙이기 · 프레임 추출 · 음량 · 전체 화면은 없다. 동작 표본은 `/design#interaction-states` 에 있다.

### 직접 해보는 단계별 투어 — GuidedTour

`GuidedTour` 는 실제 화면 위에서 단계마다 대상을 강조하고 옆에 안내 카드(`role="dialog"`, 모달 아님)를 띄우는 투어다.
넘기는 것은 `open` · `step`(현재 단계 번호, 0부터) · `steps`(단계 배열)이고, 컴포넌트는 `onStepChange(index)` · `onFinish()` ·
`onSkip("button" | "escape")` 로 알리기만 한다. `finalFocus` 는 닫힐 때 포커스를 돌려줄 작업 영역이다.

```tsx
const [tourStep, setTourStep] = useState<number | null>(null);

const steps: GuidedTourStep[] = [
  { id: "add", kind: "action", target: canvasRef, title: "항목을 추가해 보세요",
    description: "캔버스 빈 곳을 우클릭하면 항목 추가 메뉴가 열립니다.",
    task: "빈 곳을 우클릭해 메뉴 열기", completedText: "메뉴를 열었습니다",
    completed: menuOpened }, // 앱 상태에서 넘긴다
  { id: "select", kind: "action", target: cutsRef, title: "컷을 선택해 보세요",
    description: "02번 컷을 누릅니다.", task: "원하는 컷 하나 선택",
    completedText: "컷을 선택했습니다", completed: selectedCut !== null },
  { id: "tools", target: () => document.querySelector('[data-slot="selection-toolbar"]'),
    title: "도구를 확인하세요", description: "선택한 컷 위에 도구 모음이 떠 있습니다." },
];

<GuidedTour open={tourStep !== null} step={tourStep ?? 0} steps={steps} finalFocus={canvasRef}
  onStepChange={setTourStep} onFinish={() => setTourStep(null)} onSkip={() => setTourStep(null)} />
```

- **단계 두 종류** — `kind: "info"`(기본)는 설명만 있고 `다음` 이 늘 켜져 있다. `kind: "action"` 은 할 일(`task`)을 보이고,
  앱이 `completed` 를 참으로 넘길 때까지 `다음`(마지막 단계는 `완료`)이 비활성이다. 완료되면 표식(네모 → 체크)과 글자
  (`task` → `completedText`)가 함께 바뀐다. `건너뛰기` 와 카드 안의 Escape 는 늘 된다. 비활성 버튼은 포커스는 받고 실행되지 않는다.
- **대상** — `target` 은 ref 또는 요소를 돌려주는 함수다. 없거나 지금 화면에 없으면 화면 전체가 어두워지고
  카드가 가운데로 가며 "안내할 대상이 지금 화면에 없습니다." 가 보인다. 버튼은 그대로라 끝낼 수 있다.
- **배치** — 카드는 강조 사각형의 오른쪽(`side`)에 먼저 놓고, 자리가 없으면 반대쪽 → 아래 · 위 순서로 옮긴다.
  네 쪽 다 자리가 없는 큰 대상이면 가장 덜 모자란 쪽에 두므로 카드가 대상 일부를 덮을 수 있다. 카드는 늘 뷰포트 안이다.

누가 위치를 다시 계산하게 하나

| 바뀌는 것 | 누가 | 어떻게 |
|---|---|---|
| 열림, 현재 단계, 수행 여부, 다시 띄울 시점 | 앱 | `open` · `step` · `completed` 를 넘긴다 |
| 창 크기, 스크롤, 대상의 이동 · 크기, 대상의 등장 · 사라짐, 카드 크기 | 컴포넌트 | 열린 동안 프레임마다 대상 사각형을 다시 읽고 바뀌면 다시 놓는다(한 프레임 늦을 수 있다) |

- **어두운 층** — 대상 둘레의 띠 넷(`bg-overlay`)이고 누름을 받지 않는다. 어두운 곳도 밝은 곳도 클릭 · 우클릭이 원래 요소에 닿는다.
  띠는 `z-30` 이라 그보다 높은 층(선택 도구 모음 · 메뉴 · 팝오버)은 어두워지지 않는다.
- **키** — 열리면 카드로 포커스가 간다. `F6` 은 카드 밖에서는 카드로, 카드 안에서는 대상(대상이 Tab 정지점이 아니면 대상 안의 첫 Tab 정지점)으로 옮긴다.
  카드 안에서 Escape 를 누르면 끝나고 `finalFocus` 로 돌아간다. 대상 안에 포커스가 있을 때의 Escape(메뉴 닫기 등)는 투어를 끝내지 않는다.
  단계 전환과 완료는 `role="status"` 한 곳이 알린다. 포커스를 가두지 않는다.
- **앱이 지킬 것**
  - JSX 는 캔버스 요소 밖(형제)에 둔다. 카드는 `document.body` 로 포털되고 누름 · 클릭 · 두 번 클릭 · 우클릭은 카드에서 전파를 멈춘다.
  - 대상은 키보드로 조작할 수 있는 요소여야 한다(투어가 만들어 주지 않는다). getter 는 프레임마다 불리므로 가볍게 쓴다.
  - `finalFocus` 는 포커스를 받을 수 있어야 한다.
- **하지 않는 것** — 실제 조작 감지, 다시 띄울 시점 관리 · 첫 실행 저장, 대상 밖 조작 차단, 대상으로 자동 스크롤.
  동작 표본은 `/design#interaction-states` 에 있다.
- **확인 범위** — Playwright Chromium 에서 단계 이동 · 잠김 · 어두운 층 너머 조작 · 창 크기와 대상 이동 따라가기 · 대상 없음 · `F6` · Escape 를 검사했다.
  macOS 27 의 Tauri WKWebView 에서 같은 흐름(우클릭 메뉴 · 컷 선택 · 창 크기 · 확대 · 대상 없음 · 완료 · `F6` · Tab · Escape)을 손으로 확인했다.
  스크린 리더가 대화상자 이름과 status 문구를 실제로 읽는지는 확인하지 않았다(status 의 글자만 검사한다).

### 번호로 한눈에 보는 도움말 — HelpOverlay

`HelpOverlay` 는 화면에 보이는 여러 대상 옆에 번호 표식을 붙이고, 같은 번호의 이름 · 설명 목록을 모달 패널(`role="dialog"`)로 보여 주는 도움말이다.
넘기는 것은 `open` · `onOpenChange` · `items`(이름 · 설명 · 대상)이고, `onRestartTour` 를 주면 `투어 다시 보기` 버튼이 생긴다.
`finalFocus` 는 닫힐 때 포커스를 돌려줄 요소(연 버튼)다.

```tsx
const [helpOpen, setHelpOpen] = useState(false);
const helpButtonRef = useRef<HTMLButtonElement>(null);

const items: HelpOverlayItem[] = [
  { id: "projects", name: "프로젝트 목록", description: "다른 프로젝트 열기",
    target: () => document.querySelector('nav[aria-labelledby="projects"]') },
  { id: "add", name: "항목 추가", description: "캔버스 빈 곳을 우클릭해 이미지나 메모 넣기", target: canvasRef },
  { id: "chat", name: "대화 패널", description: "선택한 장면의 수정 요청하기", target: chatRef },
];

<IconButton ref={helpButtonRef} aria-label="도움말" onClick={() => { setTourStep(null); setHelpOpen(true); }}>…</IconButton>
<HelpOverlay open={helpOpen} onOpenChange={setHelpOpen} items={items} finalFocus={helpButtonRef}
  onRestartTour={() => setTourStep(0)} /> // 도움말이 완전히 닫힌 뒤 불린다
```

- **번호** — 배열 순서다(`items[i]` 는 늘 `i + 1`). 대상이 지금 화면에 없으면 표식만 빠지고, 목록 줄은 번호를 지킨 채
  빈 원과 "지금 화면에 없음" 으로 적힌다. 다른 항목의 번호는 바뀌지 않는다.
- **대상이 "있다"** — 연결되어 있고, `checkVisibility` 가 참이고, `display: none` 조상이 없고, `visibility` 가 `visible` 이고,
  폭 · 높이가 0 보다 크고, 자신과 조상 어디에도 `opacity: 0` 이 없고, 뷰포트와 자르는 조상(`overflow` 가 `visible` 이 아닌 것)에
  잘리고 남은 부분이 1px 이상일 때다. 일부만 보이면 표식은 **보이는 부분**의 사각형에 붙는다.
- **표식 자리** — 항목 순서대로, 대상의 모서리 · 변 여덟 자리(왼쪽 위 → 오른쪽 위 → 왼쪽 아래 → 오른쪽 아래 → 위 → 아래 → 왼쪽 → 오른쪽)를
  시도해 다른 표식 · 패널과 겹치지 않는 첫 자리에 놓는다. 다 막히면 바깥으로 한 칸씩 밀고 대상까지 곧은 이음선을 긋는다.
  그래도 없으면 첫 자리에 강제로 놓고 패널의 `data-overlaps` 를 올린다.
- **패널 자리** — 화면 가장자리 여섯 자리(아래 가운데 · 오른쪽 아래 · 왼쪽 아래 · 오른쪽 위 · 왼쪽 위 · 위 가운데) 중 대상을 가장 덜 가리는 곳이다.
  패널은 높이 상한이 있고 목록만 안쪽에서 굴러가 낮은 창에서도 `닫기` 가 화면 안에 남는다.
- **모달** — 열린 동안 포커스가 패널 안에 갇히고, 아래 화면은 누를 수 없다. Escape · 바깥 누름 · `닫기` 로 닫는다.
  표식은 누름을 받지 않는다(표식 자리를 누르면 바깥 누름으로 닫힌다).

누가 무엇을 하나

| 바뀌는 것 | 누가 | 어떻게 |
|---|---|---|
| 열림, 항목(이름 · 설명 · 대상), 투어를 다시 여는 일, 투어와 함께 뜨지 않게 하는 일 | 앱 | `open` · `items` 를 넘기고 `onRestartTour` 에서 투어를 연다. 투어가 떠 있을 때 도움말을 열려면 투어를 먼저 닫는다 |
| 창 크기, 대상의 이동 · 크기, 대상의 등장 · 사라짐, 패널 크기 | 컴포넌트 | 열린 동안 프레임마다 대상을 다시 읽고 바뀌면 다시 놓는다(한 프레임 늦을 수 있다) |

- **키** — 열리면 목록으로 포커스가 간다. `↑` `↓` `Home` `End` 로 줄을 짚으면(`aria-current`) 같은 번호의 표식이 뒤집힌 색이 되고 대상 둘레에 윤곽이 생긴다.
  포인터를 줄에 올려도 같다. Tab 으로 `투어 다시 보기` · `닫기` 에 닿는다. Escape · 바깥 누름 · `닫기` 로 끝내면 `finalFocus` 로 돌아간다.
  보조 기술에는 목록이 전부다 — 줄마다 "1. 이름 설명" 순서로 읽히고, 표식 층은 `aria-hidden` 이다.
- **앱이 지킬 것**
  - 닫을 때 컴포넌트를 언마운트하지 않는다(`open` 으로 제어한다). 언마운트하면 `onRestartTour` 가 불리지 않는다.
  - `finalFocus` 를 준다. WebKit 은 누른 버튼에 포커스를 주지 않아 "직전 포커스 요소" 로는 엉뚱한 곳으로 돌아간다.
  - `onRestartTour` 뒤의 포커스는 앱이 맡는다(도움말은 포커스를 돌려놓지 않는다. 투어는 열리면서 카드로 포커스를 가져간다).
  - getter 는 열린 동안 프레임마다 불리므로 가볍게 쓴다. 판정에 항목마다 조상 깊이만큼 계산 스타일을 읽는다.
- **하지 않는 것 · 한계** — 투어를 직접 열지 않는다(`GuidedTour` 를 import 하지 않는다). 열린 동안 포인터로 아래 화면을 조작할 수 없다.
  다른 요소에 덮인 대상은 "있음" 으로 본다. `transform` · `contain` · `clip-path` 로 생긴 포함 블록은 잘림 판정에서 따지지 않는다.
  표식이 이웃 대상 일부를 덮을 수 있다(번호끼리만 겹치지 않게 한다). 동작 표본은 `/design#interaction-states` 에 있다.
- **확인 범위** — Playwright Chromium 에서 번호 대응 · 열넷 겹침 없음 · 창 크기와 패널 여닫기 따라가기 · 숨김 · 크기 0 · 잘림 · 화면 밖 ·
  키보드 · 포커스 복귀 · 투어 다시 보기(도움말이 사라진 뒤 투어가 뜨고 둘이 함께 있는 순간이 없다) · 토큰을 검사했다.
  macOS 27 의 Tauri WKWebView 에서 번호 표시 · 줄 짚기 · 창 크기 · 낮은 창의 목록 스크롤 · 닫기 · 대화 패널을 닫은 뒤의 "지금 화면에 없음" ·
  전체 열넷 · 방향키 · Tab · Escape 복귀 · 투어 다시 보기 · 투어 중 열기를 손으로 확인했다.
  열린 채 대상이 사라지는 경우는 WKWebView 에서 손으로 확인하지 못했다(모달이라 아래 화면을 누를 수 없다 — e2e 에서만 본다).
  스크린 리더가 대화상자 이름과 목록 번호를 실제로 읽는지는 확인하지 않았다(역할 · 이름 · 목록 글자만 검사한다).

### 대화 메시지와 도구 승인 — ChatMessage

`chat-message` 는 대화 목록 `ChatMessageList`, 발화 `ChatMessage`, 도구 호출 `ChatToolCall` 셋을 낸다.
메시지 배열 · 상태 · 도구 실행 · 스크롤 · 입력 칸은 앱이 갖고, 컴포넌트는 넘겨받은 상태를 그린다.

- `ChatMessageList` — `label`(목록 이름, 필수) · `labels`(안쪽 글자 바꾸기, 선택). 직계 자식은 `ChatMessage` · `ChatToolCall` 만 둔다.
- `ChatMessage` — `sender`(`"user"` · `"assistant"` · `"notice"`) · `speaker`(보이는 발화자 이름) · `status`(`"streaming"` · `"complete"` · `"stopped"`, 기본 `"complete"`) · `children`(본문).
  `"stopped"` 는 끝까지 가지 못하고 멈춘 응답이다(사용자가 중지했든 전송이 실패했든 같다). 머리 줄에 정지 아이콘과 `중단됨` 이 보인다. 실패의 이유는 앱이 알림 메시지(`sender="notice"`)로 적는다.
  본문은 해석하지 않는다(마크다운 아님). 마크다운은 `MarkdownBody` 를 `children` 으로 넣는다(아래 "대화 본문의 마크다운 — MarkdownBody"). 문자열의 줄바꿈은 그대로 보인다. 사용자 발화만 본문이 옅은 면(`Card variant="muted"`) 위에 놓이고, 모든 항목이 왼쪽에서 시작한다.
- `ChatToolCall` — `name` · `args`(앱이 만든 문자열, 없으면 인자 칸이 없다) · `state`(`"approval"` · `"running"` · `"result"` · `"error"` · `"denied"`) ·
  `onDecision(decision)` · `returnFocus`(입력 칸 ref) · `children`(결과 · 오류의 내용, `result` · `error` 일 때만 그린다).
  `onApproveAlways()`(선택)를 주면 승인 대기에 `이 대화에서 계속 허용` 버튼이 보이고, 누르면 `onDecision` 대신 이것이 한 번 불린다. 기본으로는 보이지 않는다.
  상태는 글자 · 아이콘 · 색 셋으로 다르다 — 승인 대기 · 승인됨 · 실행 중 · 결과 · 오류 · 거절됨.

```tsx
const inputRef = useRef<HTMLTextAreaElement>(null); // 입력 칸 — 아래 "대화 입력기 — ChatComposer" 의 ref

<ChatMessageList label="대화">
  {messages.map((m) =>
    m.kind === "tool" ? (
      <ChatToolCall key={m.id} name={m.name} args={JSON.stringify(m.args, null, 2)} state={m.state}
        returnFocus={inputRef}
        onDecision={(decision) => (decision === "approve" ? runTool(m.id) : setToolState(m.id, "denied"))}>
        {m.output}
      </ChatToolCall>
    ) : (
      <ChatMessage key={m.id} sender={m.sender} speaker={m.speaker} status={m.status}>
        {m.text}
      </ChatMessage>
    ),
  )}
</ChatMessageList>
<ChatComposer ref={inputRef} label="메시지 입력" … /> {/* 아래 절 */}
```

계속 허용은 도구마다 앱의 정책으로 켠다. 끄려면 `undefined` 를 넘긴다.

```tsx
<ChatToolCall key={m.id} name={m.name} args={m.args} state={m.state} returnFocus={inputRef}
  onDecision={(decision) => answer(m.id, decision)}
  onApproveAlways={policy.allowsAlways(m.name) ? () => answer(m.id, "approve-always") : undefined} />
```

- **낭독** — 목록 옆에 보이지 않는 `role="status"`(`aria-live="polite"`) 한 곳이 있고, 상태가 바뀔 때만 한 문장을 넣는다:
  생성 시작("어시스턴트 응답 생성 중") · 완료("어시스턴트 응답 완료") · 중단("어시스턴트 응답 중단됨") · 승인 요청 등장("도구 승인 요청 delete_file") · 결정("delete_file 승인됨" / "delete_file 거절됨").
  본문에 붙는 토큰과 처음부터 `complete` 로 그려진 과거 메시지는 낭독하지 않는다. 목록 자체는 live region 이 아니다. 생성 중인 항목에는 `aria-busy="true"` 와 보이는 글자 `생성 중` 이 있다.
- **승인 요청** — 이름 · 인자 · `승인` · `거절` 이 한 묶음(`role="group"`, 이름 "도구 호출 {name}")이다. 버튼은 모두 보통 버튼이라 Tab 으로 닿고 Enter · Space 로 누른다.
  `onApproveAlways` 를 주면 순서는 `승인` · `거절` · `이 대화에서 계속 허용` 이다. 계속 허용은 면도 테두리도 없는 가장 약한 모양으로 맨 끝에 놓이고, 자리가 모자라면 아래 줄로 내려간다.
  누른 뒤는 승인과 같다 — `승인됨` 이 보이고 "{name} 승인됨" 을 낭독하며 포커스 규칙도 같다.
  요청이 나타날 때 포커스와 스크롤을 옮기지 않는다. 누르면 그 요청에서 `onDecision`(계속 허용은 `onApproveAlways`)이 한 번만 불리고(같은 순간에 여러 번 눌러도) 버튼이 사라지며,
  앱이 `state` 를 바꾸기 전에도 `승인됨` / `거절됨` 이 보인다. 버튼이 사라진 뒤 포커스가 body 로 떨어졌으면 `returnFocus` 로,
  그것이 없거나 받지 못하면(비활성 입력 칸) 그 요청의 상태 줄로 보낸다. 포커스가 이미 다른 곳에 있으면 건드리지 않는다.

누가 무엇을 하나

| 바뀌는 것 | 누가 | 어떻게 |
|---|---|---|
| 메시지 배열, `status`, 도구 `state`, 결정의 실제 처리(실행 · 취소), 스크롤, 입력 칸 | 앱 | 상태를 바꿔 다시 그린다. `onDecision` 에서 실행을 시작하거나 `state="denied"` 로 바꾼다 |
| 계속 허용을 켤지(도구마다), 허용을 기억하는 일 | 앱 | 켤 요청에만 `onApproveAlways` 를 준다. 그 안에서 이번 실행을 시작하고 허용을 기억한다 |
| 낭독 문장, `aria-busy`, 버튼 지우기, 결정 한 번만 전달, 결정 뒤 포커스 구제 | 컴포넌트 | 상태 전환과 누름에서 한다 |

- **앱이 지킬 것**
  - 항목에 안정된 `key`(메시지 id)를 준다. 배열 index 를 쓰면 결정 잠금과 낭독 상태가 다른 항목에 붙는다.
  - `returnFocus` 에 입력 칸 ref 를 준다.
  - `onApproveAlways` 에서도 이번 실행을 시작한다. 이때 `onDecision` 은 불리지 않는다.
  - `labels.approveAlways` 를 바꿀 때는 카드 안 한 줄에 들어가는 길이로 준다. 버튼 글자는 줄을 바꾸지 않는다.
  - 결정한 항목을 그 자리에서 지우지 않는다. 지울 거면 `onDecision` · `onApproveAlways` 안에서 포커스를 직접 옮긴다.
  - 한 화면에 `ChatMessageList` 를 여럿 두면 낭독 영역도 그만큼 생긴다.
- **하지 않는 것** — 입력기(보내기 · 중지 · 첨부는 `chat-composer`, 아래 절), 모델 호출 · 스트리밍 전송, 목록 스크롤과 새 메시지 따라 내려가기(높이를 가두려면 앱이 `ScrollArea` 로 감싼다),
  마크다운 · 코드 강조, 전송 실패 전용 상태(멈춘 응답은 `"stopped"` 하나로 적는다), 아바타 · 시각 · 메시지별 동작, 인자 접기 · 복사.
- **알려진 한계**
  - 낭독 영역이 하나라 문장이 연달아 바뀌면(예: 결정 직후 생성 시작) 앞 문장이 읽히기 전에 바뀔 수 있다.
  - `승인` 에서 Enter 를 길게 누르면 포커스가 입력 칸으로 돌아간 뒤 반복 입력이 입력 칸에 들어간다. `ChatComposer` 는 반복 Enter 를 보내지 않는다. 다른 입력 칸을 쓰면 앱이 `event.repeat` 을 무시한다.
  - 긴 인자는 스크롤 영역 없이 줄을 바꾼다. 아주 긴 인자를 줄이는 일은 앱이 한다.
  - 동작 표본은 `/design#interaction-states` 에 있다.
- **확인 범위** — Playwright Chromium 에서 발화자 글자와 항목 구분 · 결과와 오류의 글자 · 아이콘 · 생성 시작과 완료의 낭독이 한 번씩이고 토큰은 낭독되지 않음 ·
  요청 묶음 · 키보드(Shift+Tab · Tab · Enter · Space) · 요청이 나타나도 입력 칸 포커스와 입력이 그대로 · 답한 뒤 입력 칸(잠겨 있으면 상태 줄)으로 포커스 ·
  같은 순간 여러 번 누름에도 결정 한 번 · 모양 토큰 · axe 를 검사했다(예제 `e2e/chat-message.spec.ts`, 카탈로그 `e2e/interaction-states.spec.ts`).
  계속 허용은 카탈로그에서 버튼 순서 · 강조 · 셋 중 하나만 한 번 전달 · 누른 뒤의 상태 줄 · 낭독 · 포커스 · 카드 폭 332(한 줄)와 300(아래 줄) · 터치 44px · axe 를 검사했다.
  어두운 화면 · 앱 톤 · 강제 색상에서의 모양은 Chromium 에서 한 번 재었고 자동 검사는 없다. 강제 색상에서는 세 버튼이 모두 같은 테두리로 그려져 강조 차이가 없다.
  macOS Tauri WKWebView 에서는 손으로 확인하지 않았다. 스크린 리더가 낭독 영역을 실제로 읽는지도 확인하지 않았다(역할 · 속성 · 글자의 변화만 검사한다).

### 대화 본문의 마크다운 — MarkdownBody

`markdown-body` 는 모델이 쓴 마크다운을 대화 본문으로 그리는 `MarkdownBody` 를 낸다. 브라우저에서 돌고 Next 가 필요 없다.
글은 믿을 수 없는 입력으로 다룬다 — HTML 은 글자로 보이고, 그림은 부르지 않으며, 링크는 스스로 이동하지 않는다.

```tsx
<ChatMessageList label="대화">
  <ChatMessage sender="user" speaker="나">{question}</ChatMessage>
  <ChatMessage sender="assistant" speaker="어시스턴트" status={status}>
    <MarkdownBody text={answer} streaming={status === "streaming"} onLinkClick={(href) => openExternal(href)} />
  </ChatMessage>
</ChatMessageList>
```

| prop | 뜻 |
|---|---|
| `text` | 마크다운 글(필수). 받는 중이면 지금까지 받은 글 전체를 준다 |
| `streaming` | 글이 아직 늘어나는 중이면 `true`. 기본 `false` |
| `onLinkClick(href, event)` | 링크를 눌렀을 때. 주지 않으면 링크가 글자로 보인다 |
| `headingLevel` | 글의 `#` 이 될 제목 단계(1–6). 기본 3. `##` 은 그다음 단계이고 `h6` 에서 멈춘다 |
| `labels` | 글자 바꾸기(`code` · `copy` · `copied` · `failed` · `table` · `image`). 주지 않은 키 · 빈 글자는 한글 기본값을 쓴다 |

- **그리는 것** — 제목 · 문단 · 점 목록과 번호 목록 · 표 · 인용 · 가로줄 · 굵게 · 기울임 · 지움줄 · 글 안 코드 · 링크 · 코드 블록(언어 이름과 복사 버튼).
  넓은 표와 긴 코드 줄은 자기 상자 안에서만 가로로 스크롤한다. 상자에 포커스를 두고 화살표 키로도 움직인다.
- **그리지 않는 것** — HTML(글자로 보인다. `<br>` 도 같다) · 그림(대체 글자를 링크 규칙으로 그린다) · 구문 강조 · 수식 · 각주 · 작업 목록의 체크박스(`[ ]` · `[x]` 글자로 보인다).
- **물결표 하나는 지움줄이 아니다** — `10~20명, 30~40명` 같은 범위가 지워져 보이지 않게 `~~둘~~` 만 지움줄로 읽는다.
- **표의 상한** — 열 × 행이 10,000칸을 넘는 표는 표로 만들지 않고 받은 줄 그대로 글자로 보인다.
- **중첩의 상한** — 목록 100겹 · 인용 200겹쯤을 넘게 겹친 블록은 글자 그대로 보인다.
- **링크**
  - `http` · `https` · `mailto` 만 링크가 된다. `javascript:` · `data:` · 상대 주소 · 앱 전용 스킴 · 아이디와 비밀번호가 든 주소는 글자로 보인다.
  - 클릭 · Enter · 가운데 클릭 · Cmd/Ctrl 클릭이 모두 이동을 막고 `onLinkClick` 만 부른다.
  - 보이는 글자와 실제 주소가 다를 수 있다. 열기 전에 주소를 보여 주고 확인받는 일은 앱이 한다.
  - 주소 안의 글자 참조는 한 번 푼 뒤 검사한다. `?a=1&amp;b=2` 라고 쓴 주소는 `?a=1&b=2` 로 콜백에 온다.
  - Next 로 서버에서 먼저 그린 화면에서는 하이드레이션 전의 짧은 동안 보통 링크처럼 이동한다(허용된 주소만). Vite · Tauri 에는 이 구간이 없다.
- **받는 중** — `streaming` 이면 끝에서 덜 닫힌 문법을 닫힌 것으로 그린다. 끄면 받은 글자 그대로 해석하므로, 중단된 답의 덜 닫힌 표식은 글자로 보인다.

  | 문법 | 받는 중의 모습 |
  |---|---|
  | 코드 울타리 | 여는 울타리만 와도 코드 블록이다. 복사 버튼은 누른 순간까지 온 코드를 복사한다 |
  | 표 | 머리 줄만 있으면 글자, 구분 줄이 오면 표가 된다. 덜 온 행은 빈 칸으로 채운다 |
  | 굵게 · 기울임 · 지움줄 · 글 안 코드 | 닫힌 것으로 그린다 |
  | 링크 · 그림 | 주소가 다 오기 전에는 글자만 보인다 |

- **다시 그리는 양** — 글이 늘면 끝의 몇 블록만 다시 읽고, 바뀌지 않은 앞 블록은 다시 그리지 않는다. 포커스 · 고른 글자 · `복사됨` 상태가 남는다.
  100KB 글에 다섯 글자씩 붙일 때 해석은 한 번에 평균 0.2ms 였다(Node, 그리는 시간 제외). 참조 링크 정의(`[1]: 주소`)가 있는 글은 매번 전체를 읽는다.
- **확인 범위** — Playwright Chromium 에서 링크 · 복사 · 키보드 · 받는 중의 포커스와 선택 · 넘침 · 앱 톤 · axe 를 검사했다(카탈로그 `e2e/markdown-body.spec.ts`, 예제 `e2e/markdown-body.spec.ts`).
  Tauri WKWebView · Safari · Firefox 와 스크린 리더의 낭독은 확인하지 않았다. 동작 표본은 `/design#markdown` 에 있다.

### 대화 입력기 — ChatComposer

`chat-composer` 는 여러 줄 입력 칸 · 보내기 ↔ 중지 버튼 하나 · 첨부 목록과 삭제를 한 껍데기(`InputGroup`)에 둔 `ChatComposer` 를 낸다.
값은 제어(controlled)로만 받는다. 컴포넌트는 값을 스스로 바꾸지 않는다 — 보낸 뒤 비우는 일도 앱이 `onSubmit` 안에서 한다.

| prop | 뜻 |
|---|---|
| `label` | 입력 칸의 이름(`aria-label`, 필수). 예: "메시지 입력" |
| `value` · `onValueChange` | 입력 칸의 글과 바뀔 때(필수) |
| `onSubmit(value)` | 보낼 때 한 번(필수). 인자는 `value` 그대로다(다듬지 않는다) |
| `onStop()` | 중지를 누를 때. 없으면 응답 중에도 버튼이 막힌 `보내기` 로 남는다 |
| `status` | `"idle"`(기본) · `"sending"`(보내기를 누른 뒤 응답이 시작되기 전) · `"responding"`(응답을 기다리는 동안). 보내는 중과 응답 중에는 보내기만 막고 입력은 막지 않는다 |
| `sendBlocked` | 앱이 정하는 보내기 막힘(연결 끊김 등). 입력 칸은 그대로 쓰고 보내기 버튼과 Enter 만 막는다. 중지는 막지 않는다. 기본 `false` |
| `sendBlockedDescribedBy` | 막힌 이유를 적은 앱 요소의 id. `sendBlocked` 인 동안 보내기 버튼의 `aria-describedby` 로 넘긴다 |
| `disabled` | 입력 칸 · 버튼 · 삭제 버튼을 모두 네이티브 `disabled` 로 한다 |
| `dropActive` | 파일을 끌어 온 동안 껍데기에 점선 틀을 겹쳐 그린다. 표시만 한다(drag 이벤트는 앱이 받는다). `disabled` 면 무시한다. 기본 `false` |
| `placeholder` | 입력 칸의 자리 글자 |
| `attachments` | `{ id, name, meta?, media?, mediaDisplay?, invalid?, invalidReason? }[]`(기본 `[]`). 비면 첨부 줄을 그리지 않는다. `media` 는 이름 앞의 작은 그림이나 아이콘 하나(`next/image` · `<img>` · 아이콘)이고, 없으면 자리를 그리지 않는다. `mediaDisplay: "tile"` 은 그 그림을 이름 대신 64px 정사각 타일로 보인다(기본 `"inline"`). `invalid` 는 받지 못하는 첨부, `invalidReason` 은 그 이유 글이다(없거나 공백뿐이면 `labels.invalidAttachment`) |
| `onRemoveAttachment(id)` | 삭제 버튼을 누를 때. 없으면 삭제 버튼을 그리지 않는다 |
| `contextTags` | 맥락 이름표 `{ id, label }[]`(타입 `ChatComposerContextTag`, 기본 `[]`). 첨부 줄 위에 따로 한 줄로 그린다. 비면 그 줄이 없다 |
| `onRemoveContextTag(id)` | 이름표의 지우기 버튼을 누를 때. 없으면 지우기 버튼을 그리지 않는다 |
| `allowAttachmentOnly` | 첨부가 하나라도 있으면 빈 글(공백만 있는 글 포함)도 보낼 수 있게 한다. 기본 `false` |
| `layout` | `"stacked"`(기본, 입력 칸 아래에 동작과 버튼 줄) · `"inline"`(동작 · 입력 칸 · 아이콘 버튼이 한 줄). 주지 않으면 DOM 이 이전과 같다 |
| `submitDisplay` | `layout="inline"` 의 버튼 모양. `"icon"`(기본, 껍데기 안의 아이콘 버튼) · `"label"`(껍데기 밖 오른쪽에서 `labels.send` 와 Enter 표시가 보이는 버튼). `stacked` 면 무시한다. 주지 않으면 DOM 이 이전과 같다 |
| `actions` | 앱의 "파일 첨부" 버튼 등을 넣는 자리(ReactNode). `stacked` 는 아래 줄 왼쪽, `inline` 은 입력 칸 왼쪽이다. `inline` 에서 비면(`null` · `undefined` · `boolean` · `""`) 자리가 없다 |
| `labels` | 글자 바꾸기(`send` · `stop` · `sending` · `attachments` · `remove` · `removedAnnounce` · `toStopAnnounce` · `toSendAnnounce` · `blockedAnnounce` · `invalidAttachment` · `contextTags` · `removeContextTag` · `contextTagRemovedAnnounce` · `dropActiveAnnounce`) |
| `ref` | 입력 칸(textarea) 요소. `ChatToolCall` 의 `returnFocus` 로 그대로 넘긴다 |

```tsx
const composerRef = useRef<HTMLTextAreaElement>(null);
const [text, setText] = useState("");
const [responding, setResponding] = useState(false);

<ChatMessageList label="대화">
  {messages.map((m) =>
    m.kind === "tool" ? (
      <ChatToolCall key={m.id} name={m.name} args={m.args} state={m.state} returnFocus={composerRef}
        onDecision={(d) => decide(m.id, d)} />
    ) : (
      <ChatMessage key={m.id} sender={m.sender} speaker={m.speaker} status={m.status}>{m.text}</ChatMessage>
    ),
  )}
</ChatMessageList>
<ChatComposer ref={composerRef} label="메시지 입력" value={text} onValueChange={setText}
  status={responding ? "responding" : "idle"}
  attachments={files} onRemoveAttachment={(id) => setFiles((list) => list.filter((f) => f.id !== id))}
  actions={<Button variant="ghost" size="icon-sm" aria-label="파일 첨부" onClick={pickFile}><PaperclipIcon aria-hidden="true" /></Button>}
  onSubmit={(value) => {
    send(value, files); // 실제 전송은 앱이 한다
    setText(""); setFiles([]); setResponding(true); // 같은 처리기 안에서 바꾼다
  }}
  onStop={() => {
    cancel();
    setMessageStatus(lastAssistantId, "stopped"); setResponding(false);
  }} />
```

앱이 보내기를 막고 이유를 보일 때, 보낸 뒤 응답이 시작될 때까지 기다릴 때:

```tsx
const reasonId = useId();
const [status, setStatus] = useState<ChatComposerStatus>("idle");

{offline ? <p id={reasonId}>연결이 끊겨 보낼 수 없습니다</p> : null}
<ChatComposer label="메시지 입력" value={text} onValueChange={setText}
  status={status} sendBlocked={offline} sendBlockedDescribedBy={reasonId}
  onSubmit={(value) => {
    setText(""); setStatus("sending");
    // 응답이 시작되면 "responding", 끝나거나 실패하면 "idle" 로 앱이 바꾼다
    send(value, { onStart: () => setStatus("responding"), onEnd: () => setStatus("idle") });
  }}
  onStop={() => { cancel(); setStatus("idle"); }} />
```

좁은 패널에서 한 줄로 둘 때:

```tsx
<ChatComposer layout="inline" label="메시지 입력" placeholder="질문을 입력하세요"
  value={text} onValueChange={setText} status={status}
  actions={<Button variant="ghost" size="icon-sm" aria-label="파일 첨부" onClick={pickFile}><PaperclipIcon aria-hidden="true" /></Button>}
  onSubmit={(value) => { setText(""); setStatus("sending"); send(value); }}
  onStop={() => { cancel(); setStatus("idle"); }} />
```

한 줄로 두고 실행 버튼의 이름을 보일 때:

```tsx
<ChatComposer layout="inline" submitDisplay="label" labels={{ send: "할 일 만들기" }}
  label="할 일 메모 입력" placeholder="메모를 적어 주세요"
  value={text} onValueChange={setText} status={status}
  onSubmit={(value) => { setText(""); setStatus("sending"); createTask(value); }}
  onStop={() => { cancel(); setStatus("idle"); }} />
```

파일을 끌어 놓게 하고, 받지 못하는 첨부가 있으면 막고, 맥락 이름표를 보일 때:

```tsx
const reasonId = useId();
const [over, setOver] = useState(false);
const [tags, setTags] = useState([{ id: "doc-1", label: "견적서 2026" }]);
const blocked = files.some((f) => f.invalid);

{blocked ? <p id={reasonId}>보낼 수 없는 첨부가 있습니다</p> : null}
<ChatComposer label="메시지 입력" value={text} onValueChange={setText} onSubmit={submit}
  dropActive={over}
  onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
  onDragOver={(e) => e.preventDefault()}
  onDragLeave={(e) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
  }}
  onDrop={(e) => {
    e.preventDefault(); setOver(false);
    addFiles(e.dataTransfer.files); // 크기 · 형식 검사는 앱이 하고 invalid · invalidReason 을 적는다
  }}
  attachments={files} onRemoveAttachment={(id) => setFiles((list) => list.filter((f) => f.id !== id))}
  sendBlocked={blocked} sendBlockedDescribedBy={reasonId}
  contextTags={tags} onRemoveContextTag={(id) => setTags((list) => list.filter((t) => t.id !== id))} />
```

- **키(입력 칸)** — 위에서부터 처음 맞는 줄이 답이다.

  | 누른 것 | 하는 일 |
  |---|---|
  | Enter 가 아닌 키 | 손대지 않는다 |
  | 조합 중인 Enter(`event.isComposing` 이거나 `keyCode` 229) | 손대지 않는다(확정은 입력기가 한다) |
  | Shift · Alt · Ctrl · Meta 와 함께 누른 Enter | 손대지 않는다(Shift+Enter 는 줄바꿈) |
  | 길게 눌러 반복된 Enter(`event.repeat`) | 줄바꿈도 넣지 않고 아무것도 하지 않는다 |
  | 보낼 수 있을 때의 Enter | 줄바꿈 없이 `onSubmit(value)` |
  | 빈 값(공백만 있는 값 포함) · 비활성의 Enter | 줄바꿈도 넣지 않고 아무것도 하지 않는다 |
  | 앱이 막은(`sendBlocked`) 동안의 Enter | 줄바꿈도 넣지 않고 아무것도 하지 않는다. 낭독하지 않는다 |
  | 보내는 중의 Enter | 보내지 않고 "응답이 끝나면 보낼 수 있습니다" 를 낭독한다 |
  | 응답 중의 Enter | 보내지 않고 "응답이 끝나면 보낼 수 있습니다" 를 낭독한다 |

  `allowAttachmentOnly` 를 켜고 첨부가 하나라도 있으면 빈 값도 보낼 수 있는 글로 본다. 대기 중에는 `onSubmit(value)` 를 부르고(`""` 이나 공백 그대로), 앱이 막은 동안 · 보내는 중 · 응답 중에는 위의 줄을 그대로 따른다. 버튼도 같은 판단을 쓴다.

  IME 규칙은 Chrome 문서의 권고(`isComposing || keyCode === 229`)를 따른다. Safari(WebKit)는 확정 Enter 의 `keydown` 을 `compositionend` 뒤에 `isComposing: false` 로 보내는 것으로 알려져 있어 229 검사를 함께 둔다
  ([Chrome 문서](https://developer.chrome.com/docs/modern-web-guidance/guides/forms/ime-safe-enter-submit) · [WebKit 버그 165004](https://bugs.webkit.org/show_bug.cgi?id=165004)). 시간 값으로 거르는 방식은 쓰지 않는다.
- **버튼** — 보내기 ↔ 중지는 한 버튼 요소가 이름만 바꾼다(포커스가 그대로 남는다). 보이는 글자(`보내기` / `중지`)가 이름이고 아이콘은 장식이다.
  보낼 수 없을 때의 보내기는 `aria-disabled` 라 Tab 으로 닿고, 누름 · Enter · Space 는 아무 일도 하지 않는다. `disabled` 일 때만 네이티브 `disabled` 다.
  `aria-describedby` 는 `sendBlocked` 이고 버튼이 보내기일 때만 `sendBlockedDescribedBy` 로 붙는다. 막히지 않았거나 버튼이 중지면 id 를 줘도 붙지 않는다.
  보내는 중의 버튼은 `Button` 의 `loading` 그대로다 — 색과 크기가 그대로이고 스피너가 보이며, `aria-busy` · `aria-disabled` 에 설명 "보내는 중"(`labels.sending`)이 붙는다. 포커스를 받지만 다시 눌리지 않는다.
  값을 비우거나 앱이 막아도 `status` 가 `"sending"` 인 동안 그대로이고, `onStop` 이 있어도 중지가 되지 않는다. `disabled` 를 함께 주면 `disabled` 가 이긴다. 응답 중이 되면 같은 요소가 중지로 바뀐다.
  버튼의 반복 Enter · Space 는 무시하고, 연속 누름(`click` 의 `detail`)에서 뜻이 바뀐 바로 다음 누름은 버린다 — 두 번 누름이 보내고 곧바로 중지하지 않는다(반대도).
  `layout="inline"` 의 버튼은 아이콘만 보인다. 이름은 `aria-label`(`labels.send` · `labels.stop`)이고 툴팁은 없다. 막힘 · 보내는 중 · 중지로의 전환은 위와 같다.
  `submitDisplay="label"` 을 함께 주면 버튼이 껍데기 밖 오른쪽으로 나가고 `labels.send` 가 보인다. 보이는 글자가 이름이고, 글자 뒤의 Enter 표시는 장식이라 이름에 없다.
  응답 중에는 같은 버튼이 중지 아이콘과 `labels.stop` 을 보이고 Enter 표시는 없다. `onStop` 을 계속 넘기면 버튼의 폭은 두 글자 중 넓은 쪽으로 늘 같아 응답이 시작돼도 입력 칸의 폭이 바뀌지 않는다. 보내는 중은 위와 같은 `loading` 이다.
- **첨부** — 목록(`ul`, 이름 "첨부")에 이름과 보조 글자가 보이고, 삭제 버튼 이름은 "{이름} 첨부 삭제" 다. 지운 뒤 포커스가 body 로 떨어졌으면
  다음 삭제 버튼 → 없으면 앞 삭제 버튼 → 목록이 비면 입력 칸으로 간다. 포커스가 이미 다른 곳에 있으면 건드리지 않는다.
  `media` 는 32px 자리에 잘려 들어가고 아이콘은 16px 이다. 이름이 옆에 글자로 있으므로 장식으로 보고 보조 기술에 숨긴다(`aria-hidden`). 그림의 `alt` 는 `""` 로 두고 버튼이나 링크는 넣지 않는다.
  **그림 미리보기 타일** — `mediaDisplay: "tile"` 을 준 첨부는 64px 정사각 타일이 된다(기본 톤 compact 밀도에서는 51.2px). 그림이 타일을 채우고(`object-cover`) 옆으로 놓이며 넘치면 줄을 바꾼다.
  이름과 `meta` 는 보이지 않고 읽어 주는 이름과 툴팁(`title`)에 "{이름}, {meta}" 로 남는다. 삭제 버튼은 타일 오른쪽 위에 겹치고 이름은 그대로 "{이름} 첨부 삭제" 다.
  앱 톤의 떠 있는 패널(폭 332px)에서 한 줄에 기본 배치 네 장, `layout="inline"` 세 장, `submitDisplay="label"` 세 장이 들어간다.
  `submitDisplay="label"` 은 타일이 셋 이상일 때 껍데기의 기준 폭을 60칸(240px)으로 넓힌다. 자리가 모자라면 버튼이 아래 줄 오른쪽 끝으로 내려가고, 타일이 두 장 이하면 버튼은 옆에 남는다.
  터치에서 누르는 자리는 44px 원이고 타일의 위 · 오른쪽 밖으로 8px 나가 있어, 그림 한가운데를 눌러도 지워지지 않는다. 보이는 면은 24px 그대로다.
  삭제 버튼의 포커스 테두리는 안팎에 바탕색 띠가 있어 어떤 그림 위에서도 보인다. 올리기 실패나 늦게 온 미리보기로 타일과 넓은 모양이 바뀌어도 포커스는 그 삭제 버튼에 남는다(첨부의 `id` 를 그대로 둔다).
  `media` 는 그림 하나를 바로 준다 — 다른 요소로 감싸면 그 요소가 스스로 타일을 채워야 한다. `invalid` 면 이유 글이 보이도록 넓은 모양 그대로다. PDF · 글 파일과 아이콘에는 주지 않는다.

  ```tsx
  { id, name: "등대.png", meta: "1.2MB", mediaDisplay: "tile", media: <img src={previewUrl} alt="" /> }
  ```

  `invalid` 인 첨부는 테두리가 오류 색이 되고, 이름 아래에 경고 아이콘과 이유 글이 줄임 없이 보인다. 이유 글은 그 첨부의 삭제 버튼에 설명(`aria-describedby`)으로 이어진다.
  껍데기의 테두리는 오류 색이 되지 않는다. 보내기도 스스로 막지 않는다 — 막으려면 앱이 `sendBlocked` 를 준다.
- **맥락 이름표** — 목록(`ul`, 이름 "맥락")이 첨부 줄 위의 자기 줄에 놓인다. 자리가 모자라면 줄을 바꾸고, 줄보다 긴 이름은 한 줄로 말줄임한다. 이름표는 누를 수 없는 글자다.
  지우기 버튼 이름은 "{이름표} 맥락 삭제" 다. 지운 뒤 포커스가 body 로 떨어졌으면 다음 이름표 → 없으면 앞 이름표의 지우기 버튼 → 모두 없어지면 입력 칸으로 간다(첨부가 남아 있어도 첨부의 삭제 버튼으로 가지 않는다).
  이름표의 높이는 정밀 포인터에서 26px, 터치에서 46px 다(지우기 버튼 24px · 44px).
- **끌어 놓기** — `dropActive` 는 표시만 한다. 껍데기의 테두리 위에 2px 점선 틀이 겹치고 껍데기의 폭과 높이는 그대로다. 전환이나 애니메이션은 없고, 강제 색상에서는 시스템 색(`Highlight`)으로 그린다.
  `disabled` 면 틀도 낭독도 없다. `onDragEnter` 같은 `div` 의 이벤트 prop 은 입력기에 그대로 줄 수 있고, 더 넓은 영역에서 받으려면 앱이 바깥 요소에서 듣고 `dropActive` 만 넘긴다.
  이름 버튼 배치(`submitDisplay="label"`)에서 틀은 껍데기만 감싸고 버튼은 틀 밖이다. 입력기의 루트는 버튼까지 품으므로, 입력기에 준 이벤트 prop 은 버튼 위에 놓은 파일도 받는다.
- **낭독** — 입력기 옆 보이지 않는 `role="status"` 한 곳에 입력기만 아는 문장 여섯을 넣는다: "보내기 버튼이 중지로 바뀌었습니다" / "중지 버튼이 보내기로 바뀌었습니다",
  "응답이 끝나면 보낼 수 있습니다", "README.md 첨부 삭제됨", "견적서 2026 맥락 삭제됨", "큰파일.zip 20MB 를 넘어 보낼 수 없습니다"(새로 받지 못하게 된 첨부),
  "파일을 놓아 첨부할 수 있습니다"(`dropActive` 가 켜질 때). 응답의 시작 · 완료 · 중단은 `ChatMessageList` 가 알린다.
  보내는 중의 Enter 도 응답 중과 같은 문장을 쓴다. 앱이 막은 Enter 와 보내는 중의 시작은 낭독하지 않는다.
  처음 그릴 때부터 있던 오류 · 이유 글만 바뀐 것 · 오류가 풀린 것 · `dropActive` 가 꺼지는 것도 낭독하지 않는다.
- **높이** — CSS(`field-sizing: content`)로 자라고 `max-h-40` 에서 멈춰 안에서 스크롤한다. 듣지 않는 브라우저(Safari 26.2 미만 등)에서는 컴포넌트가 글의 높이를 재어 똑같이 맞춘다. 앱이 할 일은 없다. 이때 입력 칸 바로 뒤에 재는 데 쓰는 숨은 `textarea` 가 하나 더 있고 `data-slot` 도 같으므로, 입력 칸은 태그나 `data-slot` 이 아니라 `ref` 나 역할(`textbox`)로 찾는다.
- **한 줄 배치(`layout="inline"`)** — 글이 여러 줄이 되면 입력 칸만 자라고 동작과 버튼은 아래 끝에 남는다. 최대 높이는 같은 `max-h-40` 이다. 첨부 줄은 입력 줄 위에 껍데기 폭으로 놓인다.

  | 환경 | 빈 입력의 껍데기 높이 | 버튼 |
  |---|---|---|
  | 기본 밀도 · 정밀 포인터 | 38px | 32px |
  | compact · 정밀 포인터 | 37.2px | 32px |
  | 터치 | 50px | 44px |

  터치에서는 버튼과 입력 칸이 44px 를 지키므로 껍데기가 그보다 높다.
  실행 중에 `layout` 을 바꿔도 입력 칸은 같은 요소라 글 · 선택 · 포커스와 `ref` 가 그대로다.
- **이름 버튼 배치(`layout="inline" submitDisplay="label"`)** — 빈 입력에서 버튼의 높이는 껍데기와 같다.

  | 환경 | 빈 입력의 껍데기 높이 | 버튼 높이 |
  |---|---|---|
  | 기본 밀도 · 정밀 포인터 | 38px | 38px |
  | compact · 정밀 포인터 | 37.2px | 37.2px |
  | 터치 | 50px | 50px |
  | 앱 톤 | 40px | 40px |

  글이 여러 줄이 되거나 첨부 줄 · 이름표 줄이 있으면 껍데기만 자라고 버튼은 한 줄 높이로 아래 끝에 남는다.
  버튼 옆에 남는 껍데기가 40칸(기본 160px · compact 128px)보다 좁아지면 버튼이 아래 줄 오른쪽 끝으로 내려가고 껍데기가 폭을 다 쓴다. 화면 폭이 아니라 입력기의 폭과 버튼 글자의 길이가 정한다.
  실행 중에 `submitDisplay` 를 바꿔도 입력 칸은 같은 요소이고, 글 · 첨부 · 이름표의 줄바꿈이 달라지지 않으면 껍데기 높이도 같다.

누가 무엇을 하나

| 바뀌는 것 | 누가 | 어떻게 |
|---|---|---|
| 글(`value`), 보낸 뒤 비우기, `status`, 실제 전송 · 중지, 멈춘 메시지를 `stopped` 로, 첨부 배열(고르기 · 올리기 · 지우기), "파일 첨부" 버튼, drag 이벤트와 `dropActive`, 첨부의 `invalid` 판단과 이유 글, 그때 보내기를 막을지, 이름표 배열 | 앱 | 상태를 바꿔 다시 그린다 |
| 보내기를 막는 판단, 조합 중 · 반복 Enter 거르기, 버튼 이름 전환, 연속 누름 거르기, 끌어 놓기 틀, 첨부의 이유 줄과 설명 연결, 낭독 문장, 첨부 · 이름표를 지운 뒤 포커스 | 컴포넌트 | 키 · 누름 · 상태 전환에서 한다 |

- **앱이 지킬 것**
  - `onSubmit` **안에서(같은 처리기에서)** 값을 비우거나 `status` 를 바꾼다. 나중에(비동기로) 바꾸면 그 사이의 Enter 가 한 번 더 보낸다.
  - `allowAttachmentOnly` 를 켰으면 글만 비워서는 막히지 않는다. `onSubmit` 안에서 `status` 를 `"responding"` 으로 바꾸거나 글과 첨부를 **함께** 비운다. 첨부를 남겨 두면 응답이 끝난 뒤 빈 Enter 로도 다시 보내진다.
  - 첨부에 안정된 `id` 를 준다. `onRemoveAttachment` 에서 그 첨부를 지운다.
  - 이름표에 안정된 `id` 를 준다. `onRemoveContextTag` 에서 그 이름표를 지운다.
  - `dragover` 와 `drop` 에서 `preventDefault` 를 부른다. 부르지 않으면 브라우저가 파일을 열 수 있다.
  - `dragleave` 는 `relatedTarget` 이 입력기 안이면 무시한다. 무시하지 않으면 자식 사이를 지날 때 틀이 깜빡인다.
  - 놓거나 끌기를 그만두면 `dropActive` 를 끈다. 컴포넌트는 스스로 끄지 않는다.
  - `invalid` 첨부가 있을 때 보내기를 막으려면 `sendBlocked` 와 이유 요소를 준다. 첨부마다의 이유 줄 id 는 밖으로 내지 않으므로 앱이 자기 문장을 쓴다.
  - `sendBlocked` 인 동안 막힌 이유를 적은 요소를 그려 두고 그 id 를 `sendBlockedDescribedBy` 로 준다.
  - `status` 를 `"sending"` 으로 바꿨으면 응답이 시작될 때 `"responding"`, 실패하면 `"idle"` 로 바꾼다. 컴포넌트는 스스로 되돌리지 않는다.
  - `actions` 에 넣는 버튼에는 이름을 준다. 입력기를 `disabled` 로 바꿀 때 포커스가 안에 있으면 앱이 옮긴다.
  - `layout="inline"` 은 폭 200px 이상에서 쓴다(동작 버튼 하나 기준). 그보다 좁으면 터치에서 입력 칸과 버튼이 겹칠 수 있다.
  - 이름 버튼 배치도 폭 200px 이상에서 쓴다. 버튼에 보일 글자는 `labels.send` 로 준다.
  - `inline` 에서 동작 자리를 없애려면 `actions` 를 넘기지 않는다. 아무것도 그리지 않는 컴포넌트를 넘기면 빈 것으로 알 수 없어 빈 자리가 남는다.
- **하지 않는 것** — 파일을 다루는 일 전부(파일 고르기 · 끌어다 놓기 · 붙여넣기 · 업로드와 진행률 · 크기 · 형식 검사 · 미리보기 그림 만들기),
  실제 전송 · 중지(모델 호출 · 스트림 취소 · 재시도), 실패 전용 메시지 상태, Cmd/Ctrl+Enter · Escape 로 중지 · ↑ 로 직전 질문 같은 키 확장,
  비제어 값 · 글자 수 제한 · 서식 도구줄 · 초안 저장, 입력기 낭독을 끄는 prop,
  막힌 이유를 그리기 · 입력 칸에 이유 연결하기 · 앱이 막은 Enter 의 낭독, 보내는 중의 취소(중지) · 보내는 중의 시작 낭독, 버튼을 누른 뒤 입력 칸으로 포커스 옮기기 · 자동 포커스,
  폭에 따라 배치를 스스로 바꾸기, 한 줄 배치의 툴팁 · 버튼 크기 고르기 · 전용 라벨, 껍데기의 빈 곳을 눌러 입력 칸에 포커스 주기,
  이름 버튼 배치의 도구 줄 자리 · Enter 표시만 끄기 · 버튼의 크기와 variant 와 자리 고르기 · 툴팁 · `aria-keyshortcuts`, Enter 로 보내지 않는 설정,
  놓는 자리의 안내 글자 · 놓은 결과와 첨부 추가의 낭독, `invalid` 에 따른 보내기 막힘 · 다시 시도 버튼 · 올리는 중 상태, `allowAttachmentOnly` 에서 `invalid` 첨부를 빼고 세기,
  이름표의 그림 · 누르는 동작 · 오류 상태 · 툴팁 · 줄 수 제한.
- **알려진 한계**
  - 한글 입력기의 실제 동작은 자동 검사로 재현하지 않는다. 규칙은 일본어 · 중국어 확정 Enter 자료에서 왔고, macOS 한글 입력기가 조합 중 Enter 에서 보내는 이벤트는 손으로 확인하지 않았다.
  - 연속 누름 거르기는 `event.detail` 에 기댄다. 터치 · 펜 · 보조 기술이 만든 `click` 의 값은 확인하지 않았다(`detail` 이 0 이나 1 이면 거르지 않을 뿐 동작은 한다). 세 번째 누름부터는 다시 듣는다.
  - 코드가 같은 태스크 안에서 `click()` 을 연달아 부르는 경우는 다루지 않는다. 막는 것은 "응답 중에는 보내지 않는다" 와 "연속 누름의 바로 다음 누름이 반대 동작을 일으키지 않는다" 까지다.
  - `field-sizing: content` 가 없는 브라우저에서 폭이 그대로인 채 글자 크기만 바뀌면(실행 중 톤 전환) 다음 입력 때 높이가 맞고, 그동안 넘친 줄은 휠로 스크롤되지 않는다. 쌓기 배치가 그렇고, 한 줄 · 이름 버튼 배치는 톤 전환에서 폭이 함께 바뀌어 바로 맞는다.
  - 보내는 순간 입력기 낭독("보내기 버튼이 중지로 바뀌었습니다")과 목록 낭독("어시스턴트 응답 생성 중")이 거의 함께 바뀐다. 둘 다 읽히는지는 확인하지 않았다.
  - `layout` 을 바꾸면 버튼은 다시 만들어진다. 그 순간 포커스가 버튼에 있었으면 잃는다.
  - `submitDisplay` 를 바꿔도 버튼은 다시 만들어지고, 버튼에 있던 포커스를 잃는다.
  - 이름 버튼의 글자가 입력기의 폭보다 길면 말줄임된다. 접근 가능한 이름에는 전부 있다.
  - 이름 버튼의 Enter 표시는 맨 Enter 가 보내는 지금의 규칙을 그린 것이다. 조합 중의 Enter 는 조합을 끝내고, 그다음 Enter 가 보낸다.
  - 동작 줄이기에서 보내는 중의 글자(`labels.sending`)는 버튼 폭 안에서 말줄임된다. 앱 톤에서 `labels.send` 와 `labels.stop` 이 모두 아주 짧으면 기본 글자 "보내는 중" 도 끝이 잘린다. 설명에는 전부 있다.
  - `inline` 에서 긴 `placeholder` 는 줄을 바꾸지 않고 말줄임한다.
  - 낭독 자리가 하나라 같은 때에 문장이 겹치면 나중 것만 남는다.
  - 말줄임된 이름표의 전체 이름은 눈으로는 볼 수 없다. 글자와 지우기 버튼 이름에는 전체가 있다.
  - 처음부터 있던 첨부 오류는 낭독하지 않는다. 목록을 읽거나 삭제 버튼에 닿을 때 드러난다.
  - 동작 표본은 `/design#interaction-states` 에 있다.
- **확인 범위** — Playwright Chromium 에서 여러 줄 입력과 Enter · Shift+Enter · 빈 값과 공백 막기(Tab 으로 닿는 막힌 보내기 포함) · 한 버튼의 이름 전환과 같은 노드 ·
  응답 중 Enter 막기와 낭독 · 중지 뒤 `중단됨` 과 낭독 · 두 번 누름과 길게 누름 · 승인에서 넘어온 반복 Enter · 첨부 목록과 지운 뒤 포커스 · 비활성 · 높이 · 모양 토큰 · axe 를 검사했다.
  앱이 막은 보내기와 이유 연결 · 보내는 중의 색 · 크기 · 포커스 · 중복 방지 · 보내는 중에서 중지로의 전환은 카탈로그에서 검사했다
  (예제 `e2e/chat-composer.spec.ts`, 카탈로그 `e2e/interaction-states.spec.ts`).
  한 줄 배치의 높이(기본 · compact · 터치) · 정렬 · 여러 줄 · 200px 폭 · 이름과 포커스 · 첨부 · 배치 전환도 카탈로그에서 Chromium 으로 쟀다. WKWebView 의 자리 글자 말줄임과 실제 입력기로 조합하는 도중의 배치 전환은 확인하지 않았다.
  끌어 놓기 틀(껍데기 상자 · 점선 · 강제 색상 에뮬레이션) · 첨부의 이유 줄과 설명 연결 · 이름표의 줄바꿈 · 말줄임 · 터치 크기 · 지운 뒤 포커스 · 새 낭독 문장도 카탈로그에서 Chromium 으로 검사했다.
  drag 는 합성 `DragEvent` 로만 확인했다. 운영체제에서 실제 파일을 끌어 오는 동작, 끄는 동안 스크린 리더가 낭독을 읽는지, 실제 고대비 환경(Windows), compact 밀도의 이름표와 이유 줄 치수, WKWebView 의 drag 이벤트는 확인하지 않았다.
  앱 톤에서는 어두운 범위의 한 줄 배치를 시제품에서 눈으로만 봤다.
  이름 버튼 배치의 높이(기본 · compact · 터치) · 줄바꿈 · 말줄임 · 이름 · 세 상태의 폭과 포커스 · 첨부를 지운 뒤 포커스 · 전환 · 끌어 놓기 틀 · 강제 색상 에뮬레이션 · axe 도 카탈로그에서 Chromium 으로 검사했다.
  이 배치의 앱 톤(밝은 · 어두운 범위)과 동작 줄이기, 이름표를 지운 뒤 포커스는 Chromium 에서 손으로 한 번 쟀을 뿐 자동 검사가 없다. 실제 입력기로 조합하는 도중의 동작, 스크린 리더의 실제 낭독, 실제 고대비 환경(Windows), macOS Tauri WKWebView 에서의 줄바꿈과 높이는 확인하지 않았다.
  조합 중 Enter 는 합성 이벤트(`isComposing` · `keyCode` 229)와 CDP 로 만든 조합으로 규칙의 연결을 확인했을 뿐이다.
  macOS Tauri WKWebView 에서는 손으로 확인하지 않았다(한글 입력기 · `field-sizing` 이 없을 때의 높이 포함). 뒤의 것은 `field-sizing` 을 끈 Chromium 으로만 확인했다. 스크린 리더가 낭독 영역과 버튼 이름 변화를 실제로 읽는지도 확인하지 않았다.

### 트리 보기 — TreeView

`tree-view` 는 펼칠 때 자식을 읽고 보이는 줄만 그리는 트리다. 자료와 펼침, 고름은 앱이 갖는다. 새 npm 패키지는 필요 없다.

```tsx
const [nodes, setNodes] = useState<ReadonlyMap<string, TreeViewNode>>(roots);
const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
const [selected, setSelected] = useState<string | null>(null);
const ROOTS = ["main"]; // 컴포넌트 밖에 두거나 useMemo 로 같은 배열을 준다

<TreeView
  label="데이터베이스 카탈로그"
  className="min-h-0 flex-1"
  nodes={nodes}
  rootIds={ROOTS}
  expanded={expanded}
  onExpandedChange={setExpanded}
  selected={selected}
  onSelect={setSelected}
  onLoadChildren={(id) => load(id)}   // status 를 "loading" 으로, 끝나면 children 을 채운다
  onLoadMore={(id) => loadNextPage(id)}
  renderActions={(id, node) => <Button variant="ghost" size="icon-xs" aria-label={`${node.label} 동작`}>…</Button>}
  onMenuRequest={(id, { point }) => openMenu(id, point)}
/>
```

- **노드** — `nodes` 는 id 로 찾는 Map 이다. 노드는 `{ label, description?, icon?, badge?, hasChildren?, children?, status?, dimmed? }` 다.
  `children` 이 없으면 아직 읽지 않은 것이고 `[]` 는 읽었고 비었다는 뜻이다. `status` 는 `"idle"`(기본) · `"loading"` · `"error"` · `"partial"`(더 읽을 쪽이 있음)이고, 흐림은 따로 `dimmed` 다. 바꿀 때는 새 Map 을 준다.
  id 하나는 한 자리에만 보인다. 부모가 둘인 항목은 자리마다 다른 id 를 준다. 같은 id 를 두 자리에 주면 하나만 그린다. `rootIds` 는 바뀌지 않는 동안 같은 배열을 준다 — 새 배열이면 줄을 처음부터 다시 편다.
- **읽기** — 펼쳤는데 `children` 이 없는 노드마다 `onLoadChildren` 이 한 번 불린다. 답이 오기 전에는 접었다 다시 펴도 다시 불리지 않는다. 처음부터 `expanded` 에 든 노드도 같다.
  `partial` 이면 자식 뒤에 "더 보기" 줄이, `error` 면 "다시 시도" 줄이 생긴다. 첫 읽기의 다시 시도는 `onLoadChildren`, 다음 쪽의 다시 시도는 `onLoadMore` 다.
  두 콜백은 부르자마자 `status` 를 `"loading"` 으로 바꾼다. 늦게 바꾸면 그 사이 다시 시도나 더 보기를 누른 만큼 불린다.
- **높이** — 호출부가 `className` 으로 준다. 주지 않으면 내용만큼 자라고 화면 높이에서 멈춘다. 줄 높이는 36px, compact 32px, 터치 44px 다.
- **키보드** — ↑ · ↓ · ← · → · Home · End, Enter · Space 로 고르기, 글자를 쳐서 찾기. Tab 은 활성 줄의 동작으로 간다. 포커스는 트리에 머물고 활성 줄을 `aria-activedescendant` 로 알리므로 멀리 스크롤해도 포커스를 잃지 않는다. 포커스가 있던 줄 끝 동작이 줄과 함께 없어지면 포커스는 트리로 온다.
- **터치** — 줄 끝 동작은 줄을 누른 뒤에 나타난다. 같은 자리를 이어 누르면 그 동작이 눌리므로, 지우기처럼 되돌릴 수 없는 동작은 한 번 더 묻는다.
- **접근성 구조** — 줄은 평탄한 `treeitem` 이고 `aria-level` · `aria-setsize` · `aria-posinset` 으로 구조를 알린다. 보이는 창이 묶음을 가로질러 잘리므로 `role="group"` 은 쓰지 않는다.
- **메뉴** — 우클릭 · Shift+F10 에 `onMenuRequest` 를 부른다. 앱이 `ContextMenu` 에 `point` 를 넘기고 `finalFocus` 로 트리의 `ref` 를 준다.
- **확인 범위** — Playwright Chromium 에서 검사했다(카탈로그 `e2e/tree-view.spec.ts`, 예제 `e2e/tree-view.spec.ts`). macOS Tauri WKWebView, 스크린 리더가 실제로 읽는 소리, 한글 입력기로 치는 글자 찾기는 확인하지 않았다.

### 날짜 고르기 — DatePicker

`date-picker` 는 버튼에서 여는 달력이다. 운영체제의 날짜 · 시간 선택기를 띄우지 않는다. `Input type="date"` 를 쓰던 자리에 바꿔 넣는다.

**요청 밖에서 더한 것 (#151)** — 기존 호출과의 호환성을 위해 공개한 아홉 속성을 모두 유지한다.
- `open` 으로 편집 화면과 달력의 열림 상태를 맞추고, `onOpenChange` 로 열고 닫는 요청을 받는다.
- `size` 는 입력줄에 맞춰 버튼 크기를 정한다. `align` 은 줄 끝처럼 공간이 좁을 때 버튼을 기준으로 달력을 정렬한다.
- `defaultTime` 은 날짜가 비어 있을 때 시작 시각을 정한다. `min` 과 `max` 는 각각 선택할 수 있는 첫날과 마지막 날이다.
- `locale` 은 달과 요일을 표시할 언어를, `name` 은 폼으로 보낼 필드 이름을 정한다.

```tsx
<FormField label="기한">
  <DatePicker value={due} onValueChange={setDue} disablePast />
</FormField>
<DatePicker aria-label="알림" withTime minuteStep={10} value={remindAt} onValueChange={setRemindAt} />
<DatePicker aria-label="기한" variant="ghost" size="sm" value={due} onValueChange={setDue} />
```

- **값은 글자다.** `"2026-12-24"`, `withTime` 이면 `"2026-12-24T09:00"`, 비어 있으면 `null`. 시간대가 없다. 형식이 틀리거나 달력에 없는 날은 빈 값으로 보인다. `name` 을 주면 폼에 실린다(빈 값은 `""`). 폼의 `reset` 은 따라가지 않으니 값을 화면이 갖는다.
- **정하는 때** — 날짜만이면 누르는 즉시 정해지고 닫힌다. `withTime` 이면 `설정` 을 눌러야 정해지고, Esc 나 바깥을 누르면 고르던 것을 버린다.
- **고를 수 있는 날** — `min` · `max` · `disablePast`. 지난 날은 고를 수 있어도 흐리게 보인다. "오늘"은 열 때 기기의 날짜이고 `today` 로 바꾼다.
- **시간** — `minuteStep`(기본 30분) 간격의 목록에서 고른다. 값이 간격에 맞지 않으면(09:07) 그 값도 목록에 넣는다. 날짜가 비어 있을 때 처음 시간은 `defaultTime`(기본 `"09:00"`)이다.
- **비우기** — 값이 있으면 팝오버 아래에 `지우기` 가 있다. 비울 수 없는 칸이면 `clearable={false}` 를 준다.
- **버튼의 모양** — `variant` 는 `outline`(기본)과 `ghost` 다. 폼 칸은 `outline` 을 쓰고, `ghost` 는 테두리 없는 버튼과 한 줄에 놓는 도구 모음에 쓴다. 가리킴 · 펼침 · 포커스 · 오류 · 비활성은 `Button` 의 같은 `variant` 와 같다.
- **글자** — `labels` 로 `dialog` · `time` · `apply` · `clear` · `am` · `pm` 을, `locale` 로 달과 요일을 바꾼다.
- **달력만 쓸 때** — `Calendar variant="plain"` 이 같은 모양이다. 폭은 308px 이고 안쪽 여백은 놓는 쪽이 준다. `mode` 는 single · multiple 만 다룬다. `variant` 를 주지 않은 `Calendar` 는 전과 같다.
- **확인 범위** — `e2e/date-picker.spec.ts` 와 예제 `e2e/date-picker.spec.ts` 가 Playwright Chromium 에서 검사한다. macOS Tauri WKWebView 의 실제 키 입력, 스크린 리더가 읽는 소리, 터치 기기는 손으로 확인하지 않았다.

### 음성 메모 파형 — AudioWaveform

`audio-waveform` 은 녹음한 메모 하나를 다시 듣는 줄이다. 재생 버튼 · 파형 · 시간 · 빼기를 그린다. 소리 파일을 읽거나 재생하지 않으므로
세기 값 · 재생 여부 · 위치 · 길이는 앱이 넘긴다. 새 npm 패키지는 필요 없다.

**요청 밖에서 더한 것 (#151)** — 기존 재생 화면과의 호환성을 위해 공개한 세 속성을 모두 유지한다.
- `onSeekCommit` 은 이동을 마친 위치를 받는다. 끄는 동안에는 위치만 표시하고 놓을 때 재생 위치를 바꿀 수 있다.
- `seekStep` 은 방향키로 옮길 초 수(기본 1초), `seekLargeStep` 은 Shift+방향키나 PageUp · PageDown 으로 옮길 초 수(기본 5초)다.

```tsx
<audio ref={audio} src={url} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onEnded={() => setPlaying(false)} />
<AudioWaveform
  label="음성 메모"
  peaks={peaks} // 0~100, 예: 64개
  playing={playing}
  onPlayingChange={(next) => { setPlaying(next); if (next) audio.current?.play(); else audio.current?.pause(); }}
  currentTime={time}
  duration={duration}
  onSeek={(seconds) => { setTime(seconds); audio.current!.currentTime = seconds; }}
  onRemove={remove}
/>
```

- **시간은 초다.** `duration` 이 유한한 양수가 아니면 `--:-- / --:--` 이고 위치를 옮길 수 없다. 브라우저에서 갓 녹음한 파일은 길이가 `Infinity` 로 올 수 있으니 잰 길이를 넘긴다.
- **세기 값** — 0~100 으로 자르고 빈 배열이면 점 줄이다. 가장 큰 값에 맞춰 키우지 않는다. 조용한 녹음을 크게 보이려면 앱이 키워서 넘긴다. 폭이 좁으면 막대 수를 줄이고 묶인 구간의 가장 큰 값을 그린다.
- **위치 옮기기** — `onSeek` 을 주면 누르거나 끌고, ← → 는 `seekStep`(1초), Shift+방향키 · PageUp · PageDown 은 `seekLargeStep`(5초), Home · End 는 양 끝이다. 끄는 동안 이어서 불린다. 놓을 때 한 번만 받으려면 `onSeekCommit` 을 함께 쓴다. `onSeek` 을 주지 않으면 보기만 한다.
- **상태** — `status="loading" | "error"`, `disabled`. 오류에서도 빼기는 된다.
- **빼기** — `onRemove` 를 주면 버튼이 생기고 이름은 `{label} 빼기` 다. 줄이 사라진 뒤의 포커스는 앱이 녹음 버튼 같은 곳으로 옮긴다.
- **글자** — `labels` 로 `play` · `pause` · `seek` · `remove` · `loading` · `error` · `unknownTime` 을 바꾼다.
- **놓는 자리** — 부모의 폭을 채운다. 이미 면이 있는 Card · Item 안에는 `variant="plain"` 을 쓴다.
- **확인 범위** — Playwright Chromium 에서 검사했다(카탈로그 `e2e/audio-waveform.spec.ts`, 예제 `e2e/audio-waveform.spec.ts`). macOS Tauri WKWebView 와 스크린 리더가 실제로 읽는 소리는 확인하지 않았다.

#### 녹음하는 동안 — AudioWaveformRecording

같은 항목(`audio-waveform`)이 녹음 중에 쓰는 줄도 낸다. 재생 위치 선 · 재생 전후 색 · 탐색이 없다. 소리 수집 · 타이머 · 권한은 앱이 맡고, 녹음을 마치면 `AudioWaveform` 으로 바꿔 그린다.

```tsx
<AudioWaveformRecording
  label="음성 녹음"
  peaks={recentPeaks} // 0~100, 뒤가 최신
  elapsed={seconds}
  limit={90 * 60}
  // 엔진이 멈추고 이어 갈 수 있을 때만 준다. 주지 않으면 버튼이 없다.
  paused={paused}
  onPausedChange={setPaused}
/>
<Button onClick={finish}>끝내기</Button>
```

- **파형** — 폭에 들어가는 만큼 최신 값만 오른쪽에 붙여 그린다. 묶지 않으므로 막대 하나가 뜻하는 시간은 앱이 값을 넣는 간격 그대로다. 막대는 4px 에 하나라 폭 520 에 100개가 안 들어간다. 최근 값을 그만큼만 넘기면 된다. 같은 배열을 고쳐 쓰지 말고 갱신마다 새 배열을 준다. 값이 모자라면 왼쪽을 낮은 점으로 채운다.
- **시간** — `경과 / 한도` 이고 한도에서 멈춘다. `limit` 이 유한한 양수가 아니면 경과만 보인다. 한도에서 녹음을 끝내는 일은 앱이 한다.
- **읽히는 글** — 녹음 중 · 일시정지가 바뀔 때만 알린다. 시간은 찾아 읽는 글자이고 갱신마다 알리지 않는다. `labels` 로 `recording` · `paused` · `pause` · `resume` 을 바꾼다.
- **버튼 없이 `paused` 만 줄 때** — 눈에 보이는 차이가 막대 색과 멈춘 시간뿐이다. 바깥 버튼이나 글로 멈춘 것을 보인다.
- **동작 줄이기** — 컴포넌트에는 전환이나 깜빡임이 없다. 움직임은 `peaks` 를 바꾸는 빈도뿐이니 `prefers-reduced-motion` 에서는 앱이 갱신을 줄인다.

### 마크다운 편집기 표면 — MarkdownEditorSurface

`markdown-editor` 는 CodeMirror 6 을 붙일 틀(`MarkdownEditorSurface`)과 엔진 테마(`markdownEditorTheme`)를 낸다. 엔진과 문법 해석은 쓰는 쪽이 갖고, 이 항목은 CodeMirror 를 설치하지 않는다.

```tsx
const editorTheme = EditorView.theme(markdownEditorTheme); // 컴포넌트 밖에서 한 번만 만든다

const surface = useRef<HTMLDivElement>(null);
useEffect(() => {
  const view = new EditorView({
    parent: surface.current!,
    state: EditorState.create({
      doc,
      extensions: [
        editorTheme,
        EditorView.contentAttributes.of({ "aria-label": "마크다운 원문", tabindex: "0" }),
        // 문법 클래스를 붙이는 확장, 찾기, 기록 …
      ],
    }),
  });
  return () => view.destroy();
}, []);

<MarkdownEditorSurface ref={surface} />
```

- **테마** — `EditorView.theme` 에 그대로 넘긴다. 컴포넌트 밖에서 한 번만 만든다. 편집기를 붙일 때마다 만들면 엔진이 그때마다 스타일 규칙을 더하고, 편집기를 없애도 지우지 않는다. `{ dark: true }` 는 주지 않는다. 값이 토큰 변수라 밝기 · 앱 톤 · 밀도를 저절로 따라간다.
- **덮는 것** — 포커스 외곽선(틀이 대신 보인다) · 서체와 줄 높이 · 글의 여백과 캐럿 색 · 안내 글(`.cm-placeholder`) · `.cm-specialChar` · 찾은 곳 · `.cm-panels`(숨김). 선택 영역은 전역 `::selection` 이 칠한다.
  `drawSelection` 의 `.cm-cursor` · `.cm-selectionBackground`, `.cm-activeLine` · `.cm-selectionMatch`, 줄 번호, 자동 완성 창은 덮지 않는다. 쓰면 엔진의 밝은 색이 어두운 면에도 그대로 나온다.
- **문법 클래스** — `cm-md-` 뒤에 `heading` · `strong` · `emphasis` · `strikethrough` · `code` · `link` · `url` · `quote` · `rule` · `mark` · `label` · `string` · `escape` · `entity` · `comment` · `task` · `meta`.
  `mark` 는 문법 표식(`#` · `**`), `label` 은 참조 이름, `string` 은 링크 제목, `meta` 는 코드 울타리의 언어 이름으로 보고 칠했다. 한 span 에 여럿이 모이면(`syntaxHighlighting` 이 그렇게 붙인다) `mark` 가 이긴다. 장식을 따로 붙여 span 이 겹치면 안쪽 span 의 색이 이긴다.
  제목은 굵기만 바꾸고 크기는 그대로다. `cm-md-heading-1` ~ `-6` 에는 모양이 없다.
- **높이** — 틀이 부모의 높이를 채우고 안에서 스크롤한다. 부모에 높이가 없으면 글 높이만큼 자란다.
- **읽기 전용** — `EditorState.readOnly.of(true)` 와 `EditorView.editable.of(false)` 를 함께 준다. 하나만 줘도 틀의 면은 바뀌지만, Chromium 의 접근성 트리에는 읽기 전용으로 나오지 않는다. `editable` 을 끄면 엔진이 글 칸을 Tab 순서에서 빼므로 위처럼 `tabindex: "0"` 을 준다.
  브라우저의 키보드 선택(Shift+화살표, 편집기 안의 전체 선택)도 함께 없어지므로 `keymap.of(defaultKeymap)` 을 확장에 넣는다(`@codemirror/view` 와 `@codemirror/commands`). 어두운 기본 톤에서는 편집 면과 읽기 전용 면의 차이가 작다.
- **확인 범위** — Playwright Chromium 에서 검사했다(카탈로그 `e2e/markdown-editor.spec.ts`, 예제 `e2e/markdown-editor.spec.ts`). macOS Tauri WKWebView 와 한글 입력기의 조합은 확인하지 않았다.

### 떠 있는 대화 패널 — SidePanel 의 floating · headerActions · bodyLayout

`side-panel` 의 `SidePanel` 에 선택 prop 열이 있다. 열 다 주지 않으면 이전과 같은 레일이다(DOM 이 같다).

| prop | 값 | 뜻 |
|---|---|---|
| `variant` | `"rail"`(기본) · `"floating"` | 레일은 화면 가장자리에 붙는 전고 면이다. 떠 있는 변형은 오른쪽 · 바닥 · 위에서 12px(`--spacing` × 3) 물러나고, 네 변 1px 테두리(`--border`)와 컨테이너 곡률 12px(`--radius-container`)을 갖는다. 그림자는 없다 |
| `topOffset` | `"nav"`(기본) · `"none"` | `nav` 는 상단 띠(global-nav 56px) 아래부터, `none` 은 상단 띠가 없는 셸 — 화면 위에서부터. 두 변형 모두에 듣는다 |
| `headerActions` | ReactNode | 닫기 왼쪽에 놓는 아이콘 버튼 한두 개. DOM 순서도 동작 → 닫기라 Tab 이 동작에 먼저 닿는다 |
| `bodyLayout` | `"scroll"`(기본) · `"fill"` | `scroll` 은 본문 전체가 스크롤한다. `fill` 은 본문이 헤더 아래 남은 높이를 채우는 flex 열(간격 16px · 패딩 16px)이 되고, 스크롤은 자식이 맡는다 |
| `titleOverflow` | `"wrap"`(기본) · `"truncate"` | `wrap` 은 긴 제목의 줄을 바꾼다. `truncate` 는 한 줄에 두고 넘치면 말줄임한다. 줄여도 패널의 접근 가능한 이름은 전체 제목이다 |
| `spacer` | `"padded"`(기본) · `"flush"` | 흐름에서 빠진 패널의 자리를 지키는 폭(lg 이상). `padded` 는 행의 바깥에 오른쪽 패딩 24px(`p-6`)이 있다고 보고 그만큼 뺀다. `flush` 는 패널이 차지한 폭을 다 비운다. 두 변형 모두에 듣는다 |
| `resizable` | `false`(기본) · `true` | 떠 있는 변형의 왼쪽 변으로 폭, 위쪽 변으로 높이를 조절한다(lg = 850px 이상). 레일에서는 무시한다 |
| `defaultSize` | `{ width?, height? }`(px) | 처음 크기. 마운트 때 한 번만 읽는다. 없는 축은 기본 크기다 |
| `onSizeChange(size)` | 함수 | 끌기를 놓았을 때, 키로 옮겼을 때, 되돌렸을 때 부른다. 끄는 중에는 부르지 않는다. 기본 크기인 축은 값에 없다 |
| `resizeLabels` | `{ width, height }` | 손잡이의 이름(기본 "패널 폭 조절" · "패널 높이 조절") |

폭은 두 변형이 같다(320px, 2xl 이상 384px). 앱 톤에서는 떠 있는 변형만 332px 다. 흐름에서 빠진 자리를 지키는 스페이서는 떠 있는 변형에서 여백 12px 만큼 넓다.
스페이서의 기본 폭은 패널을 둔 행의 바깥에 오른쪽 패딩 24px 이 있다는 전제로 그만큼 뺀 값이다(`AppShell` 의 본문이 그렇다).
패딩 없이 꽉 차는 행에서는 옆 영역이 패널 밑으로 24px 들어가므로 `spacer="flush"` 를 준다. 그러면 옆 영역이 패널의 왼쪽 선에서 끝난다. 틈이 필요하면 행에 `gap` 을 준다.
`flush` 는 행이 화면 오른쪽 끝까지 닿을 때만 맞는다. 옆 영역에 여백을 따로 주어 피하던 곳은 `flush` 로 바꾸면서 그 여백을 지운다.

```tsx
<SidePanel
  id="chat"
  variant="floating"
  topOffset="none"
  bodyLayout="fill"
  overline="대화"
  title="대화"
  onClose={() => setOpen(false)}
  headerActions={
    <Button variant="ghost" size="icon-sm" aria-label="새 대화" onClick={startOver}>
      <SquarePenIcon aria-hidden="true" />
    </Button>
  }
>
  <ScrollArea scrollbarGutter="stable" className="min-h-0 flex-1">
    <ChatMessageList label="대화">
      {messages.map((m) => (
        <ChatMessage key={m.id} sender={m.sender} speaker={m.speaker}>{m.text}</ChatMessage>
      ))}
    </ChatMessageList>
  </ScrollArea>
  <ChatComposer label="메시지 입력" value={text} onValueChange={setText} onSubmit={send} />
</SidePanel>
```

- **머리 동작의 이름** — 아이콘만 있는 버튼이므로 버튼마다 `aria-label` 을 준다. ReactNode 자리라 컴포넌트가 강제하지 않는다. 닫기의 이름은 그대로 `closeLabel` 이다.
- **메뉴 버튼 제목** — `title` 은 글이나 요소를 받는다. 버튼을 넣을 때는 `titleOverflow="truncate"` 를 쓰고, 버튼 안의 글을 `truncate` 로 감싼다. `wrap` 에 긴 버튼을 넣으면 머리 동작을 덮는다.

  ```tsx
  <SidePanel
    id="chat"
    titleOverflow="truncate"
    title={
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
          <span className="truncate">{threadTitle}</span>
          <ChevronDownIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent>…</DropdownMenuContent>
      </DropdownMenu>
    }
  />
  ```

  제목 버튼에 다른 뜻의 `aria-label` 을 주지 않는다 — 버튼의 이름이 곧 패널의 이름이 된다.
  제목 버튼을 음수 여백으로 당기지 않는다 — 4px 를 넘으면 배경과 포커스 표시가 잘린다. 버튼의 글은 안쪽 여백만큼 들여 보인다.
- **채움 본문** — 스크롤할 자식에 `min-h-0 flex-1` 을 준다(위 예의 `ScrollArea`). 나머지 자식은 자기 높이로 바닥 패딩 위에 붙는다.
  `scrollbarGutter="stable"` 은 스크롤 막대가 내용 오른쪽을 덮지 않게 자리를 비우는 값이다. 내용에 따로 준 오른쪽 여백이 있으면 지운다.
  높이가 정해진 패널(lg 이상의 고정 배치)에서만 채운다. lg(850px) 미만에서는 두 변형 모두 흐름 안에 전폭으로 내려오고 높이가 내용만큼이다 — 그때 높이가 필요하면 `className` 으로 준다.
- **크기 조절** — `resizable` 을 주면 패널이 오른쪽 아래에 붙은 채로 커진다. 기억하는 것은 앱이 한다.

  ```tsx
  <SidePanel id="chat" variant="floating" resizable defaultSize={saved} onSizeChange={save} title="대화">…</SidePanel>
  ```

  최소는 폭 320px(2xl 이상 384px, 앱 톤 332px) · 높이 360px, 최대는 창 폭의 2/3 과 창 높이에서 띠와 위아래 여백(12px, 앱 톤 16px)을 뺀 값이다. 창이 줄면 그 안으로 줄고 다시 커지면 돌아온다. 창이 최소 높이보다 낮으면 창에 맞춘다.
  변을 두 번 누르거나 손잡이에서 Enter 를 누르면 그 축이 컴포넌트의 기본 크기로 돌아간다(`defaultSize` 가 아니다). 키보드는 화살표로 16px 씩, Home · End 로 최소 · 최대다.
  마우스나 터치로 변을 누르거나 끌어도 포커스는 있던 곳에 남는다 — 입력 칸에서 쓰다가 크기를 바꾸고 이어 쓸 수 있다. 손잡이에는 Tab 으로 간다.
  `resizable` 과 함께 폭 · 높이 · 위치를 `className` 으로 주지 않는다 — 준 클래스가 이겨 손잡이가 듣지 않는다.
- **다루지 않는 것** — 60px 상단 띠(`GlobalNav layout="docs"`) 아래 위치, 그림자 · 여백을 고르는 prop, 본문을 덮는 패널. 닫은 뒤 포커스 되돌리기와 기록을 맨 아래로 따라가는 스크롤은 앱이 맡는다.
- 동작 표본은 `/design#interaction-states` 에 있다.
- **확인 범위** — Playwright Chromium 에서 떠 있는 변형의 위치(띠 없음 · 띠 자리 · 레일 전환) · 네 변 테두리 · 곡률 · 그림자 없음 · 둥근 모서리 밖이 패널이 아님 ·
  스페이서 폭 · 머리 동작의 순서 · 간격 · Tab 순서 · 채움 본문에서 기록만 스크롤하고 입력기가 바닥에 남음 · 800px 폭의 흐름 배치 ·
  `spacer="flush"` 에서 옆 영역과 패널이 맞닿음(두 변형 · 1280px · 1000px · 기본과 compact 밀도) · axe 를 검사했다
  (예제 `e2e/side-panel.spec.ts`, 카탈로그 `e2e/interaction-states.spec.ts`).
  macOS Tauri WKWebView 에서는 손으로 확인하지 않았다(둥근 모서리 잘라 내기 · 채움 본문의 높이 포함). compact 밀도 안의 여백 · 높이, 스크린 리더가 머리 동작의 이름과 순서를 실제로 읽는지도 확인하지 않았다.

### 붙여넣기 전용 비밀 입력 — SecretInput

`secret-input` 은 붙여넣기로만 값을 받는 가려진 한 줄 입력 `SecretInput` 을 낸다. 라벨 · 입력 · 안내 · 상태 줄 · 오류 · 낭독 영역이 한 묶음이다.
값은 비제어다. 값은 DOM 입력 요소의 `value` 에만 있고, 읽는 길은 핸들의 `take()` 하나다. 의존은 `field` 뿐이다(Base UI `Input` 을 거치지 않는다).

- **어디에 쓰나** — 기계가 낸 긴 키 · 토큰(API 키, 접속 토큰)을 한 번 받아 넘길 때.
  **쓰지 않는 곳** — 사람이 외워 치는 비밀번호(타자를 막는다), 여러 줄 비밀(PEM 키 등 — 한 줄 입력이라 줄바꿈이 사라진다).

| prop | 뜻 |
|---|---|
| `label` | 보이는 라벨(필수). 입력의 이름이다 |
| `notice` | 늘 보이는 안내. 없으면 "붙여넣기로만 넣을 수 있습니다. 값은 보관하지 않고, 제출하면 이 칸에서 지웁니다." 글자는 바꿀 수 있고 없앨 수는 없다 |
| `error` | 있으면 칸 아래 오류 문장(`role="alert"`)을 그리고 입력을 `aria-invalid` 로 한다. 문장과 지우는 때는 앱이 정한다 |
| `disabled` | 입력을 네이티브 `disabled` 로 한다. 값은 건드리지 않는다 |
| `placeholder` | 입력의 자리 글자 |
| `onFilledChange(filled)` | 빈 ↔ 채움이 바뀔 때. 값이 아니라 참 · 거짓만 넘긴다 |
| `labels` | 글자 바꾸기(`filled` · `lengthUnit` · `blocked` · `pasteEmpty` · `cleared`) |
| `id` · `className` | 입력 요소의 id(없으면 자동) · 뿌리 요소의 클래스 |
| `ref` | 명령형 핸들(아래). 입력 요소가 아니다 |

`value` · `defaultValue` · `onChange` · `name` 은 없다. 입력 요소에 다른 prop 을 펼치지 않는다. `name` 이 없으므로 폼 제출 · `new FormData(form)` 에 값이 실리지 않는다.

| 핸들 | 하는 일 |
|---|---|
| `take()` | 지금 값을 돌려주고 같은 호출 안에서 칸을 비운다. 두 번째 `take()` 는 `""` 다 |
| `clear()` | 값을 버리고 칸을 비운다 |
| `focus()` | 입력에 포커스를 준다(실패 뒤 다시 붙여넣게 할 때) |

```tsx
const secretRef = useRef<SecretInputHandle>(null);
const [filled, setFilled] = useState(false);
const [error, setError] = useState<string>();

<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent>
    <DialogTitle>API 키 연결</DialogTitle>
    <form onSubmit={async (event) => {
      event.preventDefault();
      // 받은 값을 useState 에 넣지 않는다 — 곧바로 보내고 버린다.
      const ok = await connect(secretRef.current?.take().trim() ?? "");
      if (ok) return setOpen(false);
      setError("키가 맞지 않습니다. 다시 붙여넣어 주세요.");
      secretRef.current?.focus();
    }}>
      <SecretInput ref={secretRef} label="API 키" error={error}
        onFilledChange={(next) => { setFilled(next); if (next) setError(undefined); }} />
      <Button type="submit" disabled={!filled}>연결</Button>
      <Button type="button" variant="outline" onClick={() => { secretRef.current?.clear(); setOpen(false); }}>취소</Button>
    </form>
  </DialogContent>
</Dialog>
```

- **입력 규칙** — 값이 바뀌는 길은 컴포넌트 코드 둘뿐이다: 붙여넣기가 통째로 넣고, 지우기가 통째로 비운다.

  | 들어온 것 | 하는 일 |
  |---|---|
  | 붙여넣기(`paste` 이벤트 — Cmd/Ctrl+V · 문맥 메뉴 · 편집 메뉴) | 클립보드의 글자(`text/plain`)로 값을 **통째로 바꾼다**(캐럿 자리에 끼우지 않는다). 다듬지 않는다. 줄바꿈은 브라우저가 지운다 |
  | 글자가 없는 붙여넣기(그림 등, 줄바꿈뿐인 글자) | 값을 건드리지 않고 "붙여넣을 글자가 없습니다." |
  | 지우기 키(`beforeinput` 의 `delete…` — Backspace · Delete · 잘라내기 …) | **Backspace 한 번에 값 전체를 비운다**(가려진 값의 일부만 지운 깨진 키를 남기지 않는다). "지웠습니다" 를 낭독한다 |
  | Enter(`insertLineBreak` · `insertParagraph`) | 막지 않는다 — 폼의 Enter 제출이 된다 |
  | 그 밖 전부(타자 · 끌어다 놓기 · 자동 고침 · 되돌리기 · 모르는 `inputType`) | 막고 "직접 입력할 수 없습니다. 붙여넣어 주세요." 를 상태 줄에 보이고 한 번 낭독한다. 안내가 떠 있는 동안 다시 막혀도 낭독하지 않는다 |
  | 막지 못한 입력(조합 글자 · 스크립트가 넣고 `input` 을 낸 값) | `input` · `compositionend` 에서 값을 비우고 같은 안내를 낸다 |

  `keydown` 은 건드리지 않는다(Tab · 방향키 · Cmd/Ctrl+A · Escape 는 브라우저 기본 그대로). 리스너는 전부 네이티브(`addEventListener`)다.
  자동 완성 속성은 `autocomplete="off"` · `autocorrect="off"` · `autocapitalize="none"` · `spellcheck="false"` 다.
- **상태 줄 · 낭독** — 상태 줄(보인다)은 빈 칸이면 빈 줄, 채워지면 `붙여넣음 · 16자`, 안내가 있으면 안내다. 안내는 붙여넣기 · 비우기 · `take()` · `clear()` · 칸을 떠날 때(blur) 내려간다.
  낭독은 칸 옆 보이지 않는 `role="status"` 한 곳이다. 앱이 부른 `take()` · `clear()` 는 낭독하지 않는다. 입력의 `aria-describedby` 는 오류(있을 때) → 안내 → 상태 줄 순서다.
- **네 경우의 비우기**

  | 경우 | 누가 | 어떻게 |
  |---|---|---|
  | 제출 | 앱이 `take()` 를 부른다 | 값을 받고 칸이 빈다 |
  | 실패 | (제출 때 이미 비었다) 앱이 `error` 를 준다 | 빈 칸 + 오류 문장. 사용자가 다시 붙여넣는다 |
  | 취소 | 앱이 `clear()` 를 부른다. 또는 컴포넌트를 뗀다 | 칸이 빈다 |
  | 닫힘 | 컴포넌트가 떼어질 때 스스로 `value` 를 비운다 | `Dialog` 는 닫히면 내용을 떼므로 따로 할 일이 없다. `keepMounted` 대화상자는 앱이 `onOpenChange(false)` 에서 `clear()` 를 부른다 |

  `key` 를 바꿔 다시 붙여도 떼어짐이라 비워진다.
- **하는 것**
  - 값을 React 상태 · prop · ref 변수 · DOM 속성 · 문서의 글자에 두지 않는다. React 상태에 두는 것은 길이(숫자) · 안내 종류 · 낭독 문장뿐이다.
  - `paste` 처리기 안에서 클립보드 글자는 지역 변수 하나를 거쳐 `input.value` 로 간다. 처리기가 끝나면 컴포넌트가 잡고 있는 참조가 없다.
  - `console` · 이벤트 콜백 · `data-*` 로 값을 내보내지 않는다. 값이 나가는 곳은 `take()` 의 반환값 하나다.
  - `take()` · `clear()` · 떼어짐 · 지우기 키 · 막지 못한 입력에서 `input.value` 를 `""` 로 한다.
  - 가림을 푸는 버튼(보기 전환)을 두지 않는다. 붙여넣은 것이 맞는지는 글자 수로 가늠한다.
- **못 하는 것**
  - `take()` 가 돌려준 문자열은 앱의 것이다. JS 문자열은 지울 수 없고 언제 수거되는지 알 수 없다. 앱이 그것을 상태에 넣으면 이 컴포넌트가 막지 못한다.
  - 칸에 값이 있는 동안에는 페이지의 어떤 스크립트든 `input.value` 를 읽을 수 있다(확장 프로그램 포함).
  - 클립보드에는 값이 그대로 남는다. 컴포넌트는 클립보드를 비우지 않는다.
  - 브라우저 · 운영체제 안쪽(메모리, 클립보드 기록 앱, 비밀번호 관리자의 저장 제안, 화면 녹화)은 손댈 수 없다.
  - `Dialog` 가 닫히는 애니메이션 동안에는 아직 떼어지지 않았다 — 그동안 값이 DOM 에 있다.
  - 떼어진 노드의 `value` 를 `""` 로 하는 것은 DOM 에서 값을 떼는 일이지 메모리를 지우는 일이 아니다.
- **앱이 지킬 것**
  - 받은 값을 상태 · 로그 · 저장소에 두지 않는다. 안내 문장의 "보관하지 않고" 는 이 칸이 보관하지 않는다는 뜻이다 — 앱이 받은 값을 보관하면 그 문장은 거짓이 된다.
  - 필요하면 받은 뒤 앞뒤 공백을 다듬는다(컴포넌트는 다듬지 않는다. 끝에 공백이 붙은 채 복사한 키는 그대로 들어가고, 글자 수만 단서다).
  - `keepMounted` 대화상자는 닫힐 때 `clear()` 를 부른다. 폼을 비울 때는 `form.reset()` 대신 `clear()` 를 부른다.
  - Base UI `Field.Root` · `Form` 으로 감쌀 필요가 없다.
- **하지 않는 것** — 값의 다른 길(`value` · `defaultValue` · `onChange` · `name` · FormData · 입력 요소 ref), 가림 풀기 · 끝 네 자리 보이기 · 복사 버튼,
  직접 입력 허용 모드 · 한 글자씩 지우기 · 캐럿 자리에 끼우기, 컴포넌트 안의 지우기 · 붙여넣기 버튼, 값 다듬기 · 형식 검사 · 길이 제한, 여러 줄 비밀,
  실제 제출 · 연결 확인 · 저장, 시간이 지나면 비우기 · 클립보드 비우기, 비밀번호 관리자 전용 속성, `form.reset()` 따라가기, 낭독을 끄는 prop.
- **알려진 한계**
  - 붙여넣기만 받으므로 값을 보고 치는 사람, 음성으로 받아쓰는 사람은 쓸 수 없다. 기계가 낸 키 · 토큰용이다.
  - 지우기 키는 한 번에 값 전체를 비운다. 처음 쓰는 사람에게는 뜻밖일 수 있어 상태 줄과 낭독("지웠습니다")이 알린다.
  - 비밀번호 관리자가 채운 값도 `input` 이벤트가 오면 지워진다. `autocomplete="off"` 를 브라우저가 따르지 않을 수 있고, `input` 이벤트 없이 채우는 경우는 막지 못한다
    (그때 상태 줄은 빈 칸으로 남고 `take()` 는 그 값을 돌려준다). 저장 제안이 뜨는 것도 막지 못한다.
  - `form.reset()` 으로 값이 지워지면 이벤트가 없어 상태 줄과 `onFilledChange` 가 따라가지 않는다(`take()` 는 `""` 를 돌려준다).
  - 입력의 클래스는 `Input` 의 것을 옮겨 적었다. `Input` 이 바뀌면 이 칸만 옛 모양으로 남을 수 있다(예제의 "모양" 검사가 여섯 속성을 견준다).
  - 동작 표본은 `/design#interaction-states` 에 있다.
- **확인 범위** — Playwright Chromium 에서 타자 막기와 한 번 낭독 · 실제 붙여넣기(클립보드 권한 + Cmd/Ctrl+V)와 통째로 바꾸기 · 줄바꿈 제거 · 글자 없는 붙여넣기 ·
  Backspace · Delete 의 전체 비우기 · Enter 제출 · `take()` 한 번 · 실패 뒤 오류 연결과 포커스 · `clear()` · 대화상자가 닫힐 때 떼어진 노드의 값 · 잠금 · Tab 으로 닿기 · 모양 토큰 · axe 를 검사했다
  (예제 `e2e/secret-input.spec.ts`, 카탈로그 `e2e/interaction-states.spec.ts`).
  끌어다 놓기 · 자동 고침 · 되돌리기는 합성 `beforeinput` · `drop` 이벤트로, 조합 글자는 CDP 로 만든 조합으로만 확인했다.
  "보관하지 않음" 은 문서의 HTML · 콘솔 메시지와, 컴포넌트와 그 조상의 React 상태 · prop 에 값이 없음을 검사한다(형제 가지는 보지 않는다. React 내부 구조 `__reactFiber$` 에 기댄다).
  macOS Tauri WKWebView 는 아직 확인하지 않았다(`beforeinput` · `paste` · 한글 입력기 · Return 제출 포함). 스크린 리더가 낭독 영역과 설명을 실제로 읽는지,
  비밀번호 관리자 · 확장 프로그램과의 동작, 실제 끌어다 놓기 · 받아쓰기는 확인하지 않았다.

### Google 로그인 버튼 — GoogleSignInButton

`google-sign-in-button` 은 사용자가 Google 로그인을 고르는 자리의 버튼 `GoogleSignInButton` 을 낸다(design.md 적용 차이 19).
`Button` 의 `variant="google"` · `size="google"` 을 고정하고 문구를 고르는 얇은 컴포넌트다. 의존은 `button` 뿐이다.
버튼만 그린다 — 실제 로그인(OAuth · Google Identity Services · One Tap · 팝업 · 리디렉션)은 앱이 `onClick` 에서 한다.

```tsx
const [pending, setPending] = useState(false);

<div className="flex flex-col gap-3">
  <GoogleSignInButton loading={pending} onClick={async () => {
    setPending(true);
    try { await signInWithGoogle(); } finally { setPending(false); }
  }} />
  {/* 다른 수단은 같은 높이(40px)로 둔다 */}
  <Button variant="outline" size="lg">이메일로 로그인</Button>
</div>
```

| prop | 뜻 |
|---|---|
| `action` | `"signin"`(기본) · `"signup"` · `"continue"`. 문구 `Google 계정으로 로그인` · `Google 계정으로 가입` · `Google 계정으로 계속하기` 를 고른다 |
| `labels` | 문구 바꾸기(`signin` · `signup` · `continue`). 빈 글자 · 공백뿐인 글자는 기본 문구를 쓴다 |
| `loading` | 처리 중. `Button` 의 계약 그대로다(포커스 유지 · 다시 실행 안 됨 · `aria-busy`). 넘기지 않아도 `false` 로 넘긴다 |
| `loadingLabel` | 처리 중 설명(기본 `처리 중`) |
| `disabled` | 네이티브 비활성 |
| `className` | 배치용(`w-full` 등). 모양을 덮어쓰지 않는다 |
| `onClick` · `type` · `aria-*` | `Button` 의 것 그대로 |

`children` · `variant` · `size` · `render` · `nativeButton` 은 받지 않는다.

- **Google 지침과의 관계** — 지침(https://developers.google.com/identity/branding-guidelines, 2026-12-20 확인)과 내려받기 묶음 `signin-assets.zip`(sha256 `ba884069e12093b06bcfd776915081254a7c95094b80d50be2c5dc6bac1c1da1`)에서 값을 가져왔다.

  | 갈래 | 항목 | 이 버튼 |
  |---|---|---|
  | 지침의 값을 쓴다 | 색(Light 테마) | 면 `#FFFFFF` · 안쪽 1px 테두리 `#747775` · 글자 `#1F1F1F` |
  | | 로고 | 묶음의 표준 색 "G" 를 색 · 도형 · 필터를 바꾸지 않고 싣는다(아이콘 전용 Light SVG 에서 버튼 면 · 테두리 path 두 줄만 지우고 viewBox 를 로고 상자로 바꿨다. 단위 테스트가 바이트의 SHA-256 을 지킨다) |
  | | 여백 · 크기 | 로고 20px · 로고 왼쪽 12px · 로고와 글자 사이 10px · 글자 오른쪽 12px · 높이 40px(밀도 배율로 줄이지 않는다) |
  | | 문구 | 권장 문구 셋(Sign in · Sign up · Continue with Google)을 한국어로 옮겼다. Google 이 직접 그리는 버튼의 한국어 문구와 같은지는 확인하지 못했다 |
  | 지침과 다르게 둔다 | 서체 | Google Sans Medium 이 아니라 앱 서체(14px/20px/500). 크기 · 굵기는 같다 |
  | | 곡률 | `control` 8px(묶음은 4px, 지침 페이지는 값을 정하지 않는다). 옆 버튼과 맞춘다 |
  | 지침에 없어 이 시스템이 정했다 | hover · 눌림 | 면만 `#F2F2F2`(지침의 Neutral 테마 면) |
  | | 포커스 | 2px 파랑 outline + 2px 간격(적용 차이 13) |
  | | 비활성 | `#F2F2F2` 면 · 테두리 없음 · `mute` 글자. 로고는 흐리게 하거나 단색으로 바꾸지 않는다. opacity 를 쓰지 않는다 |
  | | 처리 중 | 색은 기본 그대로 · 로고 남음 · 문구 자리에 스피너(적용 차이 14) |
  | | 강제 색상 모드 | `forced-color-adjust: none` 으로 브랜드 색을 유지하고 포커스만 시스템 `Highlight` 로 그린다(Chromium 에뮬레이션에서 로고가 깨져서 골랐다) |

  비활성에서 로고가 선명해서 눌러도 될 것 같은 인상이 남을 수 있다. 알고 고른 것이다.
- **화면이 지킬 것**
  - 문구를 "Google" 하나로 바꾸지 않는다(`labels` 로 바꿀 때도). 코드는 막지 않는다.
  - 다른 외부 로그인 수단보다 작거나 덜 눈에 띄게 두지 않는다. 옆의 다른 수단은 `Button size="lg"`(40px)로 맞춘다 — 지침은 다른 수단과 적어도 같은 비중(비슷한 크기 · 무게)을 요구한다.
  - `Button` 에 `variant="google"` 을 직접 주지 않는다(타입으로는 열려 있다). size 를 함께 고정해야 글자가 로고를 덮지 않는다. `ButtonLink variant="google"` 도 쓰지 않는다.
  - 버튼 위에 다른 배경 · 그림자 · 필터를 입히지 않는다.
- **설치** — 로고와 색은 `globals.css`(`brand-google-*` 토큰 넷 · `@utility ui-google-mark`)에 있다. **`theme`(또는 `theme-static`)을 함께 갱신한다.**
  컴포넌트만 받고 테마를 갱신하지 않으면 로고 · 브랜드 색 없는 버튼이 된다.
  로고는 CSS 의 `data:` 주소다. CSP 를 쓰는 앱은 `img-src` 에 `data:` 가 있어야 로고가 보인다.
- **하지 않는 것** — Dark · Neutral 테마, pill, 아이콘 전용(square · circle), 다른 높이, 링크 꼴(`render` · `ButtonLink`), 실제 로그인, 로고만 내는 컴포넌트, Google Sans 서체.
- **상표** — Google 과 Google 로고는 Google LLC 의 상표다. 로고 자산은 Google 의 브랜드 지침에 따라 쓰며 이 저장소의 MIT 라이선스 대상이 아니다. 지침은 바뀔 수 있다 — 2026-12-20 에 확인한 값이다.
- **확인 범위** — Playwright Chromium 에서 색(면 · 테두리 · 글자) · 로고 바이트의 SHA-256 과 canvas 다섯 점의 색 · 치수(로고 크기와 자리, 글자 앞뒤 여백, 높이, 곡률, 글자) ·
  이름(문구 · 로고가 접근성 트리에 없음) · 옆 버튼과의 높이 · hover · 눌림 · Tab · Enter · Space · 포커스 표시 · 처리 중(자리 · 포커스 · 이름 · 로고 유지, 다시 실행 안 됨) ·
  비활성(면 · 테두리 · 글자 · 로고 그대로 · Tab 이 건너뜀) · 강제 색상 에뮬레이션의 계산 값 · axe 를 검사했다
  (예제 `e2e/google-sign-in-button.spec.ts`, 카탈로그 `e2e/interaction-states.spec.ts`). 동작 표본은 `/design#interaction-states` 에 있다.
  로고는 바이트의 해시와 canvas 다섯 점의 색으로만 본다. 비활성 버튼에 `filter` 가 없다는 것은 예제 검사가 계산 값으로 본다.
  카탈로그 기준 이미지는 1% 허용 폭이라 로고만 회색으로 바뀐 변이를 잡지 못했다(시험해 봤다). 강제 색상 모드에서 로고 안쪽이 그려지는지는 계산 값으로 보지 못한다.
  **macOS Tauri WKWebView 는 아직 확인하지 않았다** — 로고 자산이 `foreignObject` 안의 `conic-gradient` 에 기대므로 WKWebView 에서 로고가 그려지는지가 가장 큰 미확인 위험이다.
  Windows 고대비 모드 실기, 스크린 리더의 실제 낭독은 확인하지 않았다.

### 그림을 눌러 고르기 — ThumbnailButton

`thumbnail-button` 은 그림 면 전체가 버튼 하나인 썸네일 `ThumbnailButton` 을 낸다. 보관함에서 그림을 눌러 추가하거나, 여러 컷 가운데 하나를 고르는 자리에 쓴다.
`selected` 를 넘기면 `aria-pressed` 가 붙는 선택 버튼이고, 넘기지 않으면 그냥 동작 버튼이다. 무엇이 골라졌는지는 호출부가 쥔다.

```tsx
{/* 동작 — 누르면 추가한다 */}
<ThumbnailButton
  label="바닷가 등대 추가, 영상 15초"
  badge="0:15"
  caption="바닷가 등대"
  media={<video src="/lighthouse.webm" muted playsInline preload="metadata" />}
  onClick={add}
/>

{/* 선택 — 여럿이면 role="group" 으로 감싼다 */}
<div role="group" aria-label="컷 고르기" className="grid grid-cols-3 gap-3">
  {cuts.map((cut) => (
    <ThumbnailButton
      key={cut.id}
      label={`컷 ${cut.number}, ${cut.name}`}
      badge={cut.number}
      caption={cut.name}
      selected={cut.id === current}
      onClick={() => setCurrent(cut.id)}
      media={<Image src={cut.src} alt="" width={504} height={336} />}
    />
  ))}
</div>
```

| prop | 뜻 |
|---|---|
| `label` | 접근 가능한 이름 전체. 필수 |
| `media` | 그림 하나 — `next/image` · `<img>` · `controls` 없는 `<video>`. 필수. 그림의 `alt` 는 `""` 로 둔다 |
| `ratio` | 그림 면의 가로 ÷ 세로(양수). 기본 `3 / 2` |
| `badge` | 왼쪽 위의 짧은 표시(번호 · 재생 시간) |
| `caption` | 그림 아래의 이름. 한 줄이고 넘치면 말줄임 |
| `selected` | 넘기면 선택 버튼(`aria-pressed`), 넘기지 않으면 동작 버튼 |
| `className` | 배치용(폭 등). 모양을 덮어쓰지 않는다 |
| `onClick` · `disabled` 등 | 네이티브 `<button>` 의 것 그대로. `type` 은 `button` 고정이고 `children` · `aria-label` · `aria-labelledby` · `aria-pressed` 는 받지 않는다 |

- `label` 에 이름과 표시의 뜻을 모두 담는다. 안쪽 글자와 그림의 `alt` 는 따로 읽히지 않아, 빠뜨린 뜻은 전해지지 않는다.
- 그림은 비율에 맞춰 가운데를 남기고 잘린다. 자르지 않으려면 `ratio` 를 그림의 비율로 준다.
- `next/image` 는 `width` · `height` 와 `fill` 둘 다 된다. `fill` 이면 `sizes` 를 준다. `blob:` 주소는 `unoptimized` 를 준다.
- 스크롤 영역 안에서는 포커스 표시가 잘리지 않게 바깥에 `p-1` 을 둔다.
- `badge` 와 선택을 함께 쓰면 폭을 96px 이상으로 둔다. 64px 에서는 표시 글자가 사라진다.

### 데스크톱 창 상단 띠 — WindowTitlebar

`window-titlebar` 는 기본 제목 표시줄을 숨긴 Tauri 창의 위쪽 띠 `WindowTitlebar` 를 낸다. 왼쪽 80px 에 macOS 창 버튼 자리를 비우고, 띠의 빈 곳과 글자를 끌면 창이 움직인다. 안에 둔 버튼과 링크는 그대로 눌린다.
창 버튼은 OS 가 그린다. `SidebarHeader` 안과 본문 위 양쪽에 놓을 수 있다.

**Tauri 2.11 이상**이 필요하다(자식까지 끌리는 `data-tauri-drag-region="deep"` 이 2.11.0 부터 있다). 창 설정과 권한은 앱이 넣는다.

```jsonc
// src-tauri/tauri.conf.json — app.windows 의 창
{ "titleBarStyle": "Overlay", "hiddenTitle": true }

// src-tauri/capabilities/default.json — core:default 에는 끌기 권한이 없다
{ "permissions": ["core:default", "core:window:allow-start-dragging"] }
```

사이드바와 함께 쓸 때는 접힘을 `controlsInset` 에 잇는다. 띠가 스크롤에 밀려나지 않게 본문만 스크롤한다.

```tsx
function Body() {
  const { open, isMobile } = useSidebar();
  const covered = isMobile || !open; // 본문이 창 왼쪽 위에 닿는다
  return (
    <SidebarInset className="min-w-0 overflow-hidden">
      <WindowTitlebar controlsInset={desktop && covered}>
        {covered ? <SidebarTrigger size="icon-xs" /> : null}
        <span className="min-w-0 truncate">문서 제목</span>
      </WindowTitlebar>
      <div className="min-h-0 flex-1 overflow-auto">…</div>
    </SidebarInset>
  );
}

<SidebarProvider className="h-svh">
  <Sidebar>
    <SidebarHeader>
      <WindowTitlebar controlsInset={desktop}>
        <SidebarTrigger size="icon-xs" className="ml-auto" />
      </WindowTitlebar>
    </SidebarHeader>
  </Sidebar>
  <Body />
</SidebarProvider>
```

| prop | 뜻 |
|---|---|
| `controlsInset` | 왼쪽에 창 버튼 자리를 비운다. 기본 `true`. `false` 면 8px 만 둔다 |
| `className` | 배치용. 모양을 덮어쓰지 않는다 |
| 그 밖 | 네이티브 `<div>` 의 것 그대로. `data-tauri-drag-region` 은 `deep` 고정이다 |

- `desktop` 은 앱이 정한다 — macOS 의 Tauri 창이고 전체 화면이 아닐 때 `true` 다. 전체 화면 여부는 `getCurrentWindow().isFullscreen()` 을 처음과 `onResized` 때 읽는다(이 방법은 실제 창에서 확인하지 않았다). 구분하지 않으면 전체 화면에서 왼쪽 80px 이 빈 채로 남는다.
- 오른쪽 사이드바의 머리에는 `controlsInset={false}` 를 준다.
- 안에는 24px 버튼(`size="icon-xs"`)을 쓴다. 띠 높이가 32px 이라 더 크면 포커스 표시가 띠를 벗어난다.
- `onClick` 만 단 `div` 는 누르면 창이 끌린다. 네이티브 버튼을 쓰거나 `data-tauri-drag-region="false"` 로 감싼다. 비활성 버튼 위에서도 창이 끌린다.
- 띠를 두 번 누르면 창이 최대화되고, 다시 두 번 누르면 되돌아온다. macOS 시스템 설정의 "제목 막대를 두 번 클릭" 값은 따르지 않는다.
- `trafficLightPosition` 은 주지 않는 것을 권한다. macOS 27 에서 잰 창 버튼은 가로 9–69px 이고, SDK 26 · 27 로 빌드한 앱에서는 가운데가 띠의 가운데(16px)와 맞는다.
  준다면 `x` 는 14 이하로 둔다. `y` 는 앱을 빌드한 SDK 에 따라 다르게 듣는다 — 버튼의 가운데가 SDK 26 · 27 에서는 `y − 2`, SDK 15 에서는 `y + 2` 다.
- `collapsible="icon"` 으로 접은 사이드바에서는 머리 띠의 자식이 숨는다. 다시 펼치는 버튼은 본문 띠에 둔다.
- `GlobalNav` 와 함께라면 띠를 그 위에 두고 아래만 스크롤한다. `AppShell` 의 사이드바와 `SidePanel topOffset="nav"` 는 56px 에 묶여 있어 32px 어긋나므로 띠와 함께 쓰지 않는다. `SidePanel` 은 `Sidebar` 구성에서 `topOffset="none"` 으로 쓴다.
- 확인한 것 — Playwright Chromium 에서 자리 · 높이 · 사이드바를 접고 펼치는 동안의 위치 · 버튼 누름 · 포커스 표시 · axe.
  **실제 Tauri 창에서의 끌기와 두 번 누르기, 전체 화면, 비활성 창, macOS 26 이하, Windows · Linux 는 확인하지 않았다.**

### 한 상자에서 하나 고르기 — RadioList

`radio-list` 는 한 상자 안에 행을 쌓고 그중 하나를 고르는 `RadioList` 를 낸다. 연결할 AI 나 실행 위치처럼, 제목과 설명이 있는 선택지 몇 개 가운데 하나를 고르는 자리에 쓴다.
행 전체가 네이티브 라디오다. 여럿을 고르면 `CheckboxList`, 떨어진 카드로 고르면 `RadioCard` · `ChoiceCard` 를 쓴다.

```tsx
{/* 제어 — 고른 값을 호출부가 쥔다 */}
<RadioList
  legend="대화에 쓸 AI"
  name="ai"
  value={ai}
  onValueChange={setAi}
  options={[
    { value: "claude", title: "Claude", description: "구독 계정으로 연결해 씁니다", icon: <BotIcon /> },
    { value: "team", title: "팀 계정", disabled: !approved, disabledReason: "관리자 승인이 있어야 고를 수 있습니다" },
  ]}
/>

{/* 비제어 — 서버 컴포넌트의 폼. 자바스크립트 없이도 run=cloud 로 제출된다 */}
<form action={save}>
  <h2 id="run-title">실행 위치</h2>
  <RadioList
    aria-labelledby="run-title"
    name="run"
    defaultValue="device"
    required
    options={[
      { value: "device", title: "이 기기" },
      { value: "cloud", title: "클라우드" },
    ]}
  />
  <Button type="submit">저장</Button>
</form>
```

| prop | 뜻 |
|---|---|
| `name` | 제출되는 이름. 필수. 같은 폼의 다른 라디오 묶음과 겹치지 않게 준다 |
| `options` | 선택지 배열. 필수 |
| `legend` · `aria-label` · `aria-labelledby` | 그룹 이름. 셋 중 하나만, 반드시 준다. `legend` 는 상자 위에 보인다 |
| `value` · `onValueChange` | 제어 모드의 현재 값과 바뀔 때 부르는 함수 |
| `defaultValue` | 비제어 모드의 초기값 |
| `required` · `form` | 네이티브 라디오의 것 그대로 |
| `className` | 배치용(폭 등). 모양을 덮어쓰지 않는다 |

| 선택지(`RadioListOption`) | 뜻 |
|---|---|
| `value` | 제출되는 값. 필수. 목록 안에서 겹치지 않게 준다 |
| `title` | 제목이자 라디오의 접근 가능한 이름. 문자열. 필수 |
| `description` | 제목 아래 설명. 라디오의 설명으로 읽힌다 |
| `icon` | 왼쪽 장식 아이콘. 읽히지 않는다 |
| `disabled` | 그 행만 고를 수 없게 한다 |
| `disabledReason` | `disabled` 일 때 `description` 대신 보이는 이유 |

- `value` 를 주면 `onValueChange` 도 준다. 없으면 눌러도 바뀌지 않는다.
- `description` · `disabledReason` 안에 링크나 버튼을 넣지 않는다. 라디오가 행을 덮고 있어 눌리지 않는다.
- 비제어 모드에서 `defaultValue` 를 나중에 바꿔도 고른 값은 따라가지 않는다.
- 그룹 전체 비활성, 오류 표시, 가로 배치는 없다.
- 확인한 것 — Playwright Chromium 에서 행 누름 · 방향키 · Enter 제출 · 자바스크립트 없는 제출 · 포커스 표시 · 어두운 범위 · 강제 색상 · 320px 폭 · axe.
  **Tauri WKWebView 와 스크린 리더가 실제로 읽는 소리는 확인하지 않았다.**

### 단계 수가 보이는 진행 막대 — ProgressSteps

`progress` 는 이어진 막대 `Progress` 와 단계 수만큼 나뉜 막대 `ProgressSteps` 를 함께 낸다. 온보딩처럼 두세 단계에서 여덟 단계쯤까지인 흐름에서 지금 몇 번째인지 보일 때 `ProgressSteps` 를 쓴다.
백분율처럼 이어진 값은 `Progress`, 단계마다 이름이 있으면 `NumberedSteps` 를 쓴다. 여덟 단계보다 많으면 글자만 둔다.
`NumberedSteps` 는 번호 · 이름 · 설명을 세로로 적고 현재 단계를 따로 나타내지 않는다. 이름마다 상태를 붙여야 하면 `Item` 에 상태 `Badge` 를 함께 둔다.

```tsx
{/* 글자와 함께 — 글자는 막대 앞에 보이고, 낭독기에는 "3단계 중 2단계" 한 번만 읽힌다 */}
<ProgressSteps steps={3} current={2}>2 / 3 단계</ProgressSteps>

{/* 막대만 */}
<ProgressSteps steps={3} current={2} />

{/* 낭독 글자 바꾸기 */}
<ProgressSteps steps={3} current={2} aria-label="Step 2 of 3">Step 2 / 3</ProgressSteps>
```

| prop | 뜻 |
|---|---|
| `steps` | 전체 단계 수. 필수. 1 미만이면 아무것도 그리지 않는다 |
| `current` | 현재 단계. 1부터 센다. 필수. 범위를 벗어나면 첫 단계나 마지막 단계로 붙는다 |
| `children` | 막대 앞에 보이는 글자. 낭독되지 않는다. 주지 않으면 막대만 나온다 |
| `aria-label` | 낭독기에 읽히는 글자. 기본은 `3단계 중 2단계` 꼴 |
| `className` | 배치용(여백 등). 모양을 덮어쓰지 않는다 |

- 보이는 글자를 다른 뜻으로 바꾸면 `aria-label` 도 함께 바꾼다. 읽히는 것은 `aria-label` 뿐이다.
- 단계가 바뀌었다는 알림은 하지 않는다. 단계를 바꾸는 화면이 제목으로 포커스를 옮기거나 알림을 맡는다.
- 현재 단계는 두 배 긴 막대로, 지난 단계와 남은 단계는 그 왼쪽 · 오른쪽이라는 자리로도 구분된다. 색에만 기대지 않는다.
- 밝은 테마에서 남은 막대는 바탕 대비 2.5:1 이다. 단계 수를 눈으로 꼭 전해야 하면 글자를 함께 둔다.
- 좁은 자리에서는 막대가 글자 아래로 내려가고, 그래도 모자라면 막대가 줄어든다. 막대가 두 줄이 되지는 않는다.
- 완료 상태는 없다. 마지막 단계는 `current={steps}` 이고, 흐름이 끝나면 호출부가 치운다. 누를 수 있는 단계, 세로 방향, 크기 · 색 변형도 없다.
- 확인한 것 — Playwright Chromium 에서 접근성 이름 · 단계 넘기기 · 길이와 색 · 어두운 범위 · 강제 색상 · 움직임 줄이기 · 좁은 폭 · axe.
  **Tauri WKWebView 와 스크린 리더가 실제로 읽는 소리는 확인하지 않았다.**

### 문장이 들어가는 누르는 행 — ItemButton

예시 문장처럼 글이 긴 버튼에 쓴다. 글이 길면 줄을 바꾸고, 아이콘은 첫 줄에 남는다. `item` 에 들어 있다.
짧은 이름의 버튼은 `Button`, 여러 행에서 하나를 고르는 자리는 `RadioList` 를 쓴다.

```tsx
import { CornerDownRightIcon } from "lucide-react";
import { ItemButton } from "@/components/ui/item";

<ItemButton icon={<CornerDownRightIcon />} onClick={() => fill(sentence)}>
  {sentence}
</ItemButton>
```

| prop | 뜻 |
|---|---|
| `children` | 문장. 버튼의 접근 가능한 이름이 된다. 글과 인라인 요소만 넣는다 |
| `icon` | 첫 줄 앞의 아이콘. 장식이라 낭독되지 않는다. 주지 않으면 자리도 없다 |
| `disabled` · `onClick` · `ref` 등 | 네이티브 button 의 것 그대로. button 요소에 붙는다 |
| `className` | 배치용(폭 · 여백 등). 모양을 덮어쓰지 않는다 |

`type` 은 `"button"` 으로 고정이라 받지 않는다. form 을 제출하는 버튼은 `Button` 을 쓴다. 모양도 `Item` 의 `muted` · `xs` 로 고정이다.

- hover · 누름 · 비활성의 색과 포커스 링은 `Button variant="secondary"` 와 같다. 기본 바탕(`bg-muted/50`) · 곡률 · 높이는 `Item` 의 것이라 secondary 버튼과 다르다.
- 높이는 아래와 같다. 두 줄이 되어도 위아래 여백은 한 줄일 때와 같다(compact 에서는 0.6px, 터치에서는 3px 차이가 난다).

| 환경 | 한 줄 | 두 줄 |
|---|---|---|
| 기본 밀도 | 38px | 58px |
| compact | 32px | 약 47px |
| 터치 | 44px | 58px |

앱이 지킬 것

- 화면에서 `Item` 의 `render` 에 raw button 을 넣지 않는다. 화면 lint 가 막는다. `ItemButton` 을 쓴다.
- `children` 에 `ItemTitle` · `ItemDescription` 이나 다른 블록 요소를 넣지 않는다. button 안에 둘 수 없는 요소다.
- `aria-label` 을 주지 않는다. 주면 문장 대신 그것이 읽힌다.
- 어두운 범위에서는 어두운 면 위에 둔다. 기본 바탕이 반투명이다.
- 눌러서 이동하는 행은 `ItemButton` 이 아니라 `<Item render={<Link href="…" />} variant="muted" size="xs">` 로 그린다.

하지 않는 것 — variant · 크기 · 굵기 바꾸기, 설명이 붙은 두 단 구성, 처리 중 · 선택 · 펼침 상태는 없다. 누른 문장을 입력 칸에 넣는 일은 앱이 한다.

갱신할 때 — 링크와 div 로 그린 `Item`, `default` · `outline` 은 바뀌지 않는다. 이미 `muted` `Item` 을 button 으로 그리던 곳이 있으면 위의 상태 색과 최소 높이가 붙어 모양이 바뀐다.

확인한 것 — Playwright Chromium 에서 높이 · 줄바꿈 · 아이콘 자리 · 상태 색 · 키보드 · 비활성 · 터치 흉내 · 어두운 테마 · 강제 색상 · axe.
**Tauri WKWebView, 실제 터치 기기, 스크린 리더가 실제로 읽는 소리는 확인하지 않았다.**

### 카드 안 설정 묶음 — Card · ItemGroup · ItemSeparator

설정 행을 카드 하나에 선으로 나눠 쌓는다. 간격을 덮어쓰는 `className` 이 필요 없다.

```tsx
<Card variant="flat">
  <ItemGroup>
    <Item role="listitem">
      <ItemContent>
        <ItemTitle>화면 언어</ItemTitle>
        <ItemDescription>메뉴와 안내에 쓰는 언어입니다.</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Select items={LANGUAGES} defaultValue="ko">
          <SelectTrigger size="sm" aria-label="화면 언어">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>…</SelectContent>
        </Select>
      </ItemActions>
    </Item>
    <ItemSeparator />
    <Item role="listitem">…</Item>
  </ItemGroup>
</Card>
```

- 카드 높이는 행 높이의 합 + 선 1px 이다. 행 사이 간격과 카드 위아래 여백은 0 이다.
- `ItemSeparator` 는 `ItemGroup` 의 직접 자식으로 둔다. `div` 로 감싸면 보통 간격이 된다.
- `ItemGroup` 은 목록(`role="list"`)이라 `Item` 에 `role="listitem"` 을 준다. 안의 구분선은 낭독되지 않는다.
- 카드에는 그 묶음 하나만 둔다. `CardHeader` 나 `CardFooter` 가 함께 있으면 보통 카드 여백이다.
- 구분선 없는 `ItemGroup` 의 간격과 `ItemGroup` 밖 `ItemSeparator` 의 위아래 8px 은 그대로다.
- 이 조립에서는 `className` 으로 준 간격(`gap-*` · `py-*` · `my-*`)이 듣지 않는다. 다른 간격이 필요하면 구분선 없이 쓴다.
- 갱신한 뒤에는 이 조립에 쓰던 `gap-0 py-0` 과 `my-0` 덮어쓰기를 지울 수 있다.

### 안내 · 광고 띠 — PromoBanner

"안내" 나 "광고" 배지가 붙은 한 줄 띠다. 제목, 본문 한두 줄, 동작 하나, 그림 한 장, 닫기를 담고, 내용이 오기 전부터 자리를 잡아 둘 수 있다. 나타나도 알림으로 낭독되지 않는다.

| 컴포넌트 | 쓰는 자리 |
|---|---|
| `Alert` | 지금 일어난 오류 · 상태. `role="alert"` 로 바로 낭독된다 |
| `ResultCallout` | 동작의 결과나 참고 문단. `live` 를 켜면 조용히 낭독된다 |
| `CtaStripDark` | 페이지 구획 사이의 어두운 큰 제목과 동작. 한 화면에 한 번 |
| `PromoBanner` | 상태와 무관한 안내 · 광고 |

```tsx
// 서버 컴포넌트 — 함수(onClose)를 넘길 수 없으므로 닫기 없는 띠만 그린다
<PromoBanner
  kind="notice"
  title="12월 28일 새벽에 점검합니다"
  description="02:00 부터 04:00 까지 연결이 잠시 끊깁니다."
  action={<ButtonLink size="sm" variant="outline" href="/status">일정 보기</ButtonLink>}
/>
```

```tsx
"use client";

// 자리를 먼저 잡고, 내용이 오면 채우고, 닫으면 다시 빈 자리로 둔다
const [ad, setAd] = useState<Ad | null>(null); // 불러온 광고. 오기 전과 닫은 뒤에는 null

<PromoBanner
  kind="ad"
  reserve
  title={ad?.title}
  description={ad?.body}
  media={ad ? <Image src={ad.image} alt="" fill sizes="60px" /> : undefined}
  action={<Button size="sm" variant="outline" onClick={openPlans}>자세히 보기</Button>}
  onClose={() => setAd(null)}
/>
```

| prop | 뜻 |
|---|---|
| `kind` | `"notice"`(안내) 또는 `"ad"`(광고). 필수 |
| `title` | 제목. 없거나 비어 있으면(공백뿐이어도) 내용이 없는 것으로 보고 나머지도 그리지 않는다 |
| `description` | 본문 한두 줄 |
| `action` | 동작 하나. `<Button size="sm">` 또는 `<ButtonLink size="sm">` |
| `media` | 그림 한 장. 60 × 40px(3:2) 자리를 꽉 채운다. Next 화면은 next/image 의 `fill`, Vite 화면은 `<img>` |
| `onClose` | 넘기면 닫기 버튼이 생긴다. 누르면 이 함수만 부른다 |
| `reserve` | 내용이 없어도 자리를 차지한다. 기본 `false` — 내용이 없으면 아무것도 그리지 않는다 |
| `reserveLines` | 자리로 잡아 둘 본문 줄 수. `1` 또는 `2`(기본) |
| `headingLevel` | 제목을 h2~h6 으로 그린다(`2`~`6`). 기본은 `<p>` |
| `labels` | `notice` · `ad` · `close` 글자. 기본 "안내" · "광고" · "닫기". 비어 있으면 기본값을 쓴다 |
| `className` | 배치용(폭 · 바깥 여백). 모양을 덮어쓰지 않는다 |

띠 폭이 768px 이상이면 한 줄로 놓이고, 좁으면 동작이 글 아래로 내려간다. 화면 폭이 아니라 띠 폭을 본다. `reserve` 가 잡는 높이는 아래와 같다.

| 환경 | `reserveLines` | 띠 폭 768px 이상 | 띠 폭 768px 미만 |
|---|---|---|---|
| 기본 밀도 | 2 | 84px | 124px |
| 기본 밀도 | 1 | 64px | 104px |
| 터치 | 2 | 84px | 136px |
| 터치 | 1 | 68px | 116px |
| compact | 2 | 67.2px | 105.6px |
| compact | 1 | 51.2px | 89.6px |

내용이 오기 전 · 온 뒤 · 닫은 뒤의 높이는 다음을 모두 지킬 때 같다.

- 제목이 그 폭에서 한 줄이고, 본문이 `reserveLines` 줄 이하다.
- 동작이 없거나 `size="sm"` 하나다.
- `className` 으로 안쪽 여백이나 글자 크기를 바꾸지 않았다.

이보다 크면 글을 자르지 않고 내용만큼 늘어난다. 폭 320px 에서는 두 문장짜리 본문이 세 줄이 되어 124px 이 144px 로 늘었다. 긴 제목, 띄어쓰기 없는 긴 낱말, 긴 동작 이름, 사용자가 키운 글자, 내용에 따라 폭이 바뀌는 부모도 높이를 바꾼다.

앱이 지킬 것

- 동작은 하나만 두고 이름을 짧게 쓴다. 버튼 글자는 줄바꿈하지 않는다.
- 이름(배지 글자 + 제목)이 같은 띠 둘을 한 화면에 두지 않는다.
- 닫힘 상태는 앱이 갖는다. `reserve` 를 켠 채 `title` 을 비우면 자리가 남고, 띠를 그리지 않거나 `reserve` 를 끄면 자리도 사라진다.
- 닫은 뒤 포커스는 옮기지 않는다. 다른 곳으로 보내야 하면 `onClose` 에서 옮긴다.
- 띠는 부모 폭을 채운다. 폭이 내용으로 정해지는 부모(예: `items-start` 인 세로 flex) 안에서는 부모에 폭을 준다.

하지 않는 것 — 글 줄이기(말줄임), 불러오는 중 표시, 스스로 닫히기와 닫힘 기억, 동작 둘 이상, 그림 비율 바꾸기, 영상, 색 톤은 없다.

확인한 것 — Playwright Chromium 에서 이름 · 낭독 속성 · 세 때의 높이 · 폭에 따른 배치 · 그림 자리 · 키보드 · 긴 글 · 터치 흉내 · 어두운 범위 · 강제 색상 · axe.
**Tauri WKWebView 와 스크린 리더가 실제로 읽는 소리는 확인하지 않았다.**

### 4. lint 켜기 (선택)

`eslint.config.mjs` 와 `next.config.ts` 에 붙이는 법은
[tools/design-system-lint/README.md](tools/design-system-lint/README.md) 에 있다.
켜면 규칙 위반이 있을 때 `next dev` · `next build` 가 시작하지 않는다.

### 5. 갱신

같은 명령을 다시 돌린다. 바뀐 파일만 덮어쓴다.

```bash
npx shadcn@latest add @bhcha/all --overwrite
```

- 받은 컴포넌트·토큰 파일은 쓰는 쪽에서 고치지 않는다. 다음 갱신 때 덮어써진다.
  고칠 일이 생기면 이슈로 요청하고, 반영된 뒤 다시 받는다.
- 받은 시점의 커밋은 `git ls-remote https://github.com/bhcha/design-system main` 으로 확인해 기록해 둔다.

### 6. 쓰는 프로젝트의 AGENTS.md 에 붙일 문구

그 프로젝트의 에이전트가 정본을 확인하고, 모자란 것을 직접 만들지 않고 이슈로 요청하게 된다.

```md
## 디자인 시스템

- 정본: https://github.com/bhcha/design-system 의 main. 받은 커밋: <해시>
- 설치·갱신: `npx shadcn@latest add @bhcha/all --overwrite` (components.json 에 @bhcha 레지스트리 등록)
- UI 는 디자인 시스템의 컴포넌트(`src/components/ui`)와 토큰(`src/app/globals.css`)으로만 만든다.
  컴포넌트 사용법은 파일 머리의 스펙 주석과 저장소의 `design.md` 를 본다.
- `src/components/ui` · `globals.css` 는 이 프로젝트에서 고치지 않는다.
- 필요한 컴포넌트·variant·토큰이 없거나, 컴포넌트·토큰·lint 가 잘못 동작하면
  화면에서 직접 만들거나 lint 를 끄지 말고 디자인 시스템 저장소에 이슈를 올린다.
  양식과 `gh issue create` 예시: https://github.com/bhcha/design-system/blob/main/REQUESTS.md
- 올린 이슈 번호를 작업 기록에 남긴다.
```

### 이 저장소에서 바꿀 때

컴포넌트·토큰·lint 를 바꾸면 `npm run registry:build` 로 레지스트리를 다시 만들어 함께 커밋한다.
`npm run test` 가 레지스트리와 소스가 어긋나면 실패한다.

## 요청과 문제 보고

컴포넌트·토큰이 모자라거나 문제가 생기면 GitHub 이슈로 올린다.
양식 고르는 법과 에이전트용 `gh` 명령은 [REQUESTS.md](REQUESTS.md) 에 있다.

## 라이선스

[MIT](LICENSE)
