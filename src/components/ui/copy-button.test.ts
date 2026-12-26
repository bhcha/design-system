import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CopyButton } from "./copy-button";

describe("CopyButton", () => {
  it("labels 를 주든 안 주든 대기 상태의 마크업이 같고 이름은 label 이다", () => {
    const plain = renderToStaticMarkup(createElement(CopyButton, { value: "x", label: "SQL 복사" }));
    const labelled = renderToStaticMarkup(
      createElement(CopyButton, { value: "x", label: "SQL 복사", labels: { copied: "Copied", failed: "Copy failed" } }),
    );
    expect(labelled).toBe(plain);
    const text = renderToStaticMarkup(
      createElement(CopyButton, { value: "x", label: "SQL 복사", resultDisplay: "text" }),
    );
    expect(text).toBe(plain);
    expect(plain).toContain('aria-label="SQL 복사"');
    expect(plain).not.toMatch(/Copied|복사됨/);
  });
});
