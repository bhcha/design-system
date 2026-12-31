# Freya 네이티브 디자인 시스템

웹과 Tauri는 React 구현을 공유한다. Freya는 같은 [공통 명세](../foundation/README.md)에서 토큰·컴포넌트 목록·검사 입력을 받아 Rust로 그린다. 웹뷰나 네트워크 연결 없이 갤러리를 실행할 수 있다.

[실행 화면 비교](evidence/README.md) · [공개 ID별 구현](bindings.lock.json) · [공통 명세](../foundation/README.md) · [시각 기준](../design.md)

## 실행

Node 22, rustup, Playwright Chromium을 사용한다. Rust 버전은 [rust-toolchain.toml](rust-toolchain.toml)에 고정되어 있다. Linux 패키지 목록은 [검증 워크플로](../.github/workflows/freya.yml)에 있다. 네이티브 창 비교에는 X11, Xvfb, xauth, xwininfo, xwd, FFmpeg가 필요하다. 영상 예제는 저장소의 무음 WebM을 FFmpeg로 디코딩한다.

저장소 루트에서 실행한다.

```sh
npm ci
npx playwright install chromium
npm run freya:sync
cd freya
cargo run --locked -p gallery
cargo run --locked -p gallery -- sidebar --base --light
cargo run --locked -p gallery -- button '{"variant":"outline","size":"sm","children":"저장하기"}'
cargo run --locked -p gallery -- rich-text-editor
cargo run --locked -p gallery -- video-player
```

인자를 생략하면 알림 설정 화면을 연다. 기본값은 앱 톤과 어두운 화면이다. `--base`는 기본 톤, `--light`는 밝은 화면, `--bare`는 표본 바깥 여백 제거다. 첫 인자에는 [설치 항목 이름](crates/gallery/src/items.in)을 쓴다. 선택적인 JSON 인자는 해당 장면이 해석하는 입력이다. 모든 React prop을 JSON으로 전달하는 API는 제공하지 않는다.

## 어디에서 고치나

| 대상 | 정본 또는 구현 |
|---|---|
| 색·크기·서체·간격·모션 | [globals.css](../src/app/globals.css)와 [공통 명세](../foundation/) |
| 컴포넌트의 공개 입력과 동작 | [interfaces.json](../foundation/interfaces.json), [공통 장면](../tools/foundation/) |
| 네이티브 컴포넌트 | [ui](crates/ui/src/)와 [forms](crates/ui/src/forms/), [display](crates/ui/src/display/), [navigation](crates/ui/src/navigation/) |
| 네이티브 표본 | [gallery](crates/gallery/src/scenes/), 각 모듈의 `demo` |
| 글꼴과 라이선스 | [SOURCES.md](assets/fonts/SOURCES.md), [아이콘 라이선스](crates/ui/icons/LICENSE) |

조합에 필요한 React 하위 슬롯에는 Rust의 구조체 필드·빌더·함수 또는 부모 컴포넌트의 렌더링 코드가 대응한다. 예를 들어 `DialogTitle`은 `Dialog::title`로 설정하고 `Surface`에서 그린다. `Checkbox`는 부모의 값을 받아 사용자 요청을 `on_change`로 보낸다. 실제 창과 테스트가 같은 장면 함수를 사용한다.

폼에서는 `ui::forms::DatePicker`를 그대로 쓰면 기존 `outline` 버튼으로 표시된다. 크기나 오류 상태를 지정하려면 먼저 `.variant(...)`를 호출한다. `DatePickerVariant`는 `ui::forms`에서, `ButtonSize`는 `ui::button`에서 가져온다.

- 기본 폼에 오류 표시 — `picker.variant(DatePickerVariant::Outline).invalid(true)`
- 도구 모음의 작은 버튼 — `picker.variant(DatePickerVariant::Ghost).size(ButtonSize::Sm)`

## 자동 동기화

