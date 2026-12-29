import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Bot, Clock, Eye, Building2, Inbox as InboxIcon, Mail, MessageSquareText, Paintbrush, Settings2, Share2, ClipboardList } from "lucide-react";
import FormField from "../components/fields/FormField";
import SwitcherField from "../components/fields/SwitcherField";
import TextField from "../components/fields/TextField";
import TextareaField from "../components/fields/TextareaField";
import ButtonSetField from "../components/fields/ButtonSetField";
import ColorField from "../components/fields/ColorField";
import SliderField from "../components/fields/SliderField";
import MediaField from "../components/fields/MediaField";
import SelectField from "../components/fields/SelectField";
import AvailabilityField from "../components/fields/AvailabilityField";
import CheckboxGroupField from "../components/fields/CheckboxGroupField";
import DepartmentsField from "../components/fields/DepartmentsField";
import VisibilityRule from "../components/fields/VisibilityRuleField";
import { timezoneOptions } from "@/lib/timezones";
import SettingsCards, { SectionHeading } from "@/components/settings/SettingsCards";
import SettingsShell, { SettingsActions, SettingsBody, SettingsSkeleton } from "@/components/settings/SettingsShell";
import StickyColumn from "@/components/StickyColumn";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import LivePreviewToggle from "../components/preview/LivePreviewToggle";
import LiveChatPreview from "../components/preview/LiveChatPreview";
import { useLivePreviewVisible } from "../hooks/useLivePreviewVisible";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useSaveShortcut } from "../hooks/useSaveShortcut";
import { chatApi } from "@/lib/chatApi";
import AiAssistantSection from "@/components/AiAssistantSection";
import { useAiSettings } from "../hooks/useAiSettings";
import { __ } from "../utils/i18n";

const ASK = { off: __("Don't ask"), optional: __("Optional"), required: __("Required") };
const NOTIFY = { all: __("Everyone who answers chats"), assignee: __("Assigned agent"), off: __("Nobody") };
const DELAY = { 0: __("Right away"), 2: __("2 min"), 5: __("5 min"), 15: __("15 min") };
const SIDE = { right: __("Bottom right"), left: __("Bottom left") };
const DEVICE = { everywhere: __("Everywhere"), desktop: __("Desktop only"), tablet: __("Tablet only"), mobile: __("Mobile only") };
// Posts, products, categories and tags are Pro, as on the Messenger page.
const RULE_TYPES = {
  theme_page: __("Theme Pages"),
  page: __("Pages"),
  posts: { label: __("Posts"), pro: true },
  product: { label: __("Products"), pro: true },
  category: { label: __("Post Categories"), pro: true },
  tags: { label: __("Post Tags"), pro: true },
  product_category: { label: __("Product Categories"), pro: true },
  product_tags: { label: __("Product Tags"), pro: true },
};
const THEME_PAGES = [{ id: "post_page", title: __("Blog Page") }, { id: "404_page", title: __("404 Page") }, { id: "search_page", title: __("Search Page") }];
const { restUrl = "", nonce = "" } = window.mcsAdmin || {};

/* Fields each section's "Reset this section" puts back to the defaults. The
   on/off switch is left alone: resetting a section should not turn chat off. */
const SECTION_KEYS = {
  general:       ["title", "subtitle", "avatar", "greeting"],
  appearance:    ["color", "color2", "position", "offset_x", "offset_y"],
  hours:         ["timezone", "hours"],
  visibility:    ["device", "rules"],
  prechat:       ["ask_name", "ask_email", "consent_text", "uploads"],
  notifications: ["notify_agents", "notify_extra", "notify_delay", "email_visitors", "ask_rating", "transcript_on_resolve"],
  departments:   ["departments"],
  channels:      ["messenger", "whatsapp", "telegram"],
  ai:            [], // Reset by useAiSettings().reset.
};
const SECTION_STORAGE_KEY = "mcs-live-chat-section";

function getStoredSection() {
  try {
    const s = localStorage.getItem(SECTION_STORAGE_KEY);
    return s in SECTION_KEYS ? s : "general";
  } catch {
    return "general";
  }
}

