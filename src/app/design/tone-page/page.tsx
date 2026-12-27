"use client";

import Image from "next/image";
import { use, useRef, useState, type ReactNode } from "react";
import { EllipsisIcon, FileIcon, FolderIcon, PaperclipIcon, PlusIcon, SearchIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChatComposer } from "@/components/ui/chat-composer";
import { ChatMessage, ChatMessageList, ChatToolCall } from "@/components/ui/chat-message";
import { DefinitionList } from "@/components/ui/definition-list";
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { FormField } from "@/components/ui/form-field";
import { GoogleSignInButton } from "@/components/ui/google-sign-in-button";
import { GuidedTour, type GuidedTourStep } from "@/components/ui/guided-tour";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemButton,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { ProgressSteps } from "@/components/ui/progress";
import { RadioList } from "@/components/ui/radio-list";
import { SelectionToolbar, type SelectionToolbarCommand, type SelectionToolbarRect } from "@/components/ui/selection-toolbar";
import { SearchInput } from "@/components/ui/search-input";
import { SecretInput } from "@/components/ui/secret-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { SidePanel } from "@/components/ui/side-panel";
import { Toaster } from "@/components/ui/sonner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TextLink } from "@/components/ui/text-link";
import { Textarea } from "@/components/ui/textarea";
import { ThemeScope } from "@/components/ui/theme-scope";
import { Tone } from "@/components/ui/tone";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MarkdownToneSpecimen } from "../_sections/markdown";
import { MarkdownEditorToneSpecimen } from "../_sections/markdown-editor";
import { AudioWaveformToneSpecimen } from "../_sections/audio-waveform";
import { DatePickerToneSpecimen } from "../_sections/date-picker";
import { TreeViewDialogSpecimen, TreeViewToneSpecimen } from "../_sections/tree";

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

function InlineComposer() {
  const [value, setValue] = useState("");
  return (
    <ChatComposer
      layout="inline"
      label="메시지 입력"
      placeholder="무엇을 만들까요?"
      value={value}
      onValueChange={setValue}
      onSubmit={() => setValue("")}
      actions={
        <Button variant="ghost" size="icon-sm" aria-label="파일 첨부">
          <PaperclipIcon aria-hidden="true" />
        </Button>
      }
    />
  );
}

const TILE_SEED = ["등대.png", "항구.png", "지도.png"].map((name) => ({
  id: name,
  name,
  meta: "1.2MB",
  mediaDisplay: "tile" as const,
  media: <Image src="/design-samples/figure-placeholder.svg" alt="" width={640} height={360} />,
}));

/** 카드 안의 테두리 없는 메모 — 값을 화면이 갖는다. */
function CardMemo() {
  const [value, setValue] = useState("");
  return (
    <Card size="sm" data-testid="card-memo">
      <CardContent className="flex flex-col gap-2">
        <Textarea
          variant="plain"
          autoSize
          className="max-h-48"
          aria-label="카드 메모"
          placeholder="할 일을 적습니다."
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <Button size="sm" variant="ghost" className="self-end" onClick={() => setValue("")}>
          비우기
        </Button>
      </CardContent>
    </Card>
  );
}

function TileComposer({ labeled = false }: { labeled?: boolean }) {
  const [attachments, setAttachments] = useState(TILE_SEED);
  const [value, setValue] = useState("");
  return (
    <ChatComposer
      layout="inline"
      submitDisplay={labeled ? "label" : "icon"}
      label={labeled ? "그림을 붙인 메시지 입력(이름 버튼)" : "그림을 붙인 메시지 입력"}
      value={value}
      onValueChange={setValue}
      onSubmit={() => setValue("")}
      attachments={attachments}
      onRemoveAttachment={(id) => setAttachments((list) => list.filter((item) => item.id !== id))}
    />
  );
}

const ROWS: { title: string; description?: string; icon?: ReactNode; actions: string[] }[] = [
  { title: "언어", description: "화면에 보이는 글의 언어입니다.", actions: ["바꾸기"] },
  { title: "저장 위치", icon: <FolderIcon />, actions: ["바꾸기"] },
  {
    title: "그림",
    description:
      "그림 콘티, 인물 시트, 낱장 그림을 만듭니다. 지금은 계정 로그인으로 쓰고 있으며 오늘 무료 그림은 서른 장 남았습니다. 자정에 다시 채워집니다. 다른 방법을 더하면 순서대로 이어서 씁니다.",
    actions: ["키 넣기", "방법 더하기"],
  },
];

