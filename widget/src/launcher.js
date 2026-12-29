// Loaded on every page. Draws the chat button and an optional greeting,
// shows unread replies, and loads the chat window (chat.js) on first use.
import { loadSession, saveSession, updateSession, flag } from "./session.js";
import { api } from "./api.js";
import { CHAT_ICON, CLOSE_ICON } from "./icons.js";

const CSS = `
:host { all: initial; }
.root { position: fixed; z-index: 2147483000; bottom: var(--bcs-y); font: 15px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; }
.root.right { right: var(--bcs-x); } .root.left { left: var(--bcs-x); }
.btn { width: 60px; height: 60px; border-radius: 50%; border: 0; cursor: pointer; background: var(--bcs-color); color: #fff;
  display: grid; place-items: center; box-shadow: 0 6px 20px rgba(0,0,0,.2); transition: transform .15s; position: relative; padding: 0; }
.btn:hover { transform: scale(1.06); } .btn:focus-visible { outline: 3px solid var(--bcs-color2); outline-offset: 3px; }
.btn svg { width: 28px; height: 28px; }
.badge { position: absolute; top: -2px; right: -2px; min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border-radius: 10px;
  background: #e5323e; color: #fff; font-size: 12px; font-weight: 700; line-height: 20px; text-align: center; }
.badge[hidden], .greet[hidden] { display: none; }
.greet { position: absolute; bottom: 72px; width: max-content; max-width: 260px; background: #fff; border-radius: 12px; padding: 12px 34px 12px 14px;
  box-shadow: 0 6px 24px rgba(0,0,0,.15); cursor: pointer; font-size: 14px; }
.right .greet { right: 0; } .left .greet { left: 0; }
.greet-x { position: absolute; top: 6px; right: 6px; border: 0; background: none; cursor: pointer; color: #666; padding: 2px; width: 22px; height: 22px; }
.greet-x svg { width: 14px; height: 14px; }
@media (prefers-reduced-motion: reduce) { .btn { transition: none; } }
/* "Show on" device setting; same breakpoints as the Messenger bubble. */
@media (max-width: 990px) { .root.only-desktop { display: none; } }
@media (min-width: 991px), (max-width: 575px) { .root.only-tablet { display: none; } }
@media (min-width: 576px) { .root.only-mobile { display: none; } }
/* Full-screen chat on phones has its own close button. */
@media (max-width: 480px) { .root.open .btn, .root.open .greet { display: none; } }
`;

function el(tag, attrs, html) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (html) e.innerHTML = html; // Only our own static SVG strings.
  return e;
}

