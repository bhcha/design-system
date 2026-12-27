// Playwright와 Tauri가 같은 함수를 각 문서에서 실행한다.
async function probe() {
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function check(condition, label) {
    if (!condition) throw new Error(label);
  }
  async function waitFor(read, label) {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const value = read();
      if (value) return value;
      await delay(50);
    }
    throw new Error(`시간 초과 — ${label}`);
  }

  async function setup(doc) {
    await doc.fonts.ready;
    await delay(500);
    const win = doc.defaultView;
    check(win.__parityErrors?.length === 0, `페이지 실행 오류 — ${win.__parityErrors?.join(", ")}`);
    check(win.innerWidth === doc.documentElement.clientWidth, "스크롤바로 인한 표시 폭 차이");
  }
  function visible(el) {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility === "visible";
  }
  // 브라우저별 색 표현(rgb, oklch, color())을 같은 sRGB 바이트로 비교한다.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const colors = new Map();
  function rgba(color) {
    if (!colors.has(color)) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      colors.set(color, Array.from(ctx.getImageData(0, 0, 1, 1).data));
    }
    return colors.get(color);
  }

  // 예를 들어 같은 19.2px을 WebKit은 19.200001px로 직렬화할 수 있다.
  const lengths = (value, scale = 1000) =>
    value.replace(/[\d.]+(?=px)/g, (n) => String(Math.round(Number(n) * scale) / scale));
  function sample(node) {
    const css = node.ownerDocument.defaultView.getComputedStyle(node);
    const hasBox = node.getClientRects().length > 0;
    const option = node.localName === "option";
    return {
      tag: node.localName, slot: node.dataset.slot, role: node.getAttribute("role"),
      fontSize: css.fontSize, lineHeight: css.lineHeight, fontWeight: css.fontWeight,
      // 줄임 처리는 엔진마다 display 문자열이 다르다. 실제 상자 유무와 줄 수를 본다.
      hasBox, lineClamp: css.webkitLineClamp,
      ...(option ? { label: node.label, value: node.value, selected: node.selected } : {}),
      visibility: css.visibility, opacity: css.opacity, position: css.position,
      border: lengths(css.borderWidth), radius: lengths(css.borderRadius),
      padding: lengths(css.padding), margin: lengths(css.margin, 100),
      // 닫힌 네이티브 메뉴에서 상자도 자식 요소도 없는 option의 기본 gap은 배치에 쓰이지 않는다.
      gap: option && !hasBox && !node.childElementCount ? null : lengths(css.gap),
      color: rgba(css.color), background: rgba(css.backgroundColor),
      ...Object.fromEntries([
        "hidden", "disabled", "readonly", "required", "aria-hidden", "aria-checked", "aria-expanded",
        "aria-pressed", "aria-disabled", "aria-selected", "aria-invalid", "aria-busy", "aria-current", "data-status",
      ]
        .filter((key) => node.hasAttribute(key)).map((key) => [key, node.getAttribute(key)])),
    };
  }
  function measure(root, name, components) {
    return { name, components, slots: [root, ...root.querySelectorAll(":scope > *, [data-slot]")].map(sample) };
  }

  await waitFor(() => document.querySelector("footer[data-covers]"), "카탈로그");
  await setup(document);
  await waitFor(() => document.querySelector('[data-specimen="command.tsx"] [aria-selected="true"]'), "첫 명령 선택");
  check(document.querySelector(".cm-searchMatch-selected"), "마크다운 첫 검색 결과 없음");
  check(scrollY === 0, `초기 렌더가 문서를 ${scrollY}px 아래로 이동시킴`);
  const images = [...document.querySelectorAll("figure img")];
  check(images.length, "Figure 표본 없음");
  for (const image of images) {
    image.loading = "eager";
    await waitFor(() => image.complete && image.naturalWidth, image.alt);
  }
  const videos = [...document.querySelectorAll('[data-slot="video-player"] video[preload="none"]')];
  check(videos.length && videos.every((v) =>
    v.paused && v.closest('[data-slot="video-player"]').dataset.status === "ready"
  ), "VideoPlayer가 재생 전에 대기 또는 오류 상태로 표시됨");

  const specimens = [...document.querySelectorAll("[data-specimen], footer[data-covers]")].map((frame) => {
    const { specimen = "", specimenState = "", covers = "" } = frame.dataset;
    const name = [specimen || covers, specimenState].filter(Boolean).join(" / ");
    const root = specimen ? frame.querySelector('[data-slot="card-content"]') : frame;
    check(root && visible(root) && root.childElementCount, `빈 표본 — ${name}`);
    const covered = new Set();
    for (const [, file] of specimen.matchAll(/([a-z0-9-]+)\.tsx/g)) covered.add(file);
    for (const file of covers.split(" ").filter(Boolean)) covered.add(file);
    return measure(root, name, [...covered].sort());
  });

  const checkbox = document.querySelector('[aria-labelledby="shadcn-cb-1-label"][role="checkbox"]');
  check(checkbox?.getAttribute("aria-checked") === "true", "Checkbox 초기값");
  for (const state of ["false", "true"]) {
    checkbox.click();
    await waitFor(() => checkbox.getAttribute("aria-checked") === state, `Checkbox ${state}`);
  }

  const trigger = [...document.querySelectorAll("button")].find((b) => b.textContent === "짧은 본문 폼 열기");
  check(trigger, "ModalDialog 열기 버튼");
  trigger.click();
  const field = await waitFor(() => document.getElementById("modal-memo-short"), "ModalDialog 열기");
  field.focus();
  check(document.activeElement === field, "ModalDialog 입력 포커스");
  const dialog = field.closest('[role="dialog"]');
  specimens.push(measure(dialog, "modal-dialog / open", ["modal-dialog"]));
  dialog.querySelector('[aria-label="닫기"]').click();
  await waitFor(() => trigger.getAttribute("aria-expanded") === "false"
    && (!dialog.isConnected || dialog.hasAttribute("data-closed")), "ModalDialog 닫기");

  const balloon = [...document.querySelectorAll("button")].find((b) => b.textContent === "말풍선 아래");
  check(balloon, "꼬리 있는 Popover 열기 버튼");
  balloon.scrollIntoView({ block: "center" });
  balloon.click();
  const tail = await waitFor(() => document.querySelector('[data-slot="popover-arrow"]'), "꼬리 있는 Popover 열기");
  const bubble = tail.closest('[data-slot="popover-content"]');
  await waitFor(() => bubble.getAnimations().every((a) => a.playState === "finished"), "Popover 등장 끝");
  const [from, to] = [balloon, tail].map((el) => el.getBoundingClientRect());
  const across = ["left", "right"].includes(tail.dataset.side) ? ["top", "bottom"] : ["left", "right"];
  const center = (to[across[0]] + to[across[1]]) / 2;
  check(center > from[across[0]] && center < from[across[1]], "꼬리가 트리거를 가리키지 않음");
  specimens.push(measure(bubble, "popover / arrow open", ["popover"]));
  balloon.click();
  await waitFor(() => balloon.getAttribute("aria-expanded") === "false" && !tail.isConnected, "꼬리 있는 Popover 닫기");

  const picker = document.querySelector('[data-slot="date-picker"][aria-label="알림 시각"]');
  check(picker, "DatePicker 열기 버튼");
  picker.scrollIntoView({ block: "center" });
  picker.click();
  const panel = await waitFor(() => document.querySelector('[data-slot="date-picker-panel"]'), "DatePicker 열기");
  const face = panel.closest('[data-slot="popover-content"]');
  await waitFor(() => face.getAnimations().every((a) => a.playState === "finished"), "DatePicker 등장 끝");
  check(document.activeElement?.dataset.day === "2026-12-24", "DatePicker 가 고른 날에 포커스를 주지 않음");
  check(face.scrollHeight === face.clientHeight, "DatePicker 안에 스크롤이 생김");
  specimens.push(measure(face, "date-picker / open", ["date-picker", "calendar"]));
  panel.querySelector('[data-day="2026-12-26"] button').click();
  await waitFor(() => panel.querySelector('[data-day="2026-12-26"][data-selected]'), "DatePicker 날짜 고르기");
  check(picker.textContent.includes("12월 24일"), "DatePicker 가 설정 전에 값을 바꿈");
  [...panel.querySelectorAll("button")].find((b) => b.textContent === "설정").click();
  await waitFor(() => !panel.isConnected && picker.textContent === "2026년 12월 26일 (토) 오후 02:30", "DatePicker 설정");
  check(document.activeElement === picker, "DatePicker 를 닫은 뒤 포커스가 버튼에 없음");
  scrollTo(0, 0);

  // 문서 전체에 적용되는 테마와 톤은 카탈로그의 실제 링크로 연다.
  for (const [view, light] of [["theme-page", false], ["tone-page", false], ["tone-page", true]]) {
    const name = `${view} / ${light ? "light" : "dark"}`;
    const link = [...document.links].find((a) => {
      const params = new URL(a.href).searchParams;
      return params.get("view") === view && (params.get("theme") === "light") === light;
    });
    check(link, `링크 없음 — ${name}`);
    const frame = document.createElement("iframe");
    frame.width = String(innerWidth);
    frame.height = String(innerHeight);
    frame.src = link.href;
    document.body.append(frame);
    const page = await waitFor(() => frame.contentDocument?.querySelector("main"), name);
    const doc = page.ownerDocument;
    await setup(doc);
    check(!!doc.querySelector('[data-ui-theme="dark"][data-ui-theme-extent="page"]') === !light, name);
    check(!!doc.querySelector('[data-ui-tone="app"]') === (view === "tone-page"), name);
    specimens.push(measure(page, name, [view === "theme-page" ? "theme-scope" : "tone"]));
    frame.remove();
  }

  check(!window.__parityErrors.length, `조작 중 실행 오류 — ${window.__parityErrors.join(", ")}`);
  return {
    viewport: { width: innerWidth, height: innerHeight },
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduce" : "no-preference",
    specimens,
  };
}
