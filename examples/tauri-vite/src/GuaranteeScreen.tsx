import { Activity, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { SearchQuery, findNext, openSearchPanel, search, setSearchQuery } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import { HistoryIcon, PaperclipIcon, SquarePenIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AppShell } from "@/components/ui/app-shell";
import { Badge } from "@/components/ui/badge";
import { BulletList } from "@/components/ui/bullet-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChatComposer,
  type ChatComposerAttachment,
  type ChatComposerStatus,
} from "@/components/ui/chat-composer";
import {
  ChatMessage,
  ChatMessageList,
  ChatToolCall,
  type ChatMessageStatus,
  type ChatToolDecision,
  type ChatToolState,
} from "@/components/ui/chat-message";
import { Checkbox } from "@/components/ui/checkbox";
import { ChoiceCard, ChoiceCardLink } from "@/components/ui/choice-card";
import { CodeViewer, CodeViewerSkeleton, type CodeLanguage } from "@/components/ui/code-viewer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { CountBadge } from "@/components/ui/count-badge";
import { DefinitionList } from "@/components/ui/definition-list";
import { Density } from "@/components/ui/density";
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
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { FormField } from "@/components/ui/form-field";
import { GoogleSignInButton } from "@/components/ui/google-sign-in-button";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { InstallSnippet } from "@/components/ui/install-snippet";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Label } from "@/components/ui/label";
import { MarkdownBody } from "@/components/ui/markdown-body";
import { MarkdownEditorSurface, markdownEditorTheme } from "@/components/ui/markdown-editor";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Progress, ProgressLabel, ProgressSteps, ProgressValue } from "@/components/ui/progress";
import { PromoBanner } from "@/components/ui/promo-banner";
import { RadioCard } from "@/components/ui/radio-card";
import { RadioList } from "@/components/ui/radio-list";
import { ResultCallout } from "@/components/ui/result-callout";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SecretInput, type SecretInputHandle } from "@/components/ui/secret-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { SideNav } from "@/components/ui/side-nav";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { SidePanel } from "@/components/ui/side-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ThemeScope } from "@/components/ui/theme-scope";
import { ThumbnailButton } from "@/components/ui/thumbnail-button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AudioWaveform, AudioWaveformRecording } from "@/components/ui/audio-waveform";
import { TreeView, type TreeViewNode } from "@/components/ui/tree-view";
import { WindowTitlebar } from "@/components/ui/window-titlebar";

/**
 * 보증 목록 화면 — STATIC_TARGETS 중 #23 의 스물일곱과 #19 의 chat-message, #20 의 chat-composer, #22 의 secret-input, #21 의 google-sign-in-button,
 * #26 의 열(bullet-list · empty · input-group · density · sheet · sidebar · choice-card · count-badge · field · result-callout),
 * #25 의 side-panel(떠 있는 변형 — 상단 띠가 없는 셸), #24 의 theme-scope(어두운 테마 범위),
 * #27 의 thumbnail-button(그림을 눌러 고르는 썸네일), #29 의 window-titlebar(데스크톱 창 상단 띠),
 * #40 의 radio-list(한 상자 안에서 하나를 고르는 행 목록), #41 의 progress(진행 막대와 단계 막대),
 * #52 의 promo-banner(안내 · 광고 띠), #66 의 markdown-body(대화 본문의 마크다운), #102 의 tree-view(펼칠 때 읽는 트리),
 * #104 의 markdown-editor(마크다운 편집기 표면),
 * #103 의 tabs · combobox · command · code-viewer(상세 화면의 탭 · 고르기 · 코드 보기),
 * #85 로 캔버스 예제에서 옮긴 side-nav · app-shell 을 한 번씩 그린다.
 * 구역마다 data-target 이 레지스트리 이름과 같다. e2e/guarantee.spec.ts 가 빌드 산출물에서 검사한다.
 * 화면은 조립만 한다 — 배치 · 간격 · 글자 클래스 외의 모양은 컴포넌트가 정한다.
 */

const MODELS = [
  { value: "a", label: "모델 A" },
  { value: "b", label: "모델 B" },
];

function Target({ name, children }: { name: string; children: ReactNode }) {
  const titleId = `target-${name}`;
  return (
    <section data-target={name} aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="font-heading text-lg font-semibold">
        {name}
      </h2>
      {children}
    </section>
  );
}

/** 토큰 추가가 하나씩 붙이는 조각. */
const TOKENS = ["디자인 ", "시스템 ", "저장소", "입니다", "."];
/** 승인 요청 띄우기 뒤 요청이 나타나기까지 — 그동안 입력 칸으로 옮겨 갈 수 있다. */
const REQUEST_DELAY_MS = 800;

type ChatEntry =
  | { kind: "assistant"; id: string; text: string; status: ChatMessageStatus }
  | { kind: "tool"; id: string; name: string; args: string; state: ChatToolState };

