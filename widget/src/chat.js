// The chat window. Loaded by launcher.js on first use and mounted inside the
// launcher's shadow root, so theme CSS can't reach it.
import { h, render } from "preact";
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "preact/hooks";
import css from "./chat.css?inline";
import { api, upload, fileUrl } from "./api.js";
import { isOpen as hoursOpen } from "./hours.js";
import { loadSession, saveSession, updateSession } from "./session.js";
import { SEND_ICON, CLOSE_ICON, CHANNEL_ICONS, LINK_ICON, CLIP_ICON, FILE_ICON } from "./icons.js";

const POLL_OPEN_MS = 3000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;

function Icon({ svg, className }) {
  // Static SVG strings from icons.js only.
  return h("span", { class: "icon " + (className || ""), dangerouslySetInnerHTML: { __html: svg } });
}

/** Text with http(s) links made clickable. Everything else is escaped by Preact. */
function Linked({ text }) {
  const out = [];
  let last = 0;
  String(text).replace(URL_RE, (url, _g, offset) => {
    if (offset > last) out.push(text.slice(last, offset));
    out.push(h("a", { href: url, target: "_blank", rel: "noopener noreferrer nofollow ugc" }, url));
    last = offset + url.length;
    return url;
  });
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function timeOf(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  } catch (e) {
    return "";
  }
}

function sizeLabel(n) {
  return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
}

/** One file in a message. Loaded with the conversation token, shown from a local object URL. */
function FileItem({ f, cfg, src }) {
  const [url, setUrl] = useState(f.local || "");
  const [failed, setFailed] = useState(false);
  const image = f.mime && f.mime.indexOf("image/") === 0;
  useEffect(() => {
    if (f.local || !image || !src) return;
    let gone = false, made = "";
    fileUrl(cfg, src.path, src.token).then((u) => { made = u; if (!gone) setUrl(u); }).catch(() => !gone && setFailed(true));
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [src && src.path]);
  const download = () => {
    const go = (u) => { const a = document.createElement("a"); a.href = u; a.download = f.name; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); };
    if (url) return go(url);
    if (src) fileUrl(cfg, src.path, src.token).then((u) => { go(u); setTimeout(() => URL.revokeObjectURL(u), 10000); }).catch(() => setFailed(true));
  };
  if (image && !failed) {
    const ratio = f.w && f.h ? f.w + " / " + f.h : "4 / 3";
    return h("button", { type: "button", class: "file-img", onClick: download, title: cfg.i18n.download + " " + f.name, style: { aspectRatio: ratio } },
      url ? h("img", { src: url, alt: f.name }) : null);
  }
  return h("button", { type: "button", class: "file-doc", onClick: download, title: cfg.i18n.download },
    h(Icon, { svg: FILE_ICON }),
    h("span", { class: "file-name" }, f.name),
    f.size ? h("span", { class: "file-size" }, sizeLabel(f.size)) : null);
}

function Message({ m, cfg, onRetry, session }) {
  const mine = m.sender === "contact";
  const files = m.files && m.files.items && m.files.items.length ? m.files : null;
  const showBody = !files || !files.auto_body;
  return h("li", { class: "msg " + (mine ? "mine" : "theirs") + (m.failed ? " failed" : "") },
    !mine && m.name ? h("span", { class: "who" }, m.name) : null,
    files ? h("div", { class: "files" }, files.items.map((f, i) => h(FileItem, {
      key: i, f, cfg,
      src: session && typeof m.id === "number" ? { path: "conversations/" + session.id + "/files/" + m.id + "/" + i, token: session.token } : null,
    }))) : null,
    showBody ? h("div", { class: "bubble" }, h(Linked, { text: m.body })) : null,
    h("span", { class: "meta" },
      m.failed
        ? h("button", { type: "button", class: "retry", onClick: () => onRetry(m) }, cfg.i18n.errorGeneric)
        : m.pending ? "…" : timeOf(m.created_at))
  );
}

