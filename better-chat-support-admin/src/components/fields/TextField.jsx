import { Input } from "@/components/ui/input";

export default function TextField({ value = "", onChange, placeholder = "", type = "text" }) {
  return (
    <Input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="max-w-xl"
    />
  );
}