function ChatMessageTarget() {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const requests = useRef(0);
  const timers = useRef<number[]>([]);
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [tokenIndex, setTokenIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const [log, setLog] = useState<{ count: number; last: string } | null>(null);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  function updateAssistant(change: (entry: Extract<ChatEntry, { kind: "assistant" }>) => ChatEntry) {
    setEntries((list) => list.map((entry) => (entry.kind === "assistant" ? change(entry) : entry)));
  }

  function startResponse() {
    setTokenIndex(0);
    setEntries((list) =>
      list.some((entry) => entry.kind === "assistant")
        ? list.map((entry) =>
            entry.kind === "assistant" ? { ...entry, text: "", status: "streaming" } : entry,
          )
        : [...list, { kind: "assistant", id: "assistant-1", text: "", status: "streaming" }],
    );
  }

  function addToken() {
    if (tokenIndex >= TOKENS.length) return;
    const token = TOKENS[tokenIndex];
    setTokenIndex(tokenIndex + 1);
    updateAssistant((entry) => ({ ...entry, text: entry.text + token }));
  }

  function requestApproval() {
    requests.current += 1;
    const number = requests.current;
    const tool =
      number === 1
        ? { name: "delete_file", args: '{ "path": "notes/old.md" }' }
        : { name: "send_email", args: '{ "to": "team@example.com" }' };
    const timer = window.setTimeout(() => {
      setEntries((list) => [...list, { kind: "tool", id: `request-${number}`, ...tool, state: "approval" }]);
    }, REQUEST_DELAY_MS);
    timers.current.push(timer);
  }

  function decide(id: string, name: string, decision: ChatToolDecision) {
    setLog((previous) => ({
      count: (previous?.count ?? 0) + 1,
      last: `${name} ${decision === "approve" ? "승인" : "거절"}`,
    }));
    if (decision === "deny") {
      setEntries((list) =>
        list.map((entry) => (entry.id === id && entry.kind === "tool" ? { ...entry, state: "denied" } : entry)),
      );
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={startResponse}>
          응답 시작
        </Button>
        <Button variant="outline" size="sm" onClick={addToken}>
          토큰 추가
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => updateAssistant((entry) => ({ ...entry, status: "complete" }))}
        >
          응답 완료
        </Button>
        <Button variant="outline" size="sm" onClick={requestApproval}>
          승인 요청 띄우기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={locked} onClick={() => setLocked((on) => !on)}>
          입력 잠금
        </Button>
      </div>
      <ChatMessageList label="대화 예시">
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
        {entries.map((entry) =>
          entry.kind === "assistant" ? (
            <ChatMessage key={entry.id} sender="assistant" speaker="어시스턴트" status={entry.status}>
              {entry.text}
            </ChatMessage>
          ) : (
            <ChatToolCall
              key={entry.id}
              name={entry.name}
              args={entry.args}
              state={entry.state}
              returnFocus={inputRef}
              onDecision={(decision) => decide(entry.id, entry.name, decision)}
            />
          ),
        )}
      </ChatMessageList>
      <Textarea ref={inputRef} aria-label="질문 입력" disabled={locked} />
      <p data-testid="chat-decisions" className="text-sm text-charcoal">
        결정: {log ? `${log.last} · ${log.count}회` : "없음"}
      </p>
    </div>
  );
}

type ComposerEntry =
  | { kind: "user"; id: string; text: string }
  | { kind: "assistant"; id: string; status: ChatMessageStatus }
  | { kind: "tool"; id: string; state: ChatToolState };

const COMPOSER_ATTACHMENTS: ChatComposerAttachment[] = [
  { id: "a1", name: "README.md", meta: "2KB" },
  { id: "a2", name: "design.md", meta: "41KB" },
  { id: "a3", name: "capture.png", meta: "310KB" },
];

function ChatComposerTarget() {
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<ChatComposerStatus>("idle");
  const [locked, setLocked] = useState(false);
  const [entries, setEntries] = useState<ComposerEntry[]>([]);
  const [attachments, setAttachments] = useState(COMPOSER_ATTACHMENTS);
  const [added, setAdded] = useState(0);
  const [photos, setPhotos] = useState(0);
  const [requests, setRequests] = useState(0);
  const [log, setLog] = useState({ sent: 0, stopped: 0, removed: 0, last: "없음" });

  function finishStreaming(next: ChatMessageStatus) {
    setEntries((list) =>
      list.map((entry) =>
        entry.kind === "assistant" && entry.status === "streaming" ? { ...entry, status: next } : entry,
      ),
    );
    setStatus("idle");
  }

  function addRequest() {
    const number = requests + 1;
    setRequests(number);
    setEntries((list) => [...list, { kind: "tool", id: `request-${number}`, state: "approval" }]);
  }

  function addAttachment() {
    const number = added + 1;
    setAdded(number);
    setAttachments((list) => [...list, { id: `notes-${number}`, name: `notes-${number}.txt`, meta: "1KB" }]);
  }

  function addPhoto() {
    const number = photos + 1;
    setPhotos(number);
    setAttachments((list) => [
      ...list,
      {
        id: `photo-${number}`,
        name: `photo-${number}.png`,
        meta: "1.2MB",
        mediaDisplay: "tile",
        media: <img src={THUMBNAIL_IMAGE} alt="" />,
      },
    ]);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => finishStreaming("complete")}>
          응답 끝내기
        </Button>
        <Button variant="outline" size="sm" onClick={addRequest}>
          승인 요청 추가
        </Button>
        <Button variant="outline" size="sm" aria-pressed={locked} onClick={() => setLocked((on) => !on)}>
          입력기 잠금
        </Button>
        <Button variant="outline" size="sm" onClick={addPhoto}>
          그림 붙이기
        </Button>
      </div>
      <ChatMessageList label="입력기 예시 대화">
        <ChatMessage key="notice-1" sender="notice" speaker="알림">
          모델 A 로 대화를 시작했습니다
        </ChatMessage>
        {entries.map((entry) => {
          if (entry.kind === "user") {
            return (
              <ChatMessage key={entry.id} sender="user" speaker="나">
                {entry.text}
              </ChatMessage>
            );
          }
          if (entry.kind === "assistant") {
            return (
              <ChatMessage key={entry.id} sender="assistant" speaker="어시스턴트" status={entry.status}>
                {""}
              </ChatMessage>
            );
          }
          return (
            <ChatToolCall
              key={entry.id}
              name="delete_file"
              args='{ "path": "notes/old.md" }'
              state={entry.state}
              returnFocus={composerRef}
              onDecision={(decision) => {
                if (decision !== "deny") return;
                setEntries((list) =>
                  list.map((item) =>
                    item.id === entry.id && item.kind === "tool" ? { ...item, state: "denied" } : item,
                  ),
                );
              }}
            />
          );
        })}
      </ChatMessageList>
      <ChatComposer
        ref={composerRef}
        label="메시지 입력"
        value={value}
        onValueChange={setValue}
        status={status}
        disabled={locked}
        attachments={attachments}
        onRemoveAttachment={(id) => {
          setAttachments((list) => list.filter((item) => item.id !== id));
          setLog((previous) => ({ ...previous, removed: previous.removed + 1 }));
        }}
        actions={
          <Button variant="ghost" size="icon-sm" aria-label="파일 첨부" onClick={addAttachment}>
            <PaperclipIcon aria-hidden="true" />
          </Button>
        }
        onSubmit={(text) => {
          const number = log.sent + 1;
          setEntries((list) => [
            ...list,
            { kind: "user", id: `user-${number}`, text },
            { kind: "assistant", id: `assistant-${number}`, status: "streaming" },
          ]);
          setValue("");
          setAttachments([]);
          setStatus("responding");
          setLog((previous) => ({ ...previous, sent: previous.sent + 1, last: JSON.stringify(text) }));
        }}
        onStop={() => {
          finishStreaming("stopped");
          setLog((previous) => ({ ...previous, stopped: previous.stopped + 1 }));
        }}
      />
      <p className="text-sm text-charcoal">
        보냄 <span data-testid="composer-sent">{log.sent}</span>회 · 중지{" "}
        <span data-testid="composer-stopped">{log.stopped}</span>회 · 첨부 삭제{" "}
        <span data-testid="composer-removed">{log.removed}</span>회 · 마지막{" "}
        <span data-testid="composer-last">{log.last}</span>
      </p>
    </div>
  );
}

