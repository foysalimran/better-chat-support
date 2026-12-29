import { Input } from "@/components/ui/input";
import ColorField from "./ColorField";
import SelectField from "./SelectField";

const BORDER_STYLES = ["solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset", "none"];

/**
 * Border field: width, style, color, hover_color, border_radius
 * value: { all, style, color, hover_color, border_radius }
 */
export default function BorderField({
  value = {},
  onChange,
  showHoverColor = true,
  showBorderRadius = true,
}) {
  const val = {
    all: "0",
    style: "solid",
    color: "",
    hover_color: "",
    border_radius: "50",
    ...value,
  };
  const upd = (key, v) => onChange({ ...val, [key]: v });

  return (
    <div className="flex flex-wrap gap-4 items-end">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Width (px)</label>
        <Input
          type="number"
          min={0}
          max={20}
          value={val.all ?? ""}
          onChange={(e) => upd("all", e.target.value)}
          className="h-8 w-20 px-2 text-center"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Style</label>
        <SelectField
          value={val.style}
          onChange={(v) => upd("style", v)}
          options={BORDER_STYLES}
          triggerClassName="w-28 capitalize"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">Color</label>
        <ColorField value={val.color} onChange={(c) => upd("color", c)} />
      </div>

      {showHoverColor && (
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Hover Color</label>
          <ColorField value={val.hover_color} onChange={(c) => upd("hover_color", c)} />
        </div>
      )}

      {showBorderRadius && (
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Radius (px)</label>
          <Input
            type="number"
            min={0}
            max={999}
            value={val.border_radius ?? ""}
            onChange={(e) => upd("border_radius", e.target.value)}
            className="h-8 w-20 px-2 text-center"
          />
        </div>
      )}
    </div>
  );
}
