import { useEffect, useRef, useState } from "react";
import { EditorView } from "@codemirror/view";
import { ko } from "react-day-picker/locale/ko";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Info, Search, Sparkle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { ButtonLink } from "@/components/ui/button-link";
import { Calendar } from "@/components/ui/calendar";
import { CheckboxList } from "@/components/ui/checkbox-list";
import { ChoiceCard } from "@/components/ui/choice-card";
import { ColorPicker } from "@/components/ui/color-picker";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { CopyButton } from "@/components/ui/copy-button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { FocusRestorer } from "@/components/ui/focus-restorer";
import { FormField } from "@/components/ui/form-field";
import { GoogleSignInButton } from "@/components/ui/google-sign-in-button";
import { HiddenField } from "@/components/ui/hidden-field";
import { IconButton, IconButtonLink } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { MarkdownEditorSurface, markdownEditorTheme } from "@/components/ui/markdown-editor";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Chip, OptionChip, OptionChipLink } from "@/components/ui/option-chip";
import { RadioCard } from "@/components/ui/radio-card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { RadioList } from "@/components/ui/radio-list";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { RovingFocus } from "@/components/ui/roving-focus";
import { SearchInput } from "@/components/ui/search-input";
import { SecretInput, type SecretInputHandle } from "@/components/ui/secret-input";
import { Slider } from "@/components/ui/slider";
import { TextInput } from "@/components/ui/text-input";
import { Textarea } from "@/components/ui/textarea";
import { ThumbnailButton } from "@/components/ui/thumbnail-button";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Example, Name, Pixel, Step } from "./types";

const name = (web: string, native: string) => ({ web, native });
const buttonLink = name("button", "button-link");
const iconButton = name("button", "icon-button");
const googleButton = name("button", "google-sign-in-button");
const pickerButton = name("date-picker", "button");
const pickerPanel = name("date-picker-panel", "date-picker-content");
const pickerPixel = (index: number, left: number, token: Pixel["token"]): Pixel => ({
  slot: "date-picker",
  index,
  left,
  token,
});
const idle = [pickerPixel(1, 0, "background"), pickerPixel(1, 4, "background")];
const highlighted = [pickerPixel(1, 4, { default: "muted", app: "accent" })];
const keyboardFocus = [...idle, pickerPixel(1, -3, "ring")];
const day = name("calendar-day", "calendar-day-button");
const task = name("checkbox", "checkbox-list-item");
const radioCard = name("#radio", "choice-card");
const radioRow = name("radio-list-input", "radio-list-row");
const card = name("item", "choice-card");
const chip = name("toggle", "option-chip");
const groupToggle = name("toggle-group-item", "toggle");
const field = name("input", "input-group-control");
// 웹 input의 테두리는 Freya 편집기를 감싼 input-group에 그려진다.
const fieldBox = name("input", "input-group");
const textarea = name("textarea", "input-group-textarea");
const combo = name("input-group-control", "combobox");

const checked = (slot: Name, index: number, value = true) => ({ slot, index, key: "checked" as const, value });
const disabled = (slot: Name, index: number) => ({ slot, index, key: "disabled" as const, value: true });
const pressed = (slot: Name, value: boolean, index = 0) => ({ slot, index, key: "pressed" as const, value });
const focused = (slot: Name, index = 0) => ({ slot, index, key: "focused" as const, value: true });
const selectedDay = (index: number, value = true) => ({ slot: day, index, key: "selected" as const, value });
const typing = (slot: Name): Step[] => [
  { key: "Tab", states: [focused(slot)] },
  { key: "z", texts: ["z"] },
  { key: "x", texts: ["zx"] },
  { key: "Backspace", texts: ["z"], absent: ["zx"] },
];

const stack = "flex w-full flex-col gap-2";
const row = "flex items-center gap-2";
const legend = "text-sm font-medium";
const hint = "text-sm text-charcoal";
const place = "예: 웹 대시보드 개편…";
const description = "동사-명사로 짧게 적습니다.";
const invalid = "입력되지 않았습니다. 확인 필요로 남깁니다.";
const scope = [
  { value: "local", label: "내 파일" },
  { value: "shared", label: "공유 문서" },
  { value: "all", label: "전체 공개", disabled: true },
];
const places = ["도서관", "전시관", "문화회관", "야외 극장"];
const editorTheme = EditorView.theme(markdownEditorTheme);

function MarkdownExample() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const view = new EditorView({
      parent: ref.current,
      doc: "### 이번 주 계획\n\n- 시안 검토\n- 일정 공유",
      extensions: [
        editorTheme,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "마크다운 편집", tabindex: "0" }),
      ],
    });
    return () => view.destroy();
  }, []);
  return <MarkdownEditorSurface ref={ref} className="w-full min-h-48 max-h-74" />;
}

