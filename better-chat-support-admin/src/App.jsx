import { useEffect } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import Layout from "./components/Layout";
import AppLayout from "./components/layout/AppLayout";
import { ROUTES, pageToPath } from "./routes";

/**
 * On a direct WordPress load (e.g. admin.php?page=settings) there is no hash yet,
 * so seed the initial hash from the active WP screen before the router mounts.
 * This keeps deep links, bookmarks and refreshes pointing at the right page
 * without a server round-trip. Uses replaceState so it adds no history entry.
 */
function seedInitialHash() {
  const current = window.location.hash.replace(/^#/, "");
  if (current) return; // any existing hash → keep it, never override on reload

  const { currentPage } = window.mcsAdmin || {};
  const path = pageToPath(currentPage);
  if (path !== "/") {
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", `${pathname}${search}#${path}`);
  }
}

seedInitialHash();

export default function App() {
  /* Load selected Google Font in the admin for preview */
  useEffect(() => {
    const loadFontFromStorage = async () => {
      try {
        const response = await fetch(window.mcsAdmin?.restUrl + '/settings/mcs-opt', {
          method: 'GET',
          headers: {
            'X-WP-Nonce': window.mcsAdmin?.nonce,
          },
          credentials: 'same-origin',
        });

        if (response.ok) {
          const data = await response.json();
          /* Resolve font family: new flat key first, then legacy Codestar array. */
          const legacy = data?.better_chat_support_typography;
          const fontFamily =
            data?.better_chat_support_typography_family ||
            (legacy && typeof legacy === 'object' ? legacy['font-family'] : '');

          if (fontFamily) {
            const fontUrlFamily = fontFamily.replace(/ /g, '+');
            const linkId = `google-font-${fontFamily.replace(/\s+/g, '-')}`;

            if (!document.getElementById(linkId)) {
              const link = document.createElement('link');
              link.id = linkId;
              link.href = `https://fonts.googleapis.com/css2?family=${fontUrlFamily}&display=swap`;
              link.rel = 'stylesheet';
              document.head.appendChild(link);
            }
          }
        }
      } catch (err) {
        console.debug('Could not load preview font:', err);
      }
    };

    loadFontFromStorage();
  }, []);

  return (
    <ThemeProvider defaultTheme="light" storageKey="mcs-theme">
      <TooltipProvider>
        <HashRouter>
          <Routes>
            {/* One shared shell for every page: Layout bridges the WP menu,
                AppLayout renders the header + <main> the pages fill. */}
            <Route
              element={
                <Layout>
                  <AppLayout />
                </Layout>
              }
            >
              {ROUTES.map((route) => (
                <Route
                  key={route.path}
                  path={route.path}
                  element={<route.Component />}
                />
              ))}
              {/* Unknown hash → fall back to the dashboard */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </HashRouter>
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}
