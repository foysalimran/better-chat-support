import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Download,
  ExternalLink,
  Eye,
  HardDrive,
  Info,
  LayoutTemplate,
  MousePointerClick,
  Code2,
  Paintbrush,
  Settings2,
} from "lucide-react";
import { __ } from "../utils/i18n";
import ShortcodesSection from "./Shortcodes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SettingsShell, {
  SettingsActions,
  SettingsBody,
  SettingsSkeleton,
} from "@/components/settings/SettingsShell";
import SettingsCards, { SectionHeading } from "@/components/settings/SettingsCards";
import StickyColumn from "@/components/StickyColumn";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useSaveShortcut } from "../hooks/useSaveShortcut";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useLivePreviewVisible } from "../hooks/useLivePreviewVisible";
import LivePreviewToggle from "../components/preview/LivePreviewToggle";
import LiveWidgetPreviewFrame from "../components/preview/LiveWidgetPreviewFrame";
import FormField from "../components/fields/FormField";
import TextField from "../components/fields/TextField";
import TextareaField from "../components/fields/TextareaField";
import MessageTemplateField from "../components/fields/MessageTemplateField";
import SelectField from "../components/fields/SelectField";
import SwitcherField from "../components/fields/SwitcherField";
import ButtonSetField from "../components/fields/ButtonSetField";
import LayoutPresetField from "../components/fields/LayoutPresetField";
import ColorGroupField from "../components/fields/ColorGroupField";
import ColorField from "../components/fields/ColorField";
import SliderField from "../components/fields/SliderField";
import SpacingField from "../components/fields/SpacingField";
import MediaField from "../components/fields/MediaField";
import AvailabilityField from "../components/fields/AvailabilityField";
import AgentGroupField from "../components/fields/AgentGroupField";
import CheckboxGroupField from "../components/fields/CheckboxGroupField";
import BorderField from "../components/fields/BorderField";
import IconField from "../components/fields/IconField";
import VisibilityRule from "../components/fields/VisibilityRuleField";
import { timezoneOptions } from "@/lib/timezones";
import OnboardingWizard from "../components/OnboardingWizard";
import { chatApi } from "../lib/chatApi";

const { restUrl = "", nonce = "", pluginUrl = "", demoUrl = "" } = window.mcsAdmin || {};

/* Helper: build a demo URL with an optional hash anchor. */
const demo = (hash = "") => (demoUrl ? `${demoUrl}${hash}` : "#");
const HEADERS = { "X-WP-Nonce": nonce, "Content-Type": "application/json" };

/* localStorage key for remembering the last-viewed Floating Chat section. */
const SECTION_STORAGE_KEY = "mcs-floating-section";

/**
 * Option keys owned by each settings section. "Reset Section" uses this so a
 * reset only restores defaults for the active tab and leaves every other tab's
 * saved values untouched. Keys absent from the saved settings are skipped, so
 * listing a superset (including Pro-only / multi-agent keys) is safe.
 */
const SECTION_KEYS = {
  general: [
    "opt-fbid", "show_current_time", "agent-message",
    "select-timezone", "opt-availablity",
    "bubble-search", "opt-chat-agents",
  ],
  "header-footer": [
    "header_close_icon",
    "agent_photo_type", "agent-photo", "agent-name", "agent-subtitle",
    "offline_agent_subtitle", "header-content-position",
    "before-chat-icon", "before-chat-icon-native", "before-chat-icon-custom",
    "chat-button-text", "bubble-title", "bubble-subtitle",
    "footer_content", "footer_content_text",
  ],
  button: [
    "opt-button-style",
    "agent_avatar_type", "agent_avatar", "button_top_label", "bubble-text",
    "online_text", "offline_text",
    "chat_button_image_type", "chat_button_image", "chat_button_top_label", "chat_button_text",
    "circle-button-icon-1", "circle-button-icon-native", "circle-button-icon-custom",
    "circle-button-close-1", "circle-button-close-native", "circle-button-close-custom",
    "circle-animation",
    "circle-button-icon", "button-icon-native", "button-icon-custom",
    "circle-button-close", "button-close-native", "button-close-custom",
    "button_size", "button_size_custom",
    "bubble_icon_color", "bubble_icon_bg", "bubble_icon_bg_color",
    "bubble_button_bg", "bubble_button_text",
    "bubble_button_border", "bubble_icon_border", "bubble-button-padding",
    "notification_icon", "notification_number",
    "bubble_button_tooltip", "bubble_button_tooltip_text",
    "bubble_button_tooltip_background", "bubble_button_tooltip_width",
    "bubble-position", "right_bottom", "left_bottom", "right_middle", "left_middle",
    "enable-positioning-tablet", "bubble-position-tablet",
    "right_bottom_tablet", "left_bottom_tablet", "right_middle_tablet", "left_middle_tablet",
    "enable-positioning-mobile", "bubble-position-mobile",
    "right_bottom_mobile", "left_bottom_mobile", "right_middle_mobile", "left_middle_mobile",
  ],
  style: [
    "autoshow-popup", "auto_open_popup_timeout", "select-animation",
    "theme_style", "theme_background_image",
    "bubble-style", "color_settings", "send_button_color",
    "better_chat_support_typography_family", "better_chat_support_typography",
    "alternative_mSupportBubble",
  ],
  others: [
    "bubble-visibility", "visibility",
    "theme_page_target", "theme_page_all", "theme_page",
    "page_target", "page_all", "page",
    "posts_target", "posts_all", "posts",
    "product_target", "product_all", "product",
    "category_target", "category_all", "category",
    "tags_target", "tags_all", "tags",
    "product_category_target", "product_category_all", "product_category",
    "product_tags_target", "product_tags_all", "product_tags",
    // Legacy nested groups — cleared too so normalizeVisibility() does not re-seed.
    "visibility_by_theme_page", "visibility_by_page", "visibility_by_posts",
    "visibility_by_product", "visibility_by_category", "visibility_by_tags",
    "visibility_by_product_category", "visibility_by_product_tags",
  ],
  backup: [],
  shortcodes: [],
};

const SECTION_IDS = Object.keys(SECTION_KEYS);

/* Read the persisted section, validating it against the known section IDs. */
function getStoredSection() {
  try {
    const s = localStorage.getItem(SECTION_STORAGE_KEY);
    return SECTION_IDS.includes(s) ? s : "general";
  } catch {
    return "general";
  }
}

/**
 * Backward-compatibility for the typography field.
 *
 * Existing users (1,500+) saved their font in the legacy Codestar array
 * `better_chat_support_typography` = { "font-family", "font-weight",
 * "font-style", ... }. The new admin uses the flat keys
 * `better_chat_support_typography_family` / `_weight`. If the flat keys are
 * empty but the legacy array has a font, seed the flat keys from it so the
 * dropdown shows the saved font and a re-save migrates it cleanly (the legacy
 * array is left untouched, so nothing is lost).
 */
function normalizeTypography(opts) {
  if (!opts || typeof opts !== "object") return opts;
  if (opts.better_chat_support_typography_family) return opts; // already on new key

  const legacy = opts.better_chat_support_typography;
  if (!legacy || typeof legacy !== "object" || !legacy["font-family"]) return opts;

  return { ...opts, better_chat_support_typography_family: legacy["font-family"] };
}

/**
 * Backward-compatibility for Content Visibility rules.
 *
 * The legacy Codestar admin stored each rule's sub-fields inside a nested group
 * (e.g. `visibility_by_page = { page_target, page_all, page }`). The React admin
 * reads/writes them as flat keys (`page_target`, `page_all`, `page`, …). When a
 * user upgrades, their saved selections live only in the nested groups, so the
 * flat keys are empty and the selected pages/targets no longer show as chosen.
 *
 * This seeds the flat keys from the legacy nested groups when the flat key is
 * absent — restoring the previous selection on load. Saving then persists the
 * flat keys (the PHP frontend reads both formats), so it self-heals and stays
 * backward compatible without touching the legacy data.
 */