function Channels({ cfg }) {
  if (!cfg.channels || !cfg.channels.length) return null;
  return h("div", { class: "channels" },
    h("span", null, cfg.i18n.orChannels),
    cfg.channels.map((c) =>
      h("a", { class: "channel " + c.type, href: c.url, target: "_blank", rel: "noopener noreferrer", "aria-label": c.label, title: c.label },
        h(Icon, { svg: CHANNEL_ICONS[c.type] || LINK_ICON })))
  );
}

function PreChat({ cfg, away, onStart, error, busy, initial }) {
  const pre = initial || {};
  const [name, setName] = useState(pre.name || "");
  const [email, setEmail] = useState(pre.email || "");
  const [message, setMessage] = useState(pre.message || "");
  const [consent, setConsent] = useState(false);
  const deps = cfg.departments || [];
  const [department, setDepartment] = useState(deps.some((d) => d.id === pre.department) ? String(pre.department) : "");
  const [website, setWebsite] = useState(""); // Honeypot.
  // How long the form was open: bots fill it in at once. Not sent when the
  // site prefilled the message, which a visitor may send right away.
  const openedAt = useRef(pre.message ? 0 : Date.now());
  const [invalid, setInvalid] = useState({});
  const askName = cfg.prechat.name !== "off";
  const askEmail = cfg.prechat.email !== "off" || away;
  const nameRequired = cfg.prechat.name === "required";
  const emailRequired = cfg.prechat.email === "required" || away;
  const first = useRef();
  // Not in the admin preview: it would pull focus from the field being edited.
  useEffect(() => { if (!cfg.preview && first.current) first.current.focus(); }, []);

  const submit = (e) => {
    e.preventDefault();
    const bad = {};
    if (nameRequired && !name.trim()) bad.name = cfg.i18n.required;
    if (emailRequired && !email.trim()) bad.email = cfg.i18n.required;
    else if (email.trim() && !EMAIL_RE.test(email.trim())) bad.email = cfg.i18n.errorEmail;
    if (!message.trim()) bad.message = cfg.i18n.required;
    if (deps.length && !department) bad.department = cfg.i18n.required;
    if (cfg.consent && !consent) bad.consent = cfg.i18n.consentNeed;
    setInvalid(bad);
    if (Object.keys(bad).length) return;
    const data = { name: name.trim(), email: email.trim(), message, website };
    if (department) data.department_id = Number(department);
    if (openedAt.current) data.elapsed = Date.now() - openedAt.current;
    onStart(data);
  };

  const field = (id, label, input) =>
    h("label", { class: "field" + (invalid[id] ? " invalid" : "") },
      h("span", null, label),
      input,
      invalid[id] ? h("small", { role: "alert" }, invalid[id]) : null);

  return h("form", { class: "prechat", onSubmit: submit, noValidate: true },
    askName && field("name", cfg.i18n.name, h("input", { ref: first, type: "text", autocomplete: "name", value: name, onInput: (e) => setName(e.target.value), required: nameRequired, "aria-invalid": !!invalid.name })),
    askEmail && field("email", cfg.i18n.email, h("input", { ref: askName ? null : first, type: "email", autocomplete: "email", value: email, onInput: (e) => setEmail(e.target.value), required: emailRequired, "aria-invalid": !!invalid.email })),
    deps.length ? field("department", cfg.i18n.department, h("select", { value: department, onChange: (e) => setDepartment(e.target.value), required: true, "aria-invalid": !!invalid.department },
      h("option", { value: "" }, cfg.i18n.departmentPick),
      deps.map((d) => h("option", { key: d.id, value: String(d.id) }, d.name)))) : null,
    field("message", cfg.i18n.message, h("textarea", { ref: askName || askEmail ? null : first, rows: 3, value: message, onInput: (e) => setMessage(e.target.value), maxLength: 5000, required: true, "aria-invalid": !!invalid.message })),
    h("input", { class: "hp", type: "text", tabIndex: -1, autocomplete: "off", "aria-hidden": "true", value: website, onInput: (e) => setWebsite(e.target.value), name: "website" }),
    cfg.consent ? h("label", { class: "consent" + (invalid.consent ? " invalid" : "") },
      h("input", { type: "checkbox", checked: consent, onChange: (e) => setConsent(e.target.checked) }),
      h("span", null, cfg.consent),
      invalid.consent ? h("small", { role: "alert" }, invalid.consent) : null) : null,
    error ? h("p", { class: "error", role: "alert" }, error) : null,
    h("button", { class: "primary", type: "submit", disabled: busy }, cfg.i18n.start)
  );
}

