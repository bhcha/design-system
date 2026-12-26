/** Next 없이(React·Vite) 쓸 수 있다고 보증하는 레지스트리 항목. 단위 테스트와 예제 동기화가 함께 쓴다. */
export const STATIC_TARGETS = [
  "theme-static", "static-link",
  "app-shell", "side-nav", "side-panel", "icon-button", "button-link", "popover", "textarea",
  "global-nav", "context-menu", "selection-toolbar", "video-player", "guided-tour", "help-overlay",
  // #23 — 온보딩 · 연결 · 대화
  "alert", "sonner", "button", "avatar", "dropdown-menu", "spinner", "card", "radio-card", "badge",
  "separator", "item", "alert-dialog", "dialog", "checkbox", "switch", "install-snippet", "tooltip",
  "skeleton", "form-field", "input", "select", "scroll-area", "empty-state", "collapsible",
  "definition-list", "table", "label",
  // #19 — 대화 메시지
  "chat-message",
  // #20 — 대화 입력기
  "chat-composer",
  // #22 — 붙여넣기 전용 비밀 입력
  "secret-input",
  // #21 — Google 로그인 버튼
  "google-sign-in-button",
  // #26 — 셸 · 연결 · 대화
  "bullet-list", "empty", "input-group", "sidebar", "density", "sheet", "choice-card", "count-badge",
  "field", "result-callout",
  // #24 — 어두운 테마 범위
  "theme-scope",
  // #27 — 그림을 눌러 고르는 썸네일
  "thumbnail-button",
  // #29 — 데스크톱 창 상단 띠
  "window-titlebar",
  // #40 — 한 상자 안에서 하나를 고르는 행 목록
  "radio-list",
  // #41 — 진행 막대와 단계 막대
  "progress",
  // #52 — 안내 · 광고 띠
  "promo-banner",
  // 앱 톤 — 데스크톱 앱 화면
  "tone",
  // #66 — 대화 본문의 마크다운
  "markdown-body",
  // #102 — 펼칠 때 읽는 트리
  "tree-view",
  // #104 — 마크다운 편집기 표면
  "markdown-editor",
  // #103 — 상세 화면의 탭 · 고르기 · 코드 보기
  "tabs", "combobox", "command", "code-viewer",
  // #125 — 음성 메모 파형
  "audio-waveform",
];
