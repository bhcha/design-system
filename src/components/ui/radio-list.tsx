"use client";

import { useId } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * RadioList — 한 상자 안에서 하나를 고르는 행 목록
 *
 * 바탕 primitive
 *   바깥 상자는 shadcn `Card`(default), 컨트롤은 **네이티브 `<input type="radio">`** 다.
 *   자바스크립트 없이 고르고 제출되어야 해서 Base UI Radio 를 쓰지 않는다(RadioCard 와 같다).
 *   모듈이 "use client" 인 것은 `onChange` 를 달기 때문이다. `onValueChange` 를 넘기지 않으면
 *   props 가 직렬화되므로 서버 컴포넌트가 그대로 렌더한다.
 *
 * 비슷한 것과의 구별
 *   여럿 고르기는 `CheckboxList`, 떨어진 카드로 하나 고르기는 `RadioCard` · `ChoiceCard` 다.
 *
 * 해부도
 *   <fieldset>
 *     <legend/>                                      ← legend 를 줬을 때, 카드 위
 *     <Card>
 *       <label 행> [라디오] [아이콘] [제목 / 설명 · 이유] [점] </label>  × options
 *     </Card>
 *   </fieldset>
 *   라디오는 행 전체를 덮는 투명 입력이다. `sr-only` 로 숨기면 포커스가 갈 때 스크롤 영역이
 *   엉뚱한 곳으로 튄다. 행 크기 그대로라서 방향키로 옮기면 행 전체가 보이게 스크롤된다.
 *   설명 · 이유 안에 링크나 버튼을 넣지 않는다 — 라벨 안이고, 라디오가 행을 덮어 눌리지 않는다.
 *
 * 토큰
 *   상자 — Card: --color-card · ring-1 --color-border · rounded-xl. 행 사이 선 --color-border
 *   행 바탕 hover --color-accent · 고름 --color-selected · 비활성 --color-muted
 *   제목 --text-base + --color-foreground · 설명 --text-xs + --color-charcoal
 *   비활성 제목 · 설명 --color-mute, 비활성 이유는 읽혀야 하므로 --color-charcoal
 *   선택 표시 — radio-group.tsx 와 같다: 테두리 --color-input-strong · 고르면 --color-primary 면 + --color-primary-foreground 점
 *   포커스 --focus-width · --color-ring. 전역 포커스와 같고 offset 만 음수다. 안쪽 띠 --color-card
 *
 * 상태
 *   기본 / hover / 고름 / 비활성 / focus-visible
 *   바탕은 **고름 > 비활성 > hover > 기본** 순으로 이긴다. 글자색은 비활성이 이긴다.
 *   고름 모양(바탕 · 점)은 props 가 아니라 **라디오의 `:checked` 로만** 계산한다(`has-checked:`).
 *   `defaultValue` 로 계산하면 다른 행을 골라도 처음 행의 모양이 남아 둘이 고른 것처럼 보인다.
 *   제어: `value` 를 주면 `onValueChange` 도 준다. 비제어: `defaultValue` 는 초기값일 뿐이다.
 *
 * 키보드·ARIA
 *   같은 `name` 의 라디오가 한 묶음이다. ↑↓ 이동(비활성은 건너뛴다) · Space · Enter 제출은 브라우저가 한다.
 *   그룹 이름은 `legend` · `aria-label` · `aria-labelledby` 중 하나이고 타입이 강제한다.
 *   라디오의 이름은 제목만(`aria-labelledby`), 설명 또는 비활성 이유는 `aria-describedby` 다.
 *   포커스 링은 행 안쪽에 그린다 — 카드의 overflow-hidden 이나 이웃 행에 잘리지 않는다.
 *   링과 행 바탕 사이에 카드 색 띠를 두어, 고른 행에서도 링이 바탕에 바로 닿지 않는다.
 *   고름은 바탕과 점의 있고 없음 둘로 전한다. forced-colors 에서도 점과 상자 테두리가 남는다.
 *
 * 수용 기준
 *   - 자바스크립트 없이 고르고 `name=value` 로 제출된다.
 *   - 선택 모양(바탕 · 점)이 보이는 행이 언제나 고른 라디오 하나와 같다(제어 · 비제어 모두).
 *   - 키보드 포커스가 행에 보이고 카드 모서리에서 잘리지 않는다.
 *   - 라디오의 이름은 제목만이고 설명 · 비활성 이유는 설명으로 한 번 읽힌다.
 */
export type RadioListOption = {
  value: string;
  /** 라디오의 접근 가능한 이름이므로 문자열이다. */
  title: string;
  description?: React.ReactNode;
  /** 왼쪽 장식 아이콘. 생략할 수 있다. 이름에 들어가지 않는다. */
  icon?: React.ReactNode;
  disabled?: boolean;
  /** disabled 일 때만 설명 자리에 description 대신 보인다. */
  disabledReason?: React.ReactNode;
};

