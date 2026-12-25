import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import {
  CircleHelp,
  Compass,
  Download,
  Eraser,
  ListOrdered,
  Lock,
  Maximize2,
  MessageSquare,
  MousePointer2,
  Pencil,
  Play,
  Scissors,
  Shapes,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ContextMenu,
  ContextMenuArea,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  type ContextMenuPoint,
} from "@/components/ui/context-menu";
import { GlobalNav } from "@/components/ui/global-nav";
import { GuidedTour, type GuidedTourStep } from "@/components/ui/guided-tour";
import { HelpOverlay, type HelpOverlayItem } from "@/components/ui/help-overlay";
import { IconButton } from "@/components/ui/icon-button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  SelectionToolbar,
  type SelectionToolbarCommand,
} from "@/components/ui/selection-toolbar";
import { SidePanel } from "@/components/ui/side-panel";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import { VideoPlayer } from "@/components/ui/video-player";

/**
 * Tauri 데스크톱 앱 화면의 최소 예제.
 *
 * 라우터가 없다. 메뉴 선택 · 패널 여닫기 · 도구 선택은 전부 앱 상태(useState)다.
 * 화면은 디자인 시스템 컴포넌트를 조립만 한다 — 배치 · 간격 · 글자만 정하고,
 * 배경 · 테두리 · 곡률을 직접 입히지 않는다.
 * 옆 메뉴는 Sidebar 다. 상단의 버튼이나 Ctrl/⌘+B 로 접고, 개수는 SidebarMenuBadge 로 적는다.
 * 창이 768px 보다 좁으면 서랍으로 열리고, 고른 뒤에는 앱이 닫는다.
 * 캔버스 그리기와 대화 전송은 이 예제의 범위가 아니다. 실제 앱은 캔버스 자리에 자기 캔버스를 넣는다.
 * 캔버스 메뉴(ContextMenu)는 고른 명령과 처음 누른 뷰포트 좌표를 글자로 보여 주기만 한다.
 * 항목을 실제로 만들어 놓는 일과 뷰포트 좌표를 캔버스 좌표로 바꾸는 일은 앱의 몫이라 여기서 하지 않는다.
 * 선택 도구 모음(SelectionToolbar)은 고른 명령과 대상을 글자로 보여 주기만 한다.
 * 컷 분리 · 프레임 추출 · 삭제의 실제 처리는 앱의 몫이다.
 * 영상 플레이어(VideoPlayer)는 15초 시험 영상을 실제로 재생한다. 컨트롤 줄의 누름은 캔버스에 닿지 않고
 * 영상 면의 누름은 닿는다. 자르기 · 이어 붙이기 · 프레임 추출은 하지 않는다.
 * 투어(GuidedTour)는 상단의 `투어 시작` 으로만 연다. 첫 실행 여부 저장과 다시 띄울 시점,
 * 실제 조작 감지 규칙은 앱의 몫이다.
 * 도움말(HelpOverlay)은 상단의 `도움말` · `전체 도움말` 로 연다. 투어가 떠 있으면 투어를 먼저 닫고 연다.
 * `투어 다시 보기` 가 부르는 `startTour` 와 두 안내가 함께 뜨지 않게 하는 일은 앱의 몫이다.
 */

type Project = { id: string; label: string; count?: number; disabled?: boolean };

const PROJECTS: readonly Project[] = [
  { id: "poster", label: "포스터 초안", count: 3 },
  { id: "wireframe", label: "화면 설계", count: 12 },
  { id: "diagram", label: "구성도", count: 0 },
  { id: "archive", label: "보관함", disabled: true },
];

/** 옆 메뉴 폭 240px — 작업 영역이 창 폭 900 에서도 충분히 남게 기본(256px)보다 좁힌다. */
const SIDEBAR_STYLE = { "--sidebar-width": "calc(var(--spacing) * 60)" } as CSSProperties;

const SHAPES = { rect: "사각형", ellipse: "타원" } as const;

type Tool = "select" | "shape";
type Shape = keyof typeof SHAPES;

