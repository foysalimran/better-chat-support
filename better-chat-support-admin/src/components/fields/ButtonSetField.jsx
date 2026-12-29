import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import ProBadge from "../ProBadge";
import { __ } from "../../utils/i18n";
import { IS_PRO } from "@/lib/pro";

/** Normalise the accepted option shapes to [{ value, label, icon }]. */
function toEntries(options) {
  return Array.isArray(options)
    ? options.map((o) => ({ value: o.value, label: o.label, icon: o.icon, pro: !!o.pro && !IS_PRO }))
    : Object.entries(options).map(([k, v]) => ({ value: k, label: v }));
}

/**
 * Corner-position choices (`bottom_right`, `middle_left`, …) as mini-screen
 * tiles with a dot at the chosen corner — they read faster than the words,
 * and are translation-proof.
 */
function PositionTiles({ value, onChange, entries }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {entries.map(({ value: k, label }) => {
        const selected = String(value) === String(k);
        const key = String(k);
        const isRight = key.includes("right");
        const vertical = key.includes("top") ? "top" : key.includes("middle") ? "middle" : "bottom";
        return (
          <button
            key={k}
            type="button"
            onClick={() => onChange(k)}
            aria-pressed={selected}
            className={cn(
              "relative flex w-28 cursor-pointer flex-col items-center gap-2 rounded-xl border-2 bg-card px-3 py-2.5 text-center transition-colors",
              selected ? "border-primary" : "border-border hover:border-ring",
            )}
          >
            <div className="relative aspect-[4/3] w-full max-w-16 rounded-lg bg-muted">
              <span
                className={cn(
                  "absolute size-2 rounded-full transition-colors",
                  vertical === "top"
                    ? "top-1.5"
                    : vertical === "bottom"
                      ? "bottom-1.5"
                      : "top-1/2 -translate-y-1/2",
                  isRight ? "right-1.5" : "left-1.5",
                  selected ? "bg-foreground" : "bg-muted-foreground/50",
                )}
              />
            </div>
            <span
              className={cn(
                "w-full truncate text-xs font-medium",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {__(label)}
            </span>
            {selected && (
              <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                <Check className="size-3" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Single-choice button group.
 * options:
 *   { value: label }                       — text segments
 *   [{ value, label }]                     — text segments
 *   [{ value, label, icon }]               — icon-glyph segments; `icon` is a
 *                                            font class, `label` the tooltip
 *   [{ value, label, pro: true }]          — a Pro-only option (Free version):
 *                                            shown for discoverability but
 *                                            disabled, dimmed and PRO-badged
 * variant: "segmented" (default) | "position" (corner-position tiles)
 *
 * Segmented: one soft rounded track holding pill segments, the active one
 * filled solid — the button_set Chat Help, Domain For Sale and Darkify
 * render. Enclosing the options in a single track is what says "pick exactly
 * one of these", where separate bordered buttons read as independent actions.
 */
export default function ButtonSetField({ value, onChange, options = {}, variant = "segmented" }) {
  const entries = toEntries(options);

  if (variant === "position") {
    return <PositionTiles value={value} onChange={onChange} entries={entries} />;
  }

  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-muted p-1">
      {entries.map(({ value: k, label, icon, pro }) => {
        // A locked option can never read as selected, even if a Pro value is
        // still stored from a previous Pro install.
        const active = !pro && String(value) === String(k);
        return (
          <button
            key={k}
            type="button"
            onClick={pro ? undefined : () => onChange(k)}
            disabled={pro}
            title={pro ? __("Available in Pro") : icon ? label : undefined}
            aria-label={icon ? label : undefined}
            aria-pressed={active}
            className={cn(
              "relative rounded-md text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
              icon ? "inline-flex size-8 items-center justify-center text-lg leading-none" : "px-3.5 py-1.5",
              pro
                ? "inline-flex cursor-not-allowed items-center gap-1.5 text-muted-foreground/60"
                : active
                  ? "cursor-pointer bg-primary text-primary-foreground"
                  : "cursor-pointer text-muted-foreground hover:text-foreground",
            )}
          >
            {icon ? <i className={icon} /> : label}
            {pro && <ProBadge className={icon ? "absolute -right-1 -top-1.5 px-1" : undefined} />}
          </button>
        );
      })}
    </div>
  );
}
