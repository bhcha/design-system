import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/components/ui/popover.tsx", "utf8");
const globals = readFileSync("src/app/globals.css", "utf8");

describe("Popover 의 꼬리", () => {
  it("꼬리와 모서리 사이의 거리가 어느 톤의 면 곡률보다 작지 않다", () => {
    const padding = Number(source.match(/ARROW_PADDING = (\d+)/)![1]);
    const radii = [...globals.matchAll(/--radius-container:\s*(\d+)px/g)].map((match) => Number(match[1]));
    expect(radii.length).toBeGreaterThan(1);
    expect(padding).toBeGreaterThanOrEqual(Math.max(...radii));
  });
});
