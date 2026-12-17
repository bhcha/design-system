import { useState } from "react";
import { Eraser, MessageSquare, MousePointer2, Shapes } from "lucide-react";
import { AppShell } from "@/components/ui/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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

export function App() {
  const [projectId, setProjectId] = useState<string>(PROJECTS[0].id);
  const [panelOpen, setPanelOpen] = useState(true);
  const [tool, setTool] = useState<Tool>("select");
  const [shape, setShape] = useState<Shape>("rect");
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);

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

            <Card data-testid="canvas" className="min-h-96">
              <CardContent className="flex flex-col gap-1">
                <p>캔버스 자리</p>
                <p className="text-sm text-charcoal">
                  프로젝트: <span data-testid="canvas-project">{project.label}</span> · 도구:{" "}
                  <span data-testid="canvas-tool">
                    {tool === "select" ? "선택" : `도형(${SHAPES[shape]})`}
                  </span>
                </p>
              </CardContent>
            </Card>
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
