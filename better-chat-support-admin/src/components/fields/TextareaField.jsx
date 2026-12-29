import { Textarea } from "@/components/ui/textarea";

export default function TextareaField({ value = "", onChange, placeholder = "", rows = 4 }) {
  return (
    <Textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="max-w-xl resize-y"
    />
  );
}
