"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, type DragEvent } from "react";
import { useFormStatus } from "react-dom";
import {
  ChevronDownIcon,
  CornerDownRightIcon,
  DownloadIcon,
  FileTextIcon,
  LockIcon,
  Maximize2Icon,
  PaperclipIcon,
  PencilIcon,
  PlayIcon,
  RefreshCwIcon,
  SaveIcon,
  ScissorsIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SparklesIcon,
  SquarePenIcon,
  Trash2Icon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChatComposer,
  type ChatComposerAttachment,
  type ChatComposerContextTag,
  type ChatComposerLayout,
  type ChatComposerStatus,
} from "@/components/ui/chat-composer";
import {
  ChatMessage,
  ChatMessageList,
  ChatToolCall,
  type ChatMessageStatus,
} from "@/components/ui/chat-message";
import {
  ContextMenu,
  ContextMenuArea,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  type ContextMenuPoint,
} from "@/components/ui/context-menu";
import { Density } from "@/components/ui/density";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { FormField } from "@/components/ui/form-field";
import { GoogleSignInButton } from "@/components/ui/google-sign-in-button";
import { GuidedTour, type GuidedTourStep } from "@/components/ui/guided-tour";
import { HelpOverlay, type HelpOverlayItem } from "@/components/ui/help-overlay";
import { IconButton } from "@/components/ui/icon-button";
import { Item, ItemButton, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import {
  SelectionToolbar,
  type SelectionToolbarCommand,
  type SelectionToolbarRect,
} from "@/components/ui/selection-toolbar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SecretInput, type SecretInputHandle } from "@/components/ui/secret-input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SideNav, type SideNavActionItem } from "@/components/ui/side-nav";
import { SidePanel, type SidePanelSize } from "@/components/ui/side-panel";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ThemeScope } from "@/components/ui/theme-scope";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { VideoPlayer } from "@/components/ui/video-player";
import { Grid, Section, Specimen } from "../_catalog";

/**
 * 상호작용 상태 — Button loading 과 FormField 연결의 실제 동작 표본
 *
 * 해부도
 *   Section#interaction-states
 *     Specimen 버튼 상태(기본 · 비활성 · 처리 중) / 비동기 실패 후 재시도 / 네이티브 폼 제출 /
 *     FormField 연결(도움말 · 오류 · 기존 id · 비활성 이유 · 함수 children · 오류 복구) /
 *     Button 알림 점(notice — 기본 · 어두운 범위 · 툴팁) / SideNav 동작 항목(주소 없이 앱 상태로 선택) / ContextMenu(누른 지점에서 열기 · 빈 곳과 기존 항목) /
 *     SelectionToolbar(선택을 따라가는 도구 모음) / VideoPlayer(재생 · 탐색) / GuidedTour(단계별 투어) /
 *     HelpOverlay(번호 도움말) / ChatMessage(대화 메시지 · 도구 승인) /
 *     ChatComposer(대화 입력기 · 보내기 ↔ 중지 · 첨부 / 그림 첨부 · 첨부만 보내기 / 그림 미리보기 타일 / 보내기 막힘 · 보내는 중 / 한 줄 배치 /
 *       끌어 놓기 · 첨부 오류 · 맥락 이름표 / 이름이 보이는 실행 버튼) /
 *     SidePanel(떠 있는 변형 · 머리 동작 · 채움 본문 — 기록만 스크롤하고 입력기는 바닥에) /
 *     SidePanel 제목(한 줄 줄임 — 긴 글 · 짧은 글 · 메뉴 버튼) /
 *     SidePanel 자리 지킴(꽉 찬 영역 옆 — spacer flush · 떠 있는 변형 · 레일) /
 *     SidePanel 크기 조절(왼쪽 · 위쪽 변 — 버튼으로 여는 실제 고정 배치) /
 *     ScrollArea 막대 자리(overlay · stable · 넘치지 않는 stable) /
 *     Dialog · Sheet 닫기 버튼 이름(closeLabel) /
 *     SecretInput(붙여넣기 전용 비밀 입력 · 읽고 비우기) /
 *     GoogleSignInButton(Google 로그인 — 브랜드 색 · 로고 · 처리 중) /
 *     ItemButton(문장이 들어가는 누르는 행 — 한 줄 · 두 줄 · 비활성 · 아이콘 없음 · compact · 견줄 버튼과 링크 행)
 *
 * 토큰
 *   새 시각 값이 없다. Button · FormField · Input · NativeSelect 와 카탈로그 액자만 조립한다.
 *
 * 상태
 *   처리 중은 실제 지연(PENDING_MS)을 거친다. 첫 동기화는 일부러 실패하고 재시도는 성공한다.
 *
 * 키보드·ARIA
 *   결과 안내는 처음부터 있는 role="status" 영역이 맡는다. 버튼은 처리 중에도 포커스를 지킨다.
 *
 * 수용 기준
 *   - e2e/interaction-states.spec.ts 가 이 표본에서 크기 불변 · 중복 방지 · 포커스 유지 ·
 *     오류 복구 · 네이티브 폼 제출 · 설명 연결을 실제 조작으로 검사한다.
 */

/** 표본의 처리 지연. e2e 가 처리 중에 조작할 시간을 준다. */
const PENDING_MS = 1200;

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function RetrySpecimen() {
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState(0);
  const [result, setResult] = useState<"idle" | "failed" | "done">("idle");
  const attempts = useRef(0);

  async function sync() {
    attempts.current += 1;
    const attempt = attempts.current;
    setRuns(attempt);
    setResult("idle");
    setBusy(true);
    await wait(PENDING_MS);
    setResult(attempt === 1 ? "failed" : "done");
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button loading={busy} onClick={() => void sync()}>
          <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
          {result === "failed" ? "다시 동기화" : "동기화"}
        </Button>
        <p className="text-sm text-charcoal">실행 횟수 {runs}</p>
      </div>
      <p role="status" className="text-sm text-charcoal">
        {busy ? "동기화 중입니다." : result === "failed"
          ? "동기화하지 못했습니다. 다시 시도하세요."
          : result === "done"
            ? "동기화했습니다."
            : ""}
      </p>
    </div>
  );
}

/** 실제 pending 을 가진 자리 — 폼 안쪽에서만 useFormStatus 를 읽는다. */
function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} loadingLabel="제출 중">
      <SaveIcon data-icon="inline-start" aria-hidden="true" />
      제출
    </Button>
  );
}

function SubmissionStatus({ last }: { last: string }) {
  const { pending } = useFormStatus();
  return <p role="status" className="text-sm text-charcoal">{pending ? "제출 중입니다." : last ? `"${last}" 을 제출했습니다.` : ""}</p>;
}

function NativeFormSpecimen() {
  const [submissions, setSubmissions] = useState(0);
  const [last, setLast] = useState("");

  async function submit(formData: FormData) {
    setSubmissions((count) => count + 1);
    await wait(PENDING_MS);
    setLast(String(formData.get("title") ?? ""));
  }

  return (
    <form action={submit} className="flex w-full flex-col gap-3">
      <FormField label="작업 제목" required hint="Enter 로도 제출됩니다.">
        <Input name="title" required defaultValue="릴리스 노트 정리" />
      </FormField>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton />
        <p className="text-sm text-charcoal">제출 횟수 {submissions}</p>
      </div>
      <SubmissionStatus last={last} />
    </form>
  );
}

function RecoverySpecimen() {
  const [value, setValue] = useState("design-team");
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex w-full flex-col gap-3">
      <FormField
        label="알림 이메일"
        hint="결과를 받을 주소입니다."
        error={error}
      >
        <Input
          type="email"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </FormField>
      <div>
        <Button
          variant="outline"
          size="sm"
          loading={false}
          onClick={() =>
            setError(value.includes("@") ? null : "이메일 주소에 @ 가 없습니다.")
          }
        >
          주소 확인
        </Button>
      </div>
    </div>
  );
}

/** 주소 없이 앱 상태로 선택하는 메뉴 — 라우터가 없는 앱(Tauri 등)의 SideNav. */
const ACTION_NAV_ITEMS = [
  { id: "canvas", label: "캔버스" },
  { id: "drafts", label: "초안" },
  { id: "archive", label: "보관함", disabled: true },
] as const satisfies readonly SideNavActionItem[];

function ActionSideNavSpecimen() {
  const [selected, setSelected] = useState<string>("canvas");
  return (
    <Card className="w-64 gap-0 p-3">
      <SideNav
        idPrefix="action-"
        groups={[
          {
            id: "projects",
            label: "프로젝트",
            items: ACTION_NAV_ITEMS.map((item) => ({ ...item, current: item.id === selected })),
          },
        ]}
        onItemSelect={(item) => setSelected(item.id)}
      />
    </Card>
  );
}

const CONTEXT_COMMANDS: Record<string, string> = {
  note: "메모",
  image: "이미지",
  video: "영상",
  "import-reference": "참고 자료 불러오기…",
  edit: "편집",
  duplicate: "복제",
  delete: "삭제",
};

