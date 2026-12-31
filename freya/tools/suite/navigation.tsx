import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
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
import { AppShell } from "@/components/ui/app-shell";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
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
  ContextMenu,
  ContextMenuArea,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import { DisclosureTray } from "@/components/ui/disclosure-tray";
import { DocsMobileMenu } from "@/components/ui/docs-mobile-menu";
import { DocsSideNav, DocsToc } from "@/components/ui/docs-navigation";
import { DocsPager } from "@/components/ui/docs-pager";
import { DocsSection, DocsShell } from "@/components/ui/docs-shell";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { FaqList } from "@/components/ui/faq-row";
import { FloatingStickyBar } from "@/components/ui/floating-sticky-bar";
import { GlobalNav } from "@/components/ui/global-nav";
import { GuidedTour } from "@/components/ui/guided-tour";
import { HelpOverlay } from "@/components/ui/help-overlay";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { InfoPopover } from "@/components/ui/info-popover";
import { LinkTabs, TabPanel } from "@/components/ui/link-tabs";
import { MillerColumns, MillerItemLink } from "@/components/ui/miller-columns";
import { MillerNavigator } from "@/components/ui/miller-navigator";
import { ModalDialog } from "@/components/ui/modal-dialog";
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
import { PathBreadcrumb } from "@/components/ui/path-breadcrumb";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SelectionToolbar } from "@/components/ui/selection-toolbar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SideNav } from "@/components/ui/side-nav";
import { SidePanel } from "@/components/ui/side-panel";
import { SiteFooter } from "@/components/ui/site-footer";
import { SkipLink } from "@/components/ui/skip-link";
import { ToastNotification, Toaster } from "@/components/ui/sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { TreeView, type TreeViewNode } from "@/components/ui/tree-view";
import { WindowTitlebar } from "@/components/ui/window-titlebar";
import type { Example, Step } from "./types";

// freya/crates/ui/src/navigation/examples.rs 의 각 표본과 같은 초기 입력.
// 기대 결과는 각 컴포넌트의 실제 출력과 비교한다.
const docs = [
  {
    id: "create",
    label: "문서 만들기",
    items: [
      { label: "읽기 쉬운 문서 만들기", href: "#writing", current: true },
      { label: "정보 구조와 탐색", href: "#navigation" },
    ],
  },
  {
    id: "manage",
    label: "함께 관리하기",
    defaultOpen: false,
    items: [{ label: "검토와 업데이트", href: "#review" }],
  },
];
const projectLinks = [
  { label: "프로젝트", href: "#projects" },
  { label: "마일스톤", href: "#milestones" },
  { label: "리뷰 요청", href: "#reviews" },
];

function Section() {
  return (
    <DocsSection id="structure" title="목차와 탐색">
      <p className="text-muted-foreground">
        문서의 구조와 제목을 검토한 뒤 필요한 내용을 빠르게 찾도록 정리합니다.
      </p>
    </DocsSection>
  );
}

function ProjectNav() {
  const [current, setCurrent] = useState("writing");
  const groups = [
    {
      id: "explore",
      label: "탐색",
      items: [
        { id: "writing", label: "프로젝트 구조", description: "프로젝트에서 작업까지" },
        { id: "team", label: "팀 관점", description: "현재 프로젝트의 팀별 기여" },
      ],
    },
    { id: "review", label: "리뷰", items: [{ id: "requests", label: "리뷰 요청", count: 9 }] },
    {
      id: "plan",
      label: "계획",
      items: [
        { id: "plan", label: "프로젝트 정의", count: 1 },
        { id: "mile", label: "마일스톤", count: 2 },
        { id: "task", label: "작업", count: 0 },
        { id: "release", label: "릴리스", count: 2, disabled: true },
      ],
    },
  ].map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, current: item.id === current })) }));
  return <SideNav header="프로젝트" groups={groups} onItemSelect={(item) => setCurrent(item.id)} />;
}

function Pages() {
  const [page, setPage] = useState(2);
  const total = 13;
  const start = Math.min(total - 2, Math.max(1, page - 1));
  function link(n: number) {
    const disabled = n < 1 || n > total;
    return {
      href: disabled ? undefined : `#page-${n}`,
      "aria-disabled": disabled || undefined,
      onClick(event: React.MouseEvent) {
        event.preventDefault();
        if (!disabled) setPage(n);
      },
    };
  }
  return (
    <Pagination aria-label="페이지 이동">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious {...link(page - 1)} />
        </PaginationItem>
        {start > 1 && (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )}
        {[start, start + 1, start + 2].map((n) => (
          <PaginationItem key={n}>
            <PaginationLink {...link(n)} isActive={page === n}>
              {n}
            </PaginationLink>
          </PaginationItem>
        ))}
        {start + 2 < total && (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )}
        <PaginationItem>
          <PaginationNext {...link(page + 1)} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

const nodes = new Map<string, TreeViewNode>([
  [
    "main",
    { label: "운영 창고", description: "PostgreSQL", hasChildren: true, children: ["public", "broken", "blank"] },
  ],
  ["public", { label: "public", badge: 2000, hasChildren: true, children: ["users", "prices"] }],
  ["users", { label: "users" }],
  ["prices", { label: "prices" }],
  ["broken", { label: "broken" }],
  ["blank", { label: "blank" }],
  ["old", { label: "옛 창고", description: "연결 끊김", dimmed: true }],
]);
function CatalogTree() {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(["main"]));
  const [selected, select] = useState<string | null>(null);
  return (
    <TreeView
      label="데이터베이스 카탈로그"
      className="h-80 w-96"
      nodes={nodes}
      rootIds={["main", "old"]}
      expanded={expanded}
      onExpandedChange={setExpanded}
      selected={selected}
      onSelect={select}
      onLoadChildren={() => {}}
    />
  );
}

const columns = [
  {
    id: "projects",
    title: "프로젝트",
    items: [
      { id: "PRJ-01", label: "웹 대시보드 개편", meta: "마일스톤 3" },
      { id: "PRJ-02", label: "온보딩 흐름 개선", meta: "마일스톤 4" },
      { id: "PRJ-03", label: "알림 설정 통합" },
    ],
  },
  {
    id: "milestones",
    title: "마일스톤",
    items: [
      { id: "MS-01", label: "요구사항 정리" },
      { id: "MS-02", label: "시안 작성" },
    ],
  },
  {
    id: "tasks",
    title: "작업",
    items: [
      { id: "TSK-03", label: "홈 화면 시안" },
      { id: "TSK-04", label: "설정 화면 시안" },
    ],
  },
];

function Columns() {
  const [path, setPath] = useState(["PRJ-02", "MS-02"]);
  const levels = columns.map((column, i) => ({ ...column, selectedId: path[i] }));
  return (
    <div
      className="w-full"
      onClick={(event) => {
        const id = (event.target as Element).closest("a")?.hash.slice(1);
        const level = columns.findIndex((column) => column.items.some((item) => item.id === id));
        if (level !== -1 && id) setPath([...path.slice(0, level), id]);
      }}
    >
      <MillerColumns
        label="계층 탐색"
        columns={levels}
        renderItem={(item, column) => (
          <MillerItemLink
            item={{ ...item, overline: item.id }}
            selected={column.selectedId === item.id}
            href={`#${item.id}`}
          />
        )}
      />
    </div>
  );
}

const panelGeometry = [
  "side-panel",
  "side-panel-resize",
  "card-header",
  "card-title",
  "button",
  { web: "card-content", native: "scroll-area" },
];

function DetailPanel() {
  const [open, setOpen] = useState(true);
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        상세 열기
      </Button>
    );
  return (
    <div className="flex w-full flex-col lg:flex-row">
      <div className="p-4 font-semibold">작업 목록</div>
      <SidePanel
        data-slot="side-panel"
        topOffset="none"
        id="detail"
        title="웹 개편"
        overline="마일스톤 2"
        variant="floating"
        resizable
        closeLabel="상세 닫기"
        onClose={() => setOpen(false)}
      >
        작업 12건 · 리뷰 3건
      </SidePanel>
    </div>
  );
}

