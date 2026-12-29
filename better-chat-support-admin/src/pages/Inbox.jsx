import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Bell, CheckCircle2, ExternalLink, Inbox as InboxIcon, Mail, RotateCcw, Ban, FileText, Paperclip, Search, Send, ShieldAlert, ShoppingBag, StickyNote, Tag, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { chatApi, chatUpload, chatFileUrl, shortTime, clockTime } from "@/lib/chatApi";
import SavedReplies from "@/components/SavedReplies";
import { IS_PRO } from "@/lib/pro";
import { useToast } from "@/hooks/use-toast";
import { __ } from "../utils/i18n";

const { chatEnabled = false, canManageOptions = false, userId = 0, chatRestUrl = "" } = window.mcsAdmin || {};

/** The site's own address when this page is open on a different one (e.g. with a port added). */
function siteOriginIfDifferent() {
  try {
    const site = new URL(chatRestUrl, window.location.href).origin;
    return site !== window.location.origin ? site : "";
  } catch {
    return "";
  }
}

/** Why the Inbox can't load, in plain words. */
function describeApiError(err) {
  const site = siteOriginIfDifferent();
  if (site) {
    return { text: __("This page is open at a different address than your site, so your login isn't sent with the Inbox's requests."), link: site + window.location.pathname + window.location.search + window.location.hash, linkText: __("Open it at") + " " + site };
  }
  if (err?.status === 401 || err?.status === 403 || err?.code === "rest_cookie_invalid_nonce") {
    return { text: __("Your login has expired or you don't have access to chats. Reload the page and log in again."), reload: true };
  }
  return { text: `${__("The Inbox can't reach your site right now")}${err?.message ? ` (${err.message})` : ""}.`, retry: true };
}
const POLL_VISIBLE = 3000;
const POLL_HIDDEN = 15000;

const FILTERS = [
  { id: "open", label: __("Open"), query: { status: "open" }, match: (c) => c.status === "open" },
  { id: "mine", label: __("Mine"), query: { status: "open", assignee: "me" }, match: (c) => c.status === "open" && c.assignee_id === userId },
  { id: "unassigned", label: __("Unassigned"), query: { status: "open", assignee: "unassigned" }, match: (c) => c.status === "open" && !c.assignee_id },
  { id: "resolved", label: __("Resolved"), query: { status: "resolved" }, match: (c) => c.status === "resolved" },
  { id: "spam", label: __("Spam"), query: { status: "spam" }, match: (c) => c.status === "spam" },
];

const contactLabel = (c) => c?.contact?.name || c?.contact?.email || `${__("Visitor")} #${c?.contact?.id ?? ""}`;
const byActivity = (a, b) => b.last_message_id - a.last_message_id;

/* Initials on a colour picked from the name, so each visitor keeps one colour. */
const AVATAR_COLORS = [
  "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
];
function Avatar({ name = "", size = "size-9", className = "" }) {
  const words = String(name).replace(/[#@].*$/, "").trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || "?")[0]).toUpperCase();
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full text-xs font-semibold ${size} ${AVATAR_COLORS[h % AVATAR_COLORS.length]} ${className}`}>
      {initials}
    </span>
  );
}

const STATUS_BADGE = {
  open: ["bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300", __("Open")],
  resolved: ["bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", __("Resolved")],
  spam: ["bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300", __("Spam")],
};
function StatusBadge({ status }) {
  const [cls, label] = STATUS_BADGE[status] || ["bg-muted text-muted-foreground", status];
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{label}</span>;
}

/** The visitor's answer to "How was this chat?" (3.1). */
function RatingIcon({ rating, className = "size-3.5" }) {
  if (rating === "good") return <ThumbsUp className={`shrink-0 text-emerald-600 dark:text-emerald-400 ${className}`} aria-label={__("Rated good")} role="img" />;
  if (rating === "bad") return <ThumbsDown className={`shrink-0 text-red-600 dark:text-red-400 ${className}`} aria-label={__("Rated bad")} role="img" />;
  return null;
}

/** "Today", "Yesterday" or a date, for the dividers between days in a thread. */
function TagChip({ tag, onClick, onRemove, active = false }) {
  return (
    <span className={`inline-flex max-w-full items-center rounded-full border text-[11px] leading-5 ${active ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted text-foreground"}`}>
      {onClick ? (
        <button type="button" onClick={onClick} className="truncate px-2 hover:underline" title={__("Show chats with this tag")}>{tag}</button>
      ) : (
        <span className="truncate px-2">{tag}</span>
      )}
      {onRemove && (
        <button type="button" onClick={onRemove} className="-ml-1 rounded-full pr-1.5 text-muted-foreground hover:text-foreground" aria-label={`${__("Remove tag")} ${tag}`}><X className="size-3" /></button>
      )}
    </span>
  );
}

/** Tags in the details panel: chips plus an input that adds on Enter or comma, with suggestions. */
function TagEditor({ tags, known, onChange, onFilter }) {
  const [value, setValue] = useState("");
  const add = () => {
    const t = value.trim().toLowerCase().replace(/,/g, "");
    setValue("");
    if (t && !tags.includes(t)) onChange([...tags, t]);
  };
  return (
    <div>
      <h4 className="m-0 mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Tag className="size-3.5" />{__("Tags")}</h4>
      {tags.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {tags.map((t) => <TagChip key={t} tag={t} onClick={() => onFilter(t)} onRemove={() => onChange(tags.filter((x) => x !== t))} />)}
        </div>
      )}
      {tags.length < 10 && (
        <input
          type="text"
          value={value}
          list="bcs-known-tags"
          maxLength={30}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }}
          onBlur={() => value.trim() && add()}
          placeholder={__("Add a tag")}
          aria-label={__("Add a tag")}
          className="h-8 w-full rounded-md border border-input bg-card px-2 text-xs outline-none focus:ring-2 focus:ring-ring"
        />
      )}
      <datalist id="bcs-known-tags">
        {known.filter((k) => !tags.includes(k)).map((k) => <option key={k} value={k} />)}
      </datalist>
    </div>
  );
}

