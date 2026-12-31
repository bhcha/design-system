/** 기본 표본에선 닫혀 있거나 검색해야 나오는 요소를 실제로 조작한다. */
export async function captureOpenStates(page, save) {
  const site = name => page.locator(`[data-specimen="${name}.tsx"]`);
  const slot = name => page.locator(`[data-slot="${name}"]`);
  const visible = target => target.first().waitFor({ state: "visible" });
  const hidden = target => target.first().waitFor({ state: "hidden" });
  const button = (root, name) => root.getByRole("button", { name, exact: true });
  const center = async target => {
    await page.mouse.move(0, 0);
    await target.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  };
  const close = async layer => {
    await page.keyboard.press("Escape");
    await page.mouse.move(0, 0);
    await hidden(layer);
  };
  const record = async (target, item, label, names) => {
    await save(target, item + " / " + label, [item], names.map(name => item + "/" + name));
  };

  // 하위 메뉴도 별도 포털이다. 부모 메뉴와 함께 찍어 체크 · 라디오 선택과 정렬을 비교한다.
  const trigger = button(site("dropdown-menu"), "작업 메뉴");
  await center(trigger);
  await trigger.click();
  await visible(slot("dropdown-menu-checkbox-item"));
  await slot("dropdown-menu-sub-trigger").hover();
  await visible(slot("dropdown-menu-radio-item"));
  await record(slot("dropdown-menu-content").or(slot("dropdown-menu-sub-content")),
    "dropdown-menu", "체크 항목과 하위 메뉴의 라디오 선택", [
      "DropdownMenuContent", "DropdownMenuGroup", "DropdownMenuLabel", "DropdownMenuItem",
      "DropdownMenuShortcut", "DropdownMenuCheckboxItem", "DropdownMenuSeparator", "DropdownMenuSub",
      "DropdownMenuSubTrigger", "DropdownMenuSubContent", "DropdownMenuRadioGroup", "DropdownMenuRadioItem",
    ]);
  await close(slot("dropdown-menu-sub-content"));
  await close(slot("dropdown-menu-content"));

  const select = site("select").locator('[aria-label="작업 상태"]');
  await center(select);
  await select.click();
  await visible(slot("select-label"));
  await record(slot("select-content"), "select", "작업 상태 그룹과 선택한 항목",
    ["SelectContent", "SelectGroup", "SelectLabel", "SelectItem"]);
  await close(slot("select-content"));

  // 캔버스의 빈 곳과 기존 항목에서 서로 다른 메뉴가 열린다.
  const canvas = site("context-menu").locator('[aria-label="캔버스 표본"]');
  const context = slot("context-menu-content");
  await center(canvas);
  await canvas.click({ button: "right" });
  await visible(slot("context-menu-label"));
  await record(context, "context-menu", "빈 곳에서 추가",
    ["ContextMenu", "ContextMenuGroup", "ContextMenuLabel", "ContextMenuItem", "ContextMenuSeparator"]);
  await close(context);
  await canvas.locator("[data-canvas-item]").click({ button: "right" });
  await visible(context.getByText("붙여넣기", { exact: true }));
  await record(context, "context-menu", "기존 항목의 편집과 비활성 동작",
    ["ContextMenu", "ContextMenuItem", "ContextMenuSeparator"]);
  await close(context);

  const link = site("hover-card").locator("a");
  await center(link);
  await link.hover();
  await visible(slot("hover-card-content"));
  await record(link.or(slot("hover-card-content")), "hover-card", "링크 위에서 미리 보기",
    ["HoverCardTrigger", "HoverCardContent"]);
  await close(slot("hover-card-content"));

  const controls = page.locator('[data-specimen-state="트리거 → 오버레이"]');
  const tooltip = button(controls, "Tooltip");
  await center(tooltip);
  await tooltip.hover();
  await visible(slot("tooltip-content"));
  await record(tooltip.or(slot("tooltip-content")), "tooltip", "보조 설명 표시",
    ["TooltipTrigger", "TooltipContent"]);
  await close(slot("tooltip-content"));

  const popover = button(controls, "Popover");
  await center(popover);
  await popover.click();
  await visible(slot("popover-description"));
  await record(popover.or(slot("popover-content")), "popover", "제목과 설명",
    ["PopoverTrigger", "PopoverContent", "PopoverHeader", "PopoverTitle", "PopoverDescription"]);
  await close(slot("popover-content"));

  const collapsible = page.locator('[data-specimen*="collapsible.tsx"]');
  const candidates = collapsible.locator('[data-slot="collapsible-content"]');
  const disclosure = button(collapsible, "작업 후보 펼치기");
  await center(disclosure);
  await disclosure.click();
  await visible(candidates);
  await record(collapsible.locator('[data-slot="collapsible"]'), "collapsible", "작업 후보 펼침",
    ["Collapsible", "CollapsibleTrigger", "CollapsibleContent"]);
  await disclosure.click();
  await hidden(candidates);

  const help = button(site("help-overlay"), "도움말 열기");
  await center(help);
  await help.click();
  await visible(slot("help-overlay-badge").nth(2));
  await record(slot("help-overlay").or(slot("help-overlay-badge")), "help-overlay", "세 대상의 번호 안내",
    ["HelpOverlay"]);
  await close(slot("help-overlay"));

  const board = button(site("selection-toolbar"), "스토리보드");
  await center(board);
  await board.click();
  await slot("selection-toolbar-more").click();
  await visible(slot("selection-toolbar-menu"));
  await record(board.or(slot("selection-toolbar")).or(slot("selection-toolbar-menu")),
    "selection-toolbar", "스토리보드 선택과 더보기 메뉴", ["SelectionToolbar"]);
  await close(slot("selection-toolbar-menu"));
  await board.click();
  await hidden(slot("selection-toolbar"));

  const tour = site("guided-tour");
  const start = button(tour, "투어 시작");
  await center(start);
  await start.click();
  await slot("guided-tour-next").click();
  await visible(slot("guided-tour-task"));
  const cuts = tour.getByRole("group", { name: "스토리보드 컷" });
  await record(cuts.or(slot("guided-tour")), "guided-tour", "컷 선택 과제", ["GuidedTour"]);
  await button(cuts, "컷 02").click();
  await visible(page.locator('[data-slot="guided-tour-task"][data-state="done"]'));
  await record(cuts.or(slot("guided-tour")), "guided-tour", "컷 선택 완료", ["GuidedTour"]);
  await slot("guided-tour-skip").click();
  await hidden(slot("guided-tour"));
  await button(cuts, "컷 02").click();

  // 자동으로 깜박이는 텍스트 커서는 입력한 내용과 결과의 시각 비교에서 제외한다.
  const caret = await page.addStyleTag({ content: "input { caret-color: transparent !important }" });
  try {
    const projectInput = page.locator('input[aria-label="프로젝트 검색"]');
    const search = site("combobox").locator(projectInput);
    const field = site("combobox").locator('[data-slot="input-group"]').filter({ has: projectInput });
    await center(search);
    await search.fill("Sample");
    await visible(slot("combobox-item").nth(1));
    await record(field.or(slot("combobox-content")), "combobox", "프로젝트 두 건 검색",
      ["ComboboxInput", "ComboboxContent", "ComboboxList", "ComboboxItem"]);
    await search.fill("박물관 소장품");
    await visible(slot("combobox-empty"));
    await record(field.or(slot("combobox-content")), "combobox", "프로젝트 검색 결과 없음",
      ["ComboboxInput", "ComboboxContent", "ComboboxEmpty"]);
    await search.clear();
    await close(slot("combobox-content"));

    const palette = site("command");
    const input = palette.locator('input[aria-label="작업 명령 검색"]');
    await center(input);
    await input.fill("열람 예약");
    await visible(palette.locator('[data-slot="command-empty"]'));
    await record(palette.locator('[data-slot="command"]'), "command", "명령 검색 결과 없음",
      ["Command", "CommandInput", "CommandList", "CommandEmpty"]);
    await input.clear();
    const open = button(palette, "명령 팔레트 열기");
    await center(open);
    await open.click();
    const dialog = slot("dialog-content").filter({ has: slot("command") });
    await visible(dialog.locator('[data-slot="command-item"][aria-selected="true"]'));
    await record(dialog, "command", "명령 팔레트 열림",
      ["CommandDialog", "Command", "CommandInput", "CommandList", "CommandGroup", "CommandItem"]);
    await close(dialog);
  } finally {
    await caret.evaluate(el => el.remove());
  }
}