function start() {
  const cfg = window.bcsChatConfig;
  if (!cfg || document.getElementById("bcs-chat")) return;
  // Admin Live Chat preview: opens straight away, talks to no server and
  // never touches a visitor's saved conversation.
  const preview = !!cfg.preview;

  const host = el("div", { id: "bcs-chat" });
  const shadow = host.attachShadow({ mode: "open" });
  const style = el("style");
  style.textContent = CSS;

  const device = !preview && ["desktop", "tablet", "mobile"].includes(cfg.device) ? " only-" + cfg.device : "";
  const root = el("div", { class: "root " + (cfg.position === "left" ? "left" : "right") + device, dir: document.documentElement.dir || "ltr" });
  root.style.setProperty("--bcs-color", cfg.color);
  root.style.setProperty("--bcs-color2", cfg.color2);
  root.style.setProperty("--bcs-x", (cfg.offset && cfg.offset.x) + "px");
  root.style.setProperty("--bcs-y", (cfg.offset && cfg.offset.y) + "px");

  const btn = el("button", { class: "btn", type: "button", "aria-label": cfg.i18n.open, "aria-expanded": "false", "aria-haspopup": "dialog" }, CHAT_ICON);
  const badge = el("span", { class: "badge", hidden: "", "aria-hidden": "true" });
  btn.appendChild(badge);

  // Greeting bubble: once, a few seconds after load, until dismissed.
  const greet = el("div", { class: "greet", hidden: "", role: "status" });
  const greetText = el("span");
  greetText.textContent = cfg.greeting || "";
  const greetX = el("button", { class: "greet-x", type: "button", "aria-label": cfg.i18n.close }, CLOSE_ICON);
  greet.append(greetText, greetX);

  root.append(greet, btn);
  shadow.append(style, root);
  document.body.appendChild(host);

  let app = null;
  let loading = null;
  let isOpen = false;

  // Events for site code: BetterChatSupport.on(), "bcs:<name>" DOM events on
  // document, and Tag Manager (dataLayer) pushes. No names, emails or message
  // text are ever passed on, only what happened.
  const listeners = {};
  const emit = (name, detail) => {
    if (preview) return;
    detail = detail || {};
    (listeners[name] || []).slice().forEach((fn) => { try { fn(detail); } catch (e) {} });
    try { document.dispatchEvent(new CustomEvent("bcs:" + name, { detail })); } catch (e) {}
    if (cfg.dataLayer !== false && Array.isArray(window.dataLayer)) window.dataLayer.push({ event: "bcs_" + name });
  };
  // Pre-chat values from BetterChatSupport.prefill() / open({ ... }).
  const prefill = {};

  const setBadge = (n) => {
    if (n > 0) {
      badge.textContent = n > 9 ? "9+" : String(n);
      badge.hidden = false;
      btn.setAttribute("aria-label", cfg.i18n.open + " (" + n + " " + cfg.i18n.unread + ")");
    } else {
      badge.hidden = true;
      btn.setAttribute("aria-label", isOpen ? cfg.i18n.close : cfg.i18n.open);
    }
  };

  const loadApp = () => {
    if (window.BCSChatApp) return Promise.resolve(window.BCSChatApp);
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = cfg.chatJs;
        s.async = true;
        s.onload = () => (window.BCSChatApp ? resolve(window.BCSChatApp) : reject(new Error("chat.js")));
        s.onerror = () => { loading = null; reject(new Error("chat.js")); };
        document.head.appendChild(s);
      });
    }
    return loading;
  };

  const onState = (state) => {
    if (state.open !== isOpen) emit(state.open ? "open" : "close");
    isOpen = state.open;
    root.classList.toggle("open", state.open);
    btn.setAttribute("aria-expanded", state.open ? "true" : "false");
    btn.innerHTML = state.open ? CLOSE_ICON : CHAT_ICON;
    btn.appendChild(badge);
    setBadge(state.open ? 0 : state.unread || 0);
    if (!state.open && state.returnFocus) btn.focus();
  };

  const withApp = (fn) => {
    greet.hidden = true;
    loadApp().then((A) => {
      if (!app) app = A.mount(root, cfg, { onState, emit, prefill });
      fn(app);
    }).catch(() => {
      // chat.js failed to load: fall back to the first channel link, if any.
      if (cfg.channels && cfg.channels[0]) window.open(cfg.channels[0].url, "_blank", "noopener");
    });
  };
  const toggle = () => withApp((a) => a.toggle());
  const open = () => withApp((a) => a.open());

  // Start loading on intent, so the window opens instantly on click.
  btn.addEventListener("pointerenter", () => loadApp().catch(() => {}), { once: true });
  btn.addEventListener("focus", () => loadApp().catch(() => {}), { once: true });
  btn.addEventListener("click", toggle);
  greet.addEventListener("click", (e) => {
    if (greetX.contains(e.target)) {
      greet.hidden = true;
      flag("greet_dismissed", true);
      return;
    }
    toggle();
  });

  if (preview) {
    toggle();
    return;
  }

  // Public API, documented at betterchatsupport.com/docs/javascript-api/.
  const setPrefill = (data) => {
    ["name", "email", "message"].forEach((k) => {
      if (data && typeof data[k] === "string") prefill[k] = data[k].slice(0, 5000);
    });
    // Department id (3.1): a number, or a numeric string.
    if (data && data.department != null && /^\d+$/.test(String(data.department))) prefill.department = Number(data.department);
    if (app && app.prefill) app.prefill();
  };
  const publicApi = {
    version: 1,
    open: (data) => { if (data) setPrefill(data); open(); },
    close: () => { if (app) app.close(); },
    toggle,
    isOpen: () => isOpen,
    prefill: setPrefill,
    on: (name, fn) => { if (typeof fn === "function") (listeners[name] = listeners[name] || []).push(fn); return publicApi; },
    off: (name, fn) => { listeners[name] = (listeners[name] || []).filter((f) => f !== fn); return publicApi; },
  };
  window.BetterChatSupport = publicApi;

  // No-code: any link to #bcs-open, or an element with class bcs-open-chat, opens the chat.
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target.closest('a[href="#bcs-open"], .bcs-open-chat') : null;
    if (!t) return;
    e.preventDefault();
    open();
  });

  // "Continue the chat" email links carry #bcs-chat=<conversation>.<key>.
  // The fragment never reaches the server; drop it from the address bar at once.
  const resume = /^#bcs-chat=([0-9a-f-]{36})\.([a-f0-9]{64})$/.exec(window.location.hash);
  if (resume) {
    saveSession({ id: resume[1], token: resume[2], seenId: 0, unread: 0 });
    try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) {}
    setTimeout(toggle, 300);
  }

  if (cfg.greeting && !loadSession() && !flag("greet_dismissed")) {
    setTimeout(() => { if (!isOpen) greet.hidden = false; }, 4000);
  }

  // While closed, check now and then for replies to an existing conversation.
  const s = loadSession();
  if (s && s.unread) setBadge(s.unread);
  const check = () => {
    const session = loadSession();
    if (isOpen || !session || document.visibilityState !== "visible") return;
    api(cfg, "conversations/" + session.id + "/messages?after=" + (session.seenId || 0), { token: session.token })
      .then((d) => {
        const n = (d.messages || []).filter((m) => m.sender !== "contact").length;
        const before = (loadSession() || {}).unread || 0;
        updateSession({ unread: n });
        setBadge(n);
        if (n > before) emit("reply");
      })
      .catch(() => {});
  };
  // Cheap when there is no conversation: check() returns before any request.
  check();
  setInterval(check, 30000);
  document.addEventListener("visibilitychange", check);
  emit("ready");
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();

// Preview only: the admin page sends the settings being edited; redraw with them.
if (window.bcsChatConfig && window.bcsChatConfig.preview) {
  window.addEventListener("message", (e) => {
    if (e.source !== window.parent || !e.data || e.data.type !== "bcs-preview") return;
    window.bcsChatConfig = e.data.config;
    const old = document.getElementById("bcs-chat");
    if (old) old.remove();
    start();
  });
}
