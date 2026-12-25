import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cn } from "./utils";

const globals = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

describe("cn 충돌 해소", () => {
  it("크기와 색은 서로 다른 그룹이라 둘 다 살아남는다", () => {
    expect(cn("text-base", "text-charcoal")).toBe("text-base text-charcoal");
  });

  it("같은 크기 그룹이면 뒤가 이긴다", () => {
    expect(cn("text-base", "text-xl")).toBe("text-xl");
  });

  it("같은 색 그룹이면 뒤가 이긴다", () => {
    expect(cn("text-foreground", "text-charcoal")).toBe("text-charcoal");
    expect(cn("bg-background", "bg-muted")).toBe("bg-muted");
  });

  it("곡률 토큰이 서로 덮어쓴다", () => {
    expect(cn("rounded-lg", "rounded-full")).toBe("rounded-full");
  });

  it("역할 토큰을 기본 유틸리티나 다른 크기로 안전하게 덮어쓴다", () => {
    expect(cn("h-control", "h-auto")).toBe("h-auto");
    expect(cn("h-control", "h-control-sm")).toBe("h-control-sm");
    expect(cn("h-control", "h-control-md")).toBe("h-control-md");
    expect(cn("rounded-control", "rounded-search")).toBe("rounded-search");
    expect(cn("size-control", "size-8")).toBe("size-8");
    expect(cn("rounded-control", "rounded-full")).toBe("rounded-full");
    expect(cn("rounded-container", "rounded-inner")).toBe("rounded-inner");
    expect(cn("duration-fast", "duration-medium")).toBe("duration-medium");
    expect(cn("shadow-popover", "shadow-none")).toBe("shadow-none");
  });

  it("테두리 색과 테두리 굵기는 충돌하지 않는다", () => {
    expect(cn("border", "border-border")).toBe("border border-border");
  });
});

describe("진한 입력 테두리(border-input-strong)", () => {
  it("테두리 색으로 알아보아 뒤에 온 색이 지운다", () => {
    expect(cn("border border-input-strong", "border-transparent")).toBe("border border-transparent");
    expect(cn("border border-input-strong", "border-input")).toBe("border border-input");
  });

  it("테두리 굵기와는 함께 산다", () => {
    expect(cn("border border-input-strong", "border-0")).toBe("border-input-strong border-0");
  });
});

describe("design.md 고유 색도 색 그룹으로 합쳐진다", () => {
  it("on-dark 계열이 서로 덮어쓴다", () => {
    expect(cn("text-on-dark", "text-on-dark-mute")).toBe("text-on-dark-mute");
  });

  it("상태 색과 크기는 함께 산다", () => {
    expect(cn("text-xs", "text-status-warn")).toBe("text-xs text-status-warn");
  });
});

describe("globals.css 가 shadcn 시맨틱 토큰을 모두 선언한다", () => {
  it.each([
    "background",
    "foreground",
    "card",
    "popover",
    "primary",
    "primary-foreground",
    "secondary",
    "muted",
    "muted-foreground",
    "accent",
    "destructive",
    "border",
    "input",
    "ring",
  ])("--%s", (name) => {
    expect(globals).toMatch(new RegExp(`^\\s*--${name}:`, "m"));
    expect(globals).toContain(`--color-${name}: var(--${name});`);
  });
});
