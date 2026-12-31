// Playwright와 Tauri가 같은 함수를 각 문서에서 실행한다.
async function probe(onState) {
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

  // 비교 목업에서만 열린 상태를 저장한다. 기본 동등성 검사는 저장소 없이 같은 경로를 지난다.
  async function record(node, name, components) {
    const state = measure(node, name, components);
    specimens.push(state);
    if (onState) await onState(node, state);
  }

  // 같은 결함이 양쪽에 있더라도 실패시킨다. 비교용 표본에는 실제로 사용한 슬롯만 기록한다.
  async function checkComposition() {
    const frame = document.querySelector('[data-specimen="사진집 편집실"]');
    const rect = (node) => node.getBoundingClientRect();
    const near = (a, b) => Math.abs(a - b) <= 1;
    async function toggle(name, value) {
      const control = frame.querySelector(`[role="switch"][aria-label="${name}"]`);
      const matches = () => control.getAttribute("aria-checked") === String(value);
      if (!matches()) control.click();
      await waitFor(matches, name);
    }

    function checkMenu(sidebar, width, actions, dark) {
      const rows = [...sidebar.querySelectorAll('[data-sidebar="menu-item"]')];
      const context = `사이드바 ${width}px · 보조 동작 ${actions} · 어두운 화면 ${dark}`;
      check(rows.length === 4 && near(rect(sidebar).width, width), context);
      const [firstIcon, firstLabel] = rows[0].querySelector('[data-sidebar="menu-button"]').children;
      for (const [index, row] of rows.entries()) {
        const button = row.querySelector('[data-sidebar="menu-button"]');
        const [icon, label] = button.children;
        const badge = row.querySelector('[data-sidebar="menu-badge"]');
        const action = row.querySelector('[data-sidebar="menu-action"]');
        const id = `${context} · ${badge.textContent}`;
        check(near(rect(icon).left, rect(firstIcon).left) && near(rect(label).left, rect(firstLabel).left), `${id} 정렬`);
        check(visible(label) && getComputedStyle(label).textOverflow === "ellipsis"
          && (label.scrollWidth > label.clientWidth) === (index !== 2), `${id} 이름 말줄임`);
        check(visible(badge) && badge.scrollWidth <= badge.clientWidth && rect(badge).right <= rect(row).right
          && rect(badge).left - rect(label).right >= 7 && getComputedStyle(badge).paddingLeft === "4px", `${id} 이름과 수량 충돌`);
        check(Boolean(action) === actions && (!action || (visible(action) && rect(action).left - rect(badge).right >= 3
          && rect(action).right <= rect(row).right)), `${id} 보조 동작 충돌`);
        if (index === 0) check(button.hasAttribute("data-active")
          && getComputedStyle(button).color === getComputedStyle(badge).color, `${id} 선택 수량색`);
      }
      const [a, b] = sidebar.querySelectorAll('[data-sidebar="menu-sub-button"]');
      check(near(rect(a).left, rect(b).left) && rect(a).left > rect(firstIcon).left
        && rect(a).top >= rect(rows[0].querySelector('[data-sidebar="menu-button"]')).bottom, `${context} 하위 메뉴`);

      // CollapsibleContent의 열린 패널과 같은 상자를 넣어 열 배치를 재고, 다음 조작 전에 원복한다.
      const sub = a.closest('[data-sidebar="menu-sub"]');
      const panel = document.createElement("div");
      panel.dataset.slot = "collapsible-content";
      panel.dataset.open = "";
      const before = rect(firstLabel);
      const indent = rect(a).left;
      sub.replaceWith(panel);
      try {
        panel.append(sub);
        check(near(rect(panel).width, rect(rows[0]).width) && near(rect(firstLabel).left, before.left)
          && near(rect(firstLabel).width, before.width) && near(rect(a).left, indent)
          && near(rect(b).left, indent) && rect(panel).top >= rect(firstLabel).bottom, `${context} 접이식 하위 메뉴`);
      } finally {
        panel.replaceWith(sub);
      }
    }

    function checkBody(album, width, dark) {
      const id = `사진집 ${width}px · 어두운 화면 ${dark}`;
      const guides = [...album.querySelectorAll("[data-guide]")].map(rect);
      check(near(rect(album).width, width) && album.scrollWidth <= album.clientWidth + 1, `${id} 가로 넘침`);
      check(guides.length === 6 && guides.every((box) => near(box.left, guides[0].left)), `${id} 시작점`);
      for (const [i, gap] of [24, 32, 8, 32, 8].entries()) {
        check(near(guides[i + 1].top - guides[i].bottom, gap), `${id} 구획 ${i + 1} 간격 ${gap}px`);
      }
      const cards = [...album.querySelectorAll('#album-summary [data-slot="card"]')];
      check(cards.length === 3 && cards.every((card) => {
        const value = card.querySelector("strong");
        return getComputedStyle(card.querySelector('[data-slot="card-header"]')).paddingLeft === "16px"
          && getComputedStyle(card.querySelector('[data-slot="card-title"] > span')).columnGap === "4px"
          && parseFloat(getComputedStyle(value).fontSize) > parseFloat(getComputedStyle(value.parentElement.nextElementSibling).fontSize);
      }), `${id} 지표의 간격과 숫자 위계`);
      const items = [...album.querySelectorAll('[data-slot="item"]')];
      check(items.length === 3 && items.every((row) => row.querySelector("time[datetime]")
        && row.querySelector('[data-slot="badge"]') && getComputedStyle(row).paddingLeft === "12px"
        && row.scrollWidth <= row.clientWidth + 1) && album.querySelectorAll('[data-slot="avatar"]').length === 3
        && album.querySelector('[role="progressbar"][aria-valuenow="75"]'), `${id} 검수자·납품일·진행률`);
    }

    for (const dark of [false, true]) {
      await toggle("어두운 화면", dark);
      const album = frame.querySelector("[data-album]");
      const sidebar = album.querySelector('[data-slot="sidebar-wrapper"]');
      check(Boolean(album.closest('[data-ui-theme="dark"]')) === dark, "사진집 밝기 전환");
      for (const actions of [false, true]) {
        await toggle("보조 동작", actions);
        for (const width of [200, 240, 256]) {
          sidebar.style.width = width + "px";
          checkMenu(sidebar, width, actions, dark);
        }
        sidebar.style.removeProperty("width");
      }
      if (dark) await record(album, "사진집 편집실 / 어두운 화면 · 보조 동작", ["sidebar", "theme-scope"]);
      album.style.flexShrink = "0";
      for (const width of [1280, 1080, 820, 390]) {
        album.style.width = width + "px";
        checkBody(album, width, dark);
      }
      album.style.removeProperty("width");
      album.style.removeProperty("flex-shrink");
      await toggle("보조 동작", false);
    }
    await toggle("어두운 화면", false);
    await toggle("측정선", true);
    await waitFor(() => [...frame.querySelectorAll("svg text")].map((n) => n.textContent).join() === "24,32,8,32,8", "사진집 간격 실측");
    await toggle("측정선", false);
  }
  await checkComposition();

  // 두 환경이 똑같이 잘못 표시하는 경우에도 실패하도록 조합별 기준을 먼저 확인한다.
  async function checkExamples() {
    const example = (name) => document.querySelector('[data-example="' + name + '"]');
    for (const name of [
      "button-groups", "button-toolbar", "inline-alerts", "timed-toast", "spacious-sidebar",
      "plain-field", "file-selection", "search-suggestions", "formatted-fields", "color-selection",
      "feature-intro", "cover-card", "side-card", "joined-cards", "masonry", "inline-edits", "plain-quote",
      "video-preview", "discussion", "profile", "photo-library", "task-board", "tables", "order-quantity",
      "kitchen", "stock", "booking", "receipt", "region-map",
    ]) {
      const node = example(name);
      check(node && visible(node) && node.scrollWidth <= node.clientWidth + 1, "조합 누락 또는 가로 넘침 — " + name);
    }
    for (const name of ["button-groups", "button-toolbar"]) {
      const groups = example(name).querySelectorAll('[data-slot="button-group"]');
      check(groups.length === 3, name + " 묶음 수");
      for (const group of groups) {
        const buttons = [...group.querySelectorAll("button")];
        const radius = getComputedStyle(buttons[0]).borderTopLeftRadius;
        check(parseFloat(radius) > 0, name + " 바깥 모서리");
        buttons.forEach((button, i) => {
          const css = getComputedStyle(button);
          const left = i === 0 ? radius : "0px";
          const right = i === buttons.length - 1 ? radius : "0px";
          check(css.borderTopLeftRadius === left && css.borderBottomLeftRadius === left &&
            css.borderTopRightRadius === right && css.borderBottomRightRadius === right, name + " 모서리 " + i);
        });
      }
    }
    const profile = example("profile");
    const avatar = profile.querySelector('[data-slot="avatar"]');
    avatar.scrollIntoView({ block: "center" });
    await waitFor(() => avatar.querySelector("img")?.naturalWidth, "프로필 사진");
    check(getComputedStyle(avatar).overflow === "hidden" &&
      avatar.getBoundingClientRect().bottom < profile.querySelector('[data-slot="card-title"]').getBoundingClientRect().top,
      "프로필 사진이 원형 영역 안에 있고 이름을 가리지 않음");
    const sidebar = example("spacious-sidebar");
    const row = sidebar.querySelector('[data-slot="sidebar-menu-button"]');
    check(row.getBoundingClientRect().height >= 36 && row.querySelector("span").getBoundingClientRect().left -
      row.querySelector("svg").getBoundingClientRect().right === 12, "넓은 메뉴 간격");
    check(example("inline-alerts").querySelectorAll('[data-slot="alert"]').length === 5, "한 줄 알림 다섯 종류");
    example("timed-toast").querySelector("[data-show-toast]").click();
    const notice = await waitFor(() => document.querySelector('[data-sonner-toast] [data-slot="toast-notification"]'), "알림 열기");
    check(notice.querySelector('[data-slot="toast-countdown"]'), "알림 잔여 시간");
    notice.querySelector('button[aria-label="알림 닫기"]').click();
    await waitFor(() => !notice.isConnected, "알림 닫기");

    check(document.querySelector("#review-plain").readOnly && document.querySelector("#review-file").multiple, "읽기 전용 및 여러 파일");
    check(example("search-suggestions").querySelector('[data-slot="separator"]'), "검색 아이콘 구분선");
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    for (const [id, raw, expected] of [
      ["review-date", "20261231", "2026/12/31"], ["review-phone", "01012345678", "(010) 1234-5678"],
    ]) {
      const field = document.getElementById(id);
      setValue.call(field, raw);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      await waitFor(() => field.value === expected, id + " 입력 형식");
    }
    example("formatted-fields").reset();
    const picker = example("color-selection");
    const swatch = picker.querySelector('[data-color][aria-pressed="false"]');
    swatch.click();
    await waitFor(() => picker.querySelector('input[type="text"], input[data-slot="input"]').value === swatch.dataset.color, "색상 선택");
    picker.reset();

    check(example("feature-intro").querySelector("button[aria-expanded]"), "상세 안내");
    for (const name of ["cover-card", "side-card"]) {
      check(visible(example(name).querySelector('[data-slot="card-media"]')), name + " 이미지");
    }
    check(example("joined-cards").querySelectorAll("article").length === 3, "연결형 카드");
    const tiles = [...example("masonry").querySelectorAll('[data-slot="masonry-item"]')].map((el) => el.getBoundingClientRect());
    check(tiles.length > 2 && tiles.every((a, i) => tiles.slice(i + 1).every((b) =>
      a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)), "카드 겹침");
    check(["mark", "del", "ins", "small"].every((tag) => example("inline-edits").querySelector(tag)) &&
      example("plain-quote").querySelector("blockquote"), "본문 의미 태그 및 인용");
    example("video-preview").querySelector("button").click();
    const player = await waitFor(() => document.querySelector('[data-slot="dialog-content"] [data-slot="video-player"]'), "영상 창 열기");
    player.closest('[data-slot="dialog-content"]').querySelector('[data-slot="dialog-close"]').click();
    await waitFor(() => !player.isConnected, "영상 창 닫기");

    const order = example("order-quantity");
    for (const [action, amount] of [["늘리기", "22,500원"], ["줄이기", "15,000원"]]) {
      order.querySelector('[aria-label="수량 ' + action + '"]').click();
      await waitFor(() => order.querySelector('[role="status"]').textContent === amount, "주문 금액 " + amount);
    }
  }
  const previousTop = scrollY;
  await checkExamples();
  scrollTo({ top: previousTop, behavior: "instant" });

  // 공용 카탈로그에서 이름과 초기값을 확인하고 각 조작 후 원래 상태로 되돌린다.
  for (const [role, labelId, name, initial, disabled = false] of [
    ["checkbox", "shadcn-cb-1-label", "요구사항 정리", true],
    ["checkbox", "shadcn-cb-2-label", "시안 작성", false],
    ["checkbox", "shadcn-cb-3-label", "작업 목록 (부분 선택)", "mixed"],
    ["checkbox", "shadcn-cb-4-label", "보관 목록 (부분 선택 · 비활성)", "mixed", true],
    ["switch", "more-switch-1-label", "리뷰 알림 받기", false],
    ["switch", "more-switch-2-label", "승인 시 자동 보관", true],
    ["switch", "more-switch-3-label", "마일스톤 요약 (compact)", true],
    ["switch", "more-switch-4-label", "외부 공유 (비활성)", false, true],
  ]) {
    const control = document.querySelector(`[role="${role}"][aria-labelledby="${labelId}"]`);
    check(control && visible(control) && document.getElementById(labelId)?.textContent === name, `${name} 이름`);
    // 부분 선택에서는 숨은 입력의 값이 바뀌어도 가로선과 mixed는 유지된다.
    const mixed = initial === "mixed";
    const input = control.parentElement.querySelector('input[type="checkbox"]');
    const checked = initial === true;
    const matches = (value) => {
      if (control.getAttribute("aria-checked") !== (mixed ? "mixed" : String(value))) return false;
      if (role !== "checkbox") return true;
      if (mixed && (!input?.indeterminate || input.checked !== value)) return false;
      const marks = [...control.querySelectorAll("svg")].filter(visible);
      if (!mixed && !value) return marks.length === 0;
      return marks.length === 1 && marks[0].dataset.slot === (mixed ? "checkbox-mixed" : "checkbox-check");
    };
    check(matches(checked), `${name} 초기값과 표시`);
    check((control.getAttribute("aria-disabled") === "true") === disabled, `${name} 비활성 상태`);
    if (mixed && disabled) {
      const box = getComputedStyle(control.querySelector('[data-slot="checkbox-box"]'));
      const muted = box.getPropertyValue("--muted").trim();
      check(CSS.supports("color", muted) && rgba(box.backgroundColor).join() === rgba(muted).join(),
        `${name} 배경색은 --muted`);
    }
    control.click();
    if (disabled) {
      await delay(50);
      check(matches(checked) && control.tabIndex < 0, `${name} 클릭 무시 및 탭 순서 제외`);
    } else {
      await waitFor(() => matches(!checked), `${name} 전환`);
      control.click();
      await waitFor(() => matches(checked), `${name} 복원`);
    }
  }

  const trigger = [...document.querySelectorAll("button")].find((b) => b.textContent === "짧은 본문 폼 열기");
  check(trigger, "ModalDialog 열기 버튼");
  trigger.click();
  const field = await waitFor(() => document.getElementById("modal-memo-short"), "ModalDialog 열기");
  field.focus();
  check(document.activeElement === field, "ModalDialog 입력 포커스");
  const dialog = field.closest('[role="dialog"]');
  await record(dialog, "modal-dialog / open", ["modal-dialog"]);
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
  await record(bubble, "popover / arrow open", ["popover"]);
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
  await record(face, "date-picker / open", ["date-picker", "calendar"]);
  panel.querySelector('[data-day="2026-12-26"] button').click();
  await waitFor(() => panel.querySelector('[data-day="2026-12-26"][data-selected]'), "DatePicker 날짜 고르기");
  check(picker.textContent.includes("12월 24일"), "DatePicker 가 설정 전에 값을 바꿈");
  [...panel.querySelectorAll("button")].find((b) => b.textContent === "설정").click();
  await waitFor(() => !panel.isConnected && picker.textContent === "2026년 12월 26일 (토) 오후 02:30", "DatePicker 설정");
  check(document.activeElement === picker, "DatePicker 를 닫은 뒤 포커스가 버튼에 없음");

  const ghost = document.querySelector('[data-slot="date-picker"][aria-label="도구 모음 고른 기한"]');
  check(ghost, "ghost DatePicker 열기 버튼");
  const clear = "rgba(0, 0, 0, 0)";
  const paint = (el) => [getComputedStyle(el).borderTopColor, getComputedStyle(el).backgroundColor];
  check(paint(ghost).every((color) => color === clear), "ghost DatePicker 에 테두리나 바탕이 있음");
  check(paint(picker)[0] !== clear, "DatePicker 의 기본 테두리가 사라짐");
  ghost.scrollIntoView({ block: "center" });
  ghost.click();
  const ghostPanel = await waitFor(() => document.querySelector('[data-slot="date-picker-panel"]'), "ghost DatePicker 열기");
  const ghostFace = ghostPanel.closest('[data-slot="popover-content"]');
  await waitFor(() => [ghost, ghostFace].every((el) => el.getAnimations().every((a) => a.playState === "finished")), "ghost DatePicker 등장 끝");
  check(ghost.getAttribute("aria-expanded") === "true" && paint(ghost)[1] !== clear, "펼친 ghost DatePicker 가 강조되지 않음");
  await record(ghost, "date-picker / ghost open", ["date-picker", "button"]);
  ghostPanel.querySelector('[data-day="2026-12-26"] button').click();
  await waitFor(() => !ghostPanel.isConnected && ghost.textContent === "2026년 12월 26일 (토)", "ghost DatePicker 날짜 고르기");
  check(document.activeElement === ghost, "ghost DatePicker 를 닫은 뒤 포커스가 버튼에 없음");
  scrollTo(0, 0);

  // 두 환경에서 똑같이 넘쳐도 실패하도록 좁은 창 양끝과 본문 폭을 직접 검사한다.
  const narrow = document.createElement("iframe");
  narrow.width = "320";
  narrow.height = "844";
  narrow.src = location.href;
  document.body.append(narrow);
  try {
    const trigger = await waitFor(() => narrow.contentDocument?.querySelector(
      '[data-specimen="사진집 편집실"] [aria-label="선별 완료 집계 기준"]'
    ), "320px 수치 설명 버튼");
    const doc = trigger.ownerDocument;
    await setup(doc);
    check(doc.documentElement.clientWidth === 320, "320px 검사 창 폭");
    trigger.scrollIntoView({ block: "center" });
    trigger.click();
    const popup = await waitFor(() => doc.querySelector('[data-slot="popover-content"]'), "수치 설명 열기");
    await waitFor(() => {
      const { left, right, width } = popup.getBoundingClientRect();
      return left >= 5 && right <= 315 && width === 310 && popup.scrollWidth === popup.clientWidth;
    }, "320px 수치 설명 양쪽 여백과 본문 줄바꿈");
    await record(popup, "info-popover / 320px", ["info-popover"]);
    trigger.click();
    await waitFor(() => !popup.isConnected, "수치 설명 닫기");
  } finally {
    narrow.remove();
  }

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
    await record(page, name, [view === "theme-page" ? "theme-scope" : "tone"]);
    frame.remove();
  }

  check(!window.__parityErrors.length, `조작 중 실행 오류 — ${window.__parityErrors.join(", ")}`);
  return {
    viewport: { width: innerWidth, height: innerHeight },
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduce" : "no-preference",
    specimens,
  };
}
