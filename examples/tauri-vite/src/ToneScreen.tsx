import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { RadioList } from "@/components/ui/radio-list";
import { Textarea } from "@/components/ui/textarea";
import { Tone } from "@/components/ui/tone";

/**
 * 앱 톤 화면(tone.html). 문서의 <html data-ui-tone="app"> 이 첫 그림부터 톤을 켠다.
 * Tone 은 여러 화면 가운데 한 화면만 켤 때 쓴다 — 여기서는 받은 파일이 Next 없이 도는지 보려고 함께 둔다.
 */
export function ToneScreen() {
  return (
    <Tone value="app">
      <main className="mx-auto flex max-w-160 flex-col gap-6 p-8">
        <h1 className="font-heading text-3xl font-book tracking-heading">새 프로젝트 Studio</h1>
        <FormField label="이름">
          <Input defaultValue="봄 소개 영상" />
        </FormField>
        <FormField label="기한">
          <DatePicker name="due" today="2026-12-16" defaultValue="2026-12-24" />
        </FormField>
        <FormField label="알림">
          <DatePicker name="remind" withTime today="2026-12-16" />
        </FormField>
        <Card size="sm">
          <CardContent>
            <Textarea variant="plain" autoSize className="max-h-48" aria-label="메모" placeholder="할 일을 적습니다." />
          </CardContent>
        </Card>
        <RadioList
          aria-label="진행 방식"
          name="mode"
          defaultValue="step"
          options={[
            { value: "step", title: "차례대로", description: "단계마다 확인하고 넘어갑니다." },
            { value: "once", title: "한 번에", description: "끝까지 만든 뒤 보여 줍니다." },
          ]}
        />
        <Button variant="ghost" size="sm" weight="normal" className="max-w-full justify-start self-start">
          <span className="truncate">봄 소개 영상 초안의 첫 줄</span>
        </Button>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm">미리보기</Button>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" size="sm" />}>내보내기</PopoverTrigger>
            <PopoverContent arrow>
              <PopoverTitle>저장할 곳이 없습니다</PopoverTitle>
              <PopoverDescription>폴더를 정하면 바로 내보낼 수 있습니다.</PopoverDescription>
              <Button size="sm" className="self-start">설정하기</Button>
            </PopoverContent>
          </Popover>
        </div>
        <Dialog>
          <DialogTrigger render={<Button className="self-start" />}>만들기</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>프로젝트를 만들까요?</DialogTitle>
              <DialogDescription>이름은 나중에 바꿀 수 있습니다.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>취소</DialogClose>
              <DialogClose render={<Button />}>만들기</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </Tone>
  );
}
