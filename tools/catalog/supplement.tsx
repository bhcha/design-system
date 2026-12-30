"use client";

import { useState, type ReactNode } from "react";
import { Archive, Images, Minus, Plus } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@/components/ui/button-group";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { ChoiceCardLink } from "@/components/ui/choice-card";
import {
  Combobox, ComboboxCollection, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput,
  ComboboxItem, ComboboxLabel, ComboboxList, ComboboxSeparator,
} from "@/components/ui/combobox";
import { DataGrid } from "@/components/ui/data-grid";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { FaqRow } from "@/components/ui/faq-row";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSeparator, FieldSet, FieldTitle } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupTextarea } from "@/components/ui/input-group";
import { Item, ItemActions, ItemContent, ItemDescription, ItemFooter, ItemHeader, ItemTitle } from "@/components/ui/item";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { MillerItemBody } from "@/components/ui/miller-columns";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import {
  NavigationMenu, NavigationMenuContent, NavigationMenuIndicator, NavigationMenuItem,
  NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { OptionChipLink } from "@/components/ui/option-chip";
import { FeatureBullet } from "@/components/ui/pricing-card";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  Sidebar, SidebarGroup, SidebarGroupAction, SidebarGroupLabel, SidebarHeader, SidebarInput,
  SidebarMenu, SidebarMenuItem, SidebarMenuSkeleton, SidebarProvider,
} from "@/components/ui/sidebar";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ColorSample, SpaceSample } from "@/components/ui/token-sample";
import { Tone } from "@/components/ui/tone";

type ExampleProps = {
  "data-specimen": string;
  "data-specimen-state": string;
  "data-covers": string;
  "data-exports": string;
  children: ReactNode;
  frame?: boolean;
};

// 포털과 문서 전체에 적용되는 Tone은 별도 문서에 그린다. 둘을 한 문서에 두면 다른 표본도 바뀐다.
function Example({ children, frame, ...attrs }: ExampleProps) {
  const url = new URL(window.location.href);
  const name = attrs["data-specimen"];
  if (url.searchParams.has("catalog-frame")) {
    if (!frame || url.searchParams.get("catalog-frame") !== name) return null;
    return <div data-catalog-ready="" className="grid gap-3 p-4">{children}</div>;
  }
  url.searchParams.set("catalog-frame", name);
  url.hash = "";
  return (
    <section {...attrs} className="grid min-w-0 gap-4 p-4">
      <h2 className="flex flex-wrap items-baseline gap-2 text-sm font-medium">
        {name}
        <span className="text-xs font-normal text-muted-foreground">{attrs["data-specimen-state"]}</span>
      </h2>
      {frame ? <iframe data-catalog-frame="" src={url.href} title={name} className="h-80 w-full" /> : children}
    </section>
  );
}

const sections = [
  { label: "전시실", items: ["소장품", "기획전"] },
  { label: "수장고", items: ["입고 대기", "보존 처리"] },
];
const shelves = Array.from({ length: 20 }, (_, index) => "보관함 " + String(index + 1).padStart(2, "0"));
const day = new Date(2026, 8, 14);