1. `npm run freya:watch`를 켜면 저장할 때마다 카탈로그와 공통 명세를 새로 추출한다. 여러 번 연속 저장하면 실행 중인 작업 뒤에 한 번 더 갱신한다. 한 번만 갱신할 때는 `npm run freya:sync`를 쓴다. 카탈로그 변경을 검토하고 `npm run catalog:update`를 실행할 때도 Freya 생성기를 호출한다.
2. [생성기](tools/sync.mjs)가 입력 해시와 공통 장면을 확인한다. Chromium으로 CSS 색을 해석하고 네 가지 톤·밝기 조합과 조밀한 화면의 조건별 척도를 생성한다. `palette.in`, `scale.in`, `items.in`, `bindings.lock.json`, `compare/reference/tokens.json`과 로그인 표식은 생성 결과다.
3. 새 컴포넌트는 해당 모듈의 `coverage.json`에 공개 ID와 `파일.rs#심볼`을 적고 Rust 구현·표본·검사를 함께 추가한다. 실제 동작과 접근성은 구현자가 맞춘다. 동기화는 수작업 코드를 덮어쓰지 않는다. 삭제된 ID, 중복, 누락, 존재하지 않는 심볼, 변경된 웹 입력을 확인한다.
4. `npm run freya:check`는 검토한 카탈로그와 생성 파일, 원본 글꼴 바이트, 서식, 전체 대상 Clippy 경고와 Rust 테스트를 확인한다. `npm run freya:compare`는 여기에 실제 화면과 동작 비교를 추가한다. push와 PR에서도 실행해 14일간 비교 파일을 보관한다.

## 같은 입력으로 검사하는 범위

`npm run freya:compare`는 Linux에서 실제 X11 창까지 검사한다. X11이 없는 환경에서는 `npm run freya:compare:headless`로 Chromium과 Freya 테스트 렌더러를 비교한다. 이때 실행 창 결과는 비워 두고 보고서에도 미측정으로 표시한다. CI는 항상 실제 창까지 검사한다.

| 대상 | 장면 | 비교 내용 |
|---|---:|---|
| Button | 300 | 접근성 역할과 이름, Tab, Enter·Space·포인터 클릭 각각의 활성화 횟수, 비활성·처리 중 상태와 크기·서체 |
| Checkbox · Switch | 60 · 100 | 초기, Space, 클릭 후의 상태와 변경 요청, 접근성 속성과 크기 |
| Input | 16 | 초기값 뒤에 x를 입력하고 Enter로 제출한 값, 역할과 이름, Tab, 오류·비활성 상태 |
| Select | 16 | 초기 표시 문구, 역할, Tab, 오류·비활성 상태, 끝의 비활성 항목 선택 차단과 위 항목 선택 |
| 나머지 132종 | 528 | 각 항목의 기본·앱 톤 × 밝음·어두움. 문구·순서·역할·상태·콜백·배치 중 장면에 지정한 항목 |

설치 항목 137개에 총 1,020개 장면이 있다. 첫 다섯 종류는 492개 장면에서 812쌍을 저장한다. 나머지는 [공통 표본](tools/suite/)의 초기 화면과 조작 직후를 한 쌍씩 저장한다. `results.json`의 `coverage`에서 항목별 장면 수, 조작 여부, 화면 수와 픽셀 차이를 볼 수 있다. 377개 공개 ID에는 부모가 그리는 하위 슬롯도 포함된다. 모든 공개 입력의 조합을 시험하는 것은 아니다.

[입력·선택 장면](tools/fields.mjs)은 비활성을 포함해 Select의 필드명과 선택값을 최종 접근성 트리에서 각각 확인한다. [freya-core 패치](vendor/README.md)를 사용하므로 외부 Cargo 워크스페이스에서도 루트에 같은 패치를 적용한다. OS가 실제로 낭독하는 문구까지 확인한 결과는 아니다.

작은 위치 차이나 그림자 누락은 두 화면의 전체 평균만으로 찾기 어렵다. 다음 두 검사는 허용 범위를 벗어나면 실패한다.

- [Checkbox·Switch 글자](tools/selection-label.mjs) 480쌍에서 배경과의 대비로 가중한 글자 중심을 비교한다. 가로·세로 차이는 각각 0.5px 이내, 각 화면에서 컨트롤과 글자의 세로 중심 차이는 1px 이내여야 한다.
- [패널 그림자](tools/suite/shadow.mjs)는 DatePicker·Popover·InfoPopover·HoverCard·Tooltip을 열고 네 가지 톤과 밝기 조합에서 확인한다. 패널 위치와 크기는 1px 이내여야 한다. 아래쪽 중앙 50% 너비의 16px 구간에서 양쪽 모두 그림자 명암이 있고 RGB 채널별 차이가 1 이하여야 한다.