function normalizeVisibility(opts) {
  if (!opts || typeof opts !== "object") return opts;

  // group key → [sub-field flat keys]
  const GROUPS = {
    visibility_by_theme_page:       ["theme_page_target", "theme_page_all", "theme_page"],
    visibility_by_page:             ["page_target", "page_all", "page"],
    visibility_by_posts:            ["posts_target", "posts_all", "posts"],
    visibility_by_product:          ["product_target", "product_all", "product"],
    visibility_by_category:         ["category_target", "category_all", "category"],
    visibility_by_tags:             ["tags_target", "tags_all", "tags"],
    visibility_by_product_category: ["product_category_target", "product_category_all", "product_category"],
    visibility_by_product_tags:     ["product_tags_target", "product_tags_all", "product_tags"],
  };

  const next = { ...opts };
  let changed = false;

  Object.entries(GROUPS).forEach(([groupKey, fields]) => {
    const group = opts[groupKey];
    if (!group || typeof group !== "object") return;
    fields.forEach((field) => {
      // Only seed when the flat key is missing/empty so user edits always win.
      const flatEmpty = next[field] === undefined || next[field] === "" ||
        (Array.isArray(next[field]) && next[field].length === 0);
      if (flatEmpty && group[field] !== undefined && group[field] !== "") {
        next[field] = group[field];
        changed = true;
      }
    });
  });

  return changed ? next : opts;
}

/* ── rail icons (the same glyphs Chat Help gives its matching sections) ── */
const ICONS = {
  general:      Settings2,
  headerFooter: LayoutTemplate,
  button:       MousePointerClick,
  style:        Paintbrush,
  others:       Eye,
  backup:       HardDrive,
  shortcodes:   Code2,
};

/* ── icon messenger/close sets ───────────────────────────────────── */
/* Codestar-style button_set: each preset renders the actual icon glyph; the
 * `value` (icofont class) is unchanged so saved values stay compatible. */
const MESSENGER_ICONS = [
  { value: "icofont-facebook-messenger", label: "Messenger",    icon: "icofont-facebook-messenger" },
  { value: "icofont-live-support",       label: "Live Support", icon: "icofont-live-support" },
  { value: "icofont-ui-messaging",       label: "Chat",         icon: "icofont-ui-messaging" },
  { value: "icofont-telegram",           label: "Telegram",     icon: "icofont-telegram" },
  { value: "icofont-paper-plane",        label: "Paper Plane",  icon: "icofont-paper-plane" },
];
const CLOSE_ICONS = [
  { value: "icofont-close",             label: "Close",        icon: "icofont-close" },
  { value: "icofont-close-line",        label: "Close Line",   icon: "icofont-close-line" },
  { value: "icofont-close-circled",     label: "Close Circle", icon: "icofont-close-circled" },
  { value: "icofont-ui-close",          label: "UI Close",     icon: "icofont-ui-close" },
  { value: "icofont-close-squared-alt", label: "Close Square", icon: "icofont-close-squared-alt" },
];

/* Append the text choices (Native / Custom / No Icon) after the icon presets. */
const EXTRA_LABELS = { native: "Native", custom: "Custom", no_icon: "No Icon" };
/* Native (IcoFont picker) and Custom (image upload) icon sources are Pro-only;
   they stay visible but locked in the Free version. "No Icon" remains free. */
const EXTRA_PRO = { native: true, custom: true, no_icon: false };
const withExtras = (icons, ...keys) => [
  ...icons,
  ...keys.map((k) => ({ value: k, label: EXTRA_LABELS[k], pro: EXTRA_PRO[k] || false })),
];

/* Build a Messenger (m.me) URL from a username / ID / pasted link, so the
   "Test Link" button can open the Messenger chat for verification. If the
   username is invalid, Messenger handles the error naturally. */
