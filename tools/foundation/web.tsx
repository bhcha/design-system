import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import "../catalog/preview.css";

const root = createRoot(document.getElementById("root")!);

type Selection = {
  id: string;
  component: "checkbox/Checkbox" | "switch/Switch";
  props: { checked?: boolean; defaultChecked?: boolean; disabled?: boolean; readOnly?: boolean;
    indeterminate?: boolean; size?: "default" | "sm" };
  name: string;
  mode: "internal" | "fixed" | "accept" | "cancel";
};

// 변경 요청은 항상 기록하고, 부모가 수락하는 장면에서만 제어값을 갱신한다.
function SelectionExample({ scene, calls }: { scene: Selection; calls: boolean[] }) {
  const { props, mode, component, name } = scene;
  const [value, setValue] = useState(props.checked);
  function onCheckedChange(next: boolean, details: { cancel: () => void }) {
    calls.push(next);
    if (mode === "accept") setValue(next);
    if (mode === "cancel") details.cancel();
  }
  const input = { ...props, ...(mode === "accept" && { checked: value }), onCheckedChange, "aria-label": name };
  return (
    <div className="flex items-center gap-2 text-sm">
      {component === "checkbox/Checkbox" ? <Checkbox {...input} /> : <Switch {...input} />}
      <span aria-hidden="true">{name}</span>
    </div>
  );
}

// 장면마다 새로 마운트해 직전 장면의 포커스와 색 전환을 물려받지 않는다.
Object.assign(window, {
  showButton(id: string, props: ButtonProps) {
    let activations = 0;
    flushSync(() => root.render(<Button key={id} {...props} onClick={() => { activations += 1 }} />));
    Object.assign(window, { activations: () => activations });
  },
  showSelection(scene: Selection) {
    const calls: boolean[] = [];
    flushSync(() => root.render(<SelectionExample key={scene.id} scene={scene} calls={calls} />));
    Object.assign(window, { selectionCalls: () => [...calls] });
  },
});