/** "How was this chat?" after a chat is resolved: thumbs up/down, then an optional comment. */
function Rating({ cfg, session, onDone }) {
  const [pick, setPick] = useState(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef();
  useEffect(() => {
    const t = box.current && box.current.querySelector("textarea");
    if (t) t.focus();
  }, [pick]);
  const send = (withComment) => {
    setBusy(true);
    setError("");
    api(cfg, "conversations/" + session.id + "/rating", { method: "POST", token: session.token, body: { rating: pick, comment: withComment ? comment : "" } })
      .then(() => onDone(pick))
      .catch((e) => {
        if (e.code === "bcs_already_rated") return onDone(pick); // Rated in another tab.
        if (e.code === "bcs_cannot_rate") return onDone(null); // Reopened or switched off meanwhile: no thank-you.
        setBusy(false);
        setError(e.status === 429 ? cfg.i18n.errorRate : cfg.i18n.errorGeneric);
      });
  };
  if (!pick) {
    return h("div", { class: "rate", role: "group", "aria-label": cfg.i18n.rateAsk },
      h("p", null, cfg.i18n.rateAsk),
      h("div", { class: "rate-btns" },
        h("button", { type: "button", class: "rate-btn", onClick: () => setPick("good") }, h("span", { "aria-hidden": "true" }, "\u{1F44D}"), " ", cfg.i18n.rateGood),
        h("button", { type: "button", class: "rate-btn", onClick: () => setPick("bad") }, h("span", { "aria-hidden": "true" }, "\u{1F44E}"), " ", cfg.i18n.rateBad)));
  }
  return h("form", { class: "rate", ref: box, onSubmit: (e) => { e.preventDefault(); send(true); } },
    h("label", { class: "field" },
      h("span", null, cfg.i18n.rateComment),
      h("textarea", { rows: 2, maxLength: 1000, value: comment, onInput: (e) => setComment(e.target.value) })),
    error ? h("p", { class: "error", role: "alert" }, error) : null,
    h("div", { class: "rate-row" },
      h("button", { type: "button", class: "rate-skip", disabled: busy, onClick: () => send(false) }, cfg.i18n.rateSkip),
      h("button", { type: "submit", class: "primary", disabled: busy }, cfg.i18n.rateSend)));
}

/** "Email me this chat": to the address the visitor gave, or one they add here. */
function TranscriptLink({ cfg, session, emit }) {
  const [state, setState] = useState("idle"); // idle | ask | busy | sent
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const input = useRef();
  useEffect(() => { if (state === "ask" && input.current) input.current.focus(); }, [state]);
  const send = (withEmail) => {
    setState("busy");
    setError("");
    api(cfg, "conversations/" + session.id + "/transcript", { method: "POST", token: session.token, body: withEmail ? { email: email.trim() } : {} })
      .then(() => { setState("sent"); emit("transcript_sent"); })
      .catch((e) => {
        if (e.code === "bcs_no_email") return setState("ask");
        setError(e.message || cfg.i18n.errorGeneric);
        setState(withEmail ? "ask" : "idle");
      });
  };
  if (state === "sent") return h("p", { class: "note", role: "status" }, cfg.i18n.transcriptSent);
  if (state === "ask") {
    return h("form", { class: "transcript-ask", noValidate: true, onSubmit: (e) => {
      e.preventDefault();
      if (!EMAIL_RE.test(email.trim())) return setError(cfg.i18n.errorEmail);
      send(true);
    } },
      h("label", { class: "field" + (error ? " invalid" : "") },
        h("span", null, cfg.i18n.transcriptWhere),
        h("input", { ref: input, type: "email", autocomplete: "email", value: email, onInput: (e) => { setEmail(e.target.value); setError(""); }, "aria-invalid": !!error }),
        error ? h("small", { role: "alert" }, error) : null),
      h("button", { type: "submit", class: "primary" }, cfg.i18n.transcriptSend));
  }
  return h("p", { class: "note transcript" },
    h("button", { type: "button", class: "linkish", disabled: state === "busy", onClick: () => send(false) }, cfg.i18n.transcript),
    error ? h("small", { class: "error", role: "alert" }, " " + error) : null);
}

// Pages cached before an update may carry a config without the newest texts.
const TEXT_3_2 = {
  person: "Talk to a person",
  emailAsk: "Leave your email, so our answer reaches you if you close this page.",
  emailSave: "Save",
  emailSkip: "No thanks",
  emailSaved: "Thanks! We'll email you our answer.",
};
const text = (cfg, key) => cfg.i18n[key] || TEXT_3_2[key];

/** The chat waits for the team and has no email address: offer to leave one. */
function EmailAsk({ cfg, session, onDone }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return setError(cfg.i18n.errorEmail);
    setBusy(true);
    setError("");
    api(cfg, "conversations/" + session.id + "/email", { method: "POST", token: session.token, body: { email: email.trim() } })
      .then(() => onDone(true))
      .catch((err) => {
        if (err.code === "bcs_has_email") return onDone(true); // Left in another tab.
        setBusy(false);
        setError(err.status === 429 ? cfg.i18n.errorRate : err.status ? err.message : cfg.i18n.errorGeneric);
      });
  };
  return h("form", { class: "email-ask", noValidate: true, onSubmit: save },
    h("label", { class: "field" + (error ? " invalid" : "") },
      h("span", null, text(cfg, "emailAsk")),
      h("input", { type: "email", autocomplete: "email", placeholder: cfg.i18n.email, value: email, onInput: (e) => { setEmail(e.target.value); setError(""); }, "aria-invalid": !!error }),
      error ? h("small", { role: "alert" }, error) : null),
    h("div", { class: "rate-row" },
      h("button", { type: "button", class: "rate-skip", disabled: busy, onClick: () => onDone(false) }, text(cfg, "emailSkip")),
      h("button", { type: "submit", class: "primary", disabled: busy }, text(cfg, "emailSave"))));
}