function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return __("Today");
  if (d.toDateString() === y.toDateString()) return __("Yesterday");
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}) });
}

/** Messages with day dividers, and "first/last of a run" flags for grouping. */
function withLayout(messages) {
  const out = [];
  let prevDay = "";
  messages.forEach((m, i) => {
    const day = new Date(m.created_at).toDateString();
    if (day !== prevDay) {
      out.push({ divider: true, key: `d-${m.id}`, label: dayLabel(m.created_at) });
      prevDay = day;
    }
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const same = (a, b) => a && b && !a.is_internal && !b.is_internal && a.sender === b.sender && a.name === b.name
      && new Date(a.created_at).toDateString() === new Date(b.created_at).toDateString()
      && Math.abs(new Date(b.created_at) - new Date(a.created_at)) < 5 * 60 * 1000;
    out.push({ m, first: !same(prev, m), last: !same(m, next) });
  });
  return out;
}
const isTyping = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);

/* Two short tones, made in the browser — no audio file to load. */
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.12 + 0.11);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.12);
      o.stop(ctx.currentTime + i * 0.12 + 0.12);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {
    /* Audio blocked until the user interacts with the page. */
  }
}

/* Keep the unread count visible outside the app: tab title, WP menu, admin bar. */
function showUnread(n) {
  const base = document.title.replace(/^\(\d+\)\s*/, "");
  document.title = n > 0 ? `(${n}) ${base}` : base;
  document.querySelectorAll(".bcs-menu-count span, .bcs-ab-count").forEach((el) => (el.textContent = String(n)));
  document.querySelectorAll(".bcs-menu-count, .bcs-ab-count").forEach((el) => (el.style.display = n > 0 ? "inline-block" : "none"));
}

function Linked({ text }) {
  const parts = String(text).split(/(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g);
  return parts.map((p, i) =>
    i % 2 ? <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow" className="underline">{p}</a> : p
  );
}

function ConversationItem({ c, active, onSelect, depName }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(c.id)}
        aria-current={active ? "true" : undefined}
        className={`flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left transition-colors hover:bg-accent ${active ? "bg-accent" : ""}`}
      >
        <Avatar name={contactLabel(c)} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span className={`min-w-0 flex-1 truncate text-sm ${c.unread ? "font-semibold text-foreground" : "text-foreground"}`}>{contactLabel(c)}</span>
          {c.handled_by === "bot" && (
            <span className="shrink-0 rounded bg-violet-100 px-1.5 text-[10px] font-semibold uppercase leading-4 text-violet-700 dark:bg-violet-950 dark:text-violet-300" title={__("Answered by the AI assistant")}>AI</span>
          )}
          <span className="shrink-0 text-xs text-muted-foreground">{shortTime(c.last_message_at)}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className={`min-w-0 flex-1 truncate text-xs ${c.unread ? "text-foreground" : "text-muted-foreground"}`}>{c.preview}</span>
          <RatingIcon rating={c.rating} />
          {c.unread > 0 && (
            <span className="shrink-0 rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-5 text-primary-foreground" aria-label={`${c.unread} ${__("unread")}`}>
              {c.unread}
            </span>
          )}
        </span>
        {(c.tags?.length > 0 || depName) && (
          <span className="flex flex-wrap gap-1">
            {depName && <span className="truncate rounded-full bg-sky-100 px-1.5 text-[10px] leading-4 text-sky-800 dark:bg-sky-950 dark:text-sky-300">{depName}</span>}
            {(c.tags || []).slice(0, 3).map((t) => <span key={t} className="truncate rounded-full bg-muted px-1.5 text-[10px] leading-4 text-muted-foreground">{t}</span>)}
            {c.tags?.length > 3 && <span className="text-[10px] leading-4 text-muted-foreground">+{c.tags.length - 3}</span>}
          </span>
        )}
        </span>
      </button>
    </li>
  );
}

