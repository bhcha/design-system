# 공개 컴포넌트 카탈로그와 전후 비교

컴포넌트와 속성은 `src/components/ui`, 조건별 토큰은 `src/app/globals.css`에서 고친다. 화면을 검토하는 도구는 같은 커밋에서 뽑은 `build/catalog.json`을 읽는다. React 웹과 Tauri는 기존과 같이 한 번 빌드한 웹 결과물을 공유한다. 카탈로그는 조회와 변경 확인에 쓰며 플랫폼별 코드를 생성하지 않는다.

## 변경할 때

저장소 루트에서 한 번 `npm ci`, `npm --prefix examples/tauri-vite ci`, `npx playwright install chromium`을 실행한다. 네이티브 비교에는 [Tauri 빌드 환경과 앱 창](../../README.md#웹과-tauri-동등성)이 필요하다. 두 번의 캡처는 같은 컴퓨터와 Chromium 버전에서 수행한다.

```sh
review=$(mktemp -d)
npm run catalog:capture -- "$review/before"

# 여기서 공통 명세, 구현, 사용 기준, 실제 표본과 조작 검사를 고친다.
npm run registry:build
npm run foundation:draft
diff -u foundation/interfaces.json build/interfaces.proposed.json
# 의도하지 않은 차이를 해소하고 명세와 구현이 일치하면 계속한다.
npm run foundation:web
npm run catalog:capture -- "$review/after"
npm run catalog:compare -- "$review"
npm run catalog:check
```

- [공통 명세의 입력과 비교 기준](../../foundation/README.md)을 먼저 확인한다. `catalog:update`도 공통 명세가 구현과 다르면 중단한다.
- `before`와 `after` 각각의 이름에 새 폴더를 쓴다. 이미 변경한 뒤라면 기준 커밋을 별도 작업 폴더에서 실행한다. 캡처에 실패한 폴더를 다음 비교에 재사용하지 않는다.
- `index.html`에서 항목을 검색한다. 나란히 보기, 겹쳐 보기, 차이 표시, 원본 크기와 속성·토큰·사용 기준을 확인한다. `before.html`, `after.html`은 해당 버전부터 보여준다. `changes.html`은 달라진 장면과 조건을 먼저 연다. 폴더를 통째로 보관하면 서버 없이도 볼 수 있다.
- `npm run catalog:live -- "$review"`로 로컬 주소를 열면 두 빌드를 독립적으로 조작할 수 있다. 정적 표본에서 **직접 조작**을 고른다. 창에 맞춘 실물은 검토자가 조작할 수 있고 고정된 폭의 캡처는 그대로 유지된다. 조작 상태는 자동화된 시점의 이미지를 제공한다.
- `comparison.json`에서 계약 차이와 장면별 배치, 스타일, 구성, 서로 다른 RGB 픽셀 수를 확인한다. 추가·삭제한 장면은 별도로 센다. 차이가 허용되지 않는 구조 변경은 `node tools/catalog/compare.mjs "$review" --strict`로 검증한다.
- `catalog:check`는 등록 누락, 기본값 충돌, 연결되지 않은 공개 컴포넌트, 검토 전 변경을 실패로 처리한다. 차이가 있으면 누락과 의도치 않은 변경부터 고친다. 승인할 차이만 남았을 때 `npm run catalog:update`로 `catalog.lock.json`을 갱신해 코드와 함께 커밋한다. 이 파일은 항목별 요약값이다. 줄 번호, 명세와 파일 내용 변경도 검토 대상으로 표시되므로 모든 차이가 API 호환성 문제를 의미하지는 않는다.
- `npm run check:all`로 단위 검사, 웹 빌드, 실제 Tauri 동등성, 예제 상호작용, 현재 캡처와 표본 연결을 검사한다. 결과는 `build/review/after`에 남는다. 전후의 의도된 차이 판단은 위의 비교 단계에서 한다. 제품 화면을 바꿨을 때는 루트 `npm run e2e`도 실행한다.

## 추출 규격 v1

`npm run catalog:build`로 파일을 생성한다. 비교하지 않아도 별도 소비자가 같은 구조를 읽을 수 있다.

| 키 | 원본과 의미 |
|---|---|
| `source` | Git 커밋과 입력 파일의 미커밋 여부, 본문 SHA-256. `dirty`는 src·레지스트리·잠금 파일·타입 설정 등 추출 입력 범위에 한정한다. |
| `items` | 레지스트리의 `registry:ui` 설치 단위와 포함 파일. 생성기와 등록 목록을 대조한다. |
| `publicExports` | TypeScript가 확인한 공개 이름과 선언 위치. 컴포넌트·타입·훅·스타일·상수·함수를 구분한다. |
| `components` | `설치이름/공개이름`이 식별자다. 예를 들어 `select/Select`와 `text-input/Select`는 따로 찾는다. 파일, 줄, 제네릭, 내부 타입 의존성, 변형, 함께 사용하는 컴포넌트를 기록한다. |
| `props`, `sharedProps` | 공개 속성별 유효 타입, 필수 여부, null 허용, 리터럴 선택지, 슬롯·이벤트, 선언 위치, 기본값을 보존한다. 웹 속성에는 범위 표시가 있다. React 공통 상속은 중복 저장을 피하기 위해 그룹으로 분리한다. |
| `variants`, `branches` | CVA 변형의 선택지와 선언된 기본값, 실제 적용 여부를 기록한다. 유니언마다 달라지는 타입이나 필수 여부를 따로 저장한다. |
| `specs` | 각 컴포넌트의 명세 주석. 타입이 허용하는 값 중 어떤 조합을 써야 하는지, 키보드·접근성·우선순위는 원문과 [시각 기준](../../design.md)을 확인한다. |
| `tokens`, `externalTokens` | CSS 변수의 원값·단위, 참조, 선택자와 적용 조건을 보존한다. 외부에서 주입하는 서체는 Next와 정적 빌드 출처를 기록한다. |
| `files` | 실제 유틸리티와 변형 파일이 정적으로 참조하는 토큰, 실행 중 계산되는 변수, 입력 파일 요약값. 참조 범위는 파일 단위다. |
| `coverage` | 공개 컴포넌트별 기본·보충 표본과 사용 근거. JSX에 직접 쓴 경우, 슬롯으로 전달한 경우, 부모가 내부에서 만든 경우를 구분한다. |

```js
// 유니언은 분기마다 따로 읽는다. 서로 다른 분기의 선택지를 합치지 않는다.
function propsOf(catalog, component, branchIndex = 0) {
  return Object.assign({}, ...component.inherited.map(key => catalog.sharedProps[key]),
    component.props, component.branches[branchIndex] ?? {});
}
```

- `Button.loading`을 생략하면 값이 선언되지 않은 그대로 둔다. 임의로 `false`를 넣으면 라벨 구조가 달라진다. 기본값이 표현식이면 표현식과 근거를 남기고 추측하지 않는다.
- `Button size="sm"`의 `h-control-sm`은 `--spacing-control-sm`을 거쳐 `--control-sm`을 참조한다. 원본 기준으로 기본 톤은 32px, 앱 톤은 28px이다. 사용자가 전달한 클래스나 계산된 스타일, 상위 문서 조건까지 포함한 렌더링 결과는 실제 표본으로 대조한다.

## 비교 기준 유지

기본 표본은 `src/app/design`의 실제 렌더링에서 찾는다. `baseline.json`은 추출기 도입 전 커밋에서 고정한 표본·조작 목록과 당시 측정값의 요약이다. 원본 커밋을 다시 대조할 때 목록을 검사한다. 일반 빌드나 잠금 목록 갱신으로 기준을 바꾸지 않는다. 과거 원본의 캡처와 `parity.md`를 가진 경우 `node tools/catalog/baseline.mjs <폴더> <40자리 커밋>`으로 당시 형식의 기록을 다시 확인할 수 있다.

기본 화면과 [보충 목업](supplement.tsx)은 1280×900, 320×900에서 밝게와 어둡게 촬영한다. 중첩된 문서의 슬롯도 측정한다. 기본 화면 촬영 때만 서체를 먼저 불러온다. 그래프 연결선의 라벨이 처음 표시될 때 잰 폭을 계속 사용하기 때문이다. 배포 파일과 직접 조작 화면에서는 로딩 순서를 변경하지 않는다.

공용 [동등성 검사](../../examples/tauri-vite/parity/probe.js)의 조작 상태는 각 검사에 지정한 조건에서 기록한다. 추가로 [메뉴·검색·투어](open-states.mjs)와 [확인창·알림](feedback-states.mjs)을 1280×900 Chromium에서 조작한다. 새 조작을 추가하면 해당 상태의 이름과 실제 사용하는 공개 식별자를 같이 기록한다.

각 조건의 목록, PNG 형식·크기·RGB 해시, 표본과 컴포넌트 연결을 확인한다. 배치는 촬영 영역의 위치·크기·넘침과 별도 창 속 측정 대상, 스타일은 선택한 슬롯의 속성, 구성은 슬롯 수와 표본에 연결된 항목을 비교한다. 브라우저에서 모든 공개 항목의 전후 이미지가 열리는지도 확인한다. 루트·포털처럼 독립된 화면이 없는 요소는 조합 안에서 검토한다. 이 절차로 모든 속성의 조합이나 모든 OS 입력 동작까지 보증할 수는 없다.
