import { Checkbox } from "@/components/ui/checkbox";
import { __ } from "../../utils/i18n";
import { IS_PRO } from "@/lib/pro";
import ProBadge from "../ProBadge";

/**
 * Multi-checkbox group, laid out in a responsive two-column grid.
 * options: { value: label } OR { value: { label, pro? } }
 *   An option given as { label, pro: true } is a Pro-only item (Free version):
 *   shown unchecked, disabled and PRO-badged, and never toggled.
 * value: array of checked keys OR object { key: true/false }
 */
export default function CheckboxGroupField({ value = [], onChange, options = {} }) {
  // Normalise to array
  const checked = Array.isArray(value)
    ? value
    : Object.entries(value).filter(([, v]) => v).map(([k]) => k);

  const toggle = (key) => {
    const next = checked.includes(key)
      ? checked.filter((k) => k !== key)
      : [...checked, key];
    onChange(next);
  };

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
      {Object.entries(options).map(([key, raw]) => {
        const isObj = raw && typeof raw === "object";
        const label = isObj ? raw.label : raw;

        if (isObj && raw.pro && !IS_PRO) {
          return (
            <span
              key={key}
              title={__("Available in Pro")}
              className="flex cursor-not-allowed select-none items-center gap-2 text-sm text-muted-foreground"
            >
              <Checkbox checked={false} disabled aria-label={label} />
              {label}
              <ProBadge />
            </span>
          );
        }

        return (
          <label key={key} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <Checkbox checked={checked.includes(key)} onCheckedChange={() => toggle(key)} />
            {label}
          </label>
        );
      })}
    </div>
  );
}
