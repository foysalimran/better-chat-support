import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { FiClock, FiArrowRight } from "react-icons/fi";
import PortalTooltip from "../PortalTooltip";
import { __ } from "../../utils/i18n";

/* ── day definitions ─────────────────────────────────────────────── */
const DAYS = [
  { key: "availablity-sunday",    label: "Sunday",    short: "Sun" },
  { key: "availablity-monday",    label: "Monday",    short: "Mon" },
  { key: "availablity-tuesday",   label: "Tuesday",   short: "Tue" },
  { key: "availablity-wednesday", label: "Wednesday", short: "Wed" },
  { key: "availablity-thursday",  label: "Thursday",  short: "Thu" },
  { key: "availablity-friday",    label: "Friday",    short: "Fri" },
  { key: "availablity-saturday",  label: "Saturday",  short: "Sat" },
];

const HOURS   = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

/* Wheel geometry — matches screenshot proportions */
const ROW_H   = 44;                          // px per row
const VISIBLE = 5;                           // rows visible at once (centre = selected)
const PAD     = Math.floor(VISIBLE / 2) * ROW_H; // spacer so first/last items can centre

const SELECTED_COLOR = "var(--primary)";

/* ── helpers ─────────────────────────────────────────────────────── */
function parseTime(t = "") {
  const [h = "00", m = "00"] = (t || "00:00").split(":");
  return {
    h: Math.min(23, Math.max(0, parseInt(h, 10) || 0)),
    m: Math.min(59, Math.max(0, parseInt(m, 10) || 0)),
  };
}

function isOfflineDay(d) {
  if (!d || (!d.from && !d.to)) return false;
  return d.from === "00:00" && d.to === "00:00";
}

const Tooltip = ({ content, children }) => (
  <PortalTooltip content={content} placement="top" maxWidth={200} delay={250}>
    {children}
  </PortalTooltip>
);

/* ── single scroll-wheel column ──────────────────────────────────── */
function Wheel({ items, index, onIndexChange }) {
  const ref = useRef(null);
  const raf = useRef(null);

  /* Initialise scroll position when the picker opens */
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = index * ROW_H;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      if (!ref.current) return;
      const i = Math.round(ref.current.scrollTop / ROW_H);
      const clamped = Math.max(0, Math.min(items.length - 1, i));
      if (clamped !== index) onIndexChange(clamped);
    });
  };

  const scrollTo = (i) => {
    ref.current?.scrollTo({ top: i * ROW_H, behavior: "smooth" });
    onIndexChange(i);
  };

  return (
    <div
      ref={ref}
      onScroll={handleScroll}
      className="mcs-wheel"
      style={{
        flex: 1,
        height: ROW_H * VISIBLE,
        overflowY: "scroll",
        scrollSnapType: "y mandatory",
      }}
    >
      {/* top spacer — lets the first item scroll into the centre */}
      <div style={{ height: PAD, flexShrink: 0 }} />

      {items.map((item, i) => {
        const selected = i === index;
        return (
          <div
            key={item}
            onClick={() => scrollTo(i)}
            style={{
              height:         ROW_H,
              scrollSnapAlign: "center",
              display:        "flex",
              alignItems:     "center",
              justifyContent: "center",
              cursor:         "pointer",
              padding:        "0 10px",
            }}
          >
            <span
              style={{
                display:        "flex",
                alignItems:     "center",
                justifyContent: "center",
                width:          "100%",
                height:         36,
                borderRadius:   10,
                background:     selected ? SELECTED_COLOR : "transparent",
                color:          selected ? "var(--primary-foreground)" : "var(--foreground)",
                fontSize:       18,
                fontWeight:     600,
                lineHeight:     1,
                transition:     "background 0.15s, color 0.15s",
                userSelect:     "none",
              }}
            >
              {item}
            </span>
          </div>
        );
      })}

      {/* bottom spacer */}
      <div style={{ height: PAD, flexShrink: 0 }} />
    </div>
  );
}

