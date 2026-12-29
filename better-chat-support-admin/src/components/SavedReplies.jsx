import { useState, useEffect, useMemo, useCallback } from "react";
import { MessageSquareText, Pencil, Plus, Trash2, X } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import ProBadge from "./ProBadge";
import { chatApi } from "@/lib/chatApi";
import { IS_PRO } from "@/lib/pro";
import { __ } from "../utils/i18n";

const { userName = "", siteName = "" } = window.mcsAdmin || {};

/** Fill {first_name}, {name}, {email}, {agent}, {site} for this conversation. */
export function fillPlaceholders(body, contact) {
  const name = (contact?.name || "").trim();
  const values = {
    first_name: name.split(/\s+/)[0] || __("there"),
    name: name || __("there"),
    email: contact?.email || "",
    agent: userName,
    site: siteName,
  };
  return body.replace(/\{(first_name|name|email|agent|site)\}/g, (_, k) => values[k]);
}

const match = (r, q) => {
  q = q.toLowerCase();
  return !q || r.title.toLowerCase().includes(q) || (r.shortcut || "").includes(q) || r.body.toLowerCase().includes(q);
};

function ReplyForm({ initial, onSave, onCancel }) {
  const [title, setTitle] = useState(initial?.title || "");
  const [shortcut, setShortcut] = useState(initial?.shortcut || "");
  const [body, setBody] = useState(initial?.body || "");
  const input = "w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";
  return (
    <form
      className="flex flex-col gap-2 p-3"
      onSubmit={(e) => { e.preventDefault(); onSave({ title, shortcut, body }); }}
    >
      <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={__("Title, e.g. Shipping times")} autoFocus />
      <input className={input} value={shortcut} onChange={(e) => setShortcut(e.target.value)} placeholder={__("Shortcut (optional), e.g. shipping")} />
      <textarea className={`${input} min-h-24 resize-y`} value={body} onChange={(e) => setBody(e.target.value)} placeholder={__("Hi {first_name}, …")} />
      <p className="m-0 text-[11px] text-muted-foreground">{__("Placeholders")}: {"{first_name} {name} {email} {agent} {site}"}</p>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>{__("Cancel")}</Button>
        <Button type="submit" size="sm" disabled={!title.trim() || !body.trim()}>{__("Save")}</Button>
      </div>
    </form>
  );
}

/**
 * "Saved replies" button for the reply box, plus "/" suggestions.
 * `slashQuery` is the text after a leading "/" in the reply (or null).
 */
export default function SavedReplies({ contact, onInsert, slashQuery, pickFirst = 0 }) {
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | reply
  const [error, setError] = useState("");

  const load = useCallback(() => { if (IS_PRO) chatApi("/pro/replies").then(setReplies).catch(() => {}); }, []);
  useEffect(load, [load]);

  // Typing "/word" at the start of a reply opens the list filtered by that word.
  useEffect(() => {
    if (slashQuery !== null && slashQuery !== undefined && IS_PRO) {
      setQuery(slashQuery);
      setOpen(true);
    }
  }, [slashQuery]);

  const shown = useMemo(() => replies.filter((r) => match(r, query)), [replies, query]);

  // Enter in the reply box on a "/shortcut": insert the best match (exact shortcut first).
  useEffect(() => {
    if (!pickFirst) return;
    const exact = replies.find((r) => r.shortcut && r.shortcut === (slashQuery || "").toLowerCase());
    const best = exact || shown[0];
    if (best) pick(best);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickFirst]);

  const pick = (r) => {
    onInsert(fillPlaceholders(r.body, contact));
    setOpen(false);
    setQuery("");
  };
  const save = (data) => {
    setError("");
    const req = editing === "new"
      ? chatApi("/pro/replies", { method: "POST", body: data })
      : chatApi(`/pro/replies/${editing.id}`, { method: "PUT", body: data });
    req.then((list) => { setReplies(list); setEditing(null); }).catch((e) => setError(e.message));
  };
  const remove = (r) => chatApi(`/pro/replies/${r.id}`, { method: "DELETE" }).then(setReplies).catch((e) => setError(e.message));

  if (!IS_PRO) {
    return (
      <span className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground" title={__("Available in Pro")}>
        <MessageSquareText className="size-3.5" />{__("Saved replies")}<ProBadge />
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEditing(null); setQuery(""); } }}>
      <PopoverTrigger asChild>
        <button type="button" className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent">
          <MessageSquareText className="size-3.5" />{__("Saved replies")}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-96 p-0" onOpenAutoFocus={(e) => { if (slashQuery !== null && slashQuery !== undefined) e.preventDefault(); }}>
        {editing ? (
          <ReplyForm initial={editing === "new" ? null : editing} onSave={save} onCancel={() => setEditing(null)} />
        ) : (
          <div className="flex max-h-96 flex-col">
            <div className="flex items-center gap-2 border-b border-border p-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && shown[0]) { e.preventDefault(); pick(shown[0]); } }}
                placeholder={__("Search saved replies")}
                aria-label={__("Search saved replies")}
                className="h-8 flex-1 rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
              />
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing("new")}><Plus />{__("New")}</Button>
            </div>
            <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-1">
              {shown.map((r) => (
                <li key={r.id} className="group flex items-start gap-1 rounded-md hover:bg-accent">
                  <button type="button" onClick={() => pick(r)} className="min-w-0 flex-1 px-2 py-1.5 text-left">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {r.title}{r.shortcut && <span className="ml-1.5 text-xs font-normal text-muted-foreground">/{r.shortcut}</span>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{r.body}</span>
                  </button>
                  <button type="button" onClick={() => setEditing(r)} className="p-1.5 text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100" aria-label={`${__("Edit")} ${r.title}`}><Pencil className="size-3.5" /></button>
                  <button type="button" onClick={() => remove(r)} className="p-1.5 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100" aria-label={`${__("Delete")} ${r.title}`}><Trash2 className="size-3.5" /></button>
                </li>
              ))}
              {!shown.length && (
                <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {replies.length ? __("No saved reply matches.") : __("No saved replies yet. Add answers you send often.")}
                </li>
              )}
            </ul>
          </div>
        )}
        {error && (
          <p className="m-0 flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-destructive">
            {error}<button type="button" onClick={() => setError("")} aria-label={__("Dismiss")}><X className="size-3.5" /></button>
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
