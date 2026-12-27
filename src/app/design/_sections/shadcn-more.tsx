"use client";

import * as React from "react";
import Image from "next/image";
import {
  ArchiveIcon,
  CopyIcon,
  FilePlusIcon,
  FolderIcon,
  ListChecksIcon,
  MilestoneIcon,
  PencilIcon,
  SearchCheckIcon,
  Trash2Icon,
} from "lucide-react";
import { ko } from "react-day-picker/locale";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Calendar } from "@/components/ui/calendar";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import type { PanelImperativeHandle } from "react-resizable-panels";
import { Card, CardContent } from "@/components/ui/card";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Progress,
  ProgressLabel,
  ProgressSteps,
  ProgressValue,
} from "@/components/ui/progress";
import { PromoBanner } from "@/components/ui/promo-banner";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Toaster } from "@/components/ui/sonner";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { TextLink } from "@/components/ui/text-link";
import { ThemeScope } from "@/components/ui/theme-scope";
import { WindowTitlebar } from "@/components/ui/window-titlebar";
import { Grid, Section, Specimen } from "../_catalog";

/** 카탈로그 안에서만 쓰는 예시 데이터(Sample). 업무 데이터가 아니다. */
const STATUS_ITEMS = [
  { label: "초안", value: "draft" },
  { label: "검토 중", value: "review" },
  { label: "승인", value: "approved" },
  { label: "보관", value: "archived" },
  { label: "확인 필요", value: "attention" },
];

const LONG_ITEMS = [
  { label: "All cuts on one sheet with captions", value: "sheet" },
  { label: "컷마다 한 장씩 나누어 저장하기", value: "split" },
];

const PROJECTS = [
  "Sample 웹 개편",
  "Sample 모바일",
  "디자인 시스템 정비",
  "검색 품질 개선",
  "리뷰 자동화",
];

const REVIEWERS = ["김하늘", "박서준", "이도윤", "최유나", "정민호"];