type RadioListProps = {
  /** 폼으로 제출되는 이름. 한 화면의 다른 라디오 묶음과 겹치지 않게 준다. */
  name: string;
  options: readonly RadioListOption[];
  /** 제어 모드의 현재 값. 주면 `onValueChange` 도 준다. */
  value?: string;
  /** 비제어 모드의 초기값. */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  /** 바깥에 있는 `<form>` 의 id. */
  form?: string;
  /** 배치용(폭 등). 모양을 덮어쓰지 않는다. */
  className?: string;
} & (
  | { legend: React.ReactNode; "aria-label"?: never; "aria-labelledby"?: never }
  | { legend?: never; "aria-label": string; "aria-labelledby"?: never }
  | { legend?: never; "aria-label"?: never; "aria-labelledby": string }
);

export function RadioList({
  legend,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  required,
  form,
  className,
}: RadioListProps) {
  // value 에는 공백 · 기호가 올 수 있어 id 는 차례로 만든다.
  const id = useId();

  return (
    <fieldset
      data-slot="radio-list"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
      // fieldset 의 기본 min-inline-size(min-content)가 좁은 부모를 밀어내지 않게 한다.
      className={cn("min-w-0", className)}
    >
      {legend ? (
        <legend className="mb-1 text-xs font-semibold text-charcoal">{legend}</legend>
      ) : null}

      <Card className="gap-0 py-0 tone-app:ring-0">
        {options.map((option, index) => {
          const titleId = `${id}-${index}-title`;
          const descId = `${id}-${index}-desc`;
          const showsReason = Boolean(option.disabled && option.disabledReason);
          const detail = showsReason ? option.disabledReason : option.description;

          return (
            <label
              key={option.value}
              data-slot="radio-list-row"
              className={cn(
                "group/radio-list-row relative flex items-start gap-3 px-3 py-3 text-foreground ui-control",
                "not-first:border-t not-first:border-border first:rounded-t-xl last:rounded-b-xl",
                // 특이도가 같은 상태끼리는 순서에 좌우되므로, 이겨야 하는 쪽을 겹쳐 써서 고정한다.
                "hover:bg-accent",
                "has-disabled:bg-muted has-disabled:hover:bg-muted",
                "has-checked:bg-selected has-checked:hover:bg-selected",
                "has-checked:has-disabled:bg-selected has-checked:has-disabled:hover:bg-selected",
                "has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring",
                "has-focus-visible:inset-ring-4 has-focus-visible:inset-ring-card",
                "forced-colors:has-focus-visible:outline-[Highlight]",
                // 앱 톤 — 고른 행은 면이 아니라 점으로 알린다.
                "tone-app:items-center tone-app:py-2 tone-app:not-first:border-background",
                "tone-app:has-checked:bg-transparent tone-app:has-checked:hover:bg-accent",
                "tone-app:has-checked:has-disabled:hover:bg-transparent",
              )}
            >
              <input
                type="radio"
                data-slot="radio-list-input"
                name={name}
                value={option.value}
                {...(value !== undefined
                  ? { checked: option.value === value }
                  : { defaultChecked: option.value === defaultValue })}
                onChange={() => onValueChange?.(option.value)}
                disabled={option.disabled}
                required={required}
                form={form}
                aria-labelledby={titleId}
                aria-describedby={detail ? descId : undefined}
                className={cn(
                  "absolute inset-x-0 bottom-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed",
                  // absolute 의 기준은 행의 테두리 안쪽이다. 구분선 두께만큼 위로 늘려 행과 상자를 맞춘다.
                  "box-content border-transparent group-not-first/radio-list-row:border-t",
                )}
              />
              {option.icon ? (
                <span
                  aria-hidden="true"
                  data-slot="radio-list-icon"
                  className="mt-1 flex shrink-0 text-charcoal tone-app:mt-0 group-has-disabled/radio-list-row:text-mute [&_svg:not([class*='size-'])]:size-4"
                >
                  {option.icon}
                </span>
              ) : null}
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  id={titleId}
                  data-slot="radio-list-title"
                  className="text-base font-semibold break-words group-has-disabled/radio-list-row:text-mute tone-app:font-medium tone-app:group-not-has-disabled/radio-list-row:text-charcoal"
                >
                  {option.title}
                </span>
                {detail ? (
                  <span
                    id={descId}
                    data-slot="radio-list-description"
                    className={cn(
                      "text-xs break-words text-charcoal tone-app:font-medium tone-app:group-not-has-disabled/radio-list-row:text-muted-foreground",
                      showsReason ? undefined : "group-has-disabled/radio-list-row:text-mute",
                    )}
                  >
                    {detail}
                  </span>
                ) : null}
              </span>
              <span
                aria-hidden="true"
                data-slot="radio-list-indicator"
                className={cn(
                  "mt-1 flex size-control-icon shrink-0 items-center justify-center rounded-full border border-input-strong",
                  "group-has-checked/radio-list-row:border-primary group-has-checked/radio-list-row:bg-primary",
                  "group-has-disabled/radio-list-row:bg-muted",
                  "tone-app:mt-0 tone-app:size-4",
                )}
              >
                <span className="invisible size-2 rounded-full bg-primary-foreground ui-forced-dot group-has-checked/radio-list-row:visible group-has-disabled/radio-list-row:bg-mute" />
              </span>
            </label>
          );
        })}
      </Card>
    </fieldset>
  );
}