export default function Supplement() {
  const [selected, setSelected] = useState<Date | undefined>(day);
  const [copies, setCopies] = useState(2);
  const [comment, setComment] = useState("사진의 왼쪽에 보이는 인물");
  const [confirm, setConfirm] = useState(true);
  const [loading, setLoading] = useState(true);
  return (
    <>
      <Example
        data-specimen="breadcrumb.tsx"
        data-specimen-state="중간 경로 생략"
        data-covers="breadcrumb"
        data-exports="breadcrumb/Breadcrumb breadcrumb/BreadcrumbList breadcrumb/BreadcrumbItem breadcrumb/BreadcrumbEllipsis breadcrumb/BreadcrumbSeparator breadcrumb/BreadcrumbPage"
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>소장품</BreadcrumbItem><BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbEllipsis /></BreadcrumbItem><BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>사진 자료</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Example>

      <Example
        data-specimen="button-group.tsx"
        data-specimen-state="인쇄 매수"
        data-covers="button-group button"
        data-exports="button-group/ButtonGroup button-group/ButtonGroupText button-group/ButtonGroupSeparator button/Button"
      >
        <ButtonGroup aria-label="인쇄 매수" className="justify-self-start">
          <ButtonGroupText>{copies}매</ButtonGroupText>
          <Button variant="outline" aria-label="한 매 줄이기" disabled={copies === 1} onClick={() => setCopies(copies - 1)}><Minus /></Button>
          <ButtonGroupSeparator />
          <Button variant="outline" aria-label="한 매 늘리기" onClick={() => setCopies(copies + 1)}><Plus /></Button>
        </ButtonGroup>
      </Example>

      <Example
        data-specimen="choice-card.tsx · option-chip.tsx"
        data-specimen-state="링크로 보기와 분류 선택"
        data-covers="choice-card option-chip"
        data-exports="choice-card/ChoiceCardLink choice-card/ChoiceCardBody option-chip/OptionChipLink"
      >
        <div id="objects" className="flex flex-wrap gap-2">
          <OptionChipLink size="compact" href="#objects" count={124} selected>전체</OptionChipLink>
          <OptionChipLink size="compact" href="#photos" count={18}>사진</OptionChipLink>
        </div>
        <ChoiceCardLink id="photos" href="#objects" title="사진 자료" description="촬영 장소와 연도를 함께 표시" selected />
      </Example>

      <Example
        data-specimen="field.tsx · input-group.tsx"
        data-specimen-state="분류 · 설명 · 입력 오류"
        data-covers="field native-select input-group"
        data-exports="field/FieldSet field/FieldGroup field/FieldLegend field/Field field/FieldLabel field/FieldContent field/FieldTitle field/FieldSeparator field/FieldError native-select/NativeSelect native-select/NativeSelectOptGroup native-select/NativeSelectOption input-group/InputGroup input-group/InputGroupTextarea input-group/InputGroupAddon input-group/InputGroupText input-group/InputGroupButton"
      >
        <FieldSet>
          <FieldLegend>작품 정보</FieldLegend>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="collection">분류</FieldLabel>
              <NativeSelect id="collection">
                <NativeSelectOptGroup label="기록물">
                  <NativeSelectOption>사진</NativeSelectOption>
                  <NativeSelectOption>문서</NativeSelectOption>
                </NativeSelectOptGroup>
                <NativeSelectOptGroup label="미술품"><NativeSelectOption>회화</NativeSelectOption></NativeSelectOptGroup>
              </NativeSelect>
            </Field>
            <FieldSeparator />
            <Field data-invalid={comment.length < 20 || undefined}>
              <FieldContent>
                <FieldTitle id="caption">대체 설명</FieldTitle>
                <InputGroup>
                  <InputGroupTextarea
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    aria-labelledby="caption"
                    aria-invalid={comment.length < 20}
                    aria-describedby={comment.length < 20 ? "caption-error" : undefined}
                  />
                  <InputGroupAddon align="block-end">
                    <InputGroupText>{comment.length}자</InputGroupText>
                    <InputGroupButton className="ml-auto" onClick={() => setComment("")}>지우기</InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                {comment.length < 20 && <FieldError id="caption-error">20자 이상 입력하세요.</FieldError>}
              </FieldContent>
            </Field>
          </FieldGroup>
        </FieldSet>
      </Example>

      <Example
        data-specimen="empty.tsx"
        data-specimen-state="비어 있는 보관함"
        data-covers="empty"
        data-exports="empty/Empty empty/EmptyHeader empty/EmptyMedia empty/EmptyTitle empty/EmptyContent"
      >
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Images aria-hidden /></EmptyMedia>
            <EmptyTitle>사진이 없습니다</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>가져온 사진은 여기에 표시됩니다.</EmptyContent>
        </Empty>
      </Example>

      <Example
        data-specimen="item.tsx · kbd.tsx"
        data-specimen-state="소장품 정보와 단축키"
        data-covers="item kbd"
        data-exports="item/Item item/ItemHeader item/ItemContent item/ItemTitle item/ItemDescription item/ItemActions item/ItemFooter kbd/KbdGroup kbd/Kbd"
      >
        <Item variant="outline">
          <ItemHeader>사진 자료 · 018</ItemHeader>
          <ItemContent>
            <ItemTitle>한강의 아침</ItemTitle>
            <ItemDescription>1978년 · 흑백 사진</ItemDescription>
          </ItemContent>
          <ItemActions><KbdGroup aria-label="원본 열기"><Kbd>⌘</Kbd><Kbd>O</Kbd></KbdGroup></ItemActions>
          <ItemFooter>서울 · 작가 미상</ItemFooter>
        </Item>
      </Example>

      <Example
        data-specimen="table.tsx"
        data-specimen-state="장르별 수량과 합계"
        data-covers="table"
        data-exports="table/Table table/TableHeader table/TableRow table/TableHead table/TableBody table/TableCell table/TableFooter"
      >
        <Table aria-label="장르별 수량">
          <TableHeader><TableRow><TableHead>장르</TableHead><TableHead className="text-right">수량</TableHead></TableRow></TableHeader>
          <TableBody>
            <TableRow><TableCell>사진</TableCell><TableCell className="text-right">18</TableCell></TableRow>
            <TableRow><TableCell>회화</TableCell><TableCell className="text-right">106</TableCell></TableRow>
          </TableBody>
          <TableFooter><TableRow><TableCell>합계</TableCell><TableCell className="text-right">124</TableCell></TableRow></TableFooter>
        </Table>
      </Example>

      <Example
        data-specimen="sidebar.tsx"
        data-specimen-state="검색 · 보조 동작 · 불러오는 중"
        data-covers="sidebar"
        data-exports="sidebar/SidebarProvider sidebar/Sidebar sidebar/SidebarHeader sidebar/SidebarInput sidebar/SidebarGroup sidebar/SidebarGroupLabel sidebar/SidebarGroupAction sidebar/SidebarMenu sidebar/SidebarMenuItem sidebar/SidebarMenuSkeleton"
      >
        <SidebarProvider className="min-h-0">
          <Sidebar collapsible="none" className="max-w-full">
            <SidebarHeader><SidebarInput aria-label="보관함 검색" placeholder="보관함 검색" /></SidebarHeader>
            <SidebarGroup>
              <SidebarGroupLabel>보관함</SidebarGroupLabel>
              <SidebarGroupAction aria-label="불러오기 상태 전환" onClick={() => setLoading(!loading)}><Plus /></SidebarGroupAction>
              <SidebarMenu aria-busy={loading}>
                <SidebarMenuItem>
                  {/* 임의로 달라지는 너비는 동일한 비교 조건으로 고정한다. */}
                  {loading ? <SidebarMenuSkeleton showIcon className="[&_[data-sidebar=menu-skeleton-text]]:max-w-36" /> : "사진 자료"}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </Sidebar>
        </SidebarProvider>
      </Example>

      <Example
        data-specimen="calendar.tsx"
        data-specimen-state="선택한 날짜"
        data-covers="calendar"
        data-exports="calendar/Calendar calendar/CalendarDayButton"
      >
        <Calendar mode="single" today={day} defaultMonth={day} selected={selected} onSelect={setSelected} components={{ DayButton: CalendarDayButton }} />
      </Example>

      <Example
        data-specimen="data-grid.tsx · miller-columns.tsx"
        data-specimen-state="기존 화면용 · 새 화면에서는 Table 사용"
        data-covers="data-grid miller-columns"
        data-exports="data-grid/DataGrid miller-columns/MillerItemBody"
      >
        <DataGrid
          label="소장품 목록"
          rows={["사진", "회화"]}
          selectedId="사진"
          getRowId={(name) => name}
          columns={[{ key: "name", header: "장르", cell: (name) => name }]}
        />
        <MillerItemBody item={{ id: "P-018", overline: "P-018", label: "한강의 아침", meta: "1978년 · 사진" }} />
      </Example>

      <Example
        data-specimen="progress.tsx · scroll-area.tsx"
        data-specimen-state="진행률과 보관함 목록"
        data-covers="progress scroll-area"
        data-exports="progress/Progress progress/ProgressLabel progress/ProgressValue progress/ProgressTrack progress/ProgressIndicator scroll-area/ScrollArea scroll-area/ScrollBar"
      >
        <Progress value={65}><ProgressLabel>등록 진행률</ProgressLabel><ProgressValue /></Progress>
        <ScrollArea className="h-28" scrollbarGutter="stable">
          <ol className="grid gap-2 text-sm">{shelves.map((name) => <li key={name}>{name}</li>)}</ol>
        </ScrollArea>
      </Example>

      <Example
        data-specimen="faq-row.tsx · pricing-card.tsx"
        data-specimen-state="문답과 혜택 목록"
        data-covers="faq-row pricing-card"
        data-exports="faq-row/FaqRow pricing-card/FeatureBullet"
      >
        <dl><FaqRow question="소장품을 볼 수 있나요?" answer="예약 후 열람실에서 보실 수 있습니다." /></dl>
        <ul><FeatureBullet>한 번에 최대 다섯 작품 열람</FeatureBullet></ul>
      </Example>

      <Example
        data-specimen="token-sample.tsx"
        data-specimen-state="색상과 간격 토큰"
        data-covers="token-sample"
        data-exports="token-sample/ColorSample token-sample/SpaceSample"
      >
        <div className="flex flex-wrap gap-4">
          {(["background", "foreground", "primary", "border"] as const).map((token) => (
            <div key={token} className="grid justify-items-center gap-2 text-xs"><ColorSample token={token} />{token}</div>
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          {(["xxs", "xs", "sm", "md", "lg", "xl", "xxl", "section"] as const).map((step) => (
            <div key={step} className="grid justify-items-center gap-2 text-xs"><SpaceSample step={step} />{step}</div>
          ))}
        </div>
      </Example>

      <Example frame
        data-specimen="tone.tsx"
        data-specimen-state="앱 톤 · 독립 화면"
        data-covers="tone item button"
        data-exports="tone/Tone item/Item item/ItemContent item/ItemTitle item/ItemDescription item/ItemActions button/Button"
      >
        <Tone value="app">
          <Item variant="outline">
            <ItemContent><ItemTitle>열람 예약</ItemTitle><ItemDescription>9월 14일 오후 2시</ItemDescription></ItemContent>
            <ItemActions><Button disabled>예약 완료</Button></ItemActions>
          </Item>
        </Tone>
      </Example>

      <Example frame
        data-specimen="alert-dialog.tsx"
        data-specimen-state="아이콘이 있는 확인 창"
        data-covers="alert-dialog button"
        data-exports="alert-dialog/AlertDialog alert-dialog/AlertDialogTrigger alert-dialog/AlertDialogContent alert-dialog/AlertDialogPortal alert-dialog/AlertDialogOverlay alert-dialog/AlertDialogHeader alert-dialog/AlertDialogMedia alert-dialog/AlertDialogTitle alert-dialog/AlertDialogDescription alert-dialog/AlertDialogFooter alert-dialog/AlertDialogCancel alert-dialog/AlertDialogAction button/Button"
      >
        <AlertDialog open={confirm} onOpenChange={setConfirm}>
          <AlertDialogTrigger render={<Button />}>자료 보관</AlertDialogTrigger>
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogMedia><Archive aria-hidden /></AlertDialogMedia>
              <AlertDialogTitle>이 사진을 보관할까요?</AlertDialogTitle>
              <AlertDialogDescription>목록에서 사라지고 보관함으로 이동합니다.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>취소</AlertDialogCancel>
              <AlertDialogAction onClick={() => setConfirm(false)}>보관</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Example>

      <Example frame
        data-specimen="dialog.tsx"
        data-specimen-state="대화상자와 닫기"
        data-covers="dialog button"
        data-exports="dialog/Dialog dialog/DialogTrigger dialog/DialogContent dialog/DialogPortal dialog/DialogOverlay dialog/DialogHeader dialog/DialogTitle dialog/DialogDescription dialog/DialogFooter dialog/DialogClose button/Button"
      >
        <Dialog defaultOpen>
          <DialogTrigger render={<Button />}>열람 안내</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>열람 안내</DialogTitle>
              <DialogDescription>예약한 시각에 1층 안내 데스크로 오세요.</DialogDescription>
            </DialogHeader>
            <DialogFooter><DialogClose render={<Button />}>확인</DialogClose></DialogFooter>
          </DialogContent>
        </Dialog>
      </Example>

      <Example frame
        data-specimen="sheet.tsx"
        data-specimen-state="하단 동작과 닫기"
        data-covers="sheet button"
        data-exports="sheet/Sheet sheet/SheetTrigger sheet/SheetContent sheet/SheetHeader sheet/SheetTitle sheet/SheetDescription sheet/SheetFooter sheet/SheetClose button/Button"
      >
        <Sheet defaultOpen>
          <SheetTrigger render={<Button />}>사진 정보</SheetTrigger>
          <SheetContent>
            <SheetHeader><SheetTitle>한강의 아침</SheetTitle><SheetDescription>1978년 · 흑백 사진</SheetDescription></SheetHeader>
            <SheetFooter><SheetClose render={<Button />}>확인</SheetClose></SheetFooter>
          </SheetContent>
        </Sheet>
      </Example>

      <Example frame
        data-specimen="drawer.tsx"
        data-specimen-state="기존 화면용 · 하단 손잡이"
        data-covers="drawer button"
        data-exports="drawer/Drawer drawer/DrawerTrigger drawer/DrawerPortal drawer/DrawerOverlay drawer/DrawerContent drawer/DrawerSwipeHandle drawer/DrawerHeader drawer/DrawerTitle drawer/DrawerDescription drawer/DrawerFooter drawer/DrawerClose button/Button"
      >
        <Drawer defaultOpen showSwipeHandle>
          <DrawerTrigger render={<Button />}>열람 시간</DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>열람 시간</DrawerTitle>
              <DrawerDescription>화요일부터 금요일까지 오후 2시–5시</DrawerDescription>
            </DrawerHeader>
            <DrawerFooter className="pt-4"><DrawerClose render={<Button />}>확인</DrawerClose></DrawerFooter>
          </DrawerContent>
        </Drawer>
      </Example>

      <Example frame
        data-specimen="combobox.tsx"
        data-specimen-state="보관 위치 그룹 검색"
        data-covers="combobox"
        data-exports="combobox/Combobox combobox/ComboboxInput combobox/ComboboxTrigger combobox/ComboboxContent combobox/ComboboxList combobox/ComboboxGroup combobox/ComboboxLabel combobox/ComboboxCollection combobox/ComboboxSeparator combobox/ComboboxItem combobox/ComboboxEmpty"
      >
        <Combobox items={sections} defaultOpen>
          <ComboboxInput aria-label="보관 위치 검색" placeholder="위치 검색" />
          <ComboboxContent>
            <ComboboxEmpty>검색 결과 없음</ComboboxEmpty>
            <ComboboxList>
              {(group: typeof sections[number], index) => (
                <ComboboxGroup key={group.label} items={group.items}>
                  {index > 0 && <ComboboxSeparator />}
                  <ComboboxLabel>{group.label}</ComboboxLabel>
                  <ComboboxCollection>
                    {(item: string) => <ComboboxItem key={item} value={item}>{item}</ComboboxItem>}
                  </ComboboxCollection>
                </ComboboxGroup>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </Example>

      <Example frame
        data-specimen="dropdown-menu.tsx"
        data-specimen-state="메뉴 포털"
        data-covers="dropdown-menu button"
        data-exports="dropdown-menu/DropdownMenu dropdown-menu/DropdownMenuTrigger dropdown-menu/DropdownMenuPortal dropdown-menu/DropdownMenuContent dropdown-menu/DropdownMenuItem button/Button"
      >
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger render={<Button variant="outline" />}>사진 정렬</DropdownMenuTrigger>
          <DropdownMenuPortal>
            <DropdownMenuContent>
              <DropdownMenuItem>작품명순</DropdownMenuItem>
              <DropdownMenuItem>제작 연도순</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenuPortal>
        </DropdownMenu>
      </Example>

      <Example frame
        data-specimen="select.tsx"
        data-specimen-state="구분선과 위아래 스크롤"
        data-covers="select"
        data-exports="select/Select select/SelectTrigger select/SelectValue select/SelectContent select/SelectScrollUpButton select/SelectScrollDownButton select/SelectSeparator select/SelectItem"
      >
        <Select defaultOpen defaultValue={shelves[8]}>
          <SelectTrigger aria-label="보관함"><SelectValue /></SelectTrigger>
          {/* 위아래 화살표는 Base UI가 측정하는 목록 자체에 스크롤이 있을 때만 표시된다. */}
          <SelectContent alignItemWithTrigger={false} className="[&_[role=listbox]]:max-h-48 [&_[role=listbox]]:overflow-y-auto">
            {shelves.slice(0, 7).map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
            <SelectSeparator />
            {shelves.slice(7).map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Example>

      <Example frame
        data-specimen="navigation-menu.tsx"
        data-specimen-state="선택한 메뉴와 위치 표시"
        data-covers="navigation-menu"
        data-exports="navigation-menu/NavigationMenu navigation-menu/NavigationMenuList navigation-menu/NavigationMenuItem navigation-menu/NavigationMenuIndicator navigation-menu/NavigationMenuTrigger navigation-menu/NavigationMenuContent navigation-menu/NavigationMenuLink navigation-menu/NavigationMenuPositioner"
      >
        <NavigationMenu aria-label="자료실" defaultValue="archive">
          <NavigationMenuList>
            <NavigationMenuItem value="archive">
              <NavigationMenuTrigger>자료실</NavigationMenuTrigger>
              <NavigationMenuIndicator />
              <NavigationMenuContent>
                <NavigationMenuLink href="#photos">사진 자료</NavigationMenuLink>
                <NavigationMenuLink href="#objects">전체 소장품</NavigationMenuLink>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </Example>
    </>
  );
}
