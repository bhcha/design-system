import { useState } from "react";
import { Info, KeyRound, Link2, Sparkle, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatComposer } from "@/components/ui/chat-composer";
import { Density } from "@/components/ui/density";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MarkdownBody } from "@/components/ui/markdown-body";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ThemeScope } from "@/components/ui/theme-scope";
import { Tone } from "@/components/ui/tone";
import { VideoDialog } from "@/components/ui/video-dialog";
import { VideoPlayer } from "@/components/ui/video-player";
import type { Example } from "./types";

function record(detail: string) {
  window.dispatchEvent(new CustomEvent("example-event", { detail }));
}
const message = { placeholder: "메시지를 입력하세요", actions: 1, stop: true, flow: true };
function Composer() {
  const [value, setValue] = useState("");
  const [responding, setResponding] = useState(false);
  return (
    <div className="w-full">
      <ChatComposer
        label="메시지 입력"
        placeholder={message.placeholder}
        value={value}
        onValueChange={setValue}
        actions={
          <Button variant="ghost" size="sm">
            <Link2 />
            첨부
          </Button>
        }
        status={responding ? "responding" : "idle"}
        onStop={() => {
          record("stop");
          setResponding(false);
        }}
        onSubmit={(text) => {
          record("submit:" + text);
          setValue("");
          setResponding(true);
        }}
      />
    </div>
  );
}

function Modal() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>열기</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>변경 사항</DialogTitle>
          <DialogDescription>저장하시겠습니까?</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>취소</DialogClose>
          <Button>저장</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Menu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>더 보기</DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onClick={() => record("pick:편집")}>편집</DropdownMenuItem>
        <DropdownMenuItem>
          복사<DropdownMenuShortcut>Ctrl+C</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>보기</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuCheckboxItem checked>도구 모음</DropdownMenuCheckboxItem>
            <DropdownMenuRadioGroup value="normal">
              <DropdownMenuRadioItem value="small">작게</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="normal">보통</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">삭제</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const title = "계정과 프로젝트의 긴 한국어 이름 및 ABCDEFGHIJKLMNOP";
