import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TextLink } from "@/components/ui/text-link";
import { ThemeScope } from "@/components/ui/theme-scope";

export const metadata: Metadata = {
  title: "화면 전체를 어둡게",
  description: "ThemeScope extent=page 표본. 이 화면이 떠 있는 동안만 문서 전체가 어둡다.",
};

/** /design#theme 의 "화면 전체" 표본. 카탈로그 안에서 켜면 카탈로그 전체가 어두워져 화면을 따로 둔다. */
export default function ThemePageSpecimen() {
  return (
    <ThemeScope value="dark" extent="page">
      <main className="mx-auto flex w-full max-w-app flex-1 flex-col gap-6 px-6 py-10">
        <h1 className="text-3xl font-semibold">화면 전체를 어둡게</h1>
        <Card>
          <CardHeader>
            <CardTitle>이 화면만 어둡다</CardTitle>
            <CardDescription>
              문서 바탕과 color-scheme 까지 어둡고, 다른 화면으로 가면 원래대로 돌아온다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Dialog>
              <DialogTrigger render={<Button variant="outline" />}>대화상자 열기</DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>어두운 화면의 대화상자</DialogTitle>
                  <DialogDescription>연 곳의 범위를 따릅니다. Esc 로 닫습니다.</DialogDescription>
                </DialogHeader>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
        <p>
          <TextLink href="/design">카탈로그로 돌아가기</TextLink>
        </p>
      </main>
    </ThemeScope>
  );
}
