import type { Page } from "@playwright/test";

/** computed font-family 는 후보 목록일 뿐이다. 글자를 실제로 그린 글꼴과 글자 수를 CDP 로 묻는다. */
export async function renderedFonts(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    return fonts
      .map((font) => ({ family: font.familyName.split(" ")[0], custom: font.isCustomFont, glyphs: font.glyphCount }))
      .sort((a, b) => a.family.localeCompare(b.family));
  } finally {
    await cdp.detach();
  }
}
