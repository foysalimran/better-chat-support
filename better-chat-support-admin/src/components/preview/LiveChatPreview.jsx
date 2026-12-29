import { useEffect, useMemo, useRef, useState } from "react";
import { Monitor, RotateCw, Smartphone } from "lucide-react";

import { cn } from "@/lib/utils";
import { __ } from "@/utils/i18n";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const DEVICES = {
  desktop: { icon: Monitor, label: () => __("Desktop preview") },
  mobile: { icon: Smartphone, label: () => __("Mobile preview") },
};

// Widths the frame is drawn at, then scaled to fit the column. Desktop must
// stay above the widget's 480px phone rule, or it shows the full-screen chat.
const FRAME_WIDTH = { desktop: 520, mobile: 390 };

/** Same hours shape the server sends (Helpers::user_availability). */
function hoursOf(raw) {
  const h = raw && !Array.isArray(raw) ? raw : {};
  const out = {};
  DAYS.forEach((d) => {
    const day = h[`availablity-${d}`] || {};
    out[d] = `${day.from || "00:00"}-${day.to || "23:59"}`;
  });
  return out;
}

/** The greeting's {variables}, filled in the way the front end would. */
function fillVars(text, base) {
  const now = new Date();
  return String(text)
    .replaceAll("{siteTitle}", base.siteName || "")
    .replaceAll("{currentTitle}", `${__("Sample Page")} - ${base.siteName || ""}`)
    .replaceAll("{date}", now.toLocaleDateString())
    .replaceAll("{time}", now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))
    .trim();
}

/** The widget config for the settings being edited (mirrors Widget::config()). */
function previewConfig(base, form) {
  const channels = [];
  const fb = String(form.messenger || "").trim();
  if (fb) channels.push({ type: "messenger", label: "Messenger", url: `https://m.me/${encodeURIComponent(fb)}` });
  const wa = String(form.whatsapp || "").replace(/\D/g, "");
  if (wa) channels.push({ type: "whatsapp", label: "WhatsApp", url: `https://wa.me/${wa}` });
  const tg = String(form.telegram || "").replace(/^@/, "").trim();
  if (tg) channels.push({ type: "telegram", label: "Telegram", url: `https://t.me/${tg}` });

  const greeting = form.greeting ? fillVars(form.greeting, base) : "";
  return {
    ...base,
    preview: true,
    position: form.position === "left" ? "left" : "right",
    offset: { x: Number(form.offset_x) || 0, y: Number(form.offset_y) || 0 },
    device: form.device,
    color: form.color || "#0084ff",
    color2: form.color2 || "#0066ff",
    title: String(form.title || "").trim() || base.siteName,
    subtitle: form.subtitle || "",
    avatar: form.avatar || "",
    greeting: greeting || base.defaultGreeting,
    timezone: form.timezone || base.siteTimezone || "",
    hours: hoursOf(form.hours),
    prechat: { name: form.ask_name, email: form.ask_email },
    consent: form.consent_text || "",
    channels,
  };
}

/** A page for the chat to sit on: the real launcher.js, nothing else of the site. */
function pageHtml(base, config) {
  // `<` escaped so no value can close the script tag.
  const json = JSON.stringify(config).replace(/</g, "\\u003c");
  const src = String(base.launcherJs || "").replace(/"/g, "&quot;");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;height:100%;background:#f6f7f9;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.page{padding:28px 24px;max-width:560px}
.bar{height:12px;border-radius:6px;background:#e3e6ea;margin:0 0 12px}
.bar.h{height:20px;width:55%;margin-bottom:22px;background:#d5d9de}
</style></head><body>
<div class="page" aria-hidden="true"><div class="bar h"></div><div class="bar" style="width:92%"></div><div class="bar" style="width:84%"></div><div class="bar" style="width:88%"></div><div class="bar" style="width:60%"></div></div>
<script>window.bcsChatConfig=${json};</script>
<script src="${src}"></script>
</body></html>`;
}

/**
 * Live Chat preview: the real front-end widget in a frame, opened, with the
 * settings being edited. Nothing is sent to the server; changes are posted
 * into the frame and the widget redraws without a reload.
 */
export default function LiveChatPreview({ form, className, fill = false }) {
  const base = window.mcsAdmin?.chatPreview;
  const config = useMemo(() => (base && form ? previewConfig(base, form) : null), [base, form]);
  const [device, setDevice] = useState("desktop");
  const [nonce, setNonce] = useState(0);
  const frameRef = useRef(null);
  const stageRef = useRef(null);
  const loaded = useRef(false);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const hasConfig = !!config;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setStage({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasConfig]);

  // The page is built once per (re)start; later edits go in by postMessage.
  const latest = useRef(config);
  latest.current = config;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const srcDoc = useMemo(() => (config ? pageHtml(base, latest.current) : ""), [nonce, hasConfig]);

  useEffect(() => {
    if (!loaded.current || !config) return undefined;
    const t = setTimeout(() => {
      frameRef.current?.contentWindow?.postMessage({ type: "bcs-preview", config }, window.location.origin);
    }, 120);
    return () => clearTimeout(t);
  }, [config]);

  if (!config) return null;

  const width = FRAME_WIDTH[device];
  const scale = stage.w ? Math.min(1, stage.w / width) : 1;

  return (
    <div className={cn("flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-card py-3", fill && "h-full", className)}>
      <div className="flex items-center justify-between gap-2 px-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{__("Live Preview")}</span>
        <div className="flex items-center gap-1">
          {Object.entries(DEVICES).map(([id, dev]) => {
            const Icon = dev.icon;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                title={dev.label()}
                aria-pressed={device === id}
                className={cn(
                  "flex size-6 cursor-pointer items-center justify-center rounded transition-colors",
                  device === id ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => { loaded.current = false; setNonce((n) => n + 1); }}
            title={__("Start over")}
            className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <RotateCw className="size-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className={cn("relative w-full overflow-hidden border-y bg-muted/20", fill && "min-h-0 flex-1")}
        style={fill ? undefined : { height: "clamp(420px, calc(100vh - 290px), 660px)" }}
      >
        <iframe
          key={nonce}
          ref={frameRef}
          title={__("Live chat preview")}
          srcDoc={srcDoc}
          onLoad={() => {
            loaded.current = true;
            // Edits made while the frame was loading.
            frameRef.current?.contentWindow?.postMessage({ type: "bcs-preview", config: latest.current }, window.location.origin);
          }}
          className={cn("absolute top-0 border-0 bg-white", device === "mobile" && "border-x")}
          style={{
            width,
            height: stage.h / scale || "100%",
            left: Math.max(0, (stage.w - width * scale) / 2),
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        />
      </div>

      <p className="m-0 px-3 text-[11px] leading-snug text-muted-foreground">
        {__("Try it out: messages typed here are not sent anywhere.")}
      </p>
    </div>
  );
}
