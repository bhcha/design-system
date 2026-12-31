import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Example } from "./types";
import "./suite.css";

export function mount(groups: Record<string, Example>[]) {
  const host = document.getElementById("root")!;
  host.classList.add("items-start", "min-h-screen");
  const root = createRoot(host);
  const examples = new Map<string, Example>();
  for (const group of groups) {
    for (const [item, example] of Object.entries(group)) {
      if (examples.has(item)) throw new Error("중복 표본 " + item);
      examples.set(item, example);
    }
  }
  document.addEventListener("click", (e) => {
    const link = e.target instanceof Element && e.target.closest("a");
    if (link && !(link.hash && document.getElementById(link.hash.slice(1)))) e.preventDefault();
  });
  Object.assign(window, {
    specs: Array.from(examples, ([item, example]) => {
      const { render, ...spec } = example;
      if (!render) throw new Error("렌더 함수 누락 " + item);
      return { item, ...spec };
    }),
    showExample(id: string, item: string) {
      const Component = examples.get(item)!.render;
      flushSync(() => root.render(null));
      flushSync(() => root.render(<Component key={id} />));
    },
  });
}