function DeleteTask() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  return (
    <>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger render={<Button variant="outline" />}>작업 삭제</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>작업을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>삭제한 작업은 복구할 수 없습니다.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setDeleted(true);
                setOpen(false);
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {deleted && <p>삭제했습니다.</p>}
    </>
  );
}

function TaskReview({ drawer = false }: { drawer?: boolean }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const title = "리뷰 요청";
  const description = "Sample 웹 개편 · 마일스톤 2 의 작업 3건을 리뷰어에게 보냅니다.";
  const content = <div className="p-4 text-muted-foreground">상태 · 초안 → 검토 중</div>;
  const actions = (
    <>
      <Button
        onClick={() => {
          setSent(true);
          setOpen(false);
        }}
      >
        요청 보내기
      </Button>
      <Button variant="outline" onClick={() => setOpen(false)}>
        취소
      </Button>
    </>
  );
  return (
    <>
      {drawer ? (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerTrigger render={<Button variant="outline" />}>작업 상세 열기</DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </DrawerHeader>
            {content}
            <DrawerFooter>{actions}</DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="outline" />}>작업 상세 열기</SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>{title}</SheetTitle>
              <SheetDescription>{description}</SheetDescription>
            </SheetHeader>
            {content}
            <SheetFooter>{actions}</SheetFooter>
          </SheetContent>
        </Sheet>
      )}
      {sent && <p>전송됨</p>}
    </>
  );
}

