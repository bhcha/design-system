"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Specimen } from "../_catalog";
import paths from "./world-paths.json";

// Natural Earth 1:110m Admin 0 (public domain). 경도와 위도를 1도당 3단위로 투영한 정적 SVG 경로.
// https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/
// 지점과 수치는 실제 통계와 무관한 카탈로그 예시다.
const offices = [
  { id: "KOR", city: "서울", lon: 127, lat: 38, count: 128 },
  { id: "AUS", city: "시드니", lon: 151, lat: -34, count: 81 },
  { id: "FRA", city: "파리", lon: 2, lat: 49, count: 64 },
  { id: "BRA", city: "상파울루", lon: -47, lat: -24, count: 42 },
  { id: "CAN", city: "밴쿠버", lon: -123, lat: 49, count: 24 },
].map((office) => ({ ...office, x: 3 * (180 + office.lon), y: 3 * (90 - office.lat) }));

function origin(center: number, total: number, zoom: number) {
  return Math.max(0, Math.min(center - total / (2 * zoom), total - total / zoom));
}

export function MapExample() {
  const [zoom, setZoom] = useState(1);
  const [active, setActive] = useState(offices[0]);
  const bounds = [origin(active.x, 1080, zoom), origin(active.y, 450, zoom), 1080 / zoom, 450 / zoom];
  return (
    <Specimen name="button-group.tsx" covers="card button" state="지점별 분포 · 확대와 축소" span>
      <Card className="w-full" data-example="region-map">
        <CardHeader>
          <CardTitle>지점별 사진 접수</CardTitle>
          <CardDescription>접수량이 많을수록 진하게 표시합니다. 지점을 선택한 뒤 확대해 보세요.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span role="status" className="font-medium tabular-nums">{active.city} · {active.count}장 · {zoom * 100}%</span>
            <ButtonGroup aria-label="지도 배율">
              <Button size="icon-sm" variant="outline" aria-label="지도 축소" disabled={zoom === 1}
                onClick={() => setZoom(zoom / 2)}><Minus /></Button>
              <Button size="sm" variant="outline" onClick={() => setZoom(1)}>전체</Button>
              <Button size="icon-sm" variant="outline" aria-label="지도 확대" disabled={zoom === 4}
                onClick={() => setZoom(zoom * 2)}><Plus /></Button>
            </ButtonGroup>
          </div>
          <svg viewBox={bounds.join(" ")} className="aspect-12/5 w-full" role="img"
            aria-label={"지점별 사진 접수 지도, 선택한 지점 " + active.city}>
            <g className="fill-foreground stroke-background" strokeWidth={0.8 / zoom} fillRule="evenodd">
              {Object.entries(paths).map(([code, d]) => {
                const site = offices.find(({ id }) => id === code);
                return <path key={code} d={d} fillOpacity={site ? 0.3 + site.count / 256 : 0.15} />;
              })}
            </g>
            {offices.map((office) =>
              <circle key={office.id} cx={office.x} cy={office.y} r={(office === active ? 14 : 9) / zoom}
                strokeWidth={4 / zoom} className="fill-status-info stroke-background" />)}
          </svg>
          <div role="group" aria-label="지점별 접수량" className="flex flex-wrap gap-2">
            {offices.map((office) =>
              <Button key={office.id} size="sm" variant={office === active ? "default" : "outline"}
                aria-pressed={office === active} onClick={() => setActive(office)}>
                {office.city} {office.count}장
              </Button>)}
          </div>
        </CardContent>
      </Card>
    </Specimen>
  );
}
