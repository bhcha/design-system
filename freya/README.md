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

## 자동 동기화

1. `npm run freya:watch`를 켜면 저장할 때마다 카탈로그와 공통 명세를 새로 추출한다. 여러 번 연속 저장하면 실행 중인 작업 뒤에 한 번 더 갱신한다. 한 번만 갱신할 때는 `npm run freya:sync`를 쓴다. 카탈로그 변경을 검토하고 `npm run catalog:update`를 실행할 때도 Freya 생성기를 호출한다.
2. [생성기](tools/sync.mjs)가 입력 해시와 공통 장면을 확인한다. Chromium으로 CSS 색을 해석하고 네 가지 톤·밝기 조합과 조밀한 화면의 조건별 척도를 생성한다. `palette.in`, `scale.in`, `items.in`, `bindings.lock.json`, `compare/reference/tokens.json`과 로그인 표식은 생성 결과다.
3. 새 컴포넌트는 해당 모듈의 `coverage.json`에 공개 ID와 `파일.rs#심볼`을 적고 Rust 구현·표본·검사를 함께 추가한다. 실제 동작과 접근성은 구현자가 맞춘다. 동기화는 수작업 코드를 덮어쓰지 않는다. 삭제된 ID, 중복, 누락, 존재하지 않는 심볼, 변경된 웹 입력을 확인한다.
4. `npm run freya:check`는 검토한 카탈로그와 생성 파일, 원본 글꼴 바이트, 서식, Rust 테스트를 확인한다. `npm run freya:compare`는 여기에 실제 화면과 동작 비교를 추가한다. push와 PR에서도 실행해 14일간 비교 파일을 보관한다.

## 같은 입력으로 검사하는 범위

`npm run freya:compare`는 Linux에서 실제 X11 창까지 검사한다. X11이 없는 환경에서는 `npm run freya:compare:headless`로 Chromium과 Freya 테스트 렌더러를 비교한다. 이때 실행 창 결과는 비워 두고 보고서에도 미측정으로 표시한다. CI는 항상 실제 창까지 검사한다.

| 대상 | 장면 | 비교 내용 |
|---|---:|---|
| Button | 300 | 접근성 역할과 이름, Tab, Enter·Space·포인터 클릭 각각의 활성화 횟수, 비활성·처리 중 상태와 크기·서체 |
| Checkbox · Switch | 60 · 100 | 초기, Space, 클릭 후의 상태와 변경 요청, 접근성 속성과 크기 |
| Input | 16 | 초기값 뒤에 x를 입력하고 Enter로 제출한 값, 역할과 이름, Tab, 오류·비활성 상태 |
| Select | 16 | 초기 표시 문구, 역할, Tab, 오류·비활성 상태, 끝의 비활성 항목 선택 차단과 위 항목 선택 |

[입력·선택 장면](tools/fields.mjs)은 기본·앱 톤과 밝기 네 조합에서 빈 값, 값 지정, 오류, 비활성을 검사한다. 두 구현이 똑같이 잘못 동작해도 실패하도록 기대 동작을 별도로 검사한다. 다섯 종류의 492개 장면에서 812쌍을 저장한다. 픽셀 차이는 측정값이며 동작 검사와 구분한다. 모든 설치 항목의 밝고 어두운 표본은 파일명, 크기, 빈 화면, 두 모드의 이미지 중복을 확인한다.

**알려진 차이** — Select의 필드명은 Chromium의 접근성 이름, Freya의 접근성 노드 빌더에서는 설명에 있다. 이 차이는 `results.json`의 `labelDifferences`에 장면별로 남긴다. 이름과 설명이 모두 사라지면 실패한다. 빌더 측정만으로 OS가 최종적으로 읽어 주는 문구를 판정할 수 없다.

## 어떤 결과를 볼 수 있나

| 경로 | 내용 |
|---|---|
| `build/freya/index.html` | 오프라인에서 검색할 수 있는 실행 창·공통 화면 비교. 전체 표본은 아래 명령으로 추가한다. |
| `build/freya/windows/` | Chromium과 독립 X11 창에서 그린 720×480 설정 화면, 좌우 비교와 픽셀 차이 |
| `build/freya/common/` | 버튼·체크박스·스위치는 240×96, 입력칸·선택 상자는 320×240의 같은 입력을 좌우로 배치 |
| `build/freya/native/` | Freya 테스트 렌더러가 찍은 장면과 모든 설치 항목의 밝고 어두운 표본 |
| `build/freya/results.json` | 장면별 동작 불일치, 접근성 이름 차이, 너비와 픽셀 차이 |
| `build/freya/bindings.json` | 이 실행에 사용한 명세 버전의 출처와 공개 ID별 구현 경로 |

[웹 카탈로그 캡처](../tools/catalog/README.md)를 만들었다면 `npm run freya:catalog -- <캡처 폴더>`로 전체 항목을 나란히 볼 수 있다. `build/freya/catalog/README.md`에서 항목을 고른다. 서로 다른 내용과 크기로 구성한 표본은 픽셀 일치율을 계산하지 않는다.

## 네이티브에서 달라지는 부분

- 그래프는 Rust에서 노드와 간선을 배치하고 코드 뷰어는 언어별 규칙으로 색을 칠한다. React Flow의 모든 편집 동작과 Shiki 문법 전체의 동등성은 측정하지 않았다.
- 리치 텍스트는 Markdown 입력·선택 영역 서식·미리보기 방식이다. HTML 편집과 브라우저 폼 제출, DOM 포털과 취소 이벤트는 웹에서 처리한다.
- 채팅 첨부와 맥락 태그는 항목당 한 줄로 배치한다. 좁은 창에서 글자로 표시하는 인라인 전송 버튼의 아래 줄 이동은 지원하지 않는다.
- 하위 메뉴는 한 면에서 앞뒤로 이동한다. 선택 목록은 트리거 위아래에 열리고 긴 목록의 스크롤 버튼은 아래쪽에 배치한다. 좁은 창의 사이드바는 본문과 전환한다.
- 오디오 재생, 인증, 주소 이동과 OS 창 제어는 연결한 앱이 담당한다. 영상은 호스트가 전달한 프레임과 재생 위치를 사용한다. 스트리밍과 음성 출력은 호스트에 맡긴다.
- 시뮬레이션한 조합 입력과 실제 OS의 한글 IME, 화면 낭독기, 창 끌기는 검증 범위가 다르다. 대상 OS에서 직접 확인할 항목은 [비교 결과](evidence/README.md)에 표시한다.
