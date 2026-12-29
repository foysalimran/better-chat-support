import { useEffect, useState } from "react";
import {
  FaStar, FaStarHalfAlt, FaRegStar, FaTimes,
} from "react-icons/fa";
import {
  FiDownload, FiClock, FiArrowRight, FiArrowUpRight, FiCheckCircle,
  FiExternalLink, FiLifeBuoy,
} from "react-icons/fi";
import { Check, Clapperboard, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { __ } from "../utils/i18n";

/* Decode HTML entities (e.g. &amp; → &) returned by the WordPress.org API. */
const ta = typeof document !== "undefined" ? document.createElement("textarea") : null;
function decodeHtml(str) {
  if (!str || !ta) return str ?? "";
  ta.innerHTML = str;
  return ta.value;
}

/**
 * Help page — custom, page-specific redesign matching the marketing reference.
 *
 * This page renders under the shared app header like every other screen. Its
 * own page-level chrome is just a promo bar and a tab navigation row, both of
 * which scroll with the page (not sticky).
 *
 * Layout: a welcome card (title + version, then the intro video embedded in
 * place, as on the Chat Help Help page) beside a "Go Pro" promo card, followed
 * by quick-help cards and a genuine 5-star reviews showcase. All original content
 * and functionality is preserved — the four tabs, the one-click install/activate
 * flow for recommended plugins, the Lite-vs-Pro table, Pro Plugins and footer.
 *
 * The Reviews showcase shows a fixed selection of genuine 5-star
 * WordPress.org reviews (see TESTIMONIALS), as the Chat Help Help page does.
 */

const {
  restUrl = "",
  nonce = "",
  pluginUrl = "",
  docsUrl = "",
  demoUrl = "",
  version = "",
} = window.mcsAdmin || {};

/* Page accent palette (matches the reference design). */
const BRAND = "#0084ff";          // plugin primary (Messenger blue)

const img = (file) => `${pluginUrl}src/Admin/HelpPage/assets/images/${file}`;
const demo = (hash = "") => (demoUrl ? `${demoUrl}${hash}` : "#");

const TABS = [
  { id: "get-start-tab",   icon: "icofont-play-alt-2",  label: "Get Started" },
  { id: "recommended-tab", icon: "icofont-thumbs-up",   label: "Recommended" },
  { id: "lite-to-pro-tab", icon: "icofont-badge",       label: "Lite Vs Pro" },
  { id: "pro-plugins-tab", icon: "icofont-info-circle", label: "Pro Plugins" },
];

const FEATURES = [
  /* Shared — available in both Lite and Pro. */
  { title: "All Free Version Features", free: "check", pro: "check" },
  { title: "Single Agent & Chat Button Layouts", free: "check", pro: "check" },
  { title: "Icon & Simple Button Styles", free: "check", pro: "check" },
  { title: "Time based availability for agents", free: "check", pro: "check" },
  { title: "Bubble animation", free: "14", pro: "14" },
  { title: "Open/Close Transition Effects", free: "4", pro: "4" },
  { title: "Typography & Google Fonts", free: "check", pro: "check" },
  { title: "Responsive Positioning (Desktop/Tablet/Mobile)", free: "check", pro: "check" },
  { title: "Button Tooltip & Notification Badge", free: "check", pro: "check" },
  { title: "Custom CSS & JavaScript", free: "check", pro: "check" },
  { title: "Shortcode Buttons", free: "check", pro: "check" },
  { title: "WooCommerce Buttons", free: "check", pro: "check" },
  { title: "Gutenberg Button Blocks", free: "check", pro: "check" },
  { title: "Export/Import Option", free: "check", pro: "check" },
  /* Pro-only — locked in the Lite version. */
  { title: "Multi-Agent Layouts (List & Grid)", hot: true, free: "close", pro: "check" },
  { title: "Advance Chat Button Style", free: "close", pro: "check" },
  { title: "Dark & Night Layout Mode", free: "close", pro: "check" },
  { title: "Custom Button Icons & Images", free: "close", pro: "check" },
  { title: "Advanced Visibility (Posts, Products, Categories, Tags)", hot: true, free: "close", pro: "check" },
  { title: "Automatic Updates & Priority Support", free: "close", pro: "check" },
];

/* Pro-only highlights for the "Go Pro" promo card (derived from the locked rows). */
const PRO_HIGHLIGHTS = FEATURES.filter((f) => f.free === "close").map((f) => ({ title: f.title, hot: !!f.hot }));

const PRO_PLUGINS = [
  { href: "https://wpchathelp.com/", image: img("chat-help.png"), title: "WhatsApp Chat Help - Chat Support Plugin for WordPress", desc: "WhatsApp Chat Help allows website owners to easily add a WhatsApp chat support button to their WordPress site." },
  { href: "https://wpeventful.com/", image: img("eventful.png"), title: "Eventful - Event Showcase Addon for The Events Calendar", desc: 'With "Eventful," you can effortlessly create intelligent layouts for "The Events Calendar" plugin, effectively addressing and resolving compatibility issues that may arise.' },
  { href: "https://darkifywp.com/", image: "https://ps.w.org/darkify/assets/icon-256x256.gif?rev=3301202", title: "Darkify - WordPress Dark Mode Plugin", desc: "Darkify – is an extremely advanced dark mode plugin for any WordPress website. The plugin has the option to enable a dark mode switcher for the front end and also WordPress admin." },
  { href: "https://wpdomainforsale.com/", image: img("thumbnail-2.png"), title: "Domain For Sale Plugin for WordPress", desc: "The ultimate WordPress plugin for domain sales, appraisals, auctions, and marketplace management." },
  { href: "https://greetplayer.com/", image: img("greet-logo.png"), title: "GreetPlayer - Video Greetings, Video Welcome for WordPress", desc: "Placing a video on websites can significantly increase sales of services or products. Greet is a professional video bubble plugin for displaying welcome videos in a fun and engaging way." },
];

/* The genuine 5-star WordPress.org reviews shown in the showcase — a fixed
   selection, as the Chat Help Help page does. */
const TESTIMONIALS = [
  { title: "This plugin is amazing!", text: "Useful, lightweight plugin for WordPress", avatar: img("yamasura.png"), author: "yamasura", url: "https://wordpress.org/support/topic/this-plugin-is-amazing-61/" },
  { title: "Great plugin!", text: "Thank you for that easy to use, easy to setup plugin. Works great and allows me to have direct contact with my Messenger clients.", avatar: img("Pascal.jpeg"), author: "Pascal", url: "https://wordpress.org/support/topic/great-plugin-40888/" },
  { title: "Simple and easy to use", text: "This is exactly what I was looking for, I just need the chat bubble, the customer clicks on it and jumps to the landing page. Works great!", avatar: img("TomQv.jpeg"), author: "TomQv", url: "https://wordpress.org/support/topic/simple-and-easy-to-use-463/" },
];

/* Overall rating shown in the showcase header (WordPress.org). */
const REVIEW_RATING = "5.0";
const REVIEW_COUNT = 5;

const WPORG_REVIEWS_URL = "https://wordpress.org/support/plugin/better-chat-support/reviews/?filter=5";
const VIDEO_ID = "uskCC8jo4mo";
const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@themeatelier";

/* Lite/Pro comparison cell: a check, a cross, or a count/label. */
function FeatureCell({ value }) {
  if (value === "check") return <Check className="mx-auto text-green-600 size-5" aria-label={__("Included")} />;
  if (value === "close") return <X className="mx-auto text-red-400 size-5" aria-label={__("Not included")} />;
  return <span className="font-semibold">{value}</span>;
}

/* "Hot" / "New" pills after a feature name. */
function FeatureBadges({ row }) {
  if (!row.hot && !row.isNew) return null;
  return (
    <span className="inline-flex items-center gap-1 ml-2 align-middle">
      {row.isNew && (
        <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-primary-foreground">
          {__("New")}
        </span>
      )}
      {row.hot && (
        <span className="rounded bg-red-500 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-white">
          {__("Hot")}
        </span>
      )}
    </span>
  );
}

/* ── Star rating on a 0–100 scale (WordPress.org plugin cards) ─────── */
function Stars({ rating = 0 }) {
  return <StarRow value={rating / 20} />;
}

/* ── Star rating on a 0–5 scale ───────────────────────────────────── */
function StarRow({ value = 0, size = 13 }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-400">
      {Array.from({ length: 5 }).map((_, i) => {
        const n = i + 1;
        if (value >= n) return <FaStar key={i} size={size} />;
        if (value >= n - 0.5) return <FaStarHalfAlt key={i} size={size} />;
        return <FaRegStar key={i} size={size} className="text-muted-foreground/60" />;
      })}
    </span>
  );
}

