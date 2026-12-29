import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ColorPicker,
  ColorPickerSelection,
  ColorPickerHue,
  ColorPickerAlpha,
  ColorPickerSwatches,
  ColorPickerEyeDropper,
  ColorPickerOutput,
  ColorPickerFormat,
  isValidColor,
  parseColor as parseColorString,
  hsvaToHex,
} from "@/components/ui/color-picker";
import { cn } from "@/lib/utils";
import { __ } from "@/utils/i18n";

/**
 * Reduce any supported color string (HEX / RGB(A) / HSL(A)) to the opaque
 * `#rrggbb` used to paint the swatch preview, plus its alpha. Delegates to the
 * shared picker parser so the swatch understands exactly the formats the picker
 * accepts; an unparseable value falls back to opaque black.
 */
function parseColor(v) {
  const hsva = typeof v === "string" ? parseColorString(v) : null;
  if (!hsva) return { hex: "#000000", alpha: 1 };
  return { hex: hsvaToHex({ ...hsva, a: 1 }), alpha: hsva.a };
}

/**
 * The one color control every color field in the admin renders through (single
 * colors and every named pair in a `ColorGroupField` — primary/secondary,
 * normal/hover, border colors, …), so they all look and behave identically.
 *
 * The swatch opens the shared `ColorPicker` (gradient area + hue/alpha sliders
 * + preset swatches + eyedropper + format-aware text field); the inline text
 * field accepts HEX / RGB(A) / HSL(A); and a reset action restores the field's
 * own default once the value differs from it.
 */
export default function ColorField({ value, onChange, defaultValue = "", fullWidth = false }) {
  const v = typeof value === "string" ? value : "";
  const { hex } = parseColor(v);
  // Shown only once the value actually differs from the field's own default —
  // resetting an already-default color would be a no-op affordance.
  const canReset = v !== (defaultValue || "");

  // The text field commits on blur/Enter so an invalid, half-typed value never
  // reaches storage; a valid value is stored verbatim (CSS accepts all three
  // formats, so the frontend applies it unchanged). The picker still commits
  // live as the user drags.
  const [draft, setDraft] = useState(v);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(v);
    setInvalid(false);
  }, [v]);

  const commit = (raw) => {
    const trimmed = raw.trim();
    if (trimmed === "") {
      setInvalid(false);
      onChange("");
      return;
    }
    if (!isValidColor(trimmed)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(trimmed);
  };

  return (
    <div className="flex flex-col gap-1">
      {/* One bordered pill holding the swatch, the colour text and the reset
          button, rather than a separate swatch beside a separate bordered
          input — the border/focus ring live on this shared container, so the
          text is a plain borderless `<input>`. */}
      <div
        className={cn(
          // A definite width by default: standalone, this sits inside a flex
          // column whose own width is ambiguous (sized to its content, which
          // includes this very element), so a percentage width doesn't
          // reliably resolve against it. `fullWidth` is for callers that DO
          // establish a width — the colour-group grid — where filling the
          // track is what lets four swatches share one row.
          "flex h-9 items-center gap-2 rounded-md border border-input bg-transparent px-2 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
          fullWidth ? "w-full min-w-0" : "w-44",
          invalid && "border-destructive focus-within:ring-destructive/20",
        )}
      >
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={__("Pick a color")}
              // The inset ring is a colour-agnostic hairline: `ring-foreground`
              // is near-black in light mode and near-white in dark, at low
              // alpha, so a swatch whose fill matches the surface still reads
              // as a distinct control.
              className="size-6 shrink-0 cursor-pointer rounded ring-1 ring-inset ring-foreground/20 transition-colors hover:ring-ring"
              style={{ backgroundColor: hex }}
            />
          </PopoverTrigger>
          <PopoverContent className="w-72 space-y-3 p-3" align="start">
            <ColorPicker value={v} onChange={onChange}>
              <ColorPickerSelection />
              <ColorPickerHue />
              <ColorPickerAlpha />
              <ColorPickerSwatches />
              <div className="flex items-start gap-2">
                <ColorPickerEyeDropper />
                <ColorPickerOutput />
                <ColorPickerFormat className="flex-1" />
              </div>
            </ColorPicker>
          </PopoverContent>
        </Popover>
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (invalid) setInvalid(false);
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(e.currentTarget.value);
          }}
          placeholder="#000000"
          aria-invalid={invalid}
          className="min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {canReset && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            aria-label={__("Reset to default")}
            title={__("Reset to default")}
            className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
          </button>
        )}
      </div>
      {invalid && (
        <p className="text-[11px] leading-tight text-destructive">
          {__("Enter a valid HEX, RGB(A) or HSL(A) color.")}
        </p>
      )}
    </div>
  );
}
