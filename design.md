---
version: alpha
name: Ollama-design-analysis
description: |
  An almost defiantly minimal documentation-first system that treats the home page like a Markdown README — paper-white canvas, 36px center-aligned heading, a single black pill CTA, an inline terminal install snippet, and a hand-drawn llama mascot as the only ornamental element. No gradient, no hero photography, no marketing pyrotechnics. The chrome is a tiny utility palette of pure black, pure white, and three neutral grays; every interactive element is fully rounded into a pill (`{rounded.full}`); typography is SF Pro Rounded for headings paired with system sans for body and ui-monospace for code. Pricing tiers, FAQs, and "your data stays yours" guarantees all sit on the same flat canvas inside thin-border cards — the system is the documentation, and the documentation is the system.

colors:
  primary: "#000000"
  on-primary: "#ffffff"
  ink: "#000000"
  ink-deep: "#090909"
  charcoal: "#525252"
  body: "#737373"
  mute: "#a3a3a3"
  canvas: "#ffffff"
  surface-soft: "#fafafa"
  surface-card: "#ffffff"
  hairline: "#e5e5e5"
  hairline-strong: "#d4d4d4"
  on-dark: "#ffffff"
  on-dark-mute: "rgba(255,255,255,0.7)"
  surface-dark: "#171717"
  focus-ring: "rgba(59,130,246,0.5)"
  link: "#000000"
  link-mute: "#737373"
  terminal-red: "#ff5f56"
  terminal-yellow: "#ffbd2e"
  terminal-green: "#27c93f"

typography:
  display-xl:
    fontFamily: SF Pro Rounded
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.11
    letterSpacing: 0
  display-lg:
    fontFamily: SF Pro Rounded
    fontSize: 30px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0
  heading-lg:
    fontFamily: SF Pro Rounded
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: 0
  heading-md:
    fontFamily: ui-sans-serif
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  heading-sm:
    fontFamily: ui-sans-serif
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.56
    letterSpacing: 0
  body-md:
    fontFamily: ui-sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-strong:
    fontFamily: ui-sans-serif
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  body-sm:
    fontFamily: ui-sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: 0
  body-sm-strong:
    fontFamily: ui-sans-serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.43
    letterSpacing: 0
  caption-sm:
    fontFamily: ui-sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: 0
  code-md:
    fontFamily: ui-monospace
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  code-sm:
    fontFamily: ui-monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: 0
  button-md:
    fontFamily: ui-sans-serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0

rounded:
  none: 0px
  sm: 6px
  md: 8px
  lg: 12px
  full: 9999px

spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  section: 88px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: 8px 20px
    height: 36px
  button-primary-active:
    backgroundColor: "{colors.ink-deep}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
  button-secondary:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: 8px 20px
    height: 36px
  button-pill-on-dark:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.full}"
    padding: 8px 20px
  button-disabled:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.mute}"
    rounded: "{rounded.full}"
  search-pill:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.full}"
    padding: 8px 16px
    height: 36px
  search-pill-focused:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
  text-input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    padding: 8px 16px
    height: 40px
  text-input-focused:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
  install-snippet:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.code-md}"
    rounded: "{rounded.full}"
    padding: 12px 20px
    height: 48px
  command-tag:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.code-sm}"
    rounded: "{rounded.full}"
    padding: 6px 12px
  terminal-card:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.code-sm}"
    rounded: "{rounded.lg}"
    padding: 16px
  terminal-traffic-lights:
    rounded: "{rounded.full}"
    size: 12px
  pricing-card:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 32px
  pricing-card-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 32px
  feature-bullet:
    textColor: "{colors.charcoal}"
    typography: "{typography.body-sm}"
  faq-row:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.none}"
    padding: 16px 0px
  link-inline:
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
  link-mute:
    textColor: "{colors.body}"
    typography: "{typography.body-sm}"
  primary-nav:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm-strong}"
    rounded: "{rounded.none}"
    height: 56px
  footer-section:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.caption-sm}"
    rounded: "{rounded.none}"
    padding: 32px 24px
  cta-strip-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark}"
    typography: "{typography.heading-lg}"
    rounded: "{rounded.lg}"
    padding: 24px 32px
---

# design.md — 시각 스타일 정본

이 문서는 이 디자인 시스템의 **컬러·타이포·곡률·간격·엘리베이션·컴포넌트 시각 정본**이다.
2026-10-15 사용자 지정으로 getdesign.md 의 Ollama 분석
(`https://getdesign.md/design-md/ollama/DESIGN.md`)을 원문 그대로 채택했다.
`AGENTS.md` 와 `src/app/globals.css` 가 이 문서를 참조한다.

## 이 앱에서의 적용 차이 (원문과 다르게 쓰는 부분)

원문을 고치지 않고 아래 차이만 둔다. 1–6번은 2026-10-15 사용자 확인 사항이며,
7–8번은 2026-10-17 이슈 #8·#9, 9번은 2026-10-20 이슈 #10 처리 요청에 따른 조정이다.
10번은 2026-10-27 사용자가 승인한 문서 목업과 공통 컴포넌트 반영 요청에 따른 확장이다.
11–18번은 2026-11-11 사용자가 승인한 Astryx 비교 제안의 적용이다. 충돌하는 원문과
이전 적용 차이보다 11–18번을 우선한다. 컬러·서체는 유지하고 형태·상호작용만 확장한다.
19번은 2026-12-20 이슈 #21 처리 요청에 따른 추가이며, 그 버튼 하나에만 적용한다.
20번은 2026-12-21 이슈 #24 처리 요청에 따른 추가이며, 켠 범위에만 적용한다.
21번은 2026-12-24 이슈 #46 처리 요청에 따른 조정이며, 1번의 제목 서체를 한국어 범위에서만 바꾼다.
22번은 2026-12-24 사용자가 요청한 앱 톤의 추가이며, 켠 문서에만 적용한다.
23번은 사용자가 승인한 비교안의 화면 정렬·간격 기준이다. 2026-12-30 PR #145 에서 화면 조합 검사와 함께 더했다(이슈 #150).

1. **서체** — 원문은 SF Pro Rounded(제목) + ui-sans-serif(본문)이다. 원문 "Note on Font
   Substitutes"와 getdesign 미리보기 그대로 **Nunito(제목) + Inter(본문)** 를 self-host 한다.
   Inter·Nunito 에 한글 글리프가 없으므로 한글은 Pretendard Variable 로 떨어지게 둔다.
2. **포커스 링** — 원문 `rgba(59,130,246,0.5)` 는 흰 면 대비가 3:1 에 못 미쳐
   기준색을 불투명(`#3b82f6`)으로 쓴다.
