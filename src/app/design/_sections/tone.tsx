import { TextLink } from "@/components/ui/text-link";
import { Section, Specimen } from "../_catalog";

export function ToneSection() {
  return (
    <Section
      id="tone"
      title="앱 톤"
      note={
        <>
          데스크톱 앱 화면을 위한 두 번째 톤이다(design.md 적용 차이 22). 앱의 모든 화면은 html 요소에 data-ui-tone 을 달고,
          한 화면만 켤 때는 그 화면을 Tone 으로 감싼다. 톤은 문서 전체에 걸리므로 표본을 별도 화면에 둔다.
        </>
      }
    >
      <Specimen name="tone.tsx" state="앱 톤 (별도 화면)" span>
        <div className="flex flex-wrap gap-4">
          <TextLink href="/design/tone-page">앱 톤 표본 열기 — 어두운 화면</TextLink>
          <TextLink href="/design/tone-page?theme=light">앱 톤 표본 열기 — 밝은 화면</TextLink>
        </div>
      </Specimen>
    </Section>
  );
}