const LAYOUTS = [
  { label: "All cuts on one sheet", value: "sheet" },
  { label: "컷마다 한 장씩 나누어 저장하기", value: "split" },
  { label: "한 장", value: "one" },
];

function SelectSpecimens() {
  const options = (
    <SelectContent>
      {LAYOUTS.map((layout) => (
        <SelectItem key={layout.value} value={layout.value}>
          {layout.label}
        </SelectItem>
      ))}
    </SelectContent>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select items={LAYOUTS} defaultValue="sheet">
        <SelectTrigger size="md" aria-label="긴 영문 값" className="w-44">
          <SelectValue />
        </SelectTrigger>
        {options}
      </Select>
      <Select items={LAYOUTS} defaultValue="split">
        <SelectTrigger aria-label="긴 한글 값" className="w-44">
          <SelectValue />
        </SelectTrigger>
        {options}
      </Select>
      <Select items={LAYOUTS} defaultValue="split">
        <SelectTrigger aria-label="아이콘과 긴 값" className="w-44">
          <SelectValue>
            {(value: string) => (
              <>
                <FileIcon aria-hidden="true" />
                {LAYOUTS.find((layout) => layout.value === value)?.label}
              </>
            )}
          </SelectValue>
        </SelectTrigger>
        {options}
      </Select>
      <Select items={LAYOUTS}>
        <SelectTrigger aria-label="긴 자리표시 글" className="w-44">
          <SelectValue placeholder="내보낼 방식을 하나 골라 주세요" />
        </SelectTrigger>
        {options}
      </Select>
      <Select items={LAYOUTS} defaultValue="one">
        <SelectTrigger aria-label="짧은 값">
          <SelectValue />
        </SelectTrigger>
        {options}
      </Select>
    </div>
  );
}

