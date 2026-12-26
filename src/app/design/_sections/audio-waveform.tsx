"use client";

import { useState } from "react";
import { AudioWaveform } from "@/components/ui/audio-waveform";
import { Grid, Section, Specimen } from "../_catalog";

/** 말 두 번과 사이의 쉼. 매번 같은 값이라 그림이 흔들리지 않는다. */
const PEAKS = Array.from({ length: 64 }, (_, index) => {
  const speech = index < 26 ? Math.sin((index / 26) * Math.PI) : index < 36 ? 0.04 : Math.sin(((index - 36) / 28) * Math.PI);
  return Math.round(speech * (55 + ((index * 37) % 45)));
});

const noop = () => {};

function Memo({ label = "음성 메모" }: { label?: string }) {
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(26);
  const [committed, setCommitted] = useState("없음");
  const [removed, setRemoved] = useState(0);
  return (
    <div className="flex w-full flex-col gap-2">
      <AudioWaveform
        label={label}
        peaks={PEAKS}
        playing={playing}
        onPlayingChange={setPlaying}
        currentTime={time}
        duration={65.4}
        onSeek={setTime}
        onSeekCommit={(seconds) => setCommitted(seconds.toFixed(2))}
        onRemove={() => setRemoved((count) => count + 1)}
      />
      <p className="text-xs text-muted-foreground">
        정한 위치 <span data-testid="audio-committed">{committed}</span> · 빼기 <span data-testid="audio-removed">{removed}</span>번
      </p>
    </div>
  );
}

/** 1분 뒤는 재생할 수 없는 메모. 옮기다가 오류가 되면 파형의 포커스가 재생 버튼으로 간다. */
function BrokenMemo() {
  const [time, setTime] = useState(26);
  return (
    <AudioWaveform
      label="뒤가 깨진 메모"
      peaks={PEAKS}
      playing={false}
      onPlayingChange={noop}
      currentTime={time}
      duration={65.4}
      onSeek={setTime}
      onRemove={() => setTime(0)}
      status={time > 60 ? "error" : "ready"}
    />
  );
}

export function AudioWaveformToneSpecimen() {
  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <Memo />
      <AudioWaveform
        label="보기만"
        peaks={PEAKS}
        playing={false}
        onPlayingChange={noop}
        currentTime={40}
        duration={65.4}
      />
      <AudioWaveform
        label="재생할 수 없는 메모"
        peaks={PEAKS}
        playing={false}
        onPlayingChange={noop}
        currentTime={0}
        duration={65.4}
        onSeek={noop}
        onRemove={noop}
        status="error"
      />
    </div>
  );
}

const ENGLISH = {
  play: "Play",
  pause: "Pause",
  seek: "Position",
  remove: "remove",
  loading: "Loading audio",
  error: "Cannot play",
  unknownTime: "Length unknown",
};

export function AudioWaveformSection() {
  return (
    <Section
      id="audio-waveform"
      title="음성 메모 파형"
      note="AudioWaveform 은 소리를 읽거나 재생하지 않는다. 세기 값 · 재생 여부 · 위치는 화면이 넘긴다. 이 표본에는 소리가 없다."
    >
      <Grid>
        <Specimen
          name="audio-waveform.tsx"
          state="재생 · 위치 옮기기 · 빼기"
          span
          note="파형을 누르거나 끈다. ← → 는 1초, Shift+방향키 · PageUp · PageDown 은 5초, Home · End 는 양 끝이다."
        >
          <Memo />
        </Specimen>
        <Specimen name="audio-waveform.tsx" state="좁은 폭" note="막대 수를 줄인다. 묶인 구간의 가장 큰 값을 그린다.">
          <div className="w-60">
            <Memo label="좁은 메모" />
          </div>
        </Specimen>
        <Specimen name="audio-waveform.tsx" state="보기만 · 면 없음 · 빈 세기 값">
          <div className="flex w-full flex-col gap-3">
            <AudioWaveform label="보기만" peaks={PEAKS} playing onPlayingChange={noop} currentTime={40} duration={65.4} />
            <AudioWaveform
              label="면 없음"
              variant="plain"
              peaks={PEAKS}
              playing={false}
              onPlayingChange={noop}
              currentTime={0}
              duration={3725}
              onSeek={noop}
            />
            <AudioWaveform
              label="빈 세기 값"
              peaks={[]}
              playing={false}
              onPlayingChange={noop}
              currentTime={3}
              duration={12}
              onSeek={noop}
            />
          </div>
        </Specimen>
        <Specimen name="audio-waveform.tsx" state="길이 확인 전 · 불러오는 중 · 재생할 수 없음 · 비활성">
          <div className="flex w-full flex-col gap-3">
            <AudioWaveform
              label="길이 확인 전"
              peaks={PEAKS}
              playing={false}
              onPlayingChange={noop}
              currentTime={0}
              duration={Number.NaN}
              onSeek={noop}
              onRemove={noop}
            />
            {(["loading", "error"] as const).map((status) => (
              <AudioWaveform
                key={status}
                label={status === "loading" ? "불러오는 메모" : "재생할 수 없는 메모"}
                peaks={PEAKS}
                playing={false}
                onPlayingChange={noop}
                currentTime={0}
                duration={65.4}
                onSeek={noop}
                onRemove={noop}
                status={status}
              />
            ))}
            <AudioWaveform
              label="비활성 메모"
              peaks={PEAKS}
              playing={false}
              onPlayingChange={noop}
              currentTime={26}
              duration={65.4}
              onSeek={noop}
              onRemove={noop}
              disabled
            />
          </div>
        </Specimen>
        <Specimen
          name="audio-waveform.tsx"
          state="옮기다 난 오류"
          note="1분 뒤로 옮기면 재생할 수 없게 되고 포커스가 재생 버튼으로 간다. 빼기를 누르면 처음으로 돌아온다."
        >
          <BrokenMemo />
        </Specimen>
        <Specimen name="audio-waveform.tsx" state="labels 로 글자 바꾸기">
          <AudioWaveform
            label="Voice memo"
            peaks={PEAKS}
            playing={false}
            onPlayingChange={noop}
            currentTime={26}
            duration={65.4}
            onSeek={noop}
            onRemove={noop}
            labels={ENGLISH}
          />
        </Specimen>
      </Grid>
    </Section>
  );
}
