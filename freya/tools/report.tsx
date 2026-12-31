import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import "../../tools/catalog/preview.css";

type Frame = {
  id: string;
  item?: string;
  title: string;
  pair: string;
  checks?: string;
  note?: string;
  delta?: string;
  mean?: number;
  large?: number;
};
type Data = {
  groups: { title: string; description: string; rows: Frame[] }[];
  summary: {
    items: number;
    shared: number;
    failures: number;
    frames: number;
    webOnly: string[];
    interactionItems: number;
    displayItems: string[];
    different: number;
    windows: unknown[];
  };
};
const { groups, summary }: Data = JSON.parse(document.getElementById("data")!.textContent!);

const byItem = new Map<string, number>();
for (const [i, group] of groups.entries()) {
  for (const row of group.rows) {
    if (row.item) byItem.set(row.item, i);
  }
}

function Viewer({ group, item }: { group: Data["groups"][number]; item: string }) {
  const [search, setSearch] = useState("");
  const [index, setIndex] = useState(0);
  const [difference, setDifference] = useState(false);
  const [largestFirst, setLargestFirst] = useState(false);
  const filtered = group.rows.filter(
    (row) =>
      (!item || item === row.item) &&
      (row.id + " " + row.title).toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (largestFirst) filtered.sort((a, b) => (b.large ?? 0) - (a.large ?? 0));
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
        {group.rows[0]?.delta && (
          <Button
            variant="outline"
            aria-pressed={largestFirst}
            onClick={() => {
              setLargestFirst(!largestFirst);
              setIndex(0);
            }}
          >
            {largestFirst ? "장면 순서로 보기" : "픽셀 차이가 큰 순서로 보기"}
          </Button>
        )}
        <div className="flex items-center gap-2 sm:ml-auto">
          <span className="text-sm tabular-nums text-muted-foreground">
            {current ? index + 1 : 0} / {filtered.length}
          </span>
          <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            이전
          </Button>
          <Button variant="outline" disabled={index + 1 >= filtered.length} onClick={() => setIndex(index + 1)}>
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
          {current.checks && <p className="text-sm text-muted-foreground">검사 항목 · {current.checks}</p>}
          {current.note && <p className="text-sm">{current.note}</p>}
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
  const [item, setItem] = useState("");
  return (
    <main className="mx-auto flex max-w-screen-2xl flex-col gap-5 px-4 py-8 md:px-10">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">React와 Freya 실행 화면 비교</h1>
          <Badge variant={summary.failures ? "destructive" : "secondary"}>
            필수 검사 실패 {summary.failures}건
          </Badge>
          <Badge variant="outline">
            픽셀 차이 {summary.different} / {summary.frames}쌍
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          설치 항목 {summary.items}개 · 공통 장면 {summary.shared}개 · 공통 화면 {summary.frames}쌍 · 웹 전용 취소
          동작 {summary.webOnly.length}개 제외
          {!summary.windows.length && " · 실제 Freya 창 미측정"}
        </p>
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">
            조작 포함 {summary.interactionItems}개 · 초기 화면만 비교 {summary.displayItems.length}개
          </summary>
          <p className="mt-2">초기 화면만 확인한 항목은 {summary.displayItems.join(", ")}입니다.</p>
          <p className="mt-2">
            조작은 예제에 지정한 단계만 확인합니다. 통과해도 모든 속성, 운영체제 동작, 픽셀이 같다는 뜻은 아닙니다.
          </p>
        </details>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="비교 범위">
        {groups.map((g, i) => (
          <Button
            key={g.title}
            variant={tab === i ? "default" : "outline"}
            aria-pressed={tab === i}
            onClick={() => {
              setTab(i);
              setItem("");
            }}
          >
            {g.title} · {g.rows.length}
          </Button>
        ))}
        <NativeSelect
          aria-label="설치 항목 바로가기"
          className="max-w-full sm:ml-auto"
          value={item}
          onChange={(event) => {
            const key = event.target.value;
            setItem(key);
            setTab(byItem.get(key) ?? tab);
          }}
        >
          <NativeSelectOption value="">현재 범위 전체</NativeSelectOption>
          {Array.from(byItem.keys())
            .sort()
            .map((key) => (
              <NativeSelectOption key={key} value={key}>
                {key}
              </NativeSelectOption>
            ))}
        </NativeSelect>
      </nav>
      <Separator />
      <Viewer key={tab + item} group={groups[tab]} item={item} />
      <Separator />
      <p className="text-sm text-muted-foreground">
        픽셀마다 빨강·초록·파랑 중 가장 큰 밝기 차이를 구한 뒤 평균을 냈습니다. 글꼴과 윤곽선 렌더링에 따른 차이가
        포함됩니다. 오류 건수에는 공통 속성·동작 불일치와 빈 표본을 집계합니다.
      </p>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Report />);