/* ── wheel time picker ───────────────────────────────────────────── */
function WheelTimePicker({ label, value = "", onChange }) {
  const [open, setOpen]   = useState(false);
  const [hIdx, setHIdx]   = useState(0);
  const [mIdx, setMIdx]   = useState(0);
  const [pos,  setPos]    = useState({ top: 0, left: 0 });

  const triggerRef = useRef(null);

  const display = value ? value : "--:--";

  const calcPos = useCallback(() => {
    if (!triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + window.scrollY + 6, left: r.left + window.scrollX });
  }, []);

  const openPicker = () => {
    const { h, m } = parseTime(value || "00:00");
    setHIdx(h);
    setMIdx(m);
    calcPos();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onScroll = () => calcPos();
    const onResize = () => calcPos();
    const onDown   = (e) => {
      const portal = document.getElementById("mcs-wheel-portal");
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        portal && !portal.contains(e.target)
      ) setOpen(false);
    };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, calcPos]);

  const confirm = () => {
    onChange(`${HOURS[hIdx]}:${MINUTES[mIdx]}`);
    setOpen(false);
  };

  const panel = open && createPortal(
    <div
      id="mcs-wheel-portal"
      style={{
        position:     "absolute",
        top:          pos.top,
        left:         pos.left,
        width:        260,
        zIndex:       9999999,
        background:   "var(--popover)",
        border:       "1px solid var(--border)",
        borderRadius: 12,
        boxShadow:    "0 8px 30px rgba(0,0,0,.15)",
        overflow:     "hidden",
      }}
    >
      {/* Wheel area */}
      <div style={{ display: "flex", position: "relative" }}>
        {/* Faint top/bottom fade masks */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2,
          background: "linear-gradient(to bottom, rgba(255,255,255,.7) 0%, transparent 30%, transparent 70%, rgba(255,255,255,.7) 100%)",
        }} />
        <Wheel items={HOURS}   index={hIdx} onIndexChange={setHIdx} />
        <Wheel items={MINUTES} index={mIdx} onIndexChange={setMIdx} />
      </div>

      {/* Footer */}
      <div style={{
        display:        "flex",
        justifyContent: "flex-end",
        gap:            24,
        padding:        "10px 20px 12px",
        borderTop:      "1px solid var(--border)",
      }}>
        <button
          type="button"
          onClick={() => setOpen(false)}
          style={{ fontSize: 14, fontWeight: 500, color: "var(--muted-foreground)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
        >
          {__("Cancel")}
        </button>
        <button
          type="button"
          onClick={confirm}
          style={{ fontSize: 14, fontWeight: 600, color: "var(--foreground)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
          onMouseEnter={(e) => (e.currentTarget.style.color = SELECTED_COLOR)}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--foreground)")}
        >
          {__("Ok")}
        </button>
      </div>
    </div>,
    document.body
  );

  return (
    <div>
      <p className="text-xs text-muted-foreground mb-1.5 font-medium uppercase tracking-wide">{label}</p>

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openPicker())}
        style={{
          border:          "1px solid var(--input)",
          fontFamily:      "ui-monospace, monospace",
          color:           value ? "var(--foreground)" : "var(--muted-foreground)",
          transition:      "border-color .15s",
        }}
        className="cursor-pointer text-sm py-2 px-3 rounded bg-card min-w-[130px] gap-3 inline-flex items-center justify-between"
        onMouseEnter={(e) => (e.currentTarget.style.borderColor = SELECTED_COLOR)}
        onMouseLeave={(e) => (e.currentTarget.style.borderColor = open ? SELECTED_COLOR : "var(--input)")}
      >
        <span>{display}</span>
        {/* Clock icon — matches the screenshot */}
        <FiClock size={18} className="text-muted-foreground" strokeWidth={1.8} />
      </button>

      {panel}
    </div>
  );
}

