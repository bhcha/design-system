import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatTime, parseDate, parseValue, timeOptions, toDateValue } from "./date-picker";

const LABELS = { am: "오전", pm: "오후" };

describe("DatePicker 의 값", () => {
  it.each(["2026-12-24", "2024-02-29", "0099-01-01"])("%s 를 읽고 같은 글자로 되돌린다", (value) => {
    expect(toDateValue(parseDate(value)!)).toBe(value);
  });

  it.each([null, undefined, "", "2026-02-30", "2025-02-29", "2026-13-01", "2026-1-2", "내일"])(
    "%s 는 빈 값이다",
    (value) => {
      expect(parseDate(value)).toBeUndefined();
      expect(parseValue(value)).toBeNull();
    },
  );

  it("날짜와 시간을 나누고, 틀린 시간은 통째로 빈 값으로 본다", () => {
    expect(parseValue("2026-12-24")).toEqual({ date: "2026-12-24", time: null });
    expect(parseValue("2026-12-24T09:07")).toEqual({ date: "2026-12-24", time: "09:07" });
    for (const time of ["24:00", "9:00", "09:60", "09:00:00", ""]) expect(parseValue(`2026-12-24T${time}`)).toBeNull();
  });
});

describe("DatePicker 의 시간", () => {
  it.each([
    ["00:00", "오전 12:00"],
    ["09:00", "오전 09:00"],
    ["12:00", "오후 12:00"],
    ["23:30", "오후 11:30"],
  ])("%s 은 %s 이다", (time, text) => {
    expect(formatTime(time, LABELS)).toBe(text);
  });

  it("하루를 간격대로 나누고, 간격에 없는 값은 제자리에 끼운다", () => {
    expect(timeOptions(30, "09:00")).toHaveLength(48);
    expect(timeOptions(60, "00:00").at(-1)).toBe("23:00");
    const times = timeOptions(30, "09:07");
    expect(times).toHaveLength(49);
    expect(times[times.indexOf("09:07") - 1]).toBe("09:00");
  });
});

it("운영체제의 날짜 · 시간 입력을 쓰지 않는다", () => {
  const source = readFileSync("src/components/ui/date-picker.tsx", "utf8").replace(/\/\*\*[\s\S]*?\*\//g, "");
  expect(source).not.toMatch(/type="(date|time|datetime-local|month)"/);
});
