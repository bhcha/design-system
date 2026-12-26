"use client"

import { useState } from "react"
import { CheckIcon, CircleAlertIcon, CopyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * CopyButton — 주어진 문자열을 클립보드에 복사하는 아이콘 버튼.
 *
 * 해부도
 *   (결과 글 — resultDisplay="text" 일 때 2초) [ 복사 아이콘 → 복사됨 체크 ] + sr-only 알림(aria-live)
 *
 * 토큰
 *   Button variant="ghost" size="icon-sm" 그대로 — 모양은 Button 이 정한다.
 *   결과 글 text-xs · 성공 text-charcoal · 실패 text-status-danger
 *
 * 상태
 *   대기 / 복사됨(2초) / 복사 실패(2초)
 *   resultDisplay="text" 면 결과가 있는 2초 동안 버튼 앞에 그 글을 보인다. 버튼은 움직이지 않고 앞의 것이 밀린다.
 *   자리가 모자라면 글이 줄므로 실패는 아이콘도 경고로 바꾼다.
 *
 * 키보드·ARIA
 *   <button>. aria-label 이 상태를 따라 "{label}" → "복사됨" → "복사 실패" 로 바뀌고,
 *   aria-live="polite" 영역이 결과를 읽어 준다.
 *   보이는 결과 글은 같은 말이 두 번 읽히지 않게 aria-hidden 이다.
 *
 * 수용 기준
 *   - 화면에 보이는 것(줄 번호 등)이 아니라 value 그대로를 복사한다.
 *   - 클립보드 권한이 없으면 "복사 실패"를 알린다.
 *   - 대기 상태의 마크업은 resultDisplay 와 상관없이 같다.
 */
export type CopyButtonLabels = {
  /** 복사한 뒤 2초 동안의 버튼 이름이자 낭독. */
  copied: string
  /** 복사하지 못했을 때 2초 동안의 버튼 이름이자 낭독. */
  failed: string
}

const DEFAULT_LABELS: CopyButtonLabels = { copied: "복사됨", failed: "복사 실패" }

/** 버튼의 하나뿐인 이름이라 없는 값 · 빈 글자 · 공백뿐인 글자는 기본값으로 돌린다. */
function pickLabel(value: string | undefined, fallback: string) {
  return value && value.trim() !== "" ? value : fallback
}

export function CopyButton({
  value,
  label = "복사",
  labels,
  resultDisplay = "icon",
}: {
  value: string
  /** 대기 상태의 접근 가능한 이름 — 예: "SQL 복사". */
  label?: string
  labels?: Partial<CopyButtonLabels>
  /** 결과를 보이는 방법. "icon" 은 아이콘만, "text" 는 버튼 앞에 결과 글도 2초 동안 보인다(가로 flex 안에서 쓴다). */
  resultDisplay?: "icon" | "text"
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setState("copied")
    } catch {
      setState("failed")
    }
    window.setTimeout(() => setState("idle"), 2000)
  }

  const current =
    state === "copied"
      ? pickLabel(labels?.copied, DEFAULT_LABELS.copied)
      : state === "failed"
        ? pickLabel(labels?.failed, DEFAULT_LABELS.failed)
        : label

  return (
    <>
      {resultDisplay === "text" && state !== "idle" ? (
        <span
          aria-hidden="true"
          data-slot="copy-button-result"
          className={cn(
            "min-w-0 truncate text-xs",
            state === "failed" ? "text-status-danger" : "text-charcoal"
          )}
        >
          {current}
        </span>
      ) : null}
      <Button variant="ghost" size="icon-sm" onClick={copy} aria-label={current}>
        {state === "copied" ? (
          <CheckIcon aria-hidden="true" />
        ) : state === "failed" && resultDisplay === "text" ? (
          <CircleAlertIcon aria-hidden="true" className="text-status-danger" />
        ) : (
          <CopyIcon aria-hidden="true" />
        )}
      </Button>
      <span aria-live="polite" className="sr-only">
        {state === "idle" ? "" : current}
      </span>
    </>
  )
}
