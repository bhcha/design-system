"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChatMessage, ChatMessageList } from "@/components/ui/chat-message";
import { MarkdownBody } from "@/components/ui/markdown-body";
import { Grid, Section, Specimen } from "../_catalog";

const SAMPLE = `# 설치 안내

레지스트리에서 **필요한 것만** 받는다. 자세한 내용은 [문서](https://example.com/docs)를 본다. 약 10~20초가 걸린다.

## 순서

1. \`theme-static\` 을 받는다
2. 컴포넌트를 받는다
   - 버튼
   - 대화 메시지

> 토큰은 globals.css 한 곳에만 둔다.

| 항목 | 값 | 설명 |
| --- | ---: | :--- |
| 간격 | 4 | 기본 단위 |
| 곡률 | 8 | 컨트롤 |

\`\`\`ts
export function add(a: number, b: number) {
  return a + b; // 아주 긴 줄은 줄을 바꾸지 않고 이 상자 안에서만 가로로 스크롤한다 — 끝까지 가려면 화살표 키를 누른다
}
\`\`\`

<b>HTML</b> 은 글자로 보이고 ![그림](https://example.com/a.png) 은 부르지 않는다.
`;

const WIDE = `| 이름 | 설명 | 기본값 | 범위 | 비고 | 추가 |
| --- | --- | --- | --- | --- | --- |
| headingLevel | 글의 # 이 될 제목 단계 | 3 | 1–6 | 페이지 구조에 맞춘다 | 없음 |
| streaming | 글이 늘어나는 중 | false | boolean | 끝의 덜 닫힌 문법을 닫는다 | 없음 |`;

function StreamingSpecimen() {
  const [length, setLength] = useState(SAMPLE.length);
  const [clicked, setClicked] = useState("");
  const [playing, setPlaying] = useState(false);
  const streaming = length < SAMPLE.length;
  const more = () => setLength((value) => Math.min(SAMPLE.length, value + 7));

  useEffect(() => {
    if (!playing || !streaming) return;
    const timer = window.setInterval(more, 30);
    return () => window.clearInterval(timer);
  }, [playing, streaming]);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setLength(0);
            setPlaying(true);
          }}
        >
          처음부터 받기
        </Button>
        <Button variant="outline" size="sm" onClick={more}>
          일곱 글자 더
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setPlaying(false);
            setLength(SAMPLE.length);
          }}
        >
          끝까지
        </Button>
      </div>
      <ChatMessageList label="마크다운 표본 대화" className="w-full">
        <ChatMessage sender="user" speaker="나">
          설치 방법을 알려 줘
        </ChatMessage>
        <ChatMessage sender="assistant" speaker="어시스턴트" status={streaming ? "streaming" : "complete"}>
          <MarkdownBody
            text={SAMPLE.slice(0, length)}
            streaming={streaming}
            onLinkClick={(href) => setClicked(href)}
          />
        </ChatMessage>
      </ChatMessageList>
      <p className="text-sm text-charcoal">
        누른 링크 <span data-testid="markdown-clicked">{clicked}</span>
      </p>
    </div>
  );
}

const TONE = `# 설치 안내

[문서](https://example.com/docs)를 보고 **필요한 것만** 받는다.

- \`theme-static\` 을 받는다
- 컴포넌트를 받는다

| 항목 | 값 |
| --- | ---: |
| 간격 | 4 |

\`\`\`ts
const ready = true;
\`\`\``;

/** 앱 톤 표본 화면(/design/tone-page)이 쓴다. */
export function MarkdownToneSpecimen() {
  return (
    <ChatMessageList label="대화 본문 표본">
      <ChatMessage sender="assistant" speaker="어시스턴트">
        <MarkdownBody text={TONE} onLinkClick={() => {}} />
      </ChatMessage>
    </ChatMessageList>
  );
}

export function MarkdownSection() {
  return (
    <Section
      id="markdown"
      title="대화 본문"
      note="MarkdownBody 는 모델이 쓴 마크다운을 그린다. HTML 과 그림은 그리지 않는다."
    >
      <Grid>
        <Specimen name="markdown-body.tsx" state="대화 안 · 받는 중 ↔ 완료 · 링크 콜백" span>
          <StreamingSpecimen />
        </Specimen>
        <Specimen name="markdown-body.tsx" state="넓은 표 · 링크 콜백 없음 · 영문 글자">
          <div className="flex w-full max-w-80 flex-col gap-3">
            <MarkdownBody text={WIDE} labels={{ table: "Table" }} />
            <MarkdownBody
              text={"[문서](https://example.com) 는 글자로 보인다.\n\n```\nplain\n```"}
              labels={{ code: "Code", copy: "copy", copied: "Copied", failed: "Copy failed" }}
            />
          </div>
        </Specimen>
      </Grid>
    </Section>
  );
}
