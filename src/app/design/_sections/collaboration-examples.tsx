"use client";

import { useRef, useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardMedia, CardTitle } from "@/components/ui/card";
import { ChatComposer } from "@/components/ui/chat-composer";
import { ChatMessage, ChatMessageList } from "@/components/ui/chat-message";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress, ProgressLabel } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ThumbnailButton } from "@/components/ui/thumbnail-button";
import { Label } from "@/components/ui/label";
import { Specimen } from "../_catalog";
import { Photo, photos } from "./sample-photos";

function Discussion() {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<{ id: number; text: string }[]>([]);
  const sequence = useRef(0);
  return (
    <Card data-example="discussion" className="w-full">
      <CardHeader><CardTitle>사진집 편집팀</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <Separator className="flex-1" /><time dateTime="2026-08-03">8월 3일 월요일</time><Separator className="flex-1" />
        </div>
        <ChatMessageList label="표지 논의">
          <ChatMessage sender="assistant" speaker="다온 · 14:08">
            <span className="flex items-start gap-2">
              <Avatar size="sm"><AvatarFallback>다</AvatarFallback></Avatar>
              표지는 해 질 무렵 사진으로 할까요?
            </span>
          </ChatMessage>
          <ChatMessage sender="user" speaker="나 · 14:12 · 14:15 읽음" className="max-w-full items-end">
            좋아요. 제목은 왼쪽에 둘게요.
          </ChatMessage>
          {messages.map(({ id, text }) => (
            <ChatMessage key={id} sender="user" speaker="나" className="items-end **:min-w-0 **:max-w-full">
              {text}
            </ChatMessage>
          ))}
        </ChatMessageList>
        <ChatComposer label="표지 논의에 답장" layout="inline" submitDisplay="label"
          value={draft} onValueChange={setDraft} placeholder="답장 쓰기"
          onSubmit={(text) => {
            const message = { id: ++sequence.current, text: text.trim() };
            setMessages((previous) => [...previous, message]);
            setDraft("");
          }} />
      </CardContent>
    </Card>
  );
}

function Profile() {
  const [following, setFollowing] = useState(false);
  return (
    <Card data-example="profile" className="w-full">
      <CardMedia className="aspect-4/1"><div className="flex aspect-4/1 items-center overflow-hidden"><Photo index={1} /></div></CardMedia>
      <CardContent className="flex flex-col items-center gap-3 text-center">
        <Avatar size="xl">
          <AvatarImage src="/design-samples/jeju.png" alt="다온의 풍경 사진" className="max-w-none size-2/1 object-left-top" />
          <AvatarFallback>온</AvatarFallback>
        </Avatar>
        <div><CardTitle>다온</CardTitle><p className="text-muted-foreground">섬의 빛과 계절을 기록합니다.</p></div>
        <Separator />
        <dl className="grid w-full grid-cols-3 gap-2">
          {([["사진", 128], ["팔로워", following ? 347 : 346], ["팔로잉", 79]] as const).map(([label, value]) =>
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}</dd>
            </div>)}
        </dl>
        <Button size="sm" variant={following ? "outline" : "default"} aria-pressed={following}
          aria-label="다온 팔로우" onClick={() => setFollowing(!following)}>{following ? "팔로잉" : "팔로우"}</Button>
      </CardContent>
    </Card>
  );
}

function Library() {
  const [selected, setSelected] = useState<number[]>([0, 3]);
  return (
    <div data-example="photo-library" className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong role="status">표지 후보 · {photos.length}장 중 {selected.length}장 선택</strong>
        <Button size="sm" variant="outline" onClick={() =>
          setSelected(selected.length === photos.length ? [] : photos.map((_, i) => i))}>
          {selected.length === photos.length ? "선택 해제" : "전체 선택"}
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="group" aria-label="표지 후보">
        {photos.map(([name], i) =>
          <ThumbnailButton key={name} label={name} caption={name} selected={selected.includes(i)}
            onClick={() => setSelected(selected.includes(i) ? selected.filter((n) => n !== i) : [...selected, i])}
            media={<Photo index={i} />} />)}
      </div>
    </div>
  );
}

