"use client";

import { useEffect, useRef } from "react";
import { SearchQuery, openSearchPanel, search, setSearchQuery } from "@codemirror/search";
import { EditorState, type Extension } from "@codemirror/state";
import { Decoration, EditorView, highlightSpecialChars, placeholder } from "@codemirror/view";
import { Card, CardContent } from "@/components/ui/card";
import { MarkdownEditorSurface, markdownEditorTheme } from "@/components/ui/markdown-editor";
import { ThemeScope } from "@/components/ui/theme-scope";
import { Grid, Section, Specimen } from "../_catalog";

/** 붙일 때마다 만들면 스타일 규칙이 쌓인다. 밖에서 한 번만 만든다. */
const editorTheme = EditorView.theme(markdownEditorTheme);

/** 글 조각과 문법 클래스. 실제 화면에서는 쓰는 쪽의 해석기가 붙인다. */
type Piece = readonly [text: string, kind?: string];

const PIECES: readonly Piece[] = [
  ["# ", "cm-md-heading cm-md-heading-1 cm-md-mark"],
  ["토큰 안내", "cm-md-heading cm-md-heading-1"],
  ["\n\n토큰은 "],
  ["**", "cm-md-strong cm-md-mark"],
  ["한 곳", "cm-md-strong"],
  ["**", "cm-md-strong cm-md-mark"],
  ["에만 둔다. "],
  ["*기울임*", "cm-md-emphasis"],
  [" 과 "],
  ["~~지움~~", "cm-md-strikethrough"],
  [" 도 있다.\n"],
  ["[문서]", "cm-md-link"],
  ["(https://example.com ", "cm-md-url"],
  ['"제목"', "cm-md-string"],
  [")", "cm-md-mark"],
  [" 와 "],
  ["[참조]", "cm-md-label"],
  [" 를 본다.\n\n"],
  ["> 인용한 글", "cm-md-quote"],
  ["\n\n"],
  ["- ", "cm-md-mark"],
  ["[x]", "cm-md-task"],
  [" 끝낸 일 "],
  ["\\*", "cm-md-escape"],
  [" "],
  ["&amp;", "cm-md-entity"],
  ["\n\n"],
  ["```", "cm-md-mark"],
  ["ts", "cm-md-meta"],
  ["\n"],
  ["const 토큰 = 1;", "cm-md-code"],
  ["\n"],
  ["```", "cm-md-mark"],
  ["\n\n"],
  ["---", "cm-md-rule"],
  ["\n"],
  ["<!-- 메모 -->", "cm-md-comment"],
  ["\n제어 문자 \u0007 하나\n"],
];

const TEXT = PIECES.map(([text]) => text).join("");

/** 조각마다 클래스를 붙인다. */
function marks(): Extension {
  let at = 0;
  const ranges = PIECES.flatMap(([text, kind]) => {
    const from = at;
    at += text.length;
    return kind ? [Decoration.mark({ class: kind }).range(from, at)] : [];
  });
  return EditorView.decorations.of(Decoration.set(ranges));
}

function Editor({
  label,
  text = TEXT,
  find,
  readOnly = false,
  hint,
}: {
  label: string;
  text?: string;
  find?: string;
  readOnly?: boolean;
  hint?: string;
}) {
  const surface = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!surface.current) return;
    const view = new EditorView({
      parent: surface.current,
      state: EditorState.create({
        doc: text,
        extensions: [
          editorTheme,
          EditorView.lineWrapping,
          highlightSpecialChars(),
          EditorView.contentAttributes.of({ "aria-label": label, tabindex: "0" }),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          search({ createPanel: () => ({ dom: document.createElement("div") }) }),
          ...(text === TEXT ? [marks()] : []),
          ...(hint ? [placeholder(hint)] : []),
        ],
      }),
    });
    if (find) {
      openSearchPanel(view);
      // 첫 일치만 표시한다. findNext는 표본을 처음 열 때 문서까지 아래로 스크롤한다.
      const query = new SearchQuery({ search: find });
      const match = query.getCursor(view.state.doc).next();
      view.dispatch({
        effects: setSearchQuery.of(query),
        selection: match.done ? undefined : { anchor: match.value.from, head: match.value.to },
      });
    }
    return () => view.destroy();
  }, [find, hint, label, readOnly, text]);
  return <MarkdownEditorSurface ref={surface} />;
}

/** 앱 톤 화면에 두는 편집기. */
export function MarkdownEditorToneSpecimen() {
  return (
    <div className="flex flex-col gap-3">
      <Editor label="앱 톤 원문" find="토큰" />
      <Editor label="앱 톤 읽기 전용 원문" readOnly />
    </div>
  );
}

export function MarkdownEditorSection() {
  return (
    <Section
      id="markdown-editor"
      title="마크다운 편집기 표면"
      note="틀과 엔진 테마만 준다. 엔진(CodeMirror 6)과 문법 해석은 쓰는 쪽이 갖는다."
    >
      <Grid>
        <Specimen name="markdown-editor.tsx" state="문법 색 전부 · 찾은 곳 · 부모 높이 채움" span>
          <div className="h-80 w-full">
            <Editor label="원문" find="토큰" />
          </div>
        </Specimen>
        <Specimen name="markdown-editor.tsx" state="읽기 전용">
          <div className="w-full">
            <Editor label="읽기 전용 원문" readOnly />
          </div>
        </Specimen>
        <Specimen name="markdown-editor.tsx" state="글 높이만큼 · 빈 값">
          <div className="w-full">
            <Editor label="빈 원문" text="" hint="마크다운을 적는다" />
          </div>
        </Specimen>
        <Specimen name="markdown-editor.tsx" state="어두운 범위" span>
          <ThemeScope value="dark">
            <Card size="sm" className="w-full">
              <CardContent className="flex flex-col gap-3">
                <Editor label="어두운 원문" find="토큰" />
                <Editor label="어두운 읽기 전용 원문" readOnly />
              </CardContent>
            </Card>
          </ThemeScope>
        </Specimen>
      </Grid>
    </Section>
  );
}