/** 예제의 가짜 토큰(16자). 실제 키 꼴이 아니다. */
const EXPECTED_TOKEN = "tok-example-0001";

/** 가짜 연결. 받은 값을 어디에도 두지 않고 맞는지만 본다. */
function connect(value: string) {
  return value === EXPECTED_TOKEN;
}

type SecretResult = "none" | "connected" | "failed";

type GooglePhase = "idle" | "pending" | "signed-in" | "failed";

/** Google 로그인 버튼 — 타이머 없이 조작 줄의 버튼이 처리 중을 끝낸다. 실제 로그인은 하지 않는다. */
function GoogleSignInTarget() {
  const [attempts, setAttempts] = useState(0);
  const [phase, setPhase] = useState<GooglePhase>("idle");
  const [locked, setLocked] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <GoogleSignInButton
          loading={phase === "pending"}
          disabled={locked}
          onClick={() => {
            setAttempts((n) => n + 1);
            setPhase("pending");
          }}
        />
        <Button variant="outline" size="lg">
          이메일로 로그인
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setPhase("signed-in")}>
          로그인 완료 처리
        </Button>
        <Button variant="outline" size="sm" onClick={() => setPhase("failed")}>
          로그인 실패 처리
        </Button>
        <Button variant="outline" size="sm" aria-pressed={locked} onClick={() => setLocked((on) => !on)}>
          Google 버튼 잠금
        </Button>
      </div>
      <p className="text-sm text-charcoal">
        시도 <span data-testid="google-attempts">{attempts}</span>회 · 상태{" "}
        <span data-testid="google-phase">{phase}</span>
      </p>
      <div className="w-80">
        <GoogleSignInButton action="continue" className="w-full" />
      </div>
    </div>
  );
}

function SecretInputTarget() {
  const ref = useRef<SecretInputHandle>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [filled, setFilled] = useState(false);
  const [locked, setLocked] = useState(false);
  // 받은 값은 상태에 넣지 않는다 — 읽은 횟수 · 길이 · 결과만 기록한다.
  const [log, setLog] = useState<{ reads: number; length: number | null; result: SecretResult }>({
    reads: 0,
    length: null,
    result: "none",
  });

  function record(length: number, result?: SecretResult) {
    setLog((previous) => ({
      reads: previous.reads + 1,
      length,
      result: result ?? previous.result,
    }));
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const value = ref.current?.take() ?? "";
          if (connect(value)) {
            record(value.length, "connected");
            return;
          }
          record(value.length, "failed");
          setError("토큰이 맞지 않습니다. 다시 붙여넣어 주세요.");
          ref.current?.focus();
        }}
      >
        <SecretInput
          ref={ref}
          label="접속 토큰"
          error={error}
          disabled={locked}
          onFilledChange={(next) => {
            setFilled(next);
            if (next) setError(undefined);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!filled}>
            토큰 제출
          </Button>
          <Button type="button" variant="outline" onClick={() => ref.current?.clear()}>
            입력 취소
          </Button>
          <Button type="button" variant="outline" onClick={() => record(ref.current?.take().length ?? 0)}>
            다시 읽기
          </Button>
          <Button type="button" variant="outline" aria-pressed={locked} onClick={() => setLocked((on) => !on)}>
            입력 잠금
          </Button>
        </div>
      </form>
      <p className="text-sm text-charcoal">
        읽음 <span data-testid="secret-reads">{log.reads}</span>회 · 마지막 길이{" "}
        <span data-testid="secret-length">{log.length === null ? "없음" : log.length}</span> · 결과{" "}
        <span data-testid="secret-result">{log.result}</span> · 채움{" "}
        <span data-testid="secret-filled">{filled ? "예" : "아니오"}</span>
      </p>
      <div>
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>대화상자에서 넣기</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>토큰 넣기</DialogTitle>
              <DialogDescription>붙여넣은 뒤 닫아 보세요.</DialogDescription>
            </DialogHeader>
            <SecretInput label="대화상자 토큰" />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

const USAGE_TERMS = [
  { id: "account", content: "구독 계정으로만 연결합니다" },
  { id: "billing", content: "사용량은 제공사가 과금합니다" },
];

function InputGroupTarget() {
  const [sent, setSent] = useState(0);
  return (
    <div className="flex flex-col gap-2">
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>질문</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput aria-label="묶음 질문 입력" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton onClick={() => setSent((count) => count + 1)}>묶음 보내기</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <p className="text-sm">보냄 {sent}회</p>
    </div>
  );
}

function ChoiceCardTarget() {
  const [mode, setMode] = useState<"subscription" | "key">("subscription");
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="연결 종류" className="flex flex-col gap-2">
        <ChoiceCard
          mode="radio"
          title="구독"
          description="구독 계정으로 연결"
          selected={mode === "subscription"}
          onClick={() => setMode("subscription")}
        />
        <ChoiceCard
          mode="radio"
          title="API 키"
          description="키를 붙여 넣어 연결"
          selected={mode === "key"}
          onClick={() => setMode("key")}
        />
      </div>
      <ChoiceCardLink
        href="#target-count-badge"
        title="개수 표시로 가기"
        description="주소가 바뀌는 선택지"
        prefetch="auto"
      />
    </div>
  );
}

/** #27 — next/image 없이 <img> 와 <video> 를 넣은 썸네일. */
const THUMBNAIL_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'%3E%3Crect width='160' height='90' fill='gray'/%3E%3C/svg%3E";