function ContextMenuSpecimen() {
  const [menu, setMenu] = useState<{ point: ContextMenuPoint; onItem: boolean } | null>(null);
  const [last, setLast] = useState<{ command: string; point: ContextMenuPoint } | null>(null);

  return (
    <div className="flex w-full flex-col gap-3">
      <ContextMenuArea
        aria-label="캔버스 표본"
        openOnDoubleClick
        onMenuRequest={({ point, source, target }) => {
          const onItem = target.closest("[data-canvas-item]") !== null;
          // 두 번 클릭은 빈 곳에 추가하는 몸짓이다. 기존 항목 위에서는 무시한다.
          if (source === "double-click" && onItem) return;
          setMenu({ point, onItem });
        }}
      >
        <Card size="sm">
          <CardContent className="flex min-h-24 flex-col items-start gap-3">
            <p className="text-sm text-charcoal">빈 곳을 우클릭하거나 두 번 클릭한다.</p>
            <Badge data-canvas-item="sample">기존 항목</Badge>
          </CardContent>
        </Card>
      </ContextMenuArea>
      <p data-testid="context-menu-result" className="text-sm text-charcoal">
        {last
          ? `마지막 명령: ${CONTEXT_COMMANDS[last.command] ?? last.command} · 위치 ${Math.round(last.point.x)}, ${Math.round(last.point.y)}`
          : "아직 실행한 명령이 없다"}
      </p>

      <ContextMenu
        label="캔버스 표본 메뉴"
        point={menu?.point ?? null}
        onClose={() => setMenu(null)}
        onCommand={(command, point) => setLast({ command, point })}
      >
        {menu?.onItem ? (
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
    </div>
  );
}

const DELETE_COMMAND: SelectionToolbarCommand = {
  id: "delete",
  label: "삭제",
  icon: <Trash2Icon aria-hidden="true" />,
  placement: "pinned",
  variant: "destructive",
};

const VIEW_COMMAND: SelectionToolbarCommand = {
  id: "view",
  label: "크게 보기",
  icon: <Maximize2Icon aria-hidden="true" />,
};

/** 선택 표본의 항목 — 종류마다 명령이 다르다. */
const SELECTION_ITEMS: readonly {
  id: string;
  label: string;
  display: "label" | "icon";
  commands: readonly SelectionToolbarCommand[];
}[] = [
  {
    id: "image",
    label: "이미지",
    display: "label",
    commands: [
      VIEW_COMMAND,
      { id: "generate", label: "생성", icon: <SparklesIcon aria-hidden="true" /> },
      DELETE_COMMAND,
    ],
  },
  {
    id: "storyboard",
    label: "스토리보드",
    display: "label",
    commands: [
      VIEW_COMMAND,
      { id: "split", label: "컷 분리", icon: <ScissorsIcon aria-hidden="true" /> },
      { id: "export", label: "내보내기", icon: <DownloadIcon aria-hidden="true" />, placement: "menu" },
      { id: "lock", label: "잠금", icon: <LockIcon aria-hidden="true" />, placement: "menu", disabled: true },
      DELETE_COMMAND,
    ],
  },
  {
    id: "video",
    label: "영상 클립",
    display: "icon",
    commands: [
      { id: "play", label: "재생", icon: <PlayIcon aria-hidden="true" /> },
      { id: "first-frame", label: "첫 프레임", icon: <SkipBackIcon aria-hidden="true" /> },
      { id: "last-frame", label: "마지막 프레임", icon: <SkipForwardIcon aria-hidden="true" /> },
      { id: "edit", label: "편집", icon: <PencilIcon aria-hidden="true" />, disabled: true },
      DELETE_COMMAND,
    ],
  },
];

function SelectionToolbarSpecimen() {
  const ownerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const [selected, setSelected] = useState<{ id: string; anchor: SelectionToolbarRect } | null>(null);
  const [last, setLast] = useState<{ command: string; target: string; count: number } | null>(null);

  const item = SELECTION_ITEMS.find((candidate) => candidate.id === selected?.id);

  /** 항목 버튼의 사각형을 스크롤 영역 기준으로 잰다(이벤트 처리기 안에서만 부른다). */
  function measure(id: string): SelectionToolbarRect | null {
    const button = buttonRefs.current.get(id);
    const stage = stageRef.current;
    if (!button || !stage) return null;
    const rect = button.getBoundingClientRect();
    const area = stage.getBoundingClientRect();
    return { x: rect.left - area.left, y: rect.top - area.top, width: rect.width, height: rect.height };
  }

  function toggle(id: string) {
    if (selected?.id === id) {
      setSelected(null);
      return;
    }
    const anchor = measure(id);
    setSelected(anchor ? { id, anchor } : null);
  }

  function remeasure() {
    if (!selected) return;
    const anchor = measure(selected.id);
    if (anchor) setSelected({ id: selected.id, anchor });
  }

  function run(id: string) {
    if (!item) return;
    const label = item.commands.find((command) => command.id === id)?.label ?? id;
    setLast((prev) =>
      prev && prev.command === label && prev.target === item.label
        ? { ...prev, count: prev.count + 1 }
        : { command: label, target: item.label, count: 1 },
    );
    if (id === "delete") setSelected(null);
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <ContextMenuArea ref={ownerRef} disabled onMenuRequest={() => {}} aria-label="선택 표본">
        <Card size="sm">
          <CardContent>
            <div
              ref={stageRef}
              data-testid="selection-stage"
              className="relative max-h-48 overflow-y-auto"
              onScroll={remeasure}
            >
              <div className="flex flex-col items-start gap-16 py-16">
                {SELECTION_ITEMS.map((candidate) => (
                  <Button
                    key={candidate.id}
                    ref={(node) => {
                      if (node) buttonRefs.current.set(candidate.id, node);
                      else buttonRefs.current.delete(candidate.id);
                    }}
                    variant="outline"
                    size="sm"
                    aria-pressed={selected?.id === candidate.id}
                    onClick={() => toggle(candidate.id)}
                  >
                    {candidate.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </ContextMenuArea>
      <p data-testid="selection-toolbar-result" className="text-sm text-charcoal">
        {last
          ? `마지막 명령: ${last.command} · 대상 ${last.target} · ${last.count}회`
          : "아직 실행한 명령이 없다"}
      </p>
      <SelectionToolbar
        label="선택 도구"
        owner={ownerRef}
        boundary={stageRef}
        anchor={item && selected ? selected.anchor : null}
        commands={item?.commands ?? []}
        display={item?.display}
        onCommand={run}
      />
    </div>
  );
}

const GUIDED_CUTS = ["01", "02", "03"] as const;

function GuidedTourSpecimen() {
  const startRef = useRef<HTMLButtonElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const cutsRef = useRef<HTMLDivElement>(null);
  const pickedRef = useRef<HTMLParagraphElement>(null);
  const [step, setStep] = useState<number | null>(null);
  const [cut, setCut] = useState<string | null>(null);
  const [result, setResult] = useState("아직 투어를 시작하지 않았다");

  const steps: readonly GuidedTourStep[] = [
    { id: "board", target: boardRef, title: "스토리보드", description: "컷이 순서대로 놓여 있습니다." },
    {
      id: "pick",
      kind: "action",
      target: cutsRef,
      title: "컷을 선택해 보세요",
      description: "컷 하나를 누릅니다.",
      task: "원하는 컷 하나 선택",
      completed: cut !== null,
      completedText: "컷을 선택했습니다",
    },
    { id: "check", target: pickedRef, title: "선택을 확인하세요", description: "선택한 컷이 아래에 적힙니다." },
  ];

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <Button ref={startRef} variant="outline" size="sm" onClick={() => setStep(0)}>
        투어 시작
      </Button>
      <Card size="sm" ref={boardRef}>
        <CardContent>
          <div ref={cutsRef} role="group" aria-label="스토리보드 컷" className="flex gap-2">
            {GUIDED_CUTS.map((id) => (
              <Button
                key={id}
                variant="outline"
                size="sm"
                aria-label={`컷 ${id}`}
                aria-pressed={cut === id}
                onClick={() => setCut((prev) => (prev === id ? null : id))}
              >
                {id}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
      {cut ? (
        <p ref={pickedRef} data-testid="guided-tour-picked" className="text-sm text-charcoal">
          선택한 컷: {cut}
        </p>
      ) : null}
      <p data-testid="guided-tour-result" className="text-sm text-charcoal">
        {step !== null ? `진행 중 · ${step + 1} / ${steps.length}` : result}
      </p>
      <GuidedTour
        open={step !== null}
        step={step ?? 0}
        steps={steps}
        finalFocus={startRef}
        onStepChange={setStep}
        onFinish={() => {
          setStep(null);
          setResult(`완료 · 선택한 컷 ${cut ?? "없음"}`);
        }}
        onSkip={(reason) => {
          setStep(null);
          setResult(reason === "button" ? "건너뜀(버튼)" : "건너뜀(Escape)");
        }}
      />
    </div>
  );
}

const DENSE_TOOLS = "ABCDEFGHIJKLMN".split("");

function HelpOverlaySpecimen() {
  const basicRef = useRef<HTMLButtonElement>(null);
  const denseRef = useRef<HTMLButtonElement>(null);
  const projectsRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const toolRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"basic" | "dense">("basic");
  const [panelShown, setPanelShown] = useState(true);
  const [restarts, setRestarts] = useState(0);

  const basicItems: readonly HelpOverlayItem[] = [
    { id: "projects", name: "프로젝트 목록", description: "다른 프로젝트 열기", target: projectsRef },
    { id: "add", name: "항목 추가", description: "캔버스에 이미지나 메모 넣기", target: addRef },
    { id: "chat", name: "대화 패널", description: "선택한 장면의 수정 요청하기", target: chatRef },
  ];
  const denseItems: readonly HelpOverlayItem[] = DENSE_TOOLS.map((letter, i) => ({
    id: `tool-${letter.toLowerCase()}`,
    name: `도구 ${letter}`,
    description: `${letter} 도구 설명`,
    target: () => toolRefs.current[i] ?? null,
  }));

  function show(next: "basic" | "dense") {
    setScope(next);
    setOpen(true);
  }

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <div className="flex flex-wrap gap-2">
        <Button ref={basicRef} variant="outline" size="sm" onClick={() => show("basic")}>
          도움말 열기
        </Button>
        <Button ref={denseRef} variant="outline" size="sm" onClick={() => show("dense")}>
          밀집 도움말 열기
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={panelShown}
          onClick={() => setPanelShown((shown) => !shown)}
        >
          대화 패널 표본
        </Button>
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <Button ref={projectsRef} variant="outline" size="sm" data-testid="help-target-projects">
          프로젝트 목록
        </Button>
        {/* 숨은 대상 검사가 이 감싸개에 display:none 을 건다 — 다른 대상은 그대로 남는다. */}
        <div data-testid="help-target-add-wrap" className="flex">
          <Button ref={addRef} variant="outline" size="sm" data-testid="help-target-add">
            항목 추가
          </Button>
        </div>
        {panelShown ? (
          <Card size="sm" ref={chatRef} data-testid="help-target-chat">
            <CardContent>대화 패널</CardContent>
          </Card>
        ) : null}
      </div>
      <div
        role="group"
        aria-label="밀집 도구"
        data-testid="help-dense"
        className="mt-10 grid grid-cols-7 gap-0.5 self-start"
      >
        {DENSE_TOOLS.map((letter, i) => (
          <Button
            key={letter}
            ref={(node) => {
              toolRefs.current[i] = node;
            }}
            variant="outline"
            size="icon-xs"
            aria-label={`도구 ${letter}`}
          >
            {letter}
          </Button>
        ))}
      </div>
      <p data-testid="help-overlay-result" className="text-sm text-charcoal">
        {open ? (scope === "basic" ? "열림 · 기본 3개" : "열림 · 밀집 14개") : "닫힘"} · 투어 재시작 요청{" "}
        <span data-testid="help-overlay-restarts">{restarts}</span>회
      </p>
      <HelpOverlay
        open={open}
        onOpenChange={setOpen}
        items={scope === "basic" ? basicItems : denseItems}
        finalFocus={scope === "basic" ? basicRef : denseRef}
        onRestartTour={scope === "basic" ? () => setRestarts((n) => n + 1) : undefined}
      />
    </div>
  );
}

function ChatMessageSpecimen() {
  const [status, setStatus] = useState<"streaming" | "complete">("complete");
  const [denied, setDenied] = useState(false);
  const [decisions, setDecisions] = useState(0);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setStatus("streaming")}>
          응답 다시 생성
        </Button>
        <Button variant="outline" size="sm" onClick={() => setStatus("complete")}>
          응답 완료
        </Button>
      </div>
      <ChatMessageList label="대화 표본" className="w-full">
        <ChatMessage key="user-1" sender="user" speaker="나">
          README 를 요약해 줘
        </ChatMessage>
        <ChatMessage key="notice-1" sender="notice" speaker="알림">
          모델 A 로 대화를 시작했습니다
        </ChatMessage>
        <ChatToolCall key="tool-read" name="read_file" args='{ "path": "README.md" }' state="result">
          README.md 를 읽었습니다 (42줄)
        </ChatToolCall>
        <ChatToolCall key="tool-test" name="run_tests" args='{ "watch": false }' state="error">
          명령이 종료 코드 1 로 끝났습니다
        </ChatToolCall>
        <ChatMessage key="assistant-1" sender="assistant" speaker="어시스턴트" status={status}>
          개인 디자인 시스템 저장소입니다.
        </ChatMessage>
        <ChatToolCall
          key="tool-delete"
          name="delete_file"
          args='{ "path": "notes/old.md" }'
          state={denied ? "denied" : "approval"}
          onDecision={(decision) => {
            setDecisions((count) => count + 1);
            if (decision === "deny") setDenied(true);
          }}
        />
      </ChatMessageList>
      <p data-testid="chat-specimen-result" className="text-sm text-charcoal">
        결정 <span data-testid="chat-specimen-decisions">{decisions}</span>회
      </p>
    </div>
  );
}

function ChatToolAlwaysSpecimen() {
  const [round, setRound] = useState(1);
  const [last, setLast] = useState("없음");
  const [count, setCount] = useState(0);

  function answer(text: string) {
    setLast(text);
    setCount((n) => n + 1);
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setRound((n) => n + 1)}>
          다시 요청
        </Button>
      </div>
      <ChatMessageList label="계속 허용 표본" className="w-full">
        <ChatToolCall
          key={`always-${round}`}
          name="read_file"
          args='{ "path": "README.md" }'
          state="approval"
          onDecision={(decision) => answer(decision === "approve" ? "승인" : "거절")}
          onApproveAlways={() => answer("계속 허용")}
        />
      </ChatMessageList>
      <p className="text-sm text-charcoal">
        마지막 답 <span data-testid="chat-always-last">{last}</span> ·{" "}
        <span data-testid="chat-always-count">{count}</span>회
      </p>
    </div>
  );
}

type ComposerSpecimenEntry =
  | { kind: "user"; id: string; text: string }
  | { kind: "assistant"; id: string; status: ChatMessageStatus };

const COMPOSER_SPECIMEN_ATTACHMENTS: ChatComposerAttachment[] = [
  { id: "a1", name: "README.md", meta: "2KB" },
  { id: "a2", name: "capture.png", meta: "310KB" },
];

function ChatComposerSpecimen() {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<ChatComposerStatus>("idle");
  const [entries, setEntries] = useState<ComposerSpecimenEntry[]>([]);
  const [attachments, setAttachments] = useState(COMPOSER_SPECIMEN_ATTACHMENTS);
  const [sent, setSent] = useState(0);
  const [stopped, setStopped] = useState(0);

  function finishStreaming(next: ChatMessageStatus) {
    setEntries((list) =>
      list.map((entry) =>
        entry.kind === "assistant" && entry.status === "streaming" ? { ...entry, status: next } : entry,
      ),
    );
    setStatus("idle");
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => finishStreaming("complete")}>
          응답 끝내기
        </Button>
      </div>
      <ChatMessageList label="입력기 표본 대화" className="w-full">
        <ChatMessage key="notice-1" sender="notice" speaker="알림">
          모델 A 로 대화를 시작했습니다
        </ChatMessage>
        {entries.map((entry) =>
          entry.kind === "user" ? (
            <ChatMessage key={entry.id} sender="user" speaker="나">
              {entry.text}
            </ChatMessage>
          ) : (
            <ChatMessage key={entry.id} sender="assistant" speaker="어시스턴트" status={entry.status}>
              {""}
            </ChatMessage>
          ),
        )}
      </ChatMessageList>
      <ChatComposer
        label="메시지 입력"
        placeholder="무엇을 도와드릴까요?"
        value={value}
        onValueChange={setValue}
        status={status}
        attachments={attachments}
        onRemoveAttachment={(id) => setAttachments((list) => list.filter((item) => item.id !== id))}
        onSubmit={(text) => {
          const number = sent + 1;
          setEntries((list) => [
            ...list,
            { kind: "user", id: `user-${number}`, text },
            { kind: "assistant", id: `assistant-${number}`, status: "streaming" },
          ]);
          setValue("");
          setStatus("responding");
          setSent(number);
        }}
        onStop={() => {
          finishStreaming("stopped");
          setStopped((count) => count + 1);
        }}
      />
      <p className="text-sm text-charcoal">
        보냄 <span data-testid="composer-specimen-sent">{sent}</span>회 · 중지{" "}
        <span data-testid="composer-specimen-stopped">{stopped}</span>회
      </p>
    </div>
  );
}

const COMPOSER_MEDIA_ATTACHMENTS: ChatComposerAttachment[] = [
  {
    id: "m1",
    name: "등대.svg",
    meta: "이미지",
    media: <Image src="/design-samples/figure-placeholder.svg" alt="" width={640} height={360} />,
  },
  { id: "m2", name: "대본.md", meta: "문서", media: <FileTextIcon /> },
  { id: "m3", name: "메모.txt" },
];

function ChatComposerMediaSpecimen() {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<ChatComposerStatus>("idle");
  const [attachments, setAttachments] = useState(COMPOSER_MEDIA_ATTACHMENTS);
  const [sent, setSent] = useState(0);
  const [stopped, setStopped] = useState(0);
  const [last, setLast] = useState("없음");

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setAttachments(COMPOSER_MEDIA_ATTACHMENTS)}>
          첨부 다시 채우기
        </Button>
        <Button variant="outline" size="sm" onClick={() => setStatus("idle")}>
          응답 끝내기
        </Button>
      </div>
      <ChatComposer
        label="그림 메시지 입력"
        allowAttachmentOnly
        value={value}
        onValueChange={setValue}
        status={status}
        attachments={attachments}
        onRemoveAttachment={(id) => setAttachments((list) => list.filter((item) => item.id !== id))}
        onSubmit={(text) => {
          setSent((count) => count + 1);
          setLast(JSON.stringify(text));
          setValue("");
          setAttachments([]);
          setStatus("responding");
        }}
        onStop={() => {
          setStopped((count) => count + 1);
          setStatus("idle");
        }}
      />
      <p className="text-sm text-charcoal">
        보냄 <span data-testid="composer-media-sent">{sent}</span>회 · 중지{" "}
        <span data-testid="composer-media-stopped">{stopped}</span>회 · 마지막 글{" "}
        <span data-testid="composer-media-last" className="whitespace-pre-wrap">
          {last}
        </span>
      </p>
    </div>
  );
}

const COMPOSER_TILE_IMAGE = (
  <Image src="/design-samples/figure-placeholder.svg" alt="" width={640} height={360} />
);
const COMPOSER_TILE_SEED: ChatComposerAttachment[] = [
  { id: "p1", name: "등대.png", meta: "1.2MB", mediaDisplay: "tile", media: COMPOSER_TILE_IMAGE },
  { id: "p2", name: "항구.png", meta: "860KB", mediaDisplay: "tile", media: COMPOSER_TILE_IMAGE },
  { id: "p3", name: "지도.png", mediaDisplay: "tile", media: COMPOSER_TILE_IMAGE },
  { id: "p4", name: "계약서.pdf", meta: "2MB", media: <FileTextIcon /> },
  {
    id: "p5",
    name: "큰그림.png",
    meta: "32MB",
    mediaDisplay: "tile",
    media: COMPOSER_TILE_IMAGE,
    invalid: true,
    invalidReason: "20MB 를 넘어 보낼 수 없습니다",
  },
];

/** 폭은 앱 톤의 떠 있는 패널(332px) 안에서 입력기가 갖는 폭과 같다. */
function ChatComposerTileSpecimen() {
  const [attachments, setAttachments] = useState(COMPOSER_TILE_SEED);
  const [value, setValue] = useState("");
  const [inline, setInline] = useState(false);
  const [labeled, setLabeled] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  // 올리다 실패한 그림은 넓은 행이 되고, 미리보기가 아직 없는 그림은 그림 자리 없는 행이다.
  const shown = attachments.map((item) => {
    if (item.id === "p2" && failed) return { ...item, invalid: true, invalidReason: "올리지 못했습니다" };
    if (item.id === "p3" && pending) return { ...item, media: undefined };
    return item;
  });

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" aria-pressed={inline} onClick={() => setInline((on) => !on)}>
          한 줄 배치로 보기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={labeled} onClick={() => setLabeled((on) => !on)}>
          이름 버튼으로 보기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={failed} onClick={() => setFailed((on) => !on)}>
          올리기 실패로 보기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={pending} onClick={() => setPending((on) => !on)}>
          미리보기 없이 보기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={disabled} onClick={() => setDisabled((on) => !on)}>
          비활성으로 보기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={locked} onClick={() => setLocked((on) => !on)}>
          지우기 없이 보기
        </Button>
        <Button variant="outline" size="sm" onClick={() => setAttachments(COMPOSER_TILE_SEED)}>
          처음으로
        </Button>
      </div>
      <div className="w-full max-w-77">
        <ChatComposer
          label="타일 표본 메시지 입력"
          layout={inline || labeled ? "inline" : "stacked"}
          submitDisplay={labeled ? "label" : "icon"}
          value={value}
          onValueChange={setValue}
          onSubmit={() => setValue("")}
          disabled={disabled}
          attachments={shown}
          onRemoveAttachment={
            locked ? undefined : (id) => setAttachments((list) => list.filter((item) => item.id !== id))
          }
        />
      </div>
    </div>
  );
}

