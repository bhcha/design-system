import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Progress, ProgressSteps } from "./progress";

type StepsProps = ComponentProps<typeof ProgressSteps>;

function render(props: StepsProps) {
  return renderToStaticMarkup(createElement(ProgressSteps, props));
}

function states(html: string) {
  return [...html.matchAll(/data-state="([^"]+)"/g)].map((match) => match[1]);
}

/** 여는 태그 하나 — data-slot 으로 찾는다. 없으면 undefined. */
function tag(html: string, slot: string) {
  return html.match(new RegExp(`<[a-z]+ [^>]*data-slot="${slot}"[^>]*>`))?.[0];
}

function name(html: string) {
  return tag(html, "progress-steps")?.match(/aria-label="([^"]*)"/)?.[1];
}

describe("ProgressSteps", () => {
  it("이름이 '3단계 중 2단계' 인 img 이고 막대가 지난 · 현재 · 남은 차례다", () => {
    const html = render({ steps: 3, current: 2 });

    expect(tag(html, "progress-steps")).toContain('role="img"');
    expect(name(html)).toBe("3단계 중 2단계");
    expect(states(html)).toEqual(["past", "current", "upcoming"]);
  });

  it.each([
    { steps: 3, current: 0, label: "3단계 중 1단계", bars: ["current", "upcoming", "upcoming"] },
    { steps: 3, current: -2, label: "3단계 중 1단계", bars: ["current", "upcoming", "upcoming"] },
    { steps: 3, current: NaN, label: "3단계 중 1단계", bars: ["current", "upcoming", "upcoming"] },
    { steps: 3, current: 9, label: "3단계 중 3단계", bars: ["past", "past", "current"] },
    { steps: 3, current: 2.7, label: "3단계 중 2단계", bars: ["past", "current", "upcoming"] },
    { steps: 3.9, current: 2, label: "3단계 중 2단계", bars: ["past", "current", "upcoming"] },
    { steps: 1, current: 1, label: "1단계 중 1단계", bars: ["current"] },
  ])("steps=$steps current=$current 는 '$label' 로 붙는다", ({ steps, current, label, bars }) => {
    const html = render({ steps, current });

    expect(name(html)).toBe(label);
    expect(states(html)).toEqual(bars);
  });

  it.each([0, -1, NaN, Infinity])("steps=%s 면 아무것도 그리지 않는다", (steps) => {
    expect(render({ steps, current: 1, children: "1단계" })).toBe("");
  });

  it("aria-label 을 주면 그 이름이고, 빈 문자열이면 기본 이름이다", () => {
    expect(name(render({ steps: 3, current: 2, "aria-label": "Step 2 of 3" }))).toBe("Step 2 of 3");
    expect(name(render({ steps: 3, current: 2, "aria-label": "" }))).toBe("3단계 중 2단계");
  });

  it("보이는 글자는 낭독에서 빠진 채 트랙 앞에 있고, 주지 않으면 요소가 없다", () => {
    const labelled = render({ steps: 3, current: 2, children: "2 / 3 단계" });
    const label = tag(labelled, "progress-steps-label");
    const track = tag(labelled, "progress-steps-track");

    expect(label).toContain('aria-hidden="true"');
    expect(track).toContain('aria-hidden="true"');
    expect(labelled).toContain(`${label}2 / 3 단계</span>${track}`);

    const bare = render({ steps: 3, current: 2 });
    expect(tag(bare, "progress-steps-label")).toBeUndefined();
    expect(tag(bare, "progress-steps-track")).toContain('aria-hidden="true"');
  });

  it("className · data-* 는 루트에 붙고 role 은 바꿀 수 없다", () => {
    const props = { steps: 3, current: 2, className: "mt-4", "data-testid": "steps" };
    const root = tag(render(props), "progress-steps");
    expect(root).toMatch(/class="[^"]*\bmt-4\b/);
    expect(root).toContain('data-testid="steps"');

    // @ts-expect-error role 은 받지 않는다.
    const forced = createElement(ProgressSteps, { steps: 3, current: 2, role: "progressbar" });
    expect(tag(renderToStaticMarkup(forced), "progress-steps")).toContain('role="img"');
  });
});

describe("Progress", () => {
  it("이어진 막대는 그대로 progressbar 다", () => {
    const html = renderToStaticMarkup(createElement(Progress, { value: 60, "aria-label": "x" }));

    expect(tag(html, "progress")).toContain('role="progressbar"');
    expect(tag(html, "progress")).toContain('aria-valuenow="60"');
    expect(tag(html, "progress-track")).toBeDefined();
    expect(tag(html, "progress-indicator")).toBeDefined();
  });
});
