import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { target, check } from "./check.mjs";

// 브라우저에서 화면에 배치된 요소만 읽는다. 포털을 포함하되 부모의 문자열을 중복 집계하지 않는다.
function snapshot() {
  const bool = (el, key) => {
    const v = el.getAttribute("aria-" + key);
    return v === "true" ? true : v === "false" ? false : undefined;
  };
  const nodes = [];
  for (const el of document.querySelectorAll("body *")) {
    const { x, y, width, height } = el.getBoundingClientRect();
    const control = el instanceof HTMLInputElement && !el.closest('[aria-hidden="true"]');
    if (!width || !height || !el.checkVisibility({ visibilityProperty: true, opacityProperty: !control }))
      continue;
    const input = el instanceof HTMLInputElement;
    const implicit = {
      BUTTON: "button",
      A: "link",
      TEXTAREA: "textbox",
      IMG: "img",
      TABLE: "table",
      TR: "row",
      TD: "cell",
      TH: "columnheader",
      UL: "list",
      OL: "list",
      LI: "listitem",
      NAV: "navigation",
      SELECT: "combobox",
      PROGRESS: "progressbar",
      HR: "separator",
    };
    const role =
      el.getAttribute("role") ||
      (input
        ? { checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox" }[
            el.type
          ] || "textbox"
        : /^H[1-6]$/.test(el.tagName)
          ? "heading"
          : implicit[el.tagName]);
    const text =
      el instanceof HTMLSelectElement
        ? el.selectedOptions[0]?.label
        : [...el.childNodes]
            .filter((n) => n.nodeType === Node.TEXT_NODE)
            .map((n) => n.textContent)
            .join("")
            .trim();
    const slot = el.getAttribute("data-slot");
    const name = el.getAttribute("aria-label") || el.getAttribute("alt");
    const value =
      el.getAttribute("aria-valuetext") ||
      el.getAttribute("aria-valuenow") ||
      (input || el instanceof HTMLTextAreaElement ? el.value : null);
    if (!text && !slot && !role && !name && !value) continue;
    nodes.push({
      slot,
      role,
      text,
      name,
      value,
      placeholder: !value ? el.placeholder : undefined,
      checked: bool(el, "checked") ?? (input ? el.checked : undefined),
      pressed: bool(el, "pressed"),
      current: el.hasAttribute("aria-current") && el.getAttribute("aria-current") !== "false",
      selected:
        bool(el, "selected") ??
        bool(el.closest("[aria-selected]") ?? el, "selected") ??
        (el.dataset.selectedSingle != null ? el.dataset.selectedSingle === "true" : undefined) ??
        (el.hasAttribute("aria-current")
          ? el.getAttribute("aria-current") !== "false"
          : slot === "calendar-day"
            ? false
            : undefined),
      expanded: bool(el, "expanded"),
      disabled: !!(el.matches(":disabled") || bool(el, "disabled")),
      focused: document.activeElement === el,
      x,
      y,
      width,
      height,
    });
  }
  return { nodes, events: window.exampleEvents };
}

async function send(page, nodes, action) {
  if (action.selectOption) return page.locator("select").selectOption(action.selectOption);
  if (action.key) return page.keyboard.press(action.key);
  const selector = action.click ?? action.hover ?? action.rightClick ?? action.wheel;
  const node = target(nodes, selector, "web", action.index);
  if (!node) throw new Error("대상 누락 " + JSON.stringify(selector));
  const x = node.x + node.width / 2,
    y = node.y + node.height / 2;
  await page.mouse.move(x, y);
  if (action.wheel) await page.mouse.wheel(0, action.deltaY);
  else if (action.hover) await page.waitForTimeout(700);
  else await page.mouse.click(x, y, { button: action.rightClick ? "right" : "left" });
}

export async function capture(page, scenes, out) {
  await page.evaluate(
    (src) => {
      window.exampleEvents = [];
      window.addEventListener("example-event", (event) => window.exampleEvents.push(event.detail));
      const meta = document.createElement("meta");
      meta.name = "clip";
      meta.content = src;
      document.head.append(meta);
    },
    "data:video/webm;base64," + readFileSync("public/design-samples/sample-clip.webm").toString("base64"),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/^https?:/, (route) => route.abort());
  await page.addStyleTag({
    content: "* { caret-color: transparent !important; transition-duration: 0s !important; }",
  });
  const rows = [];
  for (const scene of scenes) {
    const { id, width, height } = scene;
    await page.setViewportSize({ width, height });
    await page.mouse.move(0, 0);
    await page.evaluate(
      async ({ id, item, tone, scheme }) => {
        document.documentElement.dataset.uiTone = tone;
        document.documentElement.dataset.uiTheme = scheme;
        window.exampleEvents = [];
        window.showExample(id, item);
        // 테마 전환 후 새 장면에 쓰인 글꼴이 로드될 때까지 기다린다.
        document.body.getBoundingClientRect();
        await document.fonts.ready;
      },
      { id, item: scene.item, tone: scene.tone, scheme: scene.scheme },
    );
    const observations = [];
    for (const [i, step] of [scene, ...scene.steps].entries()) {
      if (i) {
        await page.evaluate(() => {
          window.exampleEvents = [];
        });
        try {
          await send(page, observations.at(-1).nodes, step);
        } catch (e) {
          observations.push({ error: e.message });
          break;
        }
      }
      let observation;
      for (const delay of [0, 100, 350]) {
        if (delay) await page.waitForTimeout(delay);
        // 모션 줄이기에서도 @layer base의 0.01ms 전환은 한 프레임 동안 이전
        // 글자 크기·위치를 보존한다. 스크린샷과 같은 최종 상태에서 측정한다.
        await page.evaluate(async () => {
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        if (scene.item === "drawer") {
          await page.waitForSelector('[data-slot="drawer-popup"]:is([data-starting-style],[data-ending-style])', {
            state: "detached",
            timeout: 3000,
          });
        }
        await page.evaluate(async () => {
          for (const animation of document.getAnimations()) {
            if (animation instanceof CSSTransition) animation.finish();
          }
          await document.fonts.ready;
        });
        observation = await page.evaluate(snapshot);
        if (!check(step, observation, "web").length) break;
      }
      observations.push(observation);
      await page.screenshot({ path: resolve(out, "web", id + "-" + i + ".png"), animations: "disabled" });
    }
    rows.push({ id, observations });
  }
  return rows;
}