export const cases: Record<string, Example> = {
  "button-group": {
    render: function SortActions() {
      const [result, setResult] = useState("");
      return (
        <div className={stack}>
          <ButtonGroup aria-label="정렬">
            {["최신", "이름", "상태"].map((label) => (
              <Button key={label} variant="outline" size="sm" onClick={() => setResult(label + " 순")}>
                {label}
              </Button>
            ))}
          </ButtonGroup>
          <span className={hint}>{result}</span>
        </div>
      );
    },
    texts: ["정렬", "최신", "이름", "상태"],
    slots: ["button-group", name("button", "button-group-item")],
    steps: [
      { click: "이름", texts: ["이름 순"] },
      { click: "상태", texts: ["상태 순"], absent: ["이름 순"] },
    ],
  },
  "button-link": {
    render: function LinkAction() {
      const [result, setResult] = useState("");
      return (
        <div className={stack + " items-start"}>
          <ButtonLink
            href="/settings"
            onClick={(event) => {
              event.preventDefault();
              setResult(event.currentTarget.getAttribute("href") ?? "");
            }}
          >
            설정 열기
          </ButtonLink>
          <span className={hint}>{result}</span>
        </div>
      );
    },
    texts: ["설정 열기"],
    roles: ["link"],
    slots: [buttonLink],
    steps: [
      { key: "Tab", states: [focused(buttonLink)] },
      { key: "Enter", texts: ["/settings"] },
    ],
  },
  "confirm-submit": {
    render: function DeleteForm() {
      const [result, setResult] = useState("");
      return (
        <form
          id="delete-file"
          className={stack + " items-start"}
          onSubmit={(event) => {
            event.preventDefault();
            setResult("삭제 요청을 보냈습니다.");
          }}
        >
          <ConfirmSubmit
            formId="delete-file"
            variant="destructive"
            label="삭제"
            confirmLabel="삭제"
            title="파일을 삭제할까요?"
            description="삭제한 파일은 복구할 수 없습니다."
          >
            {null}
          </ConfirmSubmit>
          <span className={hint}>{result}</span>
        </form>
      );
    },
    texts: ["삭제"],
    absent: ["삭제 요청을 보냈습니다."],
    steps: [
      { click: "삭제", texts: ["파일을 삭제할까요?", "삭제한 파일은 복구할 수 없습니다.", "취소"] },
      { click: "취소", absent: ["삭제 요청을 보냈습니다.", "파일을 삭제할까요?"] },
      { click: "삭제", texts: ["파일을 삭제할까요?"] },
      { click: "#button", index: 2, texts: ["삭제 요청을 보냈습니다."], absent: ["취소"] },
    ],
  },
  "copy-button": {
    render: () => <CopyButton value="SELECT 1;" label="예시 SQL 복사" resultDisplay="text" />,
    texts: ["예시 SQL 복사"],
    slots: [iconButton],
    roles: ["button"],
    // 실제 시스템 클립보드를 건드리지 않도록 접근 가능한 이름과 키보드 진입을 확인한다.
    steps: [{ key: "Tab", states: [focused(iconButton)], absent: ["복사됨", "복사 실패"] }],
  },
  "google-sign-in-button": {
    geometry: [googleButton],
    render: function GoogleActions() {
      const [result, setResult] = useState("");
      const signIn = () => setResult("로그인 요청");
      return (
        <div className={stack + " items-start"}>
          <div className="flex flex-col items-start gap-3">
            <GoogleSignInButton onClick={signIn} />
            <GoogleSignInButton disabled onClick={signIn} />
            <GoogleSignInButton loading onClick={signIn} />
            <GoogleSignInButton action="continue" onClick={signIn} />
          </div>
          <span className={hint}>{result}</span>
        </div>
      );
    },
    texts: ["Google 계정으로 로그인", "Google 계정으로 계속하기"],
    states: [disabled(googleButton, 1), disabled(googleButton, 2)],
    steps: [{ click: "Google 계정으로 계속하기", texts: ["로그인 요청"] }],
  },
  "icon-button": {
    render: function IconActions() {
      const [result, setResult] = useState("");
      return (
        <div className={stack}>
          <div className={row}>
            <IconButton aria-label="닫기" onClick={() => setResult("닫기")}>
              <X />
            </IconButton>
            <IconButtonLink
              aria-label="도움말"
              href="/help"
              onClick={(event) => {
                event.preventDefault();
                setResult(event.currentTarget.getAttribute("href") ?? "");
              }}
            >
              <Info />
            </IconButtonLink>
          </div>
          <span className={hint}>{result}</span>
        </div>
      );
    },
    texts: ["닫기", "도움말"],
    roles: ["button", "link"],
    slots: [iconButton, buttonLink],
    steps: [
      { click: "#link", texts: ["/help"] },
      { click: "#button", absent: ["/help"] },
    ],
  },
  "thumbnail-button": {
    geometry: ["thumbnail-button"],
    render: function ThumbnailAction() {
      const [selected, setSelected] = useState(true);
      return (
        <ThumbnailButton
          className="w-54"
          label="첫 번째 사진 선택"
          badge="01"
          caption="첫 번째 사진"
          media={
            <div className="grid size-full place-items-center bg-secondary">
              <Sparkle className="size-10 text-charcoal" />
            </div>
          }
          ratio={1.5}
          selected={selected}
          onClick={() => setSelected(!selected)}
        />
      );
    },
    texts: ["첫 번째 사진 선택", "첫 번째 사진", "01"],
    slots: [name("thumbnail-button-media", "thumbnail-media")],
    states: [pressed("thumbnail-button", true)],
    steps: [
      { click: "@thumbnail-button", states: [pressed("thumbnail-button", false)] },
      { key: "Space", states: [pressed("thumbnail-button", true)] },
    ],
  },
  calendar: {
    geometry: ["calendar"],
    render: function CalendarExample() {
      const [selected, setSelected] = useState(new Date(2026, 11, 24));
      return (
        <Calendar
          variant="plain"
          mode="single"
          locale={ko}
          fixedWeeks
          showOutsideDays
          required
          today={new Date(2026, 11, 16)}
          defaultMonth={new Date(2026, 11, 1)}
          startMonth={new Date(2026, 11, 1)}
          disabled={{ before: new Date(2026, 11, 8) }}
          selected={selected}
          onSelect={setSelected}
        />
      );
    },
    texts: ["2026년 12월", "24", "31"],
    slots: ["calendar", day],
    // 시작 달보다 앞선 두 칸은 비어 있다. 12월 1일이 첫 날짜 버튼이다.
    states: [disabled("#button", 0), disabled(day, 6), selectedDay(23)],
    steps: [
      {
        click: name("@calendar-day", "@calendar-day-button"),
        index: 12,
        states: [selectedDay(12), selectedDay(23, false)],
      },
      { key: "ArrowRight", states: [focused(day, 13)] },
      { key: "Enter", states: [selectedDay(13), selectedDay(12, false)] },
      { click: "다음 달", texts: ["2027년 1월"], states: [{ slot: "#button", key: "disabled", value: false }] },
      { click: "이전 달", texts: ["2026년 12월"], states: [disabled("#button", 0), selectedDay(13)] },
    ],
  },
  "date-picker": {
    height: 640,
    render: () => (
      <div className="flex flex-col items-start gap-2">
        <DatePicker
          aria-label="알림 시각"
          today="2026-12-16"
          defaultValue="2026-12-24T14:30"
          withTime
          defaultTime="09:00"
          minuteStep={15}
          clearable
          placeholder="날짜 선택"
        />
        <div className="flex items-center gap-1">
          <DatePicker
            aria-label="도구 모음 기한"
            variant="ghost"
            size="sm"
            today="2026-12-16"
            placeholder="기한 선택"
          />
          <Button variant="ghost" size="sm" weight="normal">
            저장할 곳
          </Button>
        </div>
        <DatePicker
          aria-label="오류 기한"
          variant="ghost"
          size="sm"
          today="2026-12-16"
          placeholder="오류 확인"
          aria-invalid
        />
        <DatePicker
          aria-label="비활성 기한"
          variant="ghost"
          size="sm"
          today="2026-12-16"
          defaultValue="2026-12-18"
          disabled
        />
        <DatePicker
          aria-label="읽기 전용 기한"
          variant="ghost"
          size="sm"
          today="2026-12-16"
          defaultValue="2026-12-19"
          readOnly
        />
      </div>
    ),
    texts: [
      "알림 시각",
      "2026년 12월 24일 (목)",
      "오후 02:30",
      "기한 선택",
      "저장할 곳",
      "오류 확인",
      "비활성 기한",
      "읽기 전용 기한",
    ],
    slots: ["date-picker"],
    geometry: ["date-picker"],
    pixels: [
      ...idle,
      pickerPixel(2, 0, "destructive"),
      pickerPixel(3, 4, "muted"),
      pickerPixel(4, 0, "background"),
    ],
    states: [disabled("#button", 4), disabled("#button", 5)],
    steps: [
      {
        click: "@date-picker",
        texts: ["시간", "설정", "지우기"],
        slots: [pickerPanel],
      },
      {
        click: name("@calendar-day", "@calendar-day-button"),
        index: 14,
        states: [selectedDay(14), selectedDay(25, false)],
      },
      { click: "@select-trigger", texts: ["오후 02:00"], slots: ["select-item"] },
      { click: "오후 02:00", texts: ["오후 02:00"], missing: ["select-item"] },
      { click: "설정", texts: ["2026년 12월 13일 (일)", "오후 02:00"], absent: ["12월 24일", "지우기"] },
      { click: "@date-picker", texts: ["지우기"], states: [selectedDay(14)] },
      { click: "지우기", texts: ["날짜 선택"], absent: ["오후 02:00", "지우기"] },
      { key: "Tab", pixels: keyboardFocus, states: [focused(pickerButton, 1)] },
      {
        key: "Enter",
        pixels: highlighted,
        slots: [pickerPanel],
        states: [{ slot: pickerButton, index: 1, key: "expanded", value: true }],
      },
      { key: "Escape", pixels: keyboardFocus, missing: [pickerPanel], states: [focused(pickerButton, 1)] },
      { hover: "@date-picker", index: 1, pixels: highlighted, texts: ["기한 선택"] },
      { click: "@date-picker", index: 1, pixels: highlighted, slots: [pickerPanel], absent: ["지우기"] },
      {
        click: name("@calendar-day", "@calendar-day-button"),
        index: 27,
        texts: ["2026년 12월 26일 (토)"],
        absent: ["기한 선택"],
        states: [focused(pickerButton, 1)],
        missing: [pickerPanel],
        pixels: idle,
      },
      { click: "@date-picker", index: 1, pixels: highlighted, texts: ["지우기"], states: [selectedDay(27)] },
      {
        click: "지우기",
        texts: ["기한 선택"],
        absent: ["12월 26일", "지우기"],
        states: [focused(pickerButton, 1)],
        missing: [pickerPanel],
        pixels: idle,
      },
      { click: "@date-picker", index: 3, missing: [pickerPanel], texts: ["12월 18일"] },
      { click: "@date-picker", index: 4, missing: [pickerPanel], texts: ["12월 19일"] },
    ],
  },
  "checkbox-list": {
    render: () => (
      <CheckboxList
        className="w-full"
        name="tasks"
        legend="이 마일스톤에 포함할 작업"
        selected={["task-1"]}
        options={[
          { value: "task-1", label: "요구사항 정리", meta: "TSK-01" },
          { value: "task-2", label: "시안 작성", meta: "TSK-02" },
          { value: "task-3", label: "릴리스 노트", meta: "TSK-03", disabled: true },
        ]}
      />
    ),
    texts: [
      "이 마일스톤에 포함할 작업",
      "요구사항 정리",
      "시안 작성",
      "릴리스 노트",
      "TSK-01",
      "TSK-02",
      "TSK-03",
    ],
    states: [checked(task, 0), checked(task, 1, false), disabled(task, 2)],
    steps: [
      { click: "시안 작성", states: [checked(task, 0), checked(task, 1)] },
      { click: "요구사항 정리", states: [checked(task, 0, false), checked(task, 1)] },
      { click: "릴리스 노트", states: [checked(task, 2, false)] },
    ],
  },
  "radio-card": {
    render: () => (
      <fieldset className={stack}>
        <legend className={legend + " mb-2"}>이 작업의 다음 단계</legend>
        <RadioCard
          name="next"
          value="undecided"
          title="미정"
          defaultChecked
          description="이 작업을 다음에 어떻게 처리할지 아직 정하지 않았습니다."
        />
        <RadioCard
          name="next"
          value="archive"
          title="보관"
          description="작업을 닫고 기록으로 남깁니다. 언제든 다시 열 수 있습니다."
        />
        <RadioCard
          name="next"
          value="review"
          title="리뷰 요청 (비활성 예시)"
          disabled
          description="리뷰어를 지정해야 요청할 수 있습니다."
        />
      </fieldset>
    ),
    texts: ["이 작업의 다음 단계", "미정", "보관", "리뷰어를 지정해야 요청할 수 있습니다."],
    states: [checked(radioCard, 0), disabled(radioCard, 2)],
    steps: [
      { key: "Tab", states: [focused(radioCard)] },
      { key: "ArrowDown", states: [checked(radioCard, 0, false), checked(radioCard, 1)] },
      { key: "ArrowDown", states: [checked(radioCard, 0), checked(radioCard, 2, false)] },
    ],
  },
  "radio-group": {
    render: () => (
      <div className={stack}>
        <span className={legend} id="scope">
          표시 범위
        </span>
        <RadioGroup defaultValue="local" aria-labelledby="scope">
          {scope.map(({ value, label, disabled }) => (
            <Label className="p-1" key={value}>
              <RadioGroupItem value={value} disabled={disabled} />
              {label}
            </Label>
          ))}
        </RadioGroup>
      </div>
    ),
    texts: ["표시 범위", "내 파일", "공유 문서", "전체 공개"],
    slots: ["radio-group"],
    states: [checked("radio-group-item", 0), disabled("radio-group-item", 2)],
    steps: [
      { key: "Tab", states: [focused("radio-group-item")] },
      { key: "ArrowDown", states: [checked("radio-group-item", 0, false), checked("radio-group-item", 1)] },
      { key: "ArrowUp", states: [checked("radio-group-item", 0), checked("radio-group-item", 1, false)] },
    ],
  },
  "radio-list": {
    geometry: ["radio-list", "radio-list-row"],
    render: () => (
      <RadioList
        className="w-full"
        name="model"
        legend="대화에 쓸 AI"
        defaultValue="local"
        options={[
          { value: "cloud", title: "클라우드", description: "구독 계정으로 연결해 씁니다" },
          { value: "local", title: "로컬 모델", description: "이 기기에서 실행하고 밖으로 보내지 않습니다" },
          {
            value: "long",
            title: "이름이 길어 한 줄에 들어가지 않는 선택지는 말줄임 없이 다음 줄로 이어서 끝까지 보여 줍니다",
            description:
              "설명도 줄이지 않습니다. 여러 줄이 되어도 오른쪽 표시는 첫 줄에 남고, 행의 어디를 눌러도 이 선택지가 골라집니다.",
          },
          {
            value: "team",
            title: "팀 계정",
            disabled: true,
            disabledReason: "관리자 승인이 있어야 고를 수 있습니다",
          },
        ]}
      />
    ),
    texts: [
      "대화에 쓸 AI",
      "클라우드",
      "로컬 모델",
      "끝까지 보여 줍니다",
      "이 선택지가 골라집니다.",
      "관리자 승인이 있어야 고를 수 있습니다",
    ],
    slots: ["radio-list", "radio-list-row"],
    states: [checked(radioRow, 1), disabled(radioRow, 3)],
    steps: [
      { key: "Tab", states: [focused(radioRow, 1)] },
      { key: "ArrowDown", states: [checked(radioRow, 1, false), checked(radioRow, 2)] },
      { key: "ArrowDown", states: [checked(radioRow, 0), checked(radioRow, 3, false)] },
    ],
  },
  "choice-card": {
    render: function ChoiceExample() {
      const [value, setValue] = useState("existing");
      return (
        <div className={stack} role="radiogroup" aria-labelledby="method">
          <span className={legend} id="method">
            마일스톤 연결 방식
          </span>
          {[
            {
              key: "existing",
              title: "기존 마일스톤에 연결",
              description: "이미 승인된 마일스톤 아래에 작업을 둡니다.",
            },
            {
              key: "none",
              title: "연결하지 않음 — 확인 필요로 기록",
              description: "맞는 마일스톤이 아직 없음을 상태로 남깁니다. 빈 마일스톤을 임시로 만들지 않습니다.",
            },
            {
              key: "auto",
              title: "자동 배정",
              description: "화면은 연결 방식을 자동으로 고르지 않습니다.",
              disabled: true,
            },
          ].map(({ key, ...item }) => (
            <ChoiceCard key={key} mode="radio" {...item} selected={value === key} onClick={() => setValue(key)} />
          ))}
        </div>
      );
    },
    texts: ["마일스톤 연결 방식", "기존 마일스톤에 연결", "확인 필요로 기록", "자동 배정"],
    states: [checked(card, 0), disabled(card, 2)],
    steps: [
      { click: "연결하지 않음", states: [checked(card, 0, false), checked(card, 1)] },
      { click: "기존 마일스톤에 연결", states: [checked(card, 0), checked(card, 1, false)] },
    ],
  },
  "roving-focus": {
    render: function RovingExample() {
      const [active, setActive] = useState("local");
      return (
        <nav className={stack + " items-start"} aria-label="표시 범위">
          <span className={legend}>표시 범위</span>
          <RovingFocus>
            {scope.map(({ value, label, disabled }) =>
              disabled ? (
                <OptionChip key={value} size="compact" disabled>
                  {label}
                </OptionChip>
              ) : (
                <OptionChipLink
                  key={value}
                  size="compact"
                  selected={active === value}
                  href={"/files?scope=" + value}
                  tabIndex={active === value ? 0 : -1}
                  onClick={(event) => {
                    event.preventDefault();
                    setActive(value);
                  }}
                >
                  {label}
                </OptionChipLink>
              ),
            )}
          </RovingFocus>
        </nav>
      );
    },
    texts: ["표시 범위", "내 파일", "공유 문서", "전체 공개"],
    roles: ["link"],
    states: [{ slot: "#link", key: "current", value: true }],
    steps: [
      { key: "Tab", states: [focused("#link")] },
      { key: "ArrowDown", states: [focused("#link", 1), { slot: "#link", key: "current", value: true }] },
      { key: "Enter", states: [{ slot: "#link", index: 1, key: "current", value: true }] },
      { key: "Enter", states: [{ slot: "#link", index: 1, key: "current", value: true }] },
      { key: "ArrowDown", states: [focused("#link")] },
    ],
  },
  "option-chip": {
    render: function ChipExample() {
      const [saved, setSaved] = useState(true);
      return (
        <div className={row}>
          <OptionChip size="compact" count={128} selected={saved} onClick={() => setSaved(!saved)}>
            저장됨
          </OptionChip>
          <OptionChipLink
            href="/all"
            size="compact"
            selected={!saved}
            onClick={(event) => {
              event.preventDefault();
              setSaved(false);
            }}
          >
            전체
          </OptionChipLink>
          <Chip>읽기 전용</Chip>
        </div>
      );
    },
    texts: ["저장됨", "128", "전체", "읽기 전용"],
    states: [pressed(chip, true)],
    steps: [
      { click: "#link", states: [pressed(chip, false), { slot: "#link", key: "current", value: true }] },
      { click: "저장됨", states: [pressed(chip, true)] },
    ],
  },
  toggle: {
    geometry: ["toggle"],
    render: () => <Toggle defaultPressed>굵게</Toggle>,
    texts: ["굵게"],
    states: [pressed("toggle", true)],
    steps: [
      { click: "@toggle", states: [pressed("toggle", false)] },
      { key: "Space", states: [pressed("toggle", true)] },
    ],
  },
  "toggle-group": {
    render: () => (
      <div className={stack}>
        <span id="view" className={legend}>
          보기
        </span>
        <ToggleGroup aria-labelledby="view" defaultValue={["table"]}>
          <ToggleGroupItem value="table">표</ToggleGroupItem>
          <ToggleGroupItem value="matrix">매트릭스</ToggleGroupItem>
        </ToggleGroup>
      </div>
    ),
    texts: ["보기", "표", "매트릭스"],
    slots: ["toggle-group"],
    states: [pressed(groupToggle, true)],
    steps: [
      { click: "매트릭스", states: [pressed(groupToggle, false), pressed(groupToggle, true, 1)] },
      { click: "매트릭스", states: [pressed(groupToggle, false), pressed(groupToggle, false, 1)] },
    ],
  },
  combobox: {
    geometry: ["input-group"],
    render: () => (
      <div className={stack}>
        <Label htmlFor="place">행사 장소</Label>
        <Combobox items={places}>
          <ComboboxInput id="place" placeholder="장소 검색" />
          <ComboboxContent>
            <ComboboxList>
              {(place: string) => (
                <ComboboxItem key={place} value={place}>
                  {place}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>
    ),
    texts: ["행사 장소", "장소 검색"],
    states: [{ slot: combo, key: "expanded", value: false }],
    steps: [
      { key: "Tab", states: [focused("input-group-control")] },
      {
        key: "ArrowDown",
        texts: places,
        slots: ["combobox-list", "combobox-item"],
        states: [{ slot: combo, key: "expanded", value: true }],
      },
      {
        click: "전시관",
        texts: ["전시관"],
        missing: ["combobox-list"],
        states: [{ slot: combo, key: "expanded", value: false }],
      },
    ],
  },
  "native-select": {
    geometry: ["native-select"],
    render: () => (
      <NativeSelect className="w-full" defaultValue="draft" aria-label="상태">
        <NativeSelectOption value="draft">초안</NativeSelectOption>
        <NativeSelectOption value="review">검토 중</NativeSelectOption>
      </NativeSelect>
    ),
    texts: ["상태", "초안"],
    slots: ["native-select"],
    steps: [
      { key: "Tab", states: [focused(name("native-select", "select-trigger"))] },
      { key: "ArrowDown", slots: ["native-select"] },
      { key: "ArrowDown", slots: ["native-select"] },
      // macOS의 Chromium에서 네이티브 메뉴 항목은 Playwright의 selectOption으로 고른다.
      { key: "Enter", selectOption: "review", texts: ["검토 중"], absent: ["초안"] },
    ],
  },
  textarea: {
    geometry: [name("textarea", "input-group")],
    render: () => <Textarea aria-label="메모" placeholder="메모를 적습니다…" rows={3} />,
    texts: ["메모", "메모를 적습니다…"],
    slots: [textarea],
    steps: typing(textarea),
  },
  "text-input": {
    geometry: ["field", fieldBox],
    render: () => (
      <FormField label="프로젝트 이름" hint={description}>
        <TextInput placeholder={place} />
      </FormField>
    ),
    texts: ["프로젝트 이름", place, description],
    slots: [field, "field-label", "field-description"],
    steps: typing(field),
  },
  "search-input": {
    geometry: ["input-group", "input-group-addon", "input-group-control"],
    render: () => (
      <SearchInput label="설정 검색" labelHidden size="md" className="w-full max-w-64" placeholder="설정 검색…" />
    ),
    texts: ["설정 검색…"],
    slots: ["input-group", name("input-group-addon", "search-mark"), "input-group-control"],
    steps: typing("input-group-control"),
  },
  "input-group": {
    geometry: ["input-group", "input-group-addon", "input-group-control"],
    render: () => (
      <InputGroup>
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput aria-label="검색" placeholder="Search models" />
        <InputGroupAddon align="inline-end">
          <InputGroupText>⌘K</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    ),
    texts: ["검색", "Search models", "⌘K"],
    slots: ["input-group", "input-group-addon", "input-group-control"],
    steps: typing("input-group-control"),
  },
  label: {
    geometry: [fieldBox],
    render: () => (
      <div className={stack}>
        <Label htmlFor="email">이메일</Label>
        <Input id="email" placeholder="user@example.com" />
      </div>
    ),
    texts: ["이메일", "user@example.com"],
    slots: [name("label", "field-label"), field],
    steps: [
      { click: name("@label", "@field-label"), states: [focused(field)] },
      { key: "x", texts: ["x"], absent: ["user@example.com"] },
    ],
  },
  field: {
    geometry: ["field", fieldBox],
    render: () => (
      <Field>
        <FieldLabel htmlFor="project">프로젝트 이름</FieldLabel>
        <Input id="project" aria-describedby="format" placeholder={place} />
        <FieldDescription id="format">{description}</FieldDescription>
      </Field>
    ),
    texts: ["프로젝트 이름", place, description],
    slots: ["field", "field-label", field, "field-description"],
    steps: [
      { click: "@field-label", states: [focused(field)] },
      { key: "x", texts: ["x", description], absent: [place] },
    ],
  },
  "form-field": {
    geometry: ["field", fieldBox],
    render: function ValidationExample() {
      const [value, setValue] = useState("");
      return (
        <FormField label="완료 기준" required error={value.trim() ? null : invalid}>
          <Input value={value} onChange={(event) => setValue(event.currentTarget.value)} />
        </FormField>
      );
    },
    texts: ["완료 기준", "필수", invalid],
    slots: ["field", "field-label", "field-error", field],
    steps: [
      { key: "Tab", texts: ["필수"], states: [focused(field)] },
      { key: "x", texts: ["x", "필수"], absent: [invalid], missing: ["field-error"] },
      { key: "Backspace", texts: [invalid, "필수"], slots: ["field-error"] },
    ],
  },
  "hidden-field": {
    render: function HiddenExample() {
      const [result, setResult] = useState("");
      return (
        <form
          className={stack + " items-start"}
          onSubmit={(event) => {
            event.preventDefault();
            setResult("design-kind = " + new FormData(event.currentTarget).get("design-kind"));
          }}
        >
          <HiddenField name="design-kind" value="project" />
          <Button type="submit" variant="outline" size="sm">
            숨은 값 제출
          </Button>
          <span className={hint}>{result}</span>
        </form>
      );
    },
    texts: ["숨은 값 제출"],
    absent: ["project"],
    steps: [{ click: "숨은 값 제출", texts: ["design-kind = project"] }],
  },
  "focus-restorer": {
    render: function FocusExample() {
      const [value, setValue] = useState("");
      const [result, setResult] = useState("");
      const [token, setToken] = useState(0);
      return (
        <div className={stack + " items-start"}>
          <Input
            aria-label="이름"
            placeholder="이름을 입력하세요"
            data-focus-key="name"
            value={value}
            onChange={(event) => setValue(event.currentTarget.value)}
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setToken(token + 1);
              setResult(value);
            }}
          >
            검색
          </Button>
          <FocusRestorer target={token ? "name" : undefined} token={String(token)} />
          <span className={hint}>{result}</span>
        </div>
      );
    },
    texts: ["이름을 입력하세요", "검색"],
    states: [{ slot: field, key: "focused", value: false }],
    steps: [
      { click: "검색", states: [focused(field)] },
      { key: "z", texts: ["z"] },
      { click: "검색", states: [focused(field)] },
      { key: "x", texts: ["zx"] },
    ],
  },
  "markdown-editor": {
    geometry: ["markdown-editor"],
    render: MarkdownExample,
    texts: ["마크다운 편집", "### 이번 주 계획", "- 시안 검토", "- 일정 공유"],
    slots: ["markdown-editor"],
    steps: [
      { key: "Tab", texts: ["시안 검토"] },
      { key: "z", texts: ["z", "일정 공유"] },
    ],
  },
  "rich-text-editor": {
    render: () => (
      <RichTextEditor
        className="w-full"
        aria-label="리뷰 노트 본문"
        defaultValue="<h3>MS-02 리뷰 노트</h3><ol><li>이 작업은 무엇으로 시작합니까?</li><li>끝났다는 것은 무엇으로 압니까?</li></ol>"
      />
    ),
    texts: [
      "리뷰 노트 본문",
      "MS-02 리뷰 노트",
      "이 작업은 무엇으로 시작합니까?",
      "끝났다는 것은 무엇으로 압니까?",
    ],
    ordered: ["굵게", "기울임", "소제목", "글머리", "번호", "인용"],
    slots: ["button-group"],
    steps: [
      {
        click: name("#textbox", "@input-group-textarea"),
        states: [focused(name("#textbox", "input-group-textarea"))],
      },
      { key: "z", texts: ["z"] },
    ],
  },
  slider: {
    geometry: ["slider", "slider-track", "slider-range", "slider-thumb"],
    render: () => (
      <div className="flex w-full max-w-80 flex-col gap-6 [&_[data-slot=slider]>div]:min-h-control-xs">
        <Slider defaultValue={[60]} getAriaLabel={() => "검토 진행률"} />
        <Slider
          defaultValue={[20, 80]}
          minStepsBetweenValues={1}
          getAriaLabel={(index) => (index ? "기간 끝" : "기간 시작")}
        />
        <Slider defaultValue={[40]} disabled getAriaLabel={() => "우선순위 (비활성)"} />
      </div>
    ),
    texts: ["검토 진행률", "기간 시작", "기간 끝", "우선순위 (비활성)", "60", "20", "80", "40"],
    slots: ["slider", "slider-track", "slider-thumb", "slider-range"],
    states: [disabled("#slider", 3)],
    steps: [
      { key: "Tab", states: [focused("#slider")] },
      { key: "ArrowRight", texts: ["61", "20", "80"] },
      { key: "PageUp", texts: ["71", "20", "80"] },
      { key: "PageDown", texts: ["61", "20", "80"] },
      { key: "Tab", states: [focused("#slider", 1)] },
      { key: "ArrowRight", texts: ["61", "21", "80"] },
      { key: "Tab", states: [focused("#slider", 2)] },
      { key: "End", texts: ["61", "21", "100"] },
    ],
  },
  "color-picker": {
    geometry: ["color-picker", "color-swatch", "slider-track"],
    render: () => <ColorPicker label="행사 표시 색상" />,
    texts: ["행사 표시 색상", "색조", "채도", "명도", "불투명도", "215°", "80%", "90%", "100%"],
    slots: ["color-picker", "color-swatch", "slider"],
    states: [pressed("color-swatch", true, 5)],
    steps: [
      {
        click: "@color-swatch",
        texts: ["0°"],
        states: [pressed("color-swatch", true), pressed("color-swatch", false, 5)],
      },
      { click: name("@input", "@input-group-control"), states: [focused(field)] },
      {
        key: "x",
        texts: ["# 뒤에 16진수 6자리 또는 8자리를 입력하세요.", "0°"],
        states: [pressed("color-swatch", true), pressed("color-swatch", false, 5)],
      },
      { key: "Escape", absent: ["16진수"], states: [pressed("color-swatch", true)] },
    ],
  },
  "secret-input": {
    geometry: ["secret-input", "secret-input-control"],
    render: function SecretExample() {
      const ref = useRef<SecretInputHandle>(null);
      const [result, setResult] = useState("");
      return (
        <div className={stack}>
          <SecretInput ref={ref} placeholder="붙여넣기" label="인증 키" />
          <Button
            className="self-start"
            variant="outline"
            size="sm"
            onClick={() => {
              setResult(ref.current?.take() ? "키를 받아 입력칸을 비웠습니다." : "키를 붙여넣으세요.");
            }}
          >
            입력 확인
          </Button>
          <span className={hint}>{result}</span>
        </div>
      );
    },
    texts: [
      "인증 키",
      "붙여넣기로만 넣을 수 있습니다. 값은 보관하지 않고, 제출하면 이 칸에서 지웁니다.",
      "입력 확인",
    ],
    slots: ["secret-input", "secret-input-control"],
    steps: [
      { key: "Tab", states: [focused("secret-input-control")] },
      { key: "x", texts: ["직접 입력할 수 없습니다. 붙여넣어 주세요."], absent: ["붙여넣음"] },
      { click: "입력 확인", texts: ["키를 붙여넣으세요."], absent: ["키를 받아 입력칸을 비웠습니다."] },
    ],
  },
  "input-otp": {
    render: function OtpExample() {
      const [result, setResult] = useState("");
      const group = (indices: number[]) => (
        <InputOTPGroup>
          {indices.map((index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
      );
      return (
        <div className="flex flex-col gap-3">
          <InputOTP
            aria-label="인증 코드"
            maxLength={6}
            pattern={REGEXP_ONLY_DIGITS}
            onComplete={() => setResult("입력을 마쳤습니다.")}
          >
            {group([0, 1, 2])}
            <InputOTPSeparator />
            {group([3, 4, 5])}
          </InputOTP>
          <InputOTP aria-label="인증 코드 (비활성)" maxLength={4} disabled>
            {group([0, 1, 2, 3])}
          </InputOTP>
          <span className={hint}>{result}</span>
        </div>
      );
    },
    texts: ["인증 코드", "인증 코드 (비활성)"],
    slots: ["input-otp-group", "input-otp-slot", "input-otp-separator"],
    states: [disabled("input-otp", 1)],
    steps: [
      { key: "Tab", states: [focused("input-otp")] },
      { key: "x", absent: ["x", "입력을 마쳤습니다."] },
      ...Array.from("12345", (key, index) => ({
        key,
        texts: ["12345".slice(0, index + 1)],
        absent: ["입력을 마쳤습니다."],
      })),
      { key: "6", texts: ["123456", "입력을 마쳤습니다."] },
      { key: "Backspace", texts: ["12345"], absent: ["123456"] },
    ],
  },
};
