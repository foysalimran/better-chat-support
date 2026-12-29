import { memo } from "react";
import { Outlet } from "react-router-dom";

import AppHeader from "./AppHeader";

/**
 * The app shell: a flex column that fills the wp-admin content area, with the
 * shared sticky header above a growing `<main>`. Pages render into the outlet
 * and own their own page padding, so every screen shares one chrome.
 * Settings pages carry their own Save/Reset in a sticky section toolbar.
 */
function AppLayoutContent() {
  return (
    <div className="mcs-admin-wrap flex min-w-0 flex-1 flex-col bg-muted dark:bg-background">
      <AppHeader />
      {/* `overflow-x-clip`, not `-hidden`: hidden on one axis computes the
          other to `auto`, which makes this a scroll container — every sticky
          descendant (the settings rail and toolbar) would then measure its
          offset from THIS box rather than the viewport. `clip` cuts the same
          horizontal overflow without creating a scroll container. */}
      <main className="flex-1 overflow-x-clip">
        <Outlet />
      </main>
    </div>
  );
}

export default memo(AppLayoutContent);
