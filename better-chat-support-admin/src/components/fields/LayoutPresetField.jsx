import { useState } from "react";
import { Check, ExternalLink } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { __ } from "../../utils/i18n";
import { IS_PRO } from "@/lib/pro";
import ProBadge from "../ProBadge";

/**
 * One preset tile: the artwork sits directly on a bordered card with the name
 * beneath it, and a check badge overhangs the corner when selected — the
 * selectable-card convention Chat Help's layout picker uses.
 */
function PresetOption({ optKey, opt, selected, onChange, locked = false }) {
  // Keep the demo icon visible while its tooltip is open, even though the
  // tooltip panel is portaled outside this tile's hover group.
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const label = opt.text ?? optKey;

  return (
    <div
      className={cn(
        "group relative flex flex-col rounded-xl border-2 bg-card p-1.5 transition-colors",
        locked ? "border-border" : selected ? "border-primary" : "border-border hover:border-ring",
      )}
    >
      <button
        type="button"
        disabled={locked}
        onClick={locked ? undefined : () => onChange(optKey)}
        aria-pressed={!locked && selected}
        title={locked ? __("Available in Pro") : label}
        // The fade is on the artwork alone, not the whole card, so the label
        // and the PRO chip stay readable.
        className={cn("block w-full", locked ? "cursor-not-allowed opacity-55" : "cursor-pointer")}
      >
        {opt.image && (
          <img
            src={opt.image}
            alt=""
            className="mx-auto block max-h-16 w-full rounded-md object-contain"
            onError={(e) => {
              e.currentTarget.style.visibility = "hidden";
            }}
          />
        )}
      </button>

      {/* Name + live-demo link. The link stays OUTSIDE the button above (an <a>
          cannot nest in a <button>) and beside the label rather than over the
          artwork, where it would cover the very preview it links to. */}
      <div className="mt-1.5 flex items-start justify-center gap-1 text-center">
        <button
          type="button"
          disabled={locked}
          onClick={locked ? undefined : () => onChange(optKey)}
          className={cn(
            "break-words text-[11px] font-medium leading-snug transition-colors",
            locked
              ? "cursor-not-allowed text-muted-foreground"
              : "cursor-pointer text-foreground hover:text-foreground/70",
          )}
        >
          {label}
        </button>
        {!locked && opt.demoUrl && (
          <Tooltip onOpenChange={setTooltipOpen}>
            <TooltipTrigger asChild>
              <a
                href={opt.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                aria-label={__("Demo")}
                className={cn(
                  "mt-0.5 inline-flex shrink-0 text-muted-foreground transition-opacity hover:text-foreground",
                  selected || tooltipOpen
                    ? "opacity-100"
                    : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
                )}
              >
                <ExternalLink className="size-3.5" />
              </a>
            </TooltipTrigger>
            <TooltipContent side="bottom">{__("Demo")}</TooltipContent>
          </Tooltip>
        )}
      </div>

      {locked && <ProBadge floating />}

      {!locked && selected && (
        // `ring-card` halos the badge so it floats above the tile corner
        // instead of merging into the border it overlaps.
        <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
          <Check className="size-3" />
        </span>
      )}
    </div>
  );
}

/**
 * Image-based preset selector (chat layout, button style, theme style).
 * An even auto-fill grid, so every tile is the same width and rows stay
 * aligned however many presets a field declares.
 *
 * options shape: { value: { image, text, demoUrl?, pro? } }
 * A `pro: true` option is a locked Pro-only preset (Free version): dimmed,
 * PRO-badged, never selectable.
 */
export default function LayoutPresetField({ value, onChange, options = {} }) {
  return (
    <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(120px,1fr))]">
      {Object.entries(options).map(([k, opt]) => (
        <PresetOption
          key={k}
          optKey={k}
          opt={opt}
          selected={String(value) === String(k)}
          onChange={onChange}
          locked={!!opt.pro && !IS_PRO}
        />
      ))}
    </div>
  );
}
