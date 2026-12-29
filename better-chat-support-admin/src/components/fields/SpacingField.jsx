import { Input } from "@/components/ui/input";
import { __ } from "../../utils/i18n";
import SelectField from "./SelectField";

const UNITS = ["px", "em", "rem", "%"];

/**
 * Spacing (margin/padding) field.
 * value: { top, right, bottom, left, unit }
 * show: which sides to show (defaults all true)
 */
export default function SpacingField({
  value = {},
  onChange,
  top = true,
  right = true,
  bottom = true,
  left = true,
}) {
  const val = { top: "", right: "", bottom: "", left: "", unit: "px", ...value };
  const update = (key, v) => onChange({ ...val, [key]: v });
  const sides = [
    { key: "top", label: __("Top"), show: top },
    { key: "right", label: __("Right"), show: right },
    { key: "bottom", label: __("Bottom"), show: bottom },
    { key: "left", label: __("Left"), show: left },
  ].filter((s) => s.show);

  return (
    <div className="flex flex-wrap items-end gap-3">
      {sides.map(({ key, label }) => (
        <div key={key} className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">{label}</label>
          <Input
            type="number"
            value={val[key] ?? ""}
            onChange={(e) => update(key, e.target.value)}
            className="h-8 w-20 px-2 text-center"
          />
        </div>
      ))}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">{__("Unit")}</label>
        <SelectField
          value={val.unit}
          onChange={(v) => update("unit", v)}
          options={UNITS}
          triggerClassName="w-24"
        />
      </div>
    </div>
  );
}
