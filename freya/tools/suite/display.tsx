/// <reference types="vite/client" />
// freya/crates/ui/src/display 의 demo와 동일한 입력으로 공개 React 컴포넌트를 조립한다.
import { useState } from "react";
import { HardDrive, Info, Sparkle } from "lucide-react";
import { ActionFooter } from "@/components/ui/action-footer";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AudioWaveform, AudioWaveformRecording } from "@/components/ui/audio-waveform";
import { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BulletList } from "@/components/ui/bullet-list";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardGroup,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChatMessage, ChatMessageList, ChatToolCall, type ChatToolDecision } from "@/components/ui/chat-message";
import { CodeAvatar } from "@/components/ui/code-avatar";
import { CodeViewer } from "@/components/ui/code-viewer";
import { CommandTag } from "@/components/ui/command-tag";
import { CountBadge } from "@/components/ui/count-badge";
import { CtaStripDark } from "@/components/ui/cta-strip";
import { DataGrid } from "@/components/ui/data-grid";
import { SelectableDataGrid } from "@/components/ui/data-grid-selectable";
import { DataTable } from "@/components/ui/data-table";
import { DefinitionList } from "@/components/ui/definition-list";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { EmptyState } from "@/components/ui/empty-state";
import { Figure } from "@/components/ui/figure";
import { FlowSteps } from "@/components/ui/flow-steps";
import { GapChecklist } from "@/components/ui/gap-checklist";
import { GraphView } from "@/components/ui/graph-view";
import { HistoryList } from "@/components/ui/history-list";
import { InstallSnippet } from "@/components/ui/install-snippet";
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
import { Lozenge } from "@/components/ui/lozenge";
import { Masonry } from "@/components/ui/masonry";
import { NumberedSteps } from "@/components/ui/numbered-steps";
import { OrderList } from "@/components/ui/order-list";
import { PageHeader } from "@/components/ui/page-header";
import { PricingCard } from "@/components/ui/pricing-card";
import { Progress, ProgressLabel, ProgressSteps, ProgressValue } from "@/components/ui/progress";
import { PromoBanner } from "@/components/ui/promo-banner";
import { QuoteBlock } from "@/components/ui/quote-block";
import { ResultCallout } from "@/components/ui/result-callout";
import { SectionPanel } from "@/components/ui/section-panel";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StageFlow } from "@/components/ui/stage-flow";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TerminalCard } from "@/components/ui/terminal-card";
import { TextLink } from "@/components/ui/text-link";
import { ColorSample, RadiusSample, SpaceSample } from "@/components/ui/token-sample";
import figureUrl from "../../../public/design-samples/figure-placeholder.svg?inline";
import type { Example, Step } from "./types";

const row = "flex items-center gap-2";
const phases = ["자료 준비", "내용 확인", "배포"];
const peaks = Array.from({ length: 180 }, (_, i) => Math.abs(Math.sin(i * 0.17) * Math.cos(i * 3.2)) * 100);
const rows = [
  { id: "a", name: "기본 구성 요소", status: "완료", count: 128 },
  { id: "b", name: "자료 목록", status: "검토 중", count: 36 },
  { id: "c", name: "설정", status: "대기", count: 5 },
];
type Row = (typeof rows)[number];
const data = {
  rows,
  getRowId: ({ id }: Row) => id,
  columns: [
    { key: "name", header: "항목", cell: (r: Row) => r.name, rowHeader: true, className: "flex-2" },
    { key: "status", header: "상태", cell: (r: Row) => r.status },
    {
      key: "count",
      header: "수량",
      cell: (r: Row) => r.count,
      numeric: true,
      className: "flex-1 text-right tabular-nums",
    },
  ],
};
const tableTexts = [
  "항목별 현황",
  "항목",
  "상태",
  "수량",
  "기본 구성 요소",
  "완료",
  "128",
  "자료 목록",
  "검토 중",
  "36",
  "설정",
  "대기",
  "5",
];
const tableSlots = [
  "table",
  "table-caption",
  "table-header",
  "table-head",
  "table-body",
  "table-row",
  "table-cell",
];
const gridRoles = ["listbox", { web: "option", native: "listboxoption" }];

function gridState(index: number, key: "selected" | "focused", value = true) {
  return { slot: { web: "#option", native: "#listboxoption" }, key, index, value };
}

// 표본을 호스팅하는 앱의 상태만 관리한다. 행 이동·선택 등 컴포넌트 동작은 원본이 담당한다.
function Action({ label, done }: { label: string; done: string }) {
  const [active, setActive] = useState(false);
  return (
    <Button size="sm" variant={active ? "secondary" : "default"} onClick={() => setActive(!active)}>
      {active ? done : label}
    </Button>
  );
}

