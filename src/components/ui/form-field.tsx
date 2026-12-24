import { Fragment, cloneElement, isValidElement, useId } from "react"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"

/**
 * FormField — 라벨·도움말·오류·비활성 이유를 한 번에 받는 폼 행 (shadcn Field 조립)
 *
 * 해부도
 *   <Field>
 *     <FieldLabel htmlFor=컨트롤id>라벨 [필수] 컨트롤(children)</FieldLabel>
 *     <FieldDescription id=…-hint>도움말</FieldDescription> | <FieldError id=…-error>오류</FieldError>
 *     <FieldDescription id=…-reason>비활성 이유</FieldDescription>   ← 비활성일 때만
 *   </Field>
 *   라벨이 컨트롤을 감싸므로 접근 가능한 이름은 기존과 같다("라벨 필수"). 도움말·오류·이유는
 *   블록 요소라 label 밖에 두고, id 로 컨트롤의 aria-describedby 에 잇는다.
 *
 * 컨트롤 연결
 *   id 는 React useId 로 만든다 — 서버 컴포넌트(RSC useId)와 클라이언트 모두에서 렌더마다 같은
 *   결정적 값이라 하이드레이션이 어긋나지 않는다. 연결은 렌더 중에 props 로만 한다(DOM 후처리 없음).
 *   1) children 이 컨트롤 요소 하나면(TextInput · Textarea · Select · Input · NativeSelect …)
 *      cloneElement 로 id · aria-describedby · aria-invalid(· disabled)를 넘긴다. 이 컴포넌트는
 *      지시어가 없는 서버 호환 모듈이라, 서버 컴포넌트에서 써도 children 은 아직 렌더되지 않은
 *      요소로 도착한다. 컨트롤은 받은 props 를 실제 네이티브 요소에 펼쳐야 한다.
 *      문자열 태그는 input · select · textarea 만 받는다 — div 같은 감싸개에 붙이지 않는다.
 *   2) 감싸개·묶음(InputGroup 등)처럼 네이티브 요소가 안쪽에 있으면 함수 children 을 쓴다:
 *      `{(control) => <InputGroupInput {...control} />}`.
 *   3) `controlId` 로 id 를 직접 정할 수 있다. 호출자가 준 id · aria-describedby 는 보존하고
 *      중복 없이 앞에 둔다.
 *
 * 토큰
 *   shadcn Field 그대로 — 라벨 text-sm font-medium · 도움말·이유 text-muted-foreground ·
 *   오류 text-destructive · 필수 표시 text-destructive
 *
 * 상태
 *   기본 / 필수 / 오류(data-invalid · aria-invalid) / 비활성(+ 이유)
 *   required · disabled · readOnly 의 네이티브 동작은 컨트롤이 그대로 가진다. FormField 의
 *   required 는 "필수" 글자만 그리며 네이티브 required 를 새로 붙이지 않는다.
 *   그 글자는 `labels.required` 로 바꾼다. 주지 않거나 빈 글자면 "필수" 다.
 *
 * 키보드·ARIA
 *   오류 문구는 FieldError 의 role="alert" 하나로만 알린다(aria-live 를 겹치지 않는다).
 *   오류가 있으면 컨트롤에 aria-invalid="true" 를 준다.
 *   비활성 이유는 보이는 글자로 컨트롤 바로 아래에 두고 aria-describedby 로 잇는다. 비활성
 *   컨트롤을 억지로 Tab 정지점으로 만들지 않는다 — 읽기 모드·가상 커서로 이유를 찾을 수 있다.
 *   "필수"(`labels.required`)는 보이는 글자라 접근 가능한 이름에 포함된다.
 *
 * 수용 기준
 *   - 오류가 있으면 도움말 대신 오류만 보이고, 컨트롤의 설명이 오류 문구를 가리킨다.
 *   - 컨트롤의 aria-describedby 가 보이는 도움말·오류·이유와 정확히 일치한다(중복 없음).
 *   - 호출자가 준 id · aria-describedby 가 사라지지 않는다.
 */

/** FormField 가 컨트롤에 넘기는 연결 속성. 함수 children 은 이것을 네이티브 컨트롤에 펼친다. */
export type FormFieldControlProps = {
  id: string
  "aria-describedby"?: string
  "aria-invalid"?: React.AriaAttributes["aria-invalid"]
  disabled?: boolean
}

export type FormFieldLabels = {
  /** 필수 표시의 글자. 보이는 글자이고 컨트롤 이름에도 붙는다. */
  required: string
}