function RowsGroup() {
  return (
    <Group title="고르기와 행">
      <SelectSpecimens />
      <RadioList
        aria-label="작업 방식"
        name="tone-mode"
        defaultValue="guide"
        options={[
          { value: "guide", title: "차근차근", description: "단계마다 확인하고 넘어갑니다." },
          { value: "fast", title: "한 번에", description: "끝까지 만든 뒤 보여 줍니다." },
          { value: "team", title: "함께", disabled: true, disabledReason: "팀에 들어가면 쓸 수 있습니다." },
        ]}
      />
      <Card variant="flat" className="gap-0 py-0" data-testid="summary">
        <DefinitionList
          layout="inline"
          items={[
            { term: "계정", description: "gildong@example.com" },
            { term: "저장 위치", description: "내 컴퓨터" },
            { term: "언어", description: "확인 필요", missing: true },
          ]}
        />
      </Card>
      <Card variant="flat" className="gap-0 py-0" data-testid="rows">
        {ROWS.map((row, index) => (
          <div key={row.title}>
            {index > 0 ? <ItemSeparator className="my-0" /> : null}
            <Item>
              {row.icon ? (
                <ItemMedia variant="icon" aria-hidden="true">
                  {row.icon}
                </ItemMedia>
              ) : null}
              <ItemContent>
                <ItemTitle>{row.title}</ItemTitle>
                {row.description ? <ItemDescription>{row.description}</ItemDescription> : null}
              </ItemContent>
              <ItemActions>
                {row.actions.map((action) => (
                  <Button key={action} size="sm" variant="outline">
                    {action}
                  </Button>
                ))}
              </ItemActions>
            </Item>
          </div>
        ))}
      </Card>
      <Card variant="flat" data-testid="settings">
        <ItemGroup>
          <Item role="listitem">
            <ItemContent>
              <ItemTitle>내보내기 방식</ItemTitle>
              <ItemDescription>다음에 내보낼 때 먼저 골라 둡니다.</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Select items={LAYOUTS} defaultValue="one">
                <SelectTrigger size="sm" aria-label="내보내기 방식">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LAYOUTS.map((layout) => (
                    <SelectItem key={layout.value} value={layout.value}>
                      {layout.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </ItemActions>
          </Item>
          <ItemSeparator />
          <Item role="listitem">
            <ItemContent>
              <ItemTitle>내보낸 폴더</ItemTitle>
            </ItemContent>
            <ItemActions>
              <Button size="sm" variant="outline">
                폴더 고르기
              </Button>
            </ItemActions>
          </Item>
        </ItemGroup>
      </Card>
    </Group>
  );
}

const PROJECTS = ["봄 소개 영상", "제품 안내", "모임 초대"];
const SETTINGS = ["일반 설정", "화면과 글자", "내 연결", "단축키 목록"];
const KEYS = [
  { title: "되돌리기", keys: "⌘Z" },
  { title: "다시 하기", keys: "⇧⌘Z" },
  { title: "확대 · 축소", keys: "⌘+ / ⌘−" },
  { title: "화면 옮기기", keys: "Space + drag" },
  { title: "입력 언어 바꾸기", keys: "한/영" },
];

function KeysGroup() {
  return (
    <Group title="키 표시">
      <Card variant="flat" className="gap-0 py-0" data-testid="keys">
        {KEYS.map((row, index) => (
          <div key={row.title}>
            {index > 0 ? <ItemSeparator className="my-0" /> : null}
            <Item>
              <ItemContent>
                <ItemTitle>{row.title}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <Kbd>{row.keys}</Kbd>
              </ItemActions>
            </Item>
          </div>
        ))}
        <ItemSeparator className="my-0" />
        <Item>
          <ItemContent>
            <ItemTitle>묶음</ItemTitle>
          </ItemContent>
          <ItemActions>
            <KbdGroup data-testid="key-group">
              <Kbd>⌘+</Kbd>/<Kbd>⌘−</Kbd>
            </KbdGroup>
          </ItemActions>
        </Item>
      </Card>
      <div data-testid="key-narrow" className="w-10">
        <Kbd>Space + drag</Kbd>
      </div>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger render={<Button size="sm" variant="outline" className="self-start" />}>단축키 보기</TooltipTrigger>
          <TooltipContent>
            저장 <Kbd>⌘S</Kbd>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </Group>
  );
}

function AvatarSpecimen() {
  return (
    <Group title="계정">
      <Card variant="flat" className="gap-0 py-0" data-testid="accounts">
        <Item>
          <Avatar shape="square" size="xl" aria-hidden="true">
            <AvatarFallback tone="violet">G</AvatarFallback>
          </Avatar>
          <ItemContent>
            <ItemTitle>길동</ItemTitle>
            <ItemDescription>사진이 없는 계정입니다.</ItemDescription>
          </ItemContent>
        </Item>
        <ItemSeparator className="my-0" />
        <Item>
          <Avatar shape="square" size="xl" aria-hidden="true">
            <AvatarImage src="/design-samples/figure-placeholder.svg" alt="" />
            <AvatarFallback tone="violet">N</AvatarFallback>
          </Avatar>
          <ItemContent>
            <ItemTitle>나래</ItemTitle>
            <ItemDescription>사진이 있는 계정입니다.</ItemDescription>
          </ItemContent>
        </Item>
      </Card>
      <div className="flex flex-wrap items-center gap-4" data-testid="avatars">
        {(["sm", "default", "lg"] as const).map((size) => (
          <Avatar key={size} shape="square" size={size}>
            <AvatarFallback>AT</AvatarFallback>
          </Avatar>
        ))}
        <AvatarGroup>
          <Avatar shape="square" size="xl">
            <AvatarFallback tone="violet">G</AvatarFallback>
          </Avatar>
          <Avatar shape="square" size="xl">
            <AvatarFallback>AT</AvatarFallback>
            <AvatarBadge />
          </Avatar>
          <AvatarGroupCount>+3</AvatarGroupCount>
        </AvatarGroup>
      </div>
    </Group>
  );
}

function SidebarSpecimen() {
  return (
    <Group title="사이드바">
      <div className="flex flex-wrap items-start gap-6">
        <Card className="h-56 w-64 gap-0 overflow-hidden py-0" data-testid="sidebar-default">
          <SidebarProvider className="h-full min-h-0">
            <Sidebar collapsible="none" aria-label="표본 사이드바">
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupLabel>프로젝트</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {PROJECTS.map((name, index) => (
                        <SidebarMenuItem key={name}>
                          <SidebarMenuButton isActive={index === 0} aria-current={index === 0 ? "page" : undefined}>
                            <FolderIcon aria-hidden="true" />
                            <span>{name}</span>
                          </SidebarMenuButton>
                          <SidebarMenuBadge>{index + 2}</SidebarMenuBadge>
                        </SidebarMenuItem>
                      ))}
                      <SidebarMenuItem>
                        <SidebarMenuButton disabled>
                          <FolderIcon aria-hidden="true" />
                          <span>보관한 영상</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
            </Sidebar>
          </SidebarProvider>
        </Card>
        <Card className="h-56 w-64 gap-0 overflow-hidden py-0" data-testid="sidebar-md">
          <SidebarProvider className="h-full min-h-0">
            <Sidebar collapsible="none" size="md" aria-label="표본 설정 사이드바">
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupLabel>설정</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {SETTINGS.map((name, index) => (
                        <SidebarMenuItem key={name}>
                          <SidebarMenuButton isActive={index === 0} aria-current={index === 0 ? "page" : undefined}>
                            <FileIcon aria-hidden="true" />
                            <span>{name}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
            </Sidebar>
          </SidebarProvider>
        </Card>
      </div>
    </Group>
  );
}

function TabsSpecimen() {
  return (
    <Group title="탭">
      <div className="flex flex-wrap items-center gap-6">
        <Tabs defaultValue="capture">
          <TabsList aria-label="글자 탭">
            <TabsTrigger value="capture">캡처</TabsTrigger>
            <TabsTrigger value="connect">연결</TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs defaultValue="capture">
          <TabsList aria-label="아이콘 탭" className="group-data-horizontal/tabs:h-auto">
            <TabsTrigger value="capture" className="h-12.5 w-19 flex-none flex-col">
              <FileIcon aria-hidden="true" className="size-4.5" />
              <span className="text-xs">캡처</span>
            </TabsTrigger>
            <TabsTrigger value="connect" className="h-12.5 w-19 flex-none flex-col">
              <FolderIcon aria-hidden="true" className="size-4.5" />
              <span className="text-xs">연결</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs defaultValue="capture">
          <TabsList variant="line" aria-label="밑줄 탭">
            <TabsTrigger value="capture">캡처</TabsTrigger>
            <TabsTrigger value="connect">연결</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </Group>
  );
}

const CARD_COMMANDS: readonly SelectionToolbarCommand[] = [
  { id: "view", label: "크게 보기" },
  { id: "generate", label: "생성", icon: <SparklesIcon aria-hidden="true" /> },
  { id: "split", label: "컷 분리", disabled: true },
  { id: "export", label: "내보내기", placement: "menu" },
  { id: "delete", label: "삭제", placement: "pinned", variant: "destructive" },
];

function ToolbarSpecimen() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<SelectionToolbarRect | null>(null);
  return (
    <Group title="선택 도구 모음">
      <Card variant="flat" className="py-0">
        <div
          ref={stageRef}
          role="group"
          aria-label="표본 캔버스"
          tabIndex={0}
          className="ui-focus flex h-48 items-end justify-center p-6"
        >
          <Button
            variant="outline"
            aria-pressed={anchor !== null}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const area = stageRef.current!.getBoundingClientRect();
              setAnchor(
                anchor ? null : { x: rect.left - area.left, y: rect.top - area.top, width: rect.width, height: rect.height },
              );
            }}
          >
            그림 카드
          </Button>
        </div>
      </Card>
      <SelectionToolbar
        anchor={anchor}
        boundary={stageRef}
        owner={stageRef}
        label="그림 카드 도구"
        commands={CARD_COMMANDS}
        onCommand={() => {}}
      />
    </Group>
  );
}

const TALKS = ["여름 휴가 일정과 준비물 정리", "초대장 문구 고치기", "주간 회의 요약", "사진 이름 바꾸기", "장보기 목록"];

/** 제목 자리의 메뉴 — 이름이 길어 제목 줄을 채운다. */
function PanelTitleMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className="max-w-full justify-start" />}>
        <span className="truncate">{TALKS.join(", ")}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>최근 대화</DropdownMenuLabel>
          {TALKS.map((talk) => (
            <DropdownMenuItem key={talk}>{talk}</DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem>이름 바꾸기</DropdownMenuItem>
        <DropdownMenuItem>모든 대화 보기</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PanelAndTour() {
  const [panel, setPanel] = useState<"closed" | "empty" | "talk" | "menu">("closed");
  const [step, setStep] = useState<number | null>(null);
  const targetRef = useRef<HTMLButtonElement>(null);
  const steps: GuidedTourStep[] = [
    {
      id: "panel",
      target: targetRef,
      title: "대화 패널",
      description: "만들고 싶은 것을 글로 적으면 화면에 바로 놓입니다.",
      content: (
        <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
          <li>파일을 끌어다 붙일 수 있습니다.</li>
          <li>지난 대화는 저절로 저장됩니다.</li>
        </ul>
      ),
      kind: "action",
      task: "대화 패널을 엽니다",
      completed: panel !== "closed",
      completedText: "패널을 열었습니다",
    },
    { id: "end", title: "준비됐습니다", description: "이제 첫 프로젝트를 만들어 보세요." },
  ];
  return (
    <Group title="대화 패널과 둘러보기">
      <div className="flex flex-wrap gap-2">
        <Button ref={targetRef} variant="outline" onClick={() => setPanel("empty")}>
          빈 대화 열기
        </Button>
        <Button variant="outline" onClick={() => setPanel("talk")}>
          대화 열기
        </Button>
        <Button variant="outline" onClick={() => setPanel("menu")}>
          제목 메뉴 패널 열기
        </Button>
        <Button variant="secondary" onClick={() => setStep(0)}>
          둘러보기
        </Button>
      </div>
      {panel === "closed" ? null : (
        <SidePanel
          id="tone-panel"
          title={panel === "menu" ? <PanelTitleMenu /> : "새 대화"}
          variant="floating"
          topOffset="none"
          spacer="none"
          bodyLayout="fill"
          titleOverflow="truncate"
          resizable
          onClose={() => setPanel("closed")}
        >
          {panel === "empty" ? (
            <>
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>무엇을 만들까요?</EmptyTitle>
                  <EmptyDescription>하고 싶은 일을 적거나 아래에서 고르세요.</EmptyDescription>
                </EmptyHeader>
              </Empty>
              <div className="flex flex-col gap-2">
                <ItemButton icon={<SparklesIcon />}>짧은 소개 영상을 만들어 줘</ItemButton>
                <ItemButton icon={<SparklesIcon />}>사진 석 장으로 초대장을 만들어 줘</ItemButton>
              </div>
            </>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <ChatMessageList label="표본 대화">
              <ChatMessage sender="user" speaker="나">
                오래된 메모를 지워 줘
              </ChatMessage>
              <ChatMessage sender="assistant" speaker="도우미">
                지우기 전에 확인해 주세요.
              </ChatMessage>
              <ChatToolCall name="delete_file" args='{ "path": "old.md" }' state="approval" onDecision={() => {}} />
              </ChatMessageList>
            </div>
          )}
          <InlineComposer />
        </SidePanel>
      )}
      <GuidedTour
        open={step !== null}
        steps={steps}
        step={step ?? 0}
        onStepChange={setStep}
        onFinish={() => setStep(null)}
        onSkip={() => setStep(null)}
      />
    </Group>
  );
}

/** /design#tone 의 표본. 톤은 문서 전체에 걸려 화면을 따로 둔다. 어두운 화면이 기준이고 ?theme=light 는 밝다. */
export default function TonePageSpecimen({ searchParams }: { searchParams: Promise<{ theme?: string | string[] }> }) {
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
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>취소</DialogClose>
                <DialogClose render={<Button />}>지우기</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="outline" />}>확인 창 열기</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>연결을 끊을까요?</AlertDialogTitle>
                <AlertDialogDescription>진행 중인 작업이 멈춥니다.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>취소</AlertDialogCancel>
                <AlertDialogAction>연결 끊기</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>메뉴 열기</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>이름 바꾸기</DropdownMenuItem>
              <DropdownMenuItem>복제</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger render={<Button variant="secondary" />}>말풍선 열기</PopoverTrigger>
            <PopoverContent arrow>
              <PopoverTitle>저장할 곳이 없습니다</PopoverTitle>
              <PopoverDescription>폴더를 정하면 바로 쓸 수 있습니다.</PopoverDescription>
              <Button size="sm" className="self-start">설정하기</Button>
            </PopoverContent>
          </Popover>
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

      <Group title="단추와 이름표">
        <div className="flex flex-wrap items-center gap-2">
          <Button>계속</Button>
          <Button variant="outline">
            <PlusIcon aria-hidden="true" data-icon="inline-start" />
            추가
          </Button>
          <Button variant="secondary">나중에</Button>
          <Button variant="ghost">건너뛰기</Button>
          <Button variant="ghost" disabled>
            쓸 수 없음
          </Button>
          <Button loading loadingLabel="저장 중">
            저장
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">작은 단추</Button>
          <Button size="sm" variant="outline">
            <FileIcon aria-hidden="true" data-icon="inline-start" />
            파일 열기
          </Button>
          <Button size="xs" variant="ghost">
            더 작은 단추
          </Button>
          <Badge variant="outline">설치 필요</Badge>
          <Badge variant="success">연결됨</Badge>
          <ProgressSteps steps={4} current={2}>
            2 / 4 단계
          </ProgressSteps>
        </div>
        <div className="flex w-77 flex-col items-start gap-2">
          <Popover>
            <PopoverTrigger render={<Button variant="ghost" size="sm" data-testid="ghost-medium" className="max-w-full justify-start" />}>
              <span className="truncate">붙인 글 열기</span>
            </PopoverTrigger>
            <PopoverContent>동작 이름은 기본 굵기입니다.</PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger
              render={<Button variant="ghost" size="sm" weight="normal" data-testid="ghost-normal" className="max-w-full justify-start" />}
            >
              <span className="truncate">봄 소개 영상 초안. 첫 장면은 창가에서 시작하고, 둘째 장면에서 이름을 보인다.</span>
            </PopoverTrigger>
            <PopoverContent>첨부한 글 전체를 여기에 보입니다.</PopoverContent>
          </Popover>
          <Button variant="ghost" size="sm" disabled data-testid="ghost-medium-disabled">
            비활성 기본 굵기
          </Button>
          <Button variant="ghost" size="sm" weight="normal" disabled data-testid="ghost-normal-disabled">
            비활성 보통 굵기
          </Button>
        </div>
        <Card variant="flat" className="flex-row items-center gap-2 px-4" data-testid="card-buttons">
          <Button size="md">적용</Button>
          <Button size="md" variant="outline">
            <FolderIcon aria-hidden="true" data-icon="inline-start" />
            되돌리기
          </Button>
          <Button size="icon-md" variant="outline" aria-label="더 보기">
            <EllipsisIcon aria-hidden="true" />
          </Button>
        </Card>
        <div>
          <GoogleSignInButton />
        </div>
      </Group>

      <Group title="입력">
        <FormField label="프로젝트 이름">
          <Input id="tone-name" placeholder="예: 봄 소개 영상" />
        </FormField>
        <FormField label="설명">
          <Textarea id="tone-note" placeholder="어떤 프로젝트인지 적습니다." />
        </FormField>
        <CardMemo />
        <SecretInput label="연결 키" notice="키는 이 컴퓨터에만 저장합니다." placeholder="키를 붙여넣으세요" />
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput aria-label="파일 찾기" placeholder="파일 찾기" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton>찾기</InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <SearchInput size="md" label="설정 검색" labelHidden placeholder="설정 검색" />
        <div data-testid="composer">
          <InlineComposer />
        </div>
        <div data-testid="composer-tiles" className="w-77">
          <TileComposer />
        </div>
        <div data-testid="composer-tiles-label" className="w-77">
          <TileComposer labeled />
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Switch aria-label="자동 저장" />
          <Switch aria-label="알림 받기" defaultChecked />
        </div>
        <Alert variant="destructive">
          <AlertTitle>연결하지 못했습니다</AlertTitle>
          <AlertDescription>네트워크를 확인한 뒤 다시 시도하세요.</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline">
              다시 시도
            </Button>
          </AlertAction>
        </Alert>
      </Group>

      <RowsGroup />
      <KeysGroup />
      <AvatarSpecimen />
      <SidebarSpecimen />
      <TabsSpecimen />
      <ToolbarSpecimen />
      <PanelAndTour />
      <Group title="대화 본문">
        <MarkdownToneSpecimen />
      </Group>
      <Group title="마크다운 편집기">
        <MarkdownEditorToneSpecimen />
      </Group>
      <Group title="트리 보기">
        <TreeViewToneSpecimen />
        <TreeViewDialogSpecimen />
      </Group>
      <Group title="음성 메모 파형">
        <AudioWaveformToneSpecimen />
      </Group>
      <Group title="날짜 고르기">
        <DatePickerToneSpecimen />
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
