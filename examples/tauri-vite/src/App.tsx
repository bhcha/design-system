import { useRef, useState } from "react";
import { Eraser, MessageSquare, MousePointer2, Shapes } from "lucide-react";
import { AppShell } from "@/components/ui/app-shell";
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
import { IconButton } from "@/components/ui/icon-button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SideNav, type SideNavActionItem } from "@/components/ui/side-nav";
import { SidePanel } from "@/components/ui/side-panel";
import { Textarea } from "@/components/ui/textarea";

/**
 * Tauri 데스크톱 앱 화면의 최소 예제.
 *
 * 라우터가 없다. 메뉴 선택 · 패널 여닫기 · 도구 선택은 전부 앱 상태(useState)다.
 * 화면은 디자인 시스템 컴포넌트를 조립만 한다 — 배치 · 간격 · 글자만 정하고,
 * 배경 · 테두리 · 곡률을 직접 입히지 않는다.
 * 캔버스 그리기와 대화 전송은 이 예제의 범위가 아니다. 실제 앱은 캔버스 자리에 자기 캔버스를 넣는다.
 * 캔버스 메뉴(ContextMenu)는 고른 명령과 처음 누른 뷰포트 좌표를 글자로 보여 주기만 한다.
 * 항목을 실제로 만들어 놓는 일과 뷰포트 좌표를 캔버스 좌표로 바꾸는 일은 앱의 몫이라 여기서 하지 않는다.
 */

const PROJECTS = [
  { id: "poster", label: "포스터 초안" },
  { id: "wireframe", label: "화면 설계" },
  { id: "diagram", label: "구성도" },
  { id: "archive", label: "보관함", disabled: true },
] as const satisfies readonly SideNavActionItem[];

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
  const canvasRef = useRef<HTMLDivElement>(null);

  const project = PROJECTS.find((p) => p.id === projectId) ?? PROJECTS[0];

  function pickShape(next: Shape) {
    setShape(next);
    setTool("shape");
    setShapeMenuOpen(false);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <GlobalNav
        brand="Canvas 예제"
        actions={
          <IconButton
            size="compact"
            aria-label="대화 패널"
            aria-pressed={panelOpen}
            onClick={() => setPanelOpen((open) => !open)}
          >
            <MessageSquare aria-hidden="true" />
          </IconButton>
        }
      />

      <AppShell
        sidebar={
          <SideNav
            groups={[
              {
                id: "projects",
                label: "프로젝트",
                items: PROJECTS.map((item) => ({ ...item, current: item.id === projectId })),
              },
            ]}
            onItemSelect={(item) => setProjectId(item.id)}
          />
        }
      >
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
              onMenuRequest={({ point, source, target }) => {
                const itemId =
                  target.closest("[data-canvas-item]")?.getAttribute("data-canvas-item") ?? null;
                // 두 번 클릭은 빈 곳에 추가하는 몸짓이다. 기존 항목 위에서는 무시한다.
                if (source === "double-click" && itemId) return;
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
                  <Badge data-canvas-item="sample" className="mt-3">
                    기존 항목
                  </Badge>
                </CardContent>
              </Card>
            </ContextMenuArea>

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
      </AppShell>
    </div>
  );
}
