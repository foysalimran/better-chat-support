import { Crown } from "lucide-react";

import { cn } from "@/lib/utils";
import { __ } from "@/utils/i18n";

/**
 * Small "PRO" chip marking a locked, Pro-only option in the free admin — the
 * same gold crown chip the Chat Help free plugin uses, so the locked options
 * read alike across the ThemeAtelier free plugins. Gold rather than grey: on a
 * dimmed row a grey chip read as more disabled text instead of "available in
 * Pro". `floating` pins it to a tile's top-right corner.
 */
export default function ProBadge({ className, floating = false }) {
  return (
    <span
      aria-label={__("Available in Pro")}
      title={__("Available in Pro")}
      className={cn(
        "inline-flex select-none items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-amber-700 ring-1 ring-inset ring-amber-300/70",
        "dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30",
        floating && "absolute right-1 top-1 z-10",
        className,
      )}
    >
      <Crown className="size-2.5" fill="currentColor" aria-hidden="true" />
      {__("Pro")}
    </span>
  );
}