export default function LiveChat() {
  const { toast } = useToast();
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [activeSection, setActiveSection] = useState(getStoredSection);
  const [previewVisible, togglePreview] = useLivePreviewVisible();
  // At ≤1200px the side column is too cramped; the preview opens in a panel.
  const isCompact = useMediaQuery("(max-width: 1200px)");
  const [previewOpen, setPreviewOpen] = useState(false);
  const ai = useAiSettings();

  const [timezones, setTimezones] = useState([]);
  const [pages, setPages] = useState([]);
  useEffect(() => {
    const get = (path) => fetch(`${restUrl}${path}`, { headers: { "X-WP-Nonce": nonce }, credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null));
    get("/settings/timezones").then((d) => setTimezones(Array.isArray(d) ? d : [])).catch(() => {});
    get("/settings/wp-content").then((d) => setPages(d?.pages || [])).catch(() => {});
  }, []);

  useEffect(() => {
    chatApi("/chat-settings")
      .then((d) => { setSaved(d); setForm(d); })
      .catch((e) => toast({ title: __("Couldn't load settings"), description: e.message, variant: "destructive" }));
  }, [toast]);

  useEffect(() => {
    try { localStorage.setItem(SECTION_STORAGE_KEY, activeSection); } catch { /* storage unavailable */ }
  }, [activeSection]);

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setJustSaved(false); };
  // Any AI edit also clears the "Saved" state of the toolbar button.
  const aiDirty = ai.dirty;
  useEffect(() => { if (aiDirty) setJustSaved(false); }, [aiDirty]);
  const rules = form && !Array.isArray(form.rules) ? form.rules || {} : {};
  const setRules = (r) => set("rules", r);

  const chatDirty = !!(form && saved && JSON.stringify(form) !== JSON.stringify(saved));
  const anyDirty = chatDirty || ai.dirty;

  // One Save for the whole page: the chat settings and, with Pro, the AI
  // assistant's, whichever changed.
  const save = useCallback(() => {
    if (!form || saving || ai.saving) return;
    const jobs = [];
    if (chatDirty) {
      jobs.push(chatApi("/chat-settings", { method: "POST", body: form }).then((d) => {
        setSaved(d);
        setForm(d);
        if (window.mcsAdmin) window.mcsAdmin.chatEnabled = !!d.enabled;
      }));
    }
    if (ai.dirty) jobs.push(ai.save());
    if (!jobs.length) return;
    setSaving(true);
    Promise.all(jobs)
      .then(() => { setJustSaved(true); toast({ title: __("Settings saved") }); })
      .catch((e) => toast({ title: __("Couldn't save"), description: e.message, variant: "destructive" }))
      .finally(() => setSaving(false));
  }, [form, saving, chatDirty, ai, toast]);

  useSaveShortcut(save);

  // Puts the section's fields back to their defaults; Save keeps the change.
  const resetSection = (section) => {
    if (section === "ai") {
      if (window.confirm(__("Reset this section to default values?"))) ai.reset();
      return;
    }
    const keys = SECTION_KEYS[section] || [];
    const defaults = window.mcsAdmin?.chatDefaults;
    if (!keys.length || !defaults) return;
    if (!window.confirm(__("Reset this section to default values?"))) return;
    setForm((f) => {
      const next = { ...f };
      keys.forEach((k) => { if (k in defaults) next[k] = defaults[k]; });
      return next;
    });
    setJustSaved(false);
  };

  if (!form) {
    return <SettingsSkeleton railItems={8} />;
  }

  // As on the Messenger page: until live chat is switched on, only General
  // shows — there is nothing else to set up yet.
  const isOn = !!form.enabled;
  const SECTIONS = [
    { id: "general",       label: __("General"),               icon: Settings2 },
    { id: "appearance",    label: __("Appearance"),            icon: Paintbrush, hidden: !isOn },
    { id: "hours",         label: __("Business Hours"),        icon: Clock, hidden: !isOn },
    { id: "visibility",    label: __("Visibility"),            icon: Eye, hidden: !isOn },
    { id: "prechat",       label: __("Pre-chat Form"),         icon: ClipboardList, hidden: !isOn },
    { id: "notifications", label: __("Notifications"),         icon: Mail, hidden: !isOn },
    { id: "departments",   label: __("Departments"),           icon: Building2, hidden: !isOn },
    { id: "channels",      label: __("Other Channels"),        icon: Share2, hidden: !isOn },
    { id: "ai",            label: __("AI Assistant"),          icon: Bot, hidden: !isOn },
  ].filter((s) => !s.hidden);
  const safeSection = SECTIONS.some((s) => s.id === activeSection) ? activeSection : "general";
  const railNodes = SECTIONS.map((s) => ({ id: s.id, title: s.label, icon: s.icon }));
  const canReset = safeSection === "ai" ? ai.canReset : SECTION_KEYS[safeSection]?.length > 0;

  const CONTENT = {
    general: (
      <SettingsCards>
        <FormField label={__("Live chat")} help={__("When on, the chat window replaces the floating Messenger bubble. Shortcode and block buttons keep working.")}>
          <SwitcherField value={!!form.enabled} onChange={(v) => set("enabled", v)} labelOn="On" labelOff="Off" />
          <p className="m-0 mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <InboxIcon className="size-3.5" />
            {__("Visitors chat with you on your site, and you reply from the")} <Link to="/inbox" className="text-primary underline">{__("Inbox")}</Link>.
          </p>
        </FormField>
        <FormField label={__("Chat title")} help={__("Shown at the top of the chat, usually your team or company name. Leave empty to use your site name.")}>
          <TextField value={form.title} onChange={(v) => set("title", v)} placeholder={__("e.g. Support team")} />
        </FormField>
        <FormField label={__("Subtitle")} help={__("A short line under the title. Optional.")}>
          <TextField value={form.subtitle} onChange={(v) => set("subtitle", v)} placeholder={__("e.g. Usually replies within an hour")} />
        </FormField>
        <FormField label={__("Photo")} help={__("Shown next to the title. Leave empty to show the title's first letter.")}>
          <MediaField value={form.avatar} onChange={(v) => set("avatar", typeof v === "string" ? v : v?.url || "")} />
        </FormField>
        <FormField label={__("Greeting")} help={__("The first message visitors see. You can use {siteTitle}, {currentTitle}, {date} and {time}.")}>
          <TextareaField value={form.greeting} onChange={(v) => set("greeting", v)} rows={3} placeholder={__("Hi there! How can we help?")} />
        </FormField>
      </SettingsCards>
    ),
    appearance: (
      <SettingsCards>
        <FormField label={__("Main colour")} help={__("The chat button, the header and your messages.")}>
          <ColorField value={form.color} onChange={(v) => set("color", v)} defaultValue="#0084ff" />
        </FormField>
        <FormField label={__("Second colour")} help={__("Focus outlines and highlights.")}>
          <ColorField value={form.color2} onChange={(v) => set("color2", v)} defaultValue="#0066ff" />
        </FormField>
        <FormField label={__("Position")}>
          <ButtonSetField value={form.position} onChange={(v) => set("position", v)} options={SIDE} />
        </FormField>
        <FormField label={__("Distance from the side")}>
          <SliderField value={Number(form.offset_x)} onChange={(v) => set("offset_x", Number(v))} min={0} max={200} unit="px" />
        </FormField>
        <FormField label={__("Distance from the bottom")}>
          <SliderField value={Number(form.offset_y)} onChange={(v) => set("offset_y", Number(v))} min={0} max={200} unit="px" />
        </FormField>
      </SettingsCards>
    ),
    hours: (
      <SettingsCards>
        <FormField label={__("Time zone")} help={__("Your hours below are in this time zone. Leave empty to use your site's time zone.")}>
          <SelectField value={form.timezone} onChange={(v) => set("timezone", v)} options={timezoneOptions(timezones)} searchable placeholder={__("Select time zone")} />
        </FormField>
        <FormField label={__("Hours")} help={__("Outside these hours the chat says you're away and asks for an email, so you can reply later.")}>
          <AvailabilityField value={Array.isArray(form.hours) ? {} : form.hours || {}} onChange={(v) => set("hours", v)} />
        </FormField>
      </SettingsCards>
    ),
    visibility: (
      <SettingsCards>
        <FormField label={__("Show on")}>
          <ButtonSetField value={form.device} onChange={(v) => set("device", v)} options={DEVICE} />
        </FormField>
        <FormField label={__("Visibility rules")} help={__("With none picked, the chat shows everywhere. Once you pick types, it shows only on those types, following the rules below.")}>
          <CheckboxGroupField value={rules.visibility || []} onChange={(v) => setRules({ ...rules, visibility: v })} options={RULE_TYPES} />
        </FormField>
        {(rules.visibility || []).some((t) => t === "theme_page" || t === "page") && (
          <div className="flex flex-col gap-3 px-4 py-4 lg:px-5 lg:py-5">
            <VisibilityRule label={__("Theme Pages")} isChecked={(rules.visibility || []).includes("theme_page")} targetKey="theme_page_target" allKey="theme_page_all" listKey="theme_page" listItems={THEME_PAGES} value={rules} onChange={setRules} />
            <VisibilityRule label={__("Pages")} isChecked={(rules.visibility || []).includes("page")} targetKey="page_target" allKey="page_all" listKey="page" listItems={pages} value={rules} onChange={setRules} />
          </div>
        )}
      </SettingsCards>
    ),
    prechat: (
      <SettingsCards>
        <FormField label={__("Ask for name")}>
          <ButtonSetField value={form.ask_name} onChange={(v) => set("ask_name", v)} options={ASK} />
        </FormField>
        <FormField label={__("Ask for email")} help={__("Outside your business hours the email is always required, so you can reply later.")}>
          <ButtonSetField value={form.ask_email} onChange={(v) => set("ask_email", v)} options={ASK} />
        </FormField>
        <FormField label={__("Consent text")} help={__("If set, visitors must tick a box with this text before chatting. Useful for GDPR.")}>
          <TextareaField value={form.consent_text} onChange={(v) => set("consent_text", v)} rows={2} placeholder={__("I agree that my messages are stored so you can reply to me.")} />
        </FormField>
        <FormField label={__("Let visitors send files")} help={__("Images (JPG, PNG, GIF, WebP) and PDFs up to 5 MB, or your server's upload limit if lower. Photos are saved again without hidden data such as GPS location. Files are kept private and only open for the visitor and your team. You can always send files from the Inbox.")}>
          <SwitcherField value={!!form.uploads} onChange={(v) => set("uploads", v)} labelOn="On" labelOff="Off" />
        </FormField>
      </SettingsCards>
    ),
    notifications: (
      <SettingsCards>
        <FormField label={__("Email agents about new messages")} help={__("Sent when a visitor message is still unread after the wait below. With “Assigned agent”, unassigned chats still go to everyone.")}>
          <ButtonSetField value={form.notify_agents} onChange={(v) => set("notify_agents", v)} options={NOTIFY} />
        </FormField>
        <FormField label={__("Also email")} help={__("Extra addresses, separated by commas. Optional.")}>
          <TextField value={form.notify_extra} onChange={(v) => set("notify_extra", v)} placeholder="support@example.com" />
        </FormField>
        <FormField label={__("Wait before emailing")} help={__("Gives you time to answer in the inbox first. Messages read in the meantime are not emailed.")}>
          <ButtonSetField value={String(form.notify_delay)} onChange={(v) => set("notify_delay", Number(v))} options={DELAY} />
        </FormField>
        <FormField label={__("Email replies to visitors")} help={__("If a visitor left their email and hasn't seen your reply, they get it by email with a link back to the chat.")}>
          <SwitcherField value={!!form.email_visitors} onChange={(v) => set("email_visitors", v)} labelOn="On" labelOff="Off" />
        </FormField>
        <FormField label={__("Ask for a rating")} help={__("When you resolve a chat, the visitor is asked “How was this chat?” (good or bad, with an optional comment). Ratings show in the Inbox and on the Dashboard.")}>
          <SwitcherField value={!!form.ask_rating} onChange={(v) => set("ask_rating", v)} labelOn="On" labelOff="Off" />
        </FormField>
        <FormField label={__("Email a transcript when resolved")} help={__("When you resolve a chat, visitors who left their email get a copy of the conversation. Visitors can always ask for one with “Email me this chat”, and you can send one from the Inbox.")}>
          <SwitcherField value={!!form.transcript_on_resolve} onChange={(v) => set("transcript_on_resolve", v)} labelOn="On" labelOff="Off" />
        </FormField>
      </SettingsCards>
    ),
    departments: (
      <SettingsCards>
        <FormField label={__("Departments")} help={__("With two or more, visitors choose one before chatting. A new message emails that department's agents (and its extra address) instead of everyone. Agents start on “My departments” in the Inbox and can move a chat to another department. Leave empty to not use departments.")}>
          <DepartmentsField value={form.departments} onChange={(v) => set("departments", v)} />
        </FormField>
      </SettingsCards>
    ),
    channels: (
      <SettingsCards>
        <FormField label="Messenger" help={__("Facebook page username or ID. Shown as a link under the chat.")}>
          <TextField value={form.messenger} onChange={(v) => set("messenger", v)} placeholder="YourPage" />
        </FormField>
        <FormField label="WhatsApp" help={__("Phone number with country code, digits only.")}>
          <TextField value={form.whatsapp} onChange={(v) => set("whatsapp", v)} placeholder="8801712345678" type="tel" />
        </FormField>
        <FormField label="Telegram" help={__("Username without @.")}>
          <TextField value={form.telegram} onChange={(v) => set("telegram", v)} placeholder="yourname" />
        </FormField>
      </SettingsCards>
    ),
    ai: <AiAssistantSection ai={ai} />,
  };

  const previewButton = isCompact ? (
    <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
      <MessageSquareText />
      <span className="hidden sm:inline">{__("Live Preview")}</span>
    </Button>
  ) : (
    <LivePreviewToggle visible={previewVisible} onToggle={togglePreview} variant="outline" />
  );

  const actionButtons = (
    <SettingsActions
      onSave={save}
      onReset={canReset ? () => resetSection(safeSection) : undefined}
      saving={saving}
      saved={justSaved && !anyDirty}
      dirty={anyDirty}
    />
  );

  return (
    <>
      <SettingsShell
        title={__("Live Chat")}
        storageKey="mcs-live-chat-sidebar"
        rail={railNodes}
        active={safeSection}
        onSelect={setActiveSection}
        sectionTitle={SECTIONS.find((s) => s.id === safeSection)?.label}
        toolbar={<>{previewButton}{actionButtons}</>}
      >
        <div className="relative flex flex-col items-start lg:flex-row">
          <div className="w-full min-w-0 flex-1">
            <SettingsBody>{CONTENT[safeSection]}</SettingsBody>
          </div>

          {/* topOffset: admin bar (32) + app header (64) + toolbar (61) + the
              20px gap above the first card, as on the Messenger page. */}
          {!isCompact && (
            <StickyColumn
              topOffset={177}
              className={cn(
                "w-full shrink-0 overflow-hidden opacity-100 transition-[width,opacity] duration-300 ease-in-out",
                previewVisible ? "lg:w-[420px] xl:w-[460px] 2xl:w-[520px]" : "lg:w-0 lg:opacity-0",
              )}
            >
              <div className="pr-5 pb-5">
                {previewVisible && <LiveChatPreview form={form} />}
              </div>
            </StickyColumn>
          )}
        </div>
      </SettingsShell>

      {isCompact && (
        <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
          <SheetContent side="right" className="w-full gap-0 p-3 sm:max-w-[460px]">
            <SheetTitle className="sr-only">{__("Live Preview")}</SheetTitle>
            {previewOpen && <LiveChatPreview form={form} fill className="mt-8" />}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