function toggle(label: string, done: string, index = 0): Step[] {
  return [
    { click: "@button", index, texts: [done] },
    { click: "@button", index, texts: [label], absent: [done] },
  ];
}

function Chat() {
  const [decision, setDecision] = useState<ChatToolDecision>();
  return (
    <ChatMessageList label="대화">
      <ChatMessage sender="user" speaker="나">
        최근 문서를 찾아 주세요.
      </ChatMessage>
      <ChatMessage sender="assistant" speaker="도우미">
        문서 목록을 읽어도 될까요?
        <ChatToolCall name="find_documents" state="approval" args={'{ "limit": 10 }'} onDecision={setDecision} />
        {decision && (
          <span className="text-sm text-charcoal">
            {decision === "deny" ? "요청을 취소했습니다." : "목록 읽기를 허용했습니다."}
          </span>
        )}
      </ChatMessage>
    </ChatMessageList>
  );
}

function Audio() {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [position, setPosition] = useState(32);
  return (
    <div className="flex flex-col gap-3">
      <AudioWaveform
        label="음성 메모"
        peaks={peaks}
        playing={playing}
        onPlayingChange={setPlaying}
        duration={100}
        currentTime={position}
        onSeek={setPosition}
        seekStep={1}
        seekLargeStep={10}
      />
      <AudioWaveformRecording
        label="녹음"
        peaks={peaks}
        elapsed={18}
        limit={90}
        paused={paused}
        onPausedChange={setPaused}
      />
    </div>
  );
}

function Graph() {
  const [selectedId, setSelectedId] = useState("자료");
  return (
    <GraphView
      label="문서 관계"
      path={["문서", "자료"]}
      selectedId={selectedId}
      onSelect={setSelectedId}
      nodes={["문서", "자료", "태그"].map((id) => ({
        id,
        label: id,
        kind: "테이블",
        status: id === "태그" ? "unconfirmed" : "confirmed",
      }))}
      edges={["자료", "태그"].map((target) => ({
        source: "문서",
        target,
        label: "참조",
        status: target === "태그" ? "unconfirmed" : "confirmed",
      }))}
    />
  );
}

function Ordering() {
  const [list, setList] = useState(phases);
  return (
    <OrderList
      items={list.map((id) => ({ id, label: id }))}
      onMove={(id, direction) => {
        const index = list.indexOf(id);
        const to = index + direction;
        if (index < 0 || to < 0 || to >= list.length) return;
        const next = list.slice();
        [next[index], next[to]] = [next[to], next[index]];
        setList(next);
      }}
    />
  );
}

function Flow() {
  const [current, setCurrent] = useState(1);
  return (
    <div
      onClickCapture={(event) => {
        const link = (event.target as Element).closest("a");
        if (!link) return;
        event.preventDefault();
        setCurrent(Number(link.hash.slice(1)));
      }}
    >
      <FlowSteps
        label="작업 흐름"
        separator="→"
        steps={phases.map((id, i) => ({
          id,
          label: id,
          href: "#" + i,
          count: [128, 45, 12][i],
          tone: i === current ? "current" : "neutral",
        }))}
      />
    </div>
  );
}

