# 공통 입력과 동작 명세

공통 입력을 고치려면 여기서 의도한 규칙을 정하고 각 구현과 대조한다. 이 디렉터리는 Git으로 관리한다. 빌드 출력은 언제든 다시 생성할 수 있다.

| 관리할 파일 | 책임 |
|---|---|
| [interfaces.json](interfaces.json) | 설치 항목과 공개 이름으로 만든 ID, 개별 입력과 분기, 필수 여부·선택지·기본값, 공통으로 옮길 범위 |
| [content.json](content.json) | 웹 타입에서 상속한 `children` 중 구현과 사용 표본에서 실제 콘텐츠를 받은 ID |
| [button.json](button.json) | 첫 동작 명세. 기본 역할, 전용 조합의 소유자, 크기와 서체별 토큰 참조, 활성·비활성·처리 중 상태와 측정 기준 |
| [selection.json](selection.json) | 체크박스와 스위치의 제어값, 변경 요청, 부분 선택, 비활성, 읽기 전용, 상태별 색과 치수 |
| [globals.css](../src/app/globals.css) | 토큰 값과 조건을 편집하는 단일 원본 |
| [src/components/ui](../src/components/ui) | React 웹과 Tauri의 공용 구현 |

## 변경 순서

1. [기준 표본](../tools/catalog/README.md)을 먼저 남긴다. 속성, 기본값, 분기와 상태의 의도를 명세에 쓴다. 새 컴포넌트의 사용처와 수용 기준도 정한다.
2. 웹 구현과 카탈로그 표본, 변경된 동작의 검사를 고친다. 설치 내역을 갱신한 뒤 아래 명령으로 대조한다.

```sh
npm run registry:build
npm run foundation:draft
diff -u foundation/interfaces.json build/interfaces.proposed.json
```

