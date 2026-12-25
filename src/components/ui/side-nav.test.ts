import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("side-nav · app-shell — 새 화면에서 쓰지 않는다(이슈 #85)", () => {
  it.each(["side-nav", "app-shell"])("%s 의 머리 주석 첫 줄이 대신 쓸 것을 적는다", (name) => {
    const [, first] = read(`src/components/ui/${name}.tsx`).match(/\/\*\*\n \* (.+)/) ?? [];
    expect(first).toMatch(/새 화면에서 쓰지 않는다\. 대신 sidebar/);
  });

  it("README 가 두 컴포넌트를 새로 쓰지 않는다고 적는다", () => {
    expect(read("README.md")).toContain("`AppShell`·`SideNav`는 새 화면에서 쓰지 않는다. 대신 `sidebar`를 쓴다.");
  });

  it("예제의 캔버스 화면은 sidebar 로 그린다", () => {
    const app = read("examples/tauri-vite/src/App.tsx");
    expect(app).toContain('from "@/components/ui/sidebar"');
    expect(app).not.toMatch(/components\/ui\/(side-nav|app-shell)"/);
  });
});
