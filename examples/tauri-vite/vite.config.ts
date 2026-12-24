import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const src = fileURLToPath(new URL("./src", import.meta.url));

/**
 * Next 가 없는 번들이다. 디자인 시스템 컴포넌트의 `import Link from "next/link"` 는
 * 그대로 두고, `next/link` 만 정적 <a> 모듈(src/lib/static-link.tsx)로 돌린다.
 * tsconfig.json 의 paths 에도 같은 대응이 있어야 한다.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^next\/link$/, replacement: `${src}/lib/static-link.tsx` },
      { find: "@", replacement: src },
    ],
  },
  // Tauri CLI 의 로그를 지우지 않는다.
  clearScreen: false,
  // tauri.conf.json 의 devUrl 과 같은 포트.
  server: { port: 1420, strictPort: true },
  build: {
    target: "es2022",
    // 진입점 셋 — 캔버스 예제(index.html), 보증 목록 화면(guarantee.html), 앱 톤 화면(tone.html).
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        guarantee: fileURLToPath(new URL("./guarantee.html", import.meta.url)),
        tone: fileURLToPath(new URL("./tone.html", import.meta.url)),
      },
    },
  },
});
