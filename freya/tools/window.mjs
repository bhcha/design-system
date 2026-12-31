// Chromium과 실제 X11 창의 같은 크기 조합을 비교한다. Freya는 소프트웨어 렌더러에서 실행한다.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { once } from "node:events";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { build } from "vite";
import tailwind from "@tailwindcss/postcss";
import sharp from "sharp";

const dir = "build/freya/windows";
mkdirSync(dir, { recursive: true });
const { output } = await build({
  configFile: false,
  logLevel: "error",
  resolve: { alias: { "@": resolve("src") } },
  css: { postcss: { plugins: [tailwind()] } },
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rolldownOptions: { input: resolve("freya/tools/overview.tsx"), output: { format: "iife" } },
  },
});
const browser = await chromium.launch();
const size = { width: 720, height: 480 };
const results = [];
try {
  for (const tone of ["default", "app"])
    for (const scheme of ["light", "dark"]) {
      const id = tone + "-" + scheme;
      const file = dir + "/" + id;
      const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
      await page.setContent(
        '<!doctype html><html lang="ko" data-ui-tone="' +
          tone +
          '" data-ui-theme="' +
          scheme +
          '"><body><div id="root"></div></body></html>',
      );
      await page.addStyleTag({ content: output.find((x) => x.fileName.endsWith(".css")).source });
      await page.addScriptTag({ content: output.find((x) => x.isEntry).code });
      await page.getByRole("heading", { name: "알림 설정" }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: file + "-react.png" });
      await page.getByRole("checkbox").click();
      await page.getByText("취소").click();
      assert(!(await page.getByRole("checkbox").isChecked()));
      await page.close();

      // Xvfb에서 다른 창이 섞이지 않도록 매 실행마다 독립 화면을 만든다.
      const command =
        'set -eu; "$@" & app=$!; trap \'kill "$app" 2>/dev/null || true\' EXIT; ' +
        'for i in $(seq 1 120); do kill -0 "$app"; if xwininfo -root -tree | grep -q "Freya .*720x480"; then xwd -root -silent -out "$OUTPUT"; if node -e "const b=require(\\"fs\\").readFileSync(process.env.OUTPUT).subarray(-720*480*4); process.exit(new Set(b).size>32?0:1)"; then sleep 0.5; xwd -root -silent -out "$OUTPUT"; exit 0; fi; fi; sleep 0.25; done; xwininfo -root -tree; exit 1';
      const proc = spawn(
        "xvfb-run",
        [
          "-a",
          "-s",
          "-screen 0 720x480x24",
          "sh",
          "-c",
          command,
          "capture",
          resolve("freya/target/debug/gallery"),
          "overview",
          "--bare",
          ...(tone === "default" ? ["--base"] : []),
          ...(scheme === "light" ? ["--light"] : []),
        ],
        {
          stdio: "inherit",
          env: {
            ...process.env,
            WAYLAND_DISPLAY: undefined,
            WAYLAND_SOCKET: undefined,
            FREYA_RENDERER: "software",
            OUTPUT: resolve(file + ".xwd"),
          },
        },
      );
      const [code] = await once(proc, "exit");
      assert.equal(code, 0, "Freya 창 캡처 실패");
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-y",
        "-i",
        file + ".xwd",
        "-frames:v",
        "1",
        file + "-freya.png",
      ]);
      unlinkSync(file + ".xwd");
      const data = await Promise.all(
        ["react", "freya"].map((s) =>
          sharp(file + "-" + s + ".png")
            .removeAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true }),
        ),
      );
      for (const frame of data) {
        assert.equal(frame.info.width, size.width);
        assert.equal(frame.info.height, size.height);
        assert(new Set(frame.data).size > 32, "빈 화면 " + id);
      }
      const [a, b] = data.map((d) => d.data);
      const diff = Buffer.alloc(a.length);
      let changed = 0,
        large = 0,
        sum = 0;
      for (let i = 0; i < a.length; i += 3) {
        const peak = Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k])));
        if (peak) changed++;
        if (peak > 16) large++;
        sum += peak;
        diff.fill(peak, i, i + 3);
      }
      await sharp(diff, { raw: { ...size, channels: 3 } })
        .png()
        .toFile(file + "-delta.png");
      await sharp({
        create: { width: size.width * 2, height: size.height, channels: 3, background: "white" },
      })
        .composite([
          { input: file + "-react.png", left: 0, top: 0 },
          { input: file + "-freya.png", left: size.width, top: 0 },
        ])
        .png()
        .toFile(file + "-pair.png");
      const total = size.width * size.height;
      results.push({ id, total, changed, large, meanMaxChannelDelta: sum / total });
      console.log(results.at(-1));
    }
} finally {
  await browser.close();
}
writeFileSync(dir + "/metrics.json", JSON.stringify(results, null, 2) + "\n");
