import { SearchIcon } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

/**
 * {component.search-pill} — 검색 입력 (원문 키 보존, 적용 차이 11–13)
 *
 * 해부도
 *   label > InputGroup > 돋보기 + InputGroupInput(type=search)
 * 토큰
 *   h-control(size="md" 는 h-control-md 32px) · rounded-control · bg-muted → focus bg-background · ui-group-focus
 *   앱 톤(적용 차이 22) — rounded-search(12px). 어두운 쪽은 면 bg-muted(4%) · 테두리 없음 · 안내 글 text-faint.
 * 상태
 *   기본 / focus-visible / disabled / 값 있음
 * 키보드·ARIA
 *   필수 label로 이름을 제공한다. labelHidden은 시각적으로만 숨긴다.
 *   네이티브 검색·붙여넣기를 보존하고 돋보기는 aria-hidden이다.
 * 수용 기준
 *   기본 36px, compact 범위 32px. size="md" 는 톤 · 밀도와 상관없이 32px. 검색도 8px 곡률(앱 톤 12px)과 단일 2px 포커스를 쓴다.
 *   터치 최소 44px와 입력 글자 16px. 비활성에만 mute를 쓴다.
 */
export type SearchInputProps = Omit<
  React.ComponentProps<"input">,
  "type" | "className" | "size"
> & {
  /** 접근 가능한 이름. 비워둘 수 없다. */
  label: string;
  /** true 면 라벨을 시각적으로만 숨긴다(스크린 리더에는 남는다). */
  labelHidden?: boolean;
  /** md 는 설정 줄처럼 32px 조작 요소와 나란히 놓을 때 쓴다. */
  size?: "default" | "md";
  className?: string;
};

export function SearchInput({
  label,
  labelHidden = false,
  size = "default",
  className,
  ...props
}: SearchInputProps) {
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span
        className={cn(
          "text-xs font-medium text-charcoal",
          labelHidden ? "sr-only" : undefined,
        )}
      >
        {label}
      </span>
      <InputGroup
        className={cn(
          "border-transparent bg-muted",
          "has-[[data-slot=input-group-control]:focus-visible]:border-transparent",
          "has-[[data-slot=input-group-control]:focus-visible]:bg-background",
          "has-disabled:bg-muted has-disabled:opacity-100",
          "tone-app:rounded-search",
          // InputGroup 의 dark:bg-input/30 을 이긴다. 포커스 때는 비켜서 위의 바탕색이 나온다.
          "tone-app:dark:not-has-[[data-slot=input-group-control]:focus-visible]:bg-muted",
          size === "md" && "h-control-md",
        )}
      >
        <InputGroupAddon className="text-charcoal group-has-disabled/input-group:text-mute">
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          autoComplete="off"
          className={cn(
            "h-full text-sm text-foreground",
            "disabled:text-mute disabled:placeholder:text-mute",
            "tone-app:dark:enabled:placeholder:text-faint",
          )}
          {...props}
        />
      </InputGroup>
    </label>
  );
}
