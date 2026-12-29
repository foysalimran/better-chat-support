import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  Maximize2,
  MessageCircleWarning,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { __ } from "@/utils/i18n";

const mcs = window.mcsAdmin || {};

// Matches PreviewRest::PREVIEW_UNIQUE_ID on the PHP side — the id
// `Frontend::render_chat_template()` renders onto the widget root
// (`#better_chat_support_button_{id}`).
const PREVIEW_UNIQUE_ID = "mcs_admin_preview";
const PREVIEW_ROOT_SELECTOR = `#better_chat_support_button_${PREVIEW_UNIQUE_ID}`;

// Debounce the full PHP re-render so typing doesn't fire a request per
// keystroke, while still feeling live.
const DEBOUNCE_MS = 200;

// Height of the visible preview stage.
const PREVIEW_HEIGHT = 560;

// Vertical space the inline stage must leave free so the whole sticky preview
// column stays inside the viewport. The column is `position: fixed` while
// scrolled (see StickyColumn), pinned `topOffset` below the viewport top, so
// it is anchored to the viewport — not the page flow — and on a laptop-height
// screen a full-height stage plus the panel's own header, note and padding
// would run off the bottom. Only bites when the viewport is short enough that
// this is less than PREVIEW_HEIGHT; tall screens are unaffected.
const STICKY_STAGE_RESERVE = 322;

// Never let the stage shrink below this, even on a very short viewport — a
// preview only a couple of rows tall isn't useful.
const MIN_PREVIEW_HEIGHT = 280;

// Virtual viewport widths the widget is rendered at inside the iframe. The
// preview column is only ~400–560px wide — narrower than the plugin's own
// mobile breakpoint — so rendering at the column's natural width would make
// every `@media` rule resolve as MOBILE, and the responsive positioning
// settings (Tablet/Mobile position overrides, "Show Chat On" device
// visibility) would never show their desktop behaviour. Rendering at a real
// device width and scaling the frame down to fit keeps every breakpoint
// honest, exactly like the WordPress Customizer's preview.
//
// Two modes, matching Darkify's preview:
//   desktop → 768, mobile → 420 (iPhone 14/15, inside the plugin's own
//   `max-width: 576px` mobile band).
//
// 768 is a deliberate trade-off, requested so the frame reads at a usable zoom
// in the narrow preview column: a true desktop frame (anything ≥ 991, the
// plugin's `min-width: 991px` desktop band) only fits the column at ~45%, small
// enough that the chat popup's text is unreadable. NOTE the consequence — at
// 768 the plugin's own CSS applies the TABLET position overrides and
// `mSupport-tablet-only` visibility, not the desktop ones. Raise this to 992 if
// the desktop branch ever needs to be what's previewed inline; full screen
// already shows whichever width is set at true 1:1.
const DEVICES = {
  desktop: { width: 768, label: () => __("Desktop preview") },
  mobile: { width: 420, label: () => __("Mobile preview") },
};

const DEVICE_ICONS = {
  desktop: Monitor,
  mobile: Smartphone,
};

/**
 * Fields `applyInstantVars` below patches straight onto the live document as
 * CSS variables. They must NOT count as "structural" — a structural change is
 * what triggers a full server re-render of the widget — so dragging a position
 * slider or a colour picker updates the frame instantly instead of round-
 * tripping to PHP. Everything else (layout, button style, icons, labels,
 * toggles, visibility rules) is server-rendered and does need a reload.
 *
 * An exact key set rather than a prefix match, so near-miss keys stay
 * structural: `bubble_button_tooltip_width` is patched live, but
 * `bubble_button_tooltip` (the on/off switch) and the responsive
 * `*_tablet` / `*_mobile` position groups are not.
 */
const INSTANT_FIELDS = new Set([
  "right_bottom",
  "left_bottom",
  "right_middle",
  "left_middle",
  "color_settings",
  "bubble_button_tooltip_background",
  "bubble_button_tooltip_width",
]);

