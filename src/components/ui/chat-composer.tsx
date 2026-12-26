"use client"

/**
 * ChatComposer — 대화 입력기. 여러 줄 입력 칸 · 보내기 ↔ 중지 버튼 하나 · 첨부 목록과 삭제 · 앱의 동작 자리(actions).
 * 값 · 응답 상태 · 첨부 배열 · 실제 전송과 중지는 앱이 갖고, 컴포넌트는 키 · 누름을 걸러 콜백을 부른다.
 *
 * 해부도
 *   div[data-slot=chat-composer][data-status=idle|sending|responding]                      (layout=stacked, 기본)
 *      [data-drop-active=true](dropActive 이고 disabled 가 아닐 때만)
 *   ├─ InputGroup (role=group, 이름 없음)
 *   │   ├─ InputGroupAddon block-start [data-slot=chat-composer-context-row]            (맥락 이름표가 있을 때만)
 *   │   │   └─ ul[aria-label=맥락][data-slot=chat-composer-context-tags]
 *   │   │       └─ li[data-slot=chat-composer-context-tag] > Badge secondary
 *   │   │           ├─ span[data-slot=chat-composer-context-label] 이름표 글자(한 줄 말줄임)
 *   │   │           └─ Button ghost icon-xs [data-slot=chat-composer-context-remove]
 *   │   │                 aria-label="{이름표} 맥락 삭제" > XIcon(장식)                       (onRemoveContextTag 가 있을 때만)
 *   │   ├─ InputGroupAddon block-start [data-slot=chat-composer-attachments-row]        (첨부가 있을 때만)
 *   │   │   └─ ul[aria-label=첨부][data-slot=chat-composer-attachments]
 *   │   │       └─ li[data-slot=chat-composer-attachment][data-invalid=true](invalid 일 때만) > Item outline xs
 *   │   │           ├─ ItemMedia image [data-slot=chat-composer-attachment-media] {media}      (media 가 있을 때만, 장식)
 *   │   │           ├─ ItemContent: ItemTitle 이름 · ItemDescription 보조 글자(있을 때)
 *   │   │           │     · ItemDescription[id][data-slot=chat-composer-attachment-reason] CircleAlertIcon(장식) + 이유 글  (invalid 일 때만)
 *   │   │           └─ ItemActions: Button ghost icon-xs [data-slot=chat-composer-remove]
 *   │   │                 aria-label="{이름} 첨부 삭제" [aria-describedby=이유 줄](invalid 일 때만) > XIcon(장식)   (onRemoveAttachment 가 있을 때만)
 *   │   │       └─ li[data-slot=chat-composer-attachment][data-media-display=tile] > Item outline xs(테두리 · 여백 없음)
 *   │   │           (mediaDisplay=tile · media 있음 · invalid 아님. 위와 같은 뼈대의 같은 자리라 모양이 바뀌어도 삭제 버튼이 같은 요소다)
 *   │   │           ├─ ItemMedia image [role=img][aria-label=이름, meta][title] [data-slot=chat-composer-attachment-preview] {media}
 *   │   │           └─ ItemActions(그림 위에 겹친 자리. ::before 는 포커스 때의 바탕색 판)
 *   │   │               └─ Button icon-xs [data-slot=chat-composer-remove] aria-label="{이름} 첨부 삭제"   (onRemoveAttachment 가 있을 때만)
 *   │   │                     > span[data-slot=chat-composer-remove-face] > XIcon(장식). ::after 는 터치의 누르는 자리
 *   │   ├─ InputGroupTextarea [aria-label=label] rows=1 (data-slot=input-group-control)
 *   │   ├─ InputGroupAddon block-end
 *   │   │   ├─ div[data-slot=chat-composer-actions] {actions}                              (비어 있어도 그린다)
 *   │   │   └─ Button sm [data-slot=chat-composer-submit][data-mode=send|stop]
 *   │   │         [aria-busy](보내는 중일 때만) [aria-describedby](sendBlocked 인 보내기 · 보내는 중일 때만)
 *   │   │         ArrowUpIcon | SquareIcon(장식) + "보내기" | "중지"   (보내는 중에는 Button loading 의 내용 구조)
 *   │   └─ div[aria-hidden][data-slot=chat-composer-drop-indicator] 겹치는 점선 틀          (dropActive 이고 disabled 가 아닐 때만)
 *   └─ div[role=status][aria-live=polite][aria-atomic=true][data-slot=chat-composer-status].sr-only > span(낭독 문장)
 *
 *   div[data-slot=chat-composer][data-status][data-layout=inline]                          (layout=inline)
 *   ├─ InputGroup (grid 세 열: actions · 입력 칸 · 버튼. 이름표 줄 · 끌어 놓기 틀은 위와 같다 — 이름표 줄은 행 전체)
 *   │   ├─ InputGroupAddon block-start [data-slot=chat-composer-attachments-row]        (첨부가 있을 때만. 입력 줄 위의 행 전체, 안쪽은 위와 같다)
 *   │   ├─ div[data-slot=chat-composer-actions] {actions}                                  (actions 가 있을 때만)
 *   │   ├─ InputGroupTextarea [aria-label=label] rows=1                                    (stacked 와 같은 자리의 같은 요소)
 *   │   └─ Button icon-sm [data-slot=chat-composer-submit][data-mode=send|stop] aria-label="보내기" | "중지"
 *   │         ArrowUpIcon | SquareIcon(장식). 나머지 속성은 stacked 와 같다
 *   └─ div[role=status] …                                                                  (위와 같다)
 *
 *   div[data-slot=chat-composer][data-status][data-layout=inline][data-submit-display=label]   (layout=inline · submitDisplay=label)
 *   ├─ InputGroup (inline 과 같다. 안에 버튼이 없다)
 *   ├─ Button sm [data-slot=chat-composer-submit][data-mode=send|stop]                         (껍데기 밖 오른쪽. 좁으면 아래 줄 오른쪽 끝)
 *   │   └─ span[data-slot=chat-composer-submit-faces] 겹친 두 얼굴
 *   │       ├─ span[data-slot=chat-composer-submit-face][data-face=send]
 *   │       │     "보내기" + CornerDownLeftIcon[data-slot=chat-composer-submit-hint](장식)
 *   │       └─ span[data-slot=chat-composer-submit-face][data-face=stop] SquareIcon(장식) + "중지"   (onStop 이 있을 때만)
 *   │             지금 뜻이 아닌 얼굴은 invisible · aria-hidden 이고 자리만 지킨다
 *   └─ div[role=status] …                                                                  (위와 같다)
 *
 * 토큰
 *   껍데기 InputGroup 그대로 — 1px border-input-strong · rounded-control · bg-background, 포커스는 껍데기의 2px outline(ui-group-focus).
 *   입력 칸 InputGroupTextarea + field-sizing-content · max-h-40 · overflow-y-auto(최소 높이 min-h-16 은 Textarea 의 것).
 *   field-sizing 이 없는 웹뷰(Safari 26.2 미만)에서만 글의 높이를 재어 inline style 로 준다. 한도는 같은 클래스가 자른다.
 *   이때 입력 칸 바로 뒤에 재는 데 쓰는 사본(textarea[aria-hidden=true], 보이지 않고 값이 비어 있다)이 하나 더 있다.
 *   첨부 Item variant=outline size=xs + text-foreground(InputGroupAddon 의 text-muted-foreground 를 끊는다) · 이름 ItemTitle · 보조 글자 ItemDescription. 삭제 Button ghost icon-xs + XIcon.
 *   첨부 그림 ItemMedia variant=image + size-8(기존 간격 눈금) · rounded-sm, 아이콘은 size-4. 그림이 있는 항목과 이름 버튼 배치의 글자만 wrap-anywhere(긴 이름이 그림 아래로 떨어지거나 좁은 껍데기 밖으로 넘치지 않는다).
 *   그림 타일 size-16 · rounded-lg(파일 행과 같은 곡률) · 1px border-border · bg-muted, 그림은 object-cover 로 채운다.
 *   타일의 삭제 면 size-control-xs 원 · bg-primary · 1px border-background · text-primary-foreground, 타일의 위 · 오른쪽에서 한 칸(4px, 기본 톤 compact 3.2px).
 *   면과 고리가 서로 반대 밝기라 밝은 그림과 어두운 그림 위에서 모두 보인다. 눌림 bg-primary-active, 비활성 bg-background · border-border · text-mute. 새 토큰 없음.
 *   타일의 삭제 버튼 상자는 두 포인터에서 보이는 면과 같다(size-control-xs — ui-control 의 터치 최소 크기를 이 버튼에서만 되돌린다).
 *   터치의 누르는 자리는 버튼의 ::after — size-control-touch 원을 타일 사이 간격(2칸)만큼 위 · 오른쪽 밖으로 민다(-top-3 · -right-3).
 *   포커스는 버튼의 ui-focus 그대로이고, 둘레에 bg-background 판을 깐다(ItemActions 의 ::before, 버튼 밖으로 --focus-offset × 2 + --focus-width).
 *   타일의 그림 자리는 쉬는 모습과 같은 active:bg-muted 를 갖는다(터치 보정이 그림을 누름의 후보로 보게 한다).
 *   보내기 Button sm default + ArrowUpIcon, 막혔을 때 aria-disabled:bg-muted · aria-disabled:text-mute(Button 의 disabled 색과 같은 토큰).
 *   보내는 중 Button 의 loading 그대로 — 색은 default variant 그대로이고 막힘 색을 덮지 않는다. 새 토큰 없음.
 *   중지 같은 요소의 Button sm outline + SquareIcon.
 *   inline 껍데기 grid + p-0.5, 버튼 · actions 는 아래 끝(items-end), actions 최소 높이 min-h-control-sm.
 *   inline 입력 칸 min-h-0 · py-1 · pr-2 · pl-3.5(actions 가 있으면 pl-2) · 한 줄일 때 self-center.
 *   inline 의 긴 자리 글자는 placeholder:truncate + text-ellipsis(말줄임표는 입력 칸 자신에도 있어야 그려진다).
 *   터치에서는 pointer-coarse:min-h-control-touch · pointer-coarse:py-2.5. 최대 높이는 같은 max-h-40.
 *   inline 버튼 Button icon-sm(size-control-sm). variant 와 막힘 색은 stacked 와 같다.
 *   이름 버튼 배치(submitDisplay=label) 루트 flex-wrap · items-end · justify-end · gap-2. 껍데기 flex-1 basis-40 + 줄 최소 높이
 *   --spacing-control-sm(안에 32px 버튼이 없어도 아이콘 배치와 같은 높이). 입력 칸 pr-3.5.
 *   타일이 셋 이상이면 껍데기 basis-60 — 타일 석 장(52칸)과 테두리 · 여백이 들어가는 폭.
 *   이름 버튼 Button sm + box-content py-0.5(앱 톤 py-1.25) — 껍데기와 같은 식(테두리 + 여백 + 작은 컨트롤 높이)이라 높이가 같다.
 *   min-w-0 shrink(루트보다 길면 글자만 truncate). 얼굴은 같은 grid 칸에 겹쳐 폭이 넓은 쪽을 따른다. Enter 표시 CornerDownLeftIcon. 새 토큰 없음.
 *   끌어 놓기 틀 absolute -inset-px(껍데기 테두리 위) + border-2 border-dashed border-primary · rounded-[inherit] · pointer-events-none, 강제 색상은 Highlight. 전환 없음.
 *   받지 못하는 첨부 Item + border-destructive, 이유 줄 ItemDescription + text-destructive · line-clamp-none · wrap-anywhere + CircleAlertIcon size-control-icon-sm.
 *   맥락 이름표 Badge variant=secondary + h-auto min-h-control-xs py-0(지우기 버튼이 높이를 정한다) · overflow-visible(포커스 outline) ·
 *   max-w-full shrink(긴 이름) · pr-0(지우기 버튼이 있을 때). 간격 gap-1.5, 넘치면 줄바꿈.
 *   새 토큰 · 색 · 곡률 · 크기 없음.
 *
 * 상태
 *   대기 — 보낼 수 있음 / 빈 값(공백만 있는 값 포함)이라 보내기가 막힘(aria-disabled).
 *   allowAttachmentOnly 이고 첨부가 하나라도 있으면 빈 값도 보낼 수 있다. 응답 중 · 비활성의 막힘은 그대로다.
 *   앱이 막음(sendBlocked) — 글이 있어도 보내기가 막힌다(aria-disabled). 입력 칸은 계속 쓸 수 있고, 중지는 막지 않는다.
 *   보내는 중(status="sending") — 보내기를 누른 뒤 응답이 시작되기 전. 버튼은 처리 중(aria-busy)인 보내기다.
 *   값을 비워도 · 앱이 막아도 그대로이고, onStop 이 있어도 중지가 되지 않는다. 입력 칸은 계속 쓸 수 있다.
 *   응답 중(status="responding") — 버튼이 중지다. onStop 이 없으면 막힌 보내기로 남는다. 입력 칸은 계속 쓸 수 있다.
 *   비활성(disabled) — 입력 칸 · 버튼 · 삭제 버튼이 모두 네이티브 disabled. 언제나 이긴다(보내는 중의 aria-busy 도 꺼진다).
 *   배치 stacked(기본, 입력 칸 아래에 actions 와 버튼 줄) / inline(입력 칸 · actions · 버튼이 한 줄).
 *   inline 은 actions 가 비면 그 자리를 그리지 않는다. 글이 여러 줄이면 입력 칸만 자라고 actions 와 버튼은 아래 끝에 남는다.
 *   버튼 표시 icon(기본) / label(inline 에서만 듣는다. stacked 면 무시한다). label 은 버튼이 껍데기 밖 오른쪽에 있고,
 *   껍데기에 40칸이 남지 않으면 아래 줄 오른쪽 끝으로 내려간다. 글이 여러 줄이거나 첨부가 있어도 버튼은 한 줄 높이로 아래 끝에 남는다.
 *   타일이 셋 이상이면 40칸이 아니라 60칸이다 — 332px 패널(입력기 308px)에서는 버튼이 내려가고 타일 세 장이 한 줄에 놓인다.
 *   첨부 있음 / 없음(없으면 첨부 줄을 그리지 않는다). 첨부마다 그림 있음 / 없음(없으면 그림 자리를 그리지 않는다).
 *   첨부마다 넓은 행(기본) / 그림 타일(mediaDisplay=tile). 타일은 옆으로 놓이고 넘치면 줄을 바꾼다. 순서는 배열 그대로다.
 *   타일은 간격 눈금을 따라 기본 톤 compact 에서 줄고(51.2px) 삭제 면은 24px 그대로다. invalid 는 이유 글이 들어가야 하므로 늘 넓은 행이다.
 *   쓰는 도중 모양이 바뀌어도(올리기 실패 · 늦게 온 미리보기) 항목과 삭제 버튼은 같은 요소다.
 *   첨부마다 받지 못함(invalid) — 테두리 · 아이콘 · 이유 글. 이유 글이 없으면 labels.invalidAttachment. disabled 여도 남는다.
 *   끌어 온 중(dropActive) — 껍데기 위의 점선 틀. 배치에 끼지 않아 높이가 그대로다. disabled 면 없다.
 *   맥락 이름표 있음 / 없음(없으면 그 줄을 그리지 않는다), 지우기 버튼 있음 / 없음(onRemoveContextTag). 이름표는 누를 수 없는 글자다.
 *
 * 키보드·ARIA
 *   입력 칸에서 Enter 는 보내고 Shift+Enter 는 줄을 바꾼다. Alt · Ctrl · Meta 와 함께 누른 Enter 는 브라우저 기본 그대로다.
 *   조합 중(event.isComposing 이거나 keyCode 229)인 Enter 는 손대지 않는다. 반복(event.repeat) Enter 는 보내지 않는다.
 *   보낼 수 없는 맨 Enter 는 줄바꿈도 넣지 않는다. 응답 중의 Enter 는 보내지 않고 "응답이 끝나면 보낼 수 있습니다" 를 낭독한다.
 *   보내는 중의 Enter 도 같은 문장을 낭독한다. 앱이 막은 Enter 는 낭독하지 않는다 — 이유 문장은 앱의 것이다.
 *   Enter 와 버튼은 같은 판단(chatComposerSendability)을 쓴다 — 첨부만 보내기도 둘이 함께 열리고 함께 막힌다.
 *   보내기 ↔ 중지는 한 버튼 요소가 이름만 바꾼다(포커스가 그대로 남는다). 보이는 글자가 이름이고 아이콘은 장식이다.
 *   inline 의 버튼은 아이콘만 보이고 이름은 aria-label(labels.send · labels.stop)이다. 툴팁은 없다.
 *   이름 버튼 배치의 이름은 보이는 글자(labels.send · labels.stop)뿐이다. Enter 표시와 숨긴 얼굴은 이름에 없고 aria-keyshortcuts 도 달지 않는다.
 *   실행 중 submitDisplay 를 바꿔도 입력 칸은 같은 요소이고 버튼은 다시 만들어진다. 키 규칙과 낭독은 배치와 무관하다.
 *   실행 중 layout 을 바꿔도 입력 칸은 같은 요소다 — 값 · 포커스 · 선택이 남는다. 버튼은 다시 만들어진다.
 *   막힌 보내기는 aria-disabled 라 Tab 으로 닿고, 누름 · Enter · Space 는 아무 일도 하지 않는다.
 *   막힌 이유는 앱이 그린다. sendBlocked 이고 버튼이 보내기일 때만 sendBlockedDescribedBy 를 aria-describedby 로 잇는다.
 *   보내는 중의 버튼은 aria-busy · aria-disabled 이고 포커스를 받는다. 설명은 "보내는 중"(labels.sending)이다.
 *   중지로 넘어가면 같은 요소가 이 속성들을 떼고 포커스를 지킨다. 보내는 중의 시작은 낭독하지 않는다(진행 안내는 앱이 한다).
 *   버튼의 반복 Enter · Space 는 무시하고, 연속 누름(click 의 detail)에서 뜻이 바뀐 바로 다음 누름은 버린다.
 *   넓은 행의 첨부 그림은 aria-hidden 이다 — 이름이 바로 옆에 글자로 있다. 버튼이나 링크를 넣지 않는다.
 *   타일의 그림은 role=img 이고 이름과 title 이 "{이름}, {meta}"(meta 가 없으면 이름만)다. Tab 정지점을 더하지 않는다 — 키보드로는 삭제 버튼의 이름이 알린다.
 *   타일의 포커스 테두리는 안쪽(면의 테두리 1 + 간격 2)과 바깥쪽 2px 가 바탕색이라 그림 색과 무관하다(밝은 쪽 3.68:1 · 어두운 쪽 4.87:1).
 *   강제 색상에서는 판이 Canvas, 테두리가 Highlight 다. 터치에서도 테두리는 누르는 자리가 아니라 보이는 면을 두른다.
 *   타일 ↔ 넓은 행으로 모양이 바뀌어도 삭제 버튼이 같은 요소라 포커스와 포커스 표시가 남는다. 컴포넌트는 이때 포커스를 옮기지 않는다.
 *   첨부 목록은 ul + 이름 "첨부", 삭제 버튼 이름은 "{이름} 첨부 삭제". 지운 뒤 포커스가 body 로 떨어졌으면
 *   다음 삭제 버튼 → 없으면 앞 삭제 버튼 → 목록이 비면 입력 칸으로 보낸다. 포커스가 다른 곳에 있으면 건드리지 않는다.
 *   받지 못하는 첨부의 이유 줄은 그 삭제 버튼의 aria-describedby 로 이어진다. aria-invalid 는 쓰지 않는다 —
 *   InputGroup 이 안쪽의 aria-invalid 를 보고 껍데기 전체를 오류 색으로 바꾼다. invalid 는 보내기를 스스로 막지 않는다(막으려면 앱이 sendBlocked).
 *   맥락 이름표 목록은 ul + 이름 "맥락", 지우기 버튼 이름은 "{이름표} 맥락 삭제". 지운 뒤 포커스는 첨부와 같은 규칙이고,
 *   이름표가 모두 없어지면 첨부가 남아 있어도 입력 칸으로 간다.
 *   drag 이벤트는 듣지 않는다. 앱이 루트(나머지 div prop)나 바깥 요소에서 받아 dropActive 만 넘긴다. 키보드 사용자는 앱의 첨부 버튼을 쓴다.
 *   낭독은 입력기 옆 role=status 한 곳 — 버튼 뜻의 전환 · 응답 중이라 보내지 못함 · 첨부 삭제 · 맥락 삭제 ·
 *   새로 받지 못하게 된 첨부 · 끌어 온 중(켜질 때)의 여섯 문장만 넣는다. 첫 렌더의 오류 · 끌어 온 상태는 낭독하지 않는다
 *   (응답의 시작 · 완료 · 중단은 ChatMessageList 가 알린다).
 *   ref 는 입력 칸(textarea)이다 — ChatToolCall 의 returnFocus 로 그대로 넘긴다.
 *   앱이 줄 것 — onSubmit 안에서 value 비우기 또는 status 바꾸기, status, 첨부 · 이름표마다 안정된 id.
 *   drag 이벤트 처리와 dropActive, 첨부의 invalid · 이유 글, invalid 일 때 보내기를 막을지의 판단.
 *   sendBlocked 인 동안 이유 요소를 그려 두고 그 id 를 준다. 보내는 중이 끝나면 status 를 responding 이나 idle 로 바꾼다.
 *   allowAttachmentOnly 를 켜면 글만 비워서는 다음 Enter 가 막히지 않는다 — onSubmit 안에서 status 를 바꾸거나 글과 첨부를 함께 비운다.
 *
 * 수용 기준
 *   - 응답 중에는 onSubmit 이 불리지 않는다. 입력은 계속할 수 있다.
 *   - 빈 값 · 공백만 있는 값은 보내지 않는다. 예외는 allowAttachmentOnly 이고 첨부가 있을 때뿐이다.
 *   - 조합 중인 Enter 와 반복 Enter 는 onSubmit 을 부르지 않는다.
 *   - 버튼의 뜻이 바뀌어도 버튼 요소가 같고, 한 번의 두 번 누름이 보내고 중지하지 않는다.
 *   - 첨부를 지운 뒤 document.activeElement 가 body 가 아니다.
 *   - sendBlocked 면 글이 있어도 onSubmit 이 불리지 않고 입력은 계속할 수 있다.
 *   - 보내는 중에는 버튼이 aria-busy 이고 포커스를 받으며 onSubmit 이 다시 불리지 않는다. 값을 비워도 그대로다.
 *   - 새 prop(sendBlocked · sendBlockedDescribedBy · status="sending")을 쓰지 않으면 DOM 이 전과 같다.
 *   - layout 을 주지 않으면 DOM 이 전과 같다.
 *   - inline 의 빈 입력은 정밀 포인터에서 기본 밀도 44px · compact 40px 이하이고, 터치에서 버튼은 44px 다.
 *   - inline 에서 글이 늘면 입력 칸이 max-h-40 까지 자라고 버튼 · actions 는 아래 끝에 남는다.
 *   - field-sizing 이 없어도 글 · 폭에 맞춰 자라고 줄며, 있는 브라우저에서는 입력 칸에 style 이 붙지 않는다.
 *   - inline 의 버튼 이름은 labels.send 이고 응답 중에는 같은 요소가 labels.stop 이 된다.
 *   - submitDisplay 를 주지 않거나 layout 이 stacked 면 DOM 이 전과 같다.
 *   - 이름 버튼 배치에서 버튼은 껍데기 밖 오른쪽에 있고 빈 입력일 때 높이가 껍데기와 같다. 글이 늘면 버튼은 한 줄 높이로 아래 끝에 남는다.
 *   - 껍데기에 40칸(타일이 셋 이상이면 60칸)이 남지 않으면 버튼이 아래 줄 오른쪽 끝으로 내려간다. 화면 폭이 아니라 컴포넌트 폭과 글자 길이가 정한다.
 *   - 이름 버튼 배치의 보내기 · 보내는 중 · 중지에서 버튼의 폭과 자리가 같다.
 *   - 이름 버튼의 이름은 labels.send · labels.stop 뿐이고 Enter 표시는 이름에 없다. 응답 중에는 같은 요소가 중지가 된다.
 *   - 이름 버튼은 터치에서 44px 이상이다.
 *   - dropActive 를 켜고 꺼도 껍데기의 폭 · 높이가 같고, 틀은 2px 점선이며 강제 색상에서도 보인다. disabled 면 틀이 없다.
 *   - invalid 인 첨부는 이유 글이 항목 안에 보이고 삭제 버튼의 설명으로 이어지며, 껍데기 테두리는 오류 색이 되지 않는다.
 *   - invalid 여도 컴포넌트는 보내기를 막지 않는다.
 *   - 이름표를 지운 뒤 document.activeElement 가 body 가 아니다.
 *   - 새 prop(dropActive · invalid · invalidReason · contextTags · onRemoveContextTag)을 쓰지 않으면 DOM 이 전과 같다.
 *   - mediaDisplay 를 쓰지 않으면 DOM 이 전과 같다.
 *   - 타일은 정사각이고 그림이 채운다. 삭제 버튼이 없거나 비활성이어도 이름이 남는다.
 *   - 타일의 누르는 자리는 터치에서 44px 원이고 타일 한가운데를 눌러도 지워지지 않는다. 이웃 타일의 삭제 자리 · 그림과 겹치지 않고 껍데기 밖으로 나가지 않는다.
 *   - 타일의 포커스 테두리는 안쪽과 바깥쪽 바로 옆이 바탕색이다 — 어떤 그림 위에서도 3:1 이상이고 강제 색상에서도 보인다.
 *   - 첨부의 모양이 바뀌어도 포커스가 같은 첨부의 삭제 버튼에 남는다.
 *   - 이름 버튼 배치의 308px 폭에서 타일 세 장이 한 줄에 놓인다. 타일이 두 장 이하면 배치가 전과 같다.
 *   - 색 · 곡률 · 크기는 globals.css 의 시맨틱 토큰에서만 나온다.
 */

