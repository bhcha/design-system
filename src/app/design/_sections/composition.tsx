"use client";

import Image from "next/image";
import { Fragment, useEffect, useRef, useState } from "react";
import { Clock3, Ellipsis, Folder, Images, Info, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ThumbnailButton } from "@/components/ui/thumbnail-button";
import { InfoPopover } from "@/components/ui/info-popover";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemSeparator, ItemTitle } from "@/components/ui/item";
import { Progress } from "@/components/ui/progress";
import {
  Sidebar, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuAction, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { ThemeScope } from "@/components/ui/theme-scope";
import { Section, Specimen } from "../_catalog";

const albums = [
  ["제주의 여름 풍경과 해안 마을 사진집 7호", "128"],
  ["Jeju Summer Coast Editorial Collection", "1,248"],
  ["표지", "7"],
  ["지난 계절에 수집한 제주 해안 마을과 숲길의 사진 원본", "12,345"],
] as const;

const metrics = [
  ["선별 완료", 96, "전체 128장 중 75%", "원본 중 선별을 마친 비율입니다. 아직 32장이 남았습니다.", Images],
  ["최종 후보", 24, "어제보다 6장 증가", "어제까지 고른 18장에 오늘 6장을 추가했습니다.", Star],
  ["남은 검수", 8, "오늘 3장 마감", "표지 3장, 본문 4장, 뒷표지 1장의 검수가 남았습니다.", Clock3],
] as const;

const reviews = [
  ["표지 사진", 3, "서윤", "08-21", "오늘 마감", "warning"],
  ["본문 펼침면", 4, "민우", "08-23", "검수 중", "info"],
  ["뒷표지 사진", 1, "하린", "08-25", "검수 대기", "outline"],
] as const;

const photos = [
  ["우도 해협", "top-0 left-0 -bottom-full -right-full"],
  ["다랑쉬오름", "top-0 right-0 -bottom-full -left-full"],
  ["섭지코지", "bottom-0 left-0 -top-full -right-full"],
  ["차귀도 일몰", "bottom-0 right-0 -top-full -left-full"],
] as const;

// 한 장에 담긴 네 컷 중 해당 모서리를 보여 준다.
function Photo({ index }: { index: number }) {
  return (
    <span className="relative block aspect-3/2 w-full overflow-hidden">
      <span className={`absolute ${photos[index][1]}`}>
        <Image alt="" src="/design-samples/jeju.png" fill sizes="(min-width: 768px) 50vw, 100vw" />
      </span>
    </span>
  );
}

function Photos() {
  const [photo, setPhoto] = useState<number | null>(null);
  return (
    <section aria-labelledby="album-photos" className="flex flex-col gap-2">
      <h4 id="album-photos" data-guide="" className="text-base font-semibold">대표 사진</h4>
      <div data-guide="" className="grid grid-cols-2 gap-3 @reading/body:grid-cols-4">
        {photos.map(([name], index) => (
          <ThumbnailButton key={name} label={name + " 크게 보기"} caption={name}
            media={<Photo index={index} />} onClick={() => setPhoto(index)} />
        ))}
      </div>
      <Dialog open={photo !== null} onOpenChange={(open) => { if (!open) setPhoto(null); }}>
        {photo !== null && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{photos[photo][0]}</DialogTitle>
              <DialogDescription>제주의 여름 · 대표 사진 {photo + 1} / {photos.length}</DialogDescription>
            </DialogHeader>
            <Photo index={photo} />
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setPhoto((photo + photos.length - 1) % photos.length)}>이전 사진</Button>
              <Button variant="outline" onClick={() => setPhoto((photo + 1) % photos.length)}>다음 사진</Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}

function AlbumMenu({ actions }: { actions: boolean }) {
  return (
    <SidebarProvider className="min-h-0 w-60 max-w-full shrink-0">
      <Sidebar collapsible="none" className="h-auto w-full">
        <SidebarGroup>
          <SidebarGroupLabel>사진집</SidebarGroupLabel>
          <SidebarMenu>
            {albums.map(([name, count], i) => (
              <SidebarMenuItem key={name}>
                <InfoPopover
                  title={name}
                  trigger={
                    <SidebarMenuButton isActive={i === 0} aria-current={i === 0 ? "page" : undefined}>
                      <Folder aria-hidden="true" />
                      <span>{name}</span>
                    </SidebarMenuButton>
                  }
                >
                  사진 {count}장
                </InfoPopover>
                <SidebarMenuBadge>{count}</SidebarMenuBadge>
                {actions && (
                  <InfoPopover title="사진집 정보" trigger={
                    <SidebarMenuAction aria-label={name + " 정보"}><Ellipsis aria-hidden="true" /></SidebarMenuAction>
                  }>
                    {name} · 사진 {count}장
                  </InfoPopover>
                )}
                {i === 0 && (
                  <SidebarMenuSub>
                    <SidebarMenuSubItem><SidebarMenuSubButton href="#album-summary">선별 현황</SidebarMenuSubButton></SidebarMenuSubItem>
                    <SidebarMenuSubItem><SidebarMenuSubButton href="#album-review">검수 일정</SidebarMenuSubButton></SidebarMenuSubItem>
                  </SidebarMenuSub>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </Sidebar>
    </SidebarProvider>
  );
}

// 기준선은 실제 박스 위치를 따라간다. 검사 중에도 레이아웃과 포인터 동작을 바꾸지 않는다.
function Guides() {
  const ref = useRef<SVGSVGElement>(null);
  const [gaps, setGaps] = useState<{ start: number; end: number }[]>([]);
  useEffect(() => {
    const root = ref.current!.parentElement!;
    const targets = [...root.querySelectorAll("[data-guide]")];
    const observer = new ResizeObserver(() => {
      const top = root.getBoundingClientRect().top;
      const rects = targets.map((target) => target.getBoundingClientRect());
      setGaps(rects.slice(1).map((rect, i) => ({ start: rects[i].bottom - top, end: rect.top - top })));
    });
    for (const target of [root, ...targets]) observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return (
    <svg ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible text-status-danger">
      <line x1="0" x2="0" y1="0" y2="100%" stroke="currentColor" strokeDasharray="4 4" />
      {gaps.map(({ start, end }, i) => (
        <g key={i}>
          <path d={`M0 ${start} h8 m-4 0 V${end} m-4 0 h8`} stroke="currentColor" fill="none" />
          <text x="-2" textAnchor="end" y={(start + end) / 2} dominantBaseline="central" fill="currentColor" className="text-xs font-medium">{Math.round(end - start)}</text>
        </g>
      ))}
    </svg>
  );
}

export function CompositionSection() {
  const [dark, setDark] = useState(false);
  const [actions, setActions] = useState(false);
  const [guides, setGuides] = useState(false);
  const album = (
    <div data-album="" className="@container w-full min-w-0">
      <Card variant="flat" className="gap-0 py-0 @pricing:flex-row">
        <AlbumMenu actions={actions} />
        <div className="@container/body min-w-0 flex-1 p-4 @pricing:p-8">
          <div className="relative flex flex-col gap-6">
            <header data-guide="" className="flex flex-col gap-1">
              <p className="text-xs text-muted-foreground">여행 사진집 · Vol. 07</p>
              <h3 className="text-2xl font-medium tracking-heading">제주의 여름</h3>
            </header>
            <div className="flex flex-col gap-8">
              <section id="album-summary" aria-label="선별 현황" data-guide="" className="grid scroll-mt-24 gap-3 @reading/body:grid-cols-3">
                {metrics.map(([title, count, context, detail, Icon], i) => (
                  <Card key={title} className="gap-2">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-sm"><Icon className="size-control-icon" aria-hidden="true" />{title}</span>
                        <InfoPopover title={title} trigger={
                          <Button variant="ghost" size="icon-xs" aria-label={title + " 집계 기준"}><Info /></Button>
                        }>{detail}</InfoPopover>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-1">
                      <p className="flex items-baseline gap-1 text-sm"><strong className="text-3xl font-medium tabular-nums">{count}</strong>장</p>
                      <p className="text-xs text-muted-foreground">{context}</p>
                      {i === 0 && <Progress className="mt-1" aria-label="사진 선별률" value={75} />}
                    </CardContent>
                  </Card>
                ))}
              </section>
              <Photos />
              <section aria-labelledby="album-review" className="flex flex-col gap-2">
                <div data-guide="" className="flex flex-wrap items-center justify-between gap-2">
                  <h4 id="album-review" className="scroll-mt-24 text-base font-semibold">검수 일정</h4>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <AvatarGroup aria-hidden="true">
                      {reviews.map(([, , person]) => (
                        <Avatar key={person} size="sm"><AvatarFallback>{person[0]}</AvatarFallback></Avatar>
                      ))}
                    </AvatarGroup>
                    검수자 3명
                  </div>
                </div>
                <Card data-guide="" size="sm">
                  <ItemGroup>
                    {reviews.map(([name, count, person, date, status, variant], i) => (
                      <Fragment key={name}>
                        {i > 0 && <ItemSeparator />}
                        <Item role="listitem" size="sm">
                          <ItemContent className="@reading/body:flex-row @reading/body:items-center">
                            <ItemTitle className="flex-1">{name} · {count}장</ItemTitle>
                            <ItemDescription className="@reading/body:w-48">
                              {person} · <time dateTime={date}>8월 {date.slice(-2)}일</time> 납품
                            </ItemDescription>
                          </ItemContent>
                          <Badge variant={variant}>{status}</Badge>
                        </Item>
                      </Fragment>
                    ))}
                  </ItemGroup>
                </Card>
              </section>
            </div>
            {guides && <Guides />}
          </div>
        </div>
      </Card>
    </div>
  );
  return (
    <Section id="composition" title="화면 조합" note="긴 이름과 수량, 지표와 검수 일정을 함께 확인합니다. 측정선은 제목과 본문, 구획 사이, 구획 제목과 카드 사이의 실제 간격을 px 단위로 표시합니다.">
      <Specimen name="사진집 편집실" state="긴 메뉴명 · 수량 · 검수" span
        covers="sidebar card avatar badge button info-popover item progress switch theme-scope thumbnail-button dialog">
        <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-2">
          {([
            ["보조 동작", actions, setActions], ["측정선", guides, setGuides], ["어두운 화면", dark, setDark],
          ] as const).map(([label, checked, change]) => (
            <div className="flex items-center gap-2" key={label}>
              <Switch size="sm" aria-label={label} checked={checked} onCheckedChange={change} />
              {label}
            </div>
          ))}
        </div>
        {dark ? <ThemeScope value="dark">{album}</ThemeScope> : album}
      </Specimen>
    </Section>
  );
}
