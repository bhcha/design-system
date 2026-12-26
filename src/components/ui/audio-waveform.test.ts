import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AudioWaveform,
  AudioWaveformRecording,
  audioWaveformBarCount,
  formatAudioTime,
  normalizeAudioPeaks,
  resampleAudioPeaks,
  tailAudioPeaks,
  type AudioWaveformProps,
  type AudioWaveformRecordingProps,
} from "./audio-waveform";

const BASE: AudioWaveformProps = {
  label: "음성 메모",
  peaks: [10, 50, 100, 0],
  playing: false,
  onPlayingChange: () => {},
  currentTime: 12.9,
  duration: 65.4,
};
const html = (props: Partial<AudioWaveformProps> = {}) =>
  renderToStaticMarkup(createElement(AudioWaveform, { ...BASE, ...props }));

describe("AudioWaveform 의 계산", () => {
  it("세기 값을 0~100 으로 자르고 빈 배열은 점 줄이다", () => {
    expect(normalizeAudioPeaks([-5, 40, 120, Number.NaN, Infinity, -Infinity])).toEqual([0, 40, 100, 0, 100, 0]);
    expect(new Set(normalizeAudioPeaks([]))).toEqual(new Set([0]));
  });

  it("막대를 줄일 때 구간의 가장 큰 값이 남고 늘리지는 않는다", () => {
    expect(resampleAudioPeaks([0, 90, 0, 0, 5, 0], 3)).toEqual([90, 0, 5]);
    expect(resampleAudioPeaks([1, 7, 3, 9, 2], 2)).toEqual([7, 9]);
    expect(resampleAudioPeaks([1, 7, 3], 1)).toEqual([7]);
    expect(resampleAudioPeaks([1, 2], 8)).toEqual([1, 2]);
  });

  it("폭에 들어가는 만큼만 그리고, 잴 수 없으면 64개까지 그린다", () => {
    expect(audioWaveformBarCount(254, 4, 64)).toBe(64);
    expect(audioWaveformBarCount(250, 4, 64)).toBe(63);
    expect(audioWaveformBarCount(1000, 4, 64)).toBe(64);
    expect(audioWaveformBarCount(1, 4, 64)).toBe(1);
    expect(audioWaveformBarCount(0, 4, 200)).toBe(64);
    expect(audioWaveformBarCount(100, 0, 10)).toBe(10);
  });

  it("시간은 내림이고 한 시간부터 h:mm:ss 다", () => {
    expect([0, 59.9, 65, 3599].map((s) => formatAudioTime(s))).toEqual(["00:00", "00:59", "01:05", "59:59"]);
    expect(formatAudioTime(3725)).toBe("1:02:05");
    expect(formatAudioTime(5, true)).toBe("0:00:05");
  });
});

describe("tailAudioPeaks", () => {
  it("뒤에서 자르고 묶지 않는다. 모자라면 왼쪽을 0 으로 채운다", () => {
    expect(tailAudioPeaks([90, 1, 2, 3], 3)).toEqual([1, 2, 3]);
    expect(tailAudioPeaks([1, 2], 4)).toEqual([0, 0, 1, 2]);
    expect(tailAudioPeaks([], 2)).toEqual([0, 0]);
    expect(tailAudioPeaks([5, 7], 1)).toEqual([7]);
    expect(tailAudioPeaks([5, 7], 2)).toEqual([5, 7]);
  });
});

