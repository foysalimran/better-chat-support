import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { __ } from "../../utils/i18n";

/** The stored-value contract, unchanged from the Codestar switcher: `true`,
 *  `"true"` and `1` are on; everything else (including unset) is off. */
const isOn = (value) => value === true || value === "true" || value === 1;

/**
 * On/off switcher: the state word beside a shadcn switch — the toggle Chat
 * Help and the rest of the suite use. Inside a <FormField> the row pins it to
 * the right and makes the whole row clickable.
 *
 * value    – boolean | "true" | 1 (anything else reads as off)
 * onChange – (newBool) => void
 * labelOn  – state word when on  (default "Enabled")
 * labelOff – state word when off (default "Disabled")
 */
export default function SwitcherField({
  value,
  onChange,
  labelOn = "Enabled",
  labelOff = "Disabled",
}) {
  const checked = isOn(value);
  const label = __(checked ? labelOn : labelOff);

  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={cn(
          "text-sm font-medium",
          checked ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
      <Switch checked={checked} onCheckedChange={(c) => onChange(c)} aria-label={label} />
    </span>
  );
}

SwitcherField.isOn = isOn;
