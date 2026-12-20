import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buttonVariants } from "./button-variants";
import { googleSignInLabel } from "./google-sign-in-button";
import { cn } from "@/lib/utils";

// 기대값은 모두 손으로 적은 글자다 — 피검사 함수나 토큰 파일로 계산하지 않는다.

const globals = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

describe("googleSignInLabel", () => {
  it("action 마다 기본 한국어 문구를 고른다", () => {
    expect(googleSignInLabel("signin")).toBe("Google 계정으로 로그인");
    expect(googleSignInLabel("signup")).toBe("Google 계정으로 가입");
    expect(googleSignInLabel("continue")).toBe("Google 계정으로 계속하기");
  });

  it("labels 가 그 action 의 문구만 바꾼다", () => {
    expect(googleSignInLabel("signin", { signin: "Sign in with Google" })).toBe("Sign in with Google");
    expect(googleSignInLabel("continue", { signin: "Sign in with Google" })).toBe("Google 계정으로 계속하기");
  });

  it("빈 글자 · 공백뿐인 글자는 기본 문구로 돌아간다(이름 없는 버튼이 되지 않는다)", () => {
    expect(googleSignInLabel("signin", { signin: "" })).toBe("Google 계정으로 로그인");
    expect(googleSignInLabel("signin", { signin: "   " })).toBe("Google 계정으로 로그인");
  });
});

describe("globals.css 의 Google 버튼 자산", () => {
  it("브랜드 색 토큰이 Google 지침의 Light · Neutral 값이다", () => {
    const declared = [...globals.matchAll(/^\s*--color-brand-google-([a-z-]+):\s*([^;]+);/gim)].map(
      ([, name, value]) => [name, value.trim().toLowerCase()],
    );
    expect(declared).toEqual([
      ["fill", "#ffffff"],
      ["stroke", "#747775"],
      ["ink", "#1f1f1f"],
      ["neutral", "#f2f2f2"],
    ]);
    // 위 정규식이 놓치는 꼴(같은 줄 두 선언 등)까지 세어 정확히 넷인지 본다.
    expect(globals.match(/--color-brand-google-/g)).toHaveLength(4);
  });

  it("로고 자산이 Google 묶음에서 떼어 낸 바이트 그대로다", () => {
    const start = globals.indexOf("@utility ui-google-mark {");
    expect(start).toBeGreaterThan(-1);
    const block = globals.slice(start, globals.indexOf("\n}\n", start));
    const urls = [...block.matchAll(/url\("data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"\)/g)];
    expect(urls).toHaveLength(1);
    // 파일 전체에도 그 꼴의 주소는 하나뿐이다.
    expect(globals.match(/url\("data:image\/svg\+xml;base64,/g)).toHaveLength(1);
    const bytes = Buffer.from(urls[0][1], "base64");
    expect(bytes.length).toBe(10461);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      "a6b7524174e5143f771c3ad2923e24a19aa86e7a5823dd1be0e1494fea05b6a4",
    );
  });
});

describe("buttonVariants 의 google", () => {
  const classes = (variant: Parameters<typeof buttonVariants>[0]) => cn(buttonVariants(variant)).split(/\s+/);

  it("google variant 는 브랜드 면과 로고를 갖고 앱의 비활성 면을 쓰지 않는다", () => {
    const list = classes({ variant: "google", size: "google" });
    for (const name of [
      "ui-google-mark",
      "h-control-lg",
      "border-brand-google-stroke",
      "bg-brand-google-fill",
      "text-brand-google-ink",
      "hover:bg-brand-google-neutral",
      "active:bg-brand-google-neutral",
      "disabled:bg-brand-google-neutral",
      "disabled:border-transparent",
      "disabled:text-mute",
      "rounded-control",
      "ui-focus",
    ]) {
      expect(list, name).toContain(name);
    }
    expect(list).not.toContain("disabled:bg-muted");
    expect(list).not.toContain("border-transparent");
    expect(list.filter((name) => name.startsWith("px-") || name.startsWith("gap-"))).toEqual([]);
  });

  it.each(["default", "outline", "secondary", "ghost", "destructive", "link", "on-dark"] as const)(
    "%s variant 는 브랜드 클래스를 갖지 않는다",
    (variant) => {
      expect(classes({ variant }).filter((name) => name.includes("google"))).toEqual([]);
    },
  );
});