const COMMANDS: Record<string, string> = {
  note: "메모",
  image: "이미지",
  video: "영상",
  "import-reference": "참고 자료 불러오기…",
  edit: "편집",
  duplicate: "복제",
  delete: "삭제",
};

const DELETE_COMMAND: SelectionToolbarCommand = {
  id: "delete",
  label: "삭제",
  icon: <Trash2 aria-hidden="true" />,
  placement: "pinned",
  variant: "destructive",
};

const VIEW_COMMAND: SelectionToolbarCommand = {
  id: "view",
  label: "크게 보기",
  icon: <Maximize2 aria-hidden="true" />,
};

/** 작업대 위 항목 — 작업대 좌표(확대 1 기준). 종류마다 도구 모음의 명령이 다르다. */
const STAGE_ITEMS: readonly {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  display: "label" | "icon";
  commands: readonly SelectionToolbarCommand[];
}[] = [
  {
    id: "image",
    label: "이미지",
    x: 24,
    y: 112,
    width: 112,
    height: 72,
    display: "label",
    commands: [
      VIEW_COMMAND,
      { id: "generate", label: "생성", icon: <Sparkles aria-hidden="true" /> },
      DELETE_COMMAND,
    ],
  },
  {
    id: "storyboard",
    label: "스토리보드 3×3",
    x: 168,
    y: 112,
    width: 144,
    height: 72,
    display: "label",
    commands: [
      VIEW_COMMAND,
      { id: "split", label: "컷 분리", icon: <Scissors aria-hidden="true" /> },
      { id: "export", label: "내보내기", icon: <Download aria-hidden="true" />, placement: "menu" },
      { id: "lock", label: "잠금", icon: <Lock aria-hidden="true" />, placement: "menu", disabled: true },
      DELETE_COMMAND,
    ],
  },
  {
    id: "video",
    label: "영상 클립",
    x: 344,
    y: 112,
    width: 128,
    height: 72,
    display: "icon",
    commands: [
      { id: "play", label: "재생", icon: <Play aria-hidden="true" /> },
      { id: "first-frame", label: "첫 프레임", icon: <SkipBack aria-hidden="true" /> },
      { id: "last-frame", label: "마지막 프레임", icon: <SkipForward aria-hidden="true" /> },
      { id: "edit", label: "편집", icon: <Pencil aria-hidden="true" />, disabled: true },
      DELETE_COMMAND,
    ],
  },
];

/** 작업대 왼쪽 위의 스토리보드 컷 줄 — 작업대 좌표(확대 1 기준). 컷 크기는 확대와 무관하게 고정한다. */
const CUT_STRIP = { x: 24, y: 64, width: 56, height: 32, gap: 8 };

const CUT_COMMANDS: readonly SelectionToolbarCommand[] = [
  VIEW_COMMAND,
  { id: "generate", label: "생성", icon: <Sparkles aria-hidden="true" /> },
  DELETE_COMMAND,
];

const CUTS = [
  { id: "cut-01", label: "컷 01", short: "01" },
  { id: "cut-02", label: "컷 02", short: "02" },
  { id: "cut-03", label: "컷 03", short: "03" },
] as const;

/** 작업대 왼쪽 아래의 영상 미리보기 자리 — 작업대 좌표(확대 1 기준). 폭은 확대와 무관하게 고정한다. */
const CLIP_PREVIEW = { x: 40, y: 192, width: 288 };

/** 도움말 대상 getter — 열린 동안 프레임마다 불린다. */
const q = (selector: string) => () => document.querySelector(selector);

const PAN_STEP = 40;
const ZOOM_STEP = 0.25;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2;

