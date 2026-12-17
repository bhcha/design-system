import { fileURLToPath, URL } from "node:url";
import { defineConfig, devices } from "@playwright/test";

/**
 * 예제의 빌드 산출물(dist)을 검사한다. `vite preview` 는 dist 의 정적 파일만 내준다 —
 * 개발 서버 · HMR 없이 Tauri 가 싣는 것과 같은 파일로 스타일 · 서체 · 동작을 확인한다.
 * 먼저 `npm run build`(저장소 루트에서는 `npm run example:build`)로 dist 를 만든다.
 * @playwright/test 는 저장소 루트의 것을 쓴다.
 */
const PORT = 4310;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? "line" : [["list"]],
  // 저장소 루트의 test-results(git 무시) 아래에 둔다.
  outputDir: "../../test-results/tauri-vite-example",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    cwd: fileURLToPath(new URL(".", import.meta.url)),
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