/* ── Modern recommended-plugin card ───────────────────────────────── */
function PluginCard({ plugin, busy, onInstall, onActivate }) {
  const isBusy = busy === plugin.slug;

  let actionBtn;
  if (plugin.active) {
    actionBtn = (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-green-50 text-green-600 text-xs font-semibold border border-green-200 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30">
        <FiCheckCircle size={14} /> {__("Active")}
      </span>
    );
  } else if (plugin.installed) {
    actionBtn = (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onActivate(plugin)}
        style={{ backgroundColor: BRAND }}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-white text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {isBusy ? __("Activating…") : __("Activate")}
      </button>
    );
  } else {
    actionBtn = (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onInstall(plugin)}
        style={{ color: BRAND, borderColor: BRAND }}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-card text-xs font-semibold border transition-colors hover:bg-blue-50 dark:hover:bg-blue-500/15 disabled:opacity-60"
      >
        <FiDownload size={13} /> {isBusy ? __("Installing…") : __("Install Now")}
      </button>
    );
  }

  return (
    <div className="flex flex-col overflow-hidden transition-all border shadow-sm group rounded-xl border-border bg-card hover:shadow-md hover:border-input">
      <div className="flex gap-4 p-5">
        <img
          src={plugin.icon}
          alt=""
          className="flex-shrink-0 object-cover w-16 h-16 border rounded-lg bg-muted/40 border-border"
          onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <h3 className="m-0 text-sm font-bold leading-snug text-foreground">
              <a href={plugin.wporgUrl} target="_blank" rel="noopener noreferrer" className="no-underline hover:text-[#0084ff]">
                {decodeHtml(plugin.name)}
              </a>
            </h3>
            <div className="flex-shrink-0">{actionBtn}</div>
          </div>
          <p className="mt-1.5 mb-0 text-xs text-muted-foreground leading-relaxed line-clamp-2">{decodeHtml(plugin.description)}</p>
          <div className="mt-2 text-[11px] text-muted-foreground">By <span className="font-medium text-muted-foreground">ThemeAtelier</span></div>
        </div>
      </div>

      <div className="mt-auto flex items-center flex-wrap gap-x-4 gap-y-1 px-5 py-3 border-t border-border bg-muted/40 text-[11px] text-muted-foreground">
        {plugin.rating > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Stars rating={plugin.rating} />
            <span>({plugin.numRatings})</span>
          </span>
        )}
        {plugin.activeInstalls && (
          <span className="inline-flex items-center gap-1">
            <FiDownload size={12} /> {plugin.activeInstalls} {__("active")}
          </span>
        )}
        {plugin.version && <span>v{plugin.version}</span>}
        {plugin.lastUpdated && (
          <span className="inline-flex items-center gap-1"><FiClock size={12} /> {plugin.lastUpdated}</span>
        )}
        <a href={plugin.wporgUrl} target="_blank" rel="noopener noreferrer"
          className="ml-auto inline-flex items-center gap-0.5 font-medium no-underline hover:underline" style={{ color: BRAND }}>
          {__("More Details")} <FiArrowUpRight size={12} />
        </a>
      </div>
    </div>
  );
}

