// 짧은 간격의 저장은 한 번만 처리하고 생성 중 저장한 내용은 다음 회차에서 읽는다.
import { watch } from "node:fs";
import { spawn } from "node:child_process";

let running, pending, timer;
function sync() {
  if (running) {
    pending = true;
    return;
  }
  running = spawn("npm", ["run", "freya:sync"], { stdio: "inherit", shell: process.platform === "win32" });
  running.once("exit", (code) => {
    running = null;
    if (code) console.error("동기화 실패. 위 오류를 고치면 다음 저장 시 다시 실행합니다.");
    if (pending) {
      pending = false;
      sync();
    }
  });
}
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(sync, 400);
}
// 파일을 통째로 바꾸는 레지스트리 빌드와 편집기도 감지한다.
watch(".", (_, file) => {
  if (!file || ["registry.json", "tsconfig.json", "package-lock.json"].includes(file)) schedule();
});
for (const dir of [
  "src",
  "foundation",
  "tools/foundation",
  "tools/catalog",
  "tools/registry",
  "freya/crates/ui/src",
  "freya/tools",
]) {
  watch(dir, { recursive: true }, (_, file) => {
    if (!file || !/\.(tsx?|css|json|rs|mjs)$/.test(file)) return;
    schedule();
  });
}
sync();