function ThumbnailButtonTarget() {
  const [picked, setPicked] = useState("01");
  const [added, setAdded] = useState(0);
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="장면 고르기" className="grid grid-cols-3 gap-3">
        <ThumbnailButton
          label="장면 01, 등대"
          badge="01"
          caption="등대"
          selected={picked === "01"}
          onClick={() => setPicked("01")}
          media={<img src={THUMBNAIL_IMAGE} alt="" />}
        />
        <ThumbnailButton
          label="장면 02, 바다"
          badge="02"
          caption="바다"
          selected={picked === "02"}
          onClick={() => setPicked("02")}
          media={<img src={THUMBNAIL_IMAGE} alt="" />}
        />
        <ThumbnailButton
          label="영상 추가, 15초"
          badge="0:15"
          caption="영상"
          onClick={() => setAdded((count) => count + 1)}
          media={<video src="/sample-clip.webm" muted playsInline preload="metadata" />}
        />
      </div>
      <p className="text-sm">영상 추가 {added}회</p>
    </div>
  );
}

function WindowTitlebarTarget() {
  const [created, setCreated] = useState(0);
  return (
    <Density value="compact">
      <div className="flex flex-col gap-2">
        <WindowTitlebar data-probe="inset">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="띠에서 새 문서"
            onClick={() => setCreated((count) => count + 1)}
          >
            <SquarePenIcon aria-hidden="true" />
          </Button>
          <span className="min-w-0 truncate">문서 제목</span>
        </WindowTitlebar>
        <WindowTitlebar controlsInset={false} data-probe="plain">
          <span className="min-w-0 truncate">브라우저에서 연 화면</span>
        </WindowTitlebar>
        <p className="text-sm">띠에서 새 문서 {created}회</p>
      </div>
    </Density>
  );
}

const RUN_AT_OPTIONS = [
  { value: "device", title: "이 기기", description: "파일이 기기 밖으로 나가지 않습니다" },
  { value: "cloud", title: "원격 서버", description: "기기를 꺼도 이어서 실행합니다" },
  {
    value: "team",
    title: "팀 서버",
    description: "팀이 함께 쓰는 서버에서 실행합니다",
    disabled: true,
    disabledReason: "관리자만 고를 수 있습니다",
  },
];

function RadioListTarget() {
  const [value, setValue] = useState("device");
  return (
    <div className="flex flex-col gap-2">
      <RadioList
        legend="실행 위치"
        name="run-at"
        options={RUN_AT_OPTIONS}
        value={value}
        onValueChange={setValue}
      />
      <p className="text-sm">고른 값: {value}</p>
    </div>
  );
}

function ProgressTarget() {
  const [step, setStep] = useState(1);
  return (
    <div className="flex flex-col gap-4">
      <Progress value={40}>
        <ProgressLabel>내려받기 진행률</ProgressLabel>
        <ProgressValue />
      </Progress>
      <div className="flex items-center gap-3">
        <ProgressSteps steps={3} current={step}>
          {step} / 3 단계
        </ProgressSteps>
        <Button variant="outline" onClick={() => setStep(Math.min(step + 1, 3))}>
          다음 단계로
        </Button>
      </div>
    </div>
  );
}

function PromoBannerTarget() {
  const [arrived, setArrived] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <PromoBanner
        kind="ad"
        reserve
        title={arrived ? "팀 요금제 첫 달 무료" : undefined}
        description="이번 달 말까지 바꾸면 첫 달 요금을 받지 않습니다."
        media={<img src={THUMBNAIL_IMAGE} alt="" />}
        action={<Button size="sm" variant="outline">자세히 보기</Button>}
        onClose={() => setArrived(false)}
      />
      <p className="text-sm">띠 아래의 글</p>
      <Button variant="outline" className="self-start" onClick={() => setArrived(true)}>
        내용 도착
      </Button>
    </div>
  );
}

const TREE_ROOTS = ["main"];

/** #102 — 펼치면 테이블 셋을 읽고, 더 보기로 둘을 더 읽는다. */
function TreeViewTarget() {
  const [nodes, setNodes] = useState<ReadonlyMap<string, TreeViewNode>>(
    new Map([["main", { label: "운영 창고", hasChildren: true }]]),
  );
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [loads, setLoads] = useState(0);

  function answer(names: string[], status: TreeViewNode["status"]) {
    setLoads((count) => count + 1);
    setNodes((current) => new Map(current).set("main", { ...current.get("main")!, status: "loading" }));
    window.setTimeout(() => {
      setNodes((current) => {
        const main = current.get("main")!;
        const next = new Map(current);
        for (const name of names) next.set(name, { label: name });
        return next.set("main", { ...main, status, children: [...(main.children ?? []), ...names] });
      });
    }, 100);
  }

  return (
    <div className="flex max-w-96 flex-col gap-3">
      <TreeView
        label="창고"
        className="h-60"
        nodes={nodes}
        rootIds={TREE_ROOTS}
        expanded={expanded}
        onExpandedChange={setExpanded}
        selected={selected}
        onSelect={setSelected}
        onLoadChildren={() => answer(["orders", "customers", "refunds"], "partial")}
        onLoadMore={() => answer(["stock", "events"], "idle")}
      />
      <p className="text-sm">
        읽기 <span data-testid="tree-loads">{loads}</span>회 · 고른 것 <span data-testid="tree-value">{selected ?? ""}</span>
      </p>
    </div>
  );
}

const MEMO_PEAKS = Array.from({ length: 64 }, (_, index) => (index % 16) * 6);

/** #130 — 앱이 최근 세기와 경과 시간을 넘기는 녹음 줄. */
function AudioWaveformRecordingTarget() {
  const [paused, setPaused] = useState(false);
  return (
    <div className="max-w-md">
      <AudioWaveformRecording
        label="음성 녹음"
        peaks={MEMO_PEAKS}
        elapsed={16}
        limit={5400}
        paused={paused}
        onPausedChange={setPaused}
      />
    </div>
  );
}

/** #125 — 소리 없이 재생 여부와 위치만 갖는다. */
function AudioWaveformTarget() {
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(10);
  const [removed, setRemoved] = useState(false);
  if (removed) return <p className="text-sm">뺀 메모</p>;
  return (
    <div className="max-w-md">
      <AudioWaveform
        label="음성 메모"
        peaks={MEMO_PEAKS}
        playing={playing}
        onPlayingChange={setPlaying}
        currentTime={time}
        duration={60}
        onSeek={setTime}
        onRemove={() => setRemoved(true)}
      />
    </div>
  );
}