function Palette({ onSelect }: { onSelect: (value: string) => void }) {
  return (
    <Command label="명령 검색">
      <CommandInput aria-label="명령 검색" placeholder="명령 검색…" />
      <CommandList>
        <CommandEmpty>결과가 없습니다.</CommandEmpty>
        <CommandGroup heading="이동">
          <CommandItem value="project" keywords={["프로젝트", "⌘P"]} onSelect={onSelect}>
            프로젝트<CommandShortcut>⌘P</CommandShortcut>
          </CommandItem>
          <CommandItem value="milestone" keywords={["마일스톤", "⌘M"]} onSelect={onSelect}>
            마일스톤<CommandShortcut>⌘M</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="작업">
          <CommandItem value="review" keywords={["리뷰 요청"]} onSelect={onSelect}>
            리뷰 요청
          </CommandItem>
          <CommandItem value="archive" keywords={["보관 (권한 없음)"]} disabled>
            보관 (권한 없음)
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

function Commands() {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  return (
    <div className="flex w-80 flex-col items-start gap-4">
      <Palette onSelect={setFeedback} />
      <Button variant="outline" onClick={() => setOpen(true)}>
        명령 팔레트 열기
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <Palette
          onSelect={(value) => {
            setFeedback(value);
            setOpen(false);
          }}
        />
      </CommandDialog>
      {feedback}
    </div>
  );
}

function WorkMenu() {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const [feedback, setFeedback] = useState("");
  return (
    <>
      <ContextMenuArea
        className="flex h-40 items-center justify-center rounded-lg bg-muted text-muted-foreground"
        tabIndex={0}
        onMenuRequest={(request) => setPoint(request.point)}
      >
        오른쪽 클릭 또는 Shift + F10으로 작업 메뉴 열기
      </ContextMenuArea>
      <ContextMenu label="작업 메뉴" point={point} onClose={() => setPoint(null)} onCommand={setFeedback}>
        <ContextMenuGroup>
          <ContextMenuLabel>이동</ContextMenuLabel>
          <ContextMenuItem command="project">
            프로젝트<CommandShortcut>⌘P</CommandShortcut>
          </ContextMenuItem>
          <ContextMenuItem command="milestone">
            마일스톤<CommandShortcut>⌘M</CommandShortcut>
          </ContextMenuItem>
        </ContextMenuGroup>
        <ContextMenuSeparator />
        <ContextMenuGroup>
          <ContextMenuLabel>작업</ContextMenuLabel>
          <ContextMenuItem command="review">리뷰 요청</ContextMenuItem>
          <ContextMenuItem command="archive" disabled>
            보관 (권한 없음)
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenu>
      {feedback}
    </>
  );
}

function SampleMenu() {
  const [feedback, setFeedback] = useState("");
  const groups = [
    {
      label: "프로젝트",
      links: [
        ["web", "웹 개편"],
        ["app", "앱 개편"],
      ],
    },
    {
      label: "마일스톤",
      links: [
        ["one", "마일스톤 1 · 승인"],
        ["two", "마일스톤 2 · 검토 중"],
        ["three", "마일스톤 3 · 초안"],
      ],
    },
  ];
  return (
    <>
      <NavigationMenu aria-label="Sample 탐색">
        <NavigationMenuList>
          {groups.map((group) => (
            <NavigationMenuItem key={group.label}>
              <NavigationMenuTrigger>{group.label}</NavigationMenuTrigger>
              <NavigationMenuContent>
                {group.links.map(([id, label]) => (
                  <NavigationMenuLink closeOnClick key={id} href={`#${id}`} onClick={() => setFeedback(id)}>
                    {label}
                  </NavigationMenuLink>
                ))}
              </NavigationMenuContent>
            </NavigationMenuItem>
          ))}
        </NavigationMenuList>
      </NavigationMenu>
      {feedback}
    </>
  );
}

function Toolbar() {
  const owner = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLSpanElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [feedback, setFeedback] = useState("");
  useLayoutEffect(() => {
    const element = target.current!;
    const measure = () => setAnchor(element.getBoundingClientRect());
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div className="flex justify-center p-12" ref={owner} tabIndex={-1}>
        <span className="rounded-sm bg-selected p-2" ref={target}>
          선택한 항목
        </span>
      </div>
      <SelectionToolbar
        label="선택 도구"
        anchor={anchor}
        owner={owner}
        onCommand={setFeedback}
        commands={[
          { id: "copy", label: "복사" },
          { id: "link", label: "링크" },
          { id: "move", label: "이동" },
          { id: "remove", label: "삭제", placement: "menu" },
        ]}
      />
      {feedback}
    </>
  );
}

function notifySaved(toasterId: string) {
  return toast.custom(
    (id) => (
      <ToastNotification
        title="저장 완료"
        description="프로젝트 변경 사항을 저장했습니다."
        onDismiss={() => toast.dismiss(id)}
      />
    ),
    { toasterId, duration: Infinity },
  );
}
function Saved() {
  const toasterId = useId();
  const notifications = useRef<Array<string | number>>([]);
  useEffect(() => {
    const ids = notifications.current;
    ids.push(notifySaved(toasterId));
    return () => {
      ids.forEach((id) => toast.dismiss(id));
    };
  }, [toasterId]);
  return (
    <>
      <Button variant="outline" onClick={() => notifications.current.push(notifySaved(toasterId))}>
        알림 표시
      </Button>
      <Toaster id={toasterId} visibleToasts={3} />
    </>
  );
}

function Onboarding({ help = false }: { help?: boolean }) {
  const create = useRef<HTMLButtonElement>(null);
  const invite = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(true);
  const [step, setStep] = useState(0);
  const [feedback, setFeedback] = useState("");
  const steps = [
    {
      id: "create",
      target: create,
      name: "프로젝트 만들기",
      title: "프로젝트 만들기",
      description: "새 작업을 정리할 프로젝트를 만듭니다.",
    },
    {
      id: "invite",
      target: invite,
      name: "멤버 초대",
      title: "멤버 초대",
      description: "함께 일할 멤버를 초대합니다.",
    },
  ];
  return (
    <>
      <div className="flex gap-2">
        <Button ref={create} variant="outline" onClick={() => setFeedback("프로젝트를 만들었습니다.")}>
          새 프로젝트
        </Button>
        <Button ref={invite} variant="outline" onClick={() => setFeedback("멤버를 초대했습니다.")}>
          멤버 초대
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setStep(0);
            setOpen(true);
          }}
        >
          안내 보기
        </Button>
      </div>
      {help ? (
        <HelpOverlay open={open} onOpenChange={setOpen} labels={{ title: "화면 도움말" }} items={steps} />
      ) : (
        <GuidedTour
          open={open}
          step={step}
          steps={steps}
          onStepChange={setStep}
          onFinish={() => setOpen(false)}
          onSkip={() => setOpen(false)}
        />
      )}
      {feedback}
    </>
  );
}

function QueryLinks() {
  const [current, setCurrent] = useState("sql");
  return (
    <div
      onClick={(event) => {
        const link = (event.target as Element).closest("a");
        if (link) setCurrent(link.hash.slice(1));
      }}
    >
      <LinkTabs
        label="상세 보기"
        items={[
          { value: "sql", href: "#sql", label: "SQL" },
          { value: "tree", href: "#tree", label: "질의 트리" },
        ]}
        current={current}
      />
      <TabPanel value={current}>
        {current === "sql" ? "SELECT * FROM project" : "프로젝트 → 마일스톤 → 작업"}
      </TabPanel>
    </div>
  );
}

function reviewSteps(panel: "drawer" | "sheet"): Step[] {
  const drawer = panel === "drawer";
  const geometry = [
    ...["content", "header", "title", "description", "footer"].map((key) => panel + "-" + key),
    drawer ? "drawer-popup" : "sheet-close",
    "button",
  ];
  const open: Step = {
    click: "작업 상세 열기",
    roles: ["dialog"],
    geometry,
    states: [{ slot: drawer ? "drawer-popup" : "button", key: "focused", value: true }],
    missing: drawer ? ["sheet-close", "drawer-close", "drawer-swipe-handle"] : ["drawer-swipe-handle"],
    texts: ["리뷰 요청", "마일스톤 2 의 작업 3건", "상태 · 초안 → 검토 중", "요청 보내기", "취소"],
  };
  const closed = {
    missing: [panel + "-content"],
    absent: ["요청 보내기", "전송됨"],
    states: [{ slot: panel + "-trigger", key: "focused" as const, value: true }],
  };
  return [
    open,
    { key: "Tab", states: [{ slot: "button", key: "focused", value: true, index: drawer ? 0 : 1 }] },
    { key: "Escape", ...closed },
    ...(drawer ? [] : [open, { click: "@sheet-close", ...closed }]),
    open,
    { click: "취소", ...closed },
    open,
    { click: "요청 보내기", texts: ["전송됨"], missing: [panel + "-content"], absent: ["상태 · 초안"] },
  ];
}

function Links({ children }: { children: React.ReactNode }) {
  const [destination, setDestination] = useState("");
  return (
    <div
      className="w-full"
      onClick={(event) => {
        const anchor = (event.target as Element).closest("a");
        if (anchor?.hash) setDestination(anchor.hash);
      }}
    >
      {children}
      {destination && <p className="mt-2 text-sm text-muted-foreground">이동 경로 {destination}</p>}
    </div>
  );
}

function linkSteps(...destinations: string[]): Step[] {
  const steps: Step[] = [];
  destinations.forEach((id, index) => {
    steps.push(
      { key: "Tab", states: [{ slot: "#link", index, key: "focused", value: true }] },
      { key: "Enter", texts: ["이동 경로 #" + id] },
    );
  });
  return steps;
}

function milestoneOffsets(scrollY: number) {
  // 행 높이 20px와 행 사이 8px, 목록 안쪽 여백 16px.
  return [
    { within: "@scroll-area", row: "마일스톤 1", top: 16 - scrollY },
    { within: "@scroll-area", row: "마일스톤 5", top: 16 + 4 * 28 - scrollY },
  ];
}

const millerItem = { web: "item", native: "miller-item" };
const millerGeometry = [{ web: "card", native: "miller-column" }, millerItem];

const crumbs = {
  steps: linkSteps("all", "sample"),
  states: [{ slot: "breadcrumb-page", key: "current", value: true }] satisfies Step["states"],
  ordered: ["워크스페이스", "Sample", "웹 개편"],
  roles: ["navigation", "link"],
  slots: ["breadcrumb", "breadcrumb-list", "breadcrumb-item", "breadcrumb-page"],
};
const currentPage = [
  { slot: { web: "#button", native: "#link" }, key: "current", index: 2, value: true },
] satisfies Step["states"];
const sideItem = { web: "item", native: "side-nav-link" };

export const cases: Record<string, Example> = {
  accordion: {
    geometry: ["accordion", "accordion-item", "accordion-trigger", "accordion-content"],
    render: () => (
      <Accordion className="w-96" defaultValue={["scope"]}>
        <AccordionItem value="scope">
          <AccordionTrigger>마일스톤 2 범위</AccordionTrigger>
          <AccordionContent>작업 12건 · 리뷰 3건 · 확인 필요 2건.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="review">
          <AccordionTrigger>리뷰 기준</AccordionTrigger>
          <AccordionContent>승인 전에 리뷰어 두 명이 검토한다.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="archive" disabled>
          <AccordionTrigger>보관 정책 (비활성)</AccordionTrigger>
          <AccordionContent>보관된 작업은 읽기 전용이다.</AccordionContent>
        </AccordionItem>
      </Accordion>
    ),
    ordered: ["마일스톤 2 범위", "작업 12건 · 리뷰 3건 · 확인 필요 2건.", "리뷰 기준", "보관 정책 (비활성)"],
    absent: ["승인 전에", "읽기 전용이다"],
    slots: ["accordion", "accordion-content"],
    states: [
      { slot: "accordion-trigger", key: "expanded", value: true },
      { slot: "accordion-trigger", index: 2, key: "disabled", value: true },
    ],
    steps: [
      { key: "Tab", states: [{ slot: "accordion-trigger", key: "focused", value: true }] },
      { key: "Tab", states: [{ slot: "accordion-trigger", index: 1, key: "focused", value: true }] },
      {
        key: "Enter",
        texts: ["승인 전에 리뷰어 두 명이 검토한다."],
        absent: ["확인 필요 2건"],
        states: [
          { slot: "accordion-trigger", key: "expanded", value: false },
          { slot: "accordion-trigger", index: 1, key: "expanded", value: true },
        ],
      },
    ],
  },
  collapsible: {
    render: () => (
      <Collapsible defaultOpen>
        <CollapsibleTrigger className="p-1 text-sm font-medium">상세 정보</CollapsibleTrigger>
        <CollapsibleContent>작업 12건 · 리뷰 3건</CollapsibleContent>
      </Collapsible>
    ),
    texts: ["상세 정보", "작업 12건 · 리뷰 3건"],
    slots: ["collapsible", "collapsible-trigger", "collapsible-content"],
    steps: [
      {
        click: "상세 정보",
        absent: ["작업 12건"],
        states: [{ slot: "collapsible-trigger", key: "expanded", value: false }],
      },
      {
        click: "상세 정보",
        texts: ["작업 12건 · 리뷰 3건"],
        states: [{ slot: "collapsible-trigger", key: "expanded", value: true }],
      },
    ],
  },
  "disclosure-tray": {
    // /design과 같이 부모 폭을 채운다. 검사 루트는 items-start라서 별도 열이 필요하다.
    render: () => (
      <div
        className="flex w-full flex-col"
        ref={(container) => {
          if (container) container.querySelector("summary")!.dataset.slot = "collapsible-trigger";
        }}
      >
        <DisclosureTray data-slot="disclosure-tray" open summary="작업 내역" meta="12건">
          <p className="text-base text-charcoal">마일스톤 2 · 검토 중</p>
        </DisclosureTray>
      </div>
    ),
    geometry: ["disclosure-tray", "collapsible-trigger"],
    ordered: ["작업 내역", "12건", "마일스톤 2 · 검토 중"],
    steps: [
      { click: "작업 내역", texts: ["12건"], absent: ["마일스톤 2"] },
      { click: "작업 내역", texts: ["마일스톤 2 · 검토 중"] },
    ],
  },
  tabs: {
    geometry: ["tabs", "tabs-content"],
    render: () => (
      <Tabs defaultValue="sql" className="w-full">
        <TabsList aria-label="상세 보기" activateOnFocus>
          <TabsTrigger value="sql">SQL</TabsTrigger>
          <TabsTrigger value="tree">질의 트리</TabsTrigger>
          <TabsTrigger value="review" disabled>
            리뷰
          </TabsTrigger>
        </TabsList>
        <TabsContent value="sql">SELECT * FROM project</TabsContent>
        <TabsContent value="tree">프로젝트 → 마일스톤 → 작업</TabsContent>
        <TabsContent value="review">승인 대기</TabsContent>
      </Tabs>
    ),
    ordered: ["SQL", "질의 트리", "리뷰", "SELECT * FROM project"],
    roles: ["tablist", "tab", "tabpanel"],
    states: [
      { slot: "tabs-trigger", key: "selected", value: true },
      { slot: "tabs-trigger", index: 2, key: "disabled", value: true },
    ],
    steps: [
      { key: "Tab", states: [{ slot: "tabs-trigger", key: "focused", value: true }] },
      {
        key: "ArrowRight",
        texts: ["프로젝트 → 마일스톤 → 작업"],
        absent: ["SELECT *", "승인 대기"],
        states: [{ slot: "tabs-trigger", index: 1, key: "selected", value: true }],
      },
      {
        key: "ArrowRight",
        texts: ["프로젝트 → 마일스톤 → 작업"],
        absent: ["승인 대기"],
        states: [
          { slot: "tabs-trigger", index: 2, key: "focused", value: true },
          { slot: "tabs-trigger", index: 1, key: "selected", value: true },
        ],
      },
      {
        key: "Enter",
        absent: ["승인 대기"],
        states: [{ slot: "tabs-trigger", index: 1, key: "selected", value: true }],
      },
      {
        key: "Space",
        absent: ["승인 대기"],
        states: [{ slot: "tabs-trigger", index: 2, key: "selected", value: false }],
      },
      {
        key: "ArrowRight",
        texts: ["SELECT * FROM project"],
        absent: ["승인 대기"],
        states: [{ slot: "tabs-trigger", key: "selected", value: true }],
      },
      {
        key: "ArrowLeft",
        texts: ["SELECT * FROM project"],
        states: [{ slot: "tabs-trigger", index: 2, key: "focused", value: true }],
      },
      {
        key: "ArrowLeft",
        texts: ["프로젝트 → 마일스톤 → 작업"],
        states: [{ slot: "tabs-trigger", index: 1, key: "selected", value: true }],
      },
      {
        key: "Home",
        texts: ["SELECT * FROM project"],
        states: [{ slot: "tabs-trigger", key: "focused", value: true }],
      },
      {
        key: "End",
        texts: ["SELECT * FROM project"],
        states: [{ slot: "tabs-trigger", index: 2, key: "focused", value: true }],
      },
      {
        click: "질의 트리",
        texts: ["프로젝트 → 마일스톤 → 작업"],
        states: [{ slot: "tabs-trigger", index: 1, key: "focused", value: true }],
      },
      {
        key: "ArrowLeft",
        texts: ["SELECT * FROM project"],
        states: [{ slot: "tabs-trigger", key: "selected", value: true }],
      },
    ],
  },
  "link-tabs": {
    render: QueryLinks,
    roles: ["navigation", "link", "tabpanel"],
    ordered: ["SQL", "질의 트리", "SELECT * FROM project"],
    states: [{ slot: "#link", key: "current", value: true }],
    steps: [
      {
        click: "질의 트리",
        texts: ["프로젝트 → 마일스톤 → 작업"],
        absent: ["SELECT *"],
        states: [{ slot: "#link", key: "current", index: 1, value: true }],
      },
      {
        click: "SQL",
        texts: ["SELECT * FROM project"],
        absent: ["프로젝트 →"],
        states: [{ slot: "#link", key: "current", value: true }],
      },
    ],
  },
  breadcrumb: {
    ...crumbs,
    render: () => (
      <Links>
        <Breadcrumb aria-label="탐색 경로">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#all">워크스페이스</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#sample">Sample</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>웹 개편</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Links>
    ),
  },
  "path-breadcrumb": {
    ...crumbs,
    texts: ["구성 1:N"],
    render: () => (
      <Links>
        <PathBreadcrumb
          items={[
            { label: "워크스페이스", href: "#all" },
            { label: "Sample", href: "#sample" },
            { label: "웹 개편", relation: "구성 1:N" },
          ]}
        />
      </Links>
    ),
  },
  pagination: {
    geometry: ["pagination"],
    render: Pages,
    ordered: ["이전", "1", "2", "3", "다음"],
    roles: ["navigation", { web: "button", native: "link" }],
    slots: ["pagination", "pagination-content", "pagination-item", "pagination-ellipsis"],
    states: currentPage,
    steps: [
      { click: "다음", states: currentPage, ordered: ["2", "3", "4"], absent: ["1"] },
      { click: "4", states: currentPage, ordered: ["3", "4", "5"], absent: ["2"] },
      { click: "이전", states: currentPage, ordered: ["2", "3", "4"], absent: ["5"] },
    ],
  },
  "docs-navigation": {
    render: () => (
      <div className="flex">
        <DocsSideNav title="사용 가이드" className="w-64" groups={docs} />
        <DocsToc title="이 페이지에서" className="w-52" items={docs[0].items} />
      </div>
    ),
    slots: ["docs-side-nav", "docs-toc"],
    roles: ["navigation", "link"],
    texts: [
      "사용 가이드",
      "문서 만들기",
      "읽기 쉬운 문서 만들기",
      "정보 구조와 탐색",
      "함께 관리하기",
      "이 페이지에서",
    ],
    absent: ["검토와 업데이트"],
    steps: [
      { click: "함께 관리하기", texts: ["검토와 업데이트"] },
      { click: "함께 관리하기", absent: ["검토와 업데이트"] },
    ],
  },
  "docs-pager": {
    steps: linkSteps("back", "forward"),
    render: () => (
      <Links>
        <DocsPager
          previous={{ label: "문서 만들기", href: "#back" }}
          next={{ label: "정보 구조와 탐색", href: "#forward" }}
        />
      </Links>
    ),
    texts: ["이전", "문서 만들기", "다음", "정보 구조와 탐색"],
    roles: ["navigation", "link"],
  },
  "docs-mobile-menu": {
    geometry: ["sheet-trigger"],
    render: () => (
      <DocsMobileMenu title="문서 탐색" groups={docs} trigger={<Button variant="outline">문서 메뉴</Button>} />
    ),
    texts: ["문서 메뉴"],
    absent: ["문서 탐색"],
    steps: [
      {
        click: "문서 메뉴",
        texts: ["문서 탐색", "함께 관리하기"],
        roles: ["dialog"],
        slots: ["sheet-content", "docs-side-nav"],
      },
      { click: "함께 관리하기", texts: ["검토와 업데이트"] },
      { click: "검토와 업데이트", absent: ["문서 탐색"], missing: ["sheet-content"] },
    ],
  },
  "docs-shell": {
    width: 1280,
    render: () => (
      <DocsShell
        sticky={false}
        sidebar={<DocsSideNav title="사용 가이드" groups={docs} />}
        toc={<DocsToc title="목차" items={projectLinks} />}
      >
        <Section />
      </DocsShell>
    ),
    texts: ["목차와 탐색", "문서의 구조와 제목을 검토한 뒤 필요한 내용을 빠르게 찾도록 정리합니다."],
    slots: ["docs-shell", "docs-side-nav", "docs-toc"],
    roles: ["heading", "link"],
    absent: ["검토와 업데이트"],
    steps: [
      { click: "함께 관리하기", texts: ["검토와 업데이트"] },
      { click: "함께 관리하기", absent: ["검토와 업데이트"] },
    ],
  },
  "side-nav": {
    render: () => (
      <div className="w-64">
        <ProjectNav />
      </div>
    ),
    roles: ["navigation"],
    ordered: [
      "탐색",
      "프로젝트 구조",
      "프로젝트에서 작업까지",
      "팀 관점",
      "현재 프로젝트의 팀별 기여",
      "리뷰 요청",
      "9",
      "계획",
      "프로젝트 정의",
      "마일스톤",
      "작업",
      "릴리스",
    ],
    states: [
      { slot: sideItem, key: "current", value: true },
      { slot: sideItem, index: 6, key: "disabled", value: true },
    ],
    steps: [
      { click: "팀 관점", states: [{ slot: sideItem, index: 1, key: "current", value: true }] },
      { click: "리뷰 요청", states: [{ slot: sideItem, index: 2, key: "current", value: true }] },
    ],
  },
  "app-shell": {
    render: () => (
      <AppShell className="w-full" sidebar={<ProjectNav />}>
        <Section />
      </AppShell>
    ),
    width: 1024,
    height: 640,
    roles: ["navigation", "heading"],
    texts: ["프로젝트 구조", "팀 관점", "리뷰 요청", "계획", "목차와 탐색", "문서의 구조와 제목을 검토한 뒤"],
    steps: [{ click: "마일스톤", states: [{ slot: sideItem, index: 4, key: "current", value: true }] }],
  },
  "faq-row": {
    render: () => (
      <FaqList
        items={[
          { question: "어떻게 시작하나요?", answer: "새 프로젝트를 만들고 함께할 멤버를 초대하세요." },
          { question: "누가 리뷰를 요청할 수 있나요?", answer: "편집 권한이 있는 멤버가 요청할 수 있습니다." },
        ]}
      />
    ),
    ordered: [
      "어떻게 시작하나요?",
      "새 프로젝트를 만들고 함께할 멤버를 초대하세요.",
      "누가 리뷰를 요청할 수 있나요?",
      "편집 권한이 있는 멤버가 요청할 수 있습니다.",
    ],
  },
  "window-titlebar": {
    render: function WindowBar() {
      const [pinned, setPinned] = useState(false);
      return (
        <WindowTitlebar>
          <span className="flex-1">프로젝트 상세</span>
          <Button variant="ghost" size="xs" onClick={() => setPinned((v) => !v)}>
            {pinned ? "고정 해제" : "고정"}
          </Button>
        </WindowTitlebar>
      );
    },
    texts: ["프로젝트 상세", "고정"],
    slots: ["window-titlebar"],
    roles: ["button"],
    steps: [
      { key: "Tab", states: [{ slot: "#button", key: "focused", value: true }] },
      { key: "Enter", texts: ["고정 해제"] },
      { click: "고정 해제", texts: ["고정"], absent: ["고정 해제"] },
    ],
  },
  "floating-sticky-bar": {
    render: function Sticky() {
      const [sent, setSent] = useState(false);
      return (
        <>
          <FloatingStickyBar
            label="선택한 작업"
            summary="작업 3건 선택"
            action={<Button onClick={() => setSent(true)}>리뷰 요청</Button>}
          />
          {sent && <p>리뷰를 요청했습니다.</p>}
        </>
      );
    },
    texts: ["선택한 작업", "작업 3건 선택", "리뷰 요청"],
    roles: ["region", "button"],
    steps: [{ click: "리뷰 요청", texts: ["리뷰를 요청했습니다."] }],
  },
  "site-footer": {
    steps: linkSteps("writing", "navigation", "review"),
    render: () => (
      <Links>
        <SiteFooter
          columns={docs.map(({ id, label, items }) => ({ id, title: label, links: items }))}
          legal="© Sample"
        />
      </Links>
    ),
    ordered: [
      "문서 만들기",
      "읽기 쉬운 문서 만들기",
      "정보 구조와 탐색",
      "함께 관리하기",
      "검토와 업데이트",
      "© Sample",
    ],
    roles: ["link"],
  },
  "global-nav": {
    render: function Header() {
      const [started, setStarted] = useState(false);
      // 네이티브 details를 쓰는 원본에는 슬롯이 없다. 렌더된 요소에 측정 이름만 부여한다.
      return (
        <div
          className="flex w-full flex-col gap-2"
          ref={(container) => {
            if (!container) return;
            const nav = container.querySelector("nav")!;
            nav.dataset.slot = "global-nav";
            nav.querySelector("summary")!.dataset.slot = "collapsible-trigger";
            nav.querySelectorAll("details a").forEach((link) => link.setAttribute("data-slot", "global-nav-link"));
          }}
        >
          <GlobalNav
            className="w-full"
            brand="Sample"
            items={projectLinks}
            actions={
              <Button variant="outline" onClick={() => setStarted(true)}>
                시작하기
              </Button>
            }
          />
          {started && <p className="text-sm text-muted-foreground">시작했습니다.</p>}
        </div>
      );
    },
    geometry: ["global-nav", "collapsible-trigger", "button"],
    texts: ["Sample", "메뉴", "시작하기"],
    roles: ["navigation"],
    absent: ["마일스톤"],
    steps: [
      {
        click: "@collapsible-trigger",
        ordered: ["프로젝트", "마일스톤", "리뷰 요청"],
        roles: ["link"],
        geometry: ["global-nav-link"],
      },
      { click: "시작하기", ordered: ["시작하기", "시작했습니다."], geometry: ["global-nav-link"] },
    ],
  },
  "skip-link": {
    render: function Skip() {
      const [shown, setShown] = useState(false);
      return (
        <div className="flex w-full flex-col items-start gap-4">
          <SkipLink targetId="tasks" />
          <GlobalNav className="w-full" brand="Sample" items={projectLinks} />
          <h2>프로젝트 본문</h2>
          <Button id="tasks" variant="outline" onClick={() => setShown(true)}>
            작업 보기
          </Button>
          {shown && <p>작업 12건</p>}
        </div>
      );
    },
    texts: ["Sample", "프로젝트 본문", "작업 보기"],
    roles: ["navigation"],
    steps: [
      { key: "Tab", texts: ["본문 바로가기"] },
      { key: "Enter", texts: ["작업 보기"], absent: ["작업 12건"] },
      { key: "Enter", texts: ["작업 12건"] },
    ],
  },
  resizable: {
    geometry: ["resizable-panel-group"],
    width: 352,
    render: () => (
      <div className="h-56 w-full">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel defaultSize="192px">
            <div className="flex h-full items-center justify-center bg-muted font-semibold">왼쪽</div>
          </ResizablePanel>
          <ResizableHandle aria-label="패널 크기" />
          <ResizablePanel>
            <div className="flex h-full items-center justify-center font-semibold">오른쪽</div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    ),
    ordered: ["왼쪽", "오른쪽"],
    slots: ["resizable-panel-group", "resizable-panel", "resizable-handle"],
    roles: [{ web: "separator", native: "splitter" }],
    steps: [
      { key: "Tab", states: [{ slot: "resizable-handle", key: "focused", value: true }] },
      {
        key: "ArrowRight",
        texts: ["왼쪽", "오른쪽"],
        states: [{ slot: "resizable-handle", key: "focused", value: true }],
      },
    ],
  },
  "scroll-area": {
    geometry: ["scroll-area"],
    render: () => (
      <ScrollArea className="h-48 w-64 rounded-control border">
        <div className="flex flex-col gap-2 p-4 text-sm">
          {Array.from({ length: 35 }, (_, i) => (
            <div key={i}>마일스톤 {i + 1}</div>
          ))}
        </div>
      </ScrollArea>
    ),
    ordered: ["마일스톤 1", "마일스톤 2", "마일스톤 3", "마일스톤 4"],
    slots: ["scroll-area"],
    rowOffsets: milestoneOffsets(0),
    steps: [
      { wheel: "@scroll-area", deltaY: 112, rowOffsets: milestoneOffsets(112) },
      { wheel: "@scroll-area", deltaY: -112, rowOffsets: milestoneOffsets(0) },
    ],
  },
  "tree-view": {
    geometry: ["tree-view", "tree-view-row"],
    render: CatalogTree,
    texts: [
      "데이터베이스 카탈로그",
      "운영 창고",
      "PostgreSQL",
      "public",
      "2000",
      "broken",
      "blank",
      "옛 창고",
      "연결 끊김",
    ],
    absent: ["users", "prices"],
    roles: ["tree", "treeitem"],
    slots: ["tree-view", "tree-view-row"],
    states: [
      { slot: "tree-view-row", key: "expanded", value: true },
      { slot: "tree-view-row", index: 1, key: "expanded", value: false },
    ],
    steps: [
      { key: "Tab", roles: ["tree"] },
      { key: "ArrowDown", absent: ["users"] },
      {
        key: "ArrowRight",
        ordered: ["public", "users", "prices"],
        states: [{ slot: "tree-view-row", index: 1, key: "expanded", value: true }],
      },
      { key: "ArrowRight", texts: ["users", "prices"] },
      { key: "Enter", states: [{ slot: "tree-view-row", index: 2, key: "selected", value: true }] },
    ],
  },
  "miller-columns": {
    render: Columns,
    width: 960,
    geometry: millerGeometry,
    texts: [
      "프로젝트",
      "마일스톤",
      "작업",
      "PRJ-02",
      "온보딩 흐름 개선",
      "마일스톤 4",
      "MS-02",
      "시안 작성",
      "TSK-04",
      "설정 화면 시안",
    ],
    roles: ["link"],
    states: [{ slot: millerItem, index: 1, key: "current", value: true }],
    steps: [
      { click: "웹 대시보드 개편", states: [{ slot: millerItem, key: "current", value: true }] },
      { click: "요구사항 정리", states: [{ slot: millerItem, index: 3, key: "current", value: true }] },
    ],
  },
  "miller-navigator": {
    geometry: millerGeometry,
    render: () => (
      <MillerNavigator className="w-full" titles={columns.map((c) => c.title)}>
        <Columns />
      </MillerNavigator>
    ),
    texts: ["첫 단계", "1 / 3", "온보딩 흐름 개선", "마일스톤 ›"],
    absent: ["홈 화면 시안", "요구사항 정리"],
    steps: [
      { click: "마일스톤 ›", texts: ["2 / 3", "요구사항 정리", "시안 작성"], absent: ["온보딩 흐름 개선"] },
      {
        click: "작업 ›",
        texts: ["3 / 3", "끝 단계", "홈 화면 시안", "설정 화면 시안"],
        absent: ["요구사항 정리"],
      },
      { click: "‹ 마일스톤", texts: ["2 / 3", "요구사항 정리"] },
    ],
  },
  "side-panel": {
    render: DetailPanel,
    width: 960,
    texts: [
      "작업 목록",
      "마일스톤 2",
      "웹 개편",
      "작업 12건 · 리뷰 3건",
      "상세 닫기",
      "패널 폭 조절",
      "패널 높이 조절",
    ],
    roles: [{ web: "separator", native: "splitter" }],
    steps: [
      {
        geometry: panelGeometry,
        key: "Tab",
        states: [{ slot: "side-panel-resize", key: "focused", value: true }],
      },
      {
        geometry: panelGeometry,
        key: "ArrowLeft",
        states: [{ slot: "side-panel-resize", key: "focused", value: true }],
      },
      { geometry: panelGeometry, key: "End", texts: ["640"] },
      { geometry: panelGeometry, key: "ArrowRight", texts: ["624"] },
      { geometry: panelGeometry, key: "Enter", absent: ["624"] },
      {
        geometry: panelGeometry,
        key: "Tab",
        states: [{ slot: "side-panel-resize", index: 1, key: "focused", value: true }],
      },
      { geometry: panelGeometry, key: "Home", texts: ["360"] },
      { geometry: panelGeometry, key: "ArrowUp", texts: ["376"] },
      { geometry: panelGeometry, key: "ArrowDown", texts: ["360"] },
      { geometry: panelGeometry, key: "Enter", absent: ["360"] },
      {
        click: "상세 닫기",
        texts: ["상세 열기"],
        missing: ["side-panel", "side-panel-resize"],
        absent: ["작업 12건"],
      },
      { click: "상세 열기", geometry: panelGeometry, texts: ["마일스톤 2", "웹 개편", "작업 12건 · 리뷰 3건"] },
    ],
  },
  "alert-dialog": {
    geometry: ["alert-dialog-trigger"],
    render: DeleteTask,
    texts: ["작업 삭제"],
    missing: ["alert-dialog-content"],
    steps: [
      { key: "Tab", texts: ["작업 삭제"] },
      {
        key: "Enter",
        roles: ["alertdialog"],
        slots: ["alert-dialog-content", "alert-dialog-action", "alert-dialog-cancel"],
        texts: ["작업을 삭제할까요?", "삭제한 작업은 복구할 수 없습니다.", "취소"],
      },
      { key: "Escape", missing: ["alert-dialog-content"], absent: ["삭제했습니다."] },
      { key: "Enter", texts: ["작업을 삭제할까요?"] },
      { click: "@alert-dialog-action", texts: ["삭제했습니다."], missing: ["alert-dialog-content"] },
    ],
  },
  drawer: {
    geometry: ["drawer-trigger"],
    render: () => <TaskReview drawer />,
    texts: ["작업 상세 열기"],
    missing: ["drawer-content"],
    steps: reviewSteps("drawer"),
  },
  sheet: {
    geometry: ["sheet-trigger"],
    render: TaskReview,
    texts: ["작업 상세 열기"],
    missing: ["sheet-content"],
    steps: reviewSteps("sheet"),
  },
  "modal-dialog": {
    render: () => (
      <ModalDialog trigger={<Button variant="outline">상세 보기</Button>} title="마일스톤 2">
        작업 12건 · 리뷰 3건
      </ModalDialog>
    ),
    texts: ["상세 보기"],
    absent: ["마일스톤 2"],
    steps: [
      {
        click: "상세 보기",
        roles: ["dialog"],
        geometry: ["dialog-content", "dialog-close", "dialog-header"],
        texts: ["마일스톤 2", "작업 12건 · 리뷰 3건", "닫기"],
      },
      { key: "Escape", absent: ["마일스톤 2", "리뷰 3건"] },
    ],
  },
  popover: {
    geometry: ["popover-trigger"],
    render: () => (
      <Popover>
        <PopoverTrigger render={<Button variant="outline" />}>일정 보기</PopoverTrigger>
        <PopoverContent arrow>
          <PopoverHeader>
            <PopoverTitle>프로젝트 일정</PopoverTitle>
            <PopoverDescription>승인 이후 다음 단계로 이동합니다.</PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    ),
    texts: ["일정 보기"],
    missing: ["popover-content"],
    steps: [
      {
        click: "일정 보기",
        slots: ["popover-content", "popover-title", "popover-description"],
        texts: ["프로젝트 일정", "승인 이후 다음 단계로 이동합니다."],
      },
      { key: "Escape", missing: ["popover-content"], absent: ["프로젝트 일정"] },
    ],
  },
  "info-popover": {
    geometry: ["popover-trigger"],
    render: () => (
      <InfoPopover
        trigger={
          <Button variant="ghost" size="sm">
            진행률
            <Info data-icon="inline-end" aria-hidden="true" />
          </Button>
        }
        title="진행률 계산"
      >
        완료한 작업의 비율입니다.
      </InfoPopover>
    ),
    width: 320,
    texts: ["진행률"],
    missing: ["popover-content"],
    steps: [
      { click: "진행률", texts: ["진행률 계산", "완료한 작업의 비율입니다."], slots: ["popover-content"] },
      { key: "Escape", absent: ["진행률 계산", "완료한 작업의 비율입니다."] },
    ],
  },
  "hover-card": {
    geometry: ["hover-card-trigger"],
    render: () => (
      <HoverCard>
        <HoverCardTrigger render={<Button variant="ghost" size="sm" />}>Sample 웹 개편</HoverCardTrigger>
        <HoverCardContent>
          <p className="font-semibold">Sample 웹 개편</p>
          <p className="text-muted-foreground">마일스톤 2 · 검토 중 · 작업 12건</p>
        </HoverCardContent>
      </HoverCard>
    ),
    texts: ["Sample 웹 개편"],
    missing: ["hover-card-content"],
    steps: [
      { hover: "Sample 웹 개편", slots: ["hover-card-content"], texts: ["마일스톤 2 · 검토 중 · 작업 12건"] },
      { key: "Escape", missing: ["hover-card-content"], absent: ["마일스톤 2 · 검토 중 · 작업 12건"] },
    ],
  },
  tooltip: {
    geometry: ["tooltip-trigger"],
    render: () => (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger render={<Button variant="outline" />}>저장</TooltipTrigger>
          <TooltipContent role="tooltip">변경 내용을 저장합니다.</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    ),
    texts: ["저장"],
    missing: ["tooltip-content"],
    steps: [
      { hover: "저장", texts: ["변경 내용을 저장합니다."], slots: ["tooltip-content"], roles: ["tooltip"] },
      { key: "Escape", missing: ["tooltip-content"], absent: ["변경 내용을 저장합니다."] },
    ],
  },
  command: {
    geometry: ["command", "command-item", "command-shortcut"],
    render: Commands,
    ordered: ["이동", "프로젝트", "⌘P", "마일스톤", "⌘M", "리뷰 요청", "보관 (권한 없음)", "명령 팔레트 열기"],
    slots: ["command", "command-list", "command-item", "command-shortcut"],
    steps: [
      { click: "리뷰 요청", texts: ["review"] },
      { click: "명령 팔레트 열기", geometry: ["command", "dialog-content"], roles: ["dialog", "listbox"] },
      { key: "Escape", missing: ["dialog-content"], texts: ["명령 팔레트 열기", "review"] },
      { click: "프로젝트", texts: ["project"], absent: ["review"] },
    ],
  },
  "context-menu": {
    render: WorkMenu,
    texts: ["오른쪽 클릭 또는 Shift + F10으로 작업 메뉴 열기"],
    slots: ["context-menu-area"],
    steps: [
      {
        rightClick: "@context-menu-area",
        slots: ["context-menu-item"],
        texts: ["프로젝트", "마일스톤", "리뷰 요청", "보관 (권한 없음)"],
      },
      { click: "리뷰 요청", texts: ["review"], missing: ["context-menu-item"] },
    ],
  },
  "navigation-menu": {
    render: SampleMenu,
    ordered: ["프로젝트", "마일스톤"],
    slots: ["navigation-menu", "navigation-menu-list", "navigation-menu-item"],
    absent: ["웹 개편", "앱 개편"],
    steps: [
      { click: "프로젝트", texts: ["웹 개편", "앱 개편"] },
      { click: "웹 개편", texts: ["web"], absent: ["앱 개편"] },
    ],
  },
  "selection-toolbar": {
    render: Toolbar,
    texts: ["선택한 항목", "복사", "링크", "이동", "더 보기"],
    slots: ["selection-toolbar"],
    roles: ["toolbar"],
    steps: [
      { click: "복사", texts: ["copy"] },
      { click: "더 보기", texts: ["삭제"] },
      { click: "삭제", texts: ["remove"], absent: ["copy"] },
    ],
  },
  sonner: {
    render: Saved,
    texts: ["알림 표시", "저장 완료", "프로젝트 변경 사항을 저장했습니다.", "알림 닫기"],
    slots: ["toast-notification"],
    steps: [
      { click: "알림 닫기", absent: ["저장 완료"], missing: ["toast-notification"] },
      {
        click: "알림 표시",
        texts: ["저장 완료", "프로젝트 변경 사항을 저장했습니다."],
        slots: ["toast-notification"],
      },
    ],
  },
  "guided-tour": {
    render: Onboarding,
    slots: ["guided-tour"],
    texts: ["프로젝트 만들기", "새 작업을 정리할 프로젝트를 만듭니다.", "다음", "건너뛰기"],
    steps: [
      {
        click: "다음",
        geometry: [{ web: "guided-tour", native: "guided-tour-panel" }],
        texts: ["함께 일할 멤버를 초대합니다.", "완료"],
      },
      {
        click: "이전",
        geometry: [{ web: "guided-tour", native: "guided-tour-panel" }],
        texts: ["새 작업을 정리할 프로젝트를 만듭니다."],
      },
      { click: "다음", texts: ["함께 일할 멤버를 초대합니다."] },
      { click: "완료", missing: ["guided-tour"], absent: ["함께 일할 멤버를 초대합니다."] },
      { click: "안내 보기", texts: ["프로젝트 만들기", "건너뛰기"] },
      { click: "건너뛰기", missing: ["guided-tour"] },
    ],
  },
  "help-overlay": {
    render: () => <Onboarding help />,
    slots: ["help-overlay"],
    texts: [
      "화면 도움말",
      "프로젝트 만들기",
      "새 작업을 정리할 프로젝트를 만듭니다.",
      "함께 일할 멤버를 초대합니다.",
      "닫기",
    ],
    steps: [
      { click: "닫기", missing: ["help-overlay"], absent: ["화면 도움말"] },
      { click: "멤버 초대", texts: ["멤버를 초대했습니다."] },
      {
        click: "안내 보기",
        geometry: [{ web: "help-overlay", native: "dialog-content" }],
        slots: ["help-overlay"],
        texts: ["화면 도움말"],
      },
      { key: "Escape", missing: ["help-overlay"] },
    ],
  },
};
