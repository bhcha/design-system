import { useState, type ReactNode } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DefinitionList } from "@/components/ui/definition-list";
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
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { InstallSnippet } from "@/components/ui/install-snippet";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Label } from "@/components/ui/label";
import { RadioCard } from "@/components/ui/radio-card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * 보증 목록 화면 — #23 에서 STATIC_TARGETS 에 더한 스물일곱 항목을 한 번씩 그린다.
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
      </main>
      <Toaster />
    </TooltipProvider>
  );
}
