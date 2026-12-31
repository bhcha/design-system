import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import "../../tools/catalog/preview.css";

function Overview() {
  const [saved, setSaved] = useState({ name: "디자인 시스템", email: true, digest: false });
  const [form, setForm] = useState(saved);
  const [done, setDone] = useState(false);
  const unchanged = saved.name === form.name && saved.email === form.email && saved.digest === form.digest;
  return (
    <main className="flex flex-col gap-6 px-16 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">알림 설정</h1>
        <p className="text-sm text-muted-foreground">작업 공간의 소식을 받을 방법을 선택하세요.</p>
      </header>
      <label className="flex flex-col gap-2">
        <span className="text-base font-medium">작업 공간</span>
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium">이메일 알림</p>
          <p className="text-sm text-muted-foreground">새 댓글과 멘션을 메일로 받습니다.</p>
        </div>
        <Switch
          aria-label="이메일 알림"
          checked={form.email}
          onCheckedChange={(email) => setForm({ ...form, email })}
        />
      </div>
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium">주간 요약</p>
          <p className="text-sm text-muted-foreground">매주 월요일에 지난주 변경 내용을 받습니다.</p>
        </div>
        <Checkbox
          aria-label="주간 요약"
          checked={form.digest}
          onCheckedChange={(digest) => setForm({ ...form, digest })}
        />
      </div>
      <footer className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => {
            setForm(saved);
            setDone(false);
          }}
        >
          취소
        </Button>
        <Button
          disabled={!form.name.trim()}
          onClick={() => {
            setSaved(form);
            setDone(true);
          }}
        >
          {done && unchanged ? "저장됨" : "저장하기"}
        </Button>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Overview />);