/** A signature of everything that needs a server re-render. */
function structuralSignature(values) {
  const out = {};
  for (const key of Object.keys(values).sort()) {
    if (INSTANT_FIELDS.has(key)) continue;
    out[key] = values[key];
  }
  return JSON.stringify(out);
}

function applyInstantVars(iframe, values) {
  try {
    const doc = iframe.contentDocument;
    const root = doc?.querySelector(PREVIEW_ROOT_SELECTOR);
    if (!root) return;
    const rb = values.right_bottom || {};
    const lb = values.left_bottom || {};
    const rm = values.right_middle || {};
    const lm = values.left_middle || {};
    const colors = values.color_settings || {};
    root.style.setProperty("--right_bottom_value_bottom", `${rb.bottom ?? 25}${rb.unit || "px"}`);
    root.style.setProperty("--right_bottom_value_right", `${rb.right ?? 30}${rb.unit || "px"}`);
    root.style.setProperty("--left_bottom_value_bottom", `${lb.bottom ?? 25}${lb.unit || "px"}`);
    root.style.setProperty("--left_bottom_value_left", `${lb.left ?? 30}${lb.unit || "px"}`);
    root.style.setProperty("--right_middle_value_right", `${rm.right ?? 0}${rm.unit || "px"}`);
    root.style.setProperty("--left_middle_value_left", `${lm.left ?? 0}${lm.unit || "px"}`);
    root.style.setProperty("--mSupport-color-primary", colors.primary || "#0084ff");
    root.style.setProperty("--mSupport-color-secondary", colors.secondary || "#0066ff");
    root.style.setProperty(
      "--bubble_button_tooltip_background",
      values.bubble_button_tooltip_background || "#f5f7f9",
    );
    root.style.setProperty(
      "--bubble_button_tooltip_width",
      `${values.bubble_button_tooltip_width ?? 190}px`,
    );
  } catch {
    /* iframe not ready yet — the next debounced render will cover it */
  }
}

// Scripts must render AFTER the widget markup, not in <head>: the real
// frontend script binds to the widget DOM at its top level, relying on
// running after the widget HTML already exists (true on the real site
// because both are footer-hooked, widget first).
//
// The page the widget sits on is deliberately blank: this preview shows the
// chat widget itself, not the site's front page, so there is no theme markup
// to distract from (or interfere with) what is being configured.
function buildDoc(head, body, foot) {
  return `<!doctype html><html><head><meta charset="utf-8">${head}</head><body>${body}${foot}</body></html>`;
}

// "off" never renders the widget at all — nothing to check for it.
const SKIP_FACEBOOK_ID_CHECK_LAYOUTS = ["off"];

/**
 * The real frontend silently renders nothing when the Facebook ID/username is
 * missing — rather than reproduce that in the preview, surface it as an
 * explicit notice so the admin knows why nothing useful is showing.
 */
function facebookIdRequirementMessage(values) {
  if (SKIP_FACEBOOK_ID_CHECK_LAYOUTS.includes(values.chat_layout)) return null;
  return values["opt-fbid"]
    ? null
    : __("A Facebook username/ID is required to display the preview. Please enter it under General settings.");
}

/**
 * The wp-admin content column the expanded preview fills, measured live so a
 * folded menu, the responsive breakpoints and a hidden toolbar all resolve on
 * their own. Falls back to the whole viewport when wp-admin's markup isn't
 * present (the preview is still usable outside it).
 *
 * Read synchronously the instant the preview expands — BEFORE it first paints
 * — so the panel opens directly at the correct box. Measuring only afterwards
 * (in an effect) would let the first frame land at a full-window fallback and
 * then travel to the column, which reads as the popup flying in from the left.
 */
function measureContentBox() {
  const bar =
    typeof document !== "undefined" && document.getElementById("wpadminbar");
  const top = bar ? bar.getBoundingClientRect().height : 0;
  const content =
    typeof document !== "undefined" && document.getElementById("wpcontent");
  if (!content) {
    return {
      left: 0,
      width: typeof window !== "undefined" ? window.innerWidth : 0,
      top,
    };
  }
  const rect = content.getBoundingClientRect();
  return { left: rect.left, width: rect.width, top };
}