/** 붙일 때마다 만들면 스타일 규칙이 쌓인다. 밖에서 한 번만 만든다. */
const editorTheme = EditorView.theme(markdownEditorTheme);

/** #104 — 틀과 테마만 디자인 시스템의 것이다. 엔진과 문법 클래스는 화면(쓰는 쪽)이 붙인다. */
function MarkdownEditorTarget() {
  const surface = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!surface.current) return;
    const view = new EditorView({
      parent: surface.current,
      state: EditorState.create({
        doc: "[참조] 를 보고\n토큰을 고친다",
        extensions: [
          editorTheme,
          EditorView.contentAttributes.of({ "aria-label": "마크다운 원문", tabindex: "0" }),
          EditorView.decorations.of(Decoration.set([Decoration.mark({ class: "cm-md-label" }).range(0, 4)])),
          search({ createPanel: () => ({ dom: document.createElement("div") }) }),
        ],
      }),
    });
    openSearchPanel(view);
    view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: "토큰" })) });
    findNext(view);
    return () => view.destroy();
  }, []);
  return (
    <div className="h-40">
      <MarkdownEditorSurface ref={surface} />
    </div>
  );
}

/** #103 — 상세 화면의 구획 넷. */
function TabsTarget() {
  return (
    <Tabs defaultValue="definition">
      <TabsList variant="line" aria-label="용어 상세">
        <TabsTrigger value="definition">정의</TabsTrigger>
        <TabsTrigger value="fields">필드</TabsTrigger>
        <TabsTrigger value="metrics">메트릭</TabsTrigger>
        <TabsTrigger value="source">원본</TabsTrigger>
      </TabsList>
      <TabsContent value="definition">주문 한 건의 결제 금액 합계다.</TabsContent>
      <TabsContent value="fields">order_id · amount · paid_at</TabsContent>
      <TabsContent value="metrics">월 매출 · 평균 주문 금액</TabsContent>
      <TabsContent value="source">warehouse.orders</TabsContent>
    </Tabs>
  );
}

/** #103 — 이천 개 가운데 하나를 고른다. limit 으로 그리는 수를 쉰 개로 줄인다. */
const COLUMNS = Array.from({ length: 2000 }, (_, index) => `column_${String(index + 1).padStart(4, "0")}`);

function ComboboxTarget() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <Combobox items={COLUMNS} limit={50} value={value} onValueChange={setValue}>
        <ComboboxInput aria-label="컬럼 검색" placeholder="컬럼 검색…" showClear className="w-72" />
        <ComboboxContent>
          <ComboboxEmpty>일치하는 컬럼이 없습니다.</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <p className="text-sm">
        고른 컬럼 <span data-testid="combobox-value">{value ?? ""}</span>
      </p>
    </div>
  );
}

const TERMS = ["매출", "주문", "고객", "환불", "재고"];

function CommandTarget() {
  const [picked, setPicked] = useState("");
  return (
    <div className="flex flex-col gap-3">
      <Card size="sm" className="w-full max-w-96 gap-0 overflow-hidden py-0">
        <Command>
          <CommandInput aria-label="용어 검색" placeholder="용어 검색…" />
          <CommandList>
            <CommandEmpty>결과가 없습니다.</CommandEmpty>
            <CommandGroup heading="용어">
              {TERMS.map((term) => (
                <CommandItem key={term} value={term} onSelect={setPicked}>
                  {term}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </Card>
      <p className="text-sm">
        고른 용어 <span data-testid="command-value">{picked}</span>
      </p>
    </div>
  );
}

const CODE_SAMPLES: { language: CodeLanguage; label: string; filename: string; code: string }[] = [
  {
    language: "sql",
    label: "SQL",
    filename: "revenue.sql",
    code: "-- 월 매출\nSELECT SUM(amount) AS revenue\nFROM orders\nWHERE paid_at >= DATE '2026-12-01';",
  },
  {
    language: "yaml",
    label: "YAML",
    filename: "revenue.yaml",
    code: '# 메트릭 정의\nname: revenue\nexpr: "SUM(amount)"\nfilters:\n  - paid: true',
  },
  {
    language: "turtle",
    label: "Turtle",
    filename: "revenue.ttl",
    code: '@prefix ex: <http://example.com/> .\nex:Revenue a ex:Metric ;\n  ex:label "매출"@ko .',
  },
];

/** #103 — SQL · YAML · Turtle 원문. 문법은 고른 언어만 그때 불러온다. */
function CodeViewerTarget() {
  const [index, setIndex] = useState(0);
  const sample = CODE_SAMPLES[index];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {CODE_SAMPLES.map((item, i) => (
          <Button key={item.language} size="sm" variant="outline" aria-pressed={i === index} onClick={() => setIndex(i)}>
            {item.label}
          </Button>
        ))}
      </div>
      <Suspense fallback={<CodeViewerSkeleton filename={sample.filename} lines={4} />}>
        <CodeViewer
          id="guarantee-code"
          code={sample.code}
          language={sample.language}
          filename={sample.filename}
          highlight={[2]}
        />
      </Suspense>
    </div>
  );
}

const MARKDOWN = `## 요약

**필요한 것만** 받는다. 자세한 내용은 [문서](https://example.com/docs)를 본다.

| 항목 | 값 |
| --- | ---: |
| 간격 | 4 |

\`\`\`ts
const ready = true;
\`\`\`

<b>HTML</b> 은 글자로 보인다.`;

/** #66 — 모델이 쓴 마크다운. 처음에는 비어 있고, 글을 아홉 글자씩 늘려 받는 중의 모습을 본다. */
function MarkdownBodyTarget() {
  const [length, setLength] = useState(0);
  const [clicked, setClicked] = useState("");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setLength(0)}>
          처음부터
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setLength((value) => Math.min(MARKDOWN.length, value + 9))}
        >
          아홉 글자 더
        </Button>
        <Button size="sm" variant="outline" onClick={() => setLength(MARKDOWN.length)}>
          끝까지
        </Button>
      </div>
      <MarkdownBody
        text={MARKDOWN.slice(0, length)}
        streaming={length < MARKDOWN.length}
        onLinkClick={(href) => setClicked(href)}
      />
      <p className="text-sm">
        누른 링크 <span data-testid="markdown-link">{clicked}</span>
      </p>
    </div>
  );
}

