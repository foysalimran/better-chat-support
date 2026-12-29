import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { __ } from "../../utils/i18n";
import ButtonSetField from "./ButtonSetField";
import MultiSelectField from "./MultiSelectField";

/* ── Visibility accordion row ─────────────────────────────────────── */
export default function VisibilityRule({ label, isChecked, targetKey, allKey, listKey, listItems, value, onChange }) {
  const [open, setOpen] = useState(false);
  if (!isChecked) return null;
  const g   = (k, d = "") => value[k] ?? d;
  const set = (k, v) => onChange({ ...value, [k]: v });
  const isAll = g(allKey) === true || g(allKey) === "true";

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2 bg-muted/60 px-3 py-2.5 text-left transition-colors hover:bg-muted"
      >
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
        <span className="text-sm font-medium text-foreground">{label}</span>
      </button>
      {open && (
        <div className="space-y-4 border-t border-border px-4 pt-4 pb-5">
          <ButtonSetField value={g(targetKey, "include")} onChange={(v) => set(targetKey, v)}
            options={{ include: __("Include (show on selected)"), exclude: __("Exclude (hide on selected)") }} />
          <label className="flex cursor-pointer select-none items-center gap-2.5">
            <Checkbox checked={isAll} onCheckedChange={(c) => set(allKey, c === true)} />
            <span className="text-sm text-muted-foreground">{__("Apply to all")} <span className="font-medium text-foreground">{label}</span></span>
          </label>
          {!isAll && (
            <MultiSelectField value={g(listKey, [])} onChange={(v) => set(listKey, v)}
              items={listItems} placeholder={`${__("Choose")} ${label}…`} emptyMessage={`${__("No")} ${label} ${__("found.")}`} />
          )}
        </div>
      )}
    </div>
  );
}

