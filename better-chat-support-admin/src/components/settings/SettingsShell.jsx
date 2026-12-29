import { useState } from "react";
import { Check, EllipsisVertical, Menu, RotateCcw, Save } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import SectionSidebar from "@/components/settings/SectionSidebar";
import { useResponsiveCollapse } from "@/hooks/useResponsiveCollapse";
import { __ } from "@/utils/i18n";

/**
 * The settings screen shell shared by Floating Chat and Settings — the Chat
 * Help arrangement:
 *
 *   ┌ rail header ┬ toolbar (section title · extra · Save ⋮) ┐  ← both sticky
 *   │ section     │                                            │
 *   │ rail        │   grey ground with centred field cards     │
 *   │ Get Help    │                                            │
 *   └─────────────┴────────────────────────────────────────────┘
 *
 * One card holds BOTH the rail and the content column, flush against the WP
 * admin chrome, so the rail's header sits level with the toolbar. The page
 * (not the card) scrolls; the rail and toolbar stay put by sticking to the
 * viewport (see `.mcs-rail-sticky` / `.mcs-below-header` in index.css).
 *
 * `children` is the content under the toolbar; wrap plain field lists in
 * <SettingsBody> for the centred, capped column.
 */
export default function SettingsShell({
  title,
  storageKey,
  rail,
  active,
  onSelect,
  sectionTitle,
  toolbar,
  children,
}) {
  const [collapsed, toggleCollapsed] = useResponsiveCollapse(storageKey);
  const [mobileOpen, setMobileOpen] = useState(false);
  // The rail is only meaningful with more than one section.
  const showRail = rail.length > 1;

  return (
    // `overflow-clip`, not `-hidden`: both clip the card, but hidden makes it a
    // scroll container, which would anchor the sticky rail/toolbar to the card
    // instead of the viewport. `rounded-none`: with no page padding around it,
    // rounding would read as a stray curve against the admin chrome.
    <Card className="relative gap-0 overflow-clip rounded-none border-0 p-0">
      {/* The grey ground lives on the ROW, not the content column: `items-start`
          lets the column be only as tall as its fields, so a short section
          would otherwise end its grey mid-page with a white band under it. */}
      <div className="mcs-settings-row flex items-start bg-muted dark:bg-background">
        {showRail && (
          <SectionSidebar
            title={title}
            rail={rail}
            active={active}
            onSelect={onSelect}
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
            mobileOpen={mobileOpen}
            setMobileOpen={setMobileOpen}
            sticky
            showHelp
          />
        )}

        <div className="min-w-0 flex-1">
          {/* Section toolbar — the active section's name (the page's own name
              lives in the rail header, never duplicated here), paired with the
              rail header's 61px height. */}
          <div className="mcs-below-header flex min-h-15.25 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-2">
            <div className="flex items-center gap-2">
              {showRail && (
                <button
                  type="button"
                  onClick={() => setMobileOpen((o) => !o)}
                  aria-expanded={mobileOpen}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent md:hidden"
                  aria-label={mobileOpen ? __("Close sections") : __("Open sections")}
                >
                  <Menu className="size-4" />
                  {__("Menu")}
                </button>
              )}
              <h2 className="m-0 truncate text-sm font-semibold text-foreground 2xl:text-base">
                {showRail ? sectionTitle : title}
              </h2>
            </div>
            {toolbar && <div className="flex items-center gap-2">{toolbar}</div>}
          </div>

          {/* `pt-5` is the gap between the sticky toolbar and the first card. */}
          <div className="pt-5">{children}</div>
        </div>
      </div>
    </Card>
  );
}

/** Centred, capped body: the fields read as one comfortable column instead of
 *  stretching the full width of the screen. */
export function SettingsBody({ children }) {
  return <div className="mx-auto w-full max-w-200 px-5 pb-10">{children}</div>;
}

/**
 * Save + a kebab holding the section reset. Reset collapses into the kebab: it
 * is a rare, destructive action, and giving it equal weight beside Save made
 * the toolbar read as two competing primary buttons.
 */
export function SettingsActions({ onSave, onReset, saving, saved, dirty }) {
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        onClick={onSave}
        disabled={saving || (!dirty && !saved)}
        className="min-w-[100px] justify-center text-xs xl:min-w-[110px] xl:text-sm"
      >
        {saved ? <Check /> : <Save />}
        {saving ? __("Saving…") : saved ? __("Saved") : __("Save")}
      </Button>
      {onReset && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={saving}
              aria-label={__("More actions")}
            >
              <EllipsisVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem variant="destructive" onSelect={onReset}>
              <RotateCcw />
              {__("Reset this section")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

/** The shell as a placeholder — rail, toolbar and field cards on the grey
 *  ground — so the swap to loaded content causes no layout shift. */
export function SettingsSkeleton({ railItems = 6 }) {
  return (
    <Card
      className="gap-0 overflow-clip rounded-none border-0 p-0"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="grid md:min-h-[calc(100vh-var(--mcs-chrome,96px))] md:grid-cols-[230px_1fr]">
        <div className="border-b bg-card p-3 md:border-b-0 md:border-r">
          {Array.from({ length: railItems }).map((_, i) => (
            <div key={i} className="flex items-center gap-2 px-3 py-2.5">
              <Skeleton className="size-4 rounded" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col">
          <div className="flex min-h-15.25 items-center justify-between gap-3 border-b bg-card px-4 py-2">
            <Skeleton className="h-4 w-32" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-28 rounded-md" />
              <Skeleton className="size-9 rounded-md" />
            </div>
          </div>
          <div className="bg-muted px-5 pt-5 pb-10 dark:bg-background">
            <div className="mx-auto flex w-full max-w-200 flex-col gap-5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="flex flex-col gap-2 rounded-xl border border-border bg-card px-5 py-5"
                >
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-64" />
                  <Skeleton className="mt-1 h-9 w-full max-w-md rounded-md" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
