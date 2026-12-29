import { isValidElement } from "react";
import { ChevronRight, LifeBuoy, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { __ } from "@/utils/i18n";

/**
 * Collapsible settings rail that lives INSIDE the settings card, beside the
 * field column — the same two-box (rail header + content toolbar) structure
 * the rest of the ThemeAtelier admin suite uses.
 *
 * A rail node is `{ id, title, icon }` where `icon` may be a component
 * reference (lucide) or an already-rendered element. Group nodes
 * (`type: "group"` + `children`) are supported for future nesting; the current
 * sections are all flat items.
 */

const LABEL_STYLE = (collapsed) => ({
  maxWidth: collapsed ? 0 : 160,
  opacity: collapsed ? 0 : 1,
  overflow: "hidden",
  whiteSpace: "nowrap",
  transition: "max-width 300ms cubic-bezier(0.2,0,0,1), opacity 200ms ease",
});

/** Render a node's icon, accepting either a component or an element. */
function NodeIcon({ icon, fallbackChar }) {
  if (isValidElement(icon)) {
    return <span className="flex size-4 shrink-0 items-center justify-center">{icon}</span>;
  }
  if (icon) {
    const Icon = icon;
    return <Icon className="size-4 shrink-0" />;
  }
  if (fallbackChar) {
    return <span className="size-4 shrink-0 text-xs font-bold">{fallbackChar}</span>;
  }
  return null;
}

function NavItem({ icon, label, active, onClick, collapsed, nested }) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex w-full cursor-pointer items-center overflow-hidden text-left transition-colors duration-150",
        // A nested child draws its own left border; together the children form
        // the rail, and the border's colour IS the state.
        nested && !collapsed
          ? "ml-3 gap-2.5 border-l-2 py-1.5 pl-3 pr-4"
          : collapsed
            ? "justify-center gap-3 px-0 py-3"
            : "gap-3 px-4 py-3",
        nested && !collapsed
          ? active
            ? "border-primary font-medium text-foreground"
            : "border-border text-muted-foreground hover:border-gray-400 hover:text-foreground"
          : active
            ? "bg-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      {!nested && <NodeIcon icon={icon} />}
      <span className="text-sm" style={LABEL_STYLE(collapsed)}>
        {label}
      </span>
    </button>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>{btn}</TooltipTrigger>
      {collapsed && <TooltipContent side="right">{label}</TooltipContent>}
    </Tooltip>
  );
}

function NavGroup({ icon, label, open, onToggle, collapsed, hasActive, children }) {
  return (
    <div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className={cn(
              "flex w-full cursor-pointer items-center overflow-hidden text-left text-sm transition-colors duration-150",
              collapsed ? "justify-center px-3 py-3" : "gap-3 px-4 py-3",
              hasActive || open
                ? "bg-accent font-medium text-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <NodeIcon icon={icon} fallbackChar={label.charAt(0)} />
            <span className="flex-1 text-sm" style={LABEL_STYLE(collapsed)}>
              {label}
            </span>
            <ChevronRight
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground/50 transition-transform duration-300",
                open && "rotate-90",
              )}
              style={{
                opacity: collapsed ? 0 : 1,
                transition: "opacity 200ms ease, transform 300ms ease",
              }}
            />
          </button>
        </TooltipTrigger>
        {collapsed && <TooltipContent side="right">{label}</TooltipContent>}
      </Tooltip>
      {open && !collapsed && <div className="flex flex-col">{children}</div>}
    </div>
  );
}

/** The rail's footer row: a link out to the Help screen. Pinned below the
 *  section list — getting help is not one of the things being configured, so
 *  it does not scroll with them. */
