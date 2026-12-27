import { buildRegistry } from "./generate.mjs";

// 설치 묶음과 빌드·검사의 입력은 항상 같다. 별도의 컴포넌트 허용 목록을 두지 않는다.
const bundle = buildRegistry().items.find((item) => item.name === "all-static");
export const STATIC_TARGETS = bundle.registryDependencies.map((url) =>
  url.split("/").pop().replace(/\.json$/, ""),
);