import * as React from "react"
import { ArrowUpIcon, CircleAlertIcon, CornerDownLeftIcon, SquareIcon, XIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"

type ChatComposerStatus = "idle" | "sending" | "responding"
type ChatComposerLayout = "stacked" | "inline"
type ChatComposerSubmitDisplay = "icon" | "label"
/** 버튼이 놓이는 배치. */
type ChatComposerSubmitPlacement = "stacked" | "inline-icon" | "inline-label"
type ChatComposerMode = "send" | "stop"
type ChatComposerSendability = "ok" | "disabled" | "empty" | "app-blocked" | "sending" | "responding"
type ChatComposerAttachmentShape = "row" | "tile"
type ChatComposerAttachment = {
  id: string
  name: string
  meta?: string
  /** 이름 앞의 작은 그림이나 아이콘(img · svg 하나). 장식이라 보조 기술에는 숨긴다. 없으면 자리를 그리지 않는다. */
  media?: React.ReactNode
  /**
   * media 를 그리는 방법. "inline"(기본)은 이름 앞의 작은 그림 · 아이콘이다.
   * "tile" 은 media 가 정사각 미리보기 타일을 채우고, 이름과 meta 는 읽어 주는 이름과 툴팁에만 남는다.
   * media 가 없거나 invalid 면 무시한다(넓은 행).
   */
  mediaDisplay?: "inline" | "tile"
  /** 받지 못하는 첨부. 항목의 테두리가 바뀌고 이유 줄이 생긴다. 보내기는 막지 않는다(막으려면 sendBlocked). */
  invalid?: boolean
  /** 받지 못하는 이유. invalid 일 때만 쓴다. 없거나 공백뿐이면 labels.invalidAttachment 를 보인다. */
  invalidReason?: string
}
/** 맥락 이름표 하나. 앱이 안정된 id 를 준다. */
type ChatComposerContextTag = { id: string; label: string }

type ChatComposerLabels = {
  send: string
  stop: string
  /** 보내는 중인 버튼의 설명. */
  sending: string
  /** 첨부 목록의 이름. */
  attachments: string
  /** 삭제 버튼 이름: `${name} ${remove}` */
  remove: string
  /** 낭독: `${name} ${removedAnnounce}` */
  removedAnnounce: string
  toStopAnnounce: string
  toSendAnnounce: string
  blockedAnnounce: string
  /** 이유 글이 없는 invalid 첨부의 이유 줄과 낭독. */
  invalidAttachment: string
  /** 맥락 이름표 목록의 이름. */
  contextTags: string
  /** 이름표의 지우기 버튼 이름: `${label} ${removeContextTag}` */
  removeContextTag: string
  /** 낭독: `${label} ${contextTagRemovedAnnounce}` */
  contextTagRemovedAnnounce: string
  /** dropActive 가 켜질 때의 낭독. */
  dropActiveAnnounce: string
}

const DEFAULT_LABELS: ChatComposerLabels = {
  send: "보내기",
  stop: "중지",
  sending: "보내는 중",
  attachments: "첨부",
  remove: "첨부 삭제",
  removedAnnounce: "첨부 삭제됨",
  toStopAnnounce: "보내기 버튼이 중지로 바뀌었습니다",
  toSendAnnounce: "중지 버튼이 보내기로 바뀌었습니다",
  blockedAnnounce: "응답이 끝나면 보낼 수 있습니다",
  invalidAttachment: "보낼 수 없는 첨부",
  contextTags: "맥락",
  removeContextTag: "맥락 삭제",
  contextTagRemovedAnnounce: "맥락 삭제됨",
  dropActiveAnnounce: "파일을 놓아 첨부할 수 있습니다",
}

/** 지금 보낼 수 있는가. 이유를 함께 낸다. 앞의 것이 이긴다. */
function chatComposerSendability(input: {
  value: string
  status: ChatComposerStatus
  disabled: boolean
  /** 글 없이도 보낼 첨부가 있는가. 없으면 false 와 같다. */
  hasSendableAttachments?: boolean
  /** 앱이 보내기를 막았는가. 없으면 false 와 같다. */
  sendBlocked?: boolean
}): ChatComposerSendability {
  if (input.disabled) return "disabled"
  if (input.value.trim() === "" && !input.hasSendableAttachments) return "empty"
  if (input.sendBlocked) return "app-blocked"
  if (input.status === "sending") return "sending"
  if (input.status === "responding") return "responding"
  return "ok"
}

type ChatComposerKeyEvent = {
  key: string
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  repeat: boolean
  isComposing: boolean
  keyCode: number
}

/** 입력 칸 keydown 의 처리. pass 는 손대지 않음(preventDefault 없음). 나머지 셋은 preventDefault 를 부른다. */
function chatComposerKeyAction(
  event: ChatComposerKeyEvent,
  sendability: ChatComposerSendability,
): "pass" | "swallow" | "blocked" | "send" {
  if (event.key !== "Enter") return "pass"
  if (event.isComposing || event.keyCode === 229) return "pass"
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return "pass"
  if (event.repeat) return "swallow"
  if (sendability === "ok") return "send"
  if (sendability === "responding" || sendability === "sending") return "blocked"
  return "swallow"
}

/** 버튼의 뜻 · 막힘 · 처리 중. 보내는 중은 값이 비워져도 남도록 sendability 보다 status 를 먼저 본다. */
function chatComposerButton(input: {
  status: ChatComposerStatus
  hasStop: boolean
  sendability: ChatComposerSendability
}): { mode: ChatComposerMode; blocked: boolean; busy: boolean } {
  if (input.status === "responding" && input.hasStop) return { mode: "stop", blocked: false, busy: false }
  if (input.status === "sending" && input.sendability !== "disabled") return { mode: "send", blocked: true, busy: true }
  return { mode: "send", blocked: input.sendability !== "ok", busy: false }
}

/** 연속 누름에서 뜻이 바뀐 바로 다음 누름을 버린다. previous 는 직전에 실제로 동작한 누름(없으면 null). true = 동작한다. */
function chatComposerPressGuard(
  previous: { mode: ChatComposerMode; detail: number } | null,
  press: { mode: ChatComposerMode; detail: number },
): boolean {
  if (
    previous !== null &&
    press.detail > 1 &&
    press.detail === previous.detail + 1 &&
    press.mode !== previous.mode
  ) {
    return false
  }
  return true
}

/** 버튼의 뜻이 바뀌었을 때의 낭독 문장. previous 는 첫 렌더에서 null. */
function chatComposerModeAnnouncement(input: {
  previous: ChatComposerMode | null
  next: ChatComposerMode
  labels: Pick<ChatComposerLabels, "toStopAnnounce" | "toSendAnnounce">
}): string | null {
  const { previous, next, labels } = input
  if (previous === "send" && next === "stop") return labels.toStopAnnounce
  if (previous === "stop" && next === "send") return labels.toSendAnnounce
  return null
}

/** 첨부를 타일로 그릴지. 그릴 media 가 없거나 이유 글이 필요하면 넓은 행이다. */
function chatComposerAttachmentShape(
  attachment: Pick<ChatComposerAttachment, "media" | "mediaDisplay" | "invalid">,
): ChatComposerAttachmentShape {
  return attachment.mediaDisplay === "tile" && Boolean(attachment.media) && !attachment.invalid ? "tile" : "row"
}

/** 이름 버튼 배치에서 껍데기를 타일 석 장이 한 줄에 놓이는 폭까지 넓힐지. 타일이 셋 이상일 때만이다(넓은 행은 세지 않는다). */
function chatComposerWideTileRow(
  attachments: Pick<ChatComposerAttachment, "media" | "mediaDisplay" | "invalid">[],
): boolean {
  return attachments.filter((attachment) => chatComposerAttachmentShape(attachment) === "tile").length >= 3
}

/** 타일의 읽어 주는 이름과 툴팁. */
function chatComposerAttachmentLabel(attachment: Pick<ChatComposerAttachment, "name" | "meta">): string {
  return attachment.meta ? `${attachment.name}, ${attachment.meta}` : attachment.name
}

/** 첨부의 이유 글. invalid 가 아니면 null. invalidReason 이 없거나 공백뿐이면 labels.invalidAttachment. */
function chatComposerAttachmentReason(
  attachment: Pick<ChatComposerAttachment, "invalid" | "invalidReason">,
  labels: Pick<ChatComposerLabels, "invalidAttachment">,
): string | null {
  if (!attachment.invalid) return null
  return attachment.invalidReason?.trim() ? attachment.invalidReason : labels.invalidAttachment
}

/** 새로 invalid 가 된 첨부의 낭독 문장. previous 는 직전 커밋에서 invalid 였던 id 이고 첫 렌더에서 null. */
function chatComposerInvalidAnnouncement(input: {
  previous: ReadonlySet<string> | null
  attachments: Pick<ChatComposerAttachment, "id" | "name" | "invalid" | "invalidReason">[]
  labels: Pick<ChatComposerLabels, "invalidAttachment">
}): string | null {
  const { previous, attachments, labels } = input
  if (previous === null) return null
  const added = attachments.filter((attachment) => attachment.invalid && !previous.has(attachment.id))
  if (added.length === 0) return null
  return added.map((attachment) => `${attachment.name} ${chatComposerAttachmentReason(attachment, labels)}`).join(", ")
}

/** 끌어 온 표시가 켜질 때의 낭독 문장. previous 는 첫 렌더에서 null. */
function chatComposerDropAnnouncement(input: {
  previous: boolean | null
  next: boolean
  labels: Pick<ChatComposerLabels, "dropActiveAnnounce">
}): string | null {
  return input.previous === false && input.next ? input.labels.dropActiveAnnounce : null
}

/** index 자리의 첨부 · 이름표가 지워진 뒤 포커스가 갈 곳. remaining 은 지운 뒤 남은 개수. */
function chatComposerFocusAfterRemove(index: number, remaining: number): number | "input" {
  if (remaining <= 0) return "input"
  return Math.min(index, remaining - 1)
}

/** inline 에서 actions 자리를 그릴지. React 가 아무것도 그리지 않는 값이면 false. 빈 것을 그리는 컴포넌트는 알 수 없다. */
function chatComposerHasActions(actions: React.ReactNode): boolean {
  return actions !== null && actions !== undefined && typeof actions !== "boolean" && actions !== ""
}

/** 버튼을 어디에 어떻게 그릴지. submitDisplay 는 inline 에서만 듣는다. */
function chatComposerSubmitPlacement(
  layout: ChatComposerLayout,
  submitDisplay: ChatComposerSubmitDisplay,
): ChatComposerSubmitPlacement {
  if (layout !== "inline") return "stacked"
  return submitDisplay === "label" ? "inline-label" : "inline-icon"
}

type ChatComposerProps = Omit<React.ComponentProps<"div">, "onSubmit" | "children" | "ref"> & {
  /** 입력 칸의 이름(aria-label). 예: "메시지 입력" */
  label: string
  value: string
  onValueChange: (value: string) => void
  /** 보낼 때 한 번. 인자는 value 그대로다(다듬지 않는다). 앱이 이 안에서 값을 비우거나 status 를 바꾼다. */
  onSubmit: (value: string) => void
  /** 중지를 누를 때. 없으면 응답 중에도 버튼이 막힌 보내기로 남는다. */
  onStop?: () => void
  /** 보내기를 누른 뒤 응답이 시작되기 전에는 "sending", 응답을 기다리는 동안 "responding". */
  status?: ChatComposerStatus
  /** 앱이 정하는 보내기 막힘. 입력 칸은 그대로 쓰고 보내기 버튼과 Enter 만 막는다. 중지는 막지 않는다. 기본 false. */
  sendBlocked?: boolean
  /** 막힌 이유를 적은 앱 요소의 id. sendBlocked 인 동안 보내기 버튼의 aria-describedby 로 넘긴다. */
  sendBlockedDescribedBy?: string
  /** 입력 칸 · 버튼 · 삭제 버튼을 모두 네이티브 disabled 로 한다. */
  disabled?: boolean
  /**
   * 파일을 끌어 온 동안 껍데기에 점선 틀을 겹쳐 그린다. 표시만 한다 — drag 이벤트는 앱이 받는다
   * (onDragEnter · onDragOver · onDragLeave · onDrop 을 이 컴포넌트에 그대로 줄 수 있다). disabled 면 무시한다. 기본 false.
   */
  dropActive?: boolean
  placeholder?: string
  /** 붙은 자료. 비면 첨부 줄을 그리지 않는다. 앱이 안정된 id 를 준다. */
  attachments?: ChatComposerAttachment[]
  /** 삭제 버튼을 누를 때. 없으면 삭제 버튼을 그리지 않는다. */
  onRemoveAttachment?: (id: string) => void
  /** 맥락 이름표. 첨부 줄 위에 따로 한 줄로 그린다. 비면 그 줄이 없다. 앱이 안정된 id 를 준다. */
  contextTags?: ChatComposerContextTag[]
  /** 이름표의 지우기 버튼을 누를 때. 없으면 지우기 버튼을 그리지 않는다. */
  onRemoveContextTag?: (id: string) => void
  /** 첨부가 하나라도 있으면 빈 글(공백만 있는 글 포함)도 보낼 수 있게 한다. 기본 false. */
  allowAttachmentOnly?: boolean
  /**
   * "stacked"(기본)는 입력 칸 아래에 actions 와 버튼 줄을 둔다.
   * "inline" 은 actions · 입력 칸 · 아이콘 버튼을 한 줄에 둔다. 좁은 패널에 쓴다.
   */
  layout?: ChatComposerLayout
  /**
   * layout="inline" 에서 버튼을 그리는 방법. "icon"(기본)은 껍데기 안의 아이콘 버튼이다.
   * "label" 은 labels.send 와 Enter 표시가 보이는 버튼을 껍데기 밖 오른쪽에 두고, 좁으면 아래 줄로 내린다.
   * layout="stacked" 면 무시한다(이미 이름이 보인다).
   */
  submitDisplay?: ChatComposerSubmitDisplay
  /** 앱의 "파일 첨부" 버튼 등. stacked 는 아래 줄 왼쪽, inline 은 입력 칸 왼쪽이고 비면 자리가 없다. */
  actions?: React.ReactNode
  labels?: Partial<ChatComposerLabels>
  /** 입력 칸 요소. ChatToolCall 의 returnFocus 로 넘긴다. */
  ref?: React.Ref<HTMLTextAreaElement>
}

// 타일의 삭제 버튼 자리. 버튼 둘레에 바탕색 판을 깔 자리(::before)를 갖는다 — 포커스 테두리(간격 2 + 두께 2)의 안쪽과
// 바깥쪽 2px 가 그림이 아니라 바탕색이 된다. 판은 배경이라 강제 색상에서도 남는다(box-shadow 는 사라진다).
// 자리 자신은 누름을 받지 않는다 — 비활성 버튼 아래의 그림 툴팁이 전처럼 뜬다.
const TILE_REMOVE_SLOT =
  "pointer-events-none absolute top-1 right-1 before:absolute before:-inset-[calc(var(--focus-width)+var(--focus-offset)*2)] before:rounded-full has-focus-visible:before:bg-background"
// 버튼 상자는 두 포인터에서 보이는 면(24px)과 같다 — 포커스 테두리가 면을 두른다.
// 터치에서는 누르는 자리(::after, 44px 원)만 넓히고 타일 사이 간격(8px)만큼 위 · 오른쪽 밖으로 민다. 타일 한가운데가 그 원 밖이다.
const TILE_REMOVE =
  "pointer-events-auto rounded-full border-0 disabled:bg-transparent pointer-coarse:min-h-control-xs pointer-coarse:min-w-control-xs pointer-coarse:after:absolute pointer-coarse:after:-top-3 pointer-coarse:after:-right-3 pointer-coarse:after:size-control-touch pointer-coarse:after:rounded-full"
// active:bg-muted 는 쉬는 모습과 같은 값이다. Chromium 의 터치 보정은 누름에 반응하는 요소만 후보로 삼는데,
// 그림이 후보가 아니면 그림을 누른 손가락(둘레 10~16px)이 옆의 삭제 버튼으로 끌려간다.
const TILE_PREVIEW =
  "relative rounded-lg border border-border bg-muted group-data-[size=xs]/item:size-full active:bg-muted"

const NO_ATTACHMENTS: ChatComposerAttachment[] = []
const NO_CONTEXT_TAGS: ChatComposerContextTag[] = []

/** 화면을 그리지 않는 시험용 DOM 은 재지 않는다. CSS 가 없거나, escape 만 채운 CSS 이거나, ResizeObserver 가 없다. */
function chatComposerNeedsHeightFallback(): boolean {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") return false
  if (typeof ResizeObserver === "undefined") return false
  return !CSS.supports("field-sizing", "content")
}

/**
 * 글의 높이를 재는 사본. 입력 칸을 줄였다 재면 옆의 대화 목록이 그 사이 늘어나 스크롤 자리를 잃는다.
 * 넣고 뺄 때마다 문서의 스타일을 다시 계산하므로 입력 칸 뒤에 붙여 둔다. 자리를 차지하지 않고 읽히지도 않는다.
 */
function createHeightProbe(input: HTMLTextAreaElement) {
  const probe = input.cloneNode(false) as HTMLTextAreaElement
  probe.setAttribute("aria-hidden", "true")
  probe.removeAttribute("aria-label")
  probe.removeAttribute("placeholder")
  probe.tabIndex = -1
  // 껍데기가 비활성 입력이 있는지 본다. 사본은 늘 활성이다.
  probe.disabled = false
  Object.assign(probe.style, {
    position: "absolute",
    visibility: "hidden",
    height: "0",
    minHeight: "0",
    maxHeight: "none",
    flex: "none",
    overflow: "hidden",
  })
  return probe
}

/** 이 폭과 글에서 스크롤 없이 다 보이는 테두리 상자의 높이. */
function measureInputHeight(input: HTMLTextAreaElement, probe: HTMLTextAreaElement, text: string) {
  if (probe.previousSibling !== input) input.after(probe)
  probe.className = input.className
  probe.style.width = getComputedStyle(input).width
  probe.value = text
  const height = probe.scrollHeight + probe.offsetHeight - probe.clientHeight
  // 쓰던 글을 문서에 두 벌 두지 않는다.
  probe.value = ""
  return height
}

/**
 * field-sizing 이 없는 웹뷰에서 입력 칸의 높이를 글에 맞춘다. 있으면 아무것도 하지 않는다.
 * emptyText 는 빈 칸일 때 대신 재는 글(여러 줄 안내 글)이고, layoutKey 가 바뀌면 다시 잰다.
 */
function useInputHeightFallback(
  inputRef: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  emptyText: string,
  layoutKey: string,
) {
  const probeRef = React.useRef<HTMLTextAreaElement | null>(null)

  const fit = React.useCallback(() => {
    const input = inputRef.current
    // 숨어 있으면 폭이 없다. 다시 보일 때 잰다.
    if (!input || input.clientWidth === 0 || !chatComposerNeedsHeightFallback()) return
    probeRef.current ??= createHeightProbe(input)
    const height = measureInputHeight(input, probeRef.current, input.value || emptyText)
    const limit = parseFloat(getComputedStyle(input).maxHeight)
    input.style.height = `${height}px`
    // stacked 의 입력 칸은 세로 flex 의 flex-1 이라 height 대신 flex-basis 를 듣는다.
    input.style.flexBasis = `${height}px`
    // 폭을 차지하는 스크롤 막대가 옛 높이에서 잠깐 생기면 줄이 더 바뀌어 막대가 남는다. 한도를 넘을 때만 스크롤을 켠다.
    input.style.overflowY = height > limit ? "" : "hidden"
  }, [inputRef, emptyText])

  React.useLayoutEffect(() => {
    fit()
  }, [fit, value, layoutKey])

  React.useEffect(() => {
    const input = inputRef.current
    if (!input || !chatComposerNeedsHeightFallback()) return
    let width = -1
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(fit)
    }
    // 여기서 바꾼 높이로 다시 불리면 폭이 같아 그친다. 숨었다 보이는 것은 0 에서 바뀐 폭으로 온다.
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return
      width = entry.contentRect.width
      schedule()
    })
    observer.observe(input)
    // 시험용 DOM 에는 document.fonts 가 없을 수 있다.
    document.fonts?.addEventListener("loadingdone", schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.fonts?.removeEventListener("loadingdone", schedule)
      probeRef.current?.remove()
      probeRef.current = null
    }
  }, [inputRef, fit])
}