function ChatComposerGateSpecimen() {
  const reasonId = useId();
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<ChatComposerStatus>("idle");
  const [offline, setOffline] = useState(false);
  const [sent, setSent] = useState(0);
  const [stopped, setStopped] = useState(0);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" aria-pressed={offline} onClick={() => setOffline((on) => !on)}>
          연결 끊기
        </Button>
        <Button variant="outline" size="sm" onClick={() => setStatus("responding")}>
          응답 시작
        </Button>
        <Button variant="outline" size="sm" onClick={() => setStatus("idle")}>
          응답 끝내기
        </Button>
      </div>
      {offline ? (
        <p id={reasonId} className="text-sm text-charcoal">
          연결이 끊겨 보낼 수 없습니다
        </p>
      ) : null}
      <ChatComposer
        label="막힘 메시지 입력"
        value={value}
        onValueChange={setValue}
        status={status}
        sendBlocked={offline}
        sendBlockedDescribedBy={reasonId}
        onSubmit={() => {
          setSent((count) => count + 1);
          setValue("");
          setStatus("sending");
        }}
        onStop={() => {
          setStopped((count) => count + 1);
          setStatus("idle");
        }}
      />
      <p className="text-sm text-charcoal">
        보냄 <span data-testid="composer-gate-sent">{sent}</span>회 · 중지{" "}
        <span data-testid="composer-gate-stopped">{stopped}</span>회
      </p>
    </div>
  );
}

