import { describe, expect, it } from "vitest";
import { trustedEmbedUrl } from "./video-dialog";

describe("외부 영상 삽입 주소", () => {
  const origin = "https://player.example.org";

  it("앱이 허용한 HTTPS 출처의 영상만 연다", () => {
    const url = origin + "/embed/123?start=8";
    expect(trustedEmbedUrl(url, origin)).toBe(url);
    expect(trustedEmbedUrl(url, origin + "/")).toBe(url);
  });

  it.each([
    "https://player.example.org.evil.example.com/embed/123",
    "https://player.example.org@other.example.com/embed/123",
    "https://other.example.org@player.example.org/embed/123",
    "https://player.example.org:8000/embed/123",
    "http://player.example.org/embed/123",
    "//player.example.org/embed/123",
    "/embed/123",
    "data:text/html,test",
    "javascript:void(0)",
    "blob:https://player.example.org/123",
  ])("출처가 다르거나 허용하지 않는 형식이면 차단한다 (%s)", (url) => {
    expect(trustedEmbedUrl(url, origin)).toBeNull();
  });

  it.each(["", "http://player.example.org", "https://player.example.org/embed"])(
    "잘못된 허용 출처는 사용하지 않는다 (%s)",
    (invalid) => expect(trustedEmbedUrl(origin + "/embed/123", invalid)).toBeNull(),
  );
});
