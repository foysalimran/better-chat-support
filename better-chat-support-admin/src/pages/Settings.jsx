import { useState, useEffect, useCallback } from "react";
import CodeEditor from "../components/CodeEditor";
import FormField from "../components/fields/FormField";
import SwitcherField from "../components/fields/SwitcherField";
import SelectField from "../components/fields/SelectField";
import { Checkbox } from "@/components/ui/checkbox";
import SettingsShell, {
  SettingsActions,
  SettingsBody,
  SettingsSkeleton,
} from "@/components/settings/SettingsShell";
import SettingsCards from "@/components/settings/SettingsCards";
import {
  SETTINGS_SECTIONS as SECTIONS,
  SETTINGS_SECTION_STORAGE_KEY,
  SETTINGS_SIDEBAR_STORAGE_KEY,
} from "@/components/settings/settingsSections";
import { useToast } from "@/hooks/use-toast";
import { __ } from "../utils/i18n";
import { useSaveShortcut } from "../hooks/useSaveShortcut";

const { restUrl = "", nonce = "" } = window.mcsAdmin || {};
const HEADERS = { "X-WP-Nonce": nonce, "Content-Type": "application/json" };

/**
 * Option keys owned by the Advanced section. "Reset Section" only clears these
 * so unrelated values stored in the same option (e.g. the Pro license key) are
 * never wiped by an Advanced reset.
 */
const ADVANCED_KEYS = ["cleanup_data_deletion", "open_in_new_tab", "analytics_retention_days", "analytics_track_editors", "mcs_custom_css", "mcs_custom_js"];

/* Raw analytics events older than this are deleted in the background. */
const RETENTION_OPTIONS = [
  ["30", "30 days"],
  ["90", "90 days"],
  ["180", "180 days"],
  ["365", "1 year"],
  ["730", "2 years"],
  ["0", "Keep forever"],
];