const COMPOSER_INLINE_ATTACHMENTS: ChatComposerAttachment[] = [
  { id: "i1", name: "첨부 하나" },
  { id: "i2", name: "첨부 둘" },
];

function ChatComposerInlineSpecimen() {
  const [value, setValue] = useState("");
  const [plainValue, setPlainValue] = useState("");
  const [status, setStatus] = useState<ChatComposerStatus>("idle");
  const [layout, setLayout] = useState<ChatComposerLayout>("inline");
  const [attachments, setAttachments] = useState(COMPOSER_INLINE_ATTACHMENTS);
  const [sent, setSent] = useState(0);
  const [stopped, setStopped] = useState(0);

  return (
    <div className="flex w-full max-w-75 flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setStatus("responding")}>
          응답 시작
        </Button>
        <Button variant="outline" size="sm" onClick={() => setStatus("idle")}>
          응답 끝내기
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={layout === "stacked"}
          onClick={() => setLayout((current) => (current === "inline" ? "stacked" : "inline"))}
        >
          두 줄 배치로 보기
        </Button>
      </div>
      <ChatComposer
        label="한 줄 메시지 입력"
        layout={layout}
        placeholder="질문을 입력하세요"
        value={value}
        onValueChange={setValue}
        status={status}
        attachments={attachments}
        onRemoveAttachment={(id) => setAttachments((list) => list.filter((item) => item.id !== id))}
        actions={
          <Button variant="ghost" size="icon-sm" aria-label="파일 첨부">
            <PaperclipIcon aria-hidden="true" />
          </Button>
        }
        onSubmit={() => {
          setSent((count) => count + 1);
          setValue("");
          setStatus("sending");
        }}
        onStop={() => {
          setStopped((count) => count + 1);
          setStatus("idle");
        }}
      />
      <ChatComposer
        label="동작 없는 한 줄 입력"
        layout="inline"
        placeholder="아주 긴 안내 글자입니다 무엇이든 물어보세요 여러 줄로 넘어갈 만큼 길게 씁니다"
        value={plainValue}
        onValueChange={setPlainValue}
        onSubmit={() => setPlainValue("")}
      />
      <p className="text-sm text-charcoal">
        보냄 <span data-testid="composer-inline-sent">{sent}</span>회 · 중지{" "}
        <span data-testid="composer-inline-stopped">{stopped}</span>회
      </p>
    </div>
  );
}

const COMPOSER_DROP_TAGS: ChatComposerContextTag[] = [
  { id: "t1", label: "견적서 2026" },
  { id: "t2", label: "아주 긴 맥락 이름표입니다 선택한 문서의 제목이 길어서 한 줄을 넘어갑니다" },
  { id: "t3", label: "선택한 항목 3개" },
];

