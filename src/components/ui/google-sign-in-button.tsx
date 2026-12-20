import { Button, type ButtonProps } from "@/components/ui/button"

/**
 * GoogleSignInButton — 사용자가 Google 로그인을 고르는 자리의 버튼. design.md 적용 차이 19.
 * Button 의 variant="google" · size="google" 을 고정하고 문구를 고른다. 실제 로그인(OAuth · GIS)은 하지 않는다.
 *
 * 해부도
 *   button[data-slot=button][data-brand=google]
 *   [ G(배경 이미지, 왼쪽 12px · 20px) ][ 10px ][ 문구([data-slot=button-label]) ][ 12px ], 높이 40px.
 *   로고는 요소가 아니라 버튼의 배경(ui-google-mark)이다. 처리 중에는 Button 의 덮개(스피너)가 문구 자리에 얹힌다.
 *
 * 토큰 — design.md 적용 차이 19
 *   면 brand-google-fill(#ffffff) · 안쪽 1px 테두리 brand-google-stroke(#747775) · 글자 brand-google-ink(#1f1f1f)
 *   hover · 눌림 · 비활성 면 brand-google-neutral(#f2f2f2). 넷 다 이 버튼 전용이다.
 *   로고와 여백 ui-google-mark(globals.css — Google 내려받기 묶음의 표준 색 "G" 그대로) · 높이 h-control-lg ·
 *   곡률 rounded-control · 글자 text-sm font-medium(14px/20px/500) · 포커스 ui-focus.
 *   지침과 다른 것 둘: 서체는 Google Sans Medium 이 아니라 앱 서체다. 곡률은 control 8px 이다(지침은 값을 정하지 않는다).
 *
 * 상태 (Google 지침은 기본 모양만 정한다. 나머지는 이 시스템이 정했다)
 *   기본 — 흰 면 · 회색 1px 테두리 · 거의 검은 글자 · 로고
 *   hover · 눌림 — 면만 Neutral(#f2f2f2)
 *   포커스 — ui-focus 2px 파랑 outline + 2px 간격
 *   비활성 — Neutral 면 · 테두리 없음 · mute 글자. 로고는 흐리게 하거나 단색으로 바꾸지 않는다. opacity 를 쓰지 않는다.
 *   처리 중 — 색은 기본 그대로 · 로고 남음 · 문구 자리에 스피너 · 커서 progress(Button 그대로)
 *   강제 색상 모드 — forced-color-adjust: none 으로 브랜드 색을 유지하고, 포커스만 시스템 Highlight 로 그린다.
 *
 * 키보드·ARIA
 *   네이티브 button. Tab 으로 닿고 Enter · Space 로 누른다. 이름은 문구 글자이고 로고는 접근성 트리에 없다.
 *   처리 중은 Button 의 계약 그대로다 — aria-busy · aria-disabled · data-loading, 포커스 유지, 다시 실행되지 않는다,
 *   이름은 원래 문구, 설명이 loadingLabel(기본 '처리 중'). 비활성은 Tab 정지점이 아니다.
 *
 * 수용 기준
 *   - 면 · 테두리 · 글자 색이 Google 지침(2026-12-20 확인)의 Light 테마 값이다.
 *   - 로고는 Google 이 내준 자산 그대로이고 처리 중 · 비활성에서도 색이 바뀌지 않는다.
 *   - 로고 왼쪽 12px · 로고 20px · 로고와 글자 사이 10px · 글자 오른쪽 12px · 높이 40px 이다.
 *   - 처리 중에 폭 · 높이 · 이름 · 포커스가 유지되고 다시 실행되지 않는다.
 *   - 문구를 "Google" 하나로 쓰지 않는다. 다른 로그인 수단보다 작게 두지 않는다(화면의 책임 — 코드로 막지 않는다).
 *   - Button 에 variant="google" 을 직접 주지 않는다(size 를 함께 고정해야 여백이 맞는다). 이 컴포넌트를 쓴다.
 *   - (다른 것) 서체는 Google Sans 가 아니다.
 */

type GoogleSignInAction = "signin" | "signup" | "continue"
type GoogleSignInLabels = Record<GoogleSignInAction, string>

const DEFAULT_LABELS: GoogleSignInLabels = {
  signin: "Google 계정으로 로그인",
  signup: "Google 계정으로 가입",
  continue: "Google 계정으로 계속하기",
}

/** 문구를 고른다. labels 의 값이 없거나 공백뿐이면 기본 한국어다. */
function googleSignInLabel(action: GoogleSignInAction, labels?: Partial<GoogleSignInLabels>): string {
  const custom = labels?.[action]
  return custom && custom.trim() !== "" ? custom : DEFAULT_LABELS[action]
}

type GoogleSignInButtonProps = Omit<ButtonProps, "variant" | "size" | "children" | "render" | "nativeButton"> & {
  /** 문구. 기본 "signin". */
  action?: GoogleSignInAction
  /** 문구 바꾸기(다른 언어 · 다른 말투). 빈 글자는 기본값을 쓴다. */
  labels?: Partial<GoogleSignInLabels>
}

function GoogleSignInButton({ action = "signin", labels, loading, ...props }: GoogleSignInButtonProps) {
  return (
    <Button variant="google" size="google" data-brand="google" loading={loading ?? false} {...props}>
      {googleSignInLabel(action, labels)}
    </Button>
  )
}

export {
  GoogleSignInButton,
  googleSignInLabel,
  type GoogleSignInAction,
  type GoogleSignInLabels,
  type GoogleSignInButtonProps,
}
