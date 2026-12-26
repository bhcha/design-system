import { expect, type Browser, type Locator, type Page } from "@playwright/test";

/** ChatComposer 그림 타일의 포커스 테두리와 이름 버튼 배치를 재는 도우미. interaction-states · app-tone 이 함께 쓴다. */

/** 이름 버튼 배치의 상자들. */
export function labelLayout(root: Locator) {
  return root.evaluate((node) => {
    const box = (target: Element) => {
      const { left, right, top, bottom, width } = target.getBoundingClientRect();
      return { left, right, top, bottom, width };
    };
    return {
      root: box(node),
      shell: box(node.querySelector('[data-slot="input-group"]')!),
      submit: box(node.querySelector('[data-slot="chat-composer-submit"]')!),
      tiles: [...node.querySelectorAll('[data-media-display="tile"]')].map(box),
    };
  });
}

type Rgb = [number, number, number];

export function contrast(a: Rgb, b: Rgb) {
  const luminance = (color: Rgb) => {
    const [r, g, b2] = color.map((value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** 포커스를 받은 삭제 버튼 둘레를 찍어, 면 가운데에서 반지름 13(안쪽 띠) · 15(테두리) · 17(바깥 띠)의 화소를 15도마다 읽는다. */
export async function focusRingSamples(page: Page, button: Locator) {
  const center = await button.evaluate((node) => {
    const { left, top, width, height } = node.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  });
  const clip = { x: Math.floor(center.x - 24), y: Math.floor(center.y - 24), width: 48, height: 48 };
  const shot = await page.screenshot({ clip });
  const scale = await page.evaluate(() => devicePixelRatio);
  const points: { ring: number; x: number; y: number }[] = [];
  for (let angle = 0; angle < 360; angle += 15) {
    const radian = (angle * Math.PI) / 180;
    for (const ring of [13, 15, 17]) {
      points.push({ ring, x: center.x - clip.x + ring * Math.cos(radian), y: center.y - clip.y + ring * Math.sin(radian) });
    }
  }
  const colors = await page.evaluate(
    async ([data, list, ratio]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      return list.map(({ x, y }) => [...context.getImageData(Math.floor(x * ratio), Math.floor(y * ratio), 1, 1).data].slice(0, 3));
    },
    [shot.toString("base64"), points, scale] as const,
  );
  const pick = (ring: number) => colors.filter((_, index) => points[index].ring === ring) as Rgb[];
  return { inner: pick(13), line: pick(15), outer: pick(17) };
}

function rgb(value: string): Rgb {
  const [r, g, b] = value.match(/[\d.]+/g)!.map(Number);
  return [r, g, b];
}

async function tokenColor(scope: Locator, name: string) {
  return scope.evaluate((node, value) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${value})`;
    node.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);
}

/** 그림을 한 가지 색으로 바꾼다. */
export async function paint(tile: Locator, color: string) {
  await tile.locator("img").evaluate((image: HTMLImageElement, fill) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="${fill}"/></svg>`;
    image.removeAttribute("srcset");
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    return image.decode();
  }, color);
}

const PICTURES = ["#808080", "#87ceeb", "#3b82f6", "#000000", "#ffffff"];

export async function expectRingOnBand(page: Page, scope: Locator, tile: Locator, button: Locator, next: Locator) {
  const [ring, background] = [rgb(await tokenColor(scope, "--ring")), rgb(await tokenColor(scope, "--background"))];
  for (const color of PICTURES) {
    await paint(tile, color);
    // 실제 키보드 포커스라야 :focus-visible 이 걸린다.
    await next.focus();
    await page.keyboard.press("Shift+Tab");
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS("outline-color", `rgb(${ring.join(", ")})`);
    const { inner, line, outer } = await focusRingSamples(page, button);
    for (const sample of line) expect(sample, `${color} 테두리`).toEqual(ring);
    for (const sample of [...inner, ...outer]) {
      expect(sample, `${color} 테두리 옆`).toEqual(background);
      expect(contrast(ring, sample)).toBeGreaterThanOrEqual(3);
    }
  }
}

/** 화소를 또렷하게 읽도록 두 배로 그리는 창. */
export async function denseContext(browser: Browser, baseURL: string | undefined) {
  return browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, baseURL });
}
