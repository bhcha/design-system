"use client";

import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { InputGroupAddon } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Specimen } from "../_catalog";

const places = ["도서관", "전시관", "문화회관", "야외 극장"];

export function ReviewInputs() {
  const [files, setFiles] = useState<string[]>([]);
  const [phone, setPhone] = useState("");

  return (
    <>
      <Specimen
        name="input.tsx"
        covers="input label button"
        state="읽기 전용 일반 텍스트 · 파일 선택과 초기화"
        note="기기에서 선택한 이름만 표시합니다. 파일은 전송하지 않습니다."
      >
        <form
          className="flex w-full min-w-0 flex-col gap-4"
          onSubmit={(event) => event.preventDefault()}
          onReset={() => setFiles([])}
        >
          <div data-example="plain-field" className="grid min-w-0 gap-2">
            <Label htmlFor="review-plain">신청 번호</Label>
            <Input id="review-plain" variant="plain" name="code" defaultValue="ART-0127" />
          </div>
          <div data-example="file-selection" className="grid min-w-0 gap-3">
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="review-single">대표 이미지 한 장</Label>
              <Input id="review-single" name="cover" type="file" accept="image/*" />
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="review-file">첨부 자료 여러 개</Label>
              <Input
                id="review-file"
                name="attachments"
                type="file"
                multiple
                onChange={(event) => setFiles(Array.from(event.currentTarget.files ?? [], (file) => file.name))}
              />
              <p role="status" className="text-sm wrap-anywhere text-muted-foreground">
                {files.length ? files.join(" · ") : "첨부 자료가 없습니다."}
              </p>
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="review-disabled">마감된 신청서</Label>
              <Input id="review-disabled" type="file" disabled />
            </div>
            <Button className="justify-self-start" type="reset" variant="outline" size="sm">선택 초기화</Button>
          </div>
        </form>
      </Specimen>

      <Specimen
        name="color-picker.tsx"
        covers="color-picker input slider button"
        state="팔레트 · 색조와 불투명도 · HEX 직접 입력"
        note="HEX 마지막 두 자리는 불투명도입니다. 편집 중 Esc를 누르면 마지막 유효한 값으로 돌아갑니다."
      >
        <form
          data-example="color-selection"
          className="grid w-full min-w-0 gap-3"
          onSubmit={(event) => event.preventDefault()}
        >
          <ColorPicker label="행사 표시 색상" name="color" />
          <Button type="reset" variant="outline" size="sm" className="justify-self-start">색상 초기화</Button>
        </form>
      </Specimen>

      <Specimen
        name="combobox.tsx"
        covers="combobox input-group separator label"
        state="검색 아이콘 구분선 · 후보 좁히기"
        note="장소 이름으로 후보를 찾고 방향키와 Enter로 선택합니다."
      >
        <div data-example="search-suggestions" className="grid w-full min-w-0 gap-2">
          <Label htmlFor="review-lookup">행사 장소</Label>
          <Combobox items={places}>
            <ComboboxInput
              id="review-lookup"
              placeholder="장소 검색"
              showClear
              className="[&>[data-align=inline-end]]:mr-0"
            >
              <InputGroupAddon align="inline-start" aria-hidden="true">
                <SearchIcon />
                <Separator orientation="vertical" />
              </InputGroupAddon>
            </ComboboxInput>
            <ComboboxContent>
              <ComboboxEmpty>일치하는 장소가 없습니다.</ComboboxEmpty>
              <ComboboxList>
                {(place: string) => <ComboboxItem key={place} value={place}>{place}</ComboboxItem>}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </div>
      </Specimen>

      <Specimen
        name="input.tsx"
        covers="input label button"
        state="숫자 마스크 · 날짜와 전화번호"
        note="구분 기호는 자동으로 채웁니다. 실제 날짜와 전화번호의 유효성은 별도로 확인합니다."
      >
        <form
          data-example="formatted-fields"
          className="grid w-full min-w-0 gap-4"
          onSubmit={(event) => event.preventDefault()}
          onReset={() => setPhone("")}
        >
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="review-date">행사일</Label>
            <Input id="review-date" name="date" mask="####/##/##" placeholder="연도/월/일" />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="review-phone">휴대전화</Label>
            <Input
              id="review-phone"
              name="phone"
              type="tel"
              mask="(###) ####-####"
              placeholder="(010) 0000-0000"
              value={phone}
              onChange={(event) => setPhone(event.currentTarget.value)}
            />
          </div>
          <Button type="reset" variant="outline" size="sm" className="justify-self-start">입력 초기화</Button>
        </form>
      </Specimen>
    </>
  );
}
