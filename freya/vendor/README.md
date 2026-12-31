# Freya 접근성 패치

현재 고정한 [freya-core 0.5.2](https://crates.io/crates/freya-core/0.5.2)의 [원본](https://github.com/marc2332/freya/tree/337c72dea1d15e6700f60772b9a869396d4d5bc5/crates/freya-core)과 [MIT 라이선스](freya-core/LICENSE)를 보관한다. 배포된 .crate 파일의 SHA-256은 `a7dbc32481ad013899760d0c0cf1bd56865ecbc19de9df2daa67e9205587668d`이다. 배포본에서 src와 정규화된 Cargo.toml을 가져오고 사용하지 않는 테스트·벤치마크·개발 의존성과 배포용 설명을 제외했다.

[트리 생성부](freya-core/src/accessibility/tree.rs) 한 곳에서 ComboBox와 Slider에 명시한 이름이 있으면 선택값이나 시간으로 덮어쓰지 않는다. 이름이 없는 경우의 대체 동작과 다른 역할은 그대로 둔다. 원본은 빌더에서 이름과 값을 모두 지정해도 OS로 보내는 트리를 만들면서 값을 이름에 복사한다.

[워크스페이스](../Cargo.toml)의 `[patch.crates-io]`는 이 루트에서 빌드하는 앱에 적용된다. 다른 Cargo 워크스페이스가 ui를 직접 의존하면 **그 루트**에서도 같은 패치를 지정해야 한다. 로컬 Cargo 캐시는 수정하지 않는다.

업스트림에서 해결하면 버전 갱신 때 패치와 exclude를 제거하고 잠금 파일을 갱신한다. `npm run freya:compare:headless`로 Select 16개 장면의 이름·표시값·Tab 이동·포인터·키보드 검사와 영상 탐색 막대의 포커스·시각 변경 후 이름과 값 검사가 통과하면 이 사본을 지운다. 그 전에 버전이 바뀌면 새 배포본과 라이선스를 확인한 뒤 같은 조건만 다시 적용한다.