function buildFacebookUrl(raw) {
  let v = (raw || "").trim();
  if (!v) return "";
  // Already a full URL → use as-is.
  if (/^https?:\/\//i.test(v)) return v;
  // Strip a leading @ or a pasted m.me/ | facebook.com/ prefix.
  v = v.replace(/^@/, "").replace(/^(www\.)?(m\.me|facebook\.com)\//i, "");
  return `https://m.me/${v}`;
}

/* Facebook ID input with an inline "Test Link" button. The button opens the
   entered Messenger profile in a new tab so the user can verify it, and is
   disabled while the field is empty — mirroring the WhatsApp "Test Number" UX. */
function FacebookIdField({ value = "", onChange, placeholder = "" }) {
  const trimmed = (value || "").trim();
  const disabled = trimmed === "";
  const url = buildFacebookUrl(trimmed);

  return (
    <div className="flex w-full max-w-xl items-stretch gap-2">
      <Input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1"
      />
      <Button
        asChild
        variant="outline"
        className={cn("whitespace-nowrap no-underline", disabled && "pointer-events-none opacity-50")}
      >
        <a
          href={disabled ? undefined : url}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={disabled}
          title={disabled ? __("Enter a Facebook username to test") : __("Test Link")}
          onClick={(e) => { if (disabled) e.preventDefault(); }}
        >
          <ExternalLink />
          {__("Test Link")}
        </a>
      </Button>
    </div>
  );
}

/* ── main page ────────────────────────────────────────────────────── */
export default function FloatingChat() {
  /* Settings are preloaded inline by the server (window.mcsPreloaded.opt) so the
     correct layout renders on the very first paint — no REST round-trip, no
     spinner, and no Single→Multi flicker on reload. The async fetch below still
     runs to refresh values and to load timezones / WP content, but it never
     gates the initial render when a preload is present. */
  const preloadedOpt = (typeof window !== "undefined" && window.mcsPreloaded && window.mcsPreloaded.opt) || null;
  const [settings,  setSettings]  = useState(() =>
    preloadedOpt ? normalizeVisibility(normalizeTypography(preloadedOpt)) : {}
  );
  const [timezones, setTimezones] = useState([]);
  const [wpContent, setWpContent] = useState({ pages: [], posts: [], categories: [], tags: [], products: [], product_categories: [], product_tags: [] });
  /* Only show the loading skeleton when there is no preloaded data to render. */
  const [loading,   setLoading]   = useState(!preloadedOpt);
  const [saving,    setSaving]    = useState(false);
  const [saved,     setSaved]     = useState(false);
  const [isDirty,   setIsDirty]   = useState(false);
  const [error,     setError]     = useState("");
  const [activeSection, setActiveSection] = useState(getStoredSection);
  const [previewVisible, togglePreview] = useLivePreviewVisible();
  /* Whether the preview's full-screen view is open. The sticky preview column
     drops back to plain flow while it is, so the expanded panel's z-index is
     not trapped in the sticky wrapper's stacking context (see StickyColumn). */
  const [previewExpanded, setPreviewExpanded] = useState(false);
  /* At ≤1200px the inline preview column is too cramped to be useful, so it is
     dropped there and the same preview opens in a popup instead — the page then
     keeps its single column at every width below that. The >1200px inline
     experience is unchanged. */
  const isCompact = useMediaQuery("(max-width: 1200px)");
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const { toast } = useToast();

  /* First-run setup wizard: the server flags a fresh install (nothing
     set up yet) via window.mcsAdmin.onboarding. We also honour a local "dismissed"
     flag so a user who skips it isn't nagged again on reload. */
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      if (!window.mcsAdmin?.onboarding) return false;
      return localStorage.getItem("mcs-onboarding-done") !== "1";
    } catch {
      return Boolean(window.mcsAdmin?.onboarding);
    }
  });

  const markOnboardingDone = () => {
    try { localStorage.setItem("mcs-onboarding-done", "1"); } catch { /* storage unavailable */ }
  };

  /* A pasted m.me or facebook.com link is saved as the plain username or ID:
     show what was saved, so "Test Link" opens the right address. */
  const showSavedFbid = (json) => {
    if (typeof json["opt-fbid"] === "string") setSettings((s) => ({ ...s, "opt-fbid": json["opt-fbid"] }));
  };

  /* Wizard "Finish". Messenger: merge the answers into this page's settings,
     save them and turn live chat off, because live chat replaces the bubble the
     user just set up. Live chat: the answers go to the live chat settings; the
     Facebook ID is saved here too, for the shortcode, block and bubble. Any
     saved answer also flips the server-side onboarding flag off. */
  const completeOnboarding = async (collected, mode) => {
    const live = mode === "live";
    const fbid = live ? collected.messenger : collected["opt-fbid"];
    try {
      if (live) {
        if (Object.keys(collected).length) await chatApi("/chat-settings", { method: "POST", body: collected });
      }
      if (fbid) {
        /* Finishing onboarding means the user is ready to show the floating chat,
           so default the "Choose Your Chat Experience" preset to Single Agent. */
        const merged = { ...settings, ...(live ? { "opt-fbid": fbid } : collected), chat_layout: "agent" };
        setSettings(merged);
        const res  = await fetch(`${restUrl}/settings/mcs-opt`, { method: "POST", headers: HEADERS, credentials: "same-origin", body: JSON.stringify(merged) });
        const json = await res.json();
        if (!json.success) throw new Error("save failed");
        showSavedFbid(json);
        setIsDirty(false); setSaved(true); setTimeout(() => setSaved(false), 3000);
      }
      if (!live && window.mcsAdmin?.chatEnabled) {
        await chatApi("/chat-settings", { method: "POST", body: { enabled: false } });
        window.mcsAdmin.chatEnabled = false;
      }
      toast(live
        ? { title: __("Live chat is ready"), description: __("Visitors can chat with you on your site. Change anything under Live Chat, and answer in the Inbox.") }
        : { title: __("Your Messenger bubble is live"), description: __("Prefer to chat on your site later? Turn live chat on under Live Chat.") });
    } catch { setError(__("Save failed. Please try again.")); }
    markOnboardingDone();
    setShowOnboarding(false);
  };

  const skipOnboarding = () => {
    markOnboardingDone();
    setShowOnboarding(false);
  };

  /* Newsletter opt-in: send the email to our list via our own
     REST proxy (server-side, no CORS). Throws on failure so the wizard can
     ignore it without blocking the rest of setup. */
  const subscribeNewsletter = async (email) => {
    const res  = await fetch(`${restUrl}/onboarding/subscribe`, { method: "POST", headers: HEADERS, credentials: "same-origin", body: JSON.stringify({ email }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error("subscribe failed");
  };

  /* Remember the last-viewed section across reloads (issue: active tab reset). */
  useEffect(() => {
    try { localStorage.setItem(SECTION_STORAGE_KEY, activeSection); } catch { /* storage unavailable */ }
  }, [activeSection]);

  useEffect(() => {
    Promise.all([
      fetch(`${restUrl}/settings/mcs-opt`,    { headers: HEADERS, credentials: "same-origin" }).then((r) => r.json()),
      fetch(`${restUrl}/settings/timezones`,  { headers: HEADERS, credentials: "same-origin" }).then((r) => r.json()),
      fetch(`${restUrl}/settings/wp-content`, { headers: HEADERS, credentials: "same-origin" }).then((r) => r.json()),
    ])
      .then(([opts, tzs, wpc]) => {
        /* When settings were preloaded inline, the initial state already holds
           the saved values — skip re-setting them so there is no second render
           that could cause a visible layout shift. Only seed from the fetch when
           no preload was available. */
        if (!preloadedOpt) {
          setSettings(normalizeVisibility(normalizeTypography(opts ?? {})));
        }
        setTimezones(Array.isArray(tzs) ? tzs : []);
        setWpContent(wpc ?? {});
      })
      .catch(() => { if (!preloadedOpt) setError(__("Failed to load settings.")); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
    setSaved(false);
  }, []);

  const save = async () => {
    setSaving(true); setError("");
    try {
      const res  = await fetch(`${restUrl}/settings/mcs-opt`, { method: "POST", headers: HEADERS, credentials: "same-origin", body: JSON.stringify(settings) });
      const json = await res.json();
      if (json.success) {
        showSavedFbid(json);
        setIsDirty(false); setSaved(true); setTimeout(() => setSaved(false), 3000);
        // The Save button's own "Saved" state is easy to miss — it's the
        // control the pointer just left. The toast confirms it where the eye is.
        toast({ title: __("Success"), description: __("Settings have been saved.") });
      } else {
        setError(__("Save failed. Please try again."));
      }
    } catch { setError(__("Network error.")); }
    finally { setSaving(false); }
  };

  // Ctrl/Cmd+S saves from anywhere on the page (same handler as the button).
  useSaveShortcut(save, saving);

  /**
   * Reset ONLY the active section to its defaults — every other section's saved
   * values are preserved. Section keys are removed so the inline `g(key, default)`
   * fallbacks take over; `opt-chat-agents` is restored to the default agents
   * (when provided) instead of being emptied, so default agents are never lost
   * and the UI updates instantly without a page reload.
   */
  const resetSection = (section) => {
    const keys = SECTION_KEYS[section] || [];
    if (!keys.length) return; // e.g. Backup has no resettable settings
    if (!window.confirm(__("Reset this section to default values?"))) return;

    const defaultAgents = window.mcsAdmin?.defaultAgents;
    setSettings((prev) => {
      const next = { ...prev };
      keys.forEach((k) => {
        if (k === "opt-chat-agents" && Array.isArray(defaultAgents)) {
          next[k] = defaultAgents;
        } else {
          delete next[k];
        }
      });
      return next;
    });
    setIsDirty(true);
    setSaved(false);
  };

  const exportSettings = () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" });
    const a    = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "mcs-opt-backup.json" });
    a.click();
  };
  const importSettings = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const d = JSON.parse(ev.target.result);
        if (typeof d === "object" && !Array.isArray(d)) { setSettings(d); alert(__("Imported. Click Save to apply.")); }
        else alert(__("Invalid file."));
      } catch { alert(__("Could not parse file.")); }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  /* ── typography font data (depends on BetterChatSupport_typography_json) ── */
  const fontFamilyOptions = useMemo(() => {
    const { webfonts = {} } = window.BetterChatSupport_typography_json || {};
    const opts = { "": "Default (inherit)" };
    (webfonts.safe?.fonts  || []).forEach((f) => { opts[f] = f; });
    Object.keys(webfonts.google?.fonts || {}).forEach((f) => { opts[f] = f; });
    return opts;
  }, []);

  const handleFontFamilyChange = useCallback((family) => {
    setSettings((prev) => ({ ...prev, better_chat_support_typography_family: family }));
    // Mark dirty like every other field — without it a font-only change left
    // Save disabled, so the chosen font could never be saved.
    setIsDirty(true);
    setSaved(false);
  }, []);

  if (loading) {
    /* Mirrors the real shell (rail + toolbar + field cards) so the swap to
       loaded content causes no layout shift. Only shown when settings were not
       preloaded inline (e.g. slow/edge case). */
    return <SettingsSkeleton />;
  }

  const g      = (key, def = "") => settings[key] ?? def;
  const isTrue = (k) => g(k) === true || g(k) === "true" || g(k) === 1;
  const layout = g("chat_layout", "agent");
  const isSingle = layout === "agent";
  const isButton = layout === "button";
  /* Multi-Agent is a Pro-only layout — always false in the Free version so the
     multi-agent UI blocks never render even if a legacy/Pro value is present. */
  const isMulti  = false;
  const isChatEnabled = layout !== "off";
  const btnStyle = String(g("opt-button-style", "1"));

  /* The colours the frontend falls back to when a colour key is unset (see
     Frontend/Templates/items/Buttons.php and SingleTemplate.php), so each
     colour field shows the colour actually in use instead of black. Most
     follow Primary/Secondary, which is why they are derived, not constants. */
  const brand     = g("color_settings", {}) || {};
  const primary   = brand.primary || "#0084ff";
  const secondary = brand.secondary || "#0066ff";
  const white     = { normal_color: "#ffffff", hover_color: "#ffffff" };
  const buttonBg  = {
    normal_color: g("bubble_button_bg", {})?.normal_color || primary,
    hover_color:  g("bubble_button_bg", {})?.hover_color || secondary,
  };
  const iconBgOn  = settings.bubble_icon_bg === undefined || isTrue("bubble_icon_bg");
  const COLOR_DEFAULTS = {
    bubble_button_bg:   { normal_color: primary, hover_color: secondary },
    bubble_button_text: white,
    // Simple Button with an icon background paints the icon in the button colours.
    bubble_icon_color:  btnStyle === "2" && iconBgOn ? buttonBg : white,
    send_button_color:  { color: "#ffffff", hover_color: "#ffffff", background: primary, hover_background: secondary },
  };

  const pUrl = pluginUrl;

  /* Multi-Agent List / Grid are Pro-only layouts. They remain visible in the
     Free UI but are locked (PRO badge, not selectable) — clicking opens upgrade. */
  const layoutImages = {
    off:        { image: `${pUrl}src/Admin/assets/images/off.svg`,           text: __("Disable Chat"),     demoUrl: "" },
    agent:      { image: `${pUrl}src/Admin/assets/images/single_agent.svg`,  text: __("Single Agent"),     demoUrl: demo("#example_1") },
    button:     { image: `${pUrl}src/Admin/assets/images/simple_button.svg`, text: __("Chat Button"),      demoUrl: demo("#example_9") },
    multi:      { image: `${pUrl}src/Admin/assets/images/multi_agent.svg`,   text: __("Multi-Agent List"), pro: true },
    multi_grid: { image: `${pUrl}src/Admin/assets/images/multi_grid.svg`,    text: __("Multi-Agent Grid"), pro: true },
  };
  /* Advance Button (style 10) is a Pro-only floating button style — locked in Free. */
  const btnImages = {
    "1":  { image: `${pUrl}src/Admin/assets/images/button-1.svg`,        text: __("Icon Button"),    demoUrl: demo("#shortcode") },
    "2":  { image: `${pUrl}src/Admin/assets/images/button-2.svg`,        text: __("Simple Button"),  demoUrl: demo("#shortcode") },
    "10": { image: `${pUrl}src/Admin/assets/images/advance-filled.svg`,  text: __("Advance Button"), pro: true },
  };
  const themeImages = {
    flat_theme:   { image: `${pUrl}src/Admin/assets/images/flat_theme.jpg`,   text: __("Flat Theme") },
    custom_theme: { image: `${pUrl}src/Admin/assets/images/custom_theme.jpg`, text: __("Custom Theme") },
  };

  /**
   * Build timezone options: [id, "Continent / City (Country Name)"]
   *
   * The PHP endpoint now returns [{id, code}] pairs.
   * We use Intl.DisplayNames (supported in all modern browsers) to convert the
   * ISO-3166-1 alpha-2 country code into a human-readable country name and append
   * it to the label — so searching "bangladesh", "united states", "germany" etc.
   * returns the correct timezone entries even though the identifiers use city names.
   */
  const tzOptions = timezoneOptions(timezones);

  const visChecked = Array.isArray(g("visibility")) ? g("visibility") : [];

  // Rail sections. Header & Footer is hidden for the Chat Button layout, and
  // every section but General hides while the chat is disabled — there is
  // nothing to configure until a layout is picked.
  const SECTIONS = [
    { id: "general",       label: __("General"),         icon: ICONS.general },
    { id: "header-footer", label: __("Header & Footer"),  icon: ICONS.headerFooter, hidden: isButton || !isChatEnabled },
    { id: "button",        label: __("Button"),           icon: ICONS.button,       hidden: !isChatEnabled },
    { id: "style",         label: __("Appearance"),       icon: ICONS.style,        hidden: !isChatEnabled },
    { id: "others",        label: __("Visibility"),       icon: ICONS.others,       hidden: !isChatEnabled },
    { id: "backup",        label: __("Backup"),           icon: ICONS.backup,       hidden: !isChatEnabled },
    // Shortcodes place a Messenger button inside content, so they work even
    // with the floating bubble off — this section never hides.
    { id: "shortcodes",    label: __("Shortcodes"),       icon: ICONS.shortcodes },
  ].filter((s) => !s.hidden);

  // Auto-redirect if active section becomes hidden (e.g. switching to Chat Button)
  const visibleIds = SECTIONS.map((s) => s.id);
  const safeSection = visibleIds.includes(activeSection) ? activeSection : "general";

  // Rail model consumed by SectionSidebar (id/title/icon nodes).
  const railNodes = SECTIONS.map((s) => ({ id: s.id, title: s.label, icon: s.icon }));

  // ── section content ────────────────────────────────────────────────

  const generalContent = (
    <SettingsCards>
      {/* Chat experience picker — the first row of the General section, so it
          sits inside the settings panel with every other field instead of in a
          separate full-width band above the card. */}
      <FormField helpKey="chat_layout" label="Choose Your Chat Experience"
        help="Pick the floating chat layout shown on your site.">
        <LayoutPresetField
          value={layout}
          onChange={(v) => {
            set("chat_layout", v);
            /* Switching to Chat Button hides Header & Footer — fall back to General. */
            if (v === "button" && activeSection === "header-footer") {
              setActiveSection("general");
            }
          }}
          options={layoutImages}
        />
      </FormField>

      {!isChatEnabled && (
        <div className="px-4 py-4 lg:px-5">
          <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-accent px-3 py-2 text-sm text-accent-foreground">
            <Info className="mt-0.5 size-4 shrink-0" />
            {__("Chat is disabled. You can still use shortcodes and Gutenberg blocks.")}
          </div>
        </div>
      )}

      {/* Facebook ID */}
      {(isSingle || isButton) && (
        <FormField helpKey="opt-fbid" label="Facebook ID"
          help="Add your profile or page ID to receive messages."
          desc="If your link is facebook.com/themeatelier, just use themeatelier in this field. <b>(the bubble/button will not be shown if it’s empty)</b>">
          <FacebookIdField value={g("opt-fbid")} onChange={(v) => set("opt-fbid", v)} placeholder="e.g: themeatelier" />
        </FormField>
      )}

      {/* Single agent settings */}
      {isSingle && (
        <>
          <FormField helpKey="show_current_time" label="Current Time"
            help="Enable to display the current time before the agent's message.">
            <SwitcherField value={g("show_current_time", true)} onChange={(v) => set("show_current_time", v)} />
          </FormField>
          <FormField helpKey="agent-message" label="Message From Agent"
            help="Add a custom message to display inside the agent's message box.">
            <MessageTemplateField
              value={g("agent-message", "Hello, Welcome to the site. Please click below button for chatting me through messenger.")}
              onChange={(v) => set("agent-message", v)} />
          </FormField>
        </>
      )}

      {/* Availability */}
      {(isSingle || isButton) && (
        <>
          <SectionHeading title="Availability" />
          <FormField helpKey="select-timezone" label="Timezone"
            help="Select your local timezone. Availability schedules will be applied based on this timezone.">
            <SelectField value={g("select-timezone")} onChange={(v) => set("select-timezone", v)}
              options={tzOptions} searchable placeholder="Select timezone" />
          </FormField>
          <FormField label="Availability">
            <AvailabilityField value={g("opt-availablity", {})} onChange={(v) => set("opt-availablity", v)} />
          </FormField>
        </>
      )}

      {/* Multi-agent */}
      {isMulti && (
        <>
          <SectionHeading title="Multi-Agent Settings" />
          <FormField helpKey="bubble-search" label="Show Search Field"
            help="Show or hide the search box. This helps visitors quickly find an agent when you have many agents.">
            <SwitcherField value={g("bubble-search", true)} onChange={(v) => set("bubble-search", v)} />
          </FormField>
          <FormField helpKey="opt-chat-agents" label="Chat Agents"
            help="Add and manage your chat agents. Each agent can have a name, photo, Facebook ID, pre-filled message, timezone, availability, designation, and custom online/offline text.">
            <AgentGroupField value={g("opt-chat-agents", [])} onChange={(v) => set("opt-chat-agents", v)} timezones={timezones} tzOptions={tzOptions} />
          </FormField>
        </>
      )}
    </SettingsCards>
  );

  const headerFooterContent = (
    <SettingsCards>
      {isSingle && (
        <>
          <SectionHeading title="Box Header" />
          <FormField helpKey="header_close_icon" label="Show Close Icon"
            help="Show a small close (×) button in the top-right corner of the header so visitors can close the chat box without clicking the floating bubble again.">
            <ButtonSetField value={g("header_close_icon", "yes")} onChange={(v) => set("header_close_icon", v)}
              options={{ yes: "Show", no: "Hide" }} />
          </FormField>
          <FormField helpKey="agent_photo_type" label="Agent Photo Type"
            help="Choose how the agent photo is displayed — Default shows initials from the agent name, Custom lets you upload your own, None shows no photo.">
            <ButtonSetField value={g("agent_photo_type", "default")} onChange={(v) => set("agent_photo_type", v)}
              options={{ default: "Default", custom: "Custom", none: "None" }} />
          </FormField>
          {g("agent_photo_type") === "custom" && (
            <FormField helpKey="agent-photo" label="Agent Photo"
              help="Upload an agent photo to display inside the chat bubble.">
              <MediaField value={g("agent-photo", {})} onChange={(v) => set("agent-photo", v)} />
            </FormField>
          )}
          <FormField helpKey="agent-name" label="Agent Name"
            help="Enter the agent's name to display inside the chat bubble.">
            <TextField value={g("agent-name", "John Doe")} onChange={(v) => set("agent-name", v)} />
          </FormField>
          <FormField helpKey="agent-subtitle" label="Online Subtitle"
            help="Enter a subtitle to display below the agent's name in the chat bubble.">
            <TextField value={g("agent-subtitle", "Typically replies within a day.")} onChange={(v) => set("agent-subtitle", v)} />
          </FormField>
          <FormField helpKey="offline_agent_subtitle" label="Offline Subtitle"
            help="Enter a subtitle to display when the agent is offline in the chat bubble.">
            <TextField value={g("offline_agent_subtitle", "Currently offline, will reply soon.")} onChange={(v) => set("offline_agent_subtitle", v)} />
          </FormField>
          <FormField helpKey="header-content-position" label="Header Content Alignment"
            help="Choose the alignment for the header content.">
            <ButtonSetField value={g("header-content-position", "left")} onChange={(v) => set("header-content-position", v)}
              options={{ left: "Left", center: "Center" }} />
          </FormField>
        </>
      )}

      {/* Send message button (single agent) */}
      {isSingle && (
        <>
          <SectionHeading title="Send Message Button" />
          <FormField helpKey="before-chat-icon" label="Icon for Send Message Button"
            help="Select an icon to display before the send message button text.">
            <ButtonSetField value={g("before-chat-icon", "icofont-facebook-messenger")} onChange={(v) => set("before-chat-icon", v)}
              options={withExtras(MESSENGER_ICONS, "no_icon", "native", "custom")} />
          </FormField>
          {g("before-chat-icon") === "native" && (
            <FormField helpKey="before-chat-icon-native" label="Native Icon">
              <IconField value={g("before-chat-icon-native", "icofont-facebook-messenger")} onChange={(v) => set("before-chat-icon-native", v)} />
            </FormField>
          )}
          {g("before-chat-icon") === "custom" && (
            <FormField helpKey="before-chat-icon-custom" label="Custom Icon Image">
              <MediaField value={g("before-chat-icon-custom", {})} onChange={(v) => set("before-chat-icon-custom", v)} />
            </FormField>
          )}
          <FormField helpKey="chat-button-text" label="Send Message Button Label"
            help="Enter the text to display on the send message button.">
            <TextField value={g("chat-button-text", "Send Message")} onChange={(v) => set("chat-button-text", v)} />
          </FormField>
        </>
      )}

      {/* Multi-agent header */}
      {isMulti && (
        <>
          <SectionHeading title="Box Header" />
          <FormField helpKey="bubble-title" label="Bubble Title"
            help="Enter the main title text to display at the top of the chat bubble.">
            <TextField value={g("bubble-title", "Need Help? Chat with us")} onChange={(v) => set("bubble-title", v)} />
          </FormField>
          <FormField helpKey="bubble-subtitle" label="Bubble Subtitle"
            help="Enter a subtitle to display below the main title inside the chat bubble.">
            <TextField value={g("bubble-subtitle", "Click one of our representatives below")} onChange={(v) => set("bubble-subtitle", v)} />
          </FormField>
        </>
      )}

      {/* Footer */}
      {(isSingle || isMulti) && (
        <>
          <SectionHeading title="Box Footer" />
          <FormField helpKey="footer_content" label="Footer Content"
            help="Enable or disable the footer text below the chat box. You can also replace the default text with your own custom message.">
            <SwitcherField value={g("footer_content")} onChange={(v) => set("footer_content", v)} />
          </FormField>
          {isTrue("footer_content") && (
            <FormField helpKey="footer_content_text" label="Custom Footer Text"
              help="Text or HTML shown in the footer when footer content is enabled.">
              <TextareaField value={g("footer_content_text", "Chat with us on Messenger!")} onChange={(v) => set("footer_content_text", v)} rows={3} />
            </FormField>
          )}
        </>
      )}
    </SettingsCards>
  );

  const buttonContent = (
    <SettingsCards>
      <SectionHeading title="Button Style" />
      <FormField helpKey="opt-button-style" label="Floating Button Style"
        help="Choose a style for the floating chat button.">
        <LayoutPresetField value={btnStyle} onChange={(v) => set("opt-button-style", v)} options={btnImages} />
      </FormField>

      {/* Advance button (style 10) */}
      {(isSingle || isButton) && btnStyle === "10" && (
        <>
          <FormField helpKey="agent_avatar_type" label="Agent Avatar Type">
            <ButtonSetField value={g("agent_avatar_type", "default")} onChange={(v) => set("agent_avatar_type", v)}
              options={{ default: "Default", custom: "Custom", none: "None" }} />
          </FormField>
          {g("agent_avatar_type") === "custom" && (
            <FormField helpKey="agent_avatar" label="Agent Avatar Image">
              <MediaField value={g("agent_avatar", {})} onChange={(v) => set("agent_avatar", v)} />
            </FormField>
          )}
          <FormField helpKey="button_top_label" label="Button Top Label" help="Small label above the main button text.">
            <TextField value={g("button_top_label", "John Doe / Technical support")} onChange={(v) => set("button_top_label", v)} />
          </FormField>
          <FormField helpKey="bubble-text" label="Button Main Label">
            <TextField value={g("bubble-text", "How may I help you?")} onChange={(v) => set("bubble-text", v)} />
          </FormField>
          <FormField helpKey="online_text" label="Online Text">
            <TextField value={g("online_text", "I Am Online")} onChange={(v) => set("online_text", v)} />
          </FormField>
          <FormField helpKey="offline_text" label="Offline Text">
            <TextField value={g("offline_text", "I Am Offline")} onChange={(v) => set("offline_text", v)} />
          </FormField>
        </>
      )}
      {isMulti && btnStyle === "10" && (
        <>
          <FormField helpKey="chat_button_image_type" label="Chat Button Image Type">
            <ButtonSetField value={g("chat_button_image_type", "default")} onChange={(v) => set("chat_button_image_type", v)}
              options={{ default: "Default", custom: "Custom", none: "None" }} />
          </FormField>
          {g("chat_button_image_type") === "custom" && (
            <FormField helpKey="chat_button_image" label="Chat Button Image">
              <MediaField value={g("chat_button_image", {})} onChange={(v) => set("chat_button_image", v)} />
            </FormField>
          )}
          <FormField helpKey="chat_button_top_label" label="Button Top Label">
            <TextField value={g("chat_button_top_label", "Support Team")} onChange={(v) => set("chat_button_top_label", v)} />
          </FormField>
          <FormField helpKey="chat_button_text" label="Button Main Label">
            <TextField value={g("chat_button_text", "Start a conversation")} onChange={(v) => set("chat_button_text", v)} />
          </FormField>
        </>
      )}
      {!isMulti && btnStyle === "2" && (
        <FormField helpKey="bubble-text" label="Button Main Label">
          <TextField value={g("bubble-text", "How may I help you?")} onChange={(v) => set("bubble-text", v)} />
        </FormField>
      )}
      {isMulti && btnStyle === "2" && (
        <FormField helpKey="chat_button_text" label="Button Main Label">
          <TextField value={g("chat_button_text", "Start a conversation")} onChange={(v) => set("chat_button_text", v)} />
        </FormField>
      )}

      {/* Icon Button icons */}
      {btnStyle === "1" && (
        <>
          <SectionHeading title="Icon Button Icons" />
          <FormField helpKey="circle-button-icon-1" label="Open Icon">
            <ButtonSetField value={g("circle-button-icon-1", "icofont-facebook-messenger")} onChange={(v) => set("circle-button-icon-1", v)}
              options={withExtras(MESSENGER_ICONS, "native", "custom")} />
          </FormField>
          {g("circle-button-icon-1") === "native" && (
            <FormField helpKey="circle-button-icon-native" label="Open — Native Icon">
              <IconField value={g("circle-button-icon-native", "icofont-facebook-messenger")} onChange={(v) => set("circle-button-icon-native", v)} />
            </FormField>
          )}
          {g("circle-button-icon-1") === "custom" && (
            <FormField helpKey="circle-button-icon-custom" label="Open — Custom Icon">
              <MediaField value={g("circle-button-icon-custom", {})} onChange={(v) => set("circle-button-icon-custom", v)} />
            </FormField>
          )}
          <FormField helpKey="circle-button-close-1" label="Close Icon">
            <ButtonSetField value={g("circle-button-close-1", "icofont-close")} onChange={(v) => set("circle-button-close-1", v)}
              options={withExtras(CLOSE_ICONS, "native", "custom")} />
          </FormField>
          {g("circle-button-close-1") === "native" && (
            <FormField helpKey="circle-button-close-native" label="Close — Native Icon">
              <IconField value={g("circle-button-close-native", "icofont-close")} onChange={(v) => set("circle-button-close-native", v)} />
            </FormField>
          )}
          {g("circle-button-close-1") === "custom" && (
            <FormField helpKey="circle-button-close-custom" label="Close — Custom Icon">
              <MediaField value={g("circle-button-close-custom", {})} onChange={(v) => set("circle-button-close-custom", v)} />
            </FormField>
          )}
          <FormField helpKey="circle-animation" label="Open/Close Transition Effect">
            <SelectField value={g("circle-animation", "1")} onChange={(v) => set("circle-animation", v)}
              options={[["1", "Slide Down"], ["3", "Fade"], ["2", "Rotate"], ["4", "Slide Up"]]} />
          </FormField>
        </>
      )}

      {/* Simple Button icons */}
      {btnStyle === "2" && (
        <>
          <SectionHeading title="Simple Button Icons" />
          <FormField helpKey="circle-button-icon" label="Button Icon">
            <ButtonSetField value={g("circle-button-icon", "icofont-facebook-messenger")} onChange={(v) => set("circle-button-icon", v)}
              options={withExtras(MESSENGER_ICONS, "native", "custom", "no_icon")} />
          </FormField>
          {g("circle-button-icon") === "native" && (
            <FormField helpKey="button-icon-native" label="Button — Native Icon">
              <IconField value={g("button-icon-native", "icofont-facebook-messenger")} onChange={(v) => set("button-icon-native", v)} />
            </FormField>
          )}
          {g("circle-button-icon") === "custom" && (
            <FormField helpKey="button-icon-custom" label="Button — Custom Icon">
              <MediaField value={g("button-icon-custom", {})} onChange={(v) => set("button-icon-custom", v)} />
            </FormField>
          )}
          {g("circle-button-icon") !== "no_icon" && (
            <>
              <FormField helpKey="circle-button-close" label="Close Icon">
                <ButtonSetField value={g("circle-button-close", "icofont-close")} onChange={(v) => set("circle-button-close", v)}
                  options={withExtras(CLOSE_ICONS, "native", "custom")} />
              </FormField>
              {g("circle-button-close") === "native" && (
                <FormField helpKey="button-close-native" label="Close — Native Icon">
                  <IconField value={g("button-close-native", "icofont-close")} onChange={(v) => set("button-close-native", v)} />
                </FormField>
              )}
              {g("circle-button-close") === "custom" && (
                <FormField helpKey="button-close-custom" label="Close — Custom Icon">
                  <MediaField value={g("button-close-custom", {})} onChange={(v) => set("button-close-custom", v)} />
                </FormField>
              )}
            </>
          )}
        </>
      )}

      {/* Size */}
      <SectionHeading title="Button Size" />
      <FormField helpKey="button_size" label="Button Size">
        <ButtonSetField value={g("button_size", "1")} onChange={(v) => set("button_size", v)}
          options={[["0.7", "XS"], ["0.8", "S"], ["1", "M"], ["1.2", "L"], ["1.4", "XL"], ["1.6", "XXL"], ["custom", "Custom"]].map(([value, label]) => ({ value, label }))} />
      </FormField>
      {g("button_size") === "custom" && (
        <FormField helpKey="button_size_custom" label="Custom Size" help="Scale % relative to normal size (100%).">
          <SliderField value={g("button_size_custom", 100)} onChange={(v) => set("button_size_custom", v)} min={40} max={300} unit="%" />
        </FormField>
      )}

      {/* Colors */}
      <SectionHeading title="Colors" />
      {btnStyle !== "10" && (
        <FormField helpKey="bubble_icon_color" label="Icon Color">
          <ColorGroupField value={g("bubble_icon_color", {})} onChange={(v) => set("bubble_icon_color", v)}
            defaults={COLOR_DEFAULTS.bubble_icon_color}
            options={{ normal_color: "Normal", hover_color: "Hover" }} />
        </FormField>
      )}
      {btnStyle === "2" && (
        <>
          <FormField helpKey="bubble_icon_bg" label="Icon Background">
            <SwitcherField value={g("bubble_icon_bg", true)} onChange={(v) => set("bubble_icon_bg", v)} />
          </FormField>
          {isTrue("bubble_icon_bg") && (
            <FormField helpKey="bubble_icon_bg_color" label="Icon Background Color">
              <ColorGroupField value={g("bubble_icon_bg_color", { normal_color: "#ffffff", hover_color: "#ffffff" })} onChange={(v) => set("bubble_icon_bg_color", v)}
                defaults={{ normal_color: "#ffffff", hover_color: "#ffffff" }}
                options={{ normal_color: "Normal", hover_color: "Hover" }} />
            </FormField>
          )}
        </>
      )}
      <FormField helpKey="bubble_button_bg" label="Button Background">
        <ColorGroupField value={g("bubble_button_bg", {})} onChange={(v) => set("bubble_button_bg", v)}
          defaults={COLOR_DEFAULTS.bubble_button_bg}
          options={{ normal_color: "Normal", hover_color: "Hover" }} />
      </FormField>
      {btnStyle !== "1" && (
        <FormField helpKey="bubble_button_text" label="Button Label Color">
          <ColorGroupField value={g("bubble_button_text", {})} onChange={(v) => set("bubble_button_text", v)}
            defaults={COLOR_DEFAULTS.bubble_button_text}
            options={{ normal_color: "Normal", hover_color: "Hover" }} />
        </FormField>
      )}

      {/* Borders & padding */}
      <SectionHeading title="Border &amp; Padding" />
      <FormField helpKey="bubble_button_border" label="Button Border">
        <BorderField value={g("bubble_button_border", { all: "0", style: "solid", color: "", hover_color: "", border_radius: "50" })} onChange={(v) => set("bubble_button_border", v)} />
      </FormField>
      {btnStyle !== "1" && (
        <>
          <FormField helpKey="bubble_icon_border" label="Icon Border">
            <BorderField value={g("bubble_icon_border", { all: "0", style: "solid", color: "#ffffff", hover_color: "#ffffff", border_radius: "50" })} onChange={(v) => set("bubble_icon_border", v)} />
          </FormField>
          <FormField helpKey="bubble-button-padding" label="Button Padding">
            <SpacingField value={g("bubble-button-padding", { top: "5", right: "15", bottom: "5", left: "6", unit: "px" })} onChange={(v) => set("bubble-button-padding", v)} />
          </FormField>
        </>
      )}

      {/* Notification badge */}
      <SectionHeading title="Notification Badge" />
      <FormField helpKey="notification_icon" label="Show Notification Icon">
        <SwitcherField value={g("notification_icon")} onChange={(v) => set("notification_icon", v)}  />
      </FormField>
      {isTrue("notification_icon") && (
        <FormField helpKey="notification_number" label="Notification Number" help="Number shown on the badge. None = no number.">
          <SelectField value={g("notification_number", "")} onChange={(v) => set("notification_number", v)}
            options={[["", "None"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"]]} />
        </FormField>
      )}

      {/* Tooltip */}
      <SectionHeading title="Button Tooltip" />
      <FormField helpKey="bubble_button_tooltip" label="Tooltip Behaviour">
        <ButtonSetField value={g("bubble_button_tooltip", "on_hover")} onChange={(v) => set("bubble_button_tooltip", v)}
          options={{ on_hover: "On Hover", show: "Always Show", hide: "Hide" }} />
      </FormField>
      {g("bubble_button_tooltip") !== "hide" && (
        <>
          <FormField helpKey="bubble_button_tooltip_text" label="Tooltip Text">
            <TextField value={g("bubble_button_tooltip_text", "Need Help? Chat with us")} onChange={(v) => set("bubble_button_tooltip_text", v)} />
          </FormField>
          <FormField helpKey="bubble_button_tooltip_background" label="Tooltip Background">
            <ColorField value={g("bubble_button_tooltip_background", "#f5f7f9")} onChange={(v) => set("bubble_button_tooltip_background", v)} defaultValue="#f5f7f9" />
          </FormField>
          <FormField helpKey="bubble_button_tooltip_width" label="Tooltip Width" help="Max width in px.">
            <SliderField value={g("bubble_button_tooltip_width", 180)} onChange={(v) => set("bubble_button_tooltip_width", v)} min={20} max={500} step={5} unit="px" />
          </FormField>
        </>
      )}

      {/* Position */}
      <SectionHeading title="Position" />
      <FormField helpKey="bubble-position" label="Bubble Position">
        <ButtonSetField variant="position" value={g("bubble-position", "bottom_right")} onChange={(v) => set("bubble-position", v)}
          options={{ bottom_right: "Bottom Right", bottom_left: "Bottom Left", middle_right: "Middle Right", middle_left: "Middle Left" }} />
      </FormField>
      {g("bubble-position") === "bottom_right"  && <FormField helpKey="right_bottom" label="Margin — Bottom Right"><SpacingField top={false} left={false} value={g("right_bottom", { right: "30", bottom: "30", unit: "px" })} onChange={(v) => set("right_bottom", v)} /></FormField>}
      {g("bubble-position") === "bottom_left"   && <FormField helpKey="left_bottom" label="Margin — Bottom Left"><SpacingField top={false} right={false} value={g("left_bottom", { left: "30", bottom: "30", unit: "px" })} onChange={(v) => set("left_bottom", v)} /></FormField>}
      {g("bubble-position") === "middle_right"  && <FormField helpKey="right_middle" label="Margin — Middle Right"><SpacingField top={false} left={false} bottom={false} value={g("right_middle", { right: "20", unit: "px" })} onChange={(v) => set("right_middle", v)} /></FormField>}
      {g("bubble-position") === "middle_left"   && <FormField helpKey="left_middle" label="Margin — Middle Left"><SpacingField top={false} right={false} bottom={false} value={g("left_middle", { left: "20", unit: "px" })} onChange={(v) => set("left_middle", v)} /></FormField>}
      <FormField helpKey="enable-positioning-tablet" label="Different Position for Tablet"><SwitcherField value={g("enable-positioning-tablet")} onChange={(v) => set("enable-positioning-tablet", v)} labelOn="Yes" labelOff="No" /></FormField>
      {isTrue("enable-positioning-tablet") && (
        <>
          <FormField helpKey="bubble-position-tablet" label="Tablet Position"><ButtonSetField variant="position" value={g("bubble-position-tablet", "bottom_right")} onChange={(v) => set("bubble-position-tablet", v)} options={{ bottom_right: "Bottom Right", bottom_left: "Bottom Left", middle_right: "Middle Right", middle_left: "Middle Left" }} /></FormField>
          {g("bubble-position-tablet") === "bottom_right"  && <FormField helpKey="right_bottom_tablet" label="Tablet — Bottom Right"><SpacingField top={false} left={false} value={g("right_bottom_tablet", { right: "30", bottom: "30", unit: "px" })} onChange={(v) => set("right_bottom_tablet", v)} /></FormField>}
          {g("bubble-position-tablet") === "bottom_left"   && <FormField helpKey="left_bottom_tablet" label="Tablet — Bottom Left"><SpacingField top={false} right={false} value={g("left_bottom_tablet", { left: "30", bottom: "30", unit: "px" })} onChange={(v) => set("left_bottom_tablet", v)} /></FormField>}
          {g("bubble-position-tablet") === "middle_right"  && <FormField helpKey="right_middle_tablet" label="Tablet — Middle Right"><SpacingField top={false} left={false} bottom={false} value={g("right_middle_tablet", { right: "20", unit: "px" })} onChange={(v) => set("right_middle_tablet", v)} /></FormField>}
          {g("bubble-position-tablet") === "middle_left"   && <FormField helpKey="left_middle_tablet" label="Tablet — Middle Left"><SpacingField top={false} right={false} bottom={false} value={g("left_middle_tablet", { left: "20", unit: "px" })} onChange={(v) => set("left_middle_tablet", v)} /></FormField>}
        </>
      )}
      <FormField helpKey="enable-positioning-mobile" label="Different Position for Mobile"><SwitcherField value={g("enable-positioning-mobile")} onChange={(v) => set("enable-positioning-mobile", v)} labelOn="Yes" labelOff="No" /></FormField>
      {isTrue("enable-positioning-mobile") && (
        <>
          <FormField helpKey="bubble-position-mobile" label="Mobile Position"><ButtonSetField variant="position" value={g("bubble-position-mobile", "bottom_right")} onChange={(v) => set("bubble-position-mobile", v)} options={{ bottom_right: "Bottom Right", bottom_left: "Bottom Left", middle_right: "Middle Right", middle_left: "Middle Left" }} /></FormField>
          {g("bubble-position-mobile") === "bottom_right"  && <FormField helpKey="right_bottom_mobile" label="Mobile — Bottom Right"><SpacingField top={false} left={false} value={g("right_bottom_mobile", { right: "30", bottom: "30", unit: "px" })} onChange={(v) => set("right_bottom_mobile", v)} /></FormField>}
          {g("bubble-position-mobile") === "bottom_left"   && <FormField helpKey="left_bottom_mobile" label="Mobile — Bottom Left"><SpacingField top={false} right={false} value={g("left_bottom_mobile", { left: "30", bottom: "30", unit: "px" })} onChange={(v) => set("left_bottom_mobile", v)} /></FormField>}
          {g("bubble-position-mobile") === "middle_right"  && <FormField helpKey="right_middle_mobile" label="Mobile — Middle Right"><SpacingField top={false} left={false} bottom={false} value={g("right_middle_mobile", { right: "20", unit: "px" })} onChange={(v) => set("right_middle_mobile", v)} /></FormField>}
          {g("bubble-position-mobile") === "middle_left"   && <FormField helpKey="left_middle_mobile" label="Mobile — Middle Left"><SpacingField top={false} right={false} bottom={false} value={g("left_middle_mobile", { left: "20", unit: "px" })} onChange={(v) => set("left_middle_mobile", v)} /></FormField>}
        </>
      )}
    </SettingsCards>
  );

  const styleContent = (
    <SettingsCards>
      {(isSingle || isMulti) && (
        <>
          <SectionHeading title="Popup Behaviour" />
          <FormField helpKey="autoshow-popup" label="Auto Open Popup" help="Automatically opens the chat popup on page load.">
            <SwitcherField value={g("autoshow-popup", false)} onChange={(v) => set("autoshow-popup", v)} />
          </FormField>
          {isTrue("autoshow-popup") && (
            <FormField helpKey="auto_open_popup_timeout" label="Auto Open Delay" help="Delay in ms before auto-opening (0 = immediate).">
              <SliderField value={g("auto_open_popup_timeout", 0)} onChange={(v) => set("auto_open_popup_timeout", v)} min={0} max={30000} step={100} unit="ms" />
            </FormField>
          )}
          <FormField helpKey="select-animation" label="Bubble Animation" help="How the chat bubble appears on screen.">
            <SelectField value={g("select-animation", "random")} onChange={(v) => set("select-animation", v)}
              options={{ "1": "Fade Right", "2": "Fade Down", "3": "Ease Down", "4": "Fade In Scale", "5": "Rotation", "6": "Slide Fall", "7": "Slide Down", "8": "Rotate Left", "9": "Flip Horizontal", "10": "Flip Vertical", "11": "Flip Up", "12": "Super Scaled", "13": "Slide Up", random: "Random" }} />
          </FormField>
          <FormField helpKey="theme_style" label="Theme Style" help="Visual style for the chat popup.">
            <LayoutPresetField value={g("theme_style", "flat_theme")} onChange={(v) => set("theme_style", v)} options={themeImages} />
          </FormField>
          {g("theme_style") === "custom_theme" && (
            <FormField label="Background Image">
              <MediaField value={g("theme_background_image", {})} onChange={(v) => set("theme_background_image", v)} />
            </FormField>
          )}
        </>
      )}
      <SectionHeading title="Color Scheme" />
      <FormField helpKey="bubble-style" label="Bubble Layout Mode" help="Light / Dark / Night colour mode.">
        {/* Dark Mode and Night Mode are Pro-only — shown but locked (PRO badge,
            non-interactive). Only Light Mode is selectable in Free. */}
        <ButtonSetField value={g("bubble-style", "default")} onChange={(v) => set("bubble-style", v)}
          options={[
            { value: "default", label: "Light Mode" },
            { value: "dark",    label: "Dark Mode",  pro: true },
            { value: "night",   label: "Night Mode", pro: true },
          ]} />
      </FormField>
      <FormField helpKey="color_settings" label="Primary & Secondary Colors" help="Brand colours used throughout the chat bubble.">
        <ColorGroupField value={g("color_settings", { primary: "#0084ff", secondary: "#0066ff" })} onChange={(v) => set("color_settings", v)}
          defaults={{ primary: "#0084ff", secondary: "#0066ff" }}
          options={{ primary: "Primary", secondary: "Secondary" }} />
      </FormField>
      <FormField helpKey="send_button_color" label="Send Button Colors">
        <ColorGroupField value={g("send_button_color", {})} onChange={(v) => set("send_button_color", v)}
          defaults={COLOR_DEFAULTS.send_button_color}
          options={{ color: "Color", hover_color: "Hover Color", background: "Background", hover_background: "Hover Background" }} />
      </FormField>
      <SectionHeading title="Typography" />
      <FormField helpKey="better_chat_support_typography_family" label="Google Font Family" help="Leave blank to inherit the site's font.">
        <SelectField value={g("better_chat_support_typography_family", "")} onChange={handleFontFamilyChange}
          options={fontFamilyOptions} searchable placeholder="Search fonts…" />
      </FormField>
      <SectionHeading title="Other" />
      <FormField helpKey="alternative_mSupportBubble" label="Custom Bubble Trigger" help="Extra CSS selectors that also open the chat (e.g. .my-btn, #chat-trigger).">
        <TextField value={g("alternative_mSupportBubble", "")} onChange={(v) => set("alternative_mSupportBubble", v)} placeholder=".classname, #idname" />
      </FormField>
    </SettingsCards>
  );

  const othersContent = (
    <SettingsCards>
      <SectionHeading title="Device Visibility" />
      <FormField helpKey="bubble-visibility" label="Show Chat On" help="Control which device types see the chat bubble.">
        <ButtonSetField value={g("bubble-visibility", "everywhere")} onChange={(v) => set("bubble-visibility", v)}
          options={{ everywhere: "Everywhere", desktop: "Desktop Only", tablet: "Tablet Only", mobile: "Mobile Only" }} />
      </FormField>
      <SectionHeading title="Content Visibility" />
      <FormField helpKey="visibility" label="Enable Visibility Rules By"
        help="Select content types that should use include/exclude rules.">
        <CheckboxGroupField value={visChecked} onChange={(v) => set("visibility", v)}
          options={{
            theme_page: "Theme Pages",
            page: "Pages",
            posts: { label: "Posts", pro: true },
            product: { label: "Products", pro: true },
            category: { label: "Post Categories", pro: true },
            tags: { label: "Post Tags", pro: true },
            product_category: { label: "Product Categories", pro: true },
            product_tags: { label: "Product Tags", pro: true },
          }} />
      </FormField>
      {/* Posts / Products / Categories / Tags visibility rules are Pro-only and
          shown as locked above; only Theme Pages and Pages are usable in Free. */}
      {visChecked.length > 0 && (
        <div className="flex flex-col gap-3 px-4 py-4 lg:px-5 lg:py-5">
          <VisibilityRule label={__("Theme Pages")} isChecked={visChecked.includes("theme_page")} targetKey="theme_page_target" allKey="theme_page_all" listKey="theme_page" listItems={[{ id: "post_page", title: __("Blog Page") }, { id: "404_page", title: __("404 Page") }, { id: "search_page", title: __("Search Page") }]} value={settings} onChange={setSettings} />
          <VisibilityRule label={__("Pages")} isChecked={visChecked.includes("page")} targetKey="page_target" allKey="page_all" listKey="page" listItems={wpContent.pages} value={settings} onChange={setSettings} />
        </div>
      )}
    </SettingsCards>
  );

  const backupContent = (
    <SettingsCards>
      <SectionHeading title="Export" />
      <FormField label="Export Settings" help="Download your current settings as a JSON backup file.">
        <Button type="button" onClick={exportSettings}>
          <Download />
          {__("Download Backup")}
        </Button>
      </FormField>
      <SectionHeading title="Import" />
      <FormField label="Import Settings" help="Restore settings from a previously exported JSON file. This overwrites current settings.">
        <div className="space-y-2">
          <input type="file" accept=".json,application/json" onChange={importSettings}
            className="block cursor-pointer text-sm text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-input file:bg-card file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-accent" />
          <p className="m-0 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            {__("After importing, click")} <strong>{__("Save Settings")}</strong> {__("to apply.")}
          </p>
        </div>
      </FormField>
    </SettingsCards>
  );

  const SECTION_CONTENT = {
    general:       generalContent,
    "header-footer": headerFooterContent,
    button:        buttonContent,
    style:         styleContent,
    others:        othersContent,
    backup:        backupContent,
    shortcodes:    <ShortcodesSection />,
  };

  // The shortcode builder saves nothing and the bubble preview does not show
  // it, so Save and Preview step aside there.
  const isShortcodes = safeSection === "shortcodes";

  const activeLabel = SECTIONS.find((s) => s.id === safeSection)?.label;

  // Backup is a tool rather than a form: nothing in it is reset.
  const actionButtons = (
    <SettingsActions
      onSave={save}
      onReset={SECTION_KEYS[safeSection]?.length ? () => resetSection(safeSection) : undefined}
      saving={saving}
      saved={saved}
      dirty={isDirty}
    />
  );

  // The preview control lives in the toolbar beside Save, not floating over
  // the page. Above 1200px it shows/hides the inline column; at and below it
  // the column would squeeze or stack under the settings, so the same preview
  // opens as a popup instead.
  const previewButton = isCompact ? (
    <Button type="button" variant="outline" onClick={() => setPreviewModalOpen(true)}>
      <Eye />
      <span className="hidden sm:inline">{__("Live Preview")}</span>
    </Button>
  ) : (
    <LivePreviewToggle visible={previewVisible} onToggle={togglePreview} variant="outline" />
  );

  // ── render ─────────────────────────────────────────────────────────

  return (
    <>
      <SettingsShell
        title="Messenger"
        storageKey="mcs-floating-sidebar"
        rail={railNodes}
        active={safeSection}
        onSelect={setActiveSection}
        sectionTitle={activeLabel}
        toolbar={isShortcodes ? null : <>{previewButton}{actionButtons}</>}
      >
        {/* Fields | preview row. `relative` anchors StickyColumn's "stop at the
            bottom" mode; flex (not grid) so the preview's width is a plain
            animatable number — hiding it collapses it to 0 and lets the fields
            reclaim the space. */}
        <div className="relative flex flex-col items-start lg:flex-row">
          <div className="w-full min-w-0 flex-1">
            <SettingsBody>
              {error && (
                <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}
              {SECTION_CONTENT[safeSection] ?? null}
            </SettingsBody>
          </div>

          {/* StickyColumn must be a *direct* child of the relative flex row (its
              sticky math measures `placeholder.parentElement`). The width and
              show/hide collapse live on the placeholder so it keeps an explicit
              width once the overlay goes `fixed`.

              topOffset: admin bar (32) + app header (64) + toolbar (61), plus
              the 20px gap above the first card — so the preview and the fields
              start on the same line. */}
          {!isCompact && !isShortcodes && (
            <StickyColumn
              topOffset={177}
              disabled={previewExpanded}
              className={cn(
                "w-full shrink-0 overflow-hidden opacity-100 transition-[width,opacity] duration-300 ease-in-out",
                previewVisible ? "lg:w-[420px] xl:w-[460px] 2xl:w-[520px]" : "lg:w-0 lg:opacity-0",
              )}
            >
              {/* Padding lives on this inner wrapper, not the placeholder: once
                  the overlay goes `fixed` it is positioned from the
                  placeholder's border box, so padding there would be ignored. */}
              <div className="pr-5 pb-5">
                <LiveWidgetPreviewFrame
                  values={settings}
                  onExpandedChange={setPreviewExpanded}
                />
              </div>
            </StickyColumn>
          )}
        </div>
      </SettingsShell>

      {/* ≤1200px: the same Live Preview, opened as the frame's own full-screen
          ("expanded") overlay instead of an inline column. It is
          `position: fixed`, so it is never clipped by a parent's overflow or
          stacking context. Mounted only while open, so exactly ONE preview
          instance ever runs, live-synced with the current settings. Exiting
          (minimise / Esc / click-away) plays the close animation and then
          reports `false`, which unmounts it. */}
      {isCompact && previewModalOpen && (
        <LiveWidgetPreviewFrame
          values={settings}
          autoExpand
          onExpandedChange={(open) => {
            if (!open) setPreviewModalOpen(false);
          }}
        />
      )}

      {/* First-run animated setup wizard (fresh install only). */}
      {showOnboarding && (
        <OnboardingWizard
          userName={window.mcsAdmin?.userName || ""}
          defaultEmail={window.mcsAdmin?.adminEmail || ""}
          liveChat={Boolean(window.mcsAdmin?.chatEnabled)}
          onComplete={completeOnboarding}
          onSubscribe={subscribeNewsletter}
          onSkip={skipOnboarding}
        />
      )}
    </>
  );
}
