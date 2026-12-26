import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Density } from "@/components/ui/density";
import { FormField } from "@/components/ui/form-field";
import { InstallSnippet } from "@/components/ui/install-snippet";
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { RadiusSample } from "@/components/ui/token-sample";
import { Grid, Section, Specimen } from "../_catalog";

/** 서버에서 조립하는 표본: FormField 연결도 실제 RSC 경계를 거쳐 검증한다. */
export function RefinementsSection() {
  return (
    <Section id="astryx" title="곡률과 컨트롤 크기" note="Astryx의 세부 규칙을 현재 팔레트에 맞춰 적용했다. 간격 밀도와 컨트롤 크기는 따로 관리하며, 터치 환경에서는 실제 레이아웃을 넓힌다.">
      <Grid>
        <Specimen name="token-sample.tsx" state="역할별 곡률">
          {(["inner", "control", "container", "full"] as const).map((radius, index) => (
            <div key={radius} className="flex flex-col gap-2">
              <RadiusSample radius={radius} />
              <span className="text-sm">{["내부 4px", "컨트롤 8px", "컨테이너 12px", "원형·칩"][index]}</span>
            </div>
          ))}
        </Specimen>
        <Specimen name="card.tsx" state="평평한 기본 카드">
          <Card className="w-full">
            <CardHeader><CardTitle>기존 표면과 색</CardTitle></CardHeader>
            <CardContent>카드는 테두리로 구분하고, 메뉴·모달에만 그림자를 쓴다.</CardContent>
          </Card>
        </Specimen>
        <Specimen name="control-size" state="32 / 36 / 40" span>
          <div className="flex w-full flex-col gap-4">
            {(["compact", "default", "roomy"] as const).map((size) => (
              <div key={size} data-control-size={size} className="flex flex-wrap items-center gap-3">
                <Button size={size === "compact" ? "sm" : size === "roomy" ? "lg" : "default"}>{size} 실행</Button>
                <Input
                  aria-label={`${size} 입력`}
                  placeholder="입력"
                  className={size === "compact" ? "h-control-sm w-44" : size === "roomy" ? "h-control-lg w-44" : "w-44"}
                />
                <NativeSelect
                  size={size === "compact" ? "sm" : size === "roomy" ? "lg" : "default"}
                  aria-label={`${size} 선택`}
                  className="w-44"
                >
                  <option>선택</option>
                </NativeSelect>
              </div>
            ))}
          </div>
        </Specimen>
        <Specimen name="control-size" state="compact 밀도">
          <Density value="compact">
            <div className="flex flex-wrap items-center gap-3">
              <Button>밀도 기본</Button>
              <Button size="lg">명시적 roomy</Button>
              <Input aria-label="밀도 입력" placeholder="간격과 크기를 분리" className="w-44" />
            </div>
          </Density>
        </Specimen>
        <Specimen name="form-field.tsx" state="서버 조합">
          <div className="flex w-full flex-col gap-3">
            <FormField label="서버 조합 입력" hint="서버에서 연결한 도움말입니다." required>
              <Input id="server-field-input" aria-describedby="server-field-external" required name="server-field" />
            </FormField>
            <p id="server-field-external" className="text-sm text-charcoal">호출자의 설명도 보존합니다.</p>
            <FormField label="서버 조합 선택" error="항목을 선택해 주세요.">
              <NativeSelect className="w-full" defaultValue=""><option value="">선택 전</option><option value="a">A</option></NativeSelect>
            </FormField>
          </div>
        </Specimen>
        <Specimen
          name="install-snippet.tsx · form-field.tsx · sidebar.tsx"
          state="labels 로 글자 바꾸기"
          span
          note="labels 를 주지 않으면 한글 기본값이다. 서버 컴포넌트에서 글자만 넘긴다."
        >
          <div className="flex w-full flex-col gap-3">
            <InstallSnippet
              command="npm run build"
              labels={{ copy: "Copy command", copied: "Copied", failed: "Copy failed" }}
            />
            <FormField label="Project name" required labels={{ required: "Required" }}>
              <Input name="labels-field" />
            </FormField>
            {/* 넓은 창에서는 늘 접혀 보이지 않는다. 좁은 창에서 버튼을 누르면 이름을 바꾼 서랍이 열린다. */}
            <SidebarProvider open={false} className="min-h-0">
              <SidebarTrigger labels={{ toggle: "Toggle sidebar" }} />
              <Sidebar labels={{ mobileTitle: "Settings menu", mobileDescription: "Choose a settings page." }}>
                <SidebarContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive>General</SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton>Account</SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarContent>
              </Sidebar>
            </SidebarProvider>
          </div>
        </Specimen>
      </Grid>
    </Section>
  );
}