/* ── main component ──────────────────────────────────────────────── */
export default function AvailabilityField({ value = {}, onChange }) {
  const [activeDay, setActiveDay] = useState(DAYS[1].key);

  const updateDay = (dayKey, field, time) => {
    const current = value[dayKey] ?? { from: "", to: "" };
    onChange({ ...value, [dayKey]: { ...current, [field]: time } });
  };

  const markOffline = (dayKey) =>
    onChange({ ...value, [dayKey]: { from: "00:00", to: "00:00" } });

  const markOnline = (dayKey) => {
    const next = { ...value };
    delete next[dayKey];
    onChange(next);
  };

  const dayData    = value[activeDay] ?? { from: "", to: "" };
  const offline    = isOfflineDay(dayData);
  const activeLabel = __(DAYS.find((d) => d.key === activeDay)?.label ?? "");

  return (
    <div className="w-full max-w-5xl">

      {/* ── Day selector row ── */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {DAYS.map(({ key, label, short }) => {
          const d        = value[key];
          const isOff    = isOfflineDay(d);
          const isActive = key === activeDay;
          const tLabel   = __(label);
          const tip      = isOff
            ? `${tLabel}: ${__("Offline")}`
            : (d?.from && d?.to) ? `${tLabel}: ${d.from} – ${d.to}` : `${tLabel}: ${__("Online (always)")}`;

          return (
            <Tooltip key={key} content={tip}>
              <button
                type="button"
                onClick={() => setActiveDay(key)}
                className={[
                  "flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 cursor-pointer",
                  isActive
                    ? "bg-primary border-primary text-primary-foreground"
                    : "bg-card border-border text-muted-foreground hover:border-ring hover:text-foreground",
                ].join(" ")}
              >
                <span className={[
                  "inline-block w-1.5 h-1.5 rounded-full flex-shrink-0",
                  isOff
                    ? (isActive ? "bg-red-300"   : "bg-red-400")
                    : (isActive ? "bg-green-300" : "bg-green-500"),
                ].join(" ")} />
                {__(short)}
              </button>
            </Tooltip>
          );
        })}
      </div>

      {/* ── Time picker card ── */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">

        {/* Card header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40 border-b border-border">
          <div className="flex items-center gap-2">
            <span className={`inline-block w-2 h-2 rounded-full ${offline ? "bg-red-400" : "bg-green-500"}`} />
            <span className="text-sm font-semibold text-foreground">{activeLabel}</span>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${offline ? "bg-red-50 text-red-500 dark:bg-red-950/40 dark:text-red-300" : "bg-green-50 text-green-600 dark:bg-green-950/40 dark:text-green-300"}`}>
              {offline ? __("Offline") : __("Online")}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {!offline && (
              <Tooltip content={__("Mark this day as offline (unavailable)")}>
                <button type="button" onClick={() => markOffline(activeDay)}
                  className="text-muted-foreground hover:text-red-500 transition-colors focus:outline-none">
                  {__("Mark offline")}
                </button>
              </Tooltip>
            )}
            {offline && (
              <Tooltip content={__("Mark this day as online (always available)")}>
                <button type="button" onClick={() => markOnline(activeDay)}
                  className="text-muted-foreground hover:text-green-600 transition-colors focus:outline-none">
                  {__("Mark online")}
                </button>
              </Tooltip>
            )}
          </div>
        </div>

        {/* Time selectors */}
        <div className="px-5 py-4 flex items-end gap-4 flex-wrap">
          <WheelTimePicker
            label={__("From")}
            value={dayData.from || ""}
            onChange={(t) => updateDay(activeDay, "from", t)}
          />
          <div className="pb-2 text-muted-foreground/60 select-none">
            <FiArrowRight size={18} strokeWidth={2} />
          </div>
          <WheelTimePicker
            label={__("To")}
            value={dayData.to || ""}
            onChange={(t) => updateDay(activeDay, "to", t)}
          />
        </div>

        {/* Helper text (moved here from the field tooltip) */}
        <div className="px-5 pb-4 -mt-1">
          <p className="text-xs text-muted-foreground leading-snug m-0">
            {__("Set your daily availability using 24-hour format (e.g. 09:00 to 18:00).")}
          </p>
        </div>
      </div>
    </div>
  );
}
