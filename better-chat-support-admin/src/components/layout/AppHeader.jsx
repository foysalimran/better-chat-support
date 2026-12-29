import { forwardRef, memo } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { __ } from "@/utils/i18n";
import { cn } from "@/lib/utils";
import { ModeToggle } from "../mode-toggle";

/** Flat top-level nav — Better Chat Support has no nested sections, so every
 *  entry is a plain link. Settings is not listed here: on desktop it lives in
 *  the gear button on the right, where people look for it (see MOBILE_NAV). */
const { canManageOptions = true } = window.mcsAdmin || {};

/* Agents who aren't admins (manage_bcs_chats only) see just the Inbox. */
const NAV = [
  { to: "/", end: true, label: __("Dashboard") },
  { to: "/inbox", label: __("Inbox"), agent: true },
  { to: "/live-chat", label: __("Live Chat") },
  { to: "/floating", label: "Messenger" },
  { to: "/help", label: __("Get Help") },
].filter((item) => canManageOptions || item.agent);

/** The nav as the mobile sheet lists it. A slide-in menu has no fixed corner
 *  to put the gear icon in, so Settings is folded back in ahead of Help. */
const MOBILE_NAV = canManageOptions
  ? [...NAV.slice(0, -1), { to: "/settings", label: __("Settings") }, NAV[NAV.length - 1]]
  : NAV;

/** Nav item: a pill that fills on hover and on the active route — the same
 *  item Chat Help, Domain For Sale and Darkify use, so they share one header. */
const navItemClass = (active) =>
  cn(
    "inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-transparent bg-transparent px-3 py-2.5 text-sm font-medium leading-none tracking-wide no-underline transition-colors focus:outline-none",
    active
      ? "bg-accent text-accent-foreground"
      : "text-foreground/80 hover:bg-accent hover:text-accent-foreground",
  );

/** Vertical, pill-style item used inside the mobile slide-in menu. */
const mobileItemClass = (active) =>
  cn(
    "block rounded-md px-3 py-2.5 text-sm font-medium no-underline transition-colors",
    active
      ? "bg-accent text-accent-foreground"
      : "text-muted-foreground hover:bg-accent hover:text-foreground",
  );

function isActive(pathname, to, end) {
  if (!to) return false;
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

/** The Better Chat Support mark: a white chat bubble on the blue gradient tile. */
export function BrandMark({ className = "size-8" }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("shrink-0", className)} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bcs-mark-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1A9BFF" />
          <stop offset="1" stopColor="#0057B8" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#bcs-mark-g)" />
      <path d="M20 9.5c-6.35 0-11.5 4.53-11.5 10.12 0 3.1 1.6 5.88 4.1 7.74l-.86 4.2 4.27-2.25c1.25.37 2.6.56 3.99.56 6.35 0 11.5-4.53 11.5-10.12S26.35 9.5 20 9.5Z" fill="#fff" />
      <circle cx="14.6" cy="19.8" r="1.7" fill="#0066D6" />
      <circle cx="20" cy="19.8" r="1.7" fill="#0066D6" />
      <circle cx="25.4" cy="19.8" r="1.7" fill="#0066D6" />
    </svg>
  );
}

/**
 * The product mark, the name, and the installed version under it — the header
 * is the one piece of chrome on every screen, so it is where people look for
 * "which build am I on".
 */
// Forwards ref and props: the mobile menu renders it as <SheetTitle asChild>, which
// passes the dialog title's id and ref to it.
const Brand = forwardRef(function Brand({ className, ...props }, ref) {
  const { version = "" } = window.mcsAdmin || {};
  return (
    <Link ref={ref} {...props} to="/" className={cn("flex shrink-0 items-center gap-2.5 no-underline", className)}>
      <BrandMark />
      <span className="flex min-w-0 flex-col items-start text-left leading-tight">
        <span className="text-base font-semibold text-foreground">Better Chat Support</span>
        {version && (
          <span className="text-[11px] font-medium text-muted-foreground">v{version}</span>
        )}
      </span>
    </Link>
  );
});

function NavItem({ to, end, label, pathname }) {
  const active = isActive(pathname, to, end);
  return (
    <Link to={to} aria-current={active ? "page" : undefined} className={navItemClass(active)}>
      {label}
    </Link>
  );
}

/** Desktop nav bar (≥1024px). `flex-1 justify-center` centres the links in the
 *  space between the brand and the icon cluster, however wide either side is. */
function DesktopNav() {
  const { pathname } = useLocation();
  return (
    <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex">
      {NAV.map((item) => (
        <NavItem key={item.to} to={item.to} end={item.end} label={item.label} pathname={pathname} />
      ))}
    </nav>
  );
}

function MobileNav() {
  const { pathname } = useLocation();
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="lg:hidden" aria-label={__("Open menu")}>
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="mcs-mobile-nav w-72 gap-0 p-0">
        <SheetHeader className="border-b px-4 py-3">
          <SheetTitle asChild>
            <Brand />
          </SheetTitle>
          <SheetDescription className="sr-only">{__("Main navigation")}</SheetDescription>
        </SheetHeader>
        <nav className="flex flex-col gap-1 p-3">
          {MOBILE_NAV.map((item) => (
            <SheetClose asChild key={item.to}>
              <Link
                to={item.to}
                aria-current={isActive(pathname, item.to, item.end) ? "page" : undefined}
                className={mobileItemClass(isActive(pathname, item.to, item.end))}
              >
                {item.label}
              </Link>
            </SheetClose>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

const MemoNav = memo(DesktopNav);

/**
 * The full-width app bar: a flush 64px band that spans the admin content area
 * and sticks below the wp-admin bar (positioning lives in index.css, keyed off
 * `.mcs-app-header`, so it survives wp-admin's float/height quirks).
 */
function AppHeaderContent() {
  const { pathname } = useLocation();
  const settingsActive = isActive(pathname, "/settings");

  return (
    <header className="mcs-app-header sticky z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-card px-4 sm:gap-4 sm:px-6">
      <div className="flex min-w-0 shrink-0 items-center">
        <Brand />
      </div>
      <MemoNav />
      <div className="flex shrink-0 items-center gap-1">
        {/* Settings as an icon, not a nav item: it is a destination people
            look for in a fixed corner rather than scan a menu for. */}
        {canManageOptions && (
          <Button
            asChild
            variant="ghost"
            size="icon"
            className={cn("hidden lg:inline-flex", settingsActive && "bg-accent")}
            title={__("Settings")}
          >
            <Link to="/settings" aria-label={__("Settings")}>
              <Settings />
            </Link>
          </Button>
        )}
        <ModeToggle />
        <MobileNav />
      </div>
    </header>
  );
}

export default memo(AppHeaderContent);
