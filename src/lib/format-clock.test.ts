import { describe, expect, it } from "vitest";

import { formatClock } from "./format-clock";

describe("formatClock", () => {
  it("분과 초를 보인다", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(65)).toBe("1:05");
    expect(formatClock(3599)).toBe("59:59");
  });

  it("한 시간부터는 시간을 함께 보이고 분을 두 자리로 채운다", () => {
    expect(formatClock(3600)).toBe("1:00:00");
    expect(formatClock(3723)).toBe("1:02:03");
    expect(formatClock(36000)).toBe("10:00:00");
  });
});