const DEFAULT_LABELS: FormFieldLabels = { required: "필수" }

/** 하나뿐인 필수 표시라 없는 값 · 빈 글자 · 공백뿐인 글자는 기본값으로 돌린다. */
function pickLabel(value: string | undefined, fallback: string) {
  return value && value.trim() !== "" ? value : fallback
}

export type FormFieldProps = {
  label: React.ReactNode
  required?: boolean
  labels?: Partial<FormFieldLabels>
  hint?: React.ReactNode
  error?: React.ReactNode
  /** 컨트롤을 비활성으로 만든다. 컨트롤에 직접 준 disabled 도 비활성으로 본다. */
  disabled?: boolean
  /** 비활성일 때 보이는 이유. 컨트롤의 aria-describedby 로 이어진다. */
  disabledReason?: React.ReactNode
  /** 컨트롤 id 를 직접 정한다. 없으면 자식의 id, 그것도 없으면 useId 값. */
  controlId?: string
  children:
    | React.ReactNode
    | ((control: FormFieldControlProps) => React.ReactNode)
  className?: string
}

type ControlElementProps = {
  id?: string
  disabled?: boolean
  "aria-describedby"?: string
  "aria-invalid"?: React.AriaAttributes["aria-invalid"]
}

const NATIVE_CONTROLS = new Set(["input", "select", "textarea"])

/** 공백으로 구분된 id 목록을 순서를 지키며 합치고 중복을 지운다. */
function joinIds(...lists: Array<string | false | null | undefined>) {
  const ids: string[] = []
  for (const list of lists) {
    if (!list) continue
    for (const id of list.split(/\s+/)) {
      if (id && !ids.includes(id)) ids.push(id)
    }
  }
  return ids.length > 0 ? ids.join(" ") : undefined
}

export function FormField({
  label,
  required = false,
  labels,
  hint,
  error,
  disabled = false,
  disabledReason,
  controlId: controlIdProp,
  children,
  className,
}: FormFieldProps) {
  const baseId = useId()
  const renderControl = typeof children === "function" ? children : null
  const element =
    !renderControl &&
    isValidElement<ControlElementProps>(children) &&
    children.type !== Fragment &&
    (typeof children.type !== "string" || NATIVE_CONTROLS.has(children.type))
      ? children
      : null
  const childProps: ControlElementProps = element?.props ?? {}

  const connected = Boolean(renderControl || element)
  const controlId = controlIdProp ?? childProps.id ?? `${baseId}-control`
  const hintId = `${baseId}-hint`
  const errorId = `${baseId}-error`
  const reasonId = `${baseId}-reason`

  const hasError = Boolean(error)
  const showHint = !hasError && Boolean(hint)
  const isDisabled = disabled || Boolean(childProps.disabled)
  const showReason = isDisabled && Boolean(disabledReason)

  const control: FormFieldControlProps = { id: controlId }
  const describedBy = joinIds(
    childProps["aria-describedby"],
    hasError && errorId,
    showHint && hintId,
    showReason && reasonId,
  )
  if (describedBy) control["aria-describedby"] = describedBy
  if (hasError) control["aria-invalid"] = true
  if (disabled) control.disabled = true

  const content = renderControl
    ? renderControl(control)
    : element
      ? cloneElement(element, control)
      : typeof children === "function" ? null : children

  // 라벨이 컨트롤을 감싼다 — 기존 화면과 접근 가능한 이름이 같다("라벨 필수").
  // 도움말·오류·이유는 블록 요소(p·div)라 label 밖에 둔다(label 은 phrasing 콘텐츠만 허용).
  return (
    <Field data-invalid={hasError ? true : undefined} className={className}>
      <FieldLabel
        htmlFor={connected || controlIdProp ? controlId : undefined}
        className="flex w-full flex-col items-stretch gap-1.5"
      >
        <span className="flex flex-wrap items-baseline gap-2">
          <span className="text-sm font-medium text-charcoal">{label}</span>
          {required ? (
            <span className="text-sm font-medium text-destructive">
              {pickLabel(labels?.required, DEFAULT_LABELS.required)}
            </span>
          ) : null}
        </span>
        {content}
      </FieldLabel>
      {hasError ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : showHint ? (
        <FieldDescription id={hintId}>{hint}</FieldDescription>
      ) : null}
      {showReason ? (
        <FieldDescription id={reasonId} data-disabled-reason="">
          {disabledReason}
        </FieldDescription>
      ) : null}
    </Field>
  )
}
