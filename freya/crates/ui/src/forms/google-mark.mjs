// Google과 G 로고는 Google LLC의 상표이며 프로젝트 MIT 라이선스에서 제외한다.
// 원본 SVG의 foreignObject를 처리하지 않는 Skia를 위해 Chromium에서 투명 배경으로 래스터화한다.
import { readFile, writeFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import { chromium } from "playwright"

const root = new URL("../../../../../", import.meta.url)
const css = await readFile(new URL("src/app/globals.css", root), "utf8")
const mark = css.match(/@utility ui-google-mark\s*\{\s*background-image:\s*url\("(data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+)"\)/)?.[1]
if (!mark) throw new Error("globals.css의 ui-google-mark가 필요합니다.")
const png = new URL("google-mark.png", import.meta.url)
const manifest = new URL("google-mark.sha256", import.meta.url)
const hash = value => createHash("sha256").update(value).digest("hex")
const checksum = bytes => [hash(mark), hash(bytes)].join("\n") + "\n"

if (process.argv.includes("--check")) {
  if (await readFile(manifest, "utf8") !== checksum(await readFile(png))) {
    throw new Error("Google 로고가 바뀌었습니다. google-mark.mjs로 갱신한 뒤 디자인 지침을 확인하세요.")
  }
} else {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 20, height: 20 }, deviceScaleFactor: 4 })
    await page.setContent(`<style>body{margin:0}</style><img width="20" height="20" src="${mark}">`)
    await page.locator("img").evaluate(img => img.decode())
    const pixels = await page.locator("img").evaluate(img => {
      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d")
      ctx.drawImage(img,0,0)
      return new Set(new Uint32Array(ctx.getImageData(0,0,20,20).data.buffer)).size
    })
    if (pixels < 5) throw new Error("Chromium에서 Google 로고가 온전히 그려지지 않았습니다.")
    const bytes = await page.screenshot({ omitBackground: true, scale: "device" })
    await writeFile(png, bytes)
    await writeFile(manifest, checksum(bytes))
  } finally {
    await browser.close()
  }
}
