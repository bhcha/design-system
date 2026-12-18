import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // 컴포넌트 소스의 "@/..." import — tsconfig.json 의 paths 와 같다.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Playwright 스펙은 e2e 러너가 맡는다.
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
