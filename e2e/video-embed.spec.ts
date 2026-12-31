import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test("지정한 외부 플레이어는 자기 저장소를 쓰고 앱과 같은 출처의 삽입은 거부한다", async ({ page }) => {
  // 공개 예제는 로컬 파일만 쓴다. 두 HTTPS 출처를 가로채 외부 서비스 없이 실제 컴포넌트를 검사한다.
  const { build } = await import("vite");
  const bundle = await build({
    configFile: false, logLevel: "error",
    resolve: { alias: { "@": resolve("src") } },
    build: {
      write: false,
      rolldownOptions: { input: resolve("e2e/fixtures/video-embed.tsx"), output: { format: "iife" } },
    },
  });
  if (!("output" in bundle)) throw new Error("단일 번들이 필요합니다.");
  const entry = bundle.output.find(chunk => chunk.type === "chunk" && chunk.isEntry);
  if (entry?.type !== "chunk") throw new Error("삽입 검사 스크립트 누락");
  const app = "https://app.example.org";
  const player = "https://player.example.org";
  await page.route("**/*", route => {
    const url = route.request().url();
    if (url === app + "/") return route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' });
    if (url !== player + "/embed/1") return route.abort();
    return route.fulfill({ contentType: "text/html", body: `<body><script>
      try {
        localStorage.setItem('position', '42');
        document.body.textContent = localStorage.getItem('position');
      } catch (error) { document.body.textContent = error.name; }
    </script></body>` });
  });
  await page.goto(app);
  await page.addScriptTag({ content: entry.code });
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: player }).click();
  await expect(page.frameLocator("iframe").locator("body")).toHaveText("42");
  await page.keyboard.press("Escape");
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: app }).click();
  await expect(page.getByRole("alert")).toHaveText("허용된 영상 주소가 아닙니다.");
  await expect(page.locator("iframe")).toHaveCount(0);
});
