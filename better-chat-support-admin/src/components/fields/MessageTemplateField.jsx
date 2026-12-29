import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { __ } from "../../utils/i18n";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";

/**
 * The variables a message can use, resolved by `Helpers::replacement_vars()`.
 *
 * `insert` is the token dropped at the caret; `desc` captions it in the
 * picker. Keep this list in step with the PHP side.
 */
const variableGroups = () => [
  {
    title: __("Site & visitor"),
    items: [
      ["{siteTitle}", __("Your site's name")],
      ["{currentTitle}", __("Title of that page")],
      ["{date}", __("Date the message is shown")],
      ["{time}", __("Time the message is shown")],
    ].map(([insert, desc]) => ({ insert, desc })),
  },
];

/**
 * Message textarea with an "Insert variable" picker, as in Chat Help.
 *
 * The variables live in a searchable popover rather than as a row of chips,
 * so the field stays compact and each token can carry a caption.
 */
export default function MessageTemplateField({ value = "", onChange, placeholder = "", rows = 7 }) {
  const areaRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  /** Drop the token at the caret, replacing any selected text. */
  const apply = (item) => {
    const el = areaRef.current;
    const text = String(value ?? "");
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? start;

    onChange(text.slice(0, start) + item.insert + text.slice(end));

    // Caret lands right after the inserted token.
    const caret = start + item.insert.length;
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };

  const q = query.trim().toLowerCase();
  const filtered = variableGroups()
    .map((g) => ({
      ...g,
      items: q
        ? g.items.filter(
            (i) =>
              i.insert.toLowerCase().includes(q) ||
              String(i.desc).toLowerCase().includes(q),
          )
        : g.items,
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setQuery("");
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-input bg-card px-2 py-1 text-[11px] font-medium leading-none text-foreground transition-colors hover:bg-accent"
            >
              <Plus className="size-3" />
              {__("Insert variable")}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-0">
            <div className="border-b p-2">
              <Input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={__("Search variables…")}
                className="h-8 text-xs"
              />
            </div>
            <div className="max-h-72 overflow-y-auto p-1">
              {filtered.length === 0 && (
                <p className="m-0 px-2 py-6 text-center text-xs text-muted-foreground">
                  {__("No variable matches that.")}
                </p>
              )}
              {filtered.map((group) => (
                <div key={group.title} className="mb-1 last:mb-0">
                  <div className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.title}
                  </div>
                  {group.items.map((item) => (
                    <button
                      key={item.insert + item.desc}
                      type="button"
                      onClick={() => {
                        apply(item);
                        setOpen(false);
                        setQuery("");
                      }}
                      className="flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent"
                    >
                      <span className="font-mono text-[11px] leading-none text-foreground">
                        {item.insert}
                      </span>
                      <span className="text-[11px] leading-snug text-muted-foreground">
                        {item.desc}
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      <Textarea
        ref={areaRef}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="max-w-xl resize-y font-mono text-xs"
      />
    </div>
  );
}
