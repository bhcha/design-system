import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { Loader2Icon } from "lucide-react"
import { useId } from "react"
import { buttonVariants, type ButtonVariantProps } from "@/components/ui/button-variants"
import { cn } from "@/lib/utils"

/**
 * shadcn/ui Button (base-nova) — Ollama 테마 적용본
 *
 * 해부도
 *   [ 아이콘(data-icon="inline-start") ][ 라벨 ][ 아이콘(inline-end) ]
 *   loading API 를 쓰면(loading 이 undefined 가 아니면) 내용을 [data-slot=button-label] 로 감싸고,
 *   처리 중에는 그 위에 [data-slot=button-loading] 덮개(스피너 · 상태 문구)를 absolute 로 얹는다.
 *   라벨은 opacity 0 으로 자리를 지키므로 처리 전후 폭·높이가 같다.
 *   notice 를 주면(icon 계열 size 만) 끝에 [data-slot=button-notice] 점과 화면에 보이지 않는 글자가 붙는다.
 *   점은 버튼 가운데를 기준으로 아이콘 오른쪽 위에 absolute 로 놓인다.
 *
 * 토큰 — design.md
 *   {component.button-primary}        → variant="default"  bg-primary · text-primary-foreground
 *   {component.button-primary-active} → :active            bg-primary-active(#090909)
 *   {component.button-secondary}      → variant="outline"  bg-background · 1px hairline-strong
 *   {component.button-pill-on-dark}   → variant="on-dark"  어두운 면 위의 흰 버튼(이름만 원문 키)
 *   {component.button-disabled}       → disabled           bg-muted · text-mute
 *   곡률 rounded-control(8px) · 라벨 {typography.button-md} 14px/500
 *   weight="normal" → font-normal(400). 동작 이름이 아니라 내용을 보이는 버튼에만 쓴다. 굵기 말고는 바뀌지 않는다.
 *   높이 h-control(기본 36px · compact 32px) · sm h-control-sm 32px · md h-control-md 32px(톤 · 밀도와 상관없이) · lg h-control-lg 40px · xs 24px
 *   아이콘 size-control-icon(16px) · xs 계열 size-control-icon-sm(12px) · icon-md size-control-md(32px) · icon-lg size-control-touch(44px)
 *   앱 톤(적용 차이 22) — sm 은 28px 이고 md 는 기본 크기와 여백 · 글자가 같은 32px 이다. 어두운 쪽의 주 단추 면은 전경 85%,
 *   outline 면은 bg-input/30(3%)이고 테두리를 그 면 위에 겹친다(bg-clip-border) — 옆에 놓인 Select 와 같은 색이 된다.
 *   포커스 ui-focus — 불투명 파랑 2px outline + 2px offset, forced-colors 에서는 시스템 색
 *   전환 duration-fast · ease-standard. 클래스 정의는 button-variants.ts(서버 호출 가능).
 *   알림 점 size-control-icon-sm(12px = 점 8 + 테두리 2×2) · bg-primary · border-background,
 *   forced-colors 에서는 ui-forced-dot(CanvasText) + Canvas 테두리
 *   variant="google" · size="google" — Google 로그인 버튼 전용(design.md 적용 차이 19, brand-google-* · ui-google-mark).
 *
 * 상태
 *   기본 / hover / active / focus-visible(ui-focus) / disabled / loading(처리 중)
 *   - disabled: 네이티브 disabled. 포커스가 빠지고 bg-muted · text-mute 로 바뀐다.
 *   - loading : 진짜 비활성이 아니다. 색은 variant 그대로, 포커스가 남고, aria-busy="true" ·
 *               aria-disabled="true" · data-loading 이 붙는다. 클릭 · Enter · Space · 폼 제출을 막는다.
 *               disabled 와 함께 주면 disabled 가 이긴다.
 *   - notice  : 알림 점. 비활성이면 bg-mute 로 물러나고, 처리 중에는 스피너와 겹치지 않게 숨는다.
 *               두 경우 모두 이름에는 뜻이 남는다.
 *   - prefers-reduced-motion: 텍스트 버튼은 진행 문구, 아이콘 버튼은 정지된 진행 표시를 보인다.
 *
 * 키보드·ARIA
 *   Base UI Button. 링크로 렌더하려면 `render={<Link href />}` + `nativeButton={false}`
 *   (button-link.tsx 의 ButtonLink 가 감싼다). 아이콘만 있으면 aria-label 필수.
 *   loading 은 Base UI 의 `focusableWhenDisabled` 경로를 쓴다 — Tab 으로 들어오고 나갈 수 있고,
 *   Tab 외의 키 · pointerdown · click 은 막힌다(click 의 preventDefault 가 폼의 암시적 제출도 취소한다).
 *   접근 가능한 이름은 원래 라벨을 유지하고 설명이 loadingLabel(기본 '처리 중')을 제공한다.
 *   진행·결과의 실시간 안내는 실제 작업을 소유한 화면의 버튼 밖 status 영역이 맡는다.
 *   button 자식의 status 역할에 의존하지 않는다. useFormStatus 는 여기서 쓰지 않는다 —
 *   pending 을 가진 폼 안쪽 호출부가 `loading={pending}` 으로 넘긴다.
 *   알림 점은 aria-hidden 장식이고, 뜻(notice)은 접근 가능한 이름 끝에 붙는다("앱 업데이트, 새 버전 있음").
 *   Tooltip 은 이름을 주지 않으므로 aria-label 을 함께 쓰고, 툴팁 글자는 호출부가 `이름, 뜻` 으로 맞춘다.
 *   notice 를 준 Button 을 Trigger 의 render 로 쓸 때 아이콘과 aria-label 은 Trigger 가 아니라 Button 에 준다.
 *   점이 나타나는 순간을 알리는 일은 화면의 status 영역이 맡는다.
 *   함수 prop 을 만들지 않으므로 서버 컴포넌트에서 `loading` 을 처음부터 켜서 렌더할 수 있다.
 *
 * 수용 기준
 *   - 기본 높이 36px · 곡률 8px · 14px/500. 일반 Button 은 pill 이 아니다.
 *   - weight="normal" 은 굵기만 400 이고 글자 크기 · 높이 · 상태별 색 · 포커스가 기본(500)과 같다.
 *   - md · icon-md 는 두 톤에서 32px 이다. 기본 톤의 md 는 sm 과 같은 모양이다.
 *   - 비활성은 opacity 가 아니라 토큰(bg-muted · text-mute)이다.
 *   - loading 전후 폭·높이가 같고, 처리 중에도 포커스가 유지되며 중복 실행되지 않는다.
 *   - notice 가 있고 없음에 따라 버튼의 크기 · 위치가 같고, 뜻이 접근 가능한 이름에 있다.
 *   - google 은 GoogleSignInButton 을 거쳐서만 쓴다(variant 와 size 를 함께 고정해야 여백이 맞는다).
 */