const COMPOSER_DROP_ATTACHMENTS: ChatComposerAttachment[] = [
  { id: "d1", name: "회의록.md", meta: "4KB" },
  { id: "d2", name: "큰파일.zip", meta: "32MB", invalid: true, invalidReason: "20MB 를 넘어 보낼 수 없습니다" },
];

function ChatComposerDropSpecimen() {
  const reasonId = useId();
  const [value, setValue] = useState("");
  const [drop, setDrop] = useState(false);
  const [layout, setLayout] = useState<ChatComposerLayout>("stacked");
  const [disabled, setDisabled] = useState(false);
  const [tags, setTags] = useState(COMPOSER_DROP_TAGS);
  const [attachments, setAttachments] = useState(COMPOSER_DROP_ATTACHMENTS);
  const [sent, setSent] = useState(0);
  const [dropped, setDropped] = useState(0);
  const blocked = attachments.some((attachment) => attachment.invalid);

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const number = dropped + 1;
    const name = event.dataTransfer.files[0]?.name ?? "놓은 파일";
    setDrop(false);
    setDropped(number);
    setAttachments((list) => [...list, { id: `drop-${number}`, name }]);
  }

  return (
    <div className="flex w-full max-w-75 flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" aria-pressed={drop} onClick={() => setDrop((on) => !on)}>
          끌어 온 상태로 보기
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setAttachments((list) =>
              list.some((item) => item.id === "d3") ? list : [...list, { id: "d3", name: "설치.exe", invalid: true }],
            )
          }
        >
          받지 못하는 파일 붙이기
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setTags(COMPOSER_DROP_TAGS);
            setAttachments(COMPOSER_DROP_ATTACHMENTS);
          }}
        >
          처음으로
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={layout === "inline"}
          onClick={() => setLayout((current) => (current === "inline" ? "stacked" : "inline"))}
        >
          한 줄 배치로 보기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={disabled} onClick={() => setDisabled((on) => !on)}>
          비활성으로 보기
        </Button>
      </div>
      {blocked ? (
        <p id={reasonId} className="text-sm text-charcoal">
          보낼 수 없는 첨부가 있습니다
        </p>
      ) : null}
      <ChatComposer
        label="끌어 놓기 메시지 입력"
        layout={layout}
        value={value}
        onValueChange={setValue}
        disabled={disabled}
        sendBlocked={blocked}
        sendBlockedDescribedBy={reasonId}
        dropActive={drop}
        contextTags={tags}
        onRemoveContextTag={(id) => setTags((list) => list.filter((item) => item.id !== id))}
        attachments={attachments}
        onRemoveAttachment={(id) => setAttachments((list) => list.filter((item) => item.id !== id))}
        onDragEnter={(event) => {
          event.preventDefault();
          setDrop(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          // 입력기 안의 자식 사이를 지날 때는 끄지 않는다.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrop(false);
        }}
        onDrop={handleDrop}
        onSubmit={() => {
          setSent((count) => count + 1);
          setValue("");
        }}
      />
      <p className="text-sm text-charcoal">
        보냄 <span data-testid="composer-drop-sent">{sent}</span>회 · 놓음{" "}
        <span data-testid="composer-drop-dropped">{dropped}</span>회
      </p>
    </div>
  );
}

const COMPOSER_LABEL_ATTACHMENTS: ChatComposerAttachment[] = [{ id: "l1", name: "회의록.md", meta: "4KB" }];
const COMPOSER_LABEL_LABELS = { send: "할 일 만들기" };
const COMPOSER_LONG_LABELS = { send: "Aufgabe jetzt sofort erstellen und speichern" };

function ChatComposerLabelSpecimen() {
  const [value, setValue] = useState("");
  const [narrowValue, setNarrowValue] = useState("");
  const [longValue, setLongValue] = useState("");
  const [status, setStatus] = useState<ChatComposerStatus>("idle");
  const [icon, setIcon] = useState(false);
  const [drop, setDrop] = useState(false);
  const [attachments, setAttachments] = useState(COMPOSER_LABEL_ATTACHMENTS);
  const [sent, setSent] = useState(0);
  const [stopped, setStopped] = useState(0);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setStatus("responding")}>
          응답 시작
        </Button>
        <Button variant="outline" size="sm" onClick={() => setStatus("idle")}>
          응답 끝내기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={icon} onClick={() => setIcon((on) => !on)}>
          아이콘 버튼으로 보기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={drop} onClick={() => setDrop((on) => !on)}>
          끌어 온 상태로 보기
        </Button>
      </div>
      <div className="w-full max-w-120">
        <ChatComposer
          label="할 일 메모 입력"
          layout="inline"
          submitDisplay={icon ? "icon" : "label"}
          placeholder="메모를 적어 주세요"
          labels={COMPOSER_LABEL_LABELS}
          value={value}
          onValueChange={setValue}
          status={status}
          dropActive={drop}
          attachments={attachments}
          onRemoveAttachment={(id) => setAttachments((list) => list.filter((item) => item.id !== id))}
          actions={
            <Button variant="ghost" size="icon-sm" aria-label="파일 첨부">
              <PaperclipIcon aria-hidden="true" />
            </Button>
          }
          onSubmit={() => {
            setSent((count) => count + 1);
            setValue("");
            setStatus("sending");
          }}
          onStop={() => {
            setStopped((count) => count + 1);
            setStatus("idle");
          }}
        />
      </div>
      <div className="w-full max-w-60">
        <ChatComposer
          label="좁은 할 일 메모 입력"
          layout="inline"
          submitDisplay="label"
          placeholder="메모를 적어 주세요"
          labels={COMPOSER_LABEL_LABELS}
          value={narrowValue}
          onValueChange={setNarrowValue}
          onSubmit={() => setNarrowValue("")}
        />
      </div>
      <div className="w-full max-w-50">
        <ChatComposer
          label="긴 이름 메모 입력"
          layout="inline"
          submitDisplay="label"
          placeholder="메모를 적어 주세요"
          labels={COMPOSER_LONG_LABELS}
          value={longValue}
          onValueChange={setLongValue}
          onSubmit={() => setLongValue("")}
        />
      </div>
      <p className="text-sm text-charcoal">
        보냄 <span data-testid="composer-label-sent">{sent}</span>회 · 중지{" "}
        <span data-testid="composer-label-stopped">{stopped}</span>회
      </p>
    </div>
  );
}

const SIDE_PANEL_SPECIMEN_SEED = Array.from({ length: 12 }, (_, index) => ({
  id: `seed-${index + 1}`,
  text: `점검 기록 ${index + 1}`,
}));

function SidePanelChatSpecimen() {
  const [open, setOpen] = useState(true);
  const [entries, setEntries] = useState(SIDE_PANEL_SPECIMEN_SEED);
  const [value, setValue] = useState("");
  const [fresh, setFresh] = useState(0);
  const [sent, setSent] = useState(0);

  return (
    <div className="flex w-full flex-col gap-3">
      {open ? null : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            패널 열기
          </Button>
        </div>
      )}
      {open ? (
        <SidePanel
          id="design-side-panel-chat"
          variant="floating"
          bodyLayout="fill"
          overline="대화"
          title="릴리스 점검 대화"
          onClose={() => setOpen(false)}
          className="h-120 lg:static lg:z-auto lg:w-full 2xl:w-full"
          headerActions={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="새 대화"
              onClick={() => {
                setEntries([]);
                setFresh((count) => count + 1);
              }}
            >
              <SquarePenIcon aria-hidden="true" />
            </Button>
          }
        >
          <ScrollArea className="min-h-0 flex-1">
            <ChatMessageList label="패널 표본 대화">
              {entries.map((entry) => (
                <ChatMessage key={entry.id} sender="notice" speaker="알림">
                  {entry.text}
                </ChatMessage>
              ))}
            </ChatMessageList>
          </ScrollArea>
          <ChatComposer
            label="패널 메시지 입력"
            value={value}
            onValueChange={setValue}
            onSubmit={(text) => {
              const number = sent + 1;
              setEntries((list) => [...list, { id: `sent-${number}`, text }]);
              setValue("");
              setSent(number);
            }}
          />
        </SidePanel>
      ) : null}
      <p className="text-sm text-charcoal">
        새 대화 <span data-testid="side-panel-specimen-new">{fresh}</span>회
      </p>
    </div>
  );
}

const SIDE_PANEL_LONG_TITLE =
  "등대로 편지를 배달하는 여우의 하루를 여섯 컷으로 구성하고 표지까지 만들어 줘";
/** 패널의 이름은 랜드마크 이름이라 한 화면에서 겹치지 않게 글을 달리한다. */
const SIDE_PANEL_MENU_TITLE =
  "여우의 하루를 그린 열두 쪽 그림책을 인쇄용으로 다시 구성하고 뒤표지 문구까지 써 줘";

