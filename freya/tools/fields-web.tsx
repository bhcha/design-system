import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import "../../tools/catalog/preview.css";

type Props = {
  value?: string;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
};
type Field =
  | { component: "input"; props: Props }
  | { component: "select"; props: Props & {
      options: { label: string; value: string; disabled?: boolean }[];
      size?: "default" | "sm" | "md" | "lg";
    } };

const root = createRoot(document.getElementById("root")!);

function Example({ field, log }: { field: Field; log: (event: string) => void }) {
  const { value, placeholder, disabled, invalid } = field.props;
  if (field.component === "input") {
    return (
      <form className="w-full" onSubmit={(event) => {
        event.preventDefault();
        log("submit:" + new FormData(event.currentTarget).get("name"));
      }}>
        <Input name="name" aria-label="이름" aria-invalid={invalid} disabled={disabled}
          defaultValue={value} placeholder={placeholder} />
      </form>
    );
  }
  const { options, size } = field.props;
  return (
    <Select items={options} defaultValue={value} disabled={disabled}
      onValueChange={(next) => log("change:" + next)}>
      <SelectTrigger aria-label="모델" aria-invalid={invalid} size={size}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

Object.assign(window, {
  showField(field: Field & { id: string }) {
    const events: string[] = [];
    const log = (event: string) => events.push(event);
    flushSync(() => root.render(<Example key={field.id} field={field} log={log} />));
    Object.assign(window, { fieldEvents: () => [...events] });
  },
});