function ResultCalloutTarget() {
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <ResultCallout tone="info" title="브라우저에서 로그인을 기다리는 중">
        브라우저 창에서 로그인을 마치면 이어집니다.
      </ResultCallout>
      <div>
        <Button variant="outline" onClick={() => setDone(true)}>
          계정 확인 마치기
        </Button>
      </div>
      {done ? (
        <ResultCallout live tone="ok" title="계정을 확인했습니다">
          연결을 이어서 진행합니다.
        </ResultCallout>
      ) : null}
    </div>
  );
}

/** 처음 기록 서른 줄 — 기록 영역이 넘쳐 안에서 스크롤한다. */
const PANEL_SEED = Array.from({ length: 30 }, (_, index) => ({
  id: `seed-${index + 1}`,
  text: `기록 ${index + 1}`,
}));

/**
 * 떠 있는 패널 — 처음에는 닫혀 있다(렌더하지 않는다). 열면 fixed 로 화면 오른쪽을 덮으므로
 * 닫힌 채여야 다른 구역의 검사가 영향을 받지 않는다. e2e/side-panel.spec.ts 가 본다.
 */
function SidePanelTarget() {
  const [open, setOpen] = useState(false);
  const [nav, setNav] = useState(false);
  const [rail, setRail] = useState(false);
  const [resizable, setResizable] = useState(false);
  const [entries, setEntries] = useState(PANEL_SEED);
  const [value, setValue] = useState("");
  const [fresh, setFresh] = useState(0);
  const [sent, setSent] = useState(0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" aria-pressed={open} onClick={() => setOpen((current) => !current)}>
          떠 있는 패널
        </Button>
        <Button variant="outline" size="sm" aria-pressed={nav} onClick={() => setNav((current) => !current)}>
          상단 띠 자리 비우기
        </Button>
        <Button variant="outline" size="sm" aria-pressed={rail} onClick={() => setRail((current) => !current)}>
          레일
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={resizable}
          onClick={() => setResizable((current) => !current)}
        >
          크기 조절
        </Button>
      </div>
      <p className="text-sm text-charcoal">
        새 대화 <span data-testid="side-panel-new">{fresh}</span>회 · 보냄{" "}
        <span data-testid="side-panel-sent">{sent}</span>회
      </p>
      {open ? (
        <SidePanel
          id="float-chat"
          variant={rail ? "rail" : "floating"}
          topOffset={nav ? "nav" : "none"}
          resizable={resizable}
          bodyLayout="fill"
          overline="대화"
          title="떠 있는 패널"
          onClose={() => setOpen(false)}
          headerActions={
            <>
              <Button variant="ghost" size="icon-sm" aria-label="대화 기록">
                <HistoryIcon aria-hidden="true" />
              </Button>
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
            </>
          }
        >
          <ScrollArea data-testid="side-panel-history" className="min-h-0 flex-1">
            <ChatMessageList label="떠 있는 패널 대화">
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
    </div>
  );
}

/**
 * #24 — 어두운 테마 범위. 범위 안 카드 · 상태 표시 · 오류 글자 · 포털 넷 · Google 버튼과,
 * 범위 밖에 화면 전체(<html>)를 켜고 끄는 토글 하나. 예제 화면이라 <html> 속성은 DOM API 로 다룬다.
 * #32 — `이 화면만 어둡게` 는 ThemeScope extent="page" 를 넣고 빼고, `감춰 두기` 는 그것을 <Activity> 로 숨긴다.
 */
/** 어두운 범위의 Select 항목 — 다른 구역의 "모델" 선택과 이름이 겹치지 않게 따로 둔다. */
const THEME_ENGINES = [
  { value: "local", label: "이 기기" },
  { value: "remote", label: "원격 서버" },
];

function ThemeScopeTarget() {
  const [wholeDark, setWholeDark] = useState(false);
  const [pageDark, setPageDark] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (wholeDark) root.setAttribute("data-ui-theme", "dark");
    else root.removeAttribute("data-ui-theme");
    return () => root.removeAttribute("data-ui-theme");
  }, [wholeDark]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" aria-pressed={wholeDark} onClick={() => setWholeDark((on) => !on)}>
          화면 전체 어둡게
        </Button>
        <Button variant="outline" aria-pressed={pageDark} onClick={() => setPageDark((on) => !on)}>
          이 화면만 어둡게
        </Button>
        <Button variant="outline" aria-pressed={pageHidden} onClick={() => setPageHidden((on) => !on)}>
          감춰 두기
        </Button>
      </div>
      <Activity mode={pageHidden ? "hidden" : "visible"}>
        {pageDark ? (
          <ThemeScope value="dark" extent="page">
            <p className="text-sm">이 글이 떠 있는 동안 문서 전체가 어둡다.</p>
          </ThemeScope>
        ) : null}
      </Activity>
      <ThemeScope value="dark">
        <Card data-theme-sample="surface">
          <CardContent className="flex flex-col gap-4">
            <p>어두운 범위의 카드 — 색을 정하지 않은 글자는 범위의 foreground 를 따른다.</p>
            <p className="text-sm text-charcoal">charcoal — 보조 글자</p>
            <div className="flex flex-wrap items-center gap-2" data-theme-sample="status">
              <Badge variant="success">승인</Badge>
              <Badge variant="info">검토 중</Badge>
              <Badge variant="warning">확인 필요</Badge>
              <Badge variant="danger">반려</Badge>
            </div>
            <div data-theme-sample="field-error">
              <FormField label="완료 기준 (어두운 범위)" required error="입력되지 않았습니다.">
                <Input defaultValue="" aria-invalid />
              </FormField>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Dialog>
                <DialogTrigger render={<Button variant="outline" />}>어두운 대화상자</DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>어두운 범위의 대화상자</DialogTitle>
                    <DialogDescription>연 곳의 범위를 따릅니다. Esc 로 닫습니다.</DialogDescription>
                  </DialogHeader>
                </DialogContent>
              </Dialog>
              <Popover>
                <PopoverTrigger render={<Button variant="outline" />}>어두운 팝오버</PopoverTrigger>
                <PopoverContent>
                  <PopoverHeader>
                    <PopoverTitle>이 화면의 상태</PopoverTitle>
                    <PopoverDescription>한 단 밝은 면과 1px 테두리로 구분합니다.</PopoverDescription>
                  </PopoverHeader>
                </PopoverContent>
              </Popover>
              <Select items={THEME_ENGINES} defaultValue="local">
                <SelectTrigger aria-label="실행 위치 (어두운 범위)" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {THEME_ENGINES.map((engine) => (
                    <SelectItem key={engine.value} value={engine.value}>
                      {engine.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" />}>어두운 메뉴</DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>편집</DropdownMenuItem>
                  <DropdownMenuItem>복제</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="flex flex-wrap items-center gap-2" data-theme-sample="google">
              <GoogleSignInButton />
              <GoogleSignInButton disabled />
            </div>
          </CardContent>
        </Card>
      </ThemeScope>
    </div>
  );
}

function SideNavTarget() {
  const [current, setCurrent] = useState("draft");
  return (
    <SideNav
      groups={[
        {
          id: "side-nav-target",
          label: "문서함",
          items: [
            { id: "draft", label: "초안", count: 3, current: current === "draft" },
            { id: "review", label: "검토", current: current === "review" },
            { id: "closed", label: "마감", disabled: true },
          ],
        },
      ]}
      onItemSelect={(item) => setCurrent(item.id)}
    />
  );
}

export function GuaranteeScreen() {
  const [menuCommand, setMenuCommand] = useState("없음");
  const [presses, setPresses] = useState(0);

  return (
    <TooltipProvider>
      <main className="mx-auto flex max-w-reading flex-col gap-8 p-6">
        <header className="flex flex-col gap-2">
          <h1 className="font-heading text-2xl font-semibold">보증 목록</h1>
          <p className="text-sm text-charcoal">
            온보딩 · 연결 · 대화 화면에 쓰는 항목을 Next 없이 한 번씩 그린다. 구역 이름은 레지스트리 이름과 같다.
          </p>
        </header>

        <Target name="alert">
          <Alert>
            <AlertTitle>연결 안내</AlertTitle>
            <AlertDescription>API 키를 넣으면 대화를 시작할 수 있습니다.</AlertDescription>
          </Alert>
        </Target>

        <Target name="sonner">
          <div>
            <Button onClick={() => toast("저장했습니다")}>토스트 띄우기</Button>
          </div>
        </Target>

        <Target name="button">
          <div className="flex items-center gap-3">
            <Button onClick={() => setPresses((count) => count + 1)}>연결 확인</Button>
            <p className="text-sm text-charcoal">누름 {presses}회</p>
          </div>
        </Target>

        <Target name="avatar">
          <Avatar>
            <AvatarFallback>CB</AvatarFallback>
          </Avatar>
        </Target>

        <Target name="dropdown-menu">
          <div className="flex items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" />}>계정 메뉴</DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => setMenuCommand("설정")}>설정</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setMenuCommand("로그아웃")}>로그아웃</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <p className="text-sm text-charcoal">메뉴 명령: {menuCommand}</p>
          </div>
        </Target>

        <Target name="spinner">
          <Spinner />
        </Target>

        <Target name="card">
          <Card>
            <CardContent>카드 본문</CardContent>
          </Card>
        </Target>

        <Target name="radio-card">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">연결 방식</legend>
            <RadioCard name="mode" value="local" title="로컬" description="이 기기에서 실행합니다" defaultChecked />
            <RadioCard name="mode" value="cloud" title="클라우드" description="서버에서 실행합니다" />
          </fieldset>
        </Target>

        <Target name="badge">
          <div>
            <Badge>연결됨</Badge>
          </div>
        </Target>

        <Target name="separator">
          <Separator />
        </Target>

        <Target name="item">
          <Item variant="outline">
            <ItemContent>
              <ItemTitle>대화 1</ItemTitle>
              <ItemDescription>어제 나눈 대화입니다</ItemDescription>
            </ItemContent>
          </Item>
        </Target>

        <Target name="alert-dialog">
          <div>
            <AlertDialog>
              <AlertDialogTrigger render={<Button variant="outline" />}>연결 끊기</AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>연결을 끊을까요?</AlertDialogTitle>
                  <AlertDialogDescription>나중에 다시 연결할 수 있습니다.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction>끊기</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </Target>

        <Target name="dialog">
          <div>
            <Dialog>
              <DialogTrigger render={<Button variant="outline" />}>고지 보기</DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>고지</DialogTitle>
                  <DialogDescription>실험 기능은 예고 없이 바뀔 수 있습니다.</DialogDescription>
                </DialogHeader>
              </DialogContent>
            </Dialog>
          </div>
        </Target>

        <Target name="checkbox">
          <Label>
            <Checkbox />
            <span className="flex flex-col gap-1">
              <span>고지에 동의합니다</span>{" "}
              <span className="font-normal text-charcoal">내용을 읽었습니다</span>
            </span>
          </Label>
        </Target>

        <Target name="switch">
          <Label>
            <Switch />
            <span className="flex flex-col gap-1">
              <span>실험 기능 사용</span>{" "}
              <span className="font-normal text-charcoal">아직 안정되지 않은 기능입니다</span>
            </span>
          </Label>
        </Target>

        <Target name="label">
          <div className="flex flex-col gap-2">
            <Label htmlFor="display-name">표시 이름</Label>
            <Input id="display-name" />
          </div>
        </Target>

        <Target name="install-snippet">
          <InstallSnippet command="npx shadcn add @bhcha/button" />
        </Target>

        <Target name="tooltip">
          <div>
            <Tooltip>
              <TooltipTrigger render={<Button variant="outline" />}>도움</TooltipTrigger>
              <TooltipContent>보조 설명</TooltipContent>
            </Tooltip>
          </div>
        </Target>

        <Target name="skeleton">
          <Skeleton className="h-4 w-40" />
        </Target>

        <Target name="form-field">
          <FormField label="API 키" hint="설정에서 확인합니다">
            <Input />
          </FormField>
        </Target>

        <Target name="input">
          <Input aria-label="검색어" />
        </Target>

        <Target name="select">
          <div>
            <Select items={MODELS} defaultValue="a">
              <SelectTrigger aria-label="모델" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODELS.map((model) => (
                  <SelectItem key={model.value} value={model.value}>
                    {model.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Target>

        <Target name="scroll-area">
          <ScrollArea className="h-24">
            <div className="flex flex-col gap-1 pr-3">
              {Array.from({ length: 12 }, (_, index) => (
                <p key={index} className="text-sm">
                  대화 줄 {index + 1}
                </p>
              ))}
            </div>
          </ScrollArea>
        </Target>

        <Target name="empty-state">
          <EmptyState title="대화가 없습니다" description="첫 메시지를 보내 보세요." />
        </Target>

        <Target name="collapsible">
          <Collapsible>
            <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>고급 설정</CollapsibleTrigger>
            <CollapsibleContent>
              <p className="pt-2 text-sm">고급 설정 내용</p>
            </CollapsibleContent>
          </Collapsible>
        </Target>

        <Target name="definition-list">
          <DefinitionList items={[{ term: "모델", description: "모델 A" }]} />
        </Target>

        <Target name="table">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>이름</TableHead>
                <TableHead>상태</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>연결 1</TableCell>
                <TableCell>사용 중</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Target>

        <Target name="chat-message">
          <ChatMessageTarget />
        </Target>

        <Target name="markdown-body">
          <MarkdownBodyTarget />
        </Target>

        <Target name="chat-composer">
          <ChatComposerTarget />
        </Target>

        <Target name="secret-input">
          <SecretInputTarget />
        </Target>

        <Target name="google-sign-in-button">
          <GoogleSignInTarget />
        </Target>

        <Target name="bullet-list">
          <BulletList aria-label="사용 조건" items={USAGE_TERMS} />
        </Target>

        <Target name="empty">
          <Empty>
            <EmptyHeader>
              <EmptyTitle>연결이 없습니다</EmptyTitle>
              <EmptyDescription>제공사를 연결하면 대화를 시작할 수 있습니다.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button>연결 추가</Button>
            </EmptyContent>
          </Empty>
        </Target>

        <Target name="input-group">
          <InputGroupTarget />
        </Target>

        <Target name="density">
          <div className="flex flex-col gap-2">
            <Density value="compact">
              <div data-probe="compact">
                <Button>작업 화면 버튼</Button>
              </div>
            </Density>
            <div data-probe="none">
              <Button>기본 화면 버튼</Button>
            </div>
          </div>
        </Target>

        <Target name="sheet">
          <div className="flex gap-2">
            <Density value="compact">
              <Sheet>
                <SheetTrigger render={<Button variant="outline" />}>작업 패널 열기</SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>작업 패널</SheetTitle>
                    <SheetDescription>작업 화면의 밀도를 따른다.</SheetDescription>
                  </SheetHeader>
                </SheetContent>
              </Sheet>
            </Density>
            <Sheet>
              <SheetTrigger render={<Button variant="outline" />}>기본 패널 열기</SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>기본 패널</SheetTitle>
                  <SheetDescription>밀도 범위 밖이다.</SheetDescription>
                </SheetHeader>
              </SheetContent>
            </Sheet>
          </div>
        </Target>

        <Target name="sidebar">
          <Density value="compact">
            <SidebarProvider defaultOpen={false} className="min-h-0">
              <Sidebar>
                <SidebarContent>
                  <SidebarGroup>
                    <SidebarGroupLabel>작업 공간</SidebarGroupLabel>
                    <SidebarGroupContent>
                      <SidebarMenu>
                        <SidebarMenuItem>
                          <SidebarMenuButton isActive>대화</SidebarMenuButton>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                          <SidebarMenuButton>연결</SidebarMenuButton>
                        </SidebarMenuItem>
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                </SidebarContent>
              </Sidebar>
              <div data-probe="shell" className="flex items-center gap-2">
                <SidebarTrigger />
                <span className="text-sm">작업 공간 메뉴</span>
              </div>
            </SidebarProvider>
          </Density>
        </Target>

        <Target name="choice-card">
          <ChoiceCardTarget />
        </Target>

        <Target name="count-badge">
          <p className="flex items-center gap-2 text-sm">
            대화 <CountBadge value={9} /> 보관 <CountBadge value={0} label="개" />
          </p>
        </Target>

        <Target name="field">
          <Field data-invalid="true">
            <FieldLabel htmlFor="workspace-name">작업 공간 이름</FieldLabel>
            <Input
              id="workspace-name"
              aria-describedby="workspace-name-help workspace-name-error"
              aria-invalid="true"
            />
            <FieldDescription id="workspace-name-help">영문과 숫자만 씁니다</FieldDescription>
            <FieldError id="workspace-name-error">이름을 입력하세요</FieldError>
          </Field>
        </Target>

        <Target name="result-callout">
          <ResultCalloutTarget />
        </Target>

        <Target name="side-panel">
          <SidePanelTarget />
        </Target>

        <Target name="theme-scope">
          <ThemeScopeTarget />
        </Target>

        <Target name="thumbnail-button">
          <ThumbnailButtonTarget />
        </Target>

        <Target name="window-titlebar">
          <WindowTitlebarTarget />
        </Target>

        <Target name="radio-list">
          <RadioListTarget />
        </Target>

        <Target name="progress">
          <ProgressTarget />
        </Target>

        <Target name="promo-banner">
          <PromoBannerTarget />
        </Target>

        <Target name="tree-view">
          <TreeViewTarget />
        </Target>
        <Target name="markdown-editor">
          <MarkdownEditorTarget />
        </Target>
        <Target name="tabs">
          <TabsTarget />
        </Target>
        <Target name="combobox">
          <ComboboxTarget />
        </Target>
        <Target name="command">
          <CommandTarget />
        </Target>
        <Target name="code-viewer">
          <CodeViewerTarget />
        </Target>
        <Target name="audio-waveform">
          <AudioWaveformRecordingTarget />
          <AudioWaveformTarget />
        </Target>

        {/* 새 화면에서는 sidebar 를 쓴다(#85). 보증 목록에 남아 있는 동안만 여기서 본다. */}
        <Target name="side-nav">
          <SideNavTarget />
        </Target>

        <Target name="app-shell">
          <AppShell mainId="app-shell-main" sidebar={<p>옆 메뉴 자리</p>}>
            <p>작업 영역 자리</p>
          </AppShell>
        </Target>
      </main>
      <Toaster />
    </TooltipProvider>
  );
}
