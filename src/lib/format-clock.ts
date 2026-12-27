/** 초를 재생 시간 글로 바꾼다. 예: 65 → "1:05", 3723 → "1:02:03" */
export function formatClock(totalSeconds: number): string {
  const whole = Math.floor(totalSeconds);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
