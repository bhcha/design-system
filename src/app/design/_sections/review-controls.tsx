"use client";

import { useId, useState } from "react";
import { Bell, CalendarDays, ChevronDown, ChevronRight, Folder, House, Inbox, Users } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { ResultCallout } from "@/components/ui/result-callout";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton,
  SidebarMenuSubItem, SidebarProvider,
} from "@/components/ui/sidebar";
import { ToastNotification } from "@/components/ui/sonner";
import { Specimen } from "../_catalog";

function ButtonSamples() {
  const [alignment, setAlignment] = useState<string | null>(null);
  const [page, setPage] = useState<number | null>(null);
  return (
    <>
      <Specimen name="button-group.tsx" state="세 가지 크기 · 양끝 곡률" covers="button-group button">
        <div data-example="button-groups" className="flex w-full flex-col gap-3">
          {(["lg", "md", "xs"] as const).map((size) => (
            <ButtonGroup key={size} aria-label={`문단 정렬 ${size}`}>
              {["왼쪽", "가운데", "오른쪽"].map((value) => (
                <Button
                  key={value}
                  size={size}
                  variant={alignment === value ? "default" : "outline"}
                  aria-pressed={alignment === value}
                  onClick={() => setAlignment(value)}
                >
                  {value}
                </Button>
              ))}
            </ButtonGroup>
          ))}
        </div>
      </Specimen>
      <Specimen name="button-group.tsx" state="도구 모음 · 단일 버튼" covers="button-group button">
        <div data-example="button-toolbar" className="flex w-full flex-wrap gap-2">
          {[[1, 2, 3, 4], [5, 6, 7], [8]].map((pages) => (
            <ButtonGroup key={pages[0]} aria-label={pages.length === 1 ? "부록" : `제${pages[0] === 1 ? 1 : 2}장`}>
              {pages.map((number) => (
                <Button
                  key={number}
                  variant={page === number ? "default" : "outline"}
                  size="icon-sm"
                  aria-label={`${number}쪽`}
                  aria-current={page === number ? "page" : undefined}
                  onClick={() => setPage(number)}
                >
                  {number}
                </Button>
              ))}
            </ButtonGroup>
          ))}
        </div>
      </Specimen>
    </>
  );
}

const notification = {
  title: "새 소식",
  description: "주말 전시회 초대장이 도착했습니다.",
};

function Notifications() {
  const [preview, setPreview] = useState(true);
  return (
    <>
      <Specimen name="한 줄 상태 안내" state="안내 · 중립 · 성공 · 경고 · 오류" covers="result-callout alert">
        <div data-example="inline-alerts" className="flex w-full flex-col gap-3">
          <ResultCallout layout="inline" tone="info" title="안내">새 전시 일정이 공개됐습니다.</ResultCallout>
          <ResultCallout layout="inline" title="참고">초대장은 한 명당 두 장까지 보낼 수 있습니다.</ResultCallout>
          <ResultCallout layout="inline" tone="ok" title="완료">참가 신청이 접수됐습니다.</ResultCallout>
          <ResultCallout layout="inline" tone="warn" title="마감 임박">남은 좌석이 세 자리입니다.</ResultCallout>
          <ResultCallout layout="inline" tone="danger" title="전송 실패">메일 주소를 확인하세요.</ResultCallout>
        </div>
      </Specimen>
      <Specimen
        name="sonner.tsx" state="종 · 남은 시간 · 닫기" covers="sonner button"
        note="위 알림은 멈춘 미리보기입니다. 알림 띄우기를 누르면 5초 동안 표시됩니다. 알림에 포인터나 키보드 포커스를 두면 시간이 멈춥니다."
      >
        <div data-example="timed-toast" className="flex w-full max-w-88 flex-col items-start gap-3">
          {preview && <ToastNotification {...notification} paused onDismiss={() => setPreview(false)} />}
          <div className="flex flex-wrap gap-2">
            <Button
              data-show-toast=""
              onClick={() => toast.custom(
                (id) => <ToastNotification {...notification} onDismiss={() => toast.dismiss(id)} />,
                { duration: Infinity },
              )}
            >
              <Bell aria-hidden="true" />알림 띄우기
            </Button>
            {!preview && <Button variant="outline" onClick={() => setPreview(true)}>미리보기 복원</Button>}
          </div>
        </div>
      </Specimen>
    </>
  );
}

function WorkspaceMenu() {
  const [expanded, setExpanded] = useState(true);
  const [current, setCurrent] = useState("홈");
  const subId = useId();

  function item(label: string, Icon: typeof House, count?: number) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          isActive={current === label}
          aria-current={current === label ? "page" : undefined}
          onClick={() => setCurrent(label)}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </SidebarMenuButton>
        {count !== undefined && <SidebarMenuBadge>{count}</SidebarMenuBadge>}
      </SidebarMenuItem>
    );
  }

  return (
    <Specimen name="sidebar.tsx" state="넓은 간격 · 메뉴와 하위 메뉴" covers="sidebar avatar">
      <SidebarProvider data-example="spacious-sidebar" className="min-h-0 w-64 max-w-full">
        <Sidebar size="lg" collapsible="none" className="h-auto w-full">
          <SidebarHeader>
            <Avatar size="xl" aria-hidden="true"><AvatarFallback tone="violet">봄</AvatarFallback></Avatar>
            <div>
              <p className="font-semibold">봄 전시 기획팀</p>
              <p className="text-sm text-muted-foreground">공동 작업 공간</p>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>바로가기</SidebarGroupLabel>
              <SidebarMenu>
                {item("홈", House)}
                {item("전시 일정", CalendarDays)}
                {item("참가 신청서 접수함", Inbox, 128)}
              </SidebarMenu>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>기획 관리</SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    aria-expanded={expanded}
                    aria-controls={expanded ? subId : undefined}
                    onClick={() => setExpanded(!expanded)}
                  >
                    <Folder aria-hidden="true" />
                    <span className="flex flex-1 items-center justify-between">
                      전시 자료
                      {expanded ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                    </span>
                  </SidebarMenuButton>
                  {expanded && (
                    <SidebarMenuSub id={subId}>
                      {["작품 목록", "공간 배치도"].map((label) => (
                        <SidebarMenuSubItem key={label}>
                          <SidebarMenuSubButton
                            render={<Button variant="ghost" size="md" type="button" />}
                            className="w-full justify-start"
                            isActive={current === label}
                            aria-current={current === label ? "page" : undefined}
                            onClick={() => setCurrent(label)}
                          >
                            <span>{label}</span>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  )}
                </SidebarMenuItem>
                {item("참여 작가", Users)}
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>
      </SidebarProvider>
    </Specimen>
  );
}

export function ReviewControls() {
  return (
    <>
      <ButtonSamples />
      <Notifications />
      <WorkspaceMenu />
    </>
  );
}
