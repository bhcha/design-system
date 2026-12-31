"use client";

import { useState } from "react";
import { ko } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { FormField } from "@/components/ui/form-field";
import { Section, Specimen } from "../_catalog";

/** 표본의 오늘. 기준 이미지가 날마다 바뀌지 않게 고정한다. */
const TODAY = "2026-12-16";

export function PlainCalendar() {
  const [date, setDate] = useState<Date | undefined>(new Date(2026, 11, 24));
  return (
    <Calendar
      variant="plain"
      mode="single"
      locale={ko}
      today={new Date(2026, 11, 16)}
      defaultMonth={new Date(2026, 11, 1)}
      selected={date}
      onSelect={setDate}
      disabled={{ before: new Date(2026, 11, 8) }}
    />
  );
}

export function DatePickerSection() {
  return (
    <Section
      id="date-picker"
      title="날짜 고르기"
      note="버튼에서 여는 달력이다. 운영체제의 날짜 선택기를 띄우지 않는다. 시간이 필요하면 withTime 을 준다."
    >
      <Specimen
        name="calendar.tsx"
        state="plain — 오늘 · 고른 날 · 지난 날 · 비활성 · 다음 달"
        note="12월 7일까지는 고를 수 없고, 8~15일은 고를 수 있는 지난 날이다. 16일이 오늘이다."
      >
        <Card size="sm" className="w-fit">
          <CardContent>
            <PlainCalendar />
          </CardContent>
        </Card>
      </Specimen>
      <Specimen name="date-picker.tsx" state="빈 값 / 값 있음 / 시간 / 지난 날을 고를 수 없음">
        <DatePicker aria-label="기한" today={TODAY} />
        <DatePicker aria-label="시작하는 날" today={TODAY} defaultValue="2026-12-24" />
        <DatePicker aria-label="알림 시각" today={TODAY} withTime defaultValue="2026-12-24T14:30" />
        <DatePicker aria-label="새 기한" today={TODAY} disablePast placeholder="오늘부터" />
      </Specimen>
      <Specimen name="date-picker.tsx" state="오류 / 비활성 / 읽기 전용">
        <FormField label="마감일" required error="마감일을 고르세요." className="max-w-64">
          <DatePicker today={TODAY} name="due" className="w-full" />
        </FormField>
        <DatePicker aria-label="비활성 날짜" defaultValue="2026-12-24" disabled />
        <DatePicker aria-label="읽기 전용 날짜" defaultValue="2026-12-24" readOnly />
      </Specimen>
      <Specimen name="date-picker.tsx" state="ghost — 도구 모음의 빈 값 / 값 있음">
        <DatePicker aria-label="도구 모음 기한" variant="ghost" size="sm" today={TODAY} />
        <DatePicker aria-label="도구 모음 고른 기한" variant="ghost" size="sm" today={TODAY} defaultValue="2026-12-24" />
        <Button variant="ghost" size="sm" weight="normal">
          저장할 곳
        </Button>
      </Specimen>
      <Specimen name="date-picker.tsx" state="ghost — 오류 / 비활성 / 읽기 전용">
        <DatePicker aria-label="ghost 오류 날짜" variant="ghost" size="sm" today={TODAY} aria-invalid />
        <DatePicker aria-label="ghost 비활성 날짜" variant="ghost" size="sm" defaultValue="2026-12-24" disabled />
        <DatePicker aria-label="ghost 읽기 전용 날짜" variant="ghost" size="sm" defaultValue="2026-12-24" readOnly />
      </Specimen>
    </Section>
  );
}

/** 앱 톤 화면의 표본. */
export function DatePickerToneSpecimen() {
  return (
    <div className="flex flex-wrap items-start gap-4">
      <Card size="sm" className="w-fit">
        <CardContent>
          <PlainCalendar />
        </CardContent>
      </Card>
      <DatePicker aria-label="앱 톤 기한" size="sm" today={TODAY} />
      <DatePicker aria-label="앱 톤 알림" size="sm" today={TODAY} withTime defaultValue="2026-12-24T09:00" />
      <div className="flex flex-wrap items-center gap-1">
        <DatePicker aria-label="앱 톤 도구 모음 기한" variant="ghost" size="sm" today={TODAY} />
        <DatePicker aria-label="앱 톤 도구 모음 고른 기한" variant="ghost" size="sm" today={TODAY} defaultValue="2026-12-24" />
        <Button variant="ghost" size="sm" weight="normal">
          저장할 곳
        </Button>
      </div>
    </div>
  );
}