function ChatComposer({
  label,
  value,
  onValueChange,
  onSubmit,
  onStop,
  status = "idle",
  sendBlocked = false,
  sendBlockedDescribedBy,
  disabled = false,
  dropActive = false,
  placeholder,
  attachments = NO_ATTACHMENTS,
  onRemoveAttachment,
  contextTags = NO_CONTEXT_TAGS,
  onRemoveContextTag,
  allowAttachmentOnly = false,
  layout = "stacked",
  submitDisplay = "icon",
  actions,
  labels,
  ref,
  className,
  ...props
}: ChatComposerProps) {
  const merged = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels])
  const [message, setMessage] = React.useState({ seq: 0, text: "" })
  const announce = React.useCallback((text: string) => {
    setMessage((previous) => ({ seq: previous.seq + 1, text }))
  }, [])

  const reasonIdBase = React.useId()
  // 받을 수 없는 입력기가 놓으라고 강조하지 않는다.
  const showDrop = dropActive && !disabled

  const rootRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLTextAreaElement | null>(null)
  const setInputRef = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      inputRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )
  const sendability = chatComposerSendability({
    value,
    status,
    disabled,
    hasSendableAttachments: allowAttachmentOnly && attachments.length > 0,
    sendBlocked,
  })
  const { mode, blocked, busy } = chatComposerButton({ status, hasStop: onStop !== undefined, sendability })

  // 뜻이 바뀐 커밋에서 한 번 낭독한다. 첫 렌더 · 같은 뜻의 다시 그리기는 낭독하지 않는다.
  const previousMode = React.useRef<ChatComposerMode | null>(null)
  React.useEffect(() => {
    const text = chatComposerModeAnnouncement({ previous: previousMode.current, next: mode, labels: merged })
    previousMode.current = mode
    if (text) announce(text)
  }, [announce, merged, mode])

  // 끌어 온 표시가 켜진 커밋에서 한 번 낭독한다. 꺼질 때는 낭독하지 않는다.
  const previousDrop = React.useRef<boolean | null>(null)
  React.useEffect(() => {
    const text = chatComposerDropAnnouncement({ previous: previousDrop.current, next: showDrop, labels: merged })
    previousDrop.current = showDrop
    if (text) announce(text)
  }, [announce, merged, showDrop])

  // 새로 받지 못하게 된 첨부만 낭독한다. 앱이 매번 새 배열을 줘도 새로 생긴 것이 없으면 조용하다.
  const previousInvalid = React.useRef<ReadonlySet<string> | null>(null)
  React.useEffect(() => {
    const text = chatComposerInvalidAnnouncement({ previous: previousInvalid.current, attachments, labels: merged })
    previousInvalid.current = new Set(attachments.filter((item) => item.invalid).map((item) => item.id))
    if (text) announce(text)
  }, [announce, attachments, merged])

  // 직전에 실제로 동작한 누름.
  const lastPress = React.useRef<{ mode: ChatComposerMode; detail: number } | null>(null)

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const action = chatComposerKeyAction(
      {
        key: event.key,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        repeat: event.repeat,
        isComposing: event.nativeEvent.isComposing,
        keyCode: event.keyCode,
      },
      sendability,
    )
    if (action === "pass") return
    event.preventDefault()
    if (action === "blocked") announce(merged.blockedAnnounce)
    if (action === "send") onSubmit(value)
  }

  function handleButtonKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault()
  }

  function handleButtonClick(event: React.MouseEvent<HTMLElement>) {
    if (blocked || disabled) return
    const press = { mode, detail: event.detail }
    if (!chatComposerPressGuard(lastPress.current, press)) {
      lastPress.current = null
      return
    }
    lastPress.current = press
    if (mode === "send") onSubmit(value)
    else onStop?.()
  }

  // 첨부 · 이름표 삭제 — 앱이 실제로 지운 커밋에서 한 번 낭독하고, 포커스가 body 로 떨어졌으면 같은 목록 안에서 옮긴다.
  // 목록마다 하나만 두고, 나중에 누른 것이 뒤에 온다. 함께 반영되면 나중 것의 문장과 목록을 쓴다.
  const pendingRemove = React.useRef<{
    kind: "attachment" | "contextTag"
    id: string
    index: number
    name: string
  }[]>([])
  React.useLayoutEffect(() => {
    const waiting = pendingRemove.current.filter(({ kind, id }) =>
      (kind === "attachment" ? attachments : contextTags).some((item) => item.id === id),
    )
    const pending = pendingRemove.current.findLast((item) => !waiting.includes(item))
    if (!pending) return
    pendingRemove.current = waiting
    const isAttachment = pending.kind === "attachment"
    const items: { id: string }[] = isAttachment ? attachments : contextTags
    announce(`${pending.name} ${isAttachment ? merged.removedAnnounce : merged.contextTagRemovedAnnounce}`)
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    const target = chatComposerFocusAfterRemove(pending.index, items.length)
    if (target === "input") {
      inputRef.current?.focus()
      return
    }
    const slot = isAttachment ? "chat-composer-remove" : "chat-composer-context-remove"
    const buttons = rootRef.current?.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`)
    // 항목은 남았는데 지우기 버튼이 없으면 입력 칸으로 보낸다.
    const next = buttons?.[target] ?? inputRef.current
    next?.focus()
  })

  function remove(attachment: ChatComposerAttachment, index: number) {
    const others = pendingRemove.current.filter((item) => item.kind !== "attachment")
    pendingRemove.current = [...others, { kind: "attachment", id: attachment.id, index, name: attachment.name }]
    onRemoveAttachment?.(attachment.id)
  }

  function removeContextTag(tag: ChatComposerContextTag, index: number) {
    const others = pendingRemove.current.filter((item) => item.kind !== "contextTag")
    pendingRemove.current = [...others, { kind: "contextTag", id: tag.id, index, name: tag.label }]
    onRemoveContextTag?.(tag.id)
  }

  const inline = layout === "inline"
  const labeled = chatComposerSubmitPlacement(layout, submitDisplay) === "inline-label"
  const hasActions = chatComposerHasActions(actions)
  const hasTile = attachments.some((attachment) => chatComposerAttachmentShape(attachment) === "tile")
  const wideTileRow = labeled && chatComposerWideTileRow(attachments)
  // inline 의 안내 글은 한 줄로 잘리므로 재지 않는다. 껍데기를 넓히는 타일 수도 폭을 바꾸므로 그 커밋에서 다시 잰다.
  useInputHeightFallback(
    inputRef,
    value,
    inline ? "" : (placeholder ?? ""),
    `${layout} ${submitDisplay} ${wideTileRow}`,
  )
  const submitLabel = mode === "send" ? merged.send : merged.stop
  const submit = (
    <Button
      type="button"
      size={inline && !labeled ? "icon-sm" : "sm"}
      variant={mode === "send" ? "default" : "outline"}
      data-slot="chat-composer-submit"
      data-mode={mode}
      // stacked 와 이름 버튼은 보이는 글자가 이름이다. inline 의 아이콘 버튼은 이름을 따로 준다.
      aria-label={inline && !labeled ? submitLabel : undefined}
      // Button 은 disabled 가 loading 을 이긴다. 보내는 중에는 막힘을 loading 에 맡긴다.
      disabled={disabled || (blocked && !busy)}
      focusableWhenDisabled={!disabled}
      // false 를 넘기면 Button 의 내용 구조가 바뀐다. 보내는 중이 아니면 넘기지 않은 것과 같게 둔다.
      loading={busy ? true : undefined}
      loadingLabel={merged.sending}
      aria-describedby={sendBlocked && mode === "send" ? sendBlockedDescribedBy : undefined}
      className={cn(
        inline && !labeled && "col-start-3",
        inline && "tone-app:rounded-full",
        // 껍데기와 같은 식(테두리 + 여백 + 작은 컨트롤 높이)으로 높이를 맞춘다.
        labeled && "box-content min-w-0 shrink py-0.5 tone-app:py-1.25",
        !busy && "aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-mute",
        inline && !busy && "tone-app:aria-disabled:bg-secondary tone-app:aria-disabled:text-muted-foreground",
      )}
      onKeyDown={handleButtonKeyDown}
      onClick={handleButtonClick}
    >
      {labeled ? (
        // 두 얼굴을 같은 칸에 겹쳐 둔다. 뜻이 바뀌어도 폭이 같아 입력 칸의 줄바꿈이 흔들리지 않는다.
        <span data-slot="chat-composer-submit-faces" className="grid min-w-0">
          <span
            data-slot="chat-composer-submit-face"
            data-face="send"
            aria-hidden={mode === "send" ? undefined : "true"}
            className={cn(
              "col-start-1 row-start-1 flex min-w-0 items-center justify-center gap-1.5",
              mode !== "send" && "invisible",
            )}
          >
            <span className="truncate">{merged.send}</span>
            <CornerDownLeftIcon aria-hidden="true" data-slot="chat-composer-submit-hint" />
          </span>
          {onStop !== undefined ? (
            <span
              data-slot="chat-composer-submit-face"
              data-face="stop"
              aria-hidden={mode === "stop" ? undefined : "true"}
              className={cn(
                "col-start-1 row-start-1 flex min-w-0 items-center justify-center gap-1.5",
                mode !== "stop" && "invisible",
              )}
            >
              <SquareIcon aria-hidden="true" />
              <span className="truncate">{merged.stop}</span>
            </span>
          ) : null}
        </span>
      ) : (
        <>
          {mode === "send" ? (
            <ArrowUpIcon aria-hidden="true" data-icon={inline ? undefined : "inline-start"} />
          ) : (
            <SquareIcon aria-hidden="true" data-icon={inline ? undefined : "inline-start"} />
          )}
          {inline ? null : submitLabel}
        </>
      )}
    </Button>
  )

  return (
    <div
      {...props}
      ref={rootRef}
      data-slot="chat-composer"
      data-status={status}
      data-layout={inline ? "inline" : undefined}
      data-submit-display={labeled ? "label" : undefined}
      data-drop-active={showDrop ? "true" : undefined}
      className={cn("flex flex-col", labeled && "flex-row flex-wrap items-end justify-end gap-2", className)}
    >
      {/* 자식의 여섯 자리(이름표 줄 · 첨부 줄 · inline actions · 입력 칸 · 버튼 쪽 · 끌어 놓기 틀)를 두 배치가 함께 쓴다.
          순서가 바뀌면 layout 을 바꿀 때 입력 칸이 다시 마운트되어 포커스와 조합이 끊긴다.
          이름 버튼 배치에서는 다섯째 자리가 비고 버튼은 루트의 둘째 자리다. 루트의 세 자리(껍데기 · 버튼 · 낭독 영역)도 고정하고 감싸는 div 를 두지 않는다. */}
      <InputGroup
        className={cn(
          inline && "grid grid-cols-[auto_minmax(0,1fr)_auto] items-end p-0.5 tone-app:rounded-[calc(var(--spacing)*5)] tone-app:p-1.25 tone-app:not-has-disabled:bg-card",
          labeled && "flex-1 basis-40 auto-rows-[minmax(var(--spacing-control-sm),auto)]",
          // 타일 석 장(16 × 3 + 간격 2 × 2 = 52칸)과 껍데기의 테두리 · 여백이 들어가는 폭. 남지 않으면 버튼이 아래 줄로 내려간다.
          wideTileRow && "basis-60",
        )}
      >
        {contextTags.length > 0 ? (
          <InputGroupAddon
            align="block-start"
            data-slot="chat-composer-context-row"
            className={inline ? "col-span-full" : undefined}
          >
            <ul
              aria-label={merged.contextTags}
              data-slot="chat-composer-context-tags"
              className="flex w-full min-w-0 flex-wrap gap-1.5"
            >
              {contextTags.map((tag, index) => (
                <li key={tag.id} data-slot="chat-composer-context-tag" className="flex max-w-full min-w-0">
                  <Badge
                    variant="secondary"
                    className={cn(
                      "h-auto min-h-control-xs max-w-full shrink overflow-visible py-0",
                      onRemoveContextTag && "pr-0",
                    )}
                  >
                    <span data-slot="chat-composer-context-label" className="truncate">
                      {tag.label}
                    </span>
                    {onRemoveContextTag ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        data-slot="chat-composer-context-remove"
                        aria-label={`${tag.label} ${merged.removeContextTag}`}
                        disabled={disabled}
                        onClick={() => removeContextTag(tag, index)}
                      >
                        <XIcon aria-hidden="true" />
                      </Button>
                    ) : null}
                  </Badge>
                </li>
              ))}
            </ul>
          </InputGroupAddon>
        ) : null}
        {attachments.length > 0 ? (
          <InputGroupAddon
            align="block-start"
            data-slot="chat-composer-attachments-row"
            // 터치에서는 줄의 위 여백이 없어져 타일과 포커스 표시가 껍데기에 붙는다. 위로 8px 나가는 삭제 자리도 이 여백 안에 든다.
            className={cn(inline && "col-span-full", hasTile && "pointer-coarse:pt-2") || undefined}
          >
            <ul
              aria-label={merged.attachments}
              data-slot="chat-composer-attachments"
              className="flex w-full flex-wrap gap-2"
            >
              {attachments.map((attachment, index) => {
                // 타일과 넓은 행은 같은 뼈대(li > Item > 그림 · 글 · ItemActions > Button)의 같은 자리에 그린다.
                // 모양이 바뀌어도 삭제 버튼이 같은 요소라 포커스가 남는다.
                const tile = chatComposerAttachmentShape(attachment) === "tile"
                const tileLabel = tile ? chatComposerAttachmentLabel(attachment) : undefined
                const reason = chatComposerAttachmentReason(attachment, merged)
                const reasonId = reason === null ? undefined : `${reasonIdBase}-reason-${index}`
                return (
                  <li
                    key={attachment.id}
                    data-slot="chat-composer-attachment"
                    data-media-display={tile ? "tile" : undefined}
                    data-invalid={reason === null ? undefined : "true"}
                    className={tile ? "relative size-16 shrink-0" : "max-w-full"}
                  >
                    <Item
                      variant="outline"
                      size="xs"
                      className={cn(tile ? "size-full border-0 p-0" : "w-auto text-foreground", reason !== null && "border-destructive")}
                    >
                      {attachment.media ? (
                        <ItemMedia
                          variant="image"
                          role={tile ? "img" : undefined}
                          aria-label={tileLabel}
                          title={tileLabel}
                          aria-hidden={tile ? undefined : "true"}
                          data-slot={tile ? "chat-composer-attachment-preview" : "chat-composer-attachment-media"}
                          className={
                            tile
                              ? TILE_PREVIEW
                              : "relative group-data-[size=xs]/item:size-8 [&_svg:not([class*='size-'])]:size-4"
                          }
                        >
                          {attachment.media}
                        </ItemMedia>
                      ) : null}
                      {tile ? null : (
                        <ItemContent className={attachment.media || labeled ? "wrap-anywhere" : undefined}>
                          <ItemTitle>{attachment.name}</ItemTitle>
                          {attachment.meta ? <ItemDescription>{attachment.meta}</ItemDescription> : null}
                          {reason === null ? null : (
                            <ItemDescription
                              id={reasonId}
                              data-slot="chat-composer-attachment-reason"
                              className="line-clamp-none flex items-start gap-1 wrap-anywhere text-destructive"
                            >
                              <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-control-icon-sm shrink-0" />
                              <span>{reason}</span>
                            </ItemDescription>
                          )}
                        </ItemContent>
                      )}
                      {onRemoveAttachment ? (
                        <ItemActions className={tile ? TILE_REMOVE_SLOT : undefined}>
                          <Button
                            type="button"
                            variant={tile ? null : "ghost"}
                            size="icon-xs"
                            data-slot="chat-composer-remove"
                            aria-label={`${attachment.name} ${merged.remove}`}
                            aria-describedby={reasonId}
                            disabled={disabled}
                            onClick={() => remove(attachment, index)}
                            className={tile ? TILE_REMOVE : undefined}
                          >
                            {tile ? (
                              <span
                                data-slot="chat-composer-remove-face"
                                className="flex size-control-xs shrink-0 items-center justify-center rounded-full border border-background bg-primary text-primary-foreground group-active/button:bg-primary-active group-disabled/button:border-border group-disabled/button:bg-background group-disabled/button:text-mute"
                              >
                                <XIcon aria-hidden="true" />
                              </span>
                            ) : (
                              <XIcon aria-hidden="true" />
                            )}
                          </Button>
                        </ItemActions>
                      ) : null}
                    </Item>
                  </li>
                )
              })}
            </ul>
          </InputGroupAddon>
        ) : null}
        {inline && hasActions ? (
          <div data-slot="chat-composer-actions" className="col-start-1 flex min-h-control-sm items-center gap-1 tone-app:[&_button]:rounded-full tone-app:[&_button:not(:hover,:disabled,[data-disabled],[aria-expanded=true],.bg-primary,.bg-status-danger-soft,.bg-brand-google-fill)]:bg-secondary">
            {actions}
          </div>
        ) : null}
        <InputGroupTextarea
          ref={setInputRef}
          aria-label={label}
          rows={1}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            "field-sizing-content max-h-40 overflow-y-auto",
            inline &&
              "col-start-2 min-h-0 self-center py-1 pr-2 text-ellipsis placeholder:truncate pointer-coarse:min-h-control-touch pointer-coarse:py-2.5",
            inline && (hasActions ? "pl-2" : "pl-3.5"),
            labeled && "pr-3.5",
          )}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        {labeled ? null : inline ? (
          submit
        ) : (
          <InputGroupAddon align="block-end" className="justify-between">
            <div data-slot="chat-composer-actions" className="flex items-center gap-1">
              {actions}
            </div>
            {submit}
          </InputGroupAddon>
        )}
        {showDrop ? (
          <div
            aria-hidden="true"
            data-slot="chat-composer-drop-indicator"
            // pointer-events-none 이 없으면 틀이 drag 대상이 되어 앱의 dragleave 가 깜빡인다.
            className="pointer-events-none absolute -inset-px rounded-[inherit] border-2 border-dashed border-primary forced-colors:border-[Highlight]"
          />
        ) : null}
      </InputGroup>
      {labeled ? submit : null}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="chat-composer-status"
        className="sr-only"
      >
        {message.text ? <span key={message.seq}>{message.text}</span> : null}
      </div>
    </div>
  )
}

export {
  ChatComposer,
  chatComposerSendability,
  chatComposerKeyAction,
  chatComposerButton,
  chatComposerPressGuard,
  chatComposerModeAnnouncement,
  chatComposerAttachmentShape,
  chatComposerWideTileRow,
  chatComposerNeedsHeightFallback,
  chatComposerAttachmentLabel,
  chatComposerAttachmentReason,
  chatComposerInvalidAnnouncement,
  chatComposerDropAnnouncement,
  chatComposerFocusAfterRemove,
  chatComposerHasActions,
  chatComposerSubmitPlacement,
}
export type {
  ChatComposerStatus,
  ChatComposerLayout,
  ChatComposerSubmitDisplay,
  ChatComposerAttachment,
  ChatComposerAttachmentShape,
  ChatComposerContextTag,
  ChatComposerLabels,
  ChatComposerMode,
  ChatComposerProps,
}
