import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createVideoPlayerStore,
  formatVideoTime,
  readVideoPlayerSnapshot,
  videoPlayerAction,
  type VideoPlayerMedia,
  type VideoPlayerSnapshot,
} from "./video-player";

/**
 * video-player.tsx 의 순수 함수와 스토어 — DOM 없이 EventTarget 에 미디어 속성을 더한 가짜 요소를 쓴다.
 */

type FakeMedia = VideoPlayerMedia & {
  paused: boolean;
  ended: boolean;
  seeking: boolean;
  currentTime: number;
  duration: number;
  readyState: number;
  networkState: number;
  preload?: HTMLVideoElement["preload"];
  error: MediaError | null;
  fire(type: string): void;
  listenerCount(): number;
};

function fakeMedia(init: Partial<Omit<FakeMedia, "fire" | "listenerCount">> = {}): FakeMedia {
  const target = new EventTarget();
  let count = 0;
  const media = {
    paused: true,
    ended: false,
    seeking: false,
    currentTime: 0,
    duration: Number.NaN,
    readyState: 0,
    networkState: 1,
    error: null,
    ...init,
    addEventListener(...args: Parameters<EventTarget["addEventListener"]>) {
      count += 1;
      target.addEventListener(...args);
    },
    removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) {
      count -= 1;
      target.removeEventListener(...args);
    },
    fire(type: string) {
      target.dispatchEvent(new Event(type));
    },
    listenerCount: () => count,
  };
  return media as FakeMedia;
}

const MEDIA_ERROR = { code: 4, message: "" } as MediaError;

describe("formatVideoTime", () => {
  it("초를 내림해 mm:ss 로 쓴다", () => {
    expect(formatVideoTime(0)).toBe("00:00");
    expect(formatVideoTime(3.9)).toBe("00:03");
    expect(formatVideoTime(10)).toBe("00:10");
    expect(formatVideoTime(15)).toBe("00:15");
    expect(formatVideoTime(75)).toBe("01:15");
  });

  it("1시간 이상이거나 withHours 면 h:mm:ss 다", () => {
    expect(formatVideoTime(3600)).toBe("1:00:00");
    expect(formatVideoTime(59, true)).toBe("0:00:59");
  });

  it("알 수 없는 값은 --:-- 다", () => {
    expect(formatVideoTime(Number.NaN)).toBe("--:--");
    expect(formatVideoTime(Number.POSITIVE_INFINITY)).toBe("--:--");
    expect(formatVideoTime(-1)).toBe("--:--");
    expect(formatVideoTime(null)).toBe("--:--");
  });
});

describe("readVideoPlayerSnapshot", () => {
  it("길이가 NaN · Infinity · 0 이면 null 이다", () => {
    for (const duration of [Number.NaN, Number.POSITIVE_INFINITY, 0]) {
      expect(readVideoPlayerSnapshot(fakeMedia({ duration }), false).duration).toBeNull();
    }
  });

  it("재생 중 · 멈춤 · 끝남을 요소에서 읽는다", () => {
    expect(readVideoPlayerSnapshot(fakeMedia({ duration: 15, paused: false, currentTime: 3 }), false)).toEqual({
      status: "ready",
      playback: "playing",
      currentTime: 3,
      duration: 15,
    });
    expect(readVideoPlayerSnapshot(fakeMedia({ duration: 15, currentTime: 3 }), false).playback).toBe("paused");
    expect(readVideoPlayerSnapshot(fakeMedia({ duration: 15, currentTime: 15, ended: true }), false).playback).toBe(
      "ended",
    );
  });

  it("멈춘 채 끝까지 옮기면(ended 가 false 여도) 끝남이다", () => {
    expect(readVideoPlayerSnapshot(fakeMedia({ duration: 15, currentTime: 15 }), false).playback).toBe("ended");
  });

  it("오류 > 불러오는 중 > 준비 순서로 status 를 정한다", () => {
    expect(readVideoPlayerSnapshot(fakeMedia({ error: MEDIA_ERROR }), true).status).toBe("error");
    expect(readVideoPlayerSnapshot(fakeMedia(), true).status).toBe("loading");
    expect(readVideoPlayerSnapshot(fakeMedia(), false).status).toBe("ready");
  });

  it("currentTime 이 길이를 넘거나 음수면 자른다", () => {
    expect(readVideoPlayerSnapshot(fakeMedia({ duration: 15, currentTime: 15.4 }), false).currentTime).toBe(15);
    expect(readVideoPlayerSnapshot(fakeMedia({ duration: 15, currentTime: -2 }), false).currentTime).toBe(0);
    expect(readVideoPlayerSnapshot(fakeMedia({ currentTime: Number.NaN }), false).currentTime).toBe(0);
  });
});

describe("videoPlayerAction", () => {
  const base: VideoPlayerSnapshot = { status: "ready", playback: "paused", currentTime: 0, duration: 15 };

  it("네 갈래 — 멈춤 재생 · 재생 중 일시정지 · 끝남 다시 재생 · 오류 다시 시도", () => {
    expect(videoPlayerAction(base)).toBe("play");
    expect(videoPlayerAction({ ...base, playback: "playing" })).toBe("pause");
    expect(videoPlayerAction({ ...base, playback: "ended" })).toBe("replay");
    expect(videoPlayerAction({ ...base, status: "error" })).toBe("retry");
  });

  it("우선순위는 오류 > 끝남 > 재생 중 > 멈춤 이다", () => {
    expect(videoPlayerAction({ ...base, status: "error", playback: "ended" })).toBe("retry");
    expect(videoPlayerAction({ ...base, status: "error", playback: "playing" })).toBe("retry");
    expect(videoPlayerAction({ ...base, status: "loading", playback: "playing" })).toBe("pause");
  });
});

