/** 기본 화면에서는 호출 버튼만 보이는 문서 메뉴, 제출 확인창, 알림을 연다. */
export async function captureFeedback(page, save) {
  const open = async (item, name) => {
    const trigger = page.locator(`[data-specimen="${item}.tsx"]`).getByRole("button", { name, exact: true });
    await trigger.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await trigger.click();
    await page.mouse.move(0, 0);
  };

  await open("docs-mobile-menu", "문서 메뉴 표본 열기");
  const menu = page.getByRole("dialog", { name: "문서 메뉴", exact: true });
  await menu.getByRole("navigation", { name: "모바일 문서 목록" }).waitFor({ state: "visible" });
  await save(menu, "docs-mobile-menu / 문서 목록 열림", ["docs-mobile-menu"], ["docs-mobile-menu/DocsMobileMenu"]);
  await menu.getByRole("button", { name: "문서 메뉴 닫기" }).click();
  await menu.waitFor({ state: "hidden" });

  await open("confirm-submit", "리뷰 요청 — 검토 중");
  const confirm = page.getByRole("alertdialog", { name: "MS-02 를 리뷰에 올릴까요?", exact: true });
  await confirm.getByRole("button", { name: "요청한다" }).waitFor({ state: "visible" });
  await save(confirm, "confirm-submit / 리뷰 요청 전 확인", ["confirm-submit"], ["confirm-submit/ConfirmSubmit"]);
  await confirm.getByRole("button", { name: "취소" }).click();
  await confirm.waitFor({ state: "hidden" });

  // 알림은 자동으로 사라지므로 마지막에 열고 마운트된 본문을 바로 기록한다.
  await open("sonner", "리뷰 요청 알림");
  const toast = page.locator('[data-sonner-toast][data-mounted="true"][data-visible="true"]')
    .filter({ hasText: "리뷰 요청을 보냈습니다" });
  await toast.waitFor({ state: "visible" });
  await save(toast, "sonner / 리뷰 요청 알림", ["sonner"], ["sonner/Toaster"]);
}