/* ── Loading skeleton card ────────────────────────────────────────── */
function SkeletonCard() {
  return (
    <div className="p-5 border rounded-xl border-border bg-card animate-pulse">
      <div className="flex gap-4">
        <div className="flex-shrink-0 w-16 h-16 rounded-lg bg-muted" />
        <div className="flex-1 space-y-2">
          <div className="w-2/3 h-4 rounded bg-muted" />
          <div className="w-full h-3 rounded bg-muted" />
          <div className="w-4/5 h-3 rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}

/* ── Single review card ───────────────────────────────────────────── */
function ReviewCard({ review }) {
  return (
    <article className="relative flex flex-col h-full p-5 border rounded-xl border-border bg-card">
      <span className="absolute right-4 top-4 text-[32px] leading-none text-border" aria-hidden="true">❝</span>
      <StarRow value={5} size={13} />
      <a
        href={review.url}
        target="_blank"
        rel="noopener noreferrer"
        className="relative z-10 mb-1.5 mt-3 block text-sm font-bold leading-snug text-foreground no-underline hover:text-primary"
      >
        {__(review.title)}
      </a>
      <p className="relative z-10 m-0 text-sm leading-relaxed line-clamp-4 text-muted-foreground">{__(review.text)}</p>
      <div className="flex items-center gap-3 pt-4 mt-auto border-t border-border/50">
        <img
          src={review.avatar}
          alt={review.author}
          className="object-cover rounded-full h-9 w-9 bg-muted"
          onError={(e) => { e.currentTarget.src = img("user_image.jpg"); }}
        />
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate text-foreground">{review.author}</div>
          <a
            href={review.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary no-underline hover:underline"
          >
            {__("Verified on WordPress.org")} <FiExternalLink size={10} />
          </a>
        </div>
      </div>
    </article>
  );
}

/* ── Reviews showcase ─────────────────────────────────────────────── */
function ReviewsShowcase({ className = "mt-10" }) {
  return (
    <div className={cn("@container", className)}>
      <div className="text-center">
        <h2 className="mt-1 mb-0 text-2xl font-bold text-foreground">{__("What our users are saying")}</h2>
        <div className="flex items-center justify-center gap-2 mt-2">
          <StarRow value={5} size={16} />
          <span className="text-sm font-semibold text-foreground">{REVIEW_RATING}</span>
          <span className="text-sm text-muted-foreground">
            {__("from")} {REVIEW_COUNT} {__("reviews")}
          </span>
        </div>
      </div>
      {/* Measured against the column these sit in, not the window, so three
          reviews line up in one row wherever the column is wide enough. */}
      <div className="mt-6 grid gap-4 @xl:grid-cols-2 @3xl:grid-cols-3">
        {TESTIMONIALS.map((t) => (
          <ReviewCard key={t.author} review={t} />
        ))}
      </div>
      <div className="mt-5 text-center">
        <a
          href={WPORG_REVIEWS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground no-underline transition-colors hover:bg-muted/50"
        >
          {__("Read all reviews")} <FiArrowRight size={13} />
        </a>
      </div>
    </div>
  );
}

/* ── "Go Pro" promo card (right column of the hero) ───────────────── */
function ProPromoCard({ onSeeComparison }) {
  return (
    <aside className="overflow-hidden border shadow-sm rounded-xl border-border bg-card">
      <div className="px-6 pt-6 pb-6 bg-gradient-to-b from-blue-50/70 to-card dark:from-blue-500/10">
        <h3 className="m-0 text-lg font-extrabold leading-snug text-foreground">
          {__("Go Pro & Unlock More!")} 🚀
        </h3>
        <p className="mt-2 mb-0 text-sm leading-relaxed text-muted-foreground">
          {__("Unlock the full potential of Better Chat Support to turn more visitors into customers.")}
        </p>

        <ul className="p-0 m-0 mt-5 space-y-3 list-none">
          {PRO_HIGHLIGHTS.map((feat, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm font-medium text-foreground">
              <span className="mt-px text-base leading-none" style={{ color: BRAND }} aria-hidden="true">✦</span>
              <span>{__(feat.title)}{feat.hot ? " 🔥" : ""}</span>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-4 mt-6">
          <a
            href={demo("#pricing")}
            target="_blank"
            rel="noopener noreferrer"
            style={{ backgroundColor: BRAND }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-bold text-white no-underline shadow-sm transition-opacity hover:text-white hover:opacity-90"
          >
            👑 {__("Upgrade to Pro")}
          </a>
          <button
            type="button"
            onClick={onSeeComparison}
            className="text-sm font-semibold underline transition-colors text-muted-foreground decoration-border underline-offset-2 hover:text-foreground hover:decoration-muted-foreground"
          >
            {__("Lite vs Pro")}
          </button>
        </div>
      </div>
    </aside>
  );
}

export default function Help() {
  const [activeTab, setActiveTab] = useState("get-start-tab");

  const [plugins, setPlugins] = useState([]);
  const [pluginsLoading, setPluginsLoading] = useState(true);
  const [pluginsError, setPluginsError] = useState(false);
  const [busySlug, setBusySlug] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPluginsLoading(true);
    setPluginsError(false);
    fetch(`${restUrl}/help/recommended-plugins`, {
      headers: { "X-WP-Nonce": nonce },
      credentials: "same-origin",
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (cancelled) return;
        const list = Array.isArray(d?.plugins) ? d.plugins : [];
        setPlugins(list);
        // The endpoint returns `error: "fetch_failed"` when it couldn't reach
        // WordPress.org — surface a retry instead of a dead-end message.
        setPluginsError(list.length === 0 && !!d?.error);
      })
      .catch(() => { if (!cancelled) { setPlugins([]); setPluginsError(true); } })
      .finally(() => { if (!cancelled) setPluginsLoading(false); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  /* Install/activate over REST (admin-ajax style) and patch the affected card in
     place — no full-page reload. `path` is the endpoint, `body` its JSON args. */
  const [actionError, setActionError] = useState("");

  const runAction = async (plugin, path, body) => {
    setBusySlug(plugin.slug);
    setActionError("");
    try {
      const res = await fetch(`${restUrl}/help/${path}`, {
        method: "POST",
        headers: { "X-WP-Nonce": nonce, "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.success) {
        setPlugins((prev) =>
          prev.map((p) =>
            p.slug === plugin.slug
              ? {
                  ...p,
                  installed: data.installed ?? p.installed,
                  active: data.active ?? p.active,
                  plugin: data.plugin ?? p.plugin,
                }
              : p
          )
        );
        return;
      }

      // 2xx but the body was unparseable/unexpected (e.g. stray output from a
      // third-party activation hook): the action likely succeeded, so reconcile
      // against the server's real state instead of showing a false error.
      if (res.ok) {
        setReloadKey((k) => k + 1);
        return;
      }

      // Genuine HTTP failure.
      setActionError(`${plugin.name}: ${data?.message || __("Action failed. Please try again.")}`);
    } catch {
      setActionError(`${plugin.name}: ${__("Action failed. Please try again.")}`);
    } finally {
      setBusySlug(null);
    }
  };
  const onInstall  = (p) => runAction(p, "install-plugin", { slug: p.slug });
  const onActivate = (p) => runAction(p, "activate-plugin", { plugin: p.plugin });


  return (
    <div className="better-chat-support bcs-help bg-background">

      {/* ── Tab navigation. The page's brand bar is gone: this screen now
          renders under the shared app header like every other page, so the
          only thing above the tabs is the promo bar. The "Get Help" support
          link that lived in that bar moves in here beside the tabs, keeping
          it one click away. ───────────────────────────────────────────── */}
      <nav className="shadow-sm bg-card">
        <div className="flex items-stretch gap-1 px-4 mx-auto overflow-x-auto max-w-7xl">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative inline-flex items-center whitespace-nowrap rounded-t-lg border border-b-0 border-transparent px-5 py-4 text-sm font-semibold transition-colors ${
                  active
                    ? "!border-[#0084ff] bg-card text-[#0084ff]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {__(t.label)}
                {t.badge && (
                  <sup className="ml-1 text-[9px] font-bold uppercase tracking-wide text-[#0084ff]">
                    {__(t.badge)}!
                  </sup>
                )}
              </button>
            );
          })}
          <a
            href="https://wordpress.org/support/plugin/better-chat-support/"
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto hidden items-center gap-1.5 whitespace-nowrap px-5 text-sm font-semibold text-muted-foreground no-underline hover:text-foreground sm:inline-flex"
          >
          </a>
          <a
            href={demo("#pricing")}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 whitespace-nowrap px-5 text-sm font-semibold no-underline hover:underline sm:inline-flex"
            style={{ color: BRAND }}
          >
            🚀 {__("Upgrade To Pro!")}
          </a>
        </div>
      </nav>

      <main className="px-4 py-8 mx-auto max-w-7xl">
        {/* ── Get Started ──────────────────────────────────────────── */}
        {activeTab === "get-start-tab" && (
          /* Two columns: left stacks the (natural-height) welcome card + live
             reviews; right stacks the Go Pro promo with Documentation & Support.
             `items-start` stops the grid from stretching the welcome card. */
          <div className="grid items-start grid-cols-1 gap-6 lg:grid-cols-3">
            {/* ── Left column ── */}
            <div className="flex flex-col gap-6 lg:col-span-2">
              {/* Welcome card — title + version and the channel link, then the
                  video embedded in place (the Chat Help Help page's card). */}
              <section className="@container rounded-xl border border-border bg-card p-7">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h1 className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-balance text-[26px] font-bold leading-tight text-foreground">
                      {__("Welcome to Better Chat Support!")}
                      {version && (
                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
                          {version}
                        </span>
                      )}
                    </h1>
                    <p className="m-0 mt-3 text-sm leading-relaxed text-muted-foreground">
                      {__("Thank you for installing Better Chat Support! This video will help you get started with the plugin. Enjoy!")}
                    </p>
                  </div>
                  <a
                    href={YOUTUBE_CHANNEL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold text-muted-foreground no-underline hover:text-foreground @md:inline-flex"
                  >
                    <Clapperboard className="size-4" />
                    ThemeAtelier
                  </a>
                </div>

                <div className="my-5 border-b border-border" />

                <div className="relative h-0 bg-black rounded" style={{ paddingBottom: "56.25%" }}>
                  <iframe
                    className="absolute top-0 left-0 border-0 rounded size-full"
                    src={`https://www.youtube.com/embed/${VIDEO_ID}?rel=0`}
                    title={__("Better Chat Support - Intro")}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
              </section>

              {/* Live reviews fill the space beneath the welcome card */}
              <ReviewsShowcase className="" />
            </div>

            {/* ── Right column ── */}
            <div className="flex flex-col gap-4">
              {/* Go Pro promo card */}
              <ProPromoCard onSeeComparison={() => setActiveTab("lite-to-pro-tab")} />

              {/* Documentation & Technical Support */}
              {[
                { href: `${docsUrl}overview`, icon: "icofont-file-alt", title: "Documentation", desc: "Explore Better Chat Support plugin capabilities in our enriched documentation.", cta: "Browse Now" },
                { href: "https://wordpress.org/support/plugin/better-chat-support/", icon: "icofont-support", title: "Technical Support", desc: "For personalized assistance, reach out to our skilled support team for prompt help.", cta: "Get Support" },
              ].map((q, i) => (
                <div
                  key={i}
                  className="p-6 transition-shadow border shadow-sm rounded-xl border-border bg-card hover:shadow-md"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl leading-none" style={{ color: BRAND }} aria-hidden="true">
                      <i className={q.icon} />
                    </span>
                    <h4 className="m-0 text-base font-bold text-foreground">{__(q.title)}</h4>
                  </div>
                  <p className="mt-2 mb-0 text-sm leading-relaxed text-muted-foreground">{__(q.desc)}</p>
                  <a
                    href={q.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-4 py-2 mt-4 text-sm font-semibold no-underline transition-colors border rounded-md border-input bg-card text-foreground hover:border-muted-foreground/50 hover:bg-accent/50"
                  >
                    {__(q.cta)}
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Recommended ──────────────────────────────────────────── */}
        {activeTab === "recommended-tab" && (
          <section>
            <div className="mb-6">
              <h2 className="m-0 text-2xl font-bold text-foreground">{__("Enhance your Website with our Free Robust Plugins")}</h2>
              <p className="mt-1 mb-0 text-sm text-muted-foreground">{__("Free, high-quality plugins by ThemeAtelier — install in one click.")}</p>
            </div>
            {actionError && (
              <div className="flex items-start gap-2 px-4 py-3 mb-4 text-sm text-red-700 border border-red-200 rounded-md bg-red-50 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/30">
                <FaTimes size={14} className="mt-0.5 flex-shrink-0" />
                <span>{actionError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {pluginsLoading
                ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
                : plugins.length === 0
                  ? (
                      <div className="flex flex-col items-center gap-3 py-12 text-center col-span-full">
                        <p className="m-0 text-sm text-muted-foreground">
                          {pluginsError
                            ? __("Couldn’t load plugins right now. Please check your connection and try again.")
                            : __("No recommended plugins are available at the moment.")}
                        </p>
                        {pluginsError && (
                          <button
                            type="button"
                            onClick={() => setReloadKey((k) => k + 1)}
                            style={{ backgroundColor: BRAND }}
                            className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                          >
                            {__("Try Again")}
                          </button>
                        )}
                      </div>
                    )
                  : plugins.map((p) => (
                      <PluginCard key={p.slug} plugin={p} busy={busySlug} onInstall={onInstall} onActivate={onActivate} />
                    ))}
            </div>
          </section>
        )}

        {/* ── Lite vs Pro ──────────────────────────────────────────── */}
        {activeTab === "lite-to-pro-tab" && (
          <section className="space-y-8">
            <div>
              <h2 className="m-0 text-xl font-bold text-foreground">{__("Lite vs Pro Comparison")}</h2>
              <p className="m-0 mt-1 text-sm text-muted-foreground">
                {__("Get Better Chat Support Pro today and unlock all the powerful features.")}
              </p>
            </div>

            {/* Comparison table */}
            <div className="overflow-hidden border rounded-xl border-border">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-primary text-primary-foreground">
                      <th className="px-5 py-4 text-xs font-semibold tracking-wide text-left uppercase">{__("Features")}</th>
                      <th className="w-32 px-4 py-4 text-sm font-semibold text-center">{__("Lite")}</th>
                      <th className="w-32 px-4 py-4 text-sm font-semibold text-center">🚀 {__("PRO")}</th>
                    </tr>
                  </thead>
                  <tbody className="bg-card">
                    {FEATURES.map((f, i) => (
                      <tr key={i} className="border-b border-border last:border-0 even:bg-primary/5">
                        <td className="px-5 py-5 text-foreground">
                          {__(f.title)}
                          <FeatureBadges row={f} />
                        </td>
                        <td className="px-4 py-5 text-center border-x border-border"><FeatureCell value={f.free} /></td>
                        <td className="px-4 py-5 text-center"><FeatureCell value={f.pro} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Upgrade CTA */}
            <div className="p-8 text-center border rounded-xl border-border bg-card">
              <h3 className="m-0 mb-2 text-xl font-bold text-foreground">{__("Upgrade To PRO & Enjoy Advanced Features!")}</h3>
              <p className="m-0 mb-6 text-sm text-muted-foreground">
                {__("Already 2,000+ websites use Better Chat Support to turn visitors into customers. Join them!")}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href={demo("#pricing")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold no-underline transition-opacity rounded-lg bg-primary text-primary-foreground hover:text-primary-foreground hover:opacity-90"
                >
                  {__("Upgrade to Pro Now!")}
                </a>
                <a
                  href={demo("#features")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold no-underline transition-colors border rounded-lg border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  {__("See All Features")}
                </a>
                <a
                  href={demo("#shortcode")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold no-underline transition-colors border rounded-lg border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  {__("Pro Live Demo")}
                </a>
              </div>
              <p className="m-0 mt-3 text-xs text-muted-foreground">
                {__("14-Day No-Questions-Asked")}{" "}
                <a href="https://themeatelier.net/refund-policy/" target="_blank" rel="noopener noreferrer" className="no-underline text-primary hover:underline">
                  {__("Refund Policy")}
                </a>
              </p>
            </div>

            <ReviewsShowcase className="" />
          </section>
        )}

        {/* ── Pro Plugins ──────────────────────────────────────────── */}
        {activeTab === "pro-plugins-tab" && (
          <section className="themeatelier__help about-page">
            <div className="themeatelier-our-plugin-list">
              <h2 className="help_page_title !mb-6 !mt-0">{__("Upgrade your Website with our High-quality Plugins!")}</h2>
              <div className="themeatelier-our-plugin-list-wrap">
                {PRO_PLUGINS.map((p, i) => (
                  <a target="_blank" rel="noopener noreferrer" className="themeatelier-our-plugin-list-box" href={p.href} key={i}>
                    <div className="box_btn">
                      {__("View Details")} <i className="icofont-long-arrow-right" />
                    </div>
                    <img src={p.image} alt="logo" />
                    <h4>{p.title}</h4>
                    <p>{p.desc}</p>
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <footer className="border-t border-border bg-card">
        <div className="flex flex-col items-center gap-3 px-6 mx-auto text-center max-w-7xl py-7">
          <p className="m-0 text-sm text-muted-foreground">
            {__("Made With")} <i className="text-red-500 icofont-heart-alt" /> {__("By the Team")}{" "}
            <a target="_blank" rel="noopener noreferrer" href="https://themeatelier.net/" className="font-semibold no-underline hover:underline" style={{ color: BRAND }}>ThemeAtelier</a>
          </p>
          <p className="m-0 text-xs text-muted-foreground">{__("Get connected with")}</p>
          <ul className="flex items-center gap-3 p-0 m-0 list-none">
            {[
              { href: "https://www.facebook.com/ThemeAtelier/", icon: "icofont-facebook" },
              { href: "https://x.com/intent/follow?screen_name=themeatelier", icon: "icofont-x" },
              { href: "https://profiles.wordpress.org/themeatelier/#content-plugins", icon: "icofont-brand-wordpress" },
              { href: "https://www.youtube.com/@themeatelier", icon: "icofont-youtube-play" },
            ].map((s, i) => (
              <li key={i}>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={s.href}
                  className="flex items-center justify-center no-underline transition-colors rounded-full h-9 w-9 bg-muted text-muted-foreground hover:text-white"
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = BRAND)}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "")}
                >
                  <i className={s.icon} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
