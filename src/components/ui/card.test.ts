import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";
import { cardVariants } from "./card";

const SETTINGS_ONLY = "has-[>[data-slot=item-group]:only-child>[data-slot=item-separator]]:py-0";

describe("Card 안 설정 묶음", () => {
  it.each(["default", "dark", "flat", "muted"] as const)("%s 는 구분선으로 나눈 묶음 하나만 담을 때 위아래 여백이 0 이다", (variant) => {
    const words = cardVariants({ variant }).split(" ");
    expect(words).toContain("py-(--card-spacing)");
    expect(words).toContain(SETTINGS_ONLY);
  });

  it("쓰는 쪽에 남은 gap-0 py-0 과 함께 써도 깨지지 않는다", () => {
    const words = cn(cardVariants(), "gap-0 py-0").split(" ");
    expect(words).toEqual(expect.arrayContaining(["gap-0", "py-0", SETTINGS_ONLY]));
    expect(words).not.toContain("py-(--card-spacing)");
  });
});