function HelpRow({ collapsed, onNavigate }) {
  const { pathname } = useLocation();
  const active = pathname === "/help";

  return (
    <div className="shrink-0 border-t">
      <Link
        to="/help"
        onClick={() => onNavigate?.()}
        title={collapsed ? __("Get Help") : undefined}
        className={cn(
          "flex w-full items-center text-sm no-underline transition-colors",
          collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-4 py-2.5",
          active
            ? "bg-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )}
      >
        <LifeBuoy className="size-4 shrink-0" aria-hidden="true" />
        {!collapsed && <span>{__("Get Help")}</span>}
      </Link>
    </div>
  );
}

/** The rail body (header toggle + nav nodes), shared by desktop + mobile. */
function RailBody({
  title,
  hideHeader,
  rail,
  active,
  onSelect,
  collapsed,
  onToggleCollapsed,
  expandedGroups,
  onToggleGroup,
  mobile,
  onAfterSelect,
  showHelp,
}) {
  const select = (id) => {
    onSelect(id);
    onAfterSelect?.();
  };

  const toggleBtnClass =
    "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {!hideHeader && (
        <div
          className={cn(
            "flex min-h-15.25 shrink-0 items-center justify-between gap-2 border-b px-4 py-2",
            collapsed && !mobile && "justify-center",
          )}
        >
          {collapsed && !mobile ? (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={__("Expand sidebar")}
              title={__("Expand sidebar")}
              className={toggleBtnClass}
            >
              <PanelLeftOpen className="size-4.5" />
            </button>
          ) : (
            <>
              {title && (
                <h2 className="m-0 min-w-0 truncate text-base font-semibold text-foreground">
                  {title}
                </h2>
              )}
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label={__("Collapse sidebar")}
                title={__("Collapse sidebar")}
                className={toggleBtnClass}
              >
                <PanelLeftClose className="size-4.5" />
              </button>
            </>
          )}
        </div>
      )}
      <div className="mcs-rail-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden pb-4">
        {rail.map((node) =>
          node.type === "group" ? (
            <NavGroup
              key={node.id}
              icon={node.icon}
              label={node.title}
              open={!!expandedGroups?.has?.(node.id)}
              onToggle={() => onToggleGroup?.(node.id)}
              collapsed={mobile ? false : collapsed}
              hasActive={node.children?.some((c) => c.id === active)}
            >
              {node.children?.map((child) => (
                <NavItem
                  key={child.id}
                  label={child.title}
                  active={active === child.id}
                  onClick={() => select(child.id)}
                  nested
                />
              ))}
            </NavGroup>
          ) : (
            <NavItem
              key={node.id}
              icon={node.icon}
              label={node.title}
              active={active === node.id}
              onClick={() => select(node.id)}
              collapsed={mobile ? false : collapsed}
            />
          ),
        )}
      </div>

      {showHelp && <HelpRow collapsed={mobile ? false : collapsed} onNavigate={onAfterSelect} />}
    </div>
  );
}

const RAIL_EXPANDED = 230;
const RAIL_COLLAPSED = 64;

export default function SectionSidebar({
  title,
  sticky = false,
  hideHeader,
  rail,
  active,
  onSelect,
  collapsed,
  onToggleCollapsed,
  expandedGroups,
  onToggleGroup,
  mobileOpen,
  setMobileOpen,
  showHelp = false,
}) {
  return (
    <TooltipProvider>
      {/* ── Mobile backdrop — fades smoothly ─────── */}
      <div
        className="absolute inset-0 z-20 md:hidden"
        onClick={() => setMobileOpen(false)}
        style={{
          background: "rgba(0,0,0,0.3)",
          opacity: mobileOpen ? 1 : 0,
          pointerEvents: mobileOpen ? "auto" : "none",
          transition: "opacity 250ms ease",
        }}
      />

      {/* ── Desktop sidebar — width collapses ─────── */}
      <nav
        className={cn(
          "hidden shrink-0 border-r bg-card md:block",
          // Opt-in: pins the rail to exactly one viewport below the admin bar +
          // app header, so its header and the toolbar beside it stay level
          // while only the fields scroll.
          sticky && "mcs-rail-sticky",
        )}
        style={{
          width: collapsed ? RAIL_COLLAPSED : RAIL_EXPANDED,
          transition: "width 300ms cubic-bezier(0.2,0,0,1)",
          overflow: "hidden",
        }}
      >
        <RailBody
          title={title}
          hideHeader={hideHeader}
          rail={rail}
          active={active}
          onSelect={onSelect}
          collapsed={collapsed}
          onToggleCollapsed={onToggleCollapsed}
          expandedGroups={expandedGroups}
          onToggleGroup={onToggleGroup}
          showHelp={showHelp}
        />
      </nav>

      {/* ── Mobile sidebar — slides in/out ─────────── */}
      <nav
        className="absolute inset-y-0 left-0 z-30 w-60 border-r bg-card md:hidden"
        style={{
          transform: mobileOpen ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 300ms cubic-bezier(0.2,0,0,1)",
          willChange: "transform",
        }}
      >
        <RailBody
          title={title}
          hideHeader={hideHeader}
          rail={rail}
          active={active}
          onSelect={onSelect}
          collapsed={false}
          onToggleCollapsed={() => setMobileOpen(false)}
          expandedGroups={expandedGroups}
          onToggleGroup={onToggleGroup}
          showHelp={showHelp}
          mobile
          onAfterSelect={() => setMobileOpen(false)}
        />
      </nav>
    </TooltipProvider>
  );
}