/**
 * Renders the REAL frontend widget inside a sandboxed iframe — the same
 * `Frontend::render_chat_template()` PHP code, compiled CSS and script the
 * live site uses — via `PreviewRest`. Unsaved edits are posted on every
 * change (debounced) and merged server-side against the real saved `mcs-opt`
 * option without ever being persisted.
 *
 * Update strategy (an instant-patch / debounced-render split):
 *   - Position and colour fields patch the iframe's CSS variables **instantly**,
 *     no reload — the frontend already styles those from CSS variables.
 *   - Any other (structural) change POSTs the full values and re-renders the
 *     widget, debounced, so typing in a text field doesn't reload per keystroke.
 *
 * The widget is rendered at a real device viewport (desktop 1280 / mobile 390)
 * and scaled down to fit the column, so every `@media` rule — the responsive
 * position overrides, the device visibility rules — resolves exactly as it
 * would on a visitor's screen. Full screen shows the same frame at 1:1.
 */
export default function LiveWidgetPreviewFrame({
  values = {},
  onExpandedChange,
  // `autoExpand`: mount already in the full-screen ("expanded") overlay — the
  // ≤1200px Live Preview popup is exactly this component's expanded view opened
  // straight away, measured against #wpcontent so it overlays the admin content
  // as a proper modal (never clipped by a parent's overflow/stacking context).
  // Exiting it plays the close animation, then reports `false` so the host can
  // unmount it.
  autoExpand = false,
}) {
  const iframeRef = useRef(null);
  const timerRef = useRef(null);
  const abortRef = useRef(null);
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const [status, setStatus] = useState("loading"); // loading | ready | error

  // Whether the frame has painted real content at least once. First load has
  // nothing to show yet → full skeleton; every reload after that keeps the
  // existing frame visible and shows only a thin top progress bar, so changing
  // a setting refreshes in place instead of blanking the whole preview.
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // Desktop/mobile virtual viewport. Switching devices only resizes the frame
  // (media queries re-evaluate on their own) — no server re-render needed.
  const [device, setDevice] = useState("desktop");

  // Expanded ("fill the screen") mode. The preview column is only ~380–450px
  // wide, so a 1280px desktop render can only be shown at ~30% there — a
  // truthful render, but too small to judge the chat button. This gives the
  // same frame the whole content column: on any screen wider than the device
  // width it lands at 1:1, i.e. exactly what a visitor sees.
  //
  // `closing` drives the exit animation: a close request flips it on so the
  // overlay animates OUT, and only then does `expanded` actually go false — so
  // the panel never just blinks away. `ANIM_MS` matches the CSS duration below.
  const ANIM_MS = 200;
  const [expanded, setExpanded] = useState(autoExpand);
  const [closing, setClosing] = useState(false);
  // The content column the expanded panel fills. Seeded synchronously so the
  // panel's FIRST painted frame is already at the right box (no fly-in): the
  // popup mounts expanded, so measure at init; the inline panel expands on
  // click, so `openExpanded` measures then. `null` only for the collapsed
  // inline column, which never uses it.
  const [contentBox, setContentBox] = useState(() =>
    autoExpand ? measureContentBox() : null,
  );

  const endpoint = `${mcs.restUrl}/preview/settings/mcs-opt`;

  const facebookIdNotice = useMemo(
    () => facebookIdRequirementMessage(values),
    [values],
  );

  const openExpanded = useCallback(() => {
    // Measure and expand together so the first expanded render already knows
    // the box — otherwise the panel slides in from the left on the first open.
    setContentBox(measureContentBox());
    setExpanded(true);
  }, []);

  const closeExpanded = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      setExpanded(false);
    }, ANIM_MS);
  }, []);

  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeExpanded();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expanded, closeExpanded]);

  /*
   * Tell the host page whether the full-screen view is open, so it can drop the
   * sticky preview column back to plain flow while it is (see StickyColumn's
   * `disabled`). That column goes `position: fixed` once the page is scrolled,
   * which forms a stacking context and would otherwise trap this panel's
   * z-index beneath the app's sticky header — the header would then paint over
   * the "full screen" preview, but only after scrolling.
   *
   * useLayoutEffect (not useEffect) so the host's state change is flushed in
   * the SAME frame the panel expands: with a post-paint effect the browser
   * would paint one frame with the panel expanded but the column still fixed,
   * i.e. a visible flash of the header on top.
   */
  useLayoutEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);

  /*
   * While expanded, freeze the page underneath. The panel is `position: fixed`,
   * so without this the admin scrolls away behind it on any wheel nudge.
   *
   * Only `overflow` is touched — no scrollbar-width compensation padding, which
   * would change the root's content box and make the whole settings row re-lay
   * out on open and close (a visible flicker). The width is held steady by
   * `scrollbar-gutter: stable` on the root instead.
   *
   * `removeProperty` rather than restoring a captured previous value: capturing
   * is what lets a double-apply bake `hidden` in permanently, leaving the admin
   * unscrollable for good.
   */
  useEffect(() => {
    if (!expanded) return undefined;
    const html = document.documentElement;
    html.style.setProperty("overflow", "hidden");
    return () => {
      html.style.removeProperty("overflow");
      html.style.removeProperty("padding-right");
    };
  }, [expanded]);

  /*
   * Keep the measured column right as the window resizes / breakpoints change
   * while expanded. useLayoutEffect so #wpcontent is measured BEFORE paint.
   */
  useLayoutEffect(() => {
    if (!expanded) return undefined;
    const measure = () => setContentBox(measureContentBox());
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [expanded]);

  // Inset the panel (and its dimmer) inside that column.
  const GAP = 12;
  const expandedStyle =
    expanded && contentBox
      ? {
          position: "fixed",
          top: contentBox.top + GAP,
          bottom: GAP,
          left: contentBox.left + GAP,
          width: Math.max(0, contentBox.width - GAP * 2),
        }
      : undefined;

  // Track the stage's rendered size so the scaled frame always fits it.
  //
  // Measured in a useLayoutEffect (not useEffect) so the width is known BEFORE
  // the browser first paints the iframe: the scale below falls back to 1 (the
  // full 1280px frame) whenever the width is still 0, and on a narrow column
  // that full-size frame overflows the stage and clips on the right. Measuring
  // pre-paint — plus a ResizeObserver AND a window-resize listener so a live
  // resize across a breakpoint can never leave a stale width behind — keeps the
  // frame correctly scaled in every state. `measured` also gates the frame's
  // visibility as a final guard, so an unscaled frame is never shown.
  const stageRef = useRef(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [stageHeight, setStageHeight] = useState(PREVIEW_HEIGHT);
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0) setStageWidth(w);
      if (h > 0) setStageHeight(h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const frameWidth = DEVICES[device].width;
  const measured = stageWidth > 0;
  // Fit the whole device width into the stage (never upscale past 1:1). Height
  // then follows from the scale so the frame fills the stage exactly, so what
  // is shown is always the true device viewport — never stretched or cropped.
  const scale = measured ? Math.min(1, stageWidth / frameWidth) : 1;
  const scalePct = Math.round(scale * 100);
  // Whether the framed viewport is narrower than the stage (i.e. gutters show —
  // the mobile device width on a wide stage). When it is, outline the viewport
  // and dim the gutters so the real device edges are obvious.
  const hasGutters = measured && frameWidth * scale < stageWidth - 1;

  // Push the current values to the preview endpoint and swap the rendered
  // document into the frame.
  const render = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("loading");
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-WP-Nonce": mcs.nonce },
      body: JSON.stringify({ values: valuesRef.current }),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d) => {
        const iframe = iframeRef.current;
        if (!iframe) return;
        iframe.srcdoc = buildDoc(d.head || "", d.body || "", d.foot || "");
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setStatus("error");
      });
  }, [endpoint]);

  // Instant patch — runs on every position/colour change, no reload/reflow.
  useEffect(() => {
    if (iframeRef.current) applyInstantVars(iframeRef.current, values);
  }, [values]);

  // Reload strategy — keyed on the FULL form state, so this effect runs on
  // every setting change and there is no doubt about whether a given field
  // "counts":
  //   - first run → initial load;
  //   - instant-patchable change only → skip the reload (the patch above
  //     already updated the frame, instantly);
  //   - any other change → debounced re-render.
  // The debounce timer lives in a ref (not the effect cleanup) so a colour edit
  // arriving during a pending structural reload can't cancel it.
  const lastStructuralRef = useRef(undefined);
  useEffect(() => {
    // Nothing to render while the widget can't be built at all.
    if (facebookIdNotice) {
      abortRef.current?.abort();
      clearTimeout(timerRef.current);
      lastStructuralRef.current = undefined;
      setStatus("ready");
      return;
    }
    const sig = structuralSignature(values);
    if (lastStructuralRef.current === undefined) {
      lastStructuralRef.current = sig;
      render();
      return;
    }
    if (sig === lastStructuralRef.current) return;
    lastStructuralRef.current = sig;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(render, DEBOUNCE_MS);
  }, [values, render, facebookIdNotice]);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  return (
    <>
      {/* Click-away / dim behind the expanded preview — over WordPress's content
          column only, so the admin menu and toolbar stay lit and clickable. */}
      {expanded && (
        <div
          className={cn(
            "fixed z-99998 bg-black/50 duration-200 fill-mode-forwards",
            closing ? "animate-out fade-out-0" : "animate-in fade-in-0",
          )}
          style={
            contentBox
              ? {
                  top: contentBox.top,
                  bottom: 0,
                  left: contentBox.left,
                  width: contentBox.width,
                }
              : { inset: 0 }
          }
          onClick={closeExpanded}
          aria-hidden="true"
        />
      )}
      <div
        className={cn(
          "flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-card py-3",
          expanded && "z-99999 shadow-2xl duration-200 fill-mode-forwards",
          // Smooth open/close: fade + zoom in on enter, fade + zoom out on exit
          // (GPU-friendly opacity + transform only), matching a shadcn dialog.
          expanded &&
            (closing
              ? "animate-out fade-out-0 zoom-out-95"
              : "animate-in fade-in-0 zoom-in-95"),
          // Only when wp-admin's column can't be measured: fill the window.
          expanded && !contentBox && "fixed inset-3",
        )}
        style={expandedStyle}
      >
        <div className="flex items-center justify-between gap-2 px-3">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {__("Live Preview")}
            </span>
            {/* Says out loud what the frame is doing, so a shrunken desktop view
                reads as "zoomed out", not "broken". */}
            <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/70">
              {frameWidth}px · {scalePct}%
            </span>
          </div>
          <div className="flex items-center gap-1">
            {Object.entries(DEVICES).map(([id, dev]) => {
              const Icon = DEVICE_ICONS[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDevice(id)}
                  title={dev.label()}
                  aria-pressed={device === id}
                  className={`flex size-6 cursor-pointer items-center justify-center rounded transition-colors ${
                    device === id
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => (expanded ? closeExpanded() : openExpanded())}
              title={
                expanded
                  ? __("Exit full screen (Esc)")
                  : __("Full screen — see it at full size")
              }
              aria-pressed={expanded}
              className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {expanded ? (
                <Minimize2 className="size-3.5" />
              ) : (
                <Maximize2 className="size-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={render}
              title={__("Refresh preview")}
              className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <RotateCw className="size-3.5" />
            </button>
            {/* Close — only in the expanded popup, where there's a full-screen
                overlay to dismiss (Esc and click-away close it too). */}
            {expanded && (
              <button
                type="button"
                onClick={closeExpanded}
                title={__("Close preview (Esc)")}
                aria-label={__("Close preview")}
                className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          ref={stageRef}
          className={cn(
            "relative w-full overflow-hidden border-b border-t bg-muted/20",
            expanded && "min-h-0 flex-1",
          )}
          // Cap the stage at PREVIEW_HEIGHT but let it shrink on short viewports
          // (see STICKY_STAGE_RESERVE) — clamped to never go below
          // MIN_PREVIEW_HEIGHT, so a very short window still shows a usable
          // preview instead of a sliver. Tall screens keep the exact
          // PREVIEW_HEIGHT, so nothing changes there.
          style={
            expanded
              ? undefined
              : {
                  height: `clamp(${MIN_PREVIEW_HEIGHT}px, calc(100vh - ${STICKY_STAGE_RESERVE}px), ${PREVIEW_HEIGHT}px)`,
                }
          }
        >
          {facebookIdNotice ? (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background p-4 text-center">
              <MessageCircleWarning className="size-6 text-amber-600 dark:text-amber-400" />
              <p className="m-0 text-sm font-medium text-amber-700 dark:text-amber-400">
                {facebookIdNotice}
              </p>
            </div>
          ) : (
            <>
              {/* First load: full skeleton (no content to preserve yet). */}
              {status === "loading" && !hasLoadedOnce && (
                <div className="absolute inset-0 z-10 flex flex-col gap-3 bg-background p-4">
                  <Skeleton className="h-8 w-2/3" />
                  <Skeleton className="h-40 w-full" />
                  <Skeleton className="h-8 w-1/2" />
                  <Skeleton className="h-24 w-full" />
                </div>
              )}
              {/* Reload after the first paint: keep the current frame visible
                  and run a thin indeterminate bar across the top — refresh in
                  place, no blanking. */}
              {status === "loading" && hasLoadedOnce && (
                <div
                  className="absolute inset-x-0 top-0 z-10 h-0.75 overflow-hidden bg-primary/15"
                  role="progressbar"
                  aria-label={__("Refreshing preview")}
                >
                  <div className="mcs-preview-progress-bar" />
                </div>
              )}
              {status === "error" && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background p-4 text-center">
                  <AlertCircle className="size-5 text-destructive" />
                  <p className="m-0 text-sm text-muted-foreground">
                    {__("Couldn't load the preview.")}
                  </p>
                  <Button type="button" size="sm" onClick={render}>
                    {__("Try again")}
                  </Button>
                </div>
              )}
            </>
          )}
          <iframe
            ref={iframeRef}
            title={__("Chat widget live preview")}
            className="absolute top-0 border-0"
            style={{
              width: frameWidth,
              // Undo the scale so the frame still fills the stage vertically.
              height: (stageHeight || PREVIEW_HEIGHT) / scale,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              left: Math.max(0, (stageWidth - frameWidth * scale) / 2),
              // Delineate the real viewport when gutters show (mobile width on
              // a wide stage): a hairline outline plus a huge spread box-shadow
              // that tints the gutter area (clipped to the stage by its
              // `overflow-hidden`), so the device's true edges are unmistakable.
              outline: hasGutters ? "1px solid var(--color-border)" : undefined,
              boxShadow: hasGutters ? "0 0 0 9999px rgba(0,0,0,0.05)" : undefined,
              // Hidden until the stage is measured, so the fallback full-size
              // (unscaled) frame is never painted, even for one frame.
              visibility: measured && !facebookIdNotice ? "visible" : "hidden",
            }}
            sandbox="allow-scripts allow-forms allow-same-origin"
            onLoad={() => {
              setStatus("ready");
              setHasLoadedOnce(true);
              // Seed the just-loaded document with the current position/colour
              // values so a structural reload never briefly shows stale ones.
              if (iframeRef.current) {
                applyInstantVars(iframeRef.current, valuesRef.current);
              }
            }}
          />
        </div>

        {/* The scale note only appears when the frame is actually zoomed out —
            at 1:1 there is nothing to explain. */}
        <p className="m-0 px-3 text-[11px] leading-snug text-muted-foreground">
          {__("Your unsaved settings, live — interact with it like a visitor.")}
          {scale < 0.99 && (
            <>
              {" "}
              {__("Shown at")} {scalePct}%{" "}
              {__("to fit — open full screen for a true-to-size view.")}
            </>
          )}
        </p>
      </div>
    </>
  );
}
