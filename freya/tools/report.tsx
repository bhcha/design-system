import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import "../../tools/catalog/preview.css";

type Frame = {
  id: string;
  title: string;
  pair: string;
  delta?: string;
  mean?: number;
  large?: number;
};
type Data = {
  groups: { title: string; description: string; rows: Frame[] }[];
  summary: { items: number; shared: number; failures: number; frames: number; webOnly: string[]; labelDifferences: number; windows: unknown[] };
};
const { groups, summary }: Data = JSON.parse(document.getElementById("data")!.textContent!);

function Viewer({ group }: { group: Data["groups"][number] }) {
  const [search, setSearch] = useState("");
  const [index, setIndex] = useState(0);
  const [difference, setDifference] = useState(false);
  const filtered = group.rows.filter((row) =>
    (row.id + " " + row.title).toLowerCase().includes(search.trim().toLowerCase()),
  );
  const current = filtered[index];
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="장면 검색"
          placeholder="이름 또는 장면 ID 검색"
          value={search}
          className="max-w-sm"
          onChange={(e) => {
            setSearch(e.target.value);
            setIndex(0);
          }}
        />
        <div className="flex items-center gap-2 sm:ml-auto">
          <span className="text-sm tabular-nums text-muted-foreground">
            {current ? index + 1 : 0} / {filtered.length}
          </span>
          <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            이전
          </Button>
          <Button
            variant="outline"
            disabled={index + 1 >= filtered.length}
            onClick={() => setIndex(index + 1)}
          >
            다음
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{group.description}</p>
      {current ? (
        <>
          <div className="flex flex-wrap items-center gap-3" aria-live="polite">
            <h2 className="break-all text-lg font-semibold">{current.title}</h2>
            {current.mean !== undefined && (
              <span className="text-sm tabular-nums">
                평균 차이 {current.mean.toFixed(2)} / 255 · 차이가 16을 넘는 픽셀 {current.large?.toFixed(2)}%
              </span>
            )}
            {current.delta && (
              <Button
                variant="outline"
                size="sm"
                aria-pressed={difference}
                onClick={() => setDifference(!difference)}
              >
                {difference ? "나란히 보기" : "픽셀 차이 보기"}
              </Button>
            )}
          </div>
          <figure className="flex min-w-0 flex-col gap-2">
            <figcaption className="text-sm font-medium">
              {difference ? "차이가 클수록 밝게 표시됩니다." : "왼쪽 React  ·  오른쪽 Freya"}
            </figcaption>
            <div className="overflow-x-auto">
              {/* eslint-disable-next-line @next/next/no-img-element -- 오프라인 PNG 원본 */}
              <img
                className="mx-auto max-w-none md:max-w-full"
                alt={current.title + (difference ? " 픽셀 차이" : " 비교")}
                src={difference ? current.delta : current.pair}
              />
            </div>
          </figure>
        </>
      ) : (
        <p role="status">일치하는 장면이 없습니다.</p>
      )}
    </section>
  );
}
function Report() {
  const [tab, setTab] = useState(0);
  return (
    <main className="mx-auto flex max-w-screen-2xl flex-col gap-5 px-4 py-8 md:px-10">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">React와 Freya 실행 화면 비교</h1>
          <Badge variant={summary.failures ? "destructive" : "secondary"}>
            검사 실패 {summary.failures}건
          </Badge>
          {summary.labelDifferences > 0 && (
            <Badge variant="outline">선택 상자 접근성 이름 차이 {summary.labelDifferences}건</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          설치 항목 {summary.items}개 · 공통 장면 {summary.shared}개 · 공통 화면 {summary.frames}쌍 · 웹 전용
          취소 동작 {summary.webOnly.length}개 제외
          {!summary.windows.length && " · 실제 Freya 창 미측정"}
        </p>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="비교 범위">
        {groups.map((g, i) => (
          <Button
            key={g.title}
            variant={tab === i ? "default" : "outline"}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            {g.title} · {g.rows.length}
          </Button>
        ))}
      </nav>
      <Separator />
      <Viewer key={tab} group={groups[tab]} />
      <Separator />
      <p className="text-sm text-muted-foreground">
        픽셀마다 빨강·초록·파랑 중 가장 큰 밝기 차이를 구한 뒤 평균을 냈습니다. 글꼴과 윤곽선 렌더링에 따른
        차이가 포함됩니다. 오류 건수에는 공통 속성·동작 불일치와 빈 표본을 집계합니다.
      </p>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Report />);
