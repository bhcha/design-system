"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardGroup, CardHeader, CardMedia, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Masonry } from "@/components/ui/masonry";
import { QuoteBlock } from "@/components/ui/quote-block";
import { Separator } from "@/components/ui/separator";
import { ThumbnailButton } from "@/components/ui/thumbnail-button";
import { VideoDialog } from "@/components/ui/video-dialog";
import { Specimen } from "../_catalog";
import { Photo } from "./sample-photos";

const chapters = [
  ["아침의 포구", "첫 배가 닿기 전, 불이 하나둘 켜지는 바닷가를 담았습니다.", "24장"],
  ["한낮의 숲", "오름 아래 곧게 뻗은 삼나무 길을 따라가 봅니다.", "38장"],
  ["해 질 녘", "하루의 마지막 빛이 바다와 섬 사이로 퍼집니다. 같은 자리에서 한 시간 간격으로 색을 기록했습니다.", "66장"],
] as const;

const notes = [
  ["첫 장면 고르기", "멀리 보이는 섬으로 시작합니다. 다음 장에서 가까운 돌담이 이어지도록 사진의 앞뒤 순서를 맞춥니다."],
  ["바람의 방향", "억새가 기우는 쪽에 여백을 남겨요."],
  ["물때 기록", "같은 포구의 밀물과 썰물을 나란히 놓을 예정입니다. 사진 아래에 시각을 적습니다."],
  ["촬영 일지", "오전 6시 30분 첫 배를 타고 출발했습니다. 구름 사이로 해가 비친 시간은 10분 정도였습니다."],
  ["표지 교정", "표지 글자가 수평선에 닿지 않게 조정했습니다."],
  ["마지막 두 쪽", "사진에 나온 지명과 촬영 날짜를 정리했습니다. 작은 지도에는 걸었던 길을 표시합니다."],
] as const;