### 하나를 고치고 비교하는 순서

1. 버튼·체크박스·스위치는 [공통 명세](../foundation/), 입력칸·선택 상자는 [필드 표본](tools/fields.mjs), 그 밖의 항목은 [기본](tools/suite/core.tsx)·[폼](tools/suite/forms.tsx)·[표시](tools/suite/display.tsx)·[탐색](tools/suite/navigation.tsx)에서 기대값과 조작을 정한다. 변경한 상태를 드러내는 입력을 양쪽 예시에 똑같이 준다.
2. `npm run freya:check` 후 예를 들어 `node freya/tools/suite/run.mjs core sidebar --all-tones`로 변경한 표본을 확인한다. 부분 실행은 `build/freya-dev/`에만 쓴다. 그룹과 항목을 지정하지 않으면 132종 전체를 검사한다.
3. [검사기](tools/suite/check.mjs)는 브라우저와 네이티브 실측을 각각 기대값과 대조한다. 예를 들어 긴 사이드바 이름과 배지는 양쪽 모두 겹치면 양쪽 모두 실패한다. `geometry`로 지정한 슬롯은 개수와 위치·크기도 양쪽에서 대조한다. 오차 한도는 1px다. 장면·단계·실측이 누락되거나 순서가 바뀌어도 실패한다. 초기 화면만 확인하는 표본은 `initialOnly`에 명시한다. 그 외 표본에서 마지막 조작까지 삭제하면 검사에 실패한다.
4. 전체 비교 명령을 돌려 오프라인 보고서에서 차이가 큰 장면을 확인한다. 화면 전체의 픽셀 차이는 참고값이다. 날짜 선택 버튼처럼 `pixels`로 지정한 지점은 두 화면의 실측 색을 각각 해당 토큰과 대조한다. 별도 네이티브 표본 274장은 파일명·크기·빈 화면·두 밝기의 이미지 중복을 확인한다.

## 어떤 결과를 볼 수 있나

| 경로 | 내용 |
|---|---|
| `build/freya/index.html` | 항목과 조작별로 검색하는 오프라인 비교 화면. 아래 명령으로 웹 카탈로그도 추가할 수 있다. |
| `build/freya/windows/` | Chromium과 독립 X11 창에서 그린 720×480 설정 화면, 좌우 비교와 픽셀 차이 |
| `build/freya/common/` | 버튼·체크박스·스위치는 240×96, 입력칸·선택 상자는 320×240의 같은 입력을 좌우로 배치 |
| `build/freya/suite/` | 공통 표본과 네이티브에 전달한 입력, 양쪽의 관찰 결과와 조작 단계별 이미지 |
| `build/freya/native/` | Freya 테스트 렌더러가 찍은 장면과 모든 설치 항목의 밝고 어두운 표본 |
| `build/freya/results.json` | 항목별 검사 범위와 장면별 크기·픽셀 차이 |
| `build/freya/bindings.json` | 이 실행에 사용한 명세 버전의 출처와 공개 ID별 구현 경로 |

[웹 카탈로그 캡처](../tools/catalog/README.md)를 만들었다면 `npm run freya:catalog -- <캡처 폴더>`로 전체 항목을 나란히 볼 수 있다. `build/freya/catalog/README.md`에서 항목을 고른다. 서로 다른 내용과 크기로 구성한 표본은 픽셀 일치율을 계산하지 않는다.

## 기존 Freya 앱에서 확인할 변경

