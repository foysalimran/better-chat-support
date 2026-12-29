import { isValidElement } from "react";
import { cn } from "@/lib/utils";
import { getHelp } from "../fieldHelp";
import { __ } from "../../utils/i18n";
import SwitcherField from "./SwitcherField";

/**
 * Resolve a field's help: the centralized entry (by `helpKey`, restored from
 * the original Codestar `title_help`), with any explicitly-passed prop taking
 * precedence.
 */
function resolveHelp({ helpKey, help }) {
  const c = helpKey ? getHelp(helpKey) : null;
  return {
    help: help ?? c?.help,
  };
}

/**
 * Field title with its description directly below — the layout Chat Help,
 * Domain For Sale and Darkify use:
 *
 *   Setting Title
 *   Setting description.
 *
 * The description used to hide behind an ⓘ popover: the one sentence
 * explaining a setting was behind a hover on a 14px target — unreachable on
 * touch, and invisible to anyone scanning the page. Shared by FormField rows
 * and the sub-fields inside the agent editor, so the structure is identical
 * everywhere.
 */
export function FieldLabel({ label, helpKey, help, htmlFor }) {
  const h = resolveHelp({ helpKey, help });
  if (!label) return null;

  return (
    <div className="grid gap-1">
      <label htmlFor={htmlFor} className="text-sm font-medium leading-none text-foreground">
        {__(label)}
      </label>
      {h.help && (
        <p className="m-0 text-xs leading-relaxed text-muted-foreground">{__(h.help)}</p>
      )}
    </div>
  );
}

/**
 * One settings row.
 *
 * Standard rows stack title, description and control across the full width —
 * the old two-column form (a label column beside the control) only suited
 * short controls and squeezed the description beside editors, repeaters and
 * pickers that wanted the room.
 *
 * Switch rows (a <SwitcherField> child, or `inline`) follow the shadcn
 * switch-with-label pattern instead: title and description on the left, the
 * control pinned right. For a switch the WHOLE row toggles on click, but the
 * text stays selectable: a click that ends a drag-selection is ignored, and so
 * are clicks on the switch itself or on a link in the description.
 *
 * label/help/helpKey – see FieldLabel
 * desc – short note rendered below the control (trusted HTML)
 */
export default function FormField({
  label,
  help,
  helpKey,
  desc,
  inline = false,
  children,
  className,
}) {
  const labelEl = (
    <FieldLabel
      label={label}
      helpKey={helpKey}
      help={help}
    />
  );
  const descEl = desc && (
    <p
      className="m-0 mt-3 text-xs leading-snug text-muted-foreground [&_a]:text-foreground [&_a]:underline"
      dangerouslySetInnerHTML={{ __html: desc }}
    />
  );

  const isSwitch = isValidElement(children) && children.type === SwitcherField;

  if (isSwitch || inline) {
    const onRowClick = (e) => {
      if (!isSwitch) return;
      if (e.target.closest?.('[data-slot="switch"], a, button')) return;
      const sel = window.getSelection?.();
      if (sel && !sel.isCollapsed && sel.toString().length > 0) return;
      const { value, onChange } = children.props;
      onChange(!SwitcherField.isOn(value));
    };

    return (
      <div
        onClick={onRowClick}
        className={cn(
          "flex items-start justify-between gap-4 px-4 py-4 lg:px-5 lg:py-5",
          isSwitch && "cursor-pointer",
          className,
        )}
      >
        <div className="min-w-0 flex-1">
          {labelEl}
          {descEl}
        </div>
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      </div>
    );
  }

  return (
    <div className={cn("grid gap-2 px-4 py-4 lg:px-5 lg:py-5", className)}>
      {label && labelEl}
      <div className="min-w-0">
        {children}
        {descEl}
      </div>
    </div>
  );
}