function App({ cfg, store }) {
  const [open, setOpen] = useState(store.open);
  const preview = !!cfg.preview;
  const [session, setSession] = useState(preview ? null : loadSession());
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("open");
  const [rating, setRating] = useState(null);
  const [rated, setRated] = useState(false); // Rated in this window: show a thank-you.
  const [person, setPerson] = useState(false); // An assistant is answering: offer "Talk to a person".
  const [asking, setAsking] = useState(false); // That request is on its way.
  const [askEmail, setAskEmail] = useState(false);
  const [emailSaved, setEmailSaved] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const away = !hoursOpen(cfg.hours, cfg.timezone);
  const listRef = useRef();
  const inputRef = useRef();
  const lastId = useRef(0);
  const tmp = useRef(0);
  const loaded = useRef(false); // First fetch of a thread: history, not new replies.
  const [prefillRev, setPrefillRev] = useState(0);
  const emit = store.emit || (() => {});

  // Layout effect runs during the commit, so a toggle right after mount isn't lost.
  useLayoutEffect(() => {
    store.set = setOpen;
    store.refill = () => setPrefillRev((n) => n + 1);
    if (store.open) setOpen(true);
  }, []);

  const errorText = (e) => (e && e.status === 429 ? cfg.i18n.errorRate : (e && e.message) || cfg.i18n.errorGeneric);

  const resetSession = () => {
    saveSession(null);
    setSession(null);
    setMessages([]);
    lastId.current = 0;
    loaded.current = false;
    setPerson(false);
    setAskEmail(false);
    setEmailSaved(false);
  };

  // What the server says about the chat as a whole.
  const applyConversation = (c) => {
    setStatus(c ? c.status : "open");
    setRating(c ? c.rating || null : null);
    setPerson(!!(c && c.person));
    setAskEmail(!!(c && c.ask_email));
  };

  const merge = useCallback((incoming) => {
    if (!incoming || !incoming.length) return;
    setMessages((cur) => {
      const seen = new Set(cur.filter((m) => typeof m.id === "number").map((m) => m.id));
      const add = incoming.filter((m) => !seen.has(m.id));
      add.forEach((m) => { if (m.id > lastId.current) lastId.current = m.id; });
      return add.length ? cur.concat(add) : cur;
    });
  }, []);

  // Load and poll while open.
  useEffect(() => {
    if (!open || !session || preview) return undefined;
    let stop = false;
    let timer;
    const tick = () => {
      if (stop) return;
      if (document.visibilityState !== "visible") { timer = setTimeout(tick, POLL_OPEN_MS); return; }
      api(cfg, "conversations/" + session.id + "/messages?after=" + lastId.current, { token: session.token })
        .then((d) => {
          if (stop) return;
          applyConversation(d.conversation);
          const fresh = d.messages || [];
          merge(fresh);
          if (loaded.current && fresh.some((m) => m.sender !== "contact")) emit("reply");
          loaded.current = true;
          if (fresh.some((m) => m.sender !== "contact") || !session.seenId || session.seenId < lastId.current) {
            updateSession({ seenId: lastId.current, unread: 0 });
            api(cfg, "conversations/" + session.id + "/read", { method: "POST", token: session.token }).catch(() => {});
          }
        })
        .catch((e) => { if (e.status === 403) resetSession(); })
        .finally(() => { if (!stop) timer = setTimeout(tick, POLL_OPEN_MS); });
    };
    tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [open, session && session.id]);

  // Report state to the launcher; focus and Escape handling.
  useEffect(() => {
    store.open = open; // Keep in sync when closed from inside (X, Escape).
    store.onState({ open, unread: 0, returnFocus: !open && store.wasOpen });
    store.wasOpen = open;
    if (open && !preview) setTimeout(() => inputRef.current && inputRef.current.focus(), 30);
  }, [open]);

  // Follow the newest message; before a chat starts, keep the greeting in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = session ? el.scrollHeight : 0;
  }, [messages.length, open, !!session, askEmail]);

  // Preview: the conversation lives only in this window, with one sample reply.
  const fake = (body) => ({ id: "p" + ++tmp.current, sender: "contact", body, created_at: new Date().toISOString() });
  const previewReply = () => setTimeout(() => setMessages((cur) =>
    cur.concat({ id: "p" + ++tmp.current, sender: "agent", name: cfg.title, body: cfg.i18n.previewReply || "…", created_at: new Date().toISOString() })), 700);

  const start = (data) => {
    if (preview) {
      setSession({ id: "preview" });
      setMessages([fake(data.message)]);
      previewReply();
      return;
    }
    setBusy(true);
    setError("");
    api(cfg, "conversations", { method: "POST", body: Object.assign({ page_url: window.location.href }, data) })
      .then((d) => {
        if (!d.token) return; // Honeypot answer.
        const s = { id: d.conversation.id, token: d.token, seenId: 0, unread: 0 };
        saveSession(s);
        setSession(s);
        merge(d.messages);
        loaded.current = true;
        emit("chat_started");
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  const sendBody = (body, tempId) => {
    api(cfg, "conversations/" + session.id + "/messages", { method: "POST", token: session.token, body: { message: body } })
      .then((d) => {
        setMessages((cur) => cur.filter((m) => m.id !== tempId));
        merge(d.messages);
        setStatus("open");
        emit("message_sent");
      })
      .catch((e) => {
        if (e.status === 403) return resetSession();
        setError(errorText(e));
        setMessages((cur) => cur.map((m) => (m.id === tempId ? Object.assign({}, m, { pending: false, failed: true }) : m)));
      });
  };

  const send = (e) => {
    e && e.preventDefault();
    const body = draft.trim();
    if (!body || !session) return;
    if (preview) {
      setMessages((cur) => cur.concat(fake(body)));
      setDraft("");
      return;
    }
    const tempId = "tmp-" + ++tmp.current;
    setMessages((cur) => cur.concat({ id: tempId, sender: "contact", body, pending: true }));
    setDraft("");
    setError("");
    sendBody(body, tempId);
  };

  const sendFile = (file, caption, tempId) => {
    upload(cfg, "conversations/" + session.id + "/files", { token: session.token, file, message: caption })
      .then((d) => {
        setMessages((cur) => cur.filter((m) => m.id !== tempId));
        merge(d.messages);
        setStatus("open");
        emit("file_sent");
      })
      .catch((e) => {
        if (e.status === 403 && e.code !== "bcs_uploads_off") return resetSession();
        setError(errorText(e));
        // Size and type errors can't be fixed by retrying: drop the message.
        const final = e.status === 413 || e.status === 415 || e.code === "bcs_uploads_off";
        setMessages((cur) => final ? cur.filter((m) => m.id !== tempId) : cur.map((m) => (m.id === tempId ? Object.assign({}, m, { pending: false, failed: true }) : m)));
      });
  };

  const pickFile = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file || !session || preview) return;
    const up = cfg.uploads;
    if (up.accept.split(",").indexOf(file.type) < 0) return setError(cfg.i18n.fileType);
    if (file.size > up.max) return setError(cfg.i18n.fileTooBig + " (" + sizeLabel(up.max) + ")");
    const caption = draft.trim();
    const tempId = "tmp-" + ++tmp.current;
    const local = file.type.indexOf("image/") === 0 ? URL.createObjectURL(file) : "";
    setMessages((cur) => cur.concat({
      id: tempId, sender: "contact", pending: true, file,
      body: caption || "📎 " + file.name,
      files: { auto_body: !caption, items: [{ name: file.name, mime: file.type, size: file.size, local }] },
    }));
    setDraft("");
    setError("");
    sendFile(file, caption, tempId);
  };

  const askPerson = () => {
    setAsking(true);
    setError("");
    api(cfg, "conversations/" + session.id + "/person", { method: "POST", token: session.token, body: { after: lastId.current } })
      .then((d) => {
        applyConversation(d.conversation);
        merge(d.messages);
        emit("person_requested");
        if (inputRef.current) inputRef.current.focus(); // The button is gone.
      })
      .catch((e) => {
        if (e.code === "bcs_person_told") return setPerson(false); // Asked in another tab.
        if (e.status === 403) return resetSession();
        setError(errorText(e));
      })
      .finally(() => setAsking(false));
  };

  const retry = (m) => {
    setMessages((cur) => cur.map((x) => (x.id === m.id ? Object.assign({}, x, { pending: true, failed: false }) : x)));
    if (m.file) sendFile(m.file, m.files.auto_body ? "" : m.body, m.id);
    else sendBody(m.body, m.id);
  };

  const onKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) send(e);
  };

  if (!open) return null;

  return h("div", { class: session ? "panel" : "panel fit", role: "dialog", "aria-modal": "false", "aria-label": cfg.title, onKeyDown: (e) => { if (e.key === "Escape") setOpen(false); } },
    h("header", null,
      cfg.avatar ? h("img", { class: "avatar", src: cfg.avatar, alt: "" }) : h("span", { class: "avatar initial", "aria-hidden": "true" }, (cfg.title || "?").trim().charAt(0)),
      h("div", { class: "head" },
        h("strong", null, cfg.title),
        h("span", { class: "status " + (away ? "away" : "online") }, away ? cfg.i18n.away : cfg.subtitle || cfg.i18n.online)),
      h("button", { type: "button", class: "x", "aria-label": cfg.i18n.close, onClick: () => setOpen(false) }, h(Icon, { svg: CLOSE_ICON }))),
    h("div", { class: "body", ref: listRef },
      h("ul", { class: "thread", "aria-live": "polite", "aria-relevant": "additions" },
        h("li", { class: "msg theirs greeting" }, h("div", { class: "bubble" }, cfg.greeting)),
        messages.map((m) => h(Message, { key: m.id, m, cfg, onRetry: retry, session }))),
      session && status === "resolved" ? h("p", { class: "note" }, cfg.i18n.resolved) : null,
      session && status === "resolved" && cfg.rating && !rating && !rated && !preview
        ? h(Rating, { cfg, session, onDone: (r) => {
          if (!r) return setRating("none"); // Not saved: hide the prompt, no thank-you, no event.
          setRated(true); setRating(r); emit("rated", { rating: r });
        } }) : null,
      rated ? h("p", { class: "note", role: "status" }, cfg.i18n.rateThanks) : null,
      session && askEmail && !session.noEmail && !emailSaved && status !== "resolved" && !preview
        ? h(EmailAsk, { key: "email" + session.id, cfg, session, onDone: (saved) => {
          if (saved) return setEmailSaved(true);
          updateSession({ noEmail: 1 });
          setSession(Object.assign({}, session, { noEmail: 1 }));
        } }) : null,
      emailSaved ? h("p", { class: "note", role: "status" }, text(cfg, "emailSaved")) : null,
      session && !preview && messages.some((m) => m.sender === "agent" && typeof m.id === "number")
        ? h(TranscriptLink, { key: session.id, cfg, session, emit }) : null,
      !session ? h(PreChat, { key: "pre" + prefillRev, cfg, away, onStart: start, error, busy, initial: store.prefill }) : null),
    session && person && status !== "resolved" && !preview ? h("div", { class: "person" },
      h("button", { type: "button", class: "person-btn", disabled: asking, onClick: askPerson }, text(cfg, "person"))) : null,
    session ? h("form", { class: "composer", onSubmit: send },
      error ? h("p", { class: "error", role: "alert" }, error) : null,
      cfg.uploads && !preview ? h("label", { class: "attach", title: cfg.i18n.attach },
        h("input", { type: "file", accept: cfg.uploads.accept, onChange: pickFile, "aria-label": cfg.i18n.attach }),
        h(Icon, { svg: CLIP_ICON })) : null,
      h("textarea", { ref: inputRef, rows: 1, value: draft, maxLength: 5000, placeholder: cfg.i18n.message, "aria-label": cfg.i18n.message, onInput: (e) => setDraft(e.target.value), onKeyDown: onKey }),
      h("button", { type: "submit", class: "send", "aria-label": cfg.i18n.send, disabled: !draft.trim() }, h(Icon, { svg: SEND_ICON }))) : null,
    h(Channels, { cfg })
  );
}

export function mount(root, cfg, hooks) {
  const shadow = root.getRootNode();
  const style = document.createElement("style");
  style.textContent = css;
  shadow.appendChild(style);
  root.style.setProperty("--bcs-color", cfg.color);

  const container = document.createElement("div");
  container.className = "chat";
  root.insertBefore(container, root.firstChild);

  const store = { open: false, set: null, refill: null, wasOpen: false, onState: hooks.onState, emit: hooks.emit, prefill: hooks.prefill };
  render(h(App, { cfg, store }), container);

  const setOpen = (v) => { store.open = v; if (store.set) store.set(v); };
  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!store.open),
    prefill: () => { if (store.refill) store.refill(); },
  };
}