/** 패널마다 감싼다 — SidePanel 이 함께 그리는 스페이서가 표본 배치에 끼지 않는다. */
function SidePanelTitleSpecimen() {
  const panels = [
    { key: "long", label: "긴 제목", overline: "대화", title: SIDE_PANEL_LONG_TITLE },
    { key: "short", label: "짧은 제목", overline: "대화", title: "짧은 제목" },
    {
      key: "menu",
      label: "메뉴 제목",
      overline: undefined,
      title: (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
            <span className="truncate">{SIDE_PANEL_MENU_TITLE}</span>
            <ChevronDownIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>이름 바꾸기</DropdownMenuItem>
            <DropdownMenuItem>대화 복제</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="flex flex-wrap gap-4">
      {panels.map((panel) => (
        <div key={panel.key} className="w-80 max-w-full">
          <SidePanel
            id={`design-side-panel-title-${panel.key}`}
            variant="floating"
            titleOverflow="truncate"
            overline={panel.overline}
            title={panel.title}
            closeHref="/design#interaction-states"
            closeLabel={`${panel.label} 닫기`}
            className="lg:static lg:z-auto lg:w-full 2xl:w-full"
            headerActions={
              <Button variant="ghost" size="icon-sm" aria-label={`${panel.label} 새 대화`}>
                <SquarePenIcon aria-hidden="true" />
              </Button>
            }
          >
            <p className="text-sm text-charcoal">대화 기록</p>
          </SidePanel>
        </div>
      ))}
    </div>
  );
}

/** contain-layout 이 fixed 의 기준을 액자로 바꾼다 — 고정을 풀지 않고 실제 배치를 보인다. */
function SidePanelFlushSpecimen() {
  const frames = [
    { key: "floating", title: "떠 있는 패널 예" },
    { key: "rail", title: "레일 예" },
  ] as const;

  return (
    <div className="flex w-full flex-col gap-4">
      {frames.map((frame) => (
        <div
          key={frame.key}
          data-testid={`side-panel-flush-${frame.key}`}
          className="flex w-full flex-col overflow-hidden contain-layout lg:h-60 lg:flex-row"
        >
          <Card variant="muted" className="min-w-0 flex-1">
            <CardContent>
              <p className="text-sm text-charcoal">꽉 찬 영역</p>
            </CardContent>
          </Card>
          <SidePanel
            id={`design-side-panel-flush-${frame.key}`}
            variant={frame.key}
            spacer="flush"
            topOffset="none"
            title={frame.title}
          >
            <p className="text-sm text-charcoal">패널 본문</p>
          </SidePanel>
        </div>
      ))}
    </div>
  );
}

/** 고정을 풀지 않아 실제 자리에 뜬다. 처음에는 닫혀 있어 다른 표본을 덮지 않는다. */
function SidePanelResizeSpecimen() {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState<SidePanelSize>({});
  const [changes, setChanges] = useState(0);

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <Button variant="outline" size="sm" aria-pressed={open} onClick={() => setOpen((current) => !current)}>
        크기 조절 패널 열기
      </Button>
      <p className="text-sm text-charcoal">
        폭 <span data-testid="side-panel-resize-width">{size.width ?? "기본"}</span> · 높이{" "}
        <span data-testid="side-panel-resize-height">{size.height ?? "기본"}</span> · 알림{" "}
        <span data-testid="side-panel-resize-changes">{changes}</span>회
      </p>
      {open ? (
        <SidePanel
          id="design-side-panel-resize"
          variant="floating"
          spacer="none"
          resizable
          defaultSize={size}
          onSizeChange={(next) => {
            setSize(next);
            setChanges((count) => count + 1);
          }}
          title="크기를 바꾸는 패널"
          onClose={() => setOpen(false)}
          headerActions={
            <Button variant="ghost" size="icon-sm" aria-label="크기 조절 표본 새 대화">
              <SquarePenIcon aria-hidden="true" />
            </Button>
          }
        >
          <p className="text-sm text-charcoal">왼쪽 변은 폭, 위쪽 변은 높이를 바꾼다.</p>
        </SidePanel>
      ) : null}
    </div>
  );
}

/** 자식을 div 하나로 감싼다 — e2e 가 그 폭을 내용 폭으로 잰다. */
function ScrollAreaGutterSpecimen() {
  const longText =
    "폭을 꽉 채우는 긴 글이다. 스크롤 막대가 오른쪽 끝 글자를 덮는지 이 글로 견준다. ".repeat(10);
  const areas = [
    { key: "overlay", label: "막대가 겹치는 글", gutter: undefined, text: longText },
    { key: "stable", label: "막대 자리를 비운 글", gutter: "stable", text: longText },
    { key: "short", label: "막대 자리를 비운 짧은 글", gutter: "stable", text: "넘치지 않는 한 줄이다." },
  ] as const;

  return (
    <div className="flex w-full flex-wrap gap-4">
      {areas.map((area) => (
        <ScrollArea
          key={area.key}
          data-testid={`scroll-gutter-${area.key}`}
          aria-label={area.label}
          scrollbarGutter={area.gutter}
          className="h-40 w-72 max-w-full"
        >
          <div className="text-sm break-all text-charcoal">{area.text}</div>
        </ScrollArea>
      ))}
    </div>
  );
}

function SecretInputSpecimen() {
  const ref = useRef<SecretInputHandle>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [filled, setFilled] = useState(false);
  // 읽은 값 자체는 상태에 넣지 않는다 — 길이만 기록한다.
  const [lastLength, setLastLength] = useState<number | null>(null);

  return (
    <div className="flex w-full flex-col gap-3">
      <SecretInput ref={ref} label="접속 토큰" error={error} onFilledChange={setFilled} />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setLastLength(ref.current?.take().length ?? 0)}
        >
          읽고 비우기
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={error !== undefined}
          onClick={() =>
            setError((current) =>
              current === undefined ? "토큰이 맞지 않습니다. 다시 붙여넣어 주세요." : undefined,
            )
          }
        >
          오류 보이기
        </Button>
      </div>
      <p className="text-sm text-charcoal">
        읽은 길이 <span data-testid="secret-specimen-length">{lastLength === null ? "없음" : lastLength}</span> · 채움{" "}
        <span data-testid="secret-specimen-filled">{filled ? "예" : "아니오"}</span>
      </p>
    </div>
  );
}

const NOTICE = "새 버전 있음";

/** 밝은 면과 어두운 범위에 같은 버튼을 둔다. 이름 앞의 prefix 로 두 묶음을 구별한다. */
function NoticeButtons({ prefix }: { prefix: string }) {
  return (
    <>
      <Button variant="ghost" size="icon-sm" aria-label={`${prefix} 업데이트 없음`}>
        <DownloadIcon aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={`${prefix} 업데이트`} notice={NOTICE}>
        <DownloadIcon aria-hidden="true" />
      </Button>
      <Button variant="outline" size="icon-sm" aria-label={`${prefix} 테두리`} notice={NOTICE}>
        <DownloadIcon aria-hidden="true" />
      </Button>
      <IconButton aria-label={`${prefix} 원형`} notice={NOTICE}>
        <DownloadIcon aria-hidden="true" />
      </IconButton>
      <Button variant="ghost" size="icon-sm" aria-label={`${prefix} 비활성`} notice={NOTICE} disabled>
        <DownloadIcon aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={`${prefix} 처리 중`} notice={NOTICE} loading>
        <DownloadIcon aria-hidden="true" />
      </Button>
    </>
  );
}

const PRESS_SHORT = "회의 제목을 주간 회의로";
const PRESS_LONG = "Rename the P2 meeting card to Weekly run";
const PRESS_LONG_COMPACT = "P2의 회의 카드 제목을 주간 회의로 바꾸고 담당자도 나로 지정해 주세요";

function ItemPressableSpecimen() {
  const [count, setCount] = useState(0);
  const [last, setLast] = useState("");

  function press(text: string) {
    setCount((value) => value + 1);
    setLast(text);
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap items-start gap-6">
        <div data-testid="item-press-default" className="flex w-60 flex-col gap-2">
          <ItemButton icon={<CornerDownRightIcon />} onClick={() => press(PRESS_SHORT)}>
            {PRESS_SHORT}
          </ItemButton>
          <ItemButton icon={<CornerDownRightIcon />} onClick={() => press(PRESS_LONG)}>
            {PRESS_LONG}
          </ItemButton>
          <ItemButton icon={<CornerDownRightIcon />} disabled onClick={() => press(PRESS_SHORT)}>
            {PRESS_SHORT}
          </ItemButton>
          <ItemButton onClick={() => press("아이콘 없는 행")}>아이콘 없는 행</ItemButton>
          <Button variant="secondary" size="sm">비교용 버튼</Button>
          <Button variant="secondary" size="sm" disabled>비교용 비활성</Button>
          <Item render={<Link href="/design" />} variant="muted" size="xs">
            <ItemMedia variant="icon">
              <CornerDownRightIcon aria-hidden="true" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>링크로 그린 행</ItemTitle>
            </ItemContent>
          </Item>
        </div>
        <Density value="compact">
          <div data-testid="item-press-compact" className="flex w-75 flex-col gap-2">
            <ItemButton icon={<CornerDownRightIcon />} onClick={() => press(PRESS_SHORT)}>
              {PRESS_SHORT}
            </ItemButton>
            <ItemButton icon={<CornerDownRightIcon />} onClick={() => press(PRESS_LONG_COMPACT)}>
              {PRESS_LONG_COMPACT}
            </ItemButton>
          </div>
        </Density>
      </div>
      <p className="text-sm text-charcoal">
        누른 횟수 <span data-testid="item-press-count">{count}</span> · 마지막 문장{" "}
        <span data-testid="item-press-last">{last || "없음"}</span>
      </p>
    </div>
  );
}

