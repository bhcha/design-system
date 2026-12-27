import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const src = fileURLToPath(new URL("./src", import.meta.url));

/**
 * next/link 는 카탈로그 경로를 변환한 뒤 static-link 에 넘긴다.
 * next/image 는 Figure와 카탈로그의 그림을 static-image 로 표시한다.
 * tsconfig.json 의 paths 에도 같은 대응이 있어야 한다.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^next\/link$/, replacement: `${src}/catalog-static-link.tsx` },
      { find: /^next\/image$/, replacement: `${src}/lib/static-image.tsx` },
      { find: "@", replacement: src },
    ],
  },
  // Tauri CLI 의 로그를 지우지 않는다.
  clearScreen: false,
  // tauri.conf.json 의 devUrl 과 같은 포트.
  server: { port: 1420, strictPort: true },
  build: {
    target: "es2022",
    // 웹과 Tauri의 시작 화면은 같은 카탈로그다. 기존 시나리오도 함께 빌드한다.
    rolldownOptions: {
      input: {
        canvas: fileURLToPath(new URL("./canvas.html", import.meta.url)),
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        guarantee: fileURLToPath(new URL("./guarantee.html", import.meta.url)),
        tone: fileURLToPath(new URL("./tone.html", import.meta.url)),
      },
    },
  },
});