const assignments = [
  { id: 128, category: "인쇄", name: "접지 안내서", owner: "봄", tasks: ["종이 선택", "인쇄 요청"] },
  { id: 127, category: "디자인", name: "사진집 표지", owner: "다온", tasks: ["구도 확정", "제목 조판", "교정지 검토"] },
  { id: 125, category: "번역", name: "영문 소개", owner: "여울", tasks: ["초안 작성", "번역 검수"] },
];

function Board() {
  const [done, setDone] = useState(["구도 확정", "초안 작성", "번역 검수"]);
  const cards = assignments.map((item) => {
    const count = item.tasks.filter((task) => done.includes(task)).length;
    return { ...item, count, stage: count === 0 ? "대기" : count === item.tasks.length ? "완료" : "진행 중" };
  });
  return (
    <div data-example="task-board" className="grid w-full gap-4 md:grid-cols-3">
      {["대기", "진행 중", "완료"].map((stage) => {
        const items = cards.filter((item) => item.stage === stage);
        return (
          <section key={stage} aria-label={stage} className="flex flex-col gap-2">
            <h3 className="flex items-center gap-2 font-semibold">{stage}<Badge variant="secondary">{items.length}</Badge></h3>
            {items.map(({ id, category, name, owner, tasks, count }) =>
              <Card key={id} size="sm">
                <CardHeader>
                  <Badge variant="outline">{category}</Badge>
                  <CardTitle>{name}</CardTitle>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Avatar size="sm"><AvatarFallback>{owner[0]}</AvatarFallback></Avatar> {owner} · #{id}
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <Progress aria-label={name + " 진행률"} value={100 * count / tasks.length}>
                    <ProgressLabel>{name} {count}/{tasks.length}</ProgressLabel>
                  </Progress>
                  <Collapsible defaultOpen>
                    <CollapsibleTrigger render={<Button size="sm" variant="ghost" />}>
                      체크리스트
                    </CollapsibleTrigger>
                    <CollapsibleContent className="flex flex-col gap-2">
                      {tasks.map((task, index) => {
                        const labelId = "task-" + id + "-" + index;
                        return (
                          <Label key={task} id={labelId}>
                            <Checkbox aria-labelledby={labelId} checked={done.includes(task)}
                              onCheckedChange={(checked) => {
                                setDone(checked ? [...done, task] : done.filter((t) => t !== task));
                                // 열이 바뀌며 다시 마운트된 체크박스로 키보드 초점을 옮긴다.
                                requestAnimationFrame(() => document.getElementById(labelId)
                                  ?.querySelector<HTMLElement>('[role="checkbox"]')?.focus());
                              }} />
                            {task}
                          </Label>
                        );
                      })}
                    </CollapsibleContent>
                  </Collapsible>
                </CardContent>
              </Card>)}
            {!items.length && <p className="text-muted-foreground">업무 없음</p>}
          </section>
        );
      })}
      <span role="status" className="sr-only">{cards.map((card) => card.name + " " + card.stage).join(", ")}</span>
    </div>
  );
}

export function CollaborationExamples() {
  return (
    <>
      <Specimen name="chat-message.tsx" covers="chat-composer avatar card separator" state="팀 대화와 답장"><Discussion /></Specimen>
      <Specimen name="avatar.tsx" covers="card button separator" state="프로필과 팔로우"><Profile /></Specimen>
      <Specimen name="thumbnail-button.tsx" covers="button" state="사진 모음과 일괄 선택" span><Library /></Specimen>
      <Specimen name="progress.tsx" covers="avatar badge card checkbox label collapsible button" state="진행률에 따라 이동하는 업무" span><Board /></Specimen>
    </>
  );
}