describe("createVideoPlayerStore", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("구독 직후 이벤트 없이도 현재 속성을 읽는다", () => {
    const media = fakeMedia();
    const store = createVideoPlayerStore(media);
    media.duration = 15;
    media.currentTime = 4;
    store.subscribe(() => {});
    expect(store.getSnapshot()).toEqual({ status: "ready", playback: "paused", currentTime: 4, duration: 15 });
  });

  it("loadedmetadata · timeupdate · pause · ended 가 반영되고, 값이 같으면 알리지 않는다", () => {
    const media = fakeMedia();
    const store = createVideoPlayerStore(media);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.getSnapshot().duration).toBeNull();

    media.duration = 15;
    media.readyState = 1;
    media.fire("loadedmetadata");
    expect(store.getSnapshot().duration).toBe(15);
    expect(listener).toHaveBeenCalledTimes(1);

    const before = store.getSnapshot();
    media.fire("progress");
    expect(store.getSnapshot()).toBe(before);
    expect(listener).toHaveBeenCalledTimes(1);

    media.readyState = 4;
    media.paused = false;
    media.fire("play");
    media.currentTime = 3;
    media.fire("timeupdate");
    expect(store.getSnapshot()).toMatchObject({ playback: "playing", currentTime: 3 });

    media.paused = true;
    media.fire("pause");
    expect(store.getSnapshot().playback).toBe("paused");

    media.currentTime = 15;
    media.ended = true;
    media.fire("ended");
    expect(store.getSnapshot()).toMatchObject({ playback: "ended", currentTime: 15 });
  });

  it("기다림이 299ms 에 풀리면 loading 이 한 번도 나오지 않는다", () => {
    vi.useFakeTimers();
    const media = fakeMedia({ networkState: 2 });
    const store = createVideoPlayerStore(media);
    const seen: string[] = [];
    store.subscribe(() => seen.push(store.getSnapshot().status));
    expect(store.getSnapshot().status).toBe("ready");

    vi.advanceTimersByTime(299);
    media.readyState = 4;
    media.networkState = 1;
    media.duration = 15;
    media.fire("canplay");
    vi.advanceTimersByTime(1000);
    expect(seen).not.toContain("loading");
    expect(store.getSnapshot().status).toBe("ready");
  });

  it("기다림이 300ms 를 넘기면 loading, canplay 에서 ready 다", () => {
    vi.useFakeTimers();
    const media = fakeMedia({ paused: false });
    const store = createVideoPlayerStore(media);
    store.subscribe(() => {});
    vi.advanceTimersByTime(300);
    expect(store.getSnapshot().status).toBe("loading");

    media.readyState = 4;
    media.fire("canplay");
    expect(store.getSnapshot().status).toBe("ready");
  });

  it('preload="none" 모양(networkState 1 · readyState 0 · 멈춤)은 ready 이고 길이가 없다', () => {
    vi.useFakeTimers();
    const media = fakeMedia({ networkState: 1, readyState: 0 });
    const store = createVideoPlayerStore(media);
    store.subscribe(() => {});
    vi.advanceTimersByTime(1000);
    expect(store.getSnapshot()).toEqual({ status: "ready", playback: "paused", currentTime: 0, duration: null });
  });

  it("WebKit 이 재생 전 로딩을 보고해도 preload=none 은 재생 요청부터 기다린다", () => {
    vi.useFakeTimers();
    const media = fakeMedia({ preload: "none", networkState: 2, readyState: 0 });
    const store = createVideoPlayerStore(media);
    store.subscribe(() => {});
    vi.advanceTimersByTime(1000);
    expect(store.getSnapshot().status).toBe("ready");
    media.paused = false;
    media.fire("waiting");
    vi.advanceTimersByTime(300);
    expect(store.getSnapshot().status).toBe("loading");
  });

  it("오류는 기다림이 아니고 error 다", () => {
    vi.useFakeTimers();
    const media = fakeMedia({ networkState: 2 });
    const store = createVideoPlayerStore(media);
    store.subscribe(() => {});
    media.error = MEDIA_ERROR;
    media.networkState = 3;
    media.fire("error");
    vi.advanceTimersByTime(1000);
    expect(store.getSnapshot().status).toBe("error");
  });

  it("sync() 는 이벤트 없이 바뀐 currentTime 을 반영한다", () => {
    const media = fakeMedia({ duration: 15, readyState: 4 });
    const store = createVideoPlayerStore(media);
    const listener = vi.fn();
    store.subscribe(listener);
    media.currentTime = 10;
    store.sync();
    expect(store.getSnapshot().currentTime).toBe(10);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("구독을 모두 끊으면 리스너와 타이머가 남지 않는다", () => {
    vi.useFakeTimers();
    const media = fakeMedia({ paused: false });
    const store = createVideoPlayerStore(media);
    const listener = vi.fn();
    const off1 = store.subscribe(listener);
    const off2 = store.subscribe(() => {});
    expect(media.listenerCount()).toBeGreaterThan(0);
    off1();
    expect(media.listenerCount()).toBeGreaterThan(0);
    off2();
    expect(media.listenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(listener).not.toHaveBeenCalled();
  });
});