const links = [
  ["account", title, User],
  ["ai", "AI", Sparkle],
  ["key", "API 키", KeyRound],
  ["app", "앱 정보", Info],
] as const;
function Settings() {
  const [active, setActive] = useState("ai");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(true);
  return (
    <SidebarProvider open={open} onOpenChange={setOpen}>
      <Sidebar aria-label="설정">
        <SidebarHeader>
          <SidebarInput
            placeholder="메뉴 검색"
            aria-label="메뉴 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </SidebarHeader>
        <SidebarContent>
          {["설정", "더 보기"].map((group, i) => (
            <SidebarGroup key={group}>
              <SidebarGroupLabel>{group}</SidebarGroupLabel>
              {!i && (
                <SidebarGroupAction aria-label="기본값" onClick={() => setActive("account")}>
                  <User />
                </SidebarGroupAction>
              )}
              <SidebarGroupContent>
                <SidebarMenu>
                  {links
                    .slice(i * 2, i * 2 + 2)
                    .filter(([, text]) => text.includes(query))
                    .map(([id, text, Icon]) => (
                      <SidebarMenuItem key={id}>
                        <SidebarMenuButton
                          isActive={id === active}
                          aria-current={id === active ? "page" : undefined}
                          onClick={() => {
                            record("press:" + id);
                            setActive(id);
                          }}
                        >
                          <Icon />
                          <span>{text}</span>
                        </SidebarMenuButton>
                        {id === "account" && (
                          <>
                            <SidebarMenuBadge>124</SidebarMenuBadge>
                            <SidebarMenuSub>
                              <SidebarMenuSubItem>
                                <SidebarMenuSubButton
                                  render={<button />}
                                  onClick={() => setActive("details")}
                                  isActive={active === "details"}
                                >
                                  <Info />
                                  <span>세부 정보</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            </SidebarMenuSub>
                          </>
                        )}
                        {id === "ai" && (
                          <SidebarMenuAction aria-label="추가" onClick={() => setActive("추가")}>
                            <Sparkle />
                          </SidebarMenuAction>
                        )}
                      </SidebarMenuItem>
                    ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <SidebarSeparator />
          설정
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <SidebarTrigger aria-expanded={open} />
        {active}
      </SidebarInset>
    </SidebarProvider>
  );
}
const scope = {
  texts: ["저장하기"],
  roles: ["button"],
  steps: [{ key: "Tab", states: [{ slot: "#button", key: "focused" as const, value: true }] }],
};
const markdown =
  '# 마크다운 본문\n\n**굵게**, *기울임*, ~~지움~~, `코드`, [링크](https://example.org)가 한 줄에 있다.\n\n1. 첫째\n2. 둘째\n   - [x] 끝낸 일\n   - [ ] 남은 일\n\n> 인용한 글\n\n```rust\nfn main() {\n    println!("안녕");\n}\n```\n\n| 이름 | 값 |\n|---|--:|\n| 가 | 1 |\n| 나 | 2 |\n';
function clip() {
  return document.querySelector<HTMLMetaElement>('meta[name="clip"]')!.content;
}

export const cases: Record<string, Example> = {
  "chat-composer": {
    geometry: ["chat-composer", "input-group", "input-group-control", "chat-composer-submit"],
    render: Composer,
    props: message,
    texts: ["메시지 입력", message.placeholder, "첨부", "보내기"],
    slots: ["chat-composer", "input-group-control", "chat-composer-submit"],
    states: [{ slot: "chat-composer-submit", key: "disabled", value: true }],
    steps: [
      {
        click: "@input-group-control",
        states: [{ slot: { web: "#textbox", native: "#multilinetextinput" }, key: "focused", value: true }],
      },
      { key: "a", texts: ["a"], states: [{ slot: "chat-composer-submit", key: "disabled", value: false }] },
      { key: "Enter", events: ["submit:a"], texts: ["중지", message.placeholder] },
      {
        click: "@chat-composer-submit",
        events: ["stop"],
        texts: ["보내기"],
        states: [{ slot: "chat-composer-submit", key: "disabled", value: true }],
      },
    ],
  },
  density: {
    geometry: ["button"],
    ...scope,
    width: 800,
    render: () => (
      <Density value="compact">
        <Button>저장하기</Button>
      </Density>
    ),
  },
  "theme-scope": {
    geometry: ["button"],
    ...scope,
    render: () => (
      <ThemeScope value="dark">
        <div className="w-full bg-background">
          <Button>저장하기</Button>
        </div>
      </ThemeScope>
    ),
  },
  tone: {
    geometry: ["button"],
    ...scope,
    render: () => (
      <Tone value="app">
        <Button>저장하기</Button>
      </Tone>
    ),
  },
  dialog: {
    geometry: ["dialog-trigger"],
    render: Modal,
    texts: ["열기"],
    absent: ["저장하시겠습니까?"],
    steps: [
      { click: "열기", roles: ["dialog"], texts: ["변경 사항", "저장하시겠습니까?", "취소", "저장"] },
      { key: "Escape", absent: ["변경 사항"], states: [{ slot: "dialog-trigger", key: "focused", value: true }] },
      { key: "Enter", roles: ["dialog"], texts: ["취소"] },
      { click: "취소", absent: ["변경 사항"] },
    ],
  },
  "dropdown-menu": {
    geometry: ["dropdown-menu-trigger"],
    render: Menu,
    texts: ["더 보기"],
    absent: ["편집"],
    steps: [
      { click: "더 보기", ordered: ["편집", "복사", "Ctrl+C", "보기", "삭제"], roles: ["menu"] },
      {
        hover: "@dropdown-menu-sub-trigger",
        index: 0,
        slots: ["dropdown-menu-content", "dropdown-menu-sub-content"],
        texts: ["도구 모음", "작게", "보통"],
      },
      { key: "Escape", absent: ["도구 모음"], texts: ["편집"] },
      { click: "편집", events: ["pick:편집"], absent: ["삭제"] },
    ],
  },
  "markdown-body": {
    geometry: ["markdown-body", "markdown-heading", "markdown-table"],
    render: () => (
      <div className="w-full">
        <MarkdownBody text={markdown} onLinkClick={(href) => record("link:" + href)} />
      </div>
    ),
    props: { text: markdown },
    height: 760,
    ordered: [
      "마크다운 본문",
      "굵게",
      "기울임",
      "지움",
      "코드",
      "링크",
      "첫째",
      "둘째",
      "끝낸 일",
      "남은 일",
      "인용한 글",
      "안녕",
      "이름",
      "값",
    ],
    roles: ["link"],
    events: [],
    steps: [
      { key: "Tab", states: [{ slot: "#link", key: "focused", value: true }] },
      { key: "Enter", events: ["link:https://example.org/"] },
      { click: "#link", events: ["link:https://example.org/"] },
    ],
  },
  sidebar: {
    render: Settings,
    width: 940,
    props: { full: true, label: "더 보기", pick: true, title },
    texts: [title, "124", "기본값", "추가", "세부 정보", "AI", "API 키", "앱 정보"],
    apart: [
      { left: title, right: "@sidebar-menu-badge", gap: 4 },
      { left: "AI", right: "@sidebar-menu-action", gap: 4 },
    ],
    slots: ["sidebar-menu-badge", "sidebar-menu-action", "sidebar-menu-sub-button"],
    states: [{ slot: "sidebar-menu-button", index: 1, key: "current", value: true }],
    steps: [
      { click: "@sidebar-group-action", texts: ["account"] },
      {
        click: "@sidebar-menu-action",
        states: [{ slot: "sidebar-menu-button", index: 0, key: "current", value: false }],
      },
      { click: "세부 정보", texts: ["details"] },
      {
        click: "API 키",
        events: ["press:key"],
        texts: ["key"],
        states: [{ slot: "sidebar-menu-button", index: 2, key: "current", value: true }],
      },
      { click: "@sidebar-trigger", states: [{ slot: "sidebar-trigger", key: "expanded", value: false }] },
      {
        click: "@sidebar-trigger",
        states: [{ slot: "sidebar-trigger", key: "expanded", value: true }],
        texts: ["124", "key"],
      },
    ],
  },
  "video-dialog": {
    render: () => <VideoDialog trigger={<Button>예제 영상 열기</Button>} label="예제 영상 열기" src={clip()} />,
    texts: ["예제 영상 열기"],
    missing: ["video-player"],
    height: 680,
    steps: [
      {
        click: "예제 영상 열기",
        geometry: ["dialog-content", "video-player"],
        slots: ["video-player"],
        roles: ["dialog"],
        texts: ["재생"],
      },
      { key: "Escape", missing: ["video-player"], texts: ["예제 영상 열기"] },
    ],
  },
  "video-player": {
    geometry: ["video-player", "video-player-controls", "video-player-toggle"],
    render: () => <VideoPlayer label="예제 영상" src={clip()} />,
    texts: ["예제 영상", "재생", "00:00 / 00:15"],
    slots: ["video-player", "video-player-controls", "video-player-seek", "video-player-time"],
    height: 540,
    apart: [{ left: "@video-player-seek", right: "@video-player-time", gap: 4 }],
    steps: [
      { key: "Tab", states: [{ slot: "video-player-toggle", key: "focused", value: true }] },
      { key: "Tab", states: [{ slot: "#slider", key: "focused", value: true }] },
      { key: "ArrowRight", texts: ["00:01 / 00:15"] },
      { key: "PageUp", texts: ["00:06 / 00:15"] },
      { key: "PageDown", texts: ["00:01 / 00:15"] },
      { key: "End", texts: ["00:15 / 00:15", "다시 재생"] },
      { key: "Home", texts: ["00:00 / 00:15"], absent: ["다시 재생"] },
      { click: "@video-player-toggle", texts: ["일시정지"] },
      { click: "@video-player-toggle", texts: ["재생"], absent: ["일시정지"] },
    ],
  },
};
