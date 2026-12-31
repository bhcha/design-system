import Image from "next/image";

export const photos = [
  ["우도 해협", "top-0 left-0 -bottom-full -right-full"],
  ["다랑쉬오름", "top-0 right-0 -bottom-full -left-full"],
  ["섭지코지", "bottom-0 left-0 -top-full -right-full"],
  ["차귀도 일몰", "bottom-0 right-0 -top-full -left-full"],
] as const;

// 한 장에 담긴 네 컷 중 해당 모서리를 보여 준다.
export function Photo({ index, alt = "" }: { index: number; alt?: string }) {
  return (
    <span className="relative block aspect-3/2 w-full overflow-hidden">
      <span className={`absolute ${photos[index][1]}`}>
        <Image alt={alt} src="/design-samples/jeju.png" fill sizes="(min-width: 768px) 50vw, 100vw" />
      </span>
    </span>
  );
}
