import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { __ } from "../../utils/i18n";

/* ── option normalisation ─────────────────────────────────────────── */
function normalise(o) {
  if (typeof o === "string") return [o, o];
  if (Array.isArray(o)) return [String(o[0]), String(o[1] ?? o[0])];
  return [String(o.value ?? ""), String(o.label ?? o.value ?? "")];
}

/**
 * Normalise a string for matching:
 *   • lowercase
 *   • underscores → spaces  (so "New York" matches "America/New_York")
 *   • forward-slashes → spaces (so "new york" matches "America/New_York")
 */
function norm(s) {
  return String(s).toLowerCase().replace(/[_/]/g, " ");
}

/**
 * Friendlier display label for timezone strings.
 * "America/New_York"  → "America / New York"
 * Keeps other option types unchanged (they don't have underscores).
 */
function friendlyLabel(raw) {
  // Only transform strings that look like timezone identifiers (contain /)
  if (!String(raw).includes("/")) return raw;
  return raw.replace(/_/g, " ");
}

/**
 * Single-select combobox built on Popover + a searchable list.
 *
 * Deliberately NOT a native `<select>` and NOT Radix's `Select`: both take the
 * page's scroll hostage while open. A native select's popup blocks scrolling
 * outright, and Radix `Select` wraps its content in `react-remove-scroll`
 * (unconditionally — it has no `modal` escape hatch), so the settings panel
 * freezes behind an open dropdown. Radix `Popover` is non-modal by default, so
 * the panel keeps scrolling normally while the list is open.
 *
 * Popper positioning handles the rest for free: the list flips above/below
 * depending on available space, shifts to stay in the viewport, and is capped
 * (`max-h-60` + `overflow-y-auto`) so a long option list scrolls internally
 * instead of running off-screen.
 *
 * The public contract is unchanged — `options` still accepts an array (of
 * strings, `[value, label]` pairs or `{value,label}` objects) or a
 * `{ value: label }` object, and `onChange` still receives the raw key string.
 */
export default function SelectField({
  value = "",
  onChange,
  options = [],
  placeholder = __("Select…"),
  searchable = false,
  // Width/appearance override for the trigger. The default suits a full field
  // row; inline uses (a border style, a unit) pass something narrower.
  triggerClassName = "w-full max-w-lg",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  /* Build normalised entries ─ [key, rawLabel] */
  const entries = Array.isArray(options)
    ? options.map(normalise)
    : Object.entries(options).map(([k, v]) => [k, String(v)]);

  /* Filter using normalised matching so "New York" matches "America/New_York" */
  const q = norm(query.trim());
  const filtered = q
    ? entries.filter(([k, v]) => norm(k).includes(q) || norm(v).includes(q))
    : entries;

  const cur = String(value ?? "");
  const selected = entries.find(([k]) => String(k) === cur);
  const selectedLabel = selected ? friendlyLabel(selected[1]) : "";

  const choose = (k) => {
    onChange(k);
    setOpen(false);
    setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "border-input flex h-9 items-center justify-between gap-2 rounded border bg-transparent px-3 py-1 text-sm transition-[color,box-shadow] outline-none cursor-pointer",
            "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
            triggerClassName,
          )}
        >
          <span
            className={cn(
              "flex-1 truncate text-left",
              !selectedLabel && "text-muted-foreground",
            )}
          >
            {selectedLabel || placeholder}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 opacity-50 transition-transform duration-150",
              open && "rotate-180",
            )}
          />
        </button>
      </PopoverTrigger>
      {/* Matches the trigger's width, but never narrower than 8rem so an
          inline control (a unit, a border style) still gets a readable menu. */}
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] min-w-[8rem] p-0"
        align="start"
      >
        {searchable && (
          <div className="border-b p-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={__("Search…")}
              className="h-8"
            />
          </div>
        )}
        {searchable && query.trim() && (
          <div className="px-3 pt-1.5 text-[11px] text-muted-foreground">
            {filtered.length}{" "}
            {filtered.length !== 1 ? __("results") : __("result")}
          </div>
        )}
        <div className="max-h-60 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              {__("No results found.")}
            </p>
          ) : (
            filtered.map(([k, rawV]) => {
              const isSel = String(k) === cur;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => choose(k)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground",
                    isSel && "bg-accent/60",
                  )}
                >
                  <Check
                    className={cn(
                      "size-4 shrink-0",
                      isSel ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span className="flex-1 truncate">{friendlyLabel(rawV)}</span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
