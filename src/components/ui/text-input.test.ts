import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("text-input — 새 화면에서 쓰지 않는다(이슈 #84)", () => {
  it("머리 주석과 README 가 대신 쓸 것을 적는다", () => {
    expect(read("src/components/ui/text-input.tsx")).toContain(
      "새 화면에서 쓰지 않는다. 대신 input · textarea · select · native-select 를 쓴다.",
    );
    expect(read("README.md")).toMatch(/`text-input`[^\n]*새 화면에서 쓰지 않는다/);
  });

  it("text-input 자체의 표본 말고는 저장소 안에서 import 하지 않는다", () => {
    const users = readdirSync(join(process.cwd(), "src"), { recursive: true, encoding: "utf8" })
      .map((file) => file.replaceAll("\\", "/"))
      .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"))
      .filter((file) => /from "(@\/components\/ui|\.)\/text-input"/.test(read(`src/${file}`)));
    expect(users).toEqual(["app/design/_sections/forms.tsx"]);
  });
});
