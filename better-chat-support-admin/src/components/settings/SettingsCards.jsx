import { Children, Fragment, cloneElement, isValidElement } from "react";
import { __ } from "@/utils/i18n";

/**
 * A group caption ("Availability", "Box Header", …). Inside <SettingsCards> it
 * is a marker: it opens a new card and is lifted out above it as a small
 * uppercase caption on the page's grey ground. Rendered anywhere else it is
 * just that caption.
 */
export function SectionHeading({ title }) {
  return (
    <h3 className="m-0 pb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {__(title)}
    </h3>
  );
}

/** Flatten fragments and drop the `false`/`null` left by `{cond && …}` so the
 *  rows written inside conditional fragments are grouped like any other. */
function flatten(children, out = []) {
  Children.forEach(children, (child) => {
    if (child == null || typeof child === "boolean") return;
    if (isValidElement(child) && child.type === Fragment) {
      flatten(child.props.children, out);
    } else {
      out.push(child);
    }
  });
  return out;
}

/**
 * A stable key for a row pulled out of its fragment: its own key, else its
 * setting key or label, so a conditional row appearing above it never remounts
 * it (an open agent editor, a focused input). Repeats get a numeric suffix.
 */
function rowKey(el, i, seen) {
  const base = el.key ?? el.props?.helpKey ?? el.props?.label ?? `row-${i}`;
  const n = seen.get(base) ?? 0;
  seen.set(base, n + 1);
  return n ? `${base}-${n}` : String(base);
}

/**
 * Splits a panel's rows on every <SectionHeading> and gives each run of rows
 * its own bordered white card, with the heading lifted out above it — the
 * same grouping Chat Help's settings pages use. Rows ahead of the first
 * heading form a leading card of their own; a heading whose rows are all
 * hidden by conditions renders nothing (the caption exists to name a box).
 */
export default function SettingsCards({ children }) {
  const chunks = [];
  let current = null;
  const seen = new Map();

  flatten(children).forEach((el, i) => {
    if (isValidElement(el) && el.type === SectionHeading) {
      current = { heading: el, rows: [] };
      chunks.push(current);
      return;
    }
    if (!current) {
      current = { heading: null, rows: [] };
      chunks.push(current);
    }
    current.rows.push(isValidElement(el) ? cloneElement(el, { key: rowKey(el, i, seen) }) : el);
  });

  return (
    <div className="flex flex-col gap-7">
      {chunks.map((chunk, ci) =>
        chunk.rows.length === 0 ? null : (
          <div key={chunk.heading?.props.title ?? `group-${ci}`}>
            {chunk.heading}
            <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
              {chunk.rows}
            </div>
          </div>
        ),
      )}
    </div>
  );
}