3. **상태 색** — 원문은 오류·성공·경고 팔레트가 없다. lozenge·배지 같은 상태 표시에만
   상태 표시용 별도 팔레트(ok·info·warn·danger)를 둔다. 상호작용 색으로는 쓰지 않는다.
   `Calendar variant="plain"` 에서 달력의 오늘은 누르는 색이 아니라 날짜의 상태라 info 글자색을 쓴다(이슈 #143).
   기본 모양의 오늘은 `accent` 면이다. 고른 날은 primary 면이다.
4. **mute(#a3a3a3)** — 흰 면 대비 2.5:1 로 AA 미달이라 일반 텍스트에는 쓰지 않고
   비활성 전용으로 둔다. 보조 텍스트는 charcoal·body 를 쓴다.
5. **compact 컨트롤** — 원문은 36px 한 단계뿐이다. 작업 화면의 촘촘한 표·도구줄을 위해
   32px compact 단계를 하나 더 둔다(원문 값에서 파생, 새 색·곡률 없음).
6. **여러 줄 입력(textarea)** — 원문에 없다. pill 로 말면 글이 잘리므로 `{rounded.lg}` 를 쓴다.
   이 곡률은 11번이 대체한다. 지금은 `control` 8px 다.
7. **입력 컨트롤의 포커스 테두리** — Input·Textarea·NativeSelect 및 InputGroup은
   포커스 시에도 기본 `border-input`(hairline)을 유지한다. 원문의 ink 테두리는
   불투명 파란 링과 맞닿으면 두꺼운 이중 테두리로 보여 사용하지 않는다(이슈 #8).
   포커스는 기존 2px `ring-ring`으로 표시하며 링의 불투명도·바깥 범위는 유지한다.
   오류 상태의 `border-destructive`와 비활성 상태는 기존 규칙을 따른다.
   카드 안의 메모처럼 이미 면이 있는 자리에는 Textarea 의 `plain` 을 쓸 수 있다(이슈 #129). 쉬는 동안 면과 테두리가 없고
   칸의 경계는 카드가 준다. 포커스 링은 같고, 테두리는 오류와 강제 색상 모드에서만 보인다. 22번의 입력 테두리 3:1 은 이 칸에 적용하지 않는다.
8. **설명 본문 목록(BulletList)** — 원문의 feature-bullet은 요금제 기능의 체크 목록이다.
   앱 설명에는 상태 표식 대신 네이티브 점(`ul`)·번호(`ol`) 목록을 쓴다(이슈 #9).
   본문은 `body-md`(16px/24px), 글자·표식은 charcoal, 들여쓰기는 `ps-6`(24px),
   항목 간격은 `gap-2`(8px)다. compact는 글자 크기를 유지하고 `gap-1`(4px)만 적용한다.
   표식은 본문 밖에 두어 줄바꿈 후에도 본문 시작점이 정렬된다. 별도 면·테두리는 없다.
9. **compact 밀도(Density)** — 원문은 한 가지 밀도뿐이다. 작업 화면(워크벤치)이 한 화면에
   더 많이 보이도록 `Density value="compact"` 범위를 둔다(이슈 #10). 새 색·곡률은 없다.
   - 간격: `--spacing` 4px → 3.2px(0.8배). 높이·폭·안쪽 여백·gap 이 함께 줄어
     Sidebar 폭 256→204.8px, 메뉴·Button sm·Tabs 32→25.6px, GlobalNav 56→44.8px,
     NativeSelect 40→32px, GraphView 노드 176→140.8px 이 된다.
   - 글자: 0.8배가 아니라 typography 스케일을 한 단계 내린다(base 16→14 · sm 14→12 ·
     lg 18→16 · xl 20→18 · 2xl 24→20 · 3xl 30→24 · 4xl 36→30). 원문에 없는 크기를 만들지 않는다.
   - 가독성 예외: 최소 글자는 caption-sm 12px 이다. xs(12px)는 줄이지 않아 compact 에서
     sm 과 xs 가 같은 크기가 되며, 위계는 굵기·색으로 남는다. 80% 계산값(11.2px·12.8px)보다
     크게 둔 항목은 Tabs·메뉴·코드(12px), 입력·표·카드 제목(14px)이다.
   - 아이콘은 spacing 을 따라 16→12.8px 이 된다. 곡률·1px 테두리·2px 포커스 링과 그 간격은 줄이지 않는다.
   - 768px 미만에서는 적용하지 않는다(터치 크기 유지). 기본 밀도는 바뀌지 않는다.
10. **문서 탐색 레이아웃** — 대웅 문서 시스템의 배치만 참고하고 기존 색·서체·곡률을 사용한다.
    - `GlobalNav layout="docs"`는 높이 60px, 안쪽 최대 폭 1440px이다. 기존 앱용 기본값은 유지한다.
    - `LinkTabs variant="docs"`는 높이 48px의 카테고리 행으로, 상단바 바로 아래에 고정한다.
      선택 밑줄은 기존 primary(ink), 텍스트는 기존 body-sm(14px)이다.
    - `DocsShell`의 1440px 셸 안에 왼쪽 240px · 가운데 유동 폭 · 오른쪽 208px을 놓는다.
      본문 컨테이너는 `--container-docs` 900px(안쪽 좌우 36px 포함)까지 넓힌다.
      1280px 미만에서는 목차를 숨기고 왼쪽을 220px로, 1024px 미만에서는 왼쪽을 Sheet로 전환한다.
    - `DocsSideNav`는 접이식 그룹과 중립 세로 안내선을 쓴다. 선택은 foreground + semibold,
      hover는 밑줄이며 선택 배경·둥근 면·그룹 사이 가로 구분선은 없다.
    - `DocsToc`는 현재 본문 절을 기존 primary 세로선으로 표시한다. 메뉴·본문·목차 사이에
      카드 면을 새로 만들지 않으며, 문서 내용과 버튼은 기존 컴포넌트를 사용한다.
    - `DocsShell`이 양쪽 탐색의 고정 위치와 스크롤을 관리한다. `DocsSection`의 H2 앵커에는
      상단 메뉴를 피하도록 spacing × 38의 스크롤 여백을 둔다.
    - `DocsMobileMenu`는 기존 Sheet에 현재 카테고리의 문서 목록을 조립한다. 문서 선택 시 닫고,
      화면 확대 때문에 호출 버튼이 숨겨지면 메뉴를 닫은 뒤 본문으로 포커스를 옮긴다.
    - `DocsPager`는 기존 Card를 전체 클릭 가능한 이전·다음 링크로 쓴다. 라벨은 caption-sm,
      제목은 body-sm/medium, hover는 muted, focus는 ring이다. 없는 방향의 카드는 숨긴다.


11. **역할별 곡률** — 일반 Button·Input·Textarea·Select·검색·InputGroup은 `control` 8px이다.
    Card·Dialog·Popover·메뉴 등 컨테이너는 `container` 12px, 내부 소요소는 `inner` 4px이다.
    아바타·원형 IconButton·값/선택 칩·코드 pill은 목적에 따라 full을 유지한다.
    아바타의 기본은 원형이고, `shape="square"` 를 고르면 기본 톤에서 크기별(sm · default · lg · xl) 6 · 8 · 8 · 12px 다.
    원문의 모든 상호작용 요소에 full을 쓰는 규칙과 적용 차이 6의 textarea 12px를 대체한다.
    기본 메뉴는 바깥 12px − 여백 4px = 항목 8px 관계를 유지하고, compact에서도
    항목 곡률을 현재 여백으로 계산한다. 독립적으로 놓인 모든 중첩 카드에 이 계산을 적용하지 않는다.
12. **컨트롤 크기와 밀도** — 공통 컨트롤은 sm/compact 32px · default 36px · lg/roomy 40px,
    보조 xs 24px, 일반 아이콘 16px이다. 크기 토큰은 레이아웃 `--spacing`과 분리한다.
    opt-in compact는 정밀 포인터의 768px 이상에서만 레이아웃 간격 0.8배와 기존 타입 단계를
    적용하고, 기본 컨트롤은 32px로 전환한다. 명시한 sm·lg·xs와 아이콘은 배율로 줄이지 않는다.
    포털도 같은 밀도를 따른다. 터치(coarse pointer)에서는 버튼·입력·선택·탭과 체크/라디오/스위치의 실제 레이아웃을
    최소 44px로 늘려 이웃의 클릭 영역을 가로채지 않는다. 터치 입력 글자는 16px 이상이다.
    대화 입력칸 그림 타일의 삭제 버튼만 예외로, 버튼 상자는 보이는 24px 면에 두고 누르는 자리만 44px 로 넓혀 타일 밖으로 민다
    (타일 한가운데를 눌러 지워지지 않게 한다). 이웃의 클릭 영역을 가로채지 않는 것은 같다.
13. **하나의 포커스 표시** — 기존 불투명 파랑 `--ring`을 유지하며 2px outline + 2px 간격을
    공통 규칙으로 쓴다. 입력 그룹은 바깥 껍데기에만 표시한다. 오류는 기존 오류 테두리와
    메시지로 표시하며 오류용 그림자를 겹쳐 두껍게 만들지 않는다. 강제 색상 모드에서는
    시스템 Highlight로 포커스를 표시한다. 2번·7번의 색상/기본 테두리 보존 의도는 유지한다.
    코드 스크롤 영역의 포커스는 잘리지 않도록 기존 2px 안쪽 표시를 유지한다.
    그림 위에 겹치는 컨트롤은 테두리의 안팎에 바탕색(`background`) 띠를 깔아 그림 색과 무관하게 3:1 을 지킨다.
14. **버튼 로딩** — 명시적인 loading 상태에서 라벨의 공간과 접근 가능한 이름, 포커스를
    유지한다. 스피너·진행 안내를 제공하고 중복 활성화를 막는다. 실제 disabled와 구분하며
    폼 제출 및 링크/트리거 조합의 의미를 보존한다. 모션 감소 상태에서도 진행 문구를 읽을 수 있다.
    버튼은 진행 설명을 제공하고, 실시간 진행·결과 알림은 작업을 소유한 화면의 버튼 밖 status가 맡는다.
15. **폼 설명과 오류 연결** — FormField는 라벨뿐 아니라 도움말·오류·비활성 이유를 실제
    컨트롤의 ID와 `aria-describedby`로 연결한다. 호출자 ID/설명과 native required·readOnly·
    disabled를 보존한다. 오류는 `aria-invalid`로 전달하고 상충하는 live region을 만들지 않는다.
    서버에서 조립하는 폼도 동일하게 동작해야 한다.
16. **오버레이의 깊이와 스크롤** — 기본 Card는 그림자가 없다. 메뉴·Popover·Tooltip 등
    떠 있는 안내에는 `shadow-popover`, Dialog·Sheet 등 모달에는 `shadow-dialog`를 사용한다.
    그림자는 기존 검정의 투명도만 사용한다. 모달 배경은 검정 20%의 `overlay`이며 blur는 없다.
    대화상자 최대 높이와 내부 스크롤로 작은 화면에서도 닫기/확인 동작에 도달할 수 있게 한다.
    Popover는 한 줄에 버튼이 여럿일 때만 트리거를 가리키는 꼬리를 켠다. 꼬리는 Popover의 면·테두리와
    이어지고 그림자를 따로 갖지 않는다. 강제 색상 모드에서는 바깥선 대신 테두리로 둘을 한 줄로 두른다.
17. **모션 역할** — 빠른 반응/퇴장 125ms, 패널 등장/전환 300ms를 공통 토큰으로 쓴다.
    standard는 `cubic-bezier(0.24, 1, 0.4, 1)`, exit는 `cubic-bezier(0.3, 0, 0.6, 0.6)`이다.
    prefers-reduced-motion에서는 이동·확대 애니메이션을 줄이고 진행 상태를 문구로도 알린다.
18. **검증과 출처** — 상태: 사용자 승인·적용. Astryx 참고 버전은
    `18af3dc36c8b809fd43842e674596ba40b4e9070`의 Core 토큰·Button·TextInput·Card·Dialog와
    Neutral 모션이다. Astryx의 draft 설계 문서를 구현 완료 사실로 취급하지 않는다.
    검증 근거는 토큰/카탈로그 단위 검사, `e2e/astryx-refinements.spec.ts`,
    `e2e/interaction-states.spec.ts`, 기존 폼·모달·밀도·접근성·시각 회귀 검사다.
    레지스트리와 HTML 목업은 원본에서 다시 생성한다.
19. **Google 로그인 버튼(외부 브랜드)** — 원문에는 다른 회사의 브랜드 버튼이 없다. 사용자가 Google 로그인을
    고르는 자리에만 `GoogleSignInButton` 을 두고, 이 버튼에 한해 Google 의 "Sign in with Google"
    브랜드 지침(2026-12-20 확인) 값을 쓴다(이슈 #21). 다른 컴포넌트에는 이 값을 쓰지 않는다.
    - 색: Light 테마만 쓴다. 면 `#FFFFFF`, 안쪽 1px 테두리 `#747775`, 글자 `#1F1F1F`. hover·눌림·비활성의
      면은 지침의 Neutral 테마 면 `#F2F2F2` 다. 토큰은 `brand-google-fill`·`brand-google-stroke`·
      `brand-google-ink`·`brand-google-neutral` 넷이며 이 버튼 전용이다.
    - 로고: 지침의 내려받기 묶음에 든 표준 색 "G" 를 색·모양을 바꾸지 않고 싣는다(`globals.css` 의
      `ui-google-mark`). 로고의 색은 토큰으로 옮기지 않는다. 지침이 로고의 색 변경과 직접 그린 아이콘을
      금지하기 때문이며, 색 리터럴 금지 규칙에서 이 이미지 자산 하나만 예외다. 로고 20px, 로고 왼쪽 12px ·
      로고와 글자 사이 10px · 글자 오른쪽 12px, 높이 40px(`control-lg`)이며 밀도 배율로 줄이지 않는다.
    - 지침과 다르게 두는 것: 서체는 Google Sans Medium 이 아니라 이 앱의 서체(14px/20px/500)다.
      곡률은 `control` 8px 이다(지침은 곡률 값을 정하지 않는다). compact 밀도에서는 글자만 12px 로 내려간다.
    - 지침에 없는 상태: 포커스는 13번의 2px 표시, 처리 중은 14번을 따르고 로고는 남긴다. 비활성은
      `button-disabled` 의 muted 면 대신 Neutral 면 · 테두리 없음 · mute 글자이며, 로고는 흐리게 하거나
      단색으로 바꾸지 않는다. 강제 색상 모드에서는 브랜드 색을 유지하고 포커스만 시스템 Highlight 로 그린다.
    - Dark·Neutral 테마, pill, 아이콘 전용 버튼은 두지 않는다.
20. **어두운 테마 범위(작업 화면)** — 원문은 흰 canvas 하나뿐이고 어두운 면은 반전 카드 한 장이다.
    데스크톱 작업 도구가 어두운 화면을 기본으로 쓰도록 `data-ui-theme="dark"` 범위를 둔다(이슈 #24).
    기본은 밝은 테마 그대로이며, 범위를 켜지 않은 화면은 아무것도 바뀌지 않는다.
    - 켜는 법: 화면 전체는 `<html data-ui-theme="dark">`, 여러 화면 가운데 한 화면만 전체를 어둡게 할 때는 그 화면의 `ThemeScope value="dark" extent="page"`, 일부는 `ThemeScope value="dark"`. 포털도 연 곳의 범위를 따른다.
      시스템 설정을 따라 자동으로 바꾸지 않는다. 어두운 범위 안에 밝은 범위를 다시 두지 않는다.
    - 바탕과 글자: 원문의 `surface-dark` #171717 과 `on-dark` #ffffff 를 범위의 canvas · ink 로 쓴다.
      주 버튼은 원문 `button-pill-on-dark` 와 같은 흰 면 + 어두운 글자다.
    - 면 사다리(밝아지는 순): muted · secondary · popover #202020 → hover #262626 → hairline #2c2c2c →
      선택 #333333 → 입력 테두리 · hairline-strong #404040. 밝은 테마의 바탕 대비 순서를 그대로 옮긴 것이다.
    - 글자 사다리: charcoal #d4d4d4 · 보조(body) #a3a3a3 · 비활성(mute) #737373. 4번의 "mute 는 비활성 전용" 은 그대로다.
    - 상태 색과 오류 색: 3번의 네 색상을 지키고 밝기만 옮긴다. 글자 ok #7dcaad · info #86beea · warn #ddaf69 ·
      danger #ff9995, 옅은 면 #0e3025 · #132b3d · #35260d · #3c201e. destructive 는 danger 와 같다.
      글자는 자기 옅은 면과 바탕 위에서 4.5:1 이상이다. 구문 색도 같은 방식으로 옮긴다.
    - 반전 면: `surface-dark` · `nav` · `on-dark` · `on-dark-mute` · `on-dark-border` 는 범위 안에서 함께 뒤집혀
      흰 면 + 어두운 글자가 된다. "페이지에 한 번, 바탕과 반대인 면" 이라는 원문의 뜻을 지킨다.
    - 그대로인 것: 포커스 링 #3b82f6, 그림자(16번), 곡률 · 간격 · 서체 · 모션, terminal 신호등 색,
      Google 로그인 버튼(19번 — 어두운 범위에서도 Light 테마 그대로).
    - 떠 있는 면은 그림자 대신 한 단 밝은 면(popover)과 1px hairline 으로 구분한다. 모달 배경은 검정 55% 다.
21. **한국어 범위의 제목 서체** — 1번대로 두면 한글 화면에서 제목의 영문 · 숫자는 Nunito, 한글은
    Pretendard 로 그려져 한 제목 안에서 글꼴이 바뀐다(이슈 #46). 언어가 한국어인 범위
    (`<html lang="ko">` · `lang="ko-KR"` 등 `:lang(ko)`)에서는 제목(`font-heading`)의 영문 · 숫자 · 한글을
    모두 Pretendard Variable 이 그린다. 그 밖의 범위(`lang="en"` 등)와 `lang` 이 없는 문서는 1번 그대로
    Nunito 가 먼저다. 범위는 가장 가까운 `lang` 속성이 정하고, 포털로 열린 면은 문서 언어를 따른다.
    크기 · 굵기(500 · 600) · 행간은 그대로다. 한글 둥근 서체는 싣지 않는다.
22. **앱 톤(데스크톱 앱 화면)** — 원문은 문서 사이트 하나의 톤이다. 데스크톱 앱처럼 촘촘하고 어두운 화면이 기본인
    제품을 위해 `data-ui-tone="app"` 으로 켜는 두 번째 톤을 둔다. 기본 톤의 값은 바꾸지 않으며, 켜지 않은 문서는
    아무것도 달라지지 않는다. 톤 안에서는 이 항이 1·5·6번과 11–17번, 20·21번의 값보다 우선한다.
    - 켜는 법: 앱의 모든 화면은 `<html data-ui-tone="app">`, 여러 화면 가운데 한 화면이면 그 화면을 `Tone value="app"` 으로
      감싼다. 톤은 문서 단위이고 화면 일부만 켜지 않는다. 밝기는 20번의 방법으로 따로 정하며 어두운 쪽이 기준이다.
    - 값의 자리: 여러 컴포넌트에 걸치는 값과 규칙은 이 항에, 한 컴포넌트만의 값은 그 컴포넌트 파일에 한 번만 적는다. 컴포넌트별 값의 정본은
      컴포넌트의 머리 주석이다(대화 입력칸 · 떠 있는 패널 · 토스트 · 대화상자와 빈 상태의 제목 · 정의 목록 · 진행 표시). 머리 주석에 아직
      없는 값(지금은 떠 있는 패널 말고는 거의 없다)은 `tone-app:` 클래스를 본다. 새 요청이 아래 글자 규칙 · 곡률 규칙으로 풀리면 `tone-app:` 분기를 더하지 않는다.
    - 서체: 제목과 본문 모두 Geist(영문 · 숫자)와 Pretendard(한글). 같은 굵기에서 한글 획이 가늘어 보여 한글만 한 단계 굵은
      파일을 쓴다(400→Regular · 450→Medium · 500→SemiBold · 600→Bold).
      한국어 범위에서도 제목의 영문 · 숫자는 Geist 다(21번을 따르지 않는다).
    - 글자 단계: xs 12/16 · sm 13/20 · base 14/20 · lg 15/22 · xl 16/22 · 2xl 24/32 · 3xl·4xl 28/34. 큰 제목과 그 설명은 굵기
      450(`font-book`), 제목 자간은 −0.01em(`tracking-heading`)이다.
    - 글자 규칙: 누르는 이름표(단추 · 고르기 칸의 닫힌 글자)는 14/20 500, 목록과 메뉴의 줄(옆 메뉴 행 · 메뉴 항목 · 고르기 항목 · 알림 본문)은
      13/20 400, 사용자가 적는 글과 대화 본문(입력칸 · 대화 입력칸)은 14/20 400, 보조 글(Item · 빈 상태 · 둘러보기의 설명, `xs` 단추)은 12/16 이다.
    - 글자 규칙의 예외: 동작 이름이 아니라 내용을 보이는 단추(`Button weight="normal"`)는 14/20 400 이다. 탭과 토글은 누르는 이름표인데 13/20 500, 검색 칸은 적는 글인데 13/20 400, 카드 · 대화상자 · 필드의 설명은 보조 글인데
      13/20 400 이다. 모두 클래스가 `text-sm` 이라 톤의 sm 단계를 따른다. 줄의 제목(Item 제목 · 알림 제목 · 옆 메뉴의 고른 행)은 13/20 500 이고, 카드 안 설정 행의 제목과 옆 메뉴 `size="md"` 행만
      14/20 500 이다. 예외를 규칙에 맞출지는 정하지 않았다.
    - 간격과 크기: 간격 단위 4px, 컨트롤 높이 36 · 가운데 32(`control-md`, 기본 톤도 32) · 작은 컨트롤 28 · 아이콘 14px. `Density` 의 두 값이 톤 안에서는 같다.
    - 곡률 규칙: 바깥 면의 여백에 맞닿는 조각은 안쪽 곡률 = 바깥 곡률 − 안쪽 여백이다(탭 6 = 목록 10 − 4, 메뉴 항목 10 = 떠 있는 면 14 − 4).
      한 줄짜리 알약은 높이의 절반이다(한 줄 배치의 대화 입력칸 20 = 높이 40 ÷ 2). 면 안에 따로 놓이는 조각은 빼지 않고 아래 단계를
      그대로 쓴다(토스트 14 안의 단추 8, 둘러보기 카드 18 안의 상자 10).
    - 곡률: 6 · 8 · 컨트롤 10 · 검색 칸 12(`rounded-search`, 기본 톤은 8) · 떠 있는 면과 카드 14 · 패널 16(`rounded-panel`) · 둘러보기 카드 18px.
    - 어두운 값: 바탕 #171717, 떠 있는 면 #262626, 주 버튼 #d8d8d8 면에 #292929 글자. 카드는 흰색의 6%, 보조 면 · 선은 4–12%,
      옆 메뉴의 고른 항목은 15% 다. 글자는 98.5% · 85% · 55% 세 단계이고, 더 흐린 글자 `faint` 는 41.5%(바탕 위 #757575, 3.9:1)라
      4.5:1 에 못 미친다. 화면이 알고 고를 때만 쓴다. 고르기 칸의 테두리는 10% 다. 글을 적는 칸(Input · Textarea · InputGroup · SecretInput · Combobox 의 칩 칸 · InputOTP 의 칸 · RichTextEditor 의 편집 영역, 대화 입력칸 포함)과 꺼진 모습이 테두리나 트랙뿐인 체크박스 · 라디오 ·
      스위치는 3:1 을 넘기려고 40%(`input-strong`)를 쓴다.
    - 밝은 값: 같은 관계를 검정으로 옮긴다. 바탕 #ffffff, 주 버튼 #2f2f2f, 입력 테두리 검정 48%, 옆 메뉴의 고른 항목 검정 12%(올린 면 6% 의 두 배).
    - 새 면 둘: 가라앉은 바닥 `sunken`(#0e0e0e / #f0f0f0), 카드 위 조각 `raised`(흰 12% / 검정 10%).
    - 아바타의 채운 면 `avatar-violet`(#4c2fa2)과 흰 글자는 두 톤 · 두 밝기에서 같다.
    - 단추와 검색 칸: `size="md"` 는 높이 32 다. 어두운 쪽의 주 단추 면은 흰 85%(카드 위 #dadada), 테두리 단추의 면은 3%(카드 위
      #2b2b2b)다. 검색 칸은 4% 면에 테두리가 없고 안내 글은 `faint` 다.
    - 설정 행: 카드 안의 기본 크기 Item(누르는 줄 제외)은 최소 높이 52, 안쪽 여백 위아래 10 · 왼쪽 14 · 오른쪽 10(투명 테두리 1
      포함), 제목 14/20 medium, 설명 12/16 을 자르지 않고, 내용과 오른쪽 동작 사이는 20 이다.
      Card 가 구분선으로 나눈 ItemGroup 하나만 담으면 카드 위아래 여백과 행 사이 간격은 0 이고 선만 보인다(두 톤 공통).
    - 둘러보기 카드: 폭 344 · 곡률 18. 제목 14 semibold, 설명 · 할 일 12. 할 일 상자와 이전 버튼은 `secondary` 면이고 이전 · 다음은 오른쪽에 모은다.
    - 탭: 고른 탭은 테두리 없이 `raised` 면이고 곡률은 6(목록 10 − 안쪽 여백 4)이다. 밑줄 탭(line)은 면이 없다.
    - 옆 메뉴(Sidebar): 나머지 행은 3단계 글자, 고른 행은 `sidebar-accent` 면(흰 15%)에 1단계 글자이고 테두리가 없다. 올린 면은
      `accent`, 행 곡률은 10 이다. 기본 크기는 행 28 · 글자 13 · 행 사이 2, `size="md"`(설정 화면)는 행 32 · 글자 14 500 ·
      좌우 10 · 행 사이 4 에 묶음 이름 13 450 이다. 4 는 포커스 테두리(간격 2 + 두께 2)가 옆 행의 면에 걸치지 않는 값이다.
    - 고르기 칸(Select): 닫힌 칸의 글자는 단추와 같은 14 · 500, 안쪽 여백은 왼쪽 10 · 오른쪽 12. 높이 32 는 `size="md"`, 어두운 면은 `bg-input/30`.
    - 키 표시(Kbd): 높이 16 · 글자 12 굵기 400 고정폭(`font-mono`) · 좌우 6 · 곡률 4. 어두운 면은 전경의 8% 다. 글자는 최소 12px(9번)를 지켜 원본의 11px 보다 크다. 툴팁 안은 기본 톤 모양 그대로다.
    - 선택 도구 모음: 떠 있는 면이 아니라 바탕(`background`)과 같은 면, 높이 40 · 버튼 32 · 글자 13 `font-book`.
    - 아바타: 네모는 크기별 곡률 6 · 8 · 10 · 14, 큰 크기 56px 에 글자 28px, 채운 색 violet #4c2fa2 면에 흰 글자(두 톤 · 두 밝기에서 같다).
    - 뱃지: `outline` 은 테두리 없이 `secondary` 면에 85% 글자라 `secondary` 와 같은 모양이다(링크일 때 올린 면만 다르다). 약한 상태는 `muted` 를 쓴다.
    - 그림자: 어두운 화면에서 떠 있는 면 `0 4px 12px` 검정 40%, 대화상자 `0 16px 40px` 검정 50%.
    - 그대로인 것: 상태 색 · 구문 색 · 포커스 링 · 모션 · 터치 최소 44px. Google 로그인 버튼은 색 · 로고 · 여백 · 높이 40 · 글자 14/20 이 그대로이고,
      서체와 곡률(control 10)만 톤을 따른다(19번).
    - 조정하지 않는 것: "새 화면에서 쓰지 않는다"고 표시한 컴포넌트(README 의 "새 화면에서 쓰지 않는 컴포넌트")는 앱 톤(`tone-app:`) 조정 대상에서 뺀다.

23. **여러 컴포넌트로 한 화면을 조립할 때** — 기본 밀도에서 제목 · 본문 · 카드 바깥선 · 도구 모음의 시작점을 맞춘다.
    안쪽 들여쓰기는 같은 단계끼리 맞춘다. 카드 크기와 조작 요소의 최소 크기는 각 컴포넌트 규칙을 따른다.

    | 관계 | 간격 | 예 |
    |---|---:|---|
    | 밀접한 아이콘과 글자 | 4px | `gap-1` |
    | 구획 제목과 카드 | 8px | `gap-2` |
    | 작은 카드 안쪽 | 12px | `Card size="sm"` |
    | 일반 카드 안쪽 | 16px | `Card` |
    | 페이지 제목과 본문 | 24px | `gap-6` |
    | 독립된 구획 사이 | 32px | `gap-8` |

    - 사이드바는 아이콘과 이름의 시작점을 통일한다. `SidebarMenuButton` 안의 마지막 `span`에 이름을 넣고,
      같은 `SidebarMenuItem` 바로 아래에 `SidebarMenuBadge`와 필요한 경우 `SidebarMenuAction`을 둔다.
      이름만 줄인다. 이름과 배지는 8px, 배지 안쪽은 4px, 배지와 동작은 4px을 확보한다. 선택한 수량과 이름의 색은 같다.
    - 핵심 수치는 단위와 함께 크게 쓴다. 집계 기간, 비교 대상, 증감 또는 남은 양은 옆이나 아래에 적고 집계 방법은
      `InfoPopover`에서 설명한다. 검수 목록에는 담당자 이름 · 마감일 · 상태 문구를 함께 적는다.
      아바타와 색을 구분하지 않아도 읽을 수 있어야 한다.
    - [사진집 편집실](src/app/design/_sections/composition.tsx)에서 측정선을 켜 실제 간격을 확인한다.
      긴 한글·영문, 한 자리부터 다섯 자리 수량, 보조 동작 유무, 좁은 폭과 어두운 화면에서도 확인한다.

24. **입력과 피드백** — 읽기 전용 본문은 면과 테두리를 생략해도 선택·복사와 키보드 포커스를 유지한다.
    자동 완성에서는 아이콘과 입력을 세로 구분선으로 나눈다. 색상 선택기의 견본은 입력 데이터이고,
    선택 표시는 색과 별개로 확인할 수 있어야 한다. 버튼 묶음은 닿는 모서리만 편다. 가로 묶음 양끝은 원형 아이콘
    버튼을 넣어도 control 곡률을 쓴다. 넓은 사이드바는 그룹 안쪽 16px, 행 사이 4px, 아이콘과 이름 사이 12px을 쓴다.
    한 줄 알림은 상태 면과 본문으로 구분한다. 일시 알림에는 종, 남은 시간과 닫기 동작을 둔다.

25. **그림과 문장** — 카드의 표지 이미지는 바깥 곡률에 맞게 자른다. 나란히 둔 그림과 본문은 폭이 부족하면
    위아래로 쌓는다. 붙인 카드는 경계를 한 번만 그린다. 서로 다른 높이의 카드는 읽기 순서를 유지하고
    남은 공간에 순서대로 놓는다. 문장 안의 `mark`는 두 테마 모두 `status-warn-soft` 면과 `status-warn` 글자를 쓴다.
    짧은 인용은 별도 면 없이 출처를 다음 줄에 둔다. 지도는 지역별 수치를 글자로도 제공한다.

## Overview

Ollama's site is the most aggressively under-designed marketing surface in the AI tooling space, and that is the entire point. The home page reads like a Markdown README rendered with care: a 36px center-aligned heading sits above an inline `curl` install snippet inside a soft-gray pill, a single black "Download" CTA, and a hand-drawn llama mascot as the only ornament. Everything else — automate-your-work block, "Start local. Scale cloud." pricing pair, "Your data stays yours" guarantee strip, FAQ wall on `/pricing` — sits on the same paper-white canvas (`{colors.canvas}`) with quiet `{colors.body}` neutrals carrying the prose. The system is the documentation, and the documentation is the system.

The design philosophy is geometric: every interactive element collapses to `{rounded.full}` (9999px) — buttons, search pills, install-snippet pills, text inputs, and the terminal-traffic-light dots. There are no decorative drop shadows, no gradients, no hero illustrations beyond the llama. Cards (the rare ones, on `/pricing`) use a soft `{rounded.lg}` (12px) and a 1px hairline. The single inverted moment in the entire system is the dark "Max" pricing tier — `{colors.surface-dark}` with white text — which acts as the only attention-grabbing surface in an otherwise studiously flat layout.

Typography pairs SF Pro Rounded (display headings, weight 500–600) with the operating system's default sans (`ui-sans-serif`) for body and `ui-monospace` for code. The roundness of the heading face is the only "personality" the chrome carries — it gently echoes the `{rounded.full}` button geometry without being decorative about it.

**Key Characteristics:**
- Paper-white `{colors.canvas}` end-to-end with no surface alternation — the whole page is one continuous sheet
- Center-aligned hero with `{typography.display-xl}` SF Pro Rounded headline, no eyebrow, no subhead beyond a small "Power OpenClaw with Ollama" line under the llama
- Pill geometry everywhere: every button and pill input is `{rounded.full}`; cards use `{rounded.lg}`; nothing is sharp-cornered except section dividers
- Single-color CTA system: pure black `{colors.primary}` pills carry every action; "Get Pro" / "Get Max" inside pricing cards are the only variations
- Inline `curl` install snippet rendered as a pill with `{typography.code-md}` — the most signature element, sitting directly under the hero headline
- Terminal-mockup card with macOS traffic-light dots and inline `ollama launch openclaw` example — the home page's only "product preview"
- Inverted dark `{component.pricing-card-dark}` for the highest-tier "Max" plan, breaking the flat-white rhythm exactly once per page

## Colors

> **Source pages:** `/` (home) and `/pricing`. The chrome palette is identical across both — only content changes.

### Brand & Accent
- **Pure Black** (`{colors.primary}` — `#000000`): the brand. Every primary CTA, every black pill, every link in the nav, and every solid icon. There is no other "brand color."
- **Ink Deep** (`{colors.ink-deep}` — `#090909`): pressed-state black for the primary pill — a single notch below pure.

### Surface
- **Canvas** (`{colors.canvas}` — `#ffffff`): the page itself. Nearly every surface in the system.
- **Soft Surface** (`{colors.surface-soft}` — `#fafafa`): install-snippet pill background, search pill, secondary chip backgrounds, alternating row fill where one is needed.
- **Surface Dark** (`{colors.surface-dark}` — `#171717`): the dark "Max" pricing card and dark CTA strips. The single inverted surface in the system.
- **Hairline** (`{colors.hairline}` — `#e5e5e5`): 1px card border, divider line above footer, divider between FAQ rows.
- **Hairline Strong** (`{colors.hairline-strong}` — `#d4d4d4`): rare slightly stronger divider where extra separation is needed (e.g., between unrelated FAQ groups).

### Text
- **Ink** (`{colors.ink}` — `#000000`): all headlines, primary nav links, button text on light surfaces, prices on pricing cards.
- **Charcoal** (`{colors.charcoal}` — `#525252`): list-item text and disabled-state secondary copy.
- **Body** (`{colors.body}` — `#737373`): default body color for paragraph copy, FAQ answers, footer link text — the system's most-used text color after pure black.
- **Mute** (`{colors.mute}` — `#a3a3a3`): caption text, command-line "comment" gray inside terminal mockups, lowest-emphasis utility text.
- **On Dark** (`{colors.on-dark}` — `#ffffff`): primary text on `{colors.surface-dark}`.
- **On Dark Mute** (`{colors.on-dark-mute}` — `rgba(255,255,255,0.7)`): secondary copy inside the dark "Max" pricing card.

### Semantic
The system has effectively no error/success/warning palette in its public marketing surfaces — there are no validation states, no destructive flows, no banners. The only "semantic" colors are the macOS terminal traffic lights inside the terminal mockup:

- **Terminal Red** (`{colors.terminal-red}` — `#ff5f56`): close-window dot.
- **Terminal Yellow** (`{colors.terminal-yellow}` — `#ffbd2e`): minimize dot.
- **Terminal Green** (`{colors.terminal-green}` — `#27c93f`): zoom dot.

These appear only inside `{component.terminal-card}` and have no other use.

### Focus
- **Focus Ring** (`{colors.focus-ring}` — `rgba(59,130,246,0.5)`): translucent blue browser-default focus ring around interactive elements. The only blue in the system.

## Typography

### Font Family
- **SF Pro Rounded** (display headings) — Apple's rounded geometric sans, used at weights 500 and 600 for headlines from `{typography.display-xl}` (36px) down to `{typography.heading-lg}` (24px). Falls back to `system-ui` → `-apple-system`.
- **ui-sans-serif** (body, links, buttons, captions) — the operating system's default sans-serif. Carries every non-display text role at 12–20px. Falls back through `system-ui` and platform emoji families.
- **ui-monospace** (code, install snippet, command tags) — the OS default monospace. Used inside the terminal mockup, the inline `curl` install pill, and any inline `<code>` formatting. Falls back to SFMono-Regular → Menlo → Monaco → Consolas.

The pairing of SF Pro Rounded display + system sans body + system mono code is intentionally "stock Apple" — the design decision is to not have a typography decision. Branded display faces would compete with the system's documentation feel.

### Hierarchy

| Token | Size | Weight | Line Height | Letter Spacing | Use |
|---|---|---|---|---|---|
| `{typography.display-xl}` | 36px | 500 | 1.11 | 0 | Hero headline ("The easiest way to build with open models") |
| `{typography.display-lg}` | 30px | 500 | 1.2 | 0 | Major section headlines ("Pricing", "Frequently asked questions") |
| `{typography.heading-lg}` | 24px | 600 | 1.33 | 0 | Section subheading inside body ("Automate your work", "Start local. Scale cloud.") |
| `{typography.heading-md}` | 20px | 500 | 1.4 | 0 | Pricing tier name ("Free", "Pro", "Max"), card title |
| `{typography.heading-sm}` | 18px | 500 | 1.56 | 0 | FAQ question label, in-card subtitle |
| `{typography.body-md}` | 16px | 400 | 1.5 | 0 | Default body, FAQ answers, paragraph copy |
| `{typography.body-strong}` | 16px | 500 | 1.5 | 0 | Inline emphasis, primary-nav link |
| `{typography.body-sm}` | 14px | 400 | 1.43 | 0 | Feature bullet ("Access larger models on data-center-grade hardware"), footer link |
| `{typography.body-sm-strong}` | 14px | 500 | 1.43 | 0 | Button label, pricing-card eyebrow ("Solve harder tasks, faster") |
| `{typography.caption-sm}` | 12px | 400 | 1.33 | 0 | Footer copyright row, smallest meta text |
| `{typography.code-md}` | 16px | 400 | 1.5 | 0 | Install-snippet `curl` line, in-terminal command |
| `{typography.code-sm}` | 14px | 400 | 1.43 | 0 | Terminal output line, inline `<code>` chips |
| `{typography.button-md}` | 14px | 500 | 1 | 0 | Every button label across the system |

### Principles
The typography is built for legibility at small sizes on a flat-white canvas. SF Pro Rounded's softened terminals on the heading face do almost all of the brand expression; everything below 20px collapses into the operating system's default sans, which renders identically to the way docs.ollama.com and the Ollama CLI's own help text would appear in a terminal. There is almost no letter-spacing variation, no display-only weights, no italic, and the heading-to-body ratio compresses tightly (36 → 30 → 24 → 20 → 16) so the page reads as a single readable column rather than a marketing pyramid.

### Note on Font Substitutes
SF Pro Rounded is Apple-licensed and ships only on macOS/iOS. On other systems it falls back to `system-ui` (Segoe UI / Roboto / DejaVu Sans depending on platform) — Ollama explicitly accepts that the heading face will look slightly different on Windows/Linux. The closest open-source substitute is **Nunito** (rounded geometric sans, weights 500/600). For the body face, **Inter** is a near-perfect match for `system-ui` rendered metrics. For code, **JetBrains Mono** or **Fira Code** are the canonical open-source substitutes for `ui-monospace`.

## Layout

### Spacing System
- **Base unit:** 8px (with finer 2/4/6px steps available for tight inline gaps)
- **Tokens (front matter):** `{spacing.xxs}` (2px) · `{spacing.xs}` (4px) · `{spacing.sm}` (8px) · `{spacing.md}` (12px) · `{spacing.lg}` (16px) · `{spacing.xl}` (24px) · `{spacing.xxl}` (32px) · `{spacing.section}` (88px)
- **Universal section rhythm:** every page uses `{spacing.section}` (88px) as the vertical gap between major content blocks (hero → automate → start local/scale cloud → your data stays yours → get-started footer call). This is the single largest spacing token in the system and it is used liberally.
- **Card internal padding:** pricing cards sit at `{spacing.xxl}` (32px) all around; FAQ rows use `{spacing.lg}` (16px) vertical with no horizontal padding.

### Grid & Container
- **Max width:** ~720px content column on the home page (the whole page is laid out as a single narrow reading column with optional 2-column splits inside specific sections).
- **Pricing grid:** 3-up cards at desktop with a max content width of ~960px; collapses to 1-up below 768px.
- **Automate-your-work split:** desktop 50/50 left-text/right-terminal-mockup; mobile stacks vertical with the terminal below the text.
- **FAQ:** single-column stacked rows, full-width within the 720px content column.
- **Footer:** single-row of small body-sm links, center-aligned at desktop, wrapping to two rows on narrow screens.

### Whitespace Philosophy
Whitespace is the entire layout. Sections are separated by 88px of plain white air, never by decorative dividers, never by colored bands. Inside a section, content sits in a tight reading column with no decorative columns, callout boxes, or lifted cards. The site treats the page as a long-form Markdown document, and the air between sections is the equivalent of a blank line in Markdown source.

## Elevation & Depth

| Level | Treatment | Use |
|---|---|---|
| 0 — Flat | No border, no shadow | Hero, automate-your-work, your-data-stays-yours, footer — the dominant treatment across the page |
| 1 — Hairline border | 1px solid `{colors.hairline}` | Pricing cards, FAQ row dividers, terminal mockup card |
| 2 — Inverted dark | `{colors.surface-dark}` fill | Dark "Max" pricing card and dark CTA strip — the system's only "elevated" surfaces use color, not shadow |

The system has no drop-shadow elevation at all. Nothing lifts, nothing floats, nothing layers. The only depth cue beyond hairline borders is the single dark surface used on the highest-tier pricing card to draw attention to it.

### Decorative Depth
The site has effectively zero decorative depth in the traditional sense. The "depth" comes entirely from two recurring devices:
- **The hand-drawn llama mascot** — appearing once at the top of the hero, once at the top of each pricing card, and once next to the lock icon in the "Your data stays yours" section. It is the only illustration in the system.
- **A single line-drawn lock icon** — used in the data-privacy section. Stroke-only, no fill, drawn in `{colors.ink}`.

## Shapes

### Border Radius Scale

| Token | Value | Use |
|---|---|---|
| `{rounded.none}` | 0px | Nav, footer, FAQ row dividers — flat structural lines |
| `{rounded.sm}` | 6px | Inline code chips, command tags |
| `{rounded.md}` | 8px | Rare medium-radius surfaces (e.g., dropdown panels) |
| `{rounded.lg}` | 12px | Pricing cards, terminal mockup card |
| `{rounded.full}` | 9999px | Every button, every pill input, install-snippet pill, search pill, traffic-light dots |

The dominant shape vocabulary is just two values: pills (`{rounded.full}`) for everything interactive and 12px (`{rounded.lg}`) for the few cards in the system. There are no medium-radius "soft cards" — surfaces are either pills or rectangles with corners large enough to read as deliberately soft.

### Photography Geometry
There is no photography. The only image-like elements are:
- **The llama mascot** — a hand-drawn line illustration, ~80–120px on the hero, ~32–48px when it appears as a pricing-card eyebrow icon.
- **The lock icon** — single stroke line drawing in the privacy section.
- **macOS traffic-light dots** — three filled circles at 12px (`{rounded.full}`) inside the terminal mockup card.

## Components

> **No hover states documented** per system policy. Each spec covers Default and Active/Pressed only.

### Buttons

**`button-primary`** — the universal Ollama CTA
- Background `{colors.primary}`, text `{colors.on-primary}`, type `{typography.button-md}`, padding `8px 20px`, height `36px`, rounded `{rounded.full}`.
- Used for "Download" (top nav), "Sign in" (top nav, paired with Download), "Create account", "Get Pro", "Get Max" — every primary action in the system.
- Pressed state lives in `button-primary-active` — background drops to `{colors.ink-deep}`.

**`button-secondary`** — outline alternative on light canvas
- Background `{colors.canvas}`, text `{colors.ink}`, 1px solid `{colors.hairline-strong}`, type `{typography.button-md}`, padding `8px 20px`, height `36px`, rounded `{rounded.full}`.
- Used as a secondary affordance — e.g., the "Sign in" pill in the top nav when paired with the black "Download" pill, "See more apps →" arrow link in compact form.

**`button-pill-on-dark`** — white pill on dark surface
- Background `{colors.canvas}`, text `{colors.ink}`, type `{typography.button-md}`, rounded `{rounded.full}`.
- Sits inside the dark "Max" pricing card as the "Get Max" CTA — inverts the standard primary so the dark card itself becomes the visual anchor and the white pill reads as the CTA.

**`button-disabled`**
- Background `{colors.surface-soft}`, text `{colors.mute}`, rounded `{rounded.full}` — flat soft gray.

### Inputs & Forms

**`search-pill`** + **`search-pill-focused`**
- Default: background `{colors.surface-soft}`, text `{colors.ink}`, type `{typography.body-sm}`, padding `8px 16px`, height `36px`, rounded `{rounded.full}`. Anchored in the center of the primary nav with a small magnifier icon prefix and "Search models" placeholder.
- Focused: background flips to `{colors.canvas}` and the browser-default `{colors.focus-ring}` translucent blue ring appears.

**`text-input`** + **`text-input-focused`**
- Default: background `{colors.canvas}`, 1px solid `{colors.hairline}`, type `{typography.body-md}`, padding `8px 16px`, height `40px`, rounded `{rounded.full}`.
- Focused: 1px ink border + browser-default focus ring.

**`install-snippet`** — the signature install pill
- Background `{colors.surface-soft}`, text `{colors.ink}` rendered in `{typography.code-md}`, padding `12px 20px`, height `48px`, rounded `{rounded.full}`.
- Contains the literal `curl -fsSL https://ollama.com/install.sh | sh` install command with a small copy-icon at the right edge. Sits directly below the hero headline as the page's most prominent "CTA."

**`command-tag`** — small inline command chip
- Background `{colors.surface-soft}`, text `{colors.ink}` in `{typography.code-sm}`, padding `6px 12px`, rounded `{rounded.full}`.
- Used inside the "Automate your work" section for the `ollama launch openclaw` example chip and similar inline-command demos.

### Cards & Containers

**`terminal-card`** — the home page's only "product preview"
- Container: background `{colors.canvas}`, 1px solid `{colors.hairline}`, padding `{spacing.lg}` (16px), rounded `{rounded.lg}`.
- Header: three `{component.terminal-traffic-lights}` dots (red/yellow/green at 12px) anchored to the top-left of the card.
- Body: terminal output rendered in `{typography.code-sm}` with comments in `{colors.mute}` and active commands in `{colors.ink}`.

**`terminal-traffic-lights`**
- Three 12px filled circles at `{rounded.full}`: `{colors.terminal-red}`, `{colors.terminal-yellow}`, `{colors.terminal-green}`. Sits as a row of three with `{spacing.xs}` gaps between dots inside the terminal card header.

**`pricing-card`** — Free / Pro tiers
- Container: background `{colors.canvas}`, 1px solid `{colors.hairline}`, padding `{spacing.xxl}` (32px), rounded `{rounded.lg}`.
- Layout: small llama mascot icon (~32px) at top, tier name in `{typography.heading-md}`, one-line tier description, large price in `{typography.display-lg}` (`$0` / `$20`), single `{component.button-primary}` CTA, divider, `{typography.body-sm-strong}` "Everything in Free, plus:" header, list of `{component.feature-bullet}` rows.

**`pricing-card-dark`** — Max tier (inverted)
- Identical layout to `pricing-card` but with `{colors.surface-dark}` background, `{colors.on-dark}` text, `{colors.on-dark-mute}` secondary text, and `{component.button-pill-on-dark}` CTA. The inversion is the system's single "look here" cue.

**`feature-bullet`** — pricing card list item
- Inline `✓` checkmark at `{colors.ink}` followed by `{typography.body-sm}` text in `{colors.charcoal}`. No background, no border, just stacked rows with `{spacing.sm}` between them.

**`faq-row`** — `/pricing` FAQ entry
- Container: background `{colors.canvas}`, padding `16px 0`, 1px bottom border `{colors.hairline}`.
- Question: `{typography.heading-sm}` (18px / 500) in `{colors.ink}`.
- Answer: `{typography.body-md}` (16px / 400) in `{colors.body}`, sitting directly below the question with `{spacing.xs}` gap. Always expanded — no accordion collapse.

**`cta-strip-dark`** — rare dark CTA band
- Background `{colors.surface-dark}`, text `{colors.on-dark}` in `{typography.heading-lg}`, padding `24px 32px`, rounded `{rounded.lg}`. Used sparingly between sections.

### Inline

**`link-inline`** — body-prose anchor link
- `{colors.ink}` text with underline. Default decoration is `text-decoration: underline`.

**`link-mute`** — secondary anchor in long-form prose
- `{colors.body}` text with underline appearing on default — used in FAQ answers ("see [hello@ollama.com](mailto:)") and footer.

### Navigation

**`primary-nav`**
- Background `{colors.canvas}`, text `{colors.ink}`, height 56px, type `{typography.body-sm-strong}`, rounded `{rounded.none}`.
- Layout (desktop): llama icon (left) followed by "Models · Docs · Pricing" text links, centered `{component.search-pill}`, and a right cluster of "Sign in" + black `{component.button-primary}` "Download".

**Top Nav (Mobile)**
- Llama icon at left, hamburger drawer trigger at right. Search pill expands to full-width when triggered. The drawer lists "Models · Docs · Pricing · Sign in · Download" stacked vertically with `{spacing.lg}` row gaps.

### Footer

**`footer-section`**
- Background `{colors.canvas}`, 1px top border `{colors.hairline}`, padding `32px 24px`, type `{typography.caption-sm}` `{colors.body}`.
- Single horizontal row of small links: "Download · Blog · Docs · GitHub · Discord · X · Contact · Privacy · Terms" + a "© 2026 Ollama" copyright at the right edge. Wraps to two rows on narrow screens.

## Do's and Don'ts

### Do
- Treat the page like a Markdown document: single reading column, plenty of `{spacing.section}` air between sections, no decorative dividers.
- Use `{component.button-primary}` (black pill) for every primary action. There is no green, no blue, no brand-tinted CTA.
- Default to `{rounded.full}` for any interactive element. Cards get `{rounded.lg}` (12px) and that is the only exception.
- Use `{typography.display-xl}` SF Pro Rounded for the hero headline and `{typography.body-md}` system sans for everything else. Avoid intermediate display sizes.
- Reserve `{component.pricing-card-dark}` (the inverted dark surface) for exactly one "look here" moment per page — never use it twice.
- Render install commands and CLI examples inside `{component.install-snippet}` or `{component.terminal-card}` with `{typography.code-md}` / `{typography.code-sm}`. Code is a first-class component.
- Keep the llama mascot the only illustration in the system. It is the brand.

### Don't
- Don't introduce gradients, drop shadows, or atmospheric backgrounds. The canvas is pure `{colors.canvas}`.
- Don't add brand colors. The system is `{colors.primary}` (black) on `{colors.canvas}` (white) with `{colors.body}` (gray) text. That is it.
- Don't soften pills or sharpen cards — pills stay `{rounded.full}`, cards stay `{rounded.lg}`. Don't introduce `{rounded.md}` for buttons or `{rounded.full}` for cards.
- Don't lift cards with shadows. Use a 1px `{colors.hairline}` border or invert to `{colors.surface-dark}` — those are the only two card treatments.
- Don't replace `ui-sans-serif` with a branded display body face. The system relies on `system-ui` rendering to feel native.
- Don't fill long-form pages with marketing chrome. FAQ answers stay in `{colors.body}` body-md prose with no decorative containers.

## Responsive Behavior

### Breakpoints

| Name | Width | Key Changes |
|---|---|---|
| desktop-large | 1280px+ | Default desktop — 720px content column, 3-up pricing grid |
| desktop | 1024px | Same layout; nav remains horizontal |
| tablet | 850px | Pricing collapses from 3-up to 2-up + 1; nav search pill compresses |
| tablet-narrow | 768px | Pricing collapses to 1-up stacked; primary nav becomes hamburger |
| mobile | 640px | Hero headline drops from `{typography.display-xl}` (36px) to ~28px; install-snippet wraps; section padding tightens |

### Touch Targets
All interactive elements meet WCAG AA at the 36–40px height range. `{component.button-primary}` and `{component.button-secondary}` sit at 36px height with 20px horizontal padding, giving an effective tappable area of ~36×80px which exceeds the 44×44px AAA threshold via the inline padding. `{component.text-input}` sits at 40px. `{component.search-pill}` sits at 36px height with 16px padding. Footer links use `{typography.caption-sm}` (12px) but receive ~12px line-height + ~8px vertical padding for a tappable row of ~32–36px.

### Collapsing Strategy
- **Primary nav:** desktop horizontal → tablet-narrow hamburger drawer at 768px. The black "Download" CTA stays visible at all widths; it never collapses into the menu.
- **Search pill:** desktop fixed width ~360px → tablet compressed to ~240px → mobile collapses to icon-only with a full-width overlay on tap.
- **Pricing grid:** 3-up → 2+1 → 1-up stacked at 850, 768, and below. The dark "Max" card stays in its inverted treatment at every breakpoint.
- **Automate-your-work split:** desktop 50/50 → tablet stacks vertical with text above terminal mockup.
- **Hero headline:** `{typography.display-xl}` (36px) at desktop, scaling to ~28px at mobile with line-height holding at ~1.15.
- **Section spacing:** `{spacing.section}` (88px) desktop → 64px tablet → 48px mobile.
- **Install-snippet pill:** wraps `curl` text to a second line on narrow screens rather than truncating; the copy-icon stays anchored to the right edge.

### Image Behavior
The only image asset is the llama mascot (raster PNG at multiple resolutions: 16/32/48/64/180/192/512px). It is rendered at fixed pixel sizes on the hero and pricing cards rather than scaling responsively — the brand asset is treated like a logo, not a hero image.

## Iteration Guide

1. Focus on ONE component at a time. Pull its YAML entry from the front matter and verify every property resolves.
2. Reference component names and tokens directly (`{colors.primary}`, `{component.button-primary-active}`, `{rounded.full}`) — do not paraphrase.
3. Run `npx @google/design.md lint DESIGN.md` after edits — `broken-ref`, `contrast-ratio`, and `orphaned-tokens` warnings flag issues automatically.
4. Add new variants as separate component entries (`-active`, `-disabled`, `-focused`) — do not bury them inside prose.
5. Default body to `{typography.body-md}`; reach for `{typography.body-sm}` for footer/utility text; reserve `{typography.display-xl}` strictly for the page-top headline.
6. Keep `{colors.primary}` scarce per viewport — there should be at most one black pill per fold (counting nav, hero CTA, and pricing-card CTA together). The design's restraint is the design.
7. When introducing a new component, ask whether it can be expressed with the existing pill + flat-card + terminal-mockup vocabulary before adding new tokens. The system's strength is that it almost never needs new ones.

## Known Gaps

- **Mobile screenshots not captured** — responsive behavior synthesizes Ollama's known mobile pattern (hamburger drawer, 1-up pricing stack, install-snippet wrap) from desktop evidence and the extracted breakpoint stack.
- **Hover states not documented** by system policy.
- **Form field styling** beyond search and install-snippet is not present in the captured surfaces — there is no visible long-form form on the home or pricing pages.
- **Authenticated chrome** (account dropdown, billing settings, model dashboard) not in the captured pages.
- **Models / Docs pages** not in the captured set — those surfaces likely add a sidebar and a docs typography tier that this document does not describe.
