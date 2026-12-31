# React와 Freya 실행 화면 비교

이 문서의 수치와 이미지는 최초 통합 때 저장한 기록이다. 현재 검사는 설치 항목 전체를 네 가지 톤·밝기 조합에서 비교한다. 최신 수치와 조작별 이미지는 실행 후 `build/freya/index.html`에서 확인한다. [현재 검사 범위와 실행법](../README.md#같은-입력으로-검사하는-범위)을 참고한다.

왼쪽은 Chromium에서 실행한 React, 오른쪽은 Linux X11 창에서 실행한 Freya다. 알림 설정에 같은 문구와 초기값을 넣고, 두 창을 각각 720×480으로 촬영했다.

![기본 밝은 화면에서 React와 Freya의 알림 설정](default-light-pair.png)

![앱 어두운 화면에서 React와 Freya의 알림 설정](app-dark-pair.png)

| 톤과 모드 | 원본 두 장 | 나란히 보기 | 차이 보기 | 평균 차이 / 255 | 차이 16 초과 |
|---|---|---|---|---:|---:|
| 기본 밝게 | [React](default-light-react.png) · [Freya](default-light-freya.png) | [비교](default-light-pair.png) | [차이](default-light-delta.png) | 1.70 | 2.10% |
| 기본 어둡게 | [React](default-dark-react.png) · [Freya](default-dark-freya.png) | [비교](default-dark-pair.png) | [차이](default-dark-delta.png) | 1.61 | 2.11% |
| 앱 밝게 | [React](app-light-react.png) · [Freya](app-light-freya.png) | [비교](app-light-pair.png) | [차이](app-light-delta.png) | 2.16 | 2.48% |
| 앱 어둡게 | [React](app-dark-react.png) · [Freya](app-dark-freya.png) | [비교](app-dark-pair.png) | [차이](app-dark-delta.png) | 1.88 | 2.44% |

각 픽셀에서 빨강·초록·파랑의 절대 차이 중 가장 큰 값을 사용한다. 평균과 16을 초과한 픽셀의 비율은 화면 전체가 분모다. 차이 이미지에서 밝은 부분은 주로 글자 윤곽과 버튼 가장자리다. 배경이 넓은 화면이므로 이 숫자로 기능 일치율을 추정할 수 없다.

## 같은 입력으로 확인한 범위

[측정 결과](summary.json)에서 검사한 공통 항목의 불일치와 빈 표본은 0건이다. 아래 비교에는 React의 실제 브라우저와 창 없이 동작하는 Freya 테스트 렌더러를 사용했다.

| 공개 ID | 장면 수 | 화면 쌍 | 검사한 항목 |
|---|---:|---:|---|
| `button/Button` | 300 | 300 | 높이, 곡률, 글자 크기·굵기·줄 높이, 역할과 이름, 처리 중·비활성 상태, Tab과 Enter·Space·클릭의 실행 횟수 |
| `checkbox/Checkbox` | 60 | 180 | 상자 크기, 역할과 이름, 읽기 전용·비활성, Tab, 초기·Space·클릭 후 값과 호출 이력, 중간 상태 |
| `switch/Switch` | 100 | 300 | 트랙·손잡이 크기, 역할과 이름, 읽기 전용·비활성, Tab, 초기·Space·클릭 후 값과 호출 이력 |

- Freya 버튼은 입력된 라벨을 이름으로 유지하고 처리 중에는 Tab으로 이동할 수 있지만 활성화되지 않는다. 버튼의 키보드·클릭 횟수는 상태에서 정한 기대값에 견주고 선택 컨트롤의 상태는 양쪽 실측값에 견준다.
- **차이 있음** — 같은 문구를 표시하는 버튼 너비의 차이는 0.40~1.48픽셀이다. 780쌍의 평균 픽셀 차이는 1.38/255다. 너비와 픽셀 차이는 측정값으로 남긴다.
- **웹 전용** — 브라우저 이벤트 취소 12건은 React에서만 측정했다. [선택 장면](../../tools/foundation/selection.mjs)과 결과의 `webOnly`에서 ID를 확인할 수 있다.

![기본 버튼](default-light-default-default-enabled.png)

![처리 중 버튼](app-light-busy.png)

![중간 상태 체크박스에 Space를 누른 뒤](checkbox-app-dark-mixed-off-1.png)

## 전체 카탈로그와 남은 차이

- 설치 항목 137개를 밝은 화면과 어두운 화면에서 한 번씩 그렸다. React 카탈로그와 Freya 대표 표본을 274쌍으로 묶었다. [공개 ID 377개](../bindings.lock.json)는 부모가 그리는 슬롯을 포함한다.
- **미측정** — 나머지 134개 항목은 내용과 크기가 다른 예제가 있어 동일 입력의 모든 상태·동작과 픽셀을 비교하지 않았다. OS의 한글 IME, 실제 화면 낭독기, 창 끌기도 대상 기기에서 확인해야 한다.
- **차이 있음** — 코드 강조, 그래프 배치, 리치 텍스트 편집, 메뉴·사이드바와 채팅 첨부 배치의 차이는 [구현 범위](../README.md#네이티브에서-달라지는-부분)에 적었다.
- **미구현** — 네이티브 라이브러리는 브라우저 HTML 편집기, 음성 스트리밍·출력, 인증 서비스나 OS 창 제어를 내장하지 않는다. 필요한 기능은 호스트 앱에 연결한다.

## 재현 기준

- React 기준 커밋 `2287a3ef8dec4c2089bc95bbea28830fd4ba2b4c`에서 `npm run catalog:check`로 확인한 공통 명세 v1을 썼다. [결과](summary.json)의 `foundation`과 `catalog`가 해당 입력의 SHA-256이다. React의 공개 ID나 토큰 값 변경은 없다.
- [버튼](../../tools/foundation/button.mjs)과 [선택 컨트롤](../../tools/foundation/selection.mjs)에서 비교한 장면 ID와 입력을 생성한다. Freya는 [실측 코드](../crates/gallery/examples/capture.rs)로 입력을 실행하고 [비교기](../tools/compare.mjs)가 기대값과 실측값을 확인한다. Tauri와 Chromium의 비교는 별도 검사다.
- 저장소 루트에서 `npm run freya:compare`를 실행하면 `build/freya/index.html`과 수치·원본·차이 이미지를 다시 만든다. 전체 표본은 웹 캡처 후 `npm run freya:catalog -- <캡처 폴더>`로 같은 파일에 추가한다.