/* ── Advanced panel ────────────────────────────────────────────────── */
function AdvancedPanel({ settings, onChange, error }) {
  const g    = (k, d = "") => settings[k] ?? d;
  const set  = (k, v) => onChange({ ...settings, [k]: v });
  /* Strict truthy check — value is OFF by default unless explicitly enabled. */
  const bool = (k) => { const v = g(k); return v === true || v === "true" || v === 1 || v === "1"; };

  return (
    <>
      {error && (
        <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <SettingsCards>
        {/* A single checkbox is a boolean in everything but the control it
            draws, so it takes the switch row: text left, control pinned right. */}
        <FormField inline label="Clean-up Data on Deletion" helpKey="cleanup_data_deletion"
          help="Completely remove all plugin data when the plugin is deleted.">
          <Checkbox
            /* Default OFF — only checked when explicitly enabled (strict boolean). */
            checked={bool("cleanup_data_deletion")}
            onCheckedChange={(c) => set("cleanup_data_deletion", c === true)}
            aria-label={__("Clean-up Data on Deletion")}
          />
        </FormField>
        <FormField label="Open in New Tab" helpKey="open_in_new_tab"
          help="Open the Messenger chat link in a new browser tab when clicked.">
          <SwitcherField value={bool("open_in_new_tab")} onChange={(v) => set("open_in_new_tab", v)} />
        </FormField>
        <FormField label="Analytics Data Retention" helpKey="analytics_retention_days"
          help="How long to keep individual analytics events. Daily totals are kept, so older reports still work.">
          <SelectField
            value={String(g("analytics_retention_days", "90"))}
            onChange={(v) => set("analytics_retention_days", v)}
            options={RETENTION_OPTIONS.map(([v, l]) => [v, __(l)])}
            triggerClassName="w-full max-w-xs"
          />
        </FormField>
        <FormField label="Track Logged-in Editors" helpKey="analytics_track_editors"
          help="Count visits from logged-in users who can edit posts, such as admins and editors. Off by default, so your own visits do not skew the numbers.">
          <SwitcherField value={bool("analytics_track_editors")} onChange={(v) => set("analytics_track_editors", v)} />
        </FormField>

        {/* Code editors (Monaco — VS Code-like syntax highlighting) */}
        <FormField label="Custom CSS" helpKey="mcs_custom_css"
          help="Add your own CSS to override or extend the default chat styling.">
          <CodeEditor
            language="css"
            label="CSS"
            value={g("mcs_custom_css")}
            onChange={(v) => set("mcs_custom_css", v)}
          />
        </FormField>
        <FormField label="Custom JavaScript" helpKey="mcs_custom_js"
          help="Add your own JavaScript to extend or customise chat behaviour.">
          <CodeEditor
            language="javascript"
            label="JS"
            value={g("mcs_custom_js")}
            onChange={(v) => set("mcs_custom_js", v)}
          />
        </FormField>
      </SettingsCards>
    </>
  );
}

/* License management is a Pro-only feature and is omitted from the Free version. */

/* ── Main settings page ─────────────────────────────────────────────── */
export default function Settings() {
  const sectionIds = SECTIONS.map((s) => s.id);
  const [activeSection, setActiveSection] = useState(() => {
    try {
      const s = localStorage.getItem(SETTINGS_SECTION_STORAGE_KEY);
      return sectionIds.includes(s) ? s : "advanced";
    } catch {
      return "advanced";
    }
  });
  /* Settings are preloaded inline by the server (window.mcsPreloaded.settings)
     so the page renders instantly on reload — no REST round-trip, no spinner,
     no layout shift. The async fetch below still refreshes the values but never
     gates the initial render when a preload is present. */
  const preloadedSettings = (typeof window !== "undefined" && window.mcsPreloaded && window.mcsPreloaded.settings) || null;
  const [settings,      setSettings]      = useState(() => preloadedSettings ?? {});
  const [loading,       setLoading]       = useState(!preloadedSettings);
  const [saving,        setSaving]        = useState(false);
  const [saved,         setSaved]         = useState(false);
  const [isDirty,       setIsDirty]       = useState(false);
  const [error,         setError]         = useState("");
  const { toast } = useToast();

  useEffect(() => {
    fetch(`${restUrl}/settings/mcs_settings`, { headers: HEADERS, credentials: "same-origin" })
      .then((r) => r.json())
      /* Skip re-setting when preloaded — avoids a second render / layout shift. */
      .then((d) => { if (!preloadedSettings) setSettings(d ?? {}); })
      .catch(() => { if (!preloadedSettings) setError(__("Failed to load settings.")); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Remember the last-viewed section across reloads (issue: active tab reset). */
  useEffect(() => {
    try { localStorage.setItem(SETTINGS_SECTION_STORAGE_KEY, activeSection); } catch { /* storage unavailable */ }
  }, [activeSection]);

  /* Wrap setSettings so every change marks the form dirty. */
  const handleChange = useCallback((newSettings) => {
    setSettings(newSettings);
    setIsDirty(true);
    setSaved(false);
  }, []);

  const save = async () => {
    setSaving(true); setError("");
    try {
      const res  = await fetch(`${restUrl}/settings/mcs_settings`, { method: "POST", headers: HEADERS, credentials: "same-origin", body: JSON.stringify(settings) });
      const json = await res.json();
      if (json.success) {
        setIsDirty(false); setSaved(true); setTimeout(() => setSaved(false), 3000);
        toast({ title: __("Success"), description: __("Settings have been saved.") });
      }
      else setError(__("Save failed. Please try again."));
    } catch { setError(__("Network error. Please try again.")); }
    finally  { setSaving(false); }
  };

  // Ctrl/Cmd+S saves from anywhere on the page (same handler as the button).
  useSaveShortcut(save, saving);

  /* Reset ONLY the Advanced keys — other values in mcs_settings are preserved. */
  const resetSection = () => {
    if (!window.confirm(__("Reset this section to default values?"))) return;
    setSettings((prev) => {
      const next = { ...prev };
      ADVANCED_KEYS.forEach((k) => delete next[k]);
      return next;
    });
    setIsDirty(true);
    setSaved(false);
  };

  const railNodes = SECTIONS.map((s) => ({ id: s.id, title: __(s.label), icon: s.icon }));
  const activeLabel = SECTIONS.find((s) => s.id === activeSection)?.label;

  if (loading) {
    /* Mirrors the real shell so the swap to loaded content causes no layout
       shift. Only shown when settings were not preloaded inline. */
    return <SettingsSkeleton railItems={SECTIONS.length} />;
  }

  return (
    <SettingsShell
      title={__("Settings")}
      storageKey={SETTINGS_SIDEBAR_STORAGE_KEY}
      rail={railNodes}
      active={activeSection}
      onSelect={setActiveSection}
      sectionTitle={__(activeLabel)}
      toolbar={
        <SettingsActions
          onSave={save}
          onReset={resetSection}
          saving={saving}
          saved={saved}
          dirty={isDirty}
        />
      }
    >
      <SettingsBody>
        {activeSection === "advanced" && (
          <AdvancedPanel settings={settings} onChange={handleChange} error={error} />
        )}
      </SettingsBody>
    </SettingsShell>
  );
}
