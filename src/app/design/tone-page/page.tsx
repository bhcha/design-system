"use client";

import { use, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { TextLink } from "@/components/ui/text-link";
import { ThemeScope } from "@/components/ui/theme-scope";
import { Tone } from "@/components/ui/tone";

const PLACES = [
  { label: "내 컴퓨터", value: "local" },
  { label: "팀 저장소", value: "team" },
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold tracking-heading">{title}</h2>
      {children}
    </section>
  );
}

/** /design#tone 의 표본. 톤은 문서 전체에 걸려 화면을 따로 둔다. 어두운 화면이 기준이고 ?theme=light 는 밝다. */
export default function TonePageSpecimen({ searchParams }: PageProps<"/design/tone-page">) {
  const light = use(searchParams).theme === "light";
  const screen = (
    <main className="mx-auto flex w-full max-w-160 flex-1 flex-col gap-10 px-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-book tracking-heading break-keep">앱 톤 App tone</h1>
        <p className="text-lg font-book break-keep text-muted-foreground">
          데스크톱 앱 화면을 위한 두 번째 톤. 이 화면이 떠 있는 동안 문서 전체에 걸린다.
        </p>
        <p className="flex gap-4 text-sm">
          <TextLink href={light ? "/design/tone-page" : "/design/tone-page?theme=light"}>
            {light ? "어두운 화면으로" : "밝은 화면으로"}
          </TextLink>
          <TextLink href="/design">카탈로그로 돌아가기</TextLink>
        </p>
      </header>

      <Group title="떠 있는 면">
        <div className="flex flex-wrap items-center gap-2">
          <Dialog>
            <DialogTrigger render={<Button />}>대화상자 열기</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>프로젝트를 지울까요?</DialogTitle>
                <DialogDescription>지운 프로젝트는 되돌릴 수 없습니다.</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>메뉴 열기</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>이름 바꾸기</DropdownMenuItem>
              <DropdownMenuItem>복제</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger render={<Button variant="secondary" />}>팝오버 열기</PopoverTrigger>
            <PopoverContent>
              <PopoverTitle>저장 위치</PopoverTitle>
              <PopoverDescription>이 컴퓨터에만 저장합니다.</PopoverDescription>
            </PopoverContent>
          </Popover>
          <Select items={PLACES} defaultValue="local">
            <SelectTrigger aria-label="저장할 곳">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLACES.map((place) => (
                <SelectItem key={place.value} value={place.value}>
                  {place.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="ghost" onClick={() => toast("저장했습니다", { description: "방금 바꾼 내용입니다." })}>
            알림 띄우기
          </Button>
        </div>
      </Group>
      <Toaster />
    </main>
  );
  return (
    <Tone value="app">
      {light ? (
        screen
      ) : (
        <ThemeScope value="dark" extent="page">
          {screen}
        </ThemeScope>
      )}
    </Tone>
  );
}
