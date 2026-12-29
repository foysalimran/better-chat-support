import Dashboard from "./pages/Dashboard";
import FloatingChat from "./pages/FloatingChat";
import { ShortcodesRedirect } from "./pages/Shortcodes";
import Settings from "./pages/Settings";
import Help from "./pages/Help";
import Inbox from "./pages/Inbox";
import LiveChat from "./pages/LiveChat";
import License from "./pages/License";

/**
 * Central route table for the admin SPA.
 *
 * Each entry ties together the identifiers the app needs to translate
 * between React Router and WordPress:
 *   - path:   the React Router (hash) path
 *   - slug:   the WordPress `?page=` slug (maps WP menu links ↔ routes)
 *   - title:  the page name shown in the settings rail's header box
 *
 * Add a new admin page here and it is automatically wired into the router,
 * the WP menu click-interception, and the active-state sync.
 */
export const ROUTES = [
  { path: "/",           slug: "mcs",          title: "Dashboard",     Component: Dashboard },
  { path: "/inbox",      slug: "mcs-inbox",    title: "Inbox",         Component: Inbox },
  { path: "/live-chat",  slug: "mcs-live-chat", title: "Live Chat",   Component: LiveChat },
  { path: "/floating",   slug: "mcs-floating", title: "Messenger",     Component: FloatingChat },
  // Shortcodes now live in Messenger. The old page and links still land there.
  { path: "/shortcodes", slug: "shortcodes",   title: "Messenger",     Component: ShortcodesRedirect },
  { path: "/settings",   slug: "settings",     title: "Settings",      Component: Settings },
  { path: "/help",       slug: "mcs-help",     title: "Help",          Component: Help },
  // Pro only: the add-on registers the "License" menu item and its REST endpoints.
  ...(window.mcsAdmin?.proRestUrl ? [{ path: "/license", slug: "bcs-license", title: "License", Component: License }] : []),
];

/** Map a WordPress `?page=` slug to its route path (null if not one of ours). */
export function slugToPath(slug) {
  return ROUTES.find((r) => r.slug === slug)?.path ?? null;
}

/** Map the page WordPress loaded (its `?page=` slug) to a route path (defaults to dashboard). */
export function pageToPath(slug) {
  return slugToPath(slug) ?? "/";
}

/** Map a route path to its WordPress `?page=` slug (defaults to dashboard). */
export function pathToSlug(path) {
  return ROUTES.find((r) => r.path === path)?.slug ?? "mcs";
}

/** Extract the `?page=` slug from a WordPress admin href (null if absent). */
export function pageSlugFromHref(href) {
  try {
    return new URL(href, window.location.origin).searchParams.get("page");
  } catch {
    return null;
  }
}
