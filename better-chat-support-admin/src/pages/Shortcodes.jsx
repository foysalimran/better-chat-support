import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Check, Copy, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FieldLabel } from "../components/fields/FormField";
import { __ } from "../utils/i18n";

const { pluginUrl = "" } = window.mcsAdmin || {};

/* ─── reliable clipboard copy ─────────────────────────────────────── */
function copyToClipboard(text) {
  // Modern async API (requires HTTPS or localhost)
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  // Legacy fallback — element must be in DOM and visible to select
  return new Promise((resolve, reject) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error("execCommand returned false"));
    } catch (e) {
      document.body.removeChild(ta);
      reject(e);
    }
  });
}

/* ─── shortcode data ───────────────────────────────────────────────── */
const STYLES = [
  {
    id:        "1",
    image:     `${pluginUrl}src/Admin/assets/images/button-with-info.svg`,
    shortcode: `[better_chat_support style="1" fbid="themeAtelier" message="Hi! I have a question about your service." timezone="Asia/Dhaka" top_label="John / Technical support" main_label="How can I help you?" online="I am online" offline="I am offline" sunday="00:00-23:59" monday="00:00-23:59" tuesday="00:00-23:59" wednesday="00:00-23:59" thursday="00:00-23:59" friday="00:00-23:59" saturday="00:00-23:59"]`,
    attrs:     `Available Attributes = style="1", fbid="Facebook user name", message="Your desired message" top_label="Button top label" main_label="Button main label" visibility="desktop/tablet/mobile", size="1", background="#0084ff", hover_background="#0066ff", text_color="#ffffff", hover_text_color="#ffffff", padding="5px 15px 5px 6px", border_radius="50px", border="0px", border_style="solid", border_color="#0084ff", border_hover_color="#0066ff"`,
  },
  {
    id:        "2",
    image:     `${pluginUrl}src/Admin/assets/images/button2.svg`,
    shortcode: `[better_chat_support style="2" fbid="themeAtelier" message="Hi! I have a question about your service." label="How can I help you?" sunday="00:00-23:59" monday="00:00-23:59" tuesday="00:00-23:59" wednesday="00:00-23:59" thursday="00:00-23:59" friday="00:00-23:59" saturday="00:00-23:59"]`,
    attrs:     `Available Attributes = style="2", fbid="Facebook user name", message="Your desired message" label="Button label" visibility="desktop/tablet/mobile", size="1", background="#0084ff", hover_background="#0066ff", text_color="#ffffff", hover_text_color="#ffffff", padding="5px 15px 5px 6px", border_radius="50px", icon="yes/no" icon_bg="yes/no" icon_background="#ffffff", hover_icon_background="#ffffff", icon_color="#0084ff", hover_icon_color="#0066ff", border="0px", border_style="solid", border_color="#0084ff", border_hover_color="#0066ff"`,
  },
];

/* ─── field card ─────────────────────────────────────────────────────── */
/* One settings field, drawn the way the settings pages draw a row: its own
   white card, the title and description above the control rather than in a
   label column beside it. */
function Row({ label, helpKey, help, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="grid gap-2 px-4 py-4 lg:px-5 lg:py-5">
        <FieldLabel label={label} helpKey={helpKey} help={help} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

/* ─── Messenger → Shortcodes section ────────────────────────────────── */
/* Drawn inside the Messenger page's settings body, so it brings no page
   wrapper of its own. Nothing here is saved: it only builds a shortcode. */
export default function ShortcodesSection() {
  const [selectedStyle, setSelectedStyle] = useState("1");
  const [copied,        setCopied]        = useState(false);
  const [copyError,     setCopyError]     = useState(false);

  const active = STYLES.find((s) => s.id === selectedStyle) ?? STYLES[0];

  const handleCopy = () => {
    setCopyError(false);
    copyToClipboard(active.shortcode)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => {
        setCopyError(true);
        setTimeout(() => setCopyError(false), 3000);
      });
  };

  return (
    <div className="flex flex-col gap-5">
      <Row
        label="Select Button Style"
        helpKey="opt-shortcode-select"
        help="Choose how the shortcode button looks on the page."
      >
        <div className="flex flex-wrap gap-4">
          {STYLES.map((s) => {
            const isActive = s.id === selectedStyle;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedStyle(s.id)}
                aria-pressed={isActive}
                className={[
                  "relative flex h-28 w-48 cursor-pointer items-center justify-center overflow-hidden rounded-md border-2 bg-secondary transition-all duration-150 outline-none",
                  isActive ? "border-primary" : "border-border hover:border-muted-foreground/50",
                ].join(" ")}
              >
                <img
                  src={s.image}
                  alt={`Style ${s.id}`}
                  className="max-h-full max-w-full object-contain p-2"
                  onError={(e) => { e.target.style.display = "none"; }}
                />
                {isActive && (
                  <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                    <Check className="h-3 w-3 text-primary-foreground" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Row>

      <Row
        label="Shortcode"
        help="Paste this into any post, page or widget to place the button."
      >
        <div className="space-y-3">
          <Textarea
            readOnly
            value={active.shortcode}
            rows={4}
            onClick={(e) => e.target.select()}
            className="max-h-none cursor-text resize-none bg-secondary font-mono text-sm text-foreground"
          />

          <div>
            <Button
              type="button"
              onClick={handleCopy}
              className={
                copyError
                  ? "bg-destructive hover:bg-destructive/90"
                  : copied
                    ? "bg-green-600 hover:bg-green-600/90"
                    : ""
              }
            >
              {copyError ? (
                <>
                  <XCircle />
                  {__("Copy Failed — Select & Ctrl+C")}
                </>
              ) : copied ? (
                <>
                  <Check />
                  {__("Copied!")}
                </>
              ) : (
                <>
                  <Copy />
                  {__("Copy Shortcode")}
                </>
              )}
            </Button>
          </div>

          <p className="m-0 text-xs font-normal leading-relaxed text-muted-foreground">
            <strong className="text-foreground">{__("Available Attributes")} = </strong>
            {active.attrs.replace(/^Available Attributes =\s*/, "")}
          </p>
        </div>
      </Row>
    </div>
  );
}

/* Old Shortcodes page (#/shortcodes, ?page=shortcodes) → Messenger, opened on
   its Shortcodes section. The key is the one the Messenger page reads. */
export function ShortcodesRedirect() {
  try { localStorage.setItem("mcs-floating-section", "shortcodes"); } catch { /* storage unavailable */ }
  return <Navigate to="/floating" replace />;
}