export function InteractionStatesSection() {
  return (
    <Section
      id="interaction-states"
      title="상호작용 상태"
      note="처리 중(loading)은 비활성이 아니다. 자리와 포커스를 지키고 중복 실행만 막는다. 폼 행의 도움말·오류·비활성 이유는 컨트롤 설명으로 이어진다."
    >
      <Grid>
        <Specimen
          name="button.tsx"
          state="loading · 기본 / 비활성 / 처음부터 처리 중"
          note="처리 중은 variant 색을 유지하고 aria-busy와 별도 진행 안내를 제공하며 접근 가능한 이름은 유지한다. 움직임 줄이기 환경에서는 스피너 대신 문구가 보인다."
        >
          <Button loading={false}>저장</Button>
          <Button disabled>저장</Button>
          <Button loading>저장</Button>
          <Button variant="outline" size="sm" loading>
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
            초안 저장
          </Button>
          <Button size="icon" aria-label="새로 고침" loading>
            <RefreshCwIcon aria-hidden="true" />
          </Button>
        </Specimen>

        <Specimen
          name="button.tsx"
          state="비동기 실패 후 재시도"
          note="첫 시도는 실패하고 재시도는 성공한다. 처리 중 클릭·Enter·Space 는 실행 횟수를 늘리지 않는다."
        >
          <RetrySpecimen />
        </Specimen>

        <Specimen
          name="button.tsx · form"
          state="네이티브 폼 제출 · useFormStatus"
          note="pending 은 폼 안쪽 SubmitButton 만 읽는다. 처리 중 입력칸의 Enter(암시적 제출)도 막힌다."
        >
          <NativeFormSpecimen />
        </Specimen>

        <Specimen name="form-field.tsx" state="오류 복구">
          <RecoverySpecimen />
        </Specimen>

        <Specimen
          name="button.tsx"
          state="알림 점 · 기본 / 어두운 범위"
          span
          note="점은 장식이고 뜻(notice)은 버튼 이름 끝에 붙는다. 점이 있고 없음에 따라 버튼 크기가 바뀌지 않는다. 처리 중에는 점을 숨긴다. 툴팁 글자는 호출부가 이름과 뜻을 함께 적는다."
        >
          <div className="flex flex-wrap items-center gap-3" data-notice-sample="light">
            <NoticeButtons prefix="밝은" />
          </div>
          <ThemeScope value="dark">
            <Card size="sm" data-notice-sample="dark">
              <CardContent className="flex flex-wrap items-center gap-3">
                <NoticeButtons prefix="어두운" />
              </CardContent>
            </Card>
          </ThemeScope>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="ghost" size="icon-sm" aria-label="툴팁 업데이트" notice={NOTICE}>
                    <DownloadIcon aria-hidden="true" />
                  </Button>
                }
              />
              <TooltipContent>{`툴팁 업데이트, ${NOTICE}`}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </Specimen>

        <Specimen
          name="form-field.tsx"
          state="도움말 / 오류 / 기존 id / 비활성 이유"
          span
          note="도움말·오류·이유는 컨트롤의 aria-describedby 로 이어진다. 호출자가 준 id 와 설명은 보존된다. 비활성 컨트롤은 Tab 정지점이 아니며 이유는 보이는 글자로 읽힌다."
        >
          <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
            <FormField label="저장소 이름" hint="소문자와 하이픈만 씁니다.">
              <Input name="repo" placeholder="예: design-system" />
            </FormField>
            <FormField label="배포 주소" required error="https:// 로 시작해야 합니다.">
              <Input name="url" defaultValue="design.example" />
            </FormField>
            <div className="flex flex-col gap-1">
              <FormField label="참조 코드" hint="세 글자 대문자입니다.">
                <Input
                  id="interaction-ref-code"
                  aria-describedby="interaction-ref-note"
                  defaultValue="DSN"
                />
              </FormField>
              <p id="interaction-ref-note" className="text-sm text-charcoal">
                호출자가 붙인 설명 — 그대로 남는다.
              </p>
            </div>
            <FormField
              label="배포 채널"
              disabledReason="관리자만 배포 채널을 바꿀 수 있습니다."
            >
              <NativeSelect className="w-full" disabled defaultValue="stable">
                <option value="stable">안정</option>
                <option value="beta">베타</option>
              </NativeSelect>
            </FormField>
            <FormField label="검토자" hint="함수 children 으로 연결 속성을 직접 펼친다.">
              {(control) => <Input {...control} name="reviewer" defaultValue="QA" />}
            </FormField>
          </div>
        </Specimen>

        <Specimen
          name="side-nav.tsx · 동작 항목"
          state="앱 상태 선택 (button)"
          note="주소(href)가 없는 항목은 button 이고, 누르면 onItemSelect 로 앱 상태가 바뀐다. 모양은 같은 density 의 링크 항목과 같다."
        >
          <ActionSideNavSpecimen />
        </Specimen>

        <Specimen
          name="context-menu.tsx"
          state="지점에서 열기 · 빈 곳 / 기존 항목"
          note="우클릭 · 두 번 클릭 · Shift+F10 으로 연다. 가장자리에서는 안쪽으로 펼쳐지고, 선택한 명령과 처음 누른 좌표가 함께 전달된다."
        >
          <ContextMenuSpecimen />
        </Specimen>

        <Specimen
          name="selection-toolbar.tsx"
          state="선택 따라가기 · 뒤집기 · 넘침"
          note="항목을 고르면 그 위에 뜬다. 영역을 스크롤해 위 자리가 없어지면 아래로 가고, 종류마다 명령이 바뀐다. Alt+F10 으로 들어가 방향키로 옮기고 Escape 로 돌아온다."
        >
          <SelectionToolbarSpecimen />
        </Specimen>

        <Specimen
          name="video-player.tsx"
          state="재생 · 탐색 · 열 수 없음"
          note="재생 버튼의 이름이 상태에 따라 바뀌고, 탐색 막대는 방향키 1초 · PageUp/PageDown 5초로 옮긴다. 길이를 알기 전에는 --:-- 로 보인다. 오른쪽은 열 수 없는 주소다."
        >
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <VideoPlayer label="표본 영상" src="/design-samples/sample-clip.webm" preload="none" />
            <VideoPlayer label="열 수 없는 영상" src="data:video/webm;base64,AAAA" preload="none" />
          </div>
        </Specimen>

        <Specimen
          name="guided-tour.tsx"
          state="단계 · 직접 해보기 · 대상 없음"
          note="시작을 누르면 대상 둘레가 어두워지고 옆에 안내가 뜬다. 어두운 곳도 그대로 눌린다. 2단계는 컷을 골라야 다음이 켜진다. F6 으로 안내와 대상을 오가고, 안내 안에서 Escape 로 끝낸다."
        >
          <GuidedTourSpecimen />
        </Specimen>

        <Specimen
          name="help-overlay.tsx"
          state="기본 3개 · 밀집 14개 · 대상 없음"
          span
          note="열면 대상 옆에 번호가 붙고 같은 번호의 설명이 목록에 나온다. 목록에서 줄을 가리키거나 방향키로 고르면 그 번호와 대상이 강조된다. 화면에 없는 대상은 번호를 지키고 '지금 화면에 없음' 으로 적힌다. Escape · 닫기로 끝내면 연 버튼으로 돌아온다."
        >
          <HelpOverlaySpecimen />
        </Specimen>

        <Specimen
          name="chat-message.tsx"
          state="발화자 · 생성 중 · 도구 결과 · 오류 · 승인 요청"
          span
          note="발화자는 글자로 적힌다. 생성 시작과 완료는 보조 기술에 한 번씩 알린다. 승인 요청은 포커스를 옮기지 않고 나타나고, 응답하면 버튼이 사라진다. 이 표본에는 입력 칸이 없어 응답 뒤 포커스가 상태 줄로 간다."
        >
          <ChatMessageSpecimen />
        </Specimen>

        <Specimen
          name="chat-message.tsx"
          state="승인 요청 · 계속 허용"
          span
          note="앱이 켠 요청에만 세 번째 버튼이 보인다. 가장 약한 모양으로 맨 끝에 놓이고, 자리가 모자라면 아래 줄로 내려간다. 누르면 승인과 같게 버튼이 사라지고 승인됨이 된다."
        >
          <ChatToolAlwaysSpecimen />
        </Specimen>

        <Specimen
          name="chat-composer.tsx"
          state="보내기 · 중지 · 첨부"
          span
          note="Enter 로 보내고 Shift+Enter 로 줄을 바꾼다. 응답을 기다리는 동안 같은 버튼이 중지가 되고 보내기는 막힌다. 중지하면 응답이 중단됨으로 적힌다. 첨부를 지우면 포커스가 다음 삭제 버튼으로, 마지막이면 입력 칸으로 간다."
        >
          <ChatComposerSpecimen />
        </Specimen>

        <Specimen
          name="chat-composer.tsx"
          state="그림 첨부 · 첨부만 보내기"
          span
          note="첨부마다 이름 앞에 작은 그림이나 아이콘을 넣을 수 있다. 없으면 자리도 없다. 첨부가 있으면 글을 비워 둔 채 Enter 나 버튼으로 보낸다. 첨부를 모두 지우면 다시 막힌다."
        >
          <ChatComposerMediaSpecimen />
        </Specimen>

        <Specimen
          name="chat-composer.tsx"
          state="그림 미리보기 타일"
          span
          note="mediaDisplay 를 tile 로 준 그림은 64px 정사각 타일로 나란히 놓인다. 이름은 툴팁과 읽어 주는 이름에 남는다. 파일과 받지 못하는 그림은 넓은 행 그대로다."
        >
          <ChatComposerTileSpecimen />
        </Specimen>

        <Specimen
          name="chat-composer.tsx"
          state="보내기 막힘 · 보내는 중"
          span
          note="연결을 끊으면 글은 계속 쓰고 보내기 버튼과 Enter 만 막힌다. 막힌 이유는 앱이 그리고 버튼의 설명으로 이어진다. 보내면 응답이 시작될 때까지 버튼이 보내는 중으로 남아 다시 눌리지 않고, 응답이 시작되면 같은 버튼이 중지가 된다."
        >
          <ChatComposerGateSpecimen />
        </Specimen>

        <Specimen
          name="chat-composer.tsx"
          state="한 줄 배치"
          span
          note="좁은 패널에서 동작 · 입력 칸 · 아이콘 버튼을 한 줄에 둔다. 글이 여러 줄이 되면 입력 칸만 위로 자라고 버튼은 아래 끝에 남는다. 동작이 없으면 그 자리도 없다. 배치를 바꿔도 쓰던 글과 포커스가 남는다."
        >
          <ChatComposerInlineSpecimen />
        </Specimen>

        <Specimen
          name="chat-composer.tsx"
          state="끌어 놓기 · 첨부 오류 · 맥락 이름표"
          span
          note="파일을 끌어 오면 껍데기에 점선 틀이 겹치고 높이는 그대로다. 받지 못하는 첨부는 항목 안에 이유가 보이고 삭제 버튼의 설명으로 이어진다. 보내기를 막을지는 앱이 정한다. 맥락 이름표는 첨부 줄 위에 놓이고, 지우면 포커스가 다음 이름표로, 모두 지우면 입력 칸으로 간다."
        >
          <ChatComposerDropSpecimen />
        </Specimen>

        <Specimen
          name="chat-composer.tsx"
          state="이름이 보이는 실행 버튼"
          span
          note="한 줄 배치에서 버튼이 껍데기 밖 오른쪽으로 나가 이름과 Enter 표시를 보인다. 빈 입력에서는 껍데기와 높이가 같고, 글이 여러 줄이 되거나 첨부가 있으면 아래 끝에 남는다. 자리가 좁으면 버튼이 아래 줄 오른쪽으로 내려가고, 그보다 긴 이름은 말줄임한다. 응답 중에는 같은 버튼이 같은 폭으로 중지가 된다."
        >
          <ChatComposerLabelSpecimen />
        </Specimen>

        <Specimen
          name="side-panel.tsx"
          state="떠 있는 변형 · 머리 동작 · 채움 본문 (고정 해제)"
          span
          note="여백 · 고정 위치는 표본에서 풀었다. 머리 동작은 닫기 왼쪽에 있고 Tab 이 먼저 닿는다. 기록만 스크롤하고 입력기는 바닥에 붙는다."
        >
          <SidePanelChatSpecimen />
        </Specimen>

        <Specimen
          name="side-panel.tsx"
          state="제목 한 줄 줄임 · 글 / 메뉴 버튼 (고정 해제)"
          span
          note="긴 제목은 한 줄에서 말줄임되고 패널의 이름은 전체 제목이다. 머리 동작과 닫기의 자리는 제목의 길이와 종류에 밀리지 않는다. 메뉴 버튼은 글만 줄고 화살표가 남는다."
        >
          <SidePanelTitleSpecimen />
        </Specimen>

        <Specimen
          name="side-panel.tsx"
          state="꽉 찬 영역 옆 · spacer flush"
          span
          note="패딩 없이 오른쪽 끝까지 차는 행에서 쓴다. 영역의 오른쪽 끝이 패널의 왼쪽 선에 닿고 패널 밑으로 들어가지 않는다."
        >
          <SidePanelFlushSpecimen />
        </Specimen>

        <Specimen
          name="side-panel.tsx"
          state="크기 조절 · 왼쪽 변과 위쪽 변"
          span
          note="버튼을 누르면 화면 오른쪽에 뜬다. 변을 끌거나 손잡이에서 화살표를 누르면 크기가 바뀌고, 두 번 누르면 기본 크기로 돌아간다. 닫았다 열면 앱이 기억한 크기로 열린다."
        >
          <SidePanelResizeSpecimen />
        </Specimen>

        <Specimen
          name="scroll-area.tsx"
          state="막대 자리 · overlay / stable"
          span
          note="왼쪽부터 기본값(막대가 글 위에 겹친다), stable(막대 폭만큼 오른쪽을 비운다), 넘치지 않는 stable 이다. stable 은 막대가 없어도 자리를 비워 두어 내용 폭이 바뀌지 않는다."
        >
          <ScrollAreaGutterSpecimen />
        </Specimen>

        <Specimen
          name="dialog.tsx · sheet.tsx"
          state="닫기 버튼 이름 · closeLabel"
          span
          note="닫기 버튼의 이름은 기본이 '닫기' 다. 한 창에 닫기가 둘이면 closeLabel 로 이름을 구별한다."
        >
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>닫기가 둘인 대화상자</DialogTrigger>
            <DialogContent closeLabel="안내 닫기">
              <DialogHeader>
                <DialogTitle>연결 안내</DialogTitle>
                <DialogDescription>오른쪽 위 버튼과 아래 버튼이 모두 이 창을 닫습니다.</DialogDescription>
              </DialogHeader>
              <DialogFooter showCloseButton />
            </DialogContent>
          </Dialog>
          <Sheet>
            <SheetTrigger render={<Button variant="outline" />}>이름을 준 패널</SheetTrigger>
            <SheetContent closeLabel="프로젝트 정보 닫기">
              <SheetHeader>
                <SheetTitle>프로젝트 정보</SheetTitle>
                <SheetDescription>닫기 버튼이 무엇을 닫는지 이름으로 알립니다.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </Specimen>

        <Specimen
          name="secret-input.tsx"
          state="붙여넣기 전용 · 읽고 비우기"
          span
          note="붙여넣기만 값을 넣고, 다시 붙여넣으면 통째로 바뀐다. 글자 키는 막히고 안내가 한 번 낭독된다. 읽으면 칸이 비고, 값은 화면 상태에 두지 않는다."
        >
          <SecretInputSpecimen />
        </Specimen>

        <Specimen
          name="google-sign-in-button.tsx"
          state="기본 · 비활성 · 처리 중 · 계속하기"
          span
          note="색 · 로고 · 여백은 Google 브랜드 지침의 값이다(design.md 적용 차이 19). 서체와 곡률은 앱의 것이다. 로고는 처리 중 · 비활성에서도 바뀌지 않는다."
        >
          <div className="flex flex-wrap items-center gap-3">
            <GoogleSignInButton />
            <GoogleSignInButton disabled />
            <GoogleSignInButton loading />
            <GoogleSignInButton action="continue" />
          </div>
        </Specimen>

        <Specimen
          name="item.tsx"
          state="누르는 행"
          span
          note="문장이 들어가는 버튼이다. 화면은 ItemButton 을 쓴다. 글이 길면 줄을 바꾸고 아이콘은 첫 줄에 남는다. hover · 누름 · 포커스 · 비활성의 색은 옆의 secondary 버튼과 같다. 링크로 그린 행은 바뀌지 않는다. 오른쪽은 compact 다."
        >
          <ItemPressableSpecimen />
        </Specimen>
      </Grid>
    </Section>
  );
}