describe("AudioWaveform 의 마크업", () => {
  it("onSeek 이 있으면 시간으로 읽히는 slider, 없으면 이름에 시간이 든 그림이다", () => {
    const seekable = html({ onSeek: () => {} });
    expect(seekable).toMatch(/<input[^>]*type="range"/);
    expect(seekable).toContain('aria-label="재생 위치"');
    expect(seekable).toContain('aria-valuetext="00:12 / 01:05"');
    const view = html();
    expect(view).not.toContain("<input");
    expect(view).toContain('role="img"');
    expect(view).toContain('aria-label="재생 위치, 00:12 / 01:05"');
  });

  it("막대의 가운데가 지난 만큼만 재생한 막대다", () => {
    const states = (currentTime: number) =>
      [...html({ currentTime, duration: 8 }).matchAll(/data-state="(\w+)"/g)].map(([, state]) => state);
    expect(states(0)).toEqual(["rest", "rest", "rest", "rest"]);
    expect(states(3)).toEqual(["played", "played", "rest", "rest"]);
    expect(states(99)).toEqual(["played", "played", "played", "played"]);
  });

  it.each([0, -1, Number.NaN, Infinity, null, undefined])("길이가 %s 면 길이 확인 전이고 옮길 수 없다", (duration) => {
    const markup = html({ duration, currentTime: Number.NaN, onSeek: () => {} });
    expect(markup).toContain("--:-- / --:--");
    expect(markup).toContain('aria-valuetext="길이 확인 전"');
    expect(markup).toMatch(/<input[^>]*disabled/);
    expect(markup).not.toMatch(/NaN|Infinity/);
    expect(markup).not.toContain('data-state="played"');
  });

  it("위치가 범위 밖이면 양 끝으로 자른다", () => {
    expect(html({ currentTime: 99 })).toContain("01:05 / 01:05");
    expect(html({ currentTime: -3 })).toContain("00:00 / 01:05");
    expect(html({ currentTime: Infinity })).toContain("01:05 / 01:05");
  });

  it("재생 버튼의 이름은 누르면 일어날 일이고, 준비되지 않았으면 재생 중으로 보이지 않는다", () => {
    expect(html({ playing: true })).toContain('aria-label="일시정지"');
    for (const props of [{ status: "error" }, { status: "loading" }, { disabled: true }] as const) {
      expect(html({ playing: true, ...props })).toContain('aria-label="재생"');
    }
  });

  it("상태마다 알리는 글과 막히는 것이 다르다", () => {
    const loading = html({ status: "loading", onRemove: () => {} });
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toMatch(/role="status"[^>]*>소리를 불러오는 중/);
    const error = html({ status: "error", onRemove: () => {} });
    expect(error).toMatch(/aria-describedby="[^"]+"/);
    expect(error).toContain("재생할 수 없음");
    expect(error).not.toMatch(/<button[^>]* disabled=""/);
    expect(html({ disabled: true, onRemove: () => {} }).match(/<button[^>]* disabled=""/g)).toHaveLength(2);
  });

  it("빼기 버튼은 onRemove 를 줄 때만 있고, 글자는 labels 로 바뀌며 빈 글자는 기본값이다", () => {
    expect(html()).not.toContain("빼기");
    expect(html({ onRemove: () => {} })).toContain('aria-label="음성 메모 빼기"');
    const english = html({ label: "Memo", onRemove: () => {}, labels: { play: "Play", seek: "Position", remove: "remove" } });
    expect(english).toContain('aria-label="Memo remove"');
    expect(english).toContain('aria-label="Position, 00:12 / 01:05"');
    expect(html({ labels: { play: " " } })).toContain('aria-label="재생"');
  });
});

describe("AudioWaveformRecording 의 마크업", () => {
  const recording = (props: Partial<AudioWaveformRecordingProps> = {}) =>
    renderToStaticMarkup(createElement(AudioWaveformRecording, { label: "음성 녹음", peaks: [10, 50, 100], elapsed: 16.9, ...props }));

  it("재생 위치 · 탐색 · 재생이라는 글자가 없다", () => {
    const markup = recording({ limit: 5400, onPausedChange: () => {} });
    expect(markup).not.toMatch(/재생|role="img"|<input|data-state="(played|rest)"/);
    expect(markup).toContain('data-state="live"');
  });

  it("버튼은 onPausedChange 를 줄 때만 있고 이름은 누르면 일어날 일이다", () => {
    expect(recording()).not.toContain("<button");
    expect(recording({ onPausedChange: () => {} })).toContain('aria-label="녹음 일시정지"');
    expect(recording({ onPausedChange: () => {}, paused: true })).toContain('aria-label="녹음 계속"');
  });

  it("상태만 알리고 시간은 알리지 않는 읽을 수 있는 글자다", () => {
    expect(recording()).toMatch(/role="status"[^>]*>녹음 중</);
    expect(recording({ paused: true })).toMatch(/role="status"[^>]*>녹음 일시정지됨</);
    const time = recording().match(/<span data-slot="audio-waveform-time"[^>]*>/)![0];
    expect(time).not.toMatch(/aria-/);
  });

  it("시간은 경과 / 한도이고, 한도를 넘으면 한도에서 멈춘다", () => {
    expect(recording({ limit: 5400 })).toContain(">0:00:16 / 1:30:00<");
    expect(recording({ limit: 60 })).toContain(">00:16 / 01:00<");
    expect(recording({ limit: 60, elapsed: 61 })).toContain(">01:00 / 01:00<");
    expect(recording({ limit: 60, elapsed: Infinity })).toContain(">01:00 / 01:00<");
    for (const elapsed of [Number.NaN, -1]) expect(recording({ limit: 60, elapsed })).toContain(">00:00 / 01:00<");
    expect(recording({ elapsed: Infinity })).toContain(">00:00<");
  });

  it.each([0, -1, Number.NaN, Infinity, null, undefined])("한도가 %s 면 경과만 보인다", (limit) => {
    expect(recording({ limit })).toContain(">00:16<");
  });

  it("값이 모자라거나 없어도 막대 수가 같고 최신이 끝에 있다", () => {
    const heights = (peaks: number[]) => [...recording({ peaks }).matchAll(/height:(\d+)%/g)].map(([, height]) => Number(height));
    expect(heights([])).toEqual(Array.from({ length: 64 }, () => 0));
    expect(heights([10, 50, Number.NaN, 200])).toEqual([...Array.from({ length: 60 }, () => 0), 10, 50, 0, 100]);
    expect(heights(Array.from({ length: 90 }, (_, index) => index))).toEqual(Array.from({ length: 64 }, (_, index) => index + 26));
  });

  it("글자는 labels 로 바뀌고 빈 글자는 기본값이다", () => {
    const markup = recording({ onPausedChange: () => {}, labels: { recording: "Recording", pause: " " } });
    expect(markup).toContain(">Recording<");
    expect(markup).toContain('aria-label="녹음 일시정지"');
  });
});
