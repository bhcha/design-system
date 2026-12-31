import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ColorSample, type ColorToken } from "@/components/ui/token-sample";
import { cn } from "@/lib/utils";

/**
 * /design 카탈로그의 뼈대 요소들. 컴포넌트 정본이 아니라 **전시용 액자**다.
 * 여기에 새 시각 규칙을 만들지 않는다 — 토큰 유틸리티만 조립한다.
 */

export function Section({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-xl font-semibold text-foreground">
          {title}
        </h2>
        {note ? <p className="text-base text-charcoal">{note}</p> : null}
      </div>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}

/** 새 화면에서 쓰지 않는 컴포넌트(이슈 #84 · #85 · #86) — 파일 이름과 대신 쓸 것. 액자 제목에 표시한다. */
const RETIRED: Record<string, string> = {
  "lozenge": "Badge 의 상태 variant",
  "radio-group": "radio-list · radio-card",
  "drawer": "sheet · side-panel",
  "order-list": "item · progress · numbered-steps",
  "history-list": "item · progress · numbered-steps",
  "gap-checklist": "item · progress · numbered-steps",
  "flow-steps": "item · progress · numbered-steps",
  "stage-flow": "item · progress · numbered-steps",
  "miller-columns": "table · data-table",
  "miller-navigator": "table · data-table",
  // data-grid-selectable 은 따로 거는 액자가 없고 data-grid 액자 안에 그려진다.
  "data-grid": "table · data-table (data-grid-selectable 도 같다)",
  "graph-view": "지금 쓰는 제품 없음",
  "resizable": "지금 쓰는 제품 없음",
  "text-input": "input · textarea · select · native-select",
  "side-nav": "sidebar",
  "app-shell": "sidebar",
};

/** 액자 이름에 든 파일 가운데 새로 쓰지 않는 것. 여러 파일을 건 액자는 어느 파일인지 함께 적는다. */
function retiredNotes(name: string) {
  const files = [...name.matchAll(/([a-z0-9-]+)\.tsx/g)].map((match) => match[1]);
  return files
    .filter((file) => file in RETIRED)
    .map((file) => ({ file, text: `${files.length > 1 ? `${file}: ` : ""}새 화면에서 쓰지 않음 · ${RETIRED[file]}` }));
}

export function Specimen({
  name,
  covers,
  state,
  span,
  note,
  children,
}: {
  /** design.md 컴포넌트 키 또는 컴포넌트 파일 이름. 추적 가능한 원문 이름을 쓴다. */
  name: string;
  /** 제목에 파일명이 없는 표본이 함께 보여 주는 레지스트리 항목. */
  covers?: string;
  /** 상태 매트릭스에서의 자리 — 기본 / 비활성 / 선택 등. */
  state?: string;
  /** true 면 전시 액자가 한 행을 통째로 쓴다. */
  span?: boolean;
  /** 액자 아래 한 줄 메모 — 근거·제약·미사용 표시. */
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      // 스냅샷 회귀가 이 두 속성으로 액자를 하나씩 집어간다.
      // 같은 컴포넌트를 상태별로 여러 액자에 걸므로 이름만으로는 유일하지 않다.
      data-specimen={name}
      data-covers={covers}
      data-specimen-state={state}
      className={cn("flex", span ? "col-span-full" : undefined)}
    >
      <Card size="sm" className="w-full">
        <CardHeader>
          <p className="flex flex-wrap items-baseline gap-2">
            <code className="font-mono text-xs text-foreground">{name}</code>
            {state ? <span className="text-xs text-charcoal">{state}</span> : null}
            {retiredNotes(name).map(({ file, text }) => (
              <span key={file} data-specimen-retired={file} className="text-xs text-charcoal">
                {text}
              </span>
            ))}
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">{children}</CardContent>
        {note ? (
          <CardContent>
            <p className="text-xs text-charcoal">{note}</p>
          </CardContent>
        ) : null}
      </Card>
    </div>
  );
}

export function Grid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{children}</div>
  );
}

export function Swatch({
  name,
  contrast,
}: {
  /** globals.css 의 --color-* 토큰 이름. */
  name: ColorToken;
  contrast?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <ColorSample token={name} />
      <span className="flex min-w-0 flex-col">
        <code className="truncate font-mono text-xs text-foreground">{name}</code>
        {contrast ? <span className="text-xs text-charcoal">{contrast}</span> : null}
      </span>
    </div>
  );
}
