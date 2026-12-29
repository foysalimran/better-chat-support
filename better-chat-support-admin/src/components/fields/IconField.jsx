import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";
import ICOFONT_ICONS from "../../data/icofontIcons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { __ } from "../../utils/i18n";

/**
 * Codestar-style IcoFont icon picker.
 *
 * UX mirrors the original Codestar Framework `icon` field:
 *   [ preview ]  [ Add Icon ]  [ Remove Icon ]
 * clicking "Add Icon" opens a searchable modal grid of all IcoFont icons.
 *
 * The stored `value` is the full icon class string (e.g. "icofont-close"),
 * identical to the legacy text-input format — so existing saved values keep
 * working with no migration.
 *
 * Reusable across any setting: just pass `value` / `onChange`.
 */

/* Icons are rendered into the modal in batches so the 2,100+ item grid stays
 * smooth; more load as the user scrolls. */
const PAGE_SIZE = 200;

export default function IconField({
  value = "",
  onChange,
  addLabel = "Add Icon",
  removeLabel = "Remove Icon",
  placeholder = "No icon selected",
}) {
  addLabel    = __(addLabel);
  removeLabel = __(removeLabel);
  placeholder = __(placeholder);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const searchRef = useRef(null);
  const scrollRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ICOFONT_ICONS;
    return ICOFONT_ICONS.filter((name) => name.includes(q));
  }, [query]);

  /* Reset the scroll window whenever the search term changes. */
  useEffect(() => {
    setVisible(PAGE_SIZE);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [query]);

  /* Focus search + lock body scroll + close on Escape while open. */
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => searchRef.current?.focus(), 50);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openModal = useCallback(() => {
    setQuery("");
    setVisible(PAGE_SIZE);
    setOpen(true);
  }, []);

  const select = useCallback(
    (name) => {
      onChange(name);
      setOpen(false);
    },
    [onChange]
  );

  const onScroll = useCallback(
    (e) => {
      const el = e.currentTarget;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 240) {
        setVisible((v) => (v < filtered.length ? v + PAGE_SIZE : v));
      }
    },
    [filtered.length]
  );

  const shown = filtered.slice(0, visible);

  return (
    <div className="flex items-center flex-wrap gap-3">
      {/* Preview */}
      {value ? (
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-border bg-muted/40 text-foreground text-xl">
          <i className={value} />
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">{placeholder}</span>
      )}

      {/* Buttons */}
      <Button type="button" variant="outline" onClick={openModal}>
        {addLabel}
      </Button>
      {value && (
        <Button
          type="button"
          variant="outline"
          onClick={() => onChange("")}
          className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
        >
          {removeLabel}
        </Button>
      )}

      {/* Modal */}
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100000] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setOpen(false)}
            />
            <div className="relative flex flex-col w-full max-w-4xl max-h-[80vh] bg-card rounded-xl border border-border shadow-2xl overflow-hidden">
              {/* Title */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
                <h3 className="m-0 text-sm font-semibold text-foreground">{addLabel}</h3>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={__("Close")}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                >
                  <FiX size={16} strokeWidth={2} />
                </button>
              </div>

              {/* Search */}
              <div className="px-5 py-3 border-b border-border">
                <Input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={__("Search icons…")}
                />
              </div>

              {/* Grid */}
              <div
                ref={scrollRef}
                onScroll={onScroll}
                className="flex-1 overflow-y-auto p-3"
              >
                {filtered.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    {__('No icons match “%s”.').replace("%s", query)}
                  </p>
                ) : (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(47px,1fr))] gap-1.5">
                    {shown.map((name) => {
                      const active = name === value;
                      return (
                        <button
                          key={name}
                          type="button"
                          title={name}
                          onClick={() => select(name)}
                          className={[
                            "aspect-square flex items-center justify-center rounded-md border text-xl transition-colors cursor-pointer",
                            active
                              ? "bg-primary border-primary text-primary-foreground"
                              : "bg-card border-border text-muted-foreground hover:border-ring hover:text-foreground hover:bg-accent",
                          ].join(" ")}
                        >
                          <i className={name} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer count */}
              <div className="px-5 py-2.5 border-t border-border text-xs text-muted-foreground">
                {__("Showing %1$s of %2$s icons").replace("%1$s", Math.min(visible, filtered.length)).replace("%2$s", filtered.length)}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
