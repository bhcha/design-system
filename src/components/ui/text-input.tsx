import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea as TextareaPrimitive } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * TextInput · Textarea · Select — 새 화면에서 쓰지 않는다. 대신 input · textarea · select · native-select 를 쓴다.
 *
 * 이름이 textarea.tsx · select.tsx 와 겹친다(이슈 #84). 지울지 정하기 전까지 파일은 남긴다.
 *
 * 기본 폼 컨트롤
 *
 * 해부도
 *   Input / Textarea / NativeSelect 위에 invalid·compact·roomy API를 얹는다.
 * 토큰
 *   rounded-control(8px) · h-control(36px) / sm(32px) / lg(40px) · ui-focus
 *   기본색·오류색·비활성색은 기존 시맨틱 토큰을 보존한다.
 * 상태
 *   기본 / focus / 오류 / 비활성 / 읽기 전용
 * 키보드·ARIA
 *   FormField의 label·hint·error와 연결하며 native name/value/required를 보존한다.
 *   invalid는 aria-invalid로 전달하고 붙여넣기를 막지 않는다.
 * 수용 기준
 *   간격 밀도와 컨트롤 크기를 분리한다. 터치 최소 44px와 입력 글자 16px.
 *   오류는 색 외에 FormField의 문구로도 설명한다.
 *   Textarea의 rows는 field-sizing-fixed로 보존한다.
 *   Select className은 기존처럼 바깥 상자에 적용한다.
 */

/** 앱 규칙 보정 — placeholder 는 비활성일 때만 mute 로, 읽기 전용은 soft 배경. */
const CONTROL_EXTRA =
  "text-foreground disabled:placeholder:text-mute read-only:bg-muted";

export type TextInputProps = Omit<React.ComponentProps<"input">, "size"> & {
  invalid?: boolean;
  size?: "default" | "compact" | "roomy";
};

export function TextInput({
  className,
  invalid,
  size = "default",
  type = "text",
  ...props
}: TextInputProps) {
  return (
    <Input
      type={type}
      aria-invalid={invalid || undefined}
      className={cn(
        CONTROL_EXTRA,
        size === "compact" ? "h-control-sm px-3 text-sm" : size === "roomy" ? "h-control-lg" : undefined,
        className,
      )}
      {...props}
    />
  );
}

export type TextareaProps = React.ComponentProps<"textarea"> & {
  invalid?: boolean;
};

export function Textarea({ className, invalid, rows = 4, ...props }: TextareaProps) {
  return (
    <TextareaPrimitive
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(CONTROL_EXTRA, "field-sizing-fixed", className)}
      {...props}
    />
  );
}

export type SelectProps = Omit<React.ComponentProps<"select">, "size"> & {
  invalid?: boolean;
  size?: "default" | "compact" | "roomy";
};

/**
 * shadcn `NativeSelect` 위의 Select. 커스텀 리스트박스(Base UI Select)보다 모바일·
 * 스크린 리더 동작이 확실하고, 네이티브 폼 제출이 그대로 유지돼 서버 액션 폼에서 쓴다.
 * 표시자는 NativeSelect 가 그리며 장식(aria-hidden)이고 클릭을 가로채지 않는다.
 */
export function Select({
  className,
  invalid,
  size = "default",
  children,
  ...props
}: SelectProps) {
  return (
    <NativeSelect
      size={size === "compact" ? "sm" : size === "roomy" ? "lg" : "default"}
      aria-invalid={invalid || undefined}
      className={cn(
        "w-full text-foreground",
        // 안쪽 <select> 의 비활성 배경 — 바깥 상자에서 자손으로 준다.
        "[&_select:disabled]:bg-muted",
        className,
      )}
      {...props}
    >
      {children}
    </NativeSelect>
  );
}
