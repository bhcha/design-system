import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Button, type ButtonProps } from "@/components/ui/button";
import "../catalog/preview.css";

const root = createRoot(document.getElementById("root")!);

// 장면마다 새로 마운트해 직전 장면의 포커스와 색 전환을 물려받지 않는다.
Object.assign(window, {
  showButton(id: string, props: ButtonProps) {
    let activations = 0;
    flushSync(() => root.render(<Button key={id} {...props} onClick={() => { activations += 1 }} />));
    Object.assign(window, { activations: () => activations });
  },
});