function ComboboxChipsDemo() {
  const anchor = useComboboxAnchor();
  return (
    <Combobox multiple items={REVIEWERS} defaultValue={["김하늘", "이도윤"]}>
      <ComboboxChips ref={anchor} className="w-80">
        <ComboboxValue>
          {(values: string[]) => (
            <>
              {values.map((value) => (
                <ComboboxChip key={value} removeLabel={`${value} 선택 해제`}>
                  {value}
                </ComboboxChip>
              ))}
              <ComboboxChipsInput aria-label="리뷰어 추가" placeholder="리뷰어 추가…" />
            </>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>일치하는 리뷰어가 없습니다.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function InlineCommandDemo() {
  // cmdk가 마운트 때 첫 항목으로 문서까지 스크롤하지 않게 선택을 첫 프레임 뒤에 적용한다.
  const [value, setValue] = React.useState("초기화 중");
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setValue("프로젝트"));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <Command value={value} onValueChange={setValue}>
      <CommandInput aria-label="작업 명령 검색" placeholder="명령 검색…" />
      <CommandList>
        <CommandEmpty>결과가 없습니다.</CommandEmpty>
        <CommandGroup heading="이동">
          <CommandItem value="프로젝트" keywords={["⌘P"]}>
            <FolderIcon aria-hidden="true" />
            프로젝트
            <CommandShortcut>⌘P</CommandShortcut>
          </CommandItem>
          <CommandItem>
            <MilestoneIcon aria-hidden="true" />
            마일스톤
            <CommandShortcut>⌘M</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="작업">
          <CommandItem>
            <SearchCheckIcon aria-hidden="true" />
            리뷰 요청
          </CommandItem>
          <CommandItem disabled>
            <ArchiveIcon aria-hidden="true" />
            보관 (권한 없음)
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

function CommandDialogDemo() {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        명령 팔레트 열기
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <Command>
          <CommandInput aria-label="명령 검색" placeholder="명령 검색…" />
          <CommandList>
            <CommandEmpty>결과가 없습니다.</CommandEmpty>
            <CommandGroup heading="작업">
              <CommandItem onSelect={() => setOpen(false)}>
                <ListChecksIcon aria-hidden="true" />새 작업 만들기
              </CommandItem>
              <CommandItem onSelect={() => setOpen(false)}>
                <SearchCheckIcon aria-hidden="true" />
                리뷰 요청
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}

/**
 * shadcn/ui 원본 컴포넌트 2차분(base-nova · Base UI) 전시 — Ollama 테마가 입혀진 상태.
 * 메뉴·선택·피드백·내비게이션·패널 계열 18종.
 */
/** 워크벤치 분할 표본 — 질문 | (SQL / 분석). 분석 패널은 접고 펼 수 있다. */
function WorkbenchSplitDemo() {
  const analysisRef = React.useRef<PanelImperativeHandle | null>(null);
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            collapsed ? analysisRef.current?.expand() : analysisRef.current?.collapse()
          }
        >
          {collapsed ? "분석 패널 펼치기" : "분석 패널 접기"}
        </Button>
      </div>
      <Card className="h-80 w-full gap-0 py-0">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel id="split-question" defaultSize="35%" minSize="20%">
            <div className="flex flex-col gap-2 p-4">
              <p className="text-sm font-semibold text-foreground">질문</p>
              <p className="text-sm text-charcoal">
                지난달 주문이 가장 많은 고객 다섯 명을 보여 줘.
              </p>
            </div>
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="질문과 SQL 사이 크기 조절" />
          <ResizablePanel id="split-right" minSize="30%">
            <ResizablePanelGroup orientation="vertical">
              <ResizablePanel id="split-sql" defaultSize="60%" minSize="25%">
                <div className="flex flex-col gap-2 p-4">
                  <p className="text-sm font-semibold text-foreground">생성 SQL</p>
                  <p className="font-mono text-sm text-charcoal">
                    SELECT customer_id, COUNT(*) AS orders FROM orders GROUP BY customer_id
                    ORDER BY orders DESC LIMIT 5;
                  </p>
                </div>
              </ResizablePanel>
              <ResizableHandle aria-label="SQL 과 분석 사이 크기 조절" />
              <ResizablePanel
                id="split-analysis"
                panelRef={analysisRef}
                defaultSize="40%"
                minSize="20%"
                collapsible
                collapsedSize="0%"
                onResize={(size) => setCollapsed(size.asPercentage === 0)}
              >
                <div className="flex flex-col gap-2 p-4">
                  <p className="text-sm font-semibold text-foreground">분석</p>
                  <p className="text-sm text-charcoal">
                    핸들에 포커스를 두고 화살표로 크기를 바꾼다. 이 패널은 위 버튼으로 접고 편다.
                  </p>
                </div>
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Card>
    </div>
  );
}

/** 기본 사이드바(offcanvas)의 세로 경계 표본 — 이슈 #5.
    translate 가 걸린 상자는 fixed 자식의 기준이 되므로 h-svh 사이드바를 상자 안에 가둘 수 있다. */
function SidebarEdgeDemo({ side }: { side: "left" | "right" }) {
  return (
    <Card size="sm" className="h-48 min-w-0 flex-1 gap-0 overflow-hidden py-0">
      <div data-testid={`sidebar-edge-${side}`} className="h-full translate-x-0 overflow-hidden">
        <SidebarProvider className="h-full min-h-0">
          {side === "right" ? (
            <SidebarInset>
              <p className="p-4 text-sm text-muted-foreground">본문 — 오른쪽 사이드바</p>
            </SidebarInset>
          ) : null}
          <Sidebar side={side} aria-label={`기본 사이드바 경계 표본 (${side === "left" ? "왼쪽" : "오른쪽"})`}>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupLabel>{side === "left" ? "왼쪽" : "오른쪽"}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive>
                        <FolderIcon aria-hidden="true" />
                        <span>프로젝트</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
            <SidebarRail />
          </Sidebar>
          {side === "left" ? (
            <SidebarInset>
              <p className="p-4 text-sm text-muted-foreground">본문 — 왼쪽 사이드바</p>
            </SidebarInset>
          ) : null}
        </SidebarProvider>
      </div>
    </Card>
  );
}

/** 단계를 넘기면 현재 막대가 옮겨 간다. 끝에서 처음으로 돌아간다. */
function ProgressStepsDemo() {
  const [step, setStep] = React.useState(1);
  return (
    <div className="flex items-center gap-3">
      <ProgressSteps steps={4} current={step} data-testid="progress-steps-live">
        {step} / 4 단계
      </ProgressSteps>
      <Button variant="outline" size="sm" onClick={() => setStep((step % 4) + 1)}>
        다음 단계
      </Button>
    </div>
  );
}

/** 데스크톱 창 상단 띠의 본문 쪽 — 사이드바가 접히면 창 버튼 자리를 넘겨받는다.
    카탈로그가 이미 <main> 이라 SidebarInset(<main>) 대신 div 로 둔다. 실제 앱은 SidebarInset 을 쓴다. */
function WindowTitlebarBody() {
  const { open, isMobile } = useSidebar();
  const [created, setCreated] = React.useState(0);
  const covered = isMobile || !open;
  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <WindowTitlebar controlsInset={covered} data-testid="titlebar-body">
        {covered ? <SidebarTrigger size="icon-xs" /> : null}
        <span className="min-w-0 truncate">문서 제목</span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="새 문서"
          className="ml-auto"
          onClick={() => setCreated((count) => count + 1)}
        >
          <FilePlusIcon aria-hidden="true" />
        </Button>
      </WindowTitlebar>
      <p className="p-4 text-sm text-muted-foreground">새 문서 {created}번</p>
    </div>
  );
}

/** 데스크톱 창 상단 띠 — 이슈 #29. fixed 사이드바는 SidebarEdgeDemo 와 같은 방법으로 상자 안에 가둔다. */
function WindowTitlebarDemo() {
  return (
    <div className="flex w-full flex-col gap-3">
      <Card size="sm" className="h-48 min-w-0 gap-0 overflow-hidden py-0">
        <div data-testid="titlebar-window" className="h-full translate-x-0 overflow-hidden">
          <SidebarProvider className="h-full min-h-0">
            <Sidebar aria-label="창 상단 띠 표본의 사이드바">
              <SidebarHeader>
                <WindowTitlebar data-testid="titlebar-head">
                  <Badge variant="outline">미리보기</Badge>
                  <SidebarTrigger size="icon-xs" className="ml-auto" />
                </WindowTitlebar>
              </SidebarHeader>
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <SidebarMenuButton isActive>
                          <FolderIcon aria-hidden="true" />
                          <span>프로젝트</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
            </Sidebar>
            <WindowTitlebarBody />
          </SidebarProvider>
        </div>
      </Card>
      <WindowTitlebar controlsInset={false} data-testid="titlebar-plain">
        <span className="min-w-0 truncate">브라우저에서 연 화면</span>
      </WindowTitlebar>
    </div>
  );
}

function PromoBannerShowcase() {
  const [adOpen, setAdOpen] = React.useState(true);
  return (
    <div className="flex w-full flex-col gap-3">
      <PromoBanner
        kind="notice"
        title="12월 28일 새벽에 점검합니다"
        description="02:00 부터 04:00 까지 연결이 잠시 끊깁니다. 진행 중인 대화는 그대로 남습니다."
        action={<Button size="sm" variant="outline">일정 보기</Button>}
      />
      {adOpen ? (
        <PromoBanner
          kind="ad"
          title="팀 요금제 첫 달 무료"
          description="이번 달 말까지 바꾸면 첫 달 요금을 받지 않습니다."
          media={<Image src="/design-samples/figure-placeholder.svg" alt="" fill sizes="60px" />}
          action={<ButtonLink size="sm" variant="outline" href="/design#shadcn-more">자세히 보기</ButtonLink>}
          onClose={() => setAdOpen(false)}
        />
      ) : null}
    </div>
  );
}

function PromoBannerReserveDemo() {
  const [arrived, setArrived] = React.useState(false);
  return (
    <div className="flex w-full flex-col gap-3">
      <PromoBanner
        kind="ad"
        reserve
        title={arrived ? "연간 결제 두 달 할인" : undefined}
        description="연간으로 바꾸면 두 달 요금을 받지 않습니다."
        action={<Button size="sm" variant="outline">요금 보기</Button>}
        onClose={() => setArrived(false)}
      />
      <p data-testid="promo-banner-below" className="text-sm text-muted-foreground">
        띠 아래의 글. 내용이 오가도 이 줄은 움직이지 않는다.
      </p>
      <Button size="sm" variant="outline" className="self-start" onClick={() => setArrived(true)}>
        내용 도착
      </Button>
    </div>
  );
}

export function ShadcnMoreSection() {
  const [date, setDate] = React.useState<Date | undefined>(
    () => new Date(2026, 9, 15),
  );
  const [statusFilter, setStatusFilter] = React.useState("review");
  const [showArchived, setShowArchived] = React.useState(false);

  return (
    <Section
      id="shadcn-more"
      title="shadcn/ui 원본 — 메뉴 · 선택 · 피드백 · 내비게이션"
      note="일반 컨트롤은 8px, 메뉴·팝오버·패널은 12px 곡률이다. 기존 색과 hairline을 유지하고, 떠 있는 면에는 전용 그림자를 쓴다. 스위치의 pill과 원형 표시는 유지한다."
    >
      <Grid>
        <Specimen name="dropdown-menu.tsx" state="트리거 · 그룹 · 체크 · 라디오 · 하위 메뉴 · 비활성 · 위험">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              작업 메뉴
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>작업</DropdownMenuLabel>
                <DropdownMenuItem>
                  <PencilIcon aria-hidden="true" />
                  편집
                  <DropdownMenuShortcut>⌘E</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CopyIcon aria-hidden="true" />
                  복제
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>상태 변경</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      value={statusFilter}
                      onValueChange={setStatusFilter}
                    >
                      {STATUS_ITEMS.map((item) => (
                        <DropdownMenuRadioItem key={item.value} value={item.value}>
                          {item.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem disabled>
                  <ArchiveIcon aria-hidden="true" />
                  보관 (권한 없음)
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={showArchived}
                onCheckedChange={setShowArchived}
              >
                보관된 작업 표시
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2Icon aria-hidden="true" />
                삭제
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Specimen>

        <Specimen name="select.tsx" state="기본 / compact / 비활성">
          <Select items={STATUS_ITEMS} defaultValue="review">
            <SelectTrigger aria-label="작업 상태" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>상태</SelectLabel>
                {STATUS_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select items={STATUS_ITEMS} defaultValue="draft">
            <SelectTrigger size="sm" aria-label="작업 상태 (compact)" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select items={STATUS_ITEMS} defaultValue="archived" disabled>
            <SelectTrigger aria-label="작업 상태 (비활성)" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Specimen>

        <Specimen name="combobox.tsx" state="입력 pill · 지우기 / 다중 선택 칩">
          <Combobox items={PROJECTS}>
            <ComboboxInput aria-label="프로젝트 검색" placeholder="프로젝트 검색…" showClear className="w-72" />
            <ComboboxContent>
              <ComboboxEmpty>일치하는 프로젝트가 없습니다.</ComboboxEmpty>
              <ComboboxList>
                {(item: string) => (
                  <ComboboxItem key={item} value={item}>
                    {item}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          <ComboboxChipsDemo />
        </Specimen>

        <Specimen
          name="command.tsx"
          state="인라인 / 대화상자"
          note="대화상자 표본은 버튼으로 연다 — 정적 전시에서는 닫혀 있다."
        >
          <Card size="sm" className="w-full max-w-96 gap-0 overflow-hidden py-0">
            <InlineCommandDemo />
          </Card>
          <CommandDialogDemo />
        </Specimen>

        <Specimen name="switch.tsx" state="꺼짐 / 켜짐 / compact / 비활성">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Switch aria-labelledby="more-switch-1-label" />
              <Label id="more-switch-1-label">리뷰 알림 받기</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch aria-labelledby="more-switch-2-label" defaultChecked />
              <Label id="more-switch-2-label">승인 시 자동 보관</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch size="sm" aria-labelledby="more-switch-3-label" defaultChecked />
              <Label id="more-switch-3-label">마일스톤 요약 (compact)</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch aria-labelledby="more-switch-4-label" disabled />
              <Label id="more-switch-4-label">외부 공유 (비활성)</Label>
            </div>
          </div>
        </Specimen>

        <Specimen name="slider.tsx" state="단일 / 범위 / 비활성">
          <div className="flex w-full max-w-80 flex-col gap-6">
            <Slider defaultValue={[60]} getAriaLabel={() => "검토 진행률"} />
            <Slider
              defaultValue={[20, 80]}
              getAriaLabel={(index) => (index === 0 ? "기간 시작" : "기간 끝")}
            />
            <Slider defaultValue={[40]} disabled getAriaLabel={() => "우선순위 (비활성)"} />
          </div>
        </Specimen>

        <Specimen name="input-otp.tsx" state="기본 / 비활성">
          <InputOTP maxLength={6} aria-label="인증 코드">
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
            </InputOTPGroup>
            <InputOTPSeparator />
            <InputOTPGroup>
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
          <InputOTP maxLength={4} aria-label="인증 코드 (비활성)" disabled>
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
            </InputOTPGroup>
          </InputOTP>
        </Specimen>

        <Specimen name="calendar.tsx" state="단일 선택 · 한국어 로캘">
          <Card size="sm" className="w-fit">
            <Calendar
              mode="single"
              locale={ko}
              selected={date}
              onSelect={setDate}
              defaultMonth={new Date(2026, 9, 1)}
            />
          </Card>
        </Specimen>

        <Specimen
          name="sonner.tsx"
          state="기본 / 성공"
          note="버튼을 누르면 화면 오른쪽 아래에 토스트가 뜬다. <Toaster /> 는 이 표본 안에 둔다."
        >
          <Button
            variant="outline"
            onClick={() =>
              toast("리뷰 요청을 보냈습니다", {
                description: "Sample 웹 개편 · 마일스톤 2 · 작업 3건",
              })
            }
          >
            리뷰 요청 알림
          </Button>
          <Button onClick={() => toast.success("작업이 승인되었습니다")}>승인 알림</Button>
          <Toaster />
        </Specimen>

        <Specimen name="progress.tsx" state="진행 중 / 완료">
          <div className="flex w-full max-w-80 flex-col gap-4">
            <Progress value={60}>
              <ProgressLabel>마일스톤 2 진행률</ProgressLabel>
              <ProgressValue />
            </Progress>
            <Progress value={100}>
              <ProgressLabel>마일스톤 1 진행률</ProgressLabel>
              <ProgressValue />
            </Progress>
          </div>
        </Specimen>

        <Specimen name="progress.tsx" state="단계 막대 — 지난 · 현재 · 남은">
          <div className="flex flex-col gap-3">
            <ProgressSteps steps={3} current={1}>1 / 3 단계</ProgressSteps>
            <ProgressSteps steps={3} current={2}>2 / 3 단계</ProgressSteps>
            <ProgressSteps steps={3} current={3}>3 / 3 단계</ProgressSteps>
            <ProgressSteps steps={2} current={1} />
            <ProgressStepsDemo />
          </div>
        </Specimen>

        <Specimen name="progress.tsx" state="단계 막대 — 어두운 범위 · 좁은 폭 · 낭독 글자">
          <ThemeScope value="dark">
            <Card size="sm">
              <CardContent className="flex flex-col gap-3">
                <ProgressSteps steps={3} current={2}>2 / 3 단계</ProgressSteps>
                <ProgressSteps steps={3} current={2} aria-label="Step 2 of 3">Step 2 / 3</ProgressSteps>
                <div className="w-40">
                  <ProgressSteps steps={12} current={5}>5 / 12 단계</ProgressSteps>
                </div>
              </CardContent>
            </Card>
          </ThemeScope>
        </Specimen>

        <Specimen name="skeleton.tsx" state="불러오는 중">
          <div aria-busy="true" aria-label="작업 목록 불러오는 중" role="status" className="flex w-full max-w-80 items-center gap-3">
            <Skeleton className="size-10" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        </Specimen>

        <Specimen name="spinner.tsx" state="단독 / 버튼 안">
          <Spinner />
          <Button disabled>
            <Spinner aria-label="저장 중" />
            저장 중
          </Button>
        </Specimen>

        <Specimen name="pagination.tsx" state="이전 · 번호 · 현재 · 생략 · 다음" span>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious href="/design#shadcn-more" />
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="/design#shadcn-more" aria-label="1페이지">
                  1
                </PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="/design#shadcn-more" isActive aria-label="2페이지, 현재">
                  2
                </PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="/design#shadcn-more" aria-label="3페이지">
                  3
                </PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext href="/design#shadcn-more" />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </Specimen>

        <Specimen name="navigation-menu.tsx" state="트리거 pill · 열림 패널" span>
          <NavigationMenu aria-label="Sample 탐색 (표본)">
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuTrigger>프로젝트</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className="grid w-80 gap-1">
                    <NavigationMenuLink href="/design#shadcn-more">
                      <span className="flex flex-col gap-0.5">
                        <span className="font-medium">Sample 웹 개편</span>
                        <span className="text-muted-foreground">검토 중 · 작업 12건</span>
                      </span>
                    </NavigationMenuLink>
                    <NavigationMenuLink href="/design#shadcn-more">
                      <span className="flex flex-col gap-0.5">
                        <span className="font-medium">디자인 시스템 정비</span>
                        <span className="text-muted-foreground">승인 · 작업 4건</span>
                      </span>
                    </NavigationMenuLink>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuTrigger>마일스톤</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className="grid w-64 gap-1">
                    <NavigationMenuLink href="/design#shadcn-more">마일스톤 1 · 승인</NavigationMenuLink>
                    <NavigationMenuLink href="/design#shadcn-more">마일스톤 2 · 검토 중</NavigationMenuLink>
                    <NavigationMenuLink href="/design#shadcn-more">마일스톤 3 · 초안</NavigationMenuLink>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </Specimen>

        <Specimen
          name="sidebar.tsx"
          state="기본(offcanvas) 세로 경계 — 왼쪽 / 오른쪽"
          span
          note="경계선은 --color-sidebar-border(hairline 회색)다. 검은 선이 보이면 회귀다(이슈 #5). 경계를 누르면 접히고 펴진다."
        >
          <div className="flex w-full flex-col gap-3 md:flex-row">
            <SidebarEdgeDemo side="left" />
            <SidebarEdgeDemo side="right" />
          </div>
        </Specimen>

        <Specimen
          name="sidebar.tsx"
          state="상자 안 표본 (collapsible=none)"
          span
          note="기본 사이드바(offcanvas·icon)는 fixed · h-svh 로 화면 전체에 붙어 카탈로그 안에 담을 수 없다. 고정 높이 Card 안의 SidebarProvider 에 collapsible=&quot;none&quot; 으로 전시한다. 접힘·모바일 Sheet 는 실제 앱 화면에서 확인한다."
        >
          <Card size="sm" className="h-80 w-full gap-0 overflow-hidden py-0">
            <SidebarProvider className="h-full min-h-0">
              <Sidebar collapsible="none" aria-label="Sample 사이드바 (표본)">
                <SidebarHeader>
                  <p className="px-2 text-sm font-semibold text-foreground">Sample</p>
                </SidebarHeader>
                <SidebarSeparator />
                <SidebarContent>
                  <SidebarGroup>
                    <SidebarGroupLabel>워크스페이스</SidebarGroupLabel>
                    <SidebarGroupContent>
                      <SidebarMenu>
                        <SidebarMenuItem>
                          <SidebarMenuButton isActive>
                            <FolderIcon aria-hidden="true" />
                            <span>프로젝트</span>
                          </SidebarMenuButton>
                          <SidebarMenuBadge>5</SidebarMenuBadge>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                          <SidebarMenuButton>
                            <MilestoneIcon aria-hidden="true" />
                            <span>마일스톤</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                          <SidebarMenuButton>
                            <ListChecksIcon aria-hidden="true" />
                            <span>작업</span>
                          </SidebarMenuButton>
                          <SidebarMenuBadge>12</SidebarMenuBadge>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                          <SidebarMenuButton disabled>
                            <SearchCheckIcon aria-hidden="true" />
                            <span>리뷰 (권한 없음)</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                </SidebarContent>
                <SidebarFooter>
                  <p className="px-2 text-xs text-muted-foreground">확인 필요 2건</p>
                </SidebarFooter>
              </Sidebar>
              <SidebarInset>
                <div className="flex flex-col gap-2 p-4">
                  <p className="text-base font-medium text-foreground">프로젝트</p>
                  <p className="text-sm text-muted-foreground">
                    Sample 웹 개편 · 검토 중 — 본문 영역(SidebarInset)이다.
                  </p>
                </div>
              </SidebarInset>
            </SidebarProvider>
          </Card>
        </Specimen>

        <Specimen
          name="window-titlebar.tsx"
          state="사이드바 머리 · 본문 위 · 자리 없음"
          span
          note="빈 왼쪽은 OS 가 창 버튼을 그리는 자리다."
        >
          <WindowTitlebarDemo />
        </Specimen>

        <Specimen name="accordion.tsx" state="하나만 펼침 · 첫 항목 펼침">
          <Accordion defaultValue={["scope"]} className="w-full max-w-96">
            <AccordionItem value="scope">
              <AccordionTrigger>마일스톤 2 범위</AccordionTrigger>
              <AccordionContent>
                <p className="text-muted-foreground">작업 12건 · 리뷰 3건 · 확인 필요 2건.</p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="review">
              <AccordionTrigger>리뷰 기준</AccordionTrigger>
              <AccordionContent>
                <p className="text-muted-foreground">승인 전에 리뷰어 두 명이 검토한다.</p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="archive" disabled>
              <AccordionTrigger>보관 정책 (비활성)</AccordionTrigger>
              <AccordionContent>
                <p className="text-muted-foreground">보관된 작업은 읽기 전용이다.</p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Specimen>

        <Specimen name="hover-card.tsx" state="링크에 hover · focus">
          <HoverCard>
            <HoverCardTrigger render={<TextLink href="/design#shadcn-more" />}>
              Sample 웹 개편
            </HoverCardTrigger>
            <HoverCardContent>
              <div className="flex flex-col gap-1">
                <p className="font-medium text-foreground">Sample 웹 개편</p>
                <p className="text-muted-foreground">마일스톤 2 · 검토 중 · 작업 12건</p>
              </div>
            </HoverCardContent>
          </HoverCard>
        </Specimen>

        <Specimen name="drawer.tsx" state="아래에서 올라옴" note="버튼으로 연다 — 정적 전시에서는 닫혀 있다.">
          <Drawer>
            <DrawerTrigger render={<Button variant="outline" />}>작업 상세 열기</DrawerTrigger>
            <DrawerContent>
              <div className="mx-auto flex w-full max-w-96 flex-col">
                <DrawerHeader>
                  <DrawerTitle>리뷰 요청</DrawerTitle>
                  <DrawerDescription>
                    Sample 웹 개편 · 마일스톤 2 의 작업 3건을 리뷰어에게 보낸다.
                  </DrawerDescription>
                </DrawerHeader>
                <div className="p-4">
                  <p className="text-sm text-muted-foreground">상태: 초안 → 검토 중</p>
                </div>
                <DrawerFooter>
                  <DrawerClose render={<Button />}>요청 보내기</DrawerClose>
                  <DrawerClose render={<Button variant="outline" />}>취소</DrawerClose>
                </DrawerFooter>
              </div>
            </DrawerContent>
          </Drawer>
        </Specimen>

        <Specimen
          name="resizable.tsx"
          state="가로·세로 분할 / 손잡이 / 최소 크기 / 접기·복원"
          span
          note="834px 미만에서는 orientation=&quot;vertical&quot; 로 쌓고, 패널이 셋 이상이면 Tabs 로 바꾼다. 패널 안에서만 스크롤한다."
        >
          <WorkbenchSplitDemo />
        </Specimen>

        <Specimen name="promo-banner.tsx" state="안내 · 광고 — 그림 · 닫기" span>
          <PromoBannerShowcase />
        </Specimen>

        <Specimen name="promo-banner.tsx" state="reserve — 오기 전 · 온 뒤 · 닫은 뒤">
          <PromoBannerReserveDemo />
        </Specimen>

        <Specimen name="promo-banner.tsx" state="어두운 범위 · 글자 바꾸기 · 긴 글">
          <ThemeScope value="dark">
            <Card size="sm" className="w-full">
              <CardContent>
                <PromoBanner
                  kind="ad"
                  headingLevel={3}
                  labels={{ ad: "AD", close: "Dismiss" }}
                  title="Supercalifragilisticexpialidocious_plan_for_teams_and_personal_accounts_2026"
                  description="https://example.com/a/very/long/path/without/any/spaces/at/all/abcdefghijklmnopqrstuvwxyz"
                  action={<Button size="sm" variant="outline">Compare plans</Button>}
                  onClose={() => undefined}
                />
              </CardContent>
            </Card>
          </ThemeScope>
        </Specimen>

        <Specimen name="select.tsx" state="긴 값 줄임">
          <Select items={LONG_ITEMS} defaultValue="sheet">
            <SelectTrigger aria-label="긴 값" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LONG_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select items={LONG_ITEMS} defaultValue="split">
            <SelectTrigger aria-label="아이콘과 긴 값" className="w-40">
              <SelectValue>
                {(value: string) => (
                  <>
                    <FolderIcon aria-hidden="true" />
                    {LONG_ITEMS.find((item) => item.value === value)?.label}
                  </>
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {LONG_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select items={LONG_ITEMS}>
            <SelectTrigger aria-label="긴 자리표시 글" className="w-40">
              <SelectValue placeholder="내보낼 방식을 하나 골라 주세요" />
            </SelectTrigger>
            <SelectContent>
              {LONG_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Specimen>
      </Grid>
    </Section>
  );
}