export function ReviewContent() {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <Specimen name="card.tsx" state="강조 안내와 추가 정보" covers="card separator button collapsible">
        <Card data-example="feature-intro" size="lg" className="w-full break-keep">
          <CardContent className="flex flex-col gap-6">
            <div className="grid gap-2">
              <h3 className="font-heading text-4xl font-medium text-balance">섬의 하루</h3>
              <p className="text-base text-pretty text-charcoal">
                이른 아침 포구에서 저녁 바다까지, 제주를 걸으며 찍은 사진 128장을 전시합니다.
              </p>
            </div>
            <Separator />
            <Collapsible open={expanded} onOpenChange={setExpanded}>
              <p className="mb-4">8월 3일부터 17일까지 해안 전시실에서 만나요.</p>
              <CollapsibleTrigger render={<Button />}>
                {expanded ? "관람 안내 접기" : "관람 안내 보기"}
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-4">
                오전 10시부터 오후 6시까지 무료로 관람할 수 있습니다. 월요일은 쉽니다.
              </CollapsibleContent>
            </Collapsible>
          </CardContent>
        </Card>
      </Specimen>

      <Specimen name="card.tsx" state="상단을 채우는 사진과 본문" covers="card">
        <Card data-example="cover-card" render={<article />} className="w-full break-keep">
          <CardMedia>
            <Photo index={0} alt="우도 해협을 가로지르는 배와 하얀 물길" />
          </CardMedia>
          <CardHeader>
            <CardTitle><h3>우도 해협의 아침</h3></CardTitle>
            <p>첫 배가 남긴 하얀 물길이 사라질 때까지 같은 자리에서 바다를 바라봤습니다.</p>
          </CardHeader>
          <CardContent><p className="text-xs text-muted-foreground">촬영 노트 · 3분 전 수정</p></CardContent>
        </Card>
      </Specimen>

      <Specimen name="card.tsx" state="왼쪽 사진 · 좁은 폭에서는 위로" covers="card" span>
        <Card data-example="side-card" render={<article />} className="@container/story w-full break-keep">
          <CardContent className="grid items-center gap-4 @reading/story:grid-cols-3">
            <CardMedia placement="inset">
              <div className="absolute inset-y-0 left-1/2 aspect-3/2 -translate-x-1/2">
                <Photo index={3} alt="석양이 비치는 차귀도 앞바다" />
              </div>
            </CardMedia>
            <div className="grid gap-4 @reading/story:col-span-2">
              <div className="grid gap-1">
                <CardTitle><h3>차귀도에 해가 질 때</h3></CardTitle>
                <p>서쪽 바다에 어둠이 내리면 섬의 윤곽이 또렷해집니다. 해가 진 뒤 20분간 달라지는 하늘빛을 담았습니다.</p>
              </div>
              <p className="text-xs text-muted-foreground">촬영 노트 · 15분 전 수정</p>
            </div>
          </CardContent>
        </Card>
      </Specimen>

      <Specimen name="card.tsx" state="경계를 공유하는 카드 묶음" covers="card" span>
        <CardGroup data-example="joined-cards" aria-label="시간대별 사진" className="w-full break-keep">
          {chapters.map(([title, description, count]) => (
            <Card key={title} render={<article />}>
              <CardHeader>
                <CardTitle><h3>{title}</h3></CardTitle>
                <p>{description}</p>
              </CardHeader>
              <CardContent className="mt-auto">
                <p className="text-xs text-muted-foreground">{count}</p>
              </CardContent>
            </Card>
          ))}
        </CardGroup>
      </Specimen>

      <Specimen name="masonry.tsx" state="짧은 열부터 채우는 촬영 노트" covers="masonry card" span>
        <Masonry data-example="masonry" className="w-full break-keep">
          {notes.map(([title, body]) => (
            <Card key={title} render={<article />}>
              <CardHeader><CardTitle><h3>{title}</h3></CardTitle></CardHeader>
              <CardContent>{body}</CardContent>
            </Card>
          ))}
        </Masonry>
      </Specimen>

      <Specimen name="quote-block.tsx" state="본문 교정과 출처가 있는 인용" covers="card separator quote-block">
        <Card className="w-full break-keep">
          <CardContent className="grid gap-4">
            <div data-example="inline-edits" className="grid gap-2">
              <h3 className="font-medium">전시 안내 교정본</h3>
              <p>개막일은 <del>8월 2일</del>에서 <ins>8월 3일</ins>로 바뀌었습니다.</p>
              <p>입장은 <s>오후 6시</s> <mark>오후 5시 30분</mark>까지입니다.</p>
              <p><strong>마지막 날</strong>에는 <em>작가와의 대화</em>를 엽니다.</p>
              <p><small>교정 부호 <u>섬의하루</u>는 띄어쓰기를 확인하세요.</small></p>
            </div>
            <Separator />
            <div data-example="plain-quote">
              <QuoteBlock variant="plain" source={<>전시 기획팀, <cite>섬의 하루</cite> 8쪽</>}>
                하루를 다 걷고 나서야 아침에 보았던 빛이 떠올랐습니다.
              </QuoteBlock>
            </div>
          </CardContent>
        </Card>
      </Specimen>

      <Specimen
        name="video-dialog.tsx"
        state="미리 보기에서 영상 열기"
        covers="video-dialog dialog video-player thumbnail-button"
        note="이 표본은 로컬 영상을 씁니다. 외부 플레이어는 허용할 HTTPS 출처를 지정합니다."
      >
        <div data-example="video-preview" className="w-full break-keep">
          <VideoDialog
            label="전시 영상 미리 보기"
            src="/design-samples/sample-clip.webm"
            trigger={
              <ThumbnailButton
                label="전시 영상 열기, 15초"
                media={<Photo index={2} />}
                badge={<span className="flex items-center gap-1"><Play aria-hidden="true" className="size-3" />00:15</span>}
                caption="전시 영상 미리 보기"
              />
            }
          />
        </div>
      </Specimen>
    </>
  );
}