- macOS의 실제 창은 압축된 WOFF2를 직접 읽지 못할 수 있다. `tokens`의 `window-fonts` 기능을 켜고 [갤러리처럼](crates/gallery/src/main.rs) `tokens::window_fonts::UNPACKED.iter()`의 이름·바이트를 순서대로 `with_font`에 넘긴다. 기존 `FONT_FILES`는 원본 파일이다. `cd freya` 후 `cargo run --locked -p gallery -- overview --bare --first-frame`으로 실제 첫 프레임을 확인할 수 있다.
- `Icon`에 Calendar, PanelLeft, Play, Pause, RotateCcw가 추가됐다. 모든 경우를 나열한 Rust `match`에 새 항목 또는 기본 분기를 넣는다.
- `Drawer` 손잡이는 기본으로 숨긴다. 표시하려면 `.show_swipe_handle(true)`를 붙인다. `SidePanel::resizable(main)`은 그대로 쓸 수 있다. 양축 조절이 필요한 떠 있는 패널은 `.floating_resizable(main, nav)`로 연다. 여기에 `.default_size(SidePanelSize { width: Some(480.), height: None })`, `.resize_labels("폭", "높이")`, `.on_size_change(handler)`를 지정할 수 있다.
- `VideoPlayer`의 이전·다음 버튼을 대체한 탐색 막대에 포커스를 두면 방향키는 1초, 큰 이동은 5초다. 5초·10초 간격을 쓰려면 `.seek_step(5).seek_large_step(10)`으로 지정한다. 끝으로 이동하면 마지막 프레임을 보여 주고 `on_seek`에 영상 길이를 보낸다.
- `Slider`의 PageUp·PageDown과 Shift+방향키는 기본 10만큼 이동한다. 이전 PageUp·PageDown 간격은 `.with_large_step(step * 10.)`으로 지정한다. `ChoiceList`에서 카드·칩·콤팩트 **링크**는 하나만 현재 위치로 선택하고 다시 눌러도 해제하지 않는다.
- `AppShell`의 기본 사이드바 폭은 240px, 세로 배치 전환 기준은 850px이다. `DocsShell`의 사이드바와 목차는 각각 1024px와 1280px부터 보인다. 좁은 창에는 `DocsMobileMenu`를 조합한다.
- 단독 `MillerColumns`는 768px 미만에서 한 열, 1024px 미만에서 최대 세 열을 보여 준다. 전체 계층을 이동하려면 `MillerNavigator`를 쓴다. `GraphView`의 목록 탭은 읽기 전용 표다. 노드 선택 콜백은 그래프 탭에서 동작한다.
- 외부 Cargo 워크스페이스에서 Select와 Slider의 이름과 표시값을 따로 전달하려면 [접근성 패치](vendor/README.md)를 그 워크스페이스 루트에 지정한다.

## 네이티브에서 달라지는 부분

- 그래프는 Rust에서 노드와 간선을 배치하고 코드 뷰어는 언어별 규칙으로 색을 칠한다. React Flow의 모든 편집 동작과 Shiki 문법 전체의 동등성은 측정하지 않았다.
- 리치 텍스트는 Markdown 입력·선택 영역 서식·미리보기 방식이다. HTML 편집과 브라우저 폼 제출, DOM 포털과 취소 이벤트는 웹에서 처리한다.
- 채팅 첨부와 맥락 태그는 항목당 한 줄로 배치한다. 좁은 창에서 글자로 표시하는 인라인 전송 버튼의 아래 줄 이동은 지원하지 않는다.
- 드롭다운 하위 메뉴는 공간이 있으면 옆에 표시하고 좁은 창에서는 한 면에서 앞뒤로 이동한다. 선택 목록은 트리거 위아래에 열리고 긴 목록의 스크롤 버튼은 아래쪽에 배치한다. 좁은 창의 사이드바는 본문과 전환한다.
- NativeSelect의 웹 검사는 선택 결과를 확인한다. OS 선택 창의 모양과 입력 방식은 비교하지 않는다. 복사 예제는 실제 OS 클립보드 변경을 보장하지 않는다.
- 오디오 재생, 인증, 주소 이동과 OS 창 제어는 연결한 앱이 담당한다. 영상은 호스트가 전달한 프레임과 재생 위치를 사용한다. 스트리밍과 음성 출력은 호스트에 맡긴다.
- 시뮬레이션한 조합 입력과 실제 OS의 한글 IME, 화면 낭독기, 창 끌기는 검증 범위가 다르다. 대상 OS에서 직접 확인할 항목은 [비교 결과](evidence/README.md)에 표시한다.