type ButtonProps = ButtonPrimitive.Props &
  ButtonVariantProps & {
    /**
     * 처리 중. 켜는 동안 중복 실행을 막고 스피너를 보인다.
     * 한 번이라도 쓰는 버튼은 false 로라도 넘겨 두면 켜고 끌 때 내용 구조가 바뀌지 않는다.
     */
    loading?: boolean
    /** 처리 중 접근 가능한 설명. 실시간 안내는 작업을 소유한 화면의 status에서 제공한다. */
    loadingLabel?: string
    /**
     * 알림 점의 뜻(예: "새 버전 있음"). 넘기면 아이콘 오른쪽 위에 점이 붙고 접근 가능한 이름 끝에 더해진다.
     * size 가 icon 계열일 때만 쓴다. 다른 size 에서는 점도 이름도 바뀌지 않는다.
     */
    notice?: string
  }

function Button({
  className,
  variant = "default",
  size = "default",
  weight = "medium",
  loading,
  loadingLabel = "처리 중",
  notice,
  disabled,
  focusableWhenDisabled,
  children,
  "aria-busy": ariaBusy,
  ...props
}: ButtonProps) {
  const busy = Boolean(loading) && !disabled
  const withLoadingSlot = loading !== undefined
  const iconOnly = size?.startsWith("icon") ?? false
  const labelId = useId()
  const progressId = `${labelId}-progress`
  const noticeId = `${labelId}-notice`
  const noticeText = iconOnly && notice ? notice : undefined
  const ariaLabel = props["aria-label"]
  const labelledBy = props["aria-labelledby"] ?? (!ariaLabel && withLoadingSlot ? labelId : undefined)
  const describedBy = [props["aria-describedby"], busy ? progressId : undefined].filter(Boolean).join(" ") || undefined

  const noticeMark = noticeText ? (
    <>
      <span
        aria-hidden="true"
        data-slot="button-notice"
        className="ui-forced-dot pointer-events-none absolute top-1/2 left-1/2 size-control-icon-sm translate-x-1/6 -translate-y-7/6 rounded-full border-2 border-background bg-primary bg-clip-padding group-disabled/button:bg-mute group-data-loading/button:opacity-0 forced-colors:border-[Canvas]"
      />
      <span id={noticeId} className="sr-only">{noticeText}</span>
    </>
  ) : null

  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, weight, className }))}
      {...props}
      disabled={busy || disabled}
      focusableWhenDisabled={busy || focusableWhenDisabled}
      aria-busy={busy ? true : ariaBusy}
      aria-label={ariaLabel && noticeText ? `${ariaLabel}, ${noticeText}` : ariaLabel}
      aria-labelledby={labelledBy && noticeText ? `${labelledBy} ${noticeId}` : labelledBy}
      aria-describedby={describedBy}
      data-loading={busy ? "" : undefined}
    >
      {withLoadingSlot ? (
        <>
          {/* gap 은 버튼의 size 변형 값을 물려받는다(구조 상속이라 토큰 값이 아니다). */}
          <span
            id={labelId}
            data-slot="button-label"
            className="inline-flex items-center justify-center [gap:inherit] group-data-loading/button:opacity-0"
          >
            {children}
          </span>
          {busy ? (
            <span
              aria-hidden="true"
              data-slot="button-loading"
              className="absolute inset-0 flex items-center justify-center gap-1.5 overflow-hidden px-2"
            >
              <Loader2Icon
                aria-hidden="true"
                data-slot="button-spinner"
                className={cn("motion-safe:animate-spin", !iconOnly && "motion-reduce:hidden")}
              />
              <span className={cn("sr-only", !iconOnly && "motion-reduce:not-sr-only motion-reduce:truncate")}>
                {loadingLabel}
              </span>
            </span>
          ) : null}
          <span id={progressId} className="sr-only">{busy ? loadingLabel : ""}</span>
          {noticeMark}
        </>
      ) : noticeMark ? (
        <>
          {children}
          {noticeMark}
        </>
      ) : (
        // 점이 없으면 children 만 넘긴다. 배열로 감싸면 서버에서 그린 Button 을 Trigger 의 render 로 쓸 때
        // Trigger 의 children 이 사라진다.
        children
      )}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants, type ButtonProps }
