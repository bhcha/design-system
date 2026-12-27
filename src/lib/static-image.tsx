import type { ComponentProps } from "react";

/**
 * StaticImage — Figure와 카탈로그에서 쓰는 next/image의 정적 웹용 별칭.
 * src는 문자열만 받는다. 파일 변환과 크기별 srcset 생성은 하지 않는다.
 */
type StaticImageProps = Omit<ComponentProps<"img">, "src" | "alt"> & {
  src: string;
  alt: string;
  fill?: boolean;
  priority?: boolean;
};

export default function StaticImage({ fill, priority, style, alt, ...props }: StaticImageProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Vite용 어댑터에서만 원본 이미지를 사용한다.
    <img
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      {...props}
      alt={alt}
      style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style } : style}
    />
  );
}
