"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { VideoPlayer } from "@/components/ui/video-player";

/**
 * VideoDialog — 미리 보기를 눌러 영상 파일 또는 외부 플레이어를 여는 대화상자
 *
 * 해부도
 *   DialogTrigger(버튼) > DialogContent > DialogTitle · VideoPlayer 또는 iframe
 * 토큰
 *   Dialog의 면과 닫기 버튼, 최대 폭 reading, 영상 가로세로 비율 16:9.
 * 상태
 *   닫힘 / 파일 재생 / 외부 플레이어 / 허용하지 않은 삽입 주소.
 *   embedOrigin은 앱이 신뢰하는 HTTPS 출처로 고정한다. 입력받은 영상 주소에서 가져오지 않는다.
 * 키보드·ARIA
 *   Enter · Space로 열고 닫기 버튼으로 닫는다. 대화상자 안에서 Escape를 누르면 트리거로 돌아간다.
 *   label은 대화상자 제목과 플레이어의 접근 가능한 이름이다.
 * 수용 기준
 *   - 열기 전에는 플레이어를 만들지 않는다. 닫으면 재생 중인 플레이어가 제거된다.
 *   - 지정한 HTTPS 출처와 다르거나 앱과 같은 출처라면 iframe을 만들지 않는다.
 */

export function trustedEmbedUrl(src: string, embedOrigin: string): string | null {
  try {
    const player = new URL(src);
    const trusted = new URL(embedOrigin);
    // 스크립트와 자체 저장소를 함께 허용하므로 부모 문서와 같은 출처는 열지 않는다.
    if (typeof window !== "undefined" && player.origin === window.location.origin) return null;
    if (
      player.protocol !== "https:" || trusted.protocol !== "https:" ||
      player.origin !== trusted.origin || trusted.pathname !== "/" || trusted.search || trusted.hash ||
      player.username || player.password || trusted.username || trusted.password
    ) return null;
    return player.href;
  } catch {
    return null;
  }
}

export function VideoDialog({
  trigger,
  label,
  src,
  embedOrigin,
}: {
  trigger: React.ReactElement;
  label: string;
  /** 영상 파일 경로. embedOrigin을 함께 주면 외부 플레이어의 삽입 주소다. */
  src: string;
  embedOrigin?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const dialog = React.useRef<HTMLDivElement>(null);
  const player = embedOrigin === undefined ? null : trustedEmbedUrl(src, embedOrigin);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent
        ref={dialog}
        // 외부 문서에 초점을 먼저 주면 부모 창에서 눌리는 Escape를 받을 수 없다.
        initialFocus={player ? dialog : undefined}
        className="sm:max-w-[min(var(--container-reading),calc(100%-var(--spacing)*8))]"
      >
        <DialogHeader className="min-w-0 pe-8 break-words">
          <DialogTitle>{label}</DialogTitle>
        </DialogHeader>
        {open && (embedOrigin === undefined ? (
          <VideoPlayer label={label} src={src} className="min-w-0" />
        ) : player ? (
          <iframe
            title={label}
            src={player}
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allow="fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            className="aspect-video w-full min-w-0 rounded-container"
          />
        ) : (
          <p role="alert" className="text-status-danger">허용된 영상 주소가 아닙니다.</p>
        ))}
      </DialogContent>
    </Dialog>
  );
}