3. 차이가 난 필드를 검토한다. 분류 방법이 달라지면 [분류기](../tools/foundation/interfaces.mjs)와 반례를 함께 고친다. 구현이 잘못됐다면 구현을 고친다. 초안을 자동 승인하지 않는다. `catalog:update`도 명세 불일치를 건너뛸 수 없다.
4. `npm run foundation:web`으로 버튼·체크박스·스위치의 동작 명세를 검증한다. 변경 후 목업을 저장하고 비교한다. `npm run catalog:check`에서 검토가 끝난 차이만 `npm run catalog:update`로 승인하고 `npm run check:all`을 실행한다. 이 과정은 이 폴더의 파일을 덮어쓰지 않는다.
5. [Freya의 같은 입력과 기대 동작](../freya/README.md#하나를-고치고-비교하는-순서)을 갱신하고 `npm run freya:compare`로 전체 설치 항목의 검사 결과를 확인한다. X11이 없는 환경에서는 `npm run freya:compare:headless`를 쓰고 실제 창은 CI에서 확인한다.

## 공통 출력 읽기

`npm run catalog:build`는 구현에서 추출한 전체 `build/catalog.json`을 기록한다. 명세와 대조에 성공하면 다음 파일을 쓴다. 실패한 빌드에 남은 출력은 사용하지 않는다.

- `build/foundation.json`의 `version`은 1이다. `source`에 커밋, 작업 중인 변경 여부, 명세 본문과 원래 카탈로그의 요약값이 있다. `components[id]`는 공통 입력, `tokens`는 조건별 선언, `button`과 `selection`은 동작 규칙이다.
- `build/button-scenes.json`과 `build/selection-scenes.json`에는 장면별 `tone`, `scheme`, `props`와 독립적으로 기대하는 `expected`가 있다. 어댑터는 생략된 키를 유지하고 입력만 전달한다. 다른 환경에서 적용할 수 없는 조합은 미측정으로 기록한다.
- `references.tokensByItem`은 설치 항목의 파일에서 발견한 토큰이다. 항목마다 여러 컴포넌트와 상태가 섞일 수 있다. `references.composes`는 구현에서 직접 확인한 하위 컴포넌트다. 상태별 토큰 선택과 슬롯의 의미는 별도 동작 명세에서 정한다.

### 입력을 해석할 때

- 이름이 같은 컴포넌트도 `select/Select`와 `text-input/Select`처럼 ID로 구별한다. `props`는 공통 입력이고, `branches`가 있으면 각 분기가 공통 부분까지 포함한 하나의 대안이다. 분기를 합쳐 동시에 허용하지 않는다.
- `string`, `number`, `boolean`, `choice`, `slot`, `event`를 제공한다. 슬롯에 실제로 무엇을 넣는지는 사용 기준을 따른다. 이벤트는 단순 인자와 반환값이 없는 콜백만 담는다.
- `required`는 키 필수, `nullable`은 null 허용, `allowsUnset`은 필수 키에 값 미지정이 허용되는 경우다. `default` 키가 없으면 기본값을 임의로 채우지 않는다. `false`, 빈 배열, null을 그대로 보존한다. `computed`는 실행 중 결정된다.
- `web`은 웹 전용, `pending`은 의미 검토 전, `forbidden`은 해당 분기에서 금지된다. 이들은 공통 입력에서 제외한다. `requiredBindings`에 남은 필수 입력은 소비자가 별도 연결을 확인해야 한다. 웹 전체 타입과 상속 그룹은 원래 카탈로그에서 찾는다.
- 예를 들어 Card는 실제 내용을 받는다. Input에도 웹 타입의 children이 보이지만 공통 슬롯으로 제공하지 않는다. 슬롯을 추가할 때는 실제 구현과 JSX 표본을 확인한다. 상속 타입이나 필수 여부가 바뀌면 검사가 실패한다.

### 토큰과 측정 범위

선언 순서, 조건, 단위, 색 공간, 별칭과 대체 참조를 유지한다. 알 수 없는 조건이나 식은 빌드를 멈춘다. 기본 해석기는 기본·앱 톤과 밝음·어두움만 적용한다. 밀도, 입력 장치, 언어와 유틸리티별 조건은 선언에 남는다. 색 혼합과 합산은 연산식을 유지한다. 외부 서체에는 플랫폼별 연결이 필요하다.

버튼은 텍스트 모양 7종 × 크기 5종 × 활성·비활성 × 톤과 명암 4개를 그린다. 여기에 속성 생략, 처리 전, 처리 중, 비활성 우선, 보통 굵기를 네 환경에서 더 검사한다. 실제 Chromium에서 높이·곡률·글자 크기·줄 높이·굵기와 상태를 재고 300개 장면 모두에서 접근성 역할과 이름, Tab 포커스, Enter·Space·포인터 클릭 각각의 활성화 횟수를 확인한다. 측정값과 그림은 `build/foundation-web.json`, `build/foundation-web/`에 있다. 아이콘과 전용 로그인 버튼은 이 조합에 포함하지 않는다.

체크박스는 16가지, 스위치는 13가지를 두 크기로 검사하고 크기까지 생략한 예를 더한다. 네 환경을 합쳐 172개 장면이다. 각 장면의 초기 상태, Tab으로 접근한 뒤 Space를 누른 상태, 이어서 포인터로 클릭한 상태를 저장한다. 결과는 `build/selection-web.json`과 `build/selection-web/<장면 ID>-<0~2>.png`에서 확인한다.

- `onCheckedChange`는 다음 boolean을 요청한다. `internal`은 내부 상태를 쓰고, `fixed`는 부모가 제어값을 유지하며, `accept`는 부모가 요청을 반영한다. `cancel`은 웹에서만 두 번째 인자의 취소 동작을 시험한다. 공통 이벤트에는 첫 인자만 전달한다.
- `checked`는 웹의 숨은 입력 값이다. 폼 제출 내용은 별도다. `aria`는 보조기술에 노출되는 선택 상태, `calls`는 누적 요청 목록이다. 부분 선택을 유지하면 입력 값이 바뀌어도 표시는 가로선이고 상태는 `mixed`다. 읽기 전용은 Tab으로 접근할 수 있다. 비활성은 건너뛴다.
- 크기, 체크·가로선 구별, 손잡이 위치, 배경과 표시 색도 검사한다. 스위치 치수는 간격 토큰의 배수다. 이 172개는 Chromium의 독립 장면이다. 실제 Tauri 창과 Chromium은 카탈로그에 배치한 표본에서 이름, 초기 상태, 클릭과 비활성, 부분 선택 표시를 따로 확인한다.

다른 공개 컴포넌트에는 구조 검사와 기존 표본 비교가 적용된다. 새로운 동작 명세를 추가할 때는 생략 가능한 입력, 상호 배타적인 상태, 실제 토큰 참조와 검증할 조작을 정하고 실패 사례를 함께 쓴다.
