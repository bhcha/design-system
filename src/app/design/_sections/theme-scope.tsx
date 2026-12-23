import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CodeViewer } from "@/components/ui/code-viewer";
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
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FormField } from "@/components/ui/form-field";
import { GoogleSignInButton } from "@/components/ui/google-sign-in-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lozenge } from "@/components/ui/lozenge";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ResultCallout } from "@/components/ui/result-callout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TextInput } from "@/components/ui/text-input";
import { TextLink } from "@/components/ui/text-link";
import { Textarea } from "@/components/ui/textarea";
import { ThemeScope } from "@/components/ui/theme-scope";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Section, Specimen } from "../_catalog";

/** 카탈로그 전시용 예시 SQL — 실제 엔진 산출물이 아니다. */
const SQL = `SELECT customer_state, COUNT(*) AS orders
FROM orders
WHERE order_status = 'delivered' -- 배송 완료
GROUP BY customer_state
LIMIT 5;`;

/** 트리거 이름은 "어두운 …" 으로 시작한다 — 페이지 전체에서 이름으로 찾는 기존 검사와 겹치지 않게 한다. */
const STATUS_ITEMS = [
  { label: "초안", value: "draft" },
  { label: "검토 중", value: "review" },
  { label: "승인", value: "approved" },
];

export function ThemeScopeSection() {
  return (
    <Section
      id="theme"
      title="어두운 테마 범위"
      note={
        <>
          ThemeScope 로 감싼 범위는 색 토큰만 어두운 값이 된다(design.md 적용 차이 20). 면은 안쪽 컴포넌트가 칠한다 —
          아래 표본은 Card 가 범위의 면을 칠한다. 포털로 열린 대화상자·팝오버·선택 목록도 연 곳의 범위를 따른다.
          앱의 모든 화면은 html 요소에 data-ui-theme 을 달고, 한 화면만 전체를 켤 때는 그 화면의 ThemeScope 에
          extent=&quot;page&quot; 를 준다.
        </>
      }
    >
      <Specimen name="theme-scope.tsx" state="면 · 글자 · 버튼 · 입력" span>
        <ThemeScope value="dark">
          <Card className="w-full" data-theme-sample="surface">
            <CardHeader>
              <CardTitle>작업 화면</CardTitle>
              <CardDescription>어두운 범위의 카드 면 · 테두리 · 보조 글자</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p data-theme-sample="plain">색을 정하지 않은 본문 글자는 범위의 foreground 를 따른다.</p>
              <p className="text-charcoal" data-theme-sample="charcoal">
                charcoal — 보조 글자
              </p>
              <p className="text-muted-foreground" data-theme-sample="muted">
                muted-foreground — 설명 글자
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button data-theme-sample="primary">기본</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">삭제</Button>
                <Button disabled>비활성</Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="theme-input">이름</Label>
                  <Input id="theme-input" placeholder="예: 주문 요약…" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="theme-input-invalid">오류</Label>
                  <Input id="theme-input-invalid" aria-invalid defaultValue="잘못된 값" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="theme-input-disabled">비활성</Label>
                  <Input id="theme-input-disabled" defaultValue="PRJ-01" disabled />
                </div>
              </div>
              <Textarea aria-label="메모 (어두운 범위)" placeholder="메모를 적습니다…" rows={2} />
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2">
                  <Checkbox aria-labelledby="theme-cb-label" defaultChecked />
                  <Label id="theme-cb-label">요구사항 정리</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch aria-labelledby="theme-switch-label" defaultChecked />
                  <Label id="theme-switch-label">자동 저장</Label>
                </div>
              </div>
              <Tabs defaultValue="sql" className="w-full">
                <TabsList>
                  <TabsTrigger value="sql">SQL</TabsTrigger>
                  <TabsTrigger value="plan">실행 계획</TabsTrigger>
                </TabsList>
                <TabsContent value="sql">
                  <p className="pt-2 text-sm text-charcoal">생성된 SQL 을 검토합니다.</p>
                </TabsContent>
                <TabsContent value="plan">
                  <p className="pt-2 text-sm text-charcoal">실행 계획을 봅니다.</p>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </ThemeScope>
      </Specimen>

      <Specimen name="theme-scope.tsx" state="상태 색 · 오류" span>
        <ThemeScope value="dark">
          <Card className="w-full">
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2" data-theme-sample="lozenges">
                <Lozenge>초안</Lozenge>
                <Lozenge tone="ok">승인</Lozenge>
                <Lozenge tone="info">검토 중</Lozenge>
                <Lozenge tone="warn">확인 필요</Lozenge>
                <Lozenge tone="danger">반려</Lozenge>
              </div>
              <div className="flex flex-wrap items-center gap-2" data-theme-sample="badges">
                <Badge variant="success">승인</Badge>
                <Badge variant="info">검토 중</Badge>
                <Badge variant="warning">확인 필요</Badge>
                <Badge variant="danger">반려</Badge>
                <Badge variant="destructive">Destructive</Badge>
              </div>
              <div className="flex flex-col gap-3" data-theme-sample="callouts">
                <ResultCallout tone="ok" title="승인 완료">
                  MS-02 마일스톤이 승인됐습니다.
                </ResultCallout>
                <ResultCallout tone="info" title="검토 중">
                  리뷰어 두 명이 보고 있습니다.
                </ResultCallout>
                <ResultCallout tone="warn" title="확인 필요">
                  마일스톤 연결을 확인합니다.
                </ResultCallout>
                <ResultCallout tone="danger" title="승인 차단">
                  리뷰어가 없으면 승인을 기록할 수 없습니다.
                </ResultCallout>
              </div>
              <Alert variant="destructive" data-theme-sample="alert">
                <AlertTitle>저장하지 못했습니다</AlertTitle>
                <AlertDescription>연결이 끊겼습니다. 다시 시도합니다.</AlertDescription>
              </Alert>
              <div data-theme-sample="field-error">
                <FormField label="완료 기준" required error="입력되지 않았습니다. 확인 필요로 남깁니다.">
                  <TextInput invalid defaultValue="" />
                </FormField>
              </div>
            </CardContent>
          </Card>
        </ThemeScope>
      </Specimen>

      <Specimen name="theme-scope.tsx" state="포털" span>
        <ThemeScope value="dark">
          <Card className="w-full">
            <CardContent className="flex flex-wrap items-center gap-2" data-theme-sample="portals">
              <Dialog>
                <DialogTrigger render={<Button variant="outline" />}>어두운 Dialog</DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>어두운 범위의 대화상자</DialogTitle>
                    <DialogDescription>연 곳의 범위를 따릅니다. Esc 로 닫습니다.</DialogDescription>
                  </DialogHeader>
                </DialogContent>
              </Dialog>
              <Popover>
                <PopoverTrigger render={<Button variant="outline" />}>어두운 Popover</PopoverTrigger>
                <PopoverContent>
                  <PopoverHeader>
                    <PopoverTitle>이 화면의 상태</PopoverTitle>
                    <PopoverDescription>한 단 밝은 면과 1px 테두리로 구분합니다.</PopoverDescription>
                  </PopoverHeader>
                </PopoverContent>
              </Popover>
              <Select items={STATUS_ITEMS} defaultValue="review">
                <SelectTrigger aria-label="작업 상태 (어두운 범위)" className="w-40">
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
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" />}>어두운 작업 메뉴</DropdownMenuTrigger>
                <DropdownMenuContent className="w-48">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>작업</DropdownMenuLabel>
                    <DropdownMenuItem>편집</DropdownMenuItem>
                    <DropdownMenuItem>복제</DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive">삭제</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger render={<Button variant="outline" />}>어두운 Tooltip</TooltipTrigger>
                  <TooltipContent>보조 설명</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </CardContent>
          </Card>
        </ThemeScope>
      </Specimen>

      <Specimen name="theme-scope.tsx" state="반전 면 · Google 버튼 · 코드" span>
        <ThemeScope value="dark">
          <Card className="w-full">
            <CardContent className="flex flex-col gap-4">
              <Card variant="dark" className="flex-row items-center gap-3 p-4" data-theme-sample="inverse">
                <p className="text-sm">반전 면 — 어두운 범위에서는 흰 면이 된다</p>
                <Button variant="on-dark" data-theme-sample="inverse-button">
                  Get Max
                </Button>
              </Card>
              <div className="flex flex-wrap items-center gap-2" data-theme-sample="google">
                <GoogleSignInButton />
                <GoogleSignInButton disabled />
              </div>
              <CodeViewer
                id="theme-sql"
                code={SQL}
                language="sql"
                filename="orders.sql"
                highlight={[3]}
              />
            </CardContent>
          </Card>
        </ThemeScope>
      </Specimen>

      {/* 여기서 켜면 카탈로그 전체가 어두워지므로 표본을 별도 화면에 둔다. */}
      <Specimen name="theme-scope.tsx" state="화면 전체 (별도 화면)" span>
        <TextLink href="/design/theme-page">화면 전체를 어둡게 한 표본 열기</TextLink>
      </Specimen>
    </Section>
  );
}
