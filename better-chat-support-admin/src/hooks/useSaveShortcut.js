import { useEffect, useRef } from "react";

/**
 * Global Ctrl/Cmd+S → Save shortcut.
 *
 * Attaches a single window-level keydown listener (capture phase) so it fires
 * anywhere on the plugin admin page — including while focused inside inputs,
 * textareas, or the Monaco code editor (Ctrl/Cmd+S is not a default Monaco
 * binding, so the event reaches us; capture phase guarantees we win the race
 * and can preventDefault before anything else swallows it).
 *
 * Latest `save` and `saving` are read through refs so the listener is bound
 * once and never sees a stale closure. A save is skipped while one is already
 * in flight, preventing duplicate requests.
 *
 * @param {Function} save   Called to persist settings (same handler as the button).
 * @param {boolean}  saving True while a save request is in progress.
 */
export function useSaveShortcut(save, saving) {
  const saveRef   = useRef(save);
  const savingRef = useRef(saving);
  saveRef.current   = save;
  savingRef.current = saving;

  useEffect(() => {
    const onKeyDown = (e) => {
      const isSaveCombo = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey &&
        (e.key === "s" || e.key === "S");
      if (!isSaveCombo) return;

      // Always stop the browser's "Save Page" dialog on the plugin admin page.
      e.preventDefault();

      // Skip if a save is already running (no duplicate requests).
      if (savingRef.current) return;
      if (typeof saveRef.current === "function") saveRef.current();
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);
}