/** 프로젝트 목록. 좁은 창의 서랍을 닫는 useSidebar 는 SidebarProvider 안에서만 부를 수 있어 따로 뺐다. */
function ProjectMenu({ current, onSelect }: { current: string; onSelect: (id: string) => void }) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu>
      {PROJECTS.map((item) => (
        <SidebarMenuItem key={item.id}>
          <SidebarMenuButton
            type="button"
            isActive={item.id === current}
            aria-current={item.id === current ? "page" : undefined}
            disabled={item.disabled}
            aria-disabled={item.disabled || undefined}
            onClick={() => {
              onSelect(item.id);
              setOpenMobile(false);
            }}
          >
            <span>{item.label}</span>
          </SidebarMenuButton>
          {item.count === undefined ? null : <SidebarMenuBadge>{item.count}</SidebarMenuBadge>}
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

export function App() {
  const [projectId, setProjectId] = useState<string>(PROJECTS[0].id);
  const [panelOpen, setPanelOpen] = useState(true);
  const [tool, setTool] = useState<Tool>("select");
  const [shape, setShape] = useState<Shape>("rect");
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [menu, setMenu] = useState<{ point: ContextMenuPoint; itemId: string | null } | null>(null);
  const [lastCommand, setLastCommand] = useState<{ command: string; point: ContextMenuPoint } | null>(
    null,
  );
  const [requests, setRequests] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [toolCommand, setToolCommand] = useState<{ command: string; target: string; count: number } | null>(
    null,
  );
  const [canvasPresses, setCanvasPresses] = useState(0);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [tourMenuOpened, setTourMenuOpened] = useState(false);
  const [tourStatus, setTourStatus] = useState<"시작 전" | "완료" | "건너뜀">("시작 전");
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpScope, setHelpScope] = useState<"basic" | "all">("basic");
  const helpButtonRef = useRef<HTMLButtonElement>(null);
  const allHelpButtonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cutsRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; pan: { x: number; y: number } } | null>(
    null,
  );

  const stageItem = STAGE_ITEMS.find((item) => item.id === selectedId) ?? null;
  const cutIndex = CUTS.findIndex((cut) => cut.id === selectedId);
  const cut = cutIndex >= 0 ? CUTS[cutIndex] : null;
  const selected = stageItem
    ? { label: stageItem.label, commands: stageItem.commands, display: stageItem.display }
    : cut
      ? { label: cut.label, commands: CUT_COMMANDS, display: "label" as const }
      : null;
  const anchor = stageItem
    ? {
        x: stageItem.x * zoom + pan.x,
        y: stageItem.y * zoom + pan.y,
        width: stageItem.width * zoom,
        height: stageItem.height * zoom,
      }
    : cut
      ? {
          x: CUT_STRIP.x * zoom + pan.x + cutIndex * (CUT_STRIP.width + CUT_STRIP.gap),
          y: CUT_STRIP.y * zoom + pan.y,
          width: CUT_STRIP.width,
          height: CUT_STRIP.height,
        }
      : null;

  const tourSteps: readonly GuidedTourStep[] = [
    {
      id: "add",
      kind: "action",
      target: canvasRef,
      title: "항목을 추가해 보세요",
      description: "캔버스 빈 곳을 우클릭하면 항목 추가 메뉴가 열립니다.",
      task: "빈 곳을 우클릭해 메뉴 열기",
      completed: tourMenuOpened,
      completedText: "메뉴를 열었습니다",
    },
    {
      id: "select",
      kind: "action",
      target: cutsRef,
      title: "컷을 선택해 보세요",
      description: "강조된 스토리보드에서 02번 컷을 누릅니다.",
      task: "원하는 컷 하나 선택",
      completed: cut !== null,
      completedText: "컷을 선택했습니다",
    },
    {
      id: "tools",
      target: () => document.querySelector('[data-slot="selection-toolbar"]'),
      title: "도구를 확인하세요",
      description: "선택한 컷 위에 도구 모음이 떠 있습니다. 완료를 누르면 선택을 유지한 채 작업을 이어갑니다.",
    },
  ];

  function startTour() {
    setTourStep(0);
    setTourMenuOpened(false);
  }

  const projectsHelp: HelpOverlayItem = {
    id: "projects",
    name: "프로젝트 목록",
    description: "다른 프로젝트 열기",
    target: q('nav[aria-labelledby="projects"]'),
  };
  const addHelp: HelpOverlayItem = {
    id: "add",
    name: "항목 추가",
    description: "캔버스 빈 곳을 우클릭해 이미지나 메모 넣기",
    target: canvasRef,
  };
  const chatHelp: HelpOverlayItem = {
    id: "chat",
    name: "대화 패널",
    description: "선택한 장면의 수정 요청하기",
    target: q('aside[aria-labelledby="chat-title"]'),
  };
  const basicHelp: readonly HelpOverlayItem[] = [projectsHelp, addHelp, chatHelp];
  const allHelp: readonly HelpOverlayItem[] = [
    projectsHelp,
    { id: "tour", name: "투어", description: "세 단계를 직접 따라 하기", target: q('button[aria-label="투어 시작"]') },
    { id: "zoom-out", name: "축소", description: "캔버스를 작게 보기", target: q('button[aria-label="축소"]') },
    { id: "zoom-in", name: "확대", description: "캔버스를 크게 보기", target: q('button[aria-label="확대"]') },
    {
      id: "chat-toggle",
      name: "대화 패널 여닫기",
      description: "오른쪽 패널을 열거나 닫기",
      target: q('button[aria-label="대화 패널"]'),
    },
    { id: "tool-select", name: "선택 도구", description: "항목을 골라 옮기기", target: q('button[aria-label="선택"]') },
    { id: "tool-shape", name: "도형 도구", description: "사각형 · 타원 그리기", target: q('button[aria-label="도형"]') },
    { id: "tool-erase", name: "지우기 도구", description: "지금은 쓸 수 없음", target: q('button[aria-label="지우기"]') },
    addHelp,
    { id: "cuts", name: "스토리보드 컷", description: "컷을 골라 도구 모음 열기", target: cutsRef },
    { id: "image", name: "이미지 항목", description: "눌러서 선택하기", target: q('[data-canvas-item="image"]') },
    {
      id: "storyboard",
      name: "스토리보드 항목",
      description: "눌러서 선택하기",
      target: q('[data-canvas-item="storyboard"]'),
    },
    { id: "clip", name: "영상 미리보기", description: "15초 클립 재생 · 탐색", target: q('[data-testid="clip-preview"]') },
    chatHelp,
  ];

  function openHelp(scope: "basic" | "all") {
    // 두 안내가 함께 뜨지 않게 — 투어가 떠 있으면 먼저 닫는다.
    if (tourStep !== null) {
      setTourStep(null);
      setTourStatus("건너뜀");
    }
    setHelpScope(scope);
    setHelpOpen(true);
  }

  const project = PROJECTS.find((p) => p.id === projectId) ?? PROJECTS[0];

  function onStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    setCanvasPresses((n) => n + 1);
    const itemId =
      (event.target as Element).closest("[data-canvas-item]")?.getAttribute("data-canvas-item") ?? null;
    if (itemId) {
      setSelectedId(itemId);
      return;
    }
    // 빈 곳 — 선택을 풀고 끌어서 이동을 시작한다.
    setSelectedId(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, pan };
  }

  function onStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPan({
      x: drag.pan.x + event.clientX - drag.startX,
      y: drag.pan.y + event.clientY - drag.startY,
    });
  }

  function onStagePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  function onCanvasKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const step = {
      ArrowUp: { x: 0, y: -PAN_STEP },
      ArrowDown: { x: 0, y: PAN_STEP },
      ArrowLeft: { x: -PAN_STEP, y: 0 },
      ArrowRight: { x: PAN_STEP, y: 0 },
    }[event.key];
    if (!step) return;
    event.preventDefault();
    setPan((prev) => ({ x: prev.x + step.x, y: prev.y + step.y }));
  }

  function changeZoom(delta: number) {
    setZoom((prev) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, prev + delta)));
  }

  function runTool(id: string) {
    if (!selected) return;
    const label = selected.commands.find((command) => command.id === id)?.label ?? id;
    setToolCommand((prev) =>
      prev && prev.command === label && prev.target === selected.label
        ? { ...prev, count: prev.count + 1 }
        : { command: label, target: selected.label, count: 1 },
    );
    if (id === "delete") setSelectedId(null);
  }

  function pickShape(next: Shape) {
    setShape(next);
    setTool("shape");
    setShapeMenuOpen(false);
  }

  return (
    <SidebarProvider className="flex-col" style={SIDEBAR_STYLE}>
      <GlobalNav
        brand="Canvas 예제"
        actions={
          <>
            <SidebarTrigger />
            <IconButton size="compact" aria-label="투어 시작" onClick={startTour}>
              <Compass aria-hidden="true" />
            </IconButton>
            <IconButton
              size="compact"
              ref={helpButtonRef}
              aria-label="도움말"
              onClick={() => openHelp("basic")}
            >
              <CircleHelp aria-hidden="true" />
            </IconButton>
            <IconButton
              size="compact"
              ref={allHelpButtonRef}
              aria-label="전체 도움말"
              onClick={() => openHelp("all")}
            >
              <ListOrdered aria-hidden="true" />
            </IconButton>
            <IconButton
              size="compact"
              aria-label="축소"
              onClick={() => changeZoom(-ZOOM_STEP)}
            >
              <ZoomOut aria-hidden="true" />
            </IconButton>
            <IconButton
              size="compact"
              aria-label="확대"
              onClick={() => changeZoom(ZOOM_STEP)}
            >
              <ZoomIn aria-hidden="true" />
            </IconButton>
            <IconButton
              size="compact"
              aria-label="대화 패널"
              aria-pressed={panelOpen}
              onClick={() => setPanelOpen((open) => !open)}
            >
              <MessageSquare aria-hidden="true" />
            </IconButton>
          </>
        }
      />

      <div className="flex min-h-0 flex-1">
        {/* 상단 띠(56px) 아래에서 시작해 창 바닥에서 끝난다. */}
        <Sidebar className="top-14 h-auto">
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel id="projects">프로젝트</SidebarGroupLabel>
              <SidebarGroupContent>
                <nav aria-labelledby="projects">
                  <ProjectMenu current={projectId} onSelect={setProjectId} />
                </nav>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>

        <SidebarInset id="main" tabIndex={-1} className="min-w-0 p-4 lg:p-6">
          <div className="flex flex-col gap-6 lg:flex-row">
            <section aria-labelledby="canvas-title" className="flex min-w-0 flex-1 flex-col gap-4">
              <h1 id="canvas-title" className="font-heading text-2xl font-semibold">
                {project.label}
              </h1>

              <div role="toolbar" aria-label="도구" className="flex items-center gap-2">
                <IconButton
                  size="compact"
                  aria-label="선택"
                  aria-pressed={tool === "select"}
                  onClick={() => setTool("select")}
                >
                  <MousePointer2 aria-hidden="true" />
                </IconButton>

                <Popover open={shapeMenuOpen} onOpenChange={setShapeMenuOpen}>
                  <PopoverTrigger
                    render={
                      <IconButton size="compact" aria-label="도형" aria-pressed={tool === "shape"}>
                        <Shapes aria-hidden="true" />
                      </IconButton>
                    }
                  />
                  <PopoverContent align="start" className="w-auto">
                    <PopoverTitle>도형</PopoverTitle>
                    <div className="flex gap-2">
                      {(Object.keys(SHAPES) as Shape[]).map((key) => (
                        <Button
                          key={key}
                          size="sm"
                          variant={shape === key ? "default" : "outline"}
                          onClick={() => pickShape(key)}
                        >
                          {SHAPES[key]}
                        </Button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>

                <IconButton size="compact" aria-label="지우기" disabled>
                  <Eraser aria-hidden="true" />
                </IconButton>
              </div>

              <ContextMenuArea
                ref={canvasRef}
                aria-label="캔버스"
                openOnDoubleClick
                data-testid="canvas-area"
                onKeyDown={onCanvasKeyDown}
                onMenuRequest={({ point, source, target }) => {
                  const itemId =
                    target.closest("[data-canvas-item]")?.getAttribute("data-canvas-item") ?? null;
                  // 두 번 클릭은 빈 곳에 추가하는 몸짓이다. 기존 항목 위에서는 무시한다.
                  if (source === "double-click" && itemId) return;
                  if (tourStep === 0 && itemId === null) setTourMenuOpened(true);
                  setMenu({ point, itemId });
                  setRequests((n) => n + 1);
                }}
              >
                <Card data-testid="canvas" className="min-h-96">
                  <CardContent className="flex flex-col items-start gap-1">
                    <p>캔버스 자리</p>
                    <p className="text-sm text-charcoal">
                      프로젝트: <span data-testid="canvas-project">{project.label}</span> · 도구:{" "}
                      <span data-testid="canvas-tool">
                        {tool === "select" ? "선택" : `도형(${SHAPES[shape]})`}
                      </span>
                    </p>
                    <p className="text-sm text-charcoal">
                      마지막 명령:{" "}
                      <span data-testid="last-command">
                        {lastCommand ? (COMMANDS[lastCommand.command] ?? lastCommand.command) : "없음"}
                      </span>
                      {lastCommand ? (
                        <>
                          {" "}
                          · 위치{" "}
                          <span data-testid="last-point">
                            {lastCommand.point.x}, {lastCommand.point.y}
                          </span>
                        </>
                      ) : null}{" "}
                      · 메뉴 요청 <span data-testid="menu-requests">{requests}</span>
                    </p>
                    <p className="text-sm text-charcoal">
                      선택: <span data-testid="selection">{selected?.label ?? "없음"}</span> · 이동{" "}
                      <span data-testid="pan">
                        {pan.x}, {pan.y}
                      </span>{" "}
                      · 확대 <span data-testid="zoom">{Math.round(zoom * 100)}%</span> · 캔버스 누름{" "}
                      <span data-testid="canvas-presses">{canvasPresses}</span>
                    </p>
                    <p className="text-sm text-charcoal">
                      도구 명령:{" "}
                      <span data-testid="tool-command">
                        {toolCommand
                          ? `${toolCommand.command} → ${toolCommand.target} · ${toolCommand.count}회`
                          : "없음"}
                      </span>
                    </p>
                    <p className="text-sm text-charcoal">
                      투어:{" "}
                      <span data-testid="tour-status">
                        {tourStep !== null ? `진행 중 · ${tourStep + 1} / ${tourSteps.length}` : tourStatus}
                      </span>
                    </p>
                    <p className="text-sm text-charcoal">
                      도움말:{" "}
                      <span data-testid="help-status">
                        {helpOpen ? (helpScope === "all" ? "열림 · 전체 14개" : "열림 · 기본 3개") : "닫힘"}
                      </span>
                    </p>
                    <Badge data-canvas-item="sample" className="mt-3">
                      기존 항목
                    </Badge>
                    <div
                      ref={stageRef}
                      data-testid="stage"
                      className="relative h-96 w-full touch-none overflow-hidden"
                      onPointerDown={onStagePointerDown}
                      onPointerMove={onStagePointerMove}
                      onPointerUp={onStagePointerUp}
                      onPointerCancel={onStagePointerUp}
                    >
                      {STAGE_ITEMS.map((item) => (
                        <Card
                          key={item.id}
                          size="sm"
                          data-canvas-item={item.id}
                          data-selected={item.id === selectedId ? "" : undefined}
                          className="absolute"
                          style={{
                            left: item.x * zoom + pan.x,
                            top: item.y * zoom + pan.y,
                            width: item.width * zoom,
                            height: item.height * zoom,
                          }}
                        >
                          <CardContent className="flex flex-col items-start gap-1">
                            <span>{item.label}</span>
                            {item.id === selectedId ? <Badge>선택됨</Badge> : null}
                          </CardContent>
                        </Card>
                      ))}
                      <div
                        data-testid="clip-preview"
                        className="absolute flex flex-col gap-1"
                        style={{
                          left: CLIP_PREVIEW.x * zoom + pan.x,
                          top: CLIP_PREVIEW.y * zoom + pan.y,
                          width: CLIP_PREVIEW.width,
                        }}
                      >
                        <p className="text-sm text-charcoal">영상 클립 · 15초</p>
                        <VideoPlayer label="영상 클립 미리보기" src="/sample-clip.webm" />
                      </div>
                      {/* 컷 줄은 Tab 순서에서 영상 플레이어 뒤에 온다(DOM 순서). 자리는 작업대 왼쪽 위다. */}
                      <div
                        ref={cutsRef}
                        role="group"
                        aria-label="스토리보드 컷"
                        data-testid="storyboard-cuts"
                        className="absolute flex"
                        style={{
                          left: CUT_STRIP.x * zoom + pan.x,
                          top: CUT_STRIP.y * zoom + pan.y,
                          gap: CUT_STRIP.gap,
                        }}
                      >
                        {CUTS.map((item) => (
                          <Button
                            key={item.id}
                            variant="outline"
                            size="sm"
                            data-canvas-item={item.id}
                            aria-label={item.label}
                            aria-pressed={item.id === selectedId}
                            style={{ width: CUT_STRIP.width, height: CUT_STRIP.height }}
                            onClick={() => setSelectedId(item.id)}
                          >
                            {item.short}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </ContextMenuArea>

              <SelectionToolbar
                label="선택 도구"
                owner={canvasRef}
                boundary={stageRef}
                anchor={anchor}
                commands={selected?.commands ?? []}
                display={selected?.display}
                onCommand={runTool}
              />

              <ContextMenu
                label="캔버스 메뉴"
                point={menu?.point ?? null}
                finalFocus={canvasRef}
                onClose={() => setMenu(null)}
                onCommand={(command, point) => setLastCommand({ command, point })}
              >
                {menu?.itemId ? (
                  <>
                    <ContextMenuItem command="edit">편집</ContextMenuItem>
                    <ContextMenuItem command="duplicate">복제</ContextMenuItem>
                    <ContextMenuItem command="paste" disabled>
                      붙여넣기
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem command="delete" variant="destructive">
                      삭제
                    </ContextMenuItem>
                  </>
                ) : (
                  <>
                    <ContextMenuGroup>
                      <ContextMenuLabel>항목 추가</ContextMenuLabel>
                      <ContextMenuItem command="note">메모</ContextMenuItem>
                      <ContextMenuItem command="image">이미지</ContextMenuItem>
                      <ContextMenuItem command="video">영상</ContextMenuItem>
                    </ContextMenuGroup>
                    <ContextMenuSeparator />
                    <ContextMenuItem command="import-reference">참고 자료 불러오기…</ContextMenuItem>
                  </>
                )}
              </ContextMenu>

              <GuidedTour
                open={tourStep !== null}
                step={tourStep ?? 0}
                steps={tourSteps}
                finalFocus={canvasRef}
                onStepChange={setTourStep}
                onFinish={() => {
                  setTourStep(null);
                  setTourStatus("완료");
                }}
                onSkip={() => {
                  setTourStep(null);
                  setTourStatus("건너뜀");
                }}
              />

              <HelpOverlay
                open={helpOpen}
                onOpenChange={setHelpOpen}
                items={helpScope === "all" ? allHelp : basicHelp}
                finalFocus={helpScope === "all" ? allHelpButtonRef : helpButtonRef}
                onRestartTour={startTour}
              />
            </section>

            {panelOpen ? (
              <SidePanel
                id="chat"
                overline="대화"
                title={project.label}
                onClose={() => setPanelOpen(false)}
              >
                <div className="flex flex-col gap-3">
                  <Textarea aria-label="메시지" placeholder="메시지를 입력하세요" />
                  <Button className="self-end">보내기</Button>
                </div>
              </SidePanel>
            ) : null}
          </div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