const examples: Record<string, Example> = {
  avatar: {
    geometry: ["avatar-group", "avatar-fallback", "avatar-badge"],
    render: () => (
      <div className={row}>
        <AvatarGroup>
          {["강", "유", "김"].map((name) => (
            <Avatar key={name} size="lg">
              <AvatarFallback>{name}</AvatarFallback>
            </Avatar>
          ))}
          <AvatarGroupCount>+4</AvatarGroupCount>
        </AvatarGroup>
        <Avatar role="img" aria-label="하늘" size="xl" shape="square">
          <AvatarFallback tone="violet">하</AvatarFallback>
          <AvatarBadge />
        </Avatar>
      </div>
    ),
    texts: ["강", "유", "김", "+4", "하늘"],
    slots: ["avatar-group", "avatar", "avatar-fallback", "avatar-group-count", "avatar-badge"],
    roles: [{ web: "img", native: "image" }],
  },
  "code-avatar": {
    geometry: ["avatar", "avatar-fallback"],
    render: () => (
      <div className={row}>
        <CodeAvatar initials="KR" label="한국어" tone="primary" />
        <CodeAvatar initials="EN" label="영어" />
      </div>
    ),
    texts: ["KR", "EN", "한국어", "영어"],
    slots: ["avatar", "avatar-fallback"],
    roles: [{ web: "img", native: "image" }],
  },
  badge: {
    geometry: ["badge"],
    render: () => (
      <div className={row}>
        <Badge>기본</Badge>
        <Badge variant="secondary">보조</Badge>
        <Badge variant="outline">테두리</Badge>
        <Badge variant="warning">확인 필요</Badge>
      </div>
    ),
    texts: ["기본", "보조", "테두리", "확인 필요"],
    slots: ["badge"],
  },
  lozenge: {
    geometry: ["badge"],
    render: () => (
      <div className={row}>
        <Lozenge tone="info" srLabel="상태">
          검토 중
        </Lozenge>
        <Lozenge tone="ok">완료</Lozenge>
        <Lozenge tone="danger">실패</Lozenge>
      </div>
    ),
    texts: ["상태", "검토 중", "완료", "실패"],
    slots: ["badge"],
  },
  "count-badge": {
    render: () => (
      <div className={row}>
        읽지 않은 알림
        <CountBadge value={128} label="건" />
      </div>
    ),
    texts: ["읽지 않은 알림", "128건"],
    slots: [{ web: "badge", native: "count-badge" }],
  },
  kbd: {
    geometry: ["kbd-group", "kbd"],
    render: () => (
      <div className={row}>
        <KbdGroup>
          <Kbd>Ctrl</Kbd>
          <Kbd>Shift</Kbd>
          <Kbd>P</Kbd>
        </KbdGroup>
      </div>
    ),
    ordered: ["Ctrl", "Shift", "P"],
    slots: ["kbd-group", "kbd"],
  },
  "command-tag": {
    render: () => (
      <div className={row}>
        <CommandTag>npm run dev</CommandTag>
      </div>
    ),
    texts: ["npm run dev"],
  },
  "text-link": {
    render: function LinkDemo() {
      const [href, setHref] = useState("");
      return (
        <div className={row}>
          <TextLink
            href="#design"
            onClick={(event) => {
              event.preventDefault();
              setHref(event.currentTarget.getAttribute("href") ?? "");
            }}
          >
            디자인 기준
          </TextLink>
          <span className="text-sm text-charcoal">{href}</span>
        </div>
      );
    },
    texts: ["디자인 기준"],
    roles: ["link"],
    absent: ["#design"],
    steps: [
      { key: "Tab", states: [{ slot: "#link", key: "focused", value: true }] },
      { key: "Space", absent: ["#design"] },
      { key: "Enter", texts: ["#design"] },
    ],
  },
  separator: {
    geometry: ["separator"],
    render: () => (
      <div className="flex flex-col gap-3">
        개인 설정
        <Separator />
        알림 설정
      </div>
    ),
    ordered: ["개인 설정", "알림 설정"],
    slots: ["separator"],
  },
  skeleton: {
    geometry: ["skeleton"],
    render: () => (
      <div className={row}>
        <Skeleton className="size-10 rounded-full" />
        <div className="flex w-52 flex-col gap-2">
          <Skeleton className="h-4 w-[64%]" />
          <Skeleton className="h-4 w-full" />
        </div>
      </div>
    ),
    slots: ["skeleton"],
  },
  spinner: {
    geometry: ["spinner"],
    render: () => (
      <div className={row}>
        <Spinner aria-label="불러오는 중" />
        <span className="text-sm text-charcoal">불러오는 중</span>
      </div>
    ),
    texts: ["불러오는 중"],
    slots: ["spinner"],
    roles: ["status"],
  },
  "token-sample": {
    geometry: ["color-sample", "space-sample", "radius-sample"],
    render: () => (
      <div className="flex flex-col gap-4">
        <div className={row}>
          <ColorSample token="primary" />
          <ColorSample token="secondary" />
          <ColorSample token="status-ok" />
          <ColorSample token="status-warn" />
        </div>
        <div className={row}>
          <SpaceSample step="sm" />
          <SpaceSample step="lg" />
          <SpaceSample step="xl" />
        </div>
        <div className={row}>
          <RadiusSample radius="control" />
          <RadiusSample radius="container" />
          <RadiusSample radius="full" />
        </div>
      </div>
    ),
    slots: ["color-sample", "space-sample", "radius-sample"],
  },
  "terminal-card": {
    render: () => (
      <TerminalCard
        caption="컴포넌트 검사"
        lines={[
          { kind: "command", text: "npm run check" },
          { kind: "output", text: "Checking components…" },
          { kind: "result", text: "✓ Ready" },
        ]}
      />
    ),
    texts: ["컴포넌트 검사"],
    ordered: ["npm run check", "Checking components…", "✓ Ready"],
  },
  // Freya 테스트 러너는 운영체제의 클립보드를 사용한다. 복사 버튼은 명칭과 키보드 진입을 검사한다.
  "install-snippet": {
    render: () => <InstallSnippet command="npm install --save-dev typescript" />,
    texts: ["npm install --save-dev typescript", "명령 복사"],
    roles: ["button"],
    steps: [{ key: "Tab", states: [{ slot: "#button", key: "focused", value: true }] }],
  },
  "code-viewer": {
    geometry: ["code-viewer", "badge", "separator"],
    render: () => (
      <CodeViewer
        filename="summary.sql"
        language="sql"
        highlight={[2]}
        code={"SELECT category, count(*) AS total\nFROM documents\nWHERE archived = false\nGROUP BY category;"}
      />
    ),
    texts: ["summary.sql", "SQL", "summary.sql 복사", "SELECT", "documents", "archived", "category"],
    slots: ["code-viewer", "badge"],
    roles: ["button", "group"],
    steps: [
      { key: "Tab", states: [{ slot: "#button", key: "focused", value: true }] },
      { key: "Tab", texts: ["summary.sql 코드"], states: [{ slot: "#group", key: "focused", value: true }] },
    ],
  },
  "chat-message": {
    render: Chat,
    texts: [
      "최근 문서를 찾아 주세요.",
      "도우미",
      "문서 목록을 읽어도 될까요?",
      "find_documents",
      "승인 대기",
      '"limit": 10',
      "거절",
    ],
    slots: [
      "chat-message-list",
      "chat-message",
      "chat-message-head",
      "chat-message-body",
      "chat-tool-call",
      "chat-tool-actions",
    ],
    steps: [
      {
        click: "@button",
        texts: ["승인됨", "목록 읽기를 허용했습니다."],
        absent: ["거절"],
        missing: ["chat-tool-actions"],
      },
    ],
  },
  table: {
    render: () => (
      <Table className="table-fixed">
        <TableCaption>항목별 현황</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-1/2">항목</TableHead>
            <TableHead>상태</TableHead>
            <TableHead className="text-right">수량</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableHead scope="row">{r.name}</TableHead>
              <TableCell>{r.status}</TableCell>
              <TableCell className="text-right tabular-nums">{r.count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableHead scope="row">전체</TableHead>
            <TableCell />
            <TableCell className="text-right tabular-nums">169</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    ),
    texts: [...tableTexts, "전체", "169"],
    slots: [...tableSlots, "table-footer"],
  },
  "data-table": {
    render: () => <DataTable {...data} caption="항목별 현황" />,
    texts: tableTexts,
    slots: tableSlots,
    missing: ["table-footer"],
    absent: ["전체", "169"],
  },
  "data-grid": {
    render: function LinkedGrid() {
      const [selected, setSelected] = useState("b");
      return (
        <div
          onClickCapture={(event) => {
            const link = (event.target as Element).closest("a");
            if (!link) return;
            event.preventDefault();
            setSelected(link.hash.slice(1));
          }}
        >
          <DataGrid {...data} label="항목별 현황" selectedId={selected} rowHref={(r) => "#" + r.id} />
        </div>
      );
    },
    texts: tableTexts,
    roles: gridRoles,
    states: [gridState(1, "selected")],
    steps: [
      { click: "설정", states: [gridState(2, "selected"), gridState(1, "selected", false)] },
      { click: "기본 구성 요소", states: [gridState(0, "selected"), gridState(2, "selected", false)] },
    ],
  },
  "data-grid-selectable": {
    render: () => <SelectableDataGrid {...data} label="항목별 현황" defaultSelectedId="b" />,
    texts: tableTexts,
    roles: gridRoles,
    states: [gridState(1, "selected")],
    steps: [
      { key: "Tab", states: [gridState(1, "focused")] },
      { key: "ArrowDown", states: [gridState(2, "focused"), gridState(1, "selected")] },
      { key: "Enter", states: [gridState(2, "selected"), gridState(1, "selected", false)] },
      { key: "Home", states: [gridState(0, "focused"), gridState(2, "selected")] },
      { key: "Space", states: [gridState(0, "selected"), gridState(2, "selected", false)] },
      { key: "End", states: [gridState(2, "focused"), gridState(0, "selected")] },
      { key: "ArrowUp", states: [gridState(1, "focused")] },
      { click: "자료 목록", states: [gridState(1, "selected"), gridState(0, "selected", false)] },
    ],
  },
  "history-list": {
    render: () => (
      <HistoryList
        label="최근 작업"
        entries={[
          ["15:45", "문서 128개를 추가했습니다."],
          ["14:20", "폴더 이름을 바꿨습니다."],
        ].map(([time, children]) => ({
          id: time,
          dateTime: "2026-01-01T" + time + ":00+09:00",
          displayTime: time,
          actor: "작성자",
          children,
        }))}
      />
    ),
    texts: ["최근 작업", "작성자"],
    ordered: ["15:45", "문서 128개를 추가했습니다.", "14:20", "폴더 이름을 바꿨습니다."],
  },
  "definition-list": {
    render: () => (
      <DefinitionList
        layout="inline"
        items={[
          { term: "대상", description: "기본 구성 요소", aside: "128개" },
          { term: "완료 기준", description: "확인 필요", missing: true },
        ]}
      />
    ),
    texts: ["대상", "기본 구성 요소", "128개", "완료 기준", "확인 필요"],
  },
  "bullet-list": {
    geometry: ["bullet-list"],
    render: () => (
      <BulletList
        aria-label="확인 목록"
        items={[
          "저장할 위치를 확인합니다.",
          "이름이 같은 항목을 구분합니다.",
          "완료 후 목록에서 결과를 확인합니다.",
        ].map((id) => ({ id, content: <span className="text-base text-charcoal">{id}</span> }))}
      />
    ),
    slots: ["bullet-list"],
    texts: ["확인 목록"],
    ordered: [
      "저장할 위치를 확인합니다.",
      "이름이 같은 항목을 구분합니다.",
      "완료 후 목록에서 결과를 확인합니다.",
    ],
  },
  "graph-view": {
    render: Graph,
    height: 640,
    apart: [{ left: "문서, 테이블", right: "자료, 테이블", gap: 151, maxGap: 154 }],
    texts: [
      "문서 관계 보기 방식",
      "테이블",
      "문서",
      "자료",
      "태그",
      "미확인",
      "확대",
      "축소",
      "처음 위치로",
      "목록",
      "굵은 선 = 강조 경로 · 점선 = 미확인",
    ],
    slots: ["graph-view", "tabs-list", "tabs-trigger", "tabs-content"],
    roles: ["tablist", "tab", "tabpanel"],
    states: [
      { slot: "#button", key: "pressed", index: 1, value: true },
      { slot: "#tab", key: "selected", value: true },
    ],
    steps: [
      ...["확대", "축소", "확대", "처음 위치로"].map((click) => ({
        click,
        states: [{ slot: "#button", key: "pressed" as const, index: 1, value: true }],
        apart: [
          {
            left: "문서, 테이블",
            right: "자료, 테이블",
            ...(click === "확대" ? { gap: 181, maxGap: 185 } : { gap: 151, maxGap: 154 }),
          },
        ],
      })),
      {
        click: "태그, 테이블",
        states: [
          { slot: "#button", key: "pressed", index: 2, value: true },
          { slot: "#button", key: "pressed", index: 1, value: false },
        ],
      },
      {
        click: "목록",
        ordered: [
          "노드",
          "유형",
          "상태",
          "경로",
          "문서",
          "포함",
          "자료",
          "포함",
          "태그",
          "미확인",
          "—",
          "출발",
          "관계",
          "도착",
          "상태",
          "경로",
          "문서",
          "참조",
          "자료",
          "포함",
          "문서",
          "참조",
          "태그",
          "미확인",
          "—",
        ],
        slots: ["table", "table-header", "table-row", "table-cell"],
        states: [
          { slot: "#tab", key: "selected", index: 1, value: true },
          { slot: "#tab", key: "focused", index: 1, value: true },
        ],
        absent: ["처음 위치로"],
      },
      {
        click: "그래프",
        texts: ["처음 위치로"],
        missing: ["table"],
        states: [
          { slot: "#button", key: "pressed", index: 2, value: true },
          { slot: "#tab", key: "focused", index: 0, value: true },
        ],
      },
      {
        key: "ArrowRight",
        states: [
          { slot: "#tab", key: "focused", index: 1, value: true },
          { slot: "#tab", key: "selected", index: 0, value: true },
        ],
      },
      { key: "Enter", slots: ["table"], states: [{ slot: "#tab", key: "selected", index: 1, value: true }] },
    ],
  },
  "audio-waveform": {
    geometry: ["audio-waveform"],
    render: Audio,
    texts: ["음성 메모", "재생 위치", "00:32", "01:40", "녹음 중", "00:18", "01:30"],
    roles: ["group", "slider", "button"],
    slots: [
      "audio-waveform",
      "audio-waveform-bars",
      "audio-waveform-bar",
      "audio-waveform-time",
      "audio-waveform-status",
    ],
    steps: [
      { key: "Tab", states: [{ slot: "#button", key: "focused", value: true }] },
      { key: "Tab", states: [{ slot: "#slider", key: "focused", value: true }] },
      { key: "ArrowRight", texts: ["00:33"], absent: ["00:32"] },
      { key: "PageDown", texts: ["00:23"] },
      { key: "End", texts: ["01:40 / 01:40"] },
      { key: "Home", texts: ["00:00 / 01:40"] },
      { click: "#button", ordered: ["일시정지", "재생 위치"] },
      { click: "#button", ordered: ["재생", "재생 위치"] },
      { click: "녹음 일시정지", texts: ["녹음 일시정지됨", "녹음 계속"], absent: ["녹음 중"] },
      { click: "녹음 계속", texts: ["녹음 중"], absent: ["녹음 일시정지됨"] },
    ],
  },
  figure: {
    render: () => (
      <Figure
        src={figureUrl}
        alt="프로젝트에서 작업까지의 진행 단계와 검토 과정"
        caption="그림 1. 프로젝트의 구성과 승인 단계"
        width={640}
        height={360}
      />
    ),
    slots: [{ web: "card", native: "figure" }],
    texts: ["프로젝트에서 작업까지의 진행 단계와 검토 과정", "그림 1. 프로젝트의 구성과 승인 단계"],
  },
  masonry: {
    geometry: ["masonry", "masonry-item", "card", "card-header"],
    render: () => (
      <Masonry>
        {[
          ["자료실", "문서 128개"],
          ["작업 중", "편집한 문서가 여기에 표시됩니다."],
          ["최근 항목", "지난 일주일"],
        ].map(([title, description]) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </Masonry>
    ),
    width: 832,
    slots: ["masonry", "masonry-item", "card", "card-header", "card-title", "card-description"],
    texts: ["자료실", "문서 128개", "작업 중", "편집한 문서가 여기에 표시됩니다.", "최근 항목", "지난 일주일"],
  },
  progress: {
    geometry: ["progress", "progress-track", "progress-indicator", "progress-steps"],
    render: function ProgressDemo() {
      const [current, setCurrent] = useState(1);
      return (
        <div className="flex flex-col gap-4">
          <Progress value={40}>
            <div className="flex w-full items-center justify-between gap-3">
              <ProgressLabel>내려받기 진행률</ProgressLabel>
              <ProgressValue />
            </div>
          </Progress>
          <ProgressSteps steps={3} current={current}>
            {current} / 3 단계
          </ProgressSteps>
          <Button
            className="self-start"
            size="sm"
            disabled={current === 3}
            onClick={() => setCurrent(current + 1)}
          >
            다음 단계로
          </Button>
        </div>
      );
    },
    texts: ["내려받기 진행률", "40%", "1 / 3 단계", "3단계 중 1단계", "다음 단계로"],
    slots: [
      "progress",
      "progress-track",
      "progress-indicator",
      "progress-label",
      "progress-value",
      "progress-steps",
      "progress-steps-track",
      "progress-steps-bar",
    ],
    steps: [
      {
        click: "다음 단계로",
        texts: ["2 / 3 단계", "3단계 중 2단계"],
        states: [{ slot: "button", key: "disabled", value: false }],
      },
      {
        click: "다음 단계로",
        texts: ["3 / 3 단계", "3단계 중 3단계"],
        states: [{ slot: "button", key: "disabled", value: true }],
      },
    ],
  },
  "gap-checklist": {
    render: () => (
      <GapChecklist
        summary="3개 중 2개 해결"
        items={phases.map((id, i) => ({
          id,
          label: id,
          hint: i < 2 ? "완료" : "승인 대기",
          resolved: i < 2,
        }))}
      />
    ),
    texts: ["3개 중 2개 해결", "완료", "승인 대기"],
    ordered: phases,
  },
  "order-list": {
    render: Ordering,
    ordered: phases,
    texts: ["1번째 항목을 위로", "3번째 항목을 아래로"],
    states: [
      { slot: "button", key: "disabled", value: true },
      { slot: "button", key: "disabled", index: 5, value: true },
    ],
    steps: [
      { click: "1번째 항목을 아래로", ordered: ["내용 확인", "자료 준비", "배포"] },
      { click: "3번째 항목을 위로", ordered: ["내용 확인", "배포", "자료 준비"] },
      { click: "2번째 항목을 위로", ordered: ["배포", "내용 확인", "자료 준비"] },
    ],
  },
  "flow-steps": {
    render: Flow,
    texts: ["작업 흐름", "128건", "45건", "12건"],
    ordered: phases,
    roles: ["link"],
    states: [{ slot: "#link", key: "current", index: 1, value: true }],
    steps: [
      {
        click: "배포",
        states: [
          { slot: "#link", key: "current", index: 2, value: true },
          { slot: "#link", key: "current", index: 1, value: false },
        ],
      },
      {
        click: "자료 준비",
        states: [
          { slot: "#link", key: "current", index: 0, value: true },
          { slot: "#link", key: "current", index: 2, value: false },
        ],
      },
    ],
  },
  "stage-flow": {
    render: () => (
      <StageFlow
        label="문서 검토"
        stages={[
          { id: "자료 준비", overline: "단계 1", title: "자료 준비", statuses: [{ label: "완료", tone: "ok" }] },
          {
            id: "내용 확인",
            overline: "단계 2",
            title: "내용 확인",
            highlighted: true,
            statuses: [{ label: "진행 중", tone: "info" }],
          },
        ]}
      />
    ),
    texts: ["문서 검토", "단계 1", "자료 준비", "완료", "단계 2", "내용 확인", "진행 중"],
    slots: ["badge"],
  },
  "numbered-steps": {
    render: () => (
      <NumberedSteps
        steps={phases.map((id, i) => ({
          id,
          title: id,
          dim: i > 1,
          children: (
            <span className="text-base text-charcoal">
              {["원본을 불러옵니다.", "필수 항목을 점검합니다.", "승인된 항목만 배포합니다."][i]}
            </span>
          ),
        }))}
      />
    ),
    ordered: [
      "자료 준비",
      "원본을 불러옵니다.",
      "내용 확인",
      "필수 항목을 점검합니다.",
      "배포",
      "승인된 항목만 배포합니다.",
    ],
  },
  card: {
    geometry: ["card-group", "card", "card-header", "card-content"],
    render: () => (
      <CardGroup>
        <Card>
          <CardHeader>
            <CardTitle>언어</CardTitle>
            <CardDescription>현재 선택한 언어</CardDescription>
            <CardAction>
              <Badge variant="secondary">기본</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>한국어</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>시간대</CardTitle>
            <CardDescription>검색과 표시에 사용</CardDescription>
          </CardHeader>
          <CardContent>서울</CardContent>
        </Card>
      </CardGroup>
    ),
    texts: ["언어", "현재 선택한 언어", "기본", "한국어", "시간대", "검색과 표시에 사용", "서울"],
    slots: [
      "card-group",
      "card",
      "card-header",
      "card-title",
      "card-description",
      "card-action",
      "badge",
      "card-content",
    ],
  },
  "section-panel": {
    render: () => (
      <SectionPanel
        id="general"
        title="일반 설정"
        meta="3개 항목"
        description="개인 환경에 적용됩니다."
        note="언제든지 변경할 수 있습니다."
        actions={<Action label="저장" done="저장됨" />}
      >
        기본 설정은 다음에 열 때도 유지됩니다.
      </SectionPanel>
    ),
    texts: [
      "일반 설정",
      "3개 항목",
      "개인 환경에 적용됩니다.",
      "언제든지 변경할 수 있습니다.",
      "기본 설정은 다음에 열 때도 유지됩니다.",
      "저장",
    ],
    steps: toggle("저장", "저장됨"),
  },
  "page-header": {
    geometry: ["button"],
    render: () => (
      <PageHeader
        eyebrow="HISTORY"
        title="작업 기록"
        description="최근 30일 동안의 변경 내용입니다."
        actions={<Action label="내보내기" done="내보냄" />}
      />
    ),
    texts: ["HISTORY", "작업 기록", "최근 30일 동안의 변경 내용입니다.", "내보내기"],
    steps: toggle("내보내기", "내보냄"),
  },
  "action-footer": {
    geometry: ["action-footer"],
    render: function Footer() {
      const [closed, setClosed] = useState(false);
      return (
        <ActionFooter>
          <Button variant="outline" onClick={() => setClosed(!closed)}>
            취소
          </Button>
          <Action label="저장" done="저장됨" />
          {closed && <span className="text-sm text-charcoal">취소됨</span>}
        </ActionFooter>
      );
    },
    texts: ["취소", "저장"],
    slots: ["action-footer"],
    steps: [...toggle("저장", "저장됨", 1), ...toggle("취소", "취소됨")],
  },
  item: {
    render: function Settings() {
      const [active, setActive] = useState(false);
      return (
        <ItemGroup>
          <Item role="listitem">
            <ItemMedia variant="icon">
              <HardDrive aria-hidden="true" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>저장 공간</ItemTitle>
              <ItemDescription>사용 중인 공간을 확인합니다.</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge variant="secondary">128 MB</Badge>
            </ItemActions>
          </Item>
          <ItemSeparator />
          <div role="listitem">
            <ItemButton onClick={() => setActive(!active)}>
              {active ? "자동 저장 켜짐" : "자동 저장 꺼짐"}
            </ItemButton>
          </div>
        </ItemGroup>
      );
    },
    texts: ["저장 공간", "사용 중인 공간을 확인합니다.", "128 MB", "자동 저장 꺼짐"],
    slots: [
      "item-group",
      "item",
      "item-media",
      "item-content",
      "item-title",
      "item-description",
      "item-actions",
      "item-separator",
    ],
    roles: ["list", "listitem", "button"],
    steps: [
      { click: "자동 저장 꺼짐", texts: ["자동 저장 켜짐"], absent: ["자동 저장 꺼짐"] },
      { click: "자동 저장 켜짐", texts: ["자동 저장 꺼짐"], absent: ["자동 저장 켜짐"] },
    ],
  },
  alert: {
    geometry: ["alert", "alert-action", "button"],
    render: () => (
      <Alert variant="destructive">
        <Info aria-hidden="true" />
        <AlertTitle>파일을 저장할 수 없습니다.</AlertTitle>
        <AlertDescription>저장할 공간을 확인하세요.</AlertDescription>
        <AlertAction>
          <Action label="다시 시도" done="저장됨" />
        </AlertAction>
      </Alert>
    ),
    texts: ["파일을 저장할 수 없습니다.", "저장할 공간을 확인하세요.", "다시 시도"],
    slots: ["alert", "alert-title", "alert-description", "alert-action"],
    roles: ["alert"],
    steps: toggle("다시 시도", "저장됨"),
  },
  "result-callout": {
    geometry: ["alert"],
    render: () => (
      <ResultCallout title="저장 완료" tone="ok">
        변경 사항 3건을 반영했습니다.
      </ResultCallout>
    ),
    texts: ["저장 완료", "변경 사항 3건을 반영했습니다."],
    slots: ["alert"],
  },
  "promo-banner": {
    render: function Notice() {
      const [closed, setClosed] = useState(false);
      return closed ? (
        <Button onClick={() => setClosed(false)}>다시 보기</Button>
      ) : (
        <PromoBanner
          kind="notice"
          title="새 기능을 확인해 보세요"
          description="최근 작업을 한눈에 볼 수 있습니다."
          action={<Action label="확인" done="확인함" />}
          onClose={() => setClosed(true)}
        />
      );
    },
    texts: ["안내", "새 기능을 확인해 보세요", "최근 작업을 한눈에 볼 수 있습니다.", "닫기"],
    slots: ["promo-banner", "promo-banner-main", "promo-banner-description", "promo-banner-action"],
    steps: [
      ...toggle("확인", "확인함"),
      { click: "닫기", texts: ["다시 보기"], missing: ["promo-banner"] },
      { click: "다시 보기", texts: ["새 기능을 확인해 보세요"], slots: ["promo-banner"], absent: ["다시 보기"] },
    ],
  },
  empty: {
    geometry: ["empty", "empty-description", "button"],
    render: () => (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Sparkle aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>새로운 작업</EmptyTitle>
          <EmptyDescription>첫 작업을 추가해 보세요.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Action label="작업 추가" done="추가됨" />
        </EmptyContent>
      </Empty>
    ),
    texts: ["새로운 작업", "첫 작업을 추가해 보세요.", "작업 추가"],
    slots: [
      "empty",
      "empty-header",
      { web: "empty-icon", native: "empty-media" },
      "empty-title",
      "empty-description",
      "empty-content",
    ],
    steps: toggle("작업 추가", "추가됨"),
  },
  "empty-state": {
    render: () => (
      <EmptyState
        title="검색 결과가 없습니다."
        description="다른 단어로 검색하거나 필터를 지워 보세요."
        action={<Action label="필터 지우기" done="필터 없음" />}
      />
    ),
    texts: ["검색 결과가 없습니다.", "다른 단어로 검색하거나 필터를 지워 보세요.", "필터 지우기"],
    slots: ["empty"],
    steps: toggle("필터 지우기", "필터 없음"),
  },
  "cta-strip": {
    render: () => (
      <CtaStripDark
        id="start"
        title="첫 번째 작업을 시작해 보세요."
        action={<Action label="시작하기" done="시작됨" />}
      />
    ),
    texts: ["첫 번째 작업을 시작해 보세요.", "시작하기"],
    steps: toggle("시작하기", "시작됨"),
  },
  "pricing-card": {
    geometry: ["button"],
    render: () => (
      <PricingCard
        id="personal"
        name="개인"
        price="무료"
        period="매월"
        tagline="개인 작업을 위한 기본 도구"
        features={["문서 100개", "버전 기록 30일"]}
        action={<Action label="선택" done="선택됨" />}
      />
    ),
    texts: ["개인", "무료", "매월", "개인 작업을 위한 기본 도구", "문서 100개", "버전 기록 30일", "선택"],
    steps: toggle("선택", "선택됨"),
  },
  "quote-block": {
    render: () => <QuoteBlock source="화면 구성 원칙">같은 단계의 정보는 같은 위치에서 시작합니다.</QuoteBlock>,
    ordered: ["같은 단계의 정보는 같은 위치에서 시작합니다.", "화면 구성 원칙"],
  },
};

// Freya 갤러리와 같은 본문 폭에서 그리드·카드·진행률 등의 반응형 레이아웃을 검사한다.
export const cases: Record<string, Example> = Object.fromEntries(
  Object.entries(examples).map(([id, { render: Sample, ...spec }]) => [
    id,
    {
      ...spec,
      render: () => (
        <div className="w-full">
          <Sample />
        </div>
      ),
    },
  ]),
);
