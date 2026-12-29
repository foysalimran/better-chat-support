import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { FiChevronDown } from "react-icons/fi";
import { Checkbox } from "@/components/ui/checkbox";
import { __ } from "../../utils/i18n";

/**
 * Searchable multi-select dropdown.
 * items: [{ id, title|name }]
 * value: array of selected id strings
 *
 * The open panel is rendered in a portal with `position: fixed`, anchored to the
 * trigger via getBoundingClientRect. This lets it escape any `overflow-hidden`
 * ancestor (e.g. the rounded visibility-rules card) that would otherwise clip it.
 */
export default function MultiSelectField({ value = [], onChange, items = [], placeholder = "Select items…", emptyMessage = "No items available." }) {
  const tPlaceholder = __(placeholder);
  const tEmptyMessage = __(emptyMessage);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref     = useRef(null); // trigger wrapper (tags + button)
  const btnRef  = useRef(null); // the trigger button (anchor for positioning)
  const dropRef = useRef(null); // portaled dropdown panel
  const [pos, setPos] = useState({ left: 0, width: 0, top: 0, maxHeight: 240, openUp: false });

  // Anchor the dropdown to the trigger button (viewport coords). Flips above the
  // trigger when there isn't enough room below, and caps its height to the free
  // space so the inner list scrolls instead of spilling off-screen.
  const updatePos = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const GAP = 4, MARGIN = 8, MAX = 240; // MAX matches the previous max-h-60
    const spaceBelow = window.innerHeight - r.bottom;
    const spaceAbove = r.top;
    const openUp = spaceBelow < Math.min(MAX, 200) && spaceAbove > spaceBelow;
    const avail = (openUp ? spaceAbove : spaceBelow) - GAP - MARGIN;
    const maxHeight = Math.max(120, Math.min(MAX, avail));
    setPos(
      openUp
        ? { left: r.left, width: r.width, bottom: window.innerHeight - r.top + GAP, maxHeight, openUp: true }
        : { left: r.left, width: r.width, top: r.bottom + GAP, maxHeight, openUp: false }
    );
  }, []);

  // Keep the dropdown glued to the trigger while open (scroll/resize/layout shifts).
  useEffect(() => {
    if (!open) return;
    updatePos();
    window.addEventListener("scroll", updatePos, true); // capture: catch any scroll container
    window.addEventListener("resize", updatePos);
    return () => {
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [open, updatePos]);

  // Close on outside click — the dropdown lives in a portal, so check it too.
  useEffect(() => {
    const fn = (e) => {
      if (ref.current && ref.current.contains(e.target)) return;
      if (dropRef.current && dropRef.current.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  const selected = (Array.isArray(value) ? value : []).map(String);
  const toggle = (id) => {
    const sid = String(id);
    onChange(selected.includes(sid) ? selected.filter((v) => v !== sid) : [...selected, sid]);
  };

  const filteredItems = search
    ? items.filter((i) => (i.title || i.name || "").toLowerCase().includes(search.toLowerCase()))
    : items;

  const selectedItems = items.filter((i) => selected.includes(String(i.id)));

  return (
    <div className="relative max-w-lg" ref={ref}>
      {/* Selected tags */}
      {selectedItems.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selectedItems.map((item) => (
            <span key={item.id} className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              {item.title || item.name}
              <button type="button" onClick={() => toggle(item.id)} aria-label={__("Remove")} className="cursor-pointer leading-none text-muted-foreground hover:text-foreground">×</button>
            </span>
          ))}
        </div>
      )}

      {/* Trigger */}
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex h-9 w-full cursor-pointer items-center justify-between rounded border border-input bg-transparent px-3 text-left text-sm outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="text-muted-foreground">{tPlaceholder}</span>
        <FiChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && createPortal(
        <div
          ref={dropRef}
          style={{
            position: "fixed",
            left: pos.left,
            width: pos.width,
            maxHeight: pos.maxHeight,
            zIndex: 100000,
            ...(pos.openUp ? { bottom: pos.bottom } : { top: pos.top }),
          }}
          className="overflow-auto rounded-md border border-border bg-popover text-popover-foreground shadow-md"
        >
          <div className="sticky top-0 border-b border-border bg-popover p-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={__("Search…")}
              autoFocus
              className="h-8 w-full rounded border border-input px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </div>
          {filteredItems.length === 0 && (
            <p className="px-3 py-2 text-sm text-muted-foreground">{tEmptyMessage}</p>
          )}
          {filteredItems.map((item) => {
            const isChecked = selected.includes(String(item.id));
            return (
              <label key={item.id} className={`flex cursor-pointer items-center gap-2 px-3 py-2 hover:bg-accent ${isChecked ? "bg-accent/60" : ""}`}>
                <Checkbox checked={isChecked} onCheckedChange={() => toggle(item.id)} />
                <span className="text-sm text-foreground">{item.title || item.name}</span>
              </label>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}
