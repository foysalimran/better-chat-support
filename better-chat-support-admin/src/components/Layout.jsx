import { memo, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { slugToPath, pathToSlug, pageSlugFromHref } from "../routes";

/**
 * Bridges the WordPress admin sidebar with the React SPA. It renders no chrome
 * of its own — the header/`<main>` shell lives in AppLayout, so every route
 * shares one structure — and is responsible only for:
 *
 *   1. Intercepting clicks on the plugin's WP menu links and routing them
 *      through React Router (no page reload).
 *   2. Keeping the WP menu's active-item highlight in sync with the route,
 *      including on the initial mount and browser Back/Forward.
 */
function LayoutComponent({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Keep the latest navigate in a ref so the click listener is registered
  // exactly once — re-registering it on every render could drop a click that
  // lands during the teardown/re-add window.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    const onClick = (e) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const menu = document.getElementById("toplevel_page_mcs");
      if (!menu) return;

      const link = e.target.closest("a");
      if (!link || !menu.contains(link)) return;

      const path = slugToPath(pageSlugFromHref(link.getAttribute("href") || ""));
      if (!path) return;

      e.preventDefault();
      navigateRef.current(path);
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Keep the WordPress sidebar active-state in sync with the current route.
  useEffect(() => {
    const slug = pathToSlug(location.pathname);
    const menu = document.getElementById("toplevel_page_mcs");
    if (!menu) return;

    menu.querySelectorAll(".wp-submenu li").forEach((li) => {
      const a = li.querySelector("a");
      const liSlug = a ? pageSlugFromHref(a.getAttribute("href") || "") : null;
      li.classList.toggle("current", liSlug === slug);
    });

    // The plugin menu is always the active top-level menu while the SPA is open.
    menu.classList.add("wp-has-current-submenu", "wp-menu-open");
    menu.classList.remove("wp-not-current-submenu");
  }, [location.pathname]);

  return <>{children}</>;
}

export default memo(LayoutComponent);