const FILE_ACCEPT = "image/jpeg,image/png,image/gif,image/webp,application/pdf";
const fileSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** A file in a message: image thumbnail (opens full size) or a download chip. */
function FileItem({ f }) {
  const [url, setUrl] = useState("");
  const image = f.mime?.startsWith("image/");
  useEffect(() => {
    if (!image) return undefined;
    let gone = false, made = "";
    chatFileUrl(f.url).then((u) => { made = u; if (!gone) setUrl(u); }).catch(() => {});
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [f.url, image]);
  const open = async () => {
    const u = url || (await chatFileUrl(f.url).catch(() => ""));
    if (!u) return;
    const a = document.createElement("a");
    a.href = u;
    if (image) a.target = "_blank"; else a.download = f.name;
    a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
  };
  if (image) {
    return (
      <button type="button" onClick={open} title={f.name} className="block w-56 max-w-full overflow-hidden rounded-xl bg-muted" style={{ aspectRatio: f.w && f.h ? `${f.w} / ${f.h}` : "4 / 3", maxHeight: 260 }}>
        {url && <img src={url} alt={f.name} className="size-full object-cover" />}
      </button>
    );
  }
  return (
    <button type="button" onClick={open} className="flex max-w-60 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm text-foreground hover:bg-accent">
      <FileText className="size-5 shrink-0 text-primary" />
      <span className="min-w-0 truncate">{f.name}</span>
      <span className="shrink-0 text-xs text-muted-foreground">{fileSize(f.size)}</span>
    </button>
  );
}

function Files({ m }) {
  if (!m.files?.items?.length) return null;
  return <span className="mb-1 flex flex-col gap-1">{m.files.items.map((f, i) => <FileItem key={i} f={f} />)}</span>;
}

function Message({ m, first = true, last = true, contactName = "" }) {
  const showBody = !m.files?.items?.length || !m.files.auto_body;
  if (m.is_internal) {
    return (
      <li className="mx-auto my-1 w-full max-w-[85%] rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
        <span className="mb-1 flex items-center gap-1 text-xs font-medium"><StickyNote className="size-3" />{m.sender === "system" ? __("Automatic note") : <>{__("Internal note")} · {m.name}</>} · {clockTime(m.created_at)}</span>
        <Files m={m} />
        {showBody && <span className="whitespace-pre-wrap break-words"><Linked text={m.body} /></span>}
      </li>
    );
  }
  const bot = m.sender === "bot";
  const agent = m.sender === "agent" || bot;
  const corner = agent ? (last ? "rounded-br-sm" : "rounded-r-md") : (last ? "rounded-bl-sm" : "rounded-l-md");
  return (
    <li className={`flex max-w-[75%] gap-2 ${agent ? "flex-row-reverse self-end" : "self-start"} ${first ? "mt-2" : "-mt-1.5"}`}>
      {!agent && (last ? <Avatar name={contactName} size="size-7" className="mt-auto text-[10px]" /> : <span className="size-7 shrink-0" />)}
      <span className={`flex min-w-0 flex-col ${agent ? "items-end" : "items-start"}`}>
        {first && agent && (
          <span className="mb-0.5 px-1 text-[11px] font-medium text-muted-foreground">
            {bot ? (<><span className="mr-1 rounded bg-violet-100 px-1 text-[10px] font-semibold uppercase text-violet-700 dark:bg-violet-950 dark:text-violet-300">AI</span>{__("Assistant")}</>) : m.name}
          </span>
        )}
        <Files m={m} />
        {showBody && (
          <span className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${corner} ${bot ? "bg-violet-600 text-white" : agent ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground"}`}>
            <Linked text={m.body} />
          </span>
        )}
        {last && (
          <span className="mt-0.5 px-1 text-[11px] text-muted-foreground">
            {clockTime(m.created_at)}{agent && m.read_at ? ` · ${__("Seen")}` : ""}
          </span>
        )}
      </span>
    </li>
  );
}

export default function Inbox() {
  const { toast } = useToast();
  const [filter, setFilter] = useState("open");
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("");
  const [knownTags, setKnownTags] = useState([]);
  // Departments (3.1): "" = all, "mine", "none" or an id. Remembered per browser.
  const [departments, setDepartments] = useState({ items: [], mine: [] });
  const [dept, setDeptState] = useState(() => localStorage.getItem("bcs-inbox-dept") ?? null);
  const setDept = (v) => { localStorage.setItem("bcs-inbox-dept", v); setDeptState(v); };
  const deptName = (id) => departments.items.find((d) => d.id === id)?.name || "";
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [thread, setThread] = useState(null);
  const [agents, setAgents] = useState([]);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState("reply");
  const [sending, setSending] = useState(false);
  const [notify, setNotify] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const [pickFirst, setPickFirst] = useState(0);
  // Set when the Inbox can't reach the API, so an error never looks like an empty inbox.
  const [apiError, setApiError] = useState(null);
  const apiErrorRef = useRef(null);
  apiErrorRef.current = apiError;
  // "/word" alone in the reply box opens saved replies filtered by "word".
  const slash = /^\/(\S*)$/.exec(draft);
  const slashQuery = slash ? slash[1] : null;
  const insertReply = (text) => {
    setDraft((d) => (/^\/\S*$/.test(d) || !d.trim() ? text : d.replace(/\s*$/, " ") + text));
    setTimeout(() => replyRef.current?.focus(), 0);
  };

  const lastMsgId = useRef(0);
  const cursor = useRef("");
  const unreadSeen = useRef({});
  const selectedRef = useRef(null);
  const filterRef = useRef(FILTERS[0]);
  const searchRef = useRef();
  const replyRef = useRef();
  const listRef = useRef();
  const itemsRef = useRef([]);
  itemsRef.current = items;
  selectedRef.current = selectedId;
  {
    const f = FILTERS.find((x) => x.id === filter);
    const d = dept || "";
    const dMatch = (c) => (d === "" ? true : d === "none" ? !c.department_id : d === "mine" ? (!departments.mine.length || !c.department_id || departments.mine.includes(c.department_id)) : c.department_id === Number(d));
    filterRef.current = {
      ...f,
      query: { ...f.query, ...(tag ? { tag } : {}), ...(d ? { department: d } : {}) },
      match: (c) => f.match(c) && (!tag || (c.tags || []).includes(tag)) && dMatch(c),
    };
  }

  const fail = useCallback((e) => toast({ title: __("Something went wrong"), description: e.message, variant: "destructive" }), [toast]);
  const [sendingTranscript, setSendingTranscript] = useState(false);
  const sendTranscript = (id, email) => {
    setSendingTranscript(true);
    chatApi(`/inbox/conversations/${id}/transcript`, { method: "POST" })
      .then(() => toast({ title: __("Transcript sent"), description: email }))
      .catch(fail)
      .finally(() => setSendingTranscript(false));
  };

  const [blocking, setBlocking] = useState(false);
  const setBlocked = (id, block) => {
    setBlocking(true);
    chatApi(`/inbox/conversations/${id}/block`, { method: block ? "POST" : "DELETE" })
      .then((d) => {
        setThread((t) => (t && t.conversation.id === id ? { ...t, blocked: d.blocked, conversation: d.conversation || t.conversation } : t));
        if (d.conversation) setItems((cur) => (filterRef.current.match(d.conversation) ? cur.map((c) => (c.id === id ? d.conversation : c)) : cur.filter((c) => c.id !== id)));
        toast({ title: block ? __("Visitor blocked") : __("Visitor unblocked"), description: block ? __("They can't start new chats. This chat moved to Spam.") : undefined });
      })
      .catch(fail)
      .finally(() => setBlocking(false));
  };

  /* Debounced search. */
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  /* Load the list for the current filter and search. */
  const loadList = useCallback((before = "") => {
    setLoading(true);
    chatApi("/inbox/conversations", { query: { ...filterRef.current.query, search: query, before, limit: 30 } })
      .then((d) => {
        setItems((cur) => (before ? cur.concat(d.items) : d.items));
        setNext(d.next);
        d.items.forEach((c) => (unreadSeen.current[c.id] = c.unread));
        setApiError(null);
      })
      .catch(setApiError)
      .finally(() => setLoading(false));
  }, [query, tag, dept, fail]);

  useEffect(() => { if (dept !== null) loadList(); }, [filter, query, tag, dept, loadList]);
  useEffect(() => {
    chatApi("/inbox/departments")
      .then((d) => {
        setDepartments(d);
        // First visit: agents in a department start on their own departments.
        setDeptState((cur) => {
          const valid = cur === "" || cur === "mine" || cur === "none" || d.items.some((x) => String(x.id) === cur);
          return cur !== null && valid ? cur : d.mine.length ? "mine" : "";
        });
      })
      .catch(() => setDeptState((cur) => cur ?? ""));
  }, []);
  useEffect(() => { chatApi("/inbox/agents").then(setAgents).catch(() => {}); }, []);
  useEffect(() => { chatApi("/inbox/tags").then(setKnownTags).catch(() => {}); }, []);
  const setTags = (tags) => {
    update({ tags });
    setKnownTags((k) => [...new Set([...tags, ...k])]);
  };

  /* Links from notification emails: #/inbox?c=123 opens that conversation. */
  const location = useLocation();
  useEffect(() => {
    const c = Number(new URLSearchParams(location.search).get("c"));
    if (c > 0) openConversation(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  /* Open a conversation. */
  const openConversation = useCallback((id) => {
    setSelectedId(id);
    setThread(null);
    setDraft("");
    lastMsgId.current = 0;
    chatApi(`/inbox/conversations/${id}`)
      .then((d) => {
        if (selectedRef.current !== id) return;
        setThread(d);
        lastMsgId.current = d.messages.reduce((m, x) => Math.max(m, x.id), 0);
        if (d.conversation.unread > 0) {
          chatApi(`/inbox/conversations/${id}/read`, { method: "POST" }).catch(() => {});
          setItems((cur) => cur.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
          unreadSeen.current[id] = 0;
        }
        setTimeout(() => replyRef.current?.focus(), 0);
      })
      .catch(fail);
  }, [fail]);

  /* Scroll the thread to the newest message. */
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread?.messages?.length, selectedId]);

  const fetchNewMessages = useCallback((id) => {
    chatApi(`/inbox/conversations/${id}/messages`, { query: { after: lastMsgId.current } })
      .then((d) => {
        if (selectedRef.current !== id || !d.messages.length) return;
        lastMsgId.current = d.messages.reduce((m, x) => Math.max(m, x.id), lastMsgId.current);
        setThread((t) => {
          if (!t) return t;
          const have = new Set(t.messages.map((m) => m.id));
          return { ...t, messages: t.messages.concat(d.messages.filter((m) => !have.has(m.id))) };
        });
        if (document.visibilityState === "visible" && d.messages.some((m) => m.sender === "contact")) {
          chatApi(`/inbox/conversations/${id}/read`, { method: "POST" }).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  /* The poll loop: changed conversations + unread total. */
  useEffect(() => {
    let stop = false;
    let timer;
    const tick = () => {
      chatApi("/inbox/poll", { query: cursor.current ? { since: cursor.current } : {} })
        .then((d) => {
          if (stop) return;
          cursor.current = d.cursor;
          showUnread(d.unread_total);
          if (apiErrorRef.current) { // Back online: clear the warning and reload the list.
            setApiError(null);
            loadList();
          }
          const f = filterRef.current;
          const fresh = [];
          // Work from the current list directly (not inside a state updater,
          // which React may run later or twice), then set the result.
          {
            const list = itemsRef.current.slice();
            d.conversations.forEach((c) => {
              const i = list.findIndex((x) => x.id === c.id);
              const fits = f.match(c) && !query;
              const viewing = c.id === selectedRef.current && document.visibilityState === "visible";
              const row = viewing ? { ...c, unread: 0 } : c;
              if (i >= 0) {
                if (f.match(c)) list[i] = row;
                else list.splice(i, 1);
              } else if (fits) {
                list.push(row);
              }
              const before = unreadSeen.current[c.id] ?? 0;
              if (c.unread > before && !viewing) fresh.push(c);
              unreadSeen.current[c.id] = row.unread;
            });
            if (d.conversations.length) {
              list.sort(byActivity);
              itemsRef.current = list;
              setItems(list);
            }
          }
          if (d.conversations.some((c) => c.id === selectedRef.current)) {
            fetchNewMessages(selectedRef.current);
            const updated = d.conversations.find((c) => c.id === selectedRef.current);
            setThread((t) => (t ? { ...t, conversation: { ...t.conversation, ...updated, unread: 0 } } : t));
          }
          if (fresh.length) {
            beep();
            if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.visibilityState !== "visible") {
              fresh.forEach((c) => {
                const n = new Notification(`${__("New message from")} ${contactLabel(c)}`, { body: c.preview, tag: `bcs-${c.id}` });
                n.onclick = () => { window.focus(); openConversation(c.id); n.close(); };
              });
            }
          }
        })
        .catch((e) => { if (!stop) setApiError(e); })
        .finally(() => {
          if (!stop) timer = setTimeout(tick, document.visibilityState === "visible" ? POLL_VISIBLE : POLL_HIDDEN);
        });
    };
    tick();
    return () => { stop = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, fetchNewMessages, openConversation]);

  /* Actions. */
  const update = (changes) => {
    const id = selectedId;
    chatApi(`/inbox/conversations/${id}`, { method: "PATCH", body: changes })
      .then((d) => {
        setThread((t) => (t ? { ...t, conversation: d.conversation } : t));
        setItems((cur) => (filterRef.current.match(d.conversation) ? cur.map((c) => (c.id === id ? d.conversation : c)) : cur.filter((c) => c.id !== id)));
      })
      .catch(fail);
  };

  const send = (e) => {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || !thread || sending) return;
    setSending(true);
    const internal = mode === "note";
    chatApi(`/inbox/conversations/${selectedId}/messages`, { method: "POST", body: { message: body, is_internal: internal } })
      .then((d) => {
        lastMsgId.current = Math.max(lastMsgId.current, d.message.id);
        setThread((t) => ({
          ...t,
          messages: t.messages.concat(d.message),
          conversation: internal ? t.conversation : { ...t.conversation, assignee_id: t.conversation.assignee_id || userId, preview: body },
        }));
        setDraft("");
      })
      .catch(fail)
      .finally(() => { setSending(false); replyRef.current?.focus(); });
  };

  /* Send a file; the draft becomes its caption. */
  const sendFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !thread || sending) return;
    setSending(true);
    const internal = mode === "note";
    const caption = draft.trim();
    chatUpload(`/inbox/conversations/${selectedId}/files`, { file, message: caption, is_internal: internal ? "1" : "0" })
      .then((d) => {
        lastMsgId.current = Math.max(lastMsgId.current, d.message.id);
        setThread((t) => ({
          ...t,
          messages: t.messages.concat(d.message),
          conversation: internal ? t.conversation : { ...t.conversation, assignee_id: t.conversation.assignee_id || userId, preview: d.message.body },
        }));
        setDraft("");
      })
      .catch(fail)
      .finally(() => { setSending(false); replyRef.current?.focus(); });
  };

  /* Keyboard: j/k move, e resolve, / search, r reply. */
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement)) return;
      const idx = items.findIndex((c) => c.id === selectedId);
      if (e.key === "j" && items[idx + 1]) openConversation(items[idx + 1].id);
      else if (e.key === "k" && idx > 0) openConversation(items[idx - 1].id);
      else if (e.key === "e" && thread) update({ status: thread.conversation.status === "resolved" ? "open" : "resolved" });
      else if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === "r" && thread) { e.preventDefault(); replyRef.current?.focus(); }
      else return;
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const conv = thread?.conversation;
  const agentById = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, a])), [agents]);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-3 p-4 md:p-6">
      {apiError && (() => {
        const info = describeApiError(apiError);
        return (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <span className="flex-1">{info.text}</span>
            {info.link && <Button asChild size="sm"><a href={info.link}>{info.linkText}</a></Button>}
            {info.reload && <Button size="sm" onClick={() => window.location.reload()}>{__("Reload")}</Button>}
            {info.retry && <Button size="sm" variant="outline" onClick={() => loadList()}>{__("Retry")}</Button>}
          </div>
        );
      })()}
      {!chatEnabled && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
          <span className="flex-1">{__("Live chat is off, so visitors can't start new chats.")}</span>
          {canManageOptions && <Button asChild size="sm"><Link to="/live-chat">{__("Turn on live chat")}</Link></Button>}
        </div>
      )}

      <div className="grid h-[calc(100vh-150px)] min-h-[520px] overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[300px_1fr] xl:grid-cols-[320px_1fr_280px]">
        {/* Conversation list */}
        <section aria-label={__("Conversations")} className={`flex min-h-0 flex-col border-r border-border ${selectedId ? "hidden md:flex" : "flex"}`}>
          <div className="flex flex-col gap-2 border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={__("Search name, email or message")}
                aria-label={__("Search conversations")}
                className="h-9 w-full rounded-md border border-input bg-card pl-8 pr-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div role="tablist" aria-label={__("Filter")} className="flex gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.id}
                  onClick={() => { setFilter(f.id); setSelectedId(null); setThread(null); }}
                  className={`flex-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors ${filter === f.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {departments.items.length > 0 && (
              <select
                value={dept ?? ""}
                onChange={(e) => { setDept(e.target.value); setSelectedId(null); setThread(null); }}
                aria-label={__("Department")}
                className="h-8 w-full rounded-md border border-input bg-card px-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">{__("All departments")}</option>
                {departments.mine.length > 0 && <option value="mine">{__("My departments")}</option>}
                {departments.items.map((d) => <option key={d.id} value={String(d.id)}>{d.name}</option>)}
                <option value="none">{__("No department")}</option>
              </select>
            )}
            {tag && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Tag className="size-3.5" />{__("Tag")}:
                <TagChip tag={tag} active onRemove={() => setTag("")} />
              </div>
            )}
            {notify === "default" && (
              <button type="button" onClick={() => Notification.requestPermission().then(setNotify)} className="flex items-center gap-1.5 self-start text-xs text-primary hover:underline">
                <Bell className="size-3.5" />{__("Turn on desktop notifications")}
              </button>
            )}
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto" aria-busy={loading}>
            {items.map((c) => <ConversationItem key={c.id} c={c} active={c.id === selectedId} onSelect={openConversation} depName={departments.items.length > 1 ? deptName(c.department_id) : ""} />)}
            {!loading && !items.length && !apiError && (
              <li className="flex flex-col items-center gap-2 px-6 py-16 text-center text-sm text-muted-foreground">
                <InboxIcon className="size-8 opacity-50" />
                {query || tag ? __("No conversations match your search.") : __("No conversations here yet.")}
              </li>
            )}
            {next && (
              <li className="p-3 text-center">
                <Button variant="outline" size="sm" disabled={loading} onClick={() => loadList(next)}>{__("Load more")}</Button>
              </li>
            )}
          </ul>
        </section>

        {/* Thread */}
        <section aria-label={__("Conversation")} className={`min-h-0 flex-col ${selectedId ? "flex" : "hidden md:flex"}`}>
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-sm text-muted-foreground">
              <InboxIcon className="size-10 opacity-40" />
              <p>{__("Pick a conversation to read and reply.")}</p>
              <p className="text-xs">{__("Shortcuts: j / k to move, r to reply, e to resolve, / to search.")}</p>
            </div>
          ) : !thread ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">{__("Loading…")}</div>
          ) : (
            <>
              <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
                <button type="button" className="md:hidden" onClick={() => setSelectedId(null)} aria-label={__("Back to conversations")}><ArrowLeft className="size-5" /></button>
                {/* On phones the name gets its own row; the controls wrap below it. */}
                <Avatar name={contactLabel(conv)} className="hidden sm:flex" />
                <div className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] md:basis-0">
                  <h2 className="m-0 flex items-center gap-2 text-base font-semibold text-foreground"><span className="truncate">{contactLabel(conv)}</span><StatusBadge status={conv.status} /></h2>
                  {conv.source_url && <p className="m-0 truncate text-xs text-muted-foreground">{__("Started on")} {conv.source_url}</p>}
                </div>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="hidden sm:inline">{__("Assigned to")}</span>
                  <select
                    value={conv.assignee_id || 0}
                    onChange={(e) => update({ assignee_id: Number(e.target.value) })}
                    aria-label={__("Assigned to")}
                    className="h-8 rounded-md border border-input bg-card px-2 text-sm text-foreground"
                  >
                    <option value={0}>{__("Nobody")}</option>
                    {agents.map((a) => <option key={a.id} value={a.id}>{a.me ? `${a.name} (${__("me")})` : a.name}</option>)}
                  </select>
                </label>
                {conv.status === "resolved" || conv.status === "spam" ? (
                  <Button size="sm" variant="outline" onClick={() => update({ status: "open" })}><RotateCcw />{__("Reopen")}</Button>
                ) : (
                  <Button size="sm" onClick={() => update({ status: "resolved" })}><CheckCircle2 />{__("Resolve")}</Button>
                )}
                {conv.status !== "spam" && (
                  <Button size="sm" variant="ghost" onClick={() => update({ status: "spam" })} title={__("Mark as spam")} aria-label={__("Mark as spam")}><ShieldAlert /></Button>
                )}
              </header>

              <ul ref={listRef} className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto bg-muted/60 p-4" aria-live="polite">
                {withLayout(thread.messages).map((row) => row.divider ? (
                  <li key={row.key} className="my-2 flex items-center gap-3 text-[11px] font-medium text-muted-foreground" role="separator">
                    <span className="h-px flex-1 bg-border" />{row.label}<span className="h-px flex-1 bg-border" />
                  </li>
                ) : (
                  <Message key={row.m.id} m={row.m} first={row.first} last={row.last} contactName={contactLabel(conv)} />
                ))}
              </ul>

              <form onSubmit={send} className={`border-t border-border p-3 ${mode === "note" ? "bg-amber-50 dark:bg-amber-950/40" : ""}`}>
                <div className="mb-2 flex items-center gap-1" role="tablist" aria-label={__("Message type")}>
                  {[["reply", __("Reply"), Send], ["note", __("Internal note"), StickyNote]].map(([id, label, Icon]) => (
                    <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => { setMode(id); replyRef.current?.focus(); }}
                      className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${mode === id ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent"}`}>
                      <Icon className="size-3.5" />{label}
                    </button>
                  ))}
                  <span className="ml-auto">
                    <SavedReplies contact={thread.contact} onInsert={insertReply} slashQuery={slashQuery} pickFirst={pickFirst} />
                  </span>
                </div>
                <div className="flex items-end gap-2">
                  <textarea
                    ref={replyRef}
                    rows={2}
                    value={draft}
                    maxLength={5000}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      // A bare "/shortcut" picks a saved reply instead of being sent.
                      if (slashQuery !== null && IS_PRO) setPickFirst((n) => n + 1);
                      else send(e);
                    }}
                    placeholder={mode === "note" ? __("Only your team sees notes") : __("Write a reply… (Enter to send, Shift+Enter for a new line)")}
                    aria-label={mode === "note" ? __("Internal note") : __("Reply")}
                    className="max-h-40 min-h-[44px] flex-1 resize-y rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                  />
                  <label className={`flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-within:ring-2 focus-within:ring-ring ${sending ? "pointer-events-none opacity-50" : ""}`} title={__("Attach a file (images or PDF)")}>
                    <input type="file" accept={FILE_ACCEPT} onChange={sendFile} className="sr-only" aria-label={__("Attach a file")} disabled={sending} />
                    <Paperclip className="size-4" />
                  </label>
                  <Button type="submit" disabled={!draft.trim() || sending}>{mode === "note" ? __("Add note") : __("Send")}</Button>
                </div>
              </form>
            </>
          )}
        </section>

        {/* Contact */}
        <aside aria-label={__("Contact")} className="hidden min-h-0 flex-col gap-4 overflow-y-auto border-l border-border p-4 text-sm xl:flex">
          {!thread && (
            <p className="m-0 mt-10 text-center text-xs text-muted-foreground">{__("Visitor details show here when you open a conversation.")}</p>
          )}
          {thread && (
            <>
              <div className="flex flex-col items-center gap-2 border-b border-border pb-4 text-center">
                <Avatar name={contactLabel(conv)} size="size-14" className="text-base" />
                <h3 className="m-0 text-sm font-semibold text-foreground">{contactLabel(conv)}</h3>
                {thread.contact?.email && (
                  <a href={`mailto:${thread.contact.email}`} className="flex max-w-full items-center gap-1.5 break-all text-xs text-primary hover:underline"><Mail className="size-3.5 shrink-0" />{thread.contact.email}</a>
                )}
              </div>
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
                <dt className="text-muted-foreground">{__("First seen")}</dt><dd className="m-0">{clockTime(thread.contact?.first_seen)}</dd>
                <dt className="text-muted-foreground">{__("Last seen")}</dt><dd className="m-0">{clockTime(thread.contact?.last_seen)}</dd>
                <dt className="text-muted-foreground">{__("Status")}</dt><dd className="m-0 capitalize">{conv.status}</dd>
                {departments.items.length > 0 && (<>
                  <dt className="text-muted-foreground">{__("Department")}</dt>
                  <dd className="m-0">
                    <select value={conv.department_id || 0} onChange={(e) => update({ department_id: Number(e.target.value) })} aria-label={__("Move to department")} className="w-full rounded border border-input bg-card px-1 py-0.5 text-xs text-foreground">
                      <option value={0}>{__("None")}</option>
                      {departments.items.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </dd>
                </>)}
                <dt className="text-muted-foreground">{__("Assigned")}</dt><dd className="m-0">{agentById[conv.assignee_id]?.name || __("Nobody")}</dd>
                {conv.rating && (<><dt className="text-muted-foreground">{__("Rating")}</dt><dd className="m-0 flex items-center gap-1.5"><RatingIcon rating={conv.rating} />{conv.rating === "good" ? __("Good") : __("Bad")}</dd></>)}
              </dl>
              {conv.source_url && (
                <a href={conv.source_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 break-all text-xs text-primary hover:underline">
                  <ExternalLink className="size-3.5 shrink-0" />{conv.source_url}
                </a>
              )}
              <TagEditor tags={conv.tags || []} known={knownTags} onChange={setTags} onFilter={(t) => { setTag(t); setSelectedId(null); setThread(null); }} />
              {thread.contact?.email && (
                <Button type="button" variant="outline" size="sm" className="w-full" disabled={sendingTranscript} onClick={() => sendTranscript(conv.id, thread.contact.email)}>
                  <Mail className="size-3.5" />{__("Email transcript")}
                </Button>
              )}
              {thread.blocked ? (
                <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Ban className="size-3.5 text-red-600" />{__("This visitor is blocked.")}
                  <button type="button" className="text-primary hover:underline disabled:opacity-50" disabled={blocking} onClick={() => setBlocked(conv.id, false)}>{__("Unblock")}</button>
                </p>
              ) : thread.can_block ? (
                <Button type="button" variant="ghost" size="sm" className="w-full text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950" disabled={blocking} onClick={() => setBlocked(conv.id, true)} title={__("Moves this chat to Spam and stops new chats from this visitor's email address, and from their network address for 7 days.")}>
                  <Ban className="size-3.5" />{__("Block visitor")}
                </Button>
              ) : null}
              {thread.extra?.orders && (
                <div>
                  <h4 className="m-0 mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><ShoppingBag className="size-3.5" />{__("Orders")}</h4>
                  {thread.extra.orders.length ? (
                    <ul className="m-0 flex list-none flex-col gap-1 p-0">
                      {thread.extra.orders.map((o) => (
                        <li key={o.number}>
                          <a href={o.url} target="_blank" rel="noopener noreferrer" className="block rounded-md px-2 py-1.5 hover:bg-accent">
                            <span className="flex justify-between gap-2 text-xs text-foreground"><span className="font-medium">#{o.number}</span><span>{o.total}</span></span>
                            <span className="text-[11px] text-muted-foreground">{o.status} · {shortTime(o.date)} · {o.items} {o.items === 1 ? __("item") : __("items")}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 text-xs text-muted-foreground">{__("No orders with this email.")}</p>
                  )}
                </div>
              )}
              {thread.history?.length > 0 && (
                <div>
                  <h4 className="m-0 mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{__("Earlier conversations")}</h4>
                  <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {thread.history.map((h) => (
                      <li key={h.id}>
                        <button type="button" onClick={() => openConversation(h.id)} className="w-full rounded-md px-2 py-1.5 text-left hover:bg-accent">
                          <span className="block truncate text-xs text-foreground">{h.preview}</span>
                          <span className="text-[11px] text-muted-foreground">{shortTime(h.last_message_at)} · {h.status}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
