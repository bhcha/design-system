import { describe, expect, it } from "vitest";

import { formatClock } from "./format-clock";

describe("formatClock", () => {
  it("분과 초를 보인다", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(65)).toBe("1:05");
  });
});
