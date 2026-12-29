import ColorField from "./ColorField";
import { __ } from "../../utils/i18n";

/**
 * Multiple named color inputs (Primary/Secondary, Normal/Hover, …), each
 * rendered through the shared `ColorField` so every color control in the admin
 * looks and behaves identically.
 *
 * options:  { key: label }
 * value:    { key: "<css color>" }
 * defaults: { key: "<css color>" } — optional; the colour the frontend applies
 *           when the key is unset. An unset key DISPLAYS this default (instead
 *           of a black `#000000` swatch) without writing it to storage, so the
 *           frontend keeps deriving it (e.g. from Primary/Secondary). It is
 *           also what the field's reset action restores.
 */
export default function ColorGroupField({
  value = {},
  onChange,
  options = {},
  defaults = {},
}) {
  const update = (key, color) => onChange({ ...value, [key]: color });
  return (
    // A grid, not a wrapping flex row: with fixed-width pills a four-colour
    // group (Send Button) overflowed the settings column and wrapped 3 + 1.
    // `auto-fill` keeps each track near the old fixed size, so a two-colour
    // group still reads as two compact controls — same as Chat Help.
    <div
      className="grid gap-x-4 gap-y-4"
      style={{ gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))" }}
    >
      {Object.entries(options).map(([key, label]) => (
        <div key={key} className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            {__(label)}
          </span>
          <ColorField
            fullWidth
            value={value[key] || defaults[key] || ""}
            defaultValue={defaults[key] ?? ""}
            onChange={(c) => update(key, c)}
          />
        </div>
      ))}
    </div>
  );
}
