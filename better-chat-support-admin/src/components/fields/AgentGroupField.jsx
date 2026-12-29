import { useState, useRef } from "react";
import { ChevronDown, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import MediaField from "./MediaField";
import SelectField from "./SelectField";
import AvailabilityField from "./AvailabilityField";
import { FieldLabel } from "./FormField";
import { __ } from "../../utils/i18n";

/* Default shape for a new agent — matches General.php group field sub-fields */
const DEFAULT_AGENT = {
  "agent-name":         "",
  "agent-designation":  "",
  "agent-fbid":         "",
  "agent-timezone":     "",
  "agent-photo":        { url: "" },
  "agent-online-text":  "I am online",
  "agent-offline-text": "I am offline",
  "opt-availablity":    {},
};

function makeDefaultAgent() {
  return {
    ...DEFAULT_AGENT,
    "agent-online-text":  __("I am online"),
    "agent-offline-text": __("I am offline"),
  };
}

/* ── single agent card ───────────────────────────────────────────────── */
/* One labelled text input in the agent editor's two-column grid. */
function AgentInput({ label, helpKey, value, onChange, placeholder }) {
  return (
    <div className="grid min-w-0 gap-2">
      <FieldLabel label={label} helpKey={helpKey} />
      <Input value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

const iconBtn =
  "flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition";

function AgentCard({
  agent, index,
  onChange, onRemove, onDuplicate,
  expanded, onToggle,
  tzOptions,
  isDragging,
  isDragOver,
}) {
  const update = (key, val) => onChange({ ...agent, [key]: val });

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-card transition-shadow",
        isDragging ? "opacity-40" : "opacity-100",
        isDragOver ? "border-ring ring-2 ring-ring/20" : "border-border",
      )}
    >
      {/* Row header: chevron + name on the left, the row's own actions on the
          right — the repeater row Chat Help uses. */}
      <div
        className="flex cursor-pointer select-none items-center gap-1 bg-muted/60 py-1.5 pl-3 pr-2"
        onClick={onToggle}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 py-1">
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              expanded ? "" : "-rotate-90",
            )}
          />
          <span className="truncate text-sm font-medium text-foreground">
            {agent["agent-name"] || `${__("Agent")} ${index + 1}`}
          </span>
          {agent["agent-designation"] && (
            <span className="shrink-0 truncate rounded bg-background/70 px-1.5 py-0.5 text-[11px] leading-none text-muted-foreground">
              {agent["agent-designation"]}
            </span>
          )}
        </div>
        <span
          title={__("Drag to reorder")}
          onClick={(e) => e.stopPropagation()}
          className={cn(iconBtn, "cursor-grab active:cursor-grabbing")}
        >
          <GripVertical className="size-4" />
        </span>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onDuplicate(); }}
          title={__("Duplicate agent")}
          className={cn(iconBtn, "hover:bg-muted hover:text-foreground")}
        >
          <Copy className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          title={__("Remove agent")}
          className={cn(iconBtn, "hover:bg-destructive hover:text-destructive-foreground")}
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>

      {/* Smooth expand/collapse via the grid-rows trick (0fr ↔ 1fr, clipped by
          the inner overflow-hidden) — no height measurement, and it fits the
          editor's variable height. */}
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-in-out",
          expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          {expanded && (
            <div className="grid gap-x-6 gap-y-4 border-t p-4 sm:grid-cols-2">
              <AgentInput label="Agent Name" helpKey="agent-name"
                value={agent["agent-name"]} onChange={(v) => update("agent-name", v)} />
              <AgentInput label="Designation" helpKey="agent-designation"
                value={agent["agent-designation"]} onChange={(v) => update("agent-designation", v)} />
              <AgentInput label="Facebook ID" helpKey="agent-fbid" placeholder="e.g: themeatelier"
                value={agent["agent-fbid"]} onChange={(v) => update("agent-fbid", v)} />
              <div className="grid min-w-0 gap-2">
                <FieldLabel label="Timezone" helpKey="agent-timezone" />
                <SelectField
                  value={agent["agent-timezone"] ?? ""}
                  onChange={(v) => update("agent-timezone", v)}
                  options={tzOptions}
                  searchable
                  placeholder={__("Select timezone…")}
                />
              </div>
              <AgentInput label="Online Text" helpKey="agent-online-text"
                value={agent["agent-online-text"]} onChange={(v) => update("agent-online-text", v)} />
              <AgentInput label="Offline Text" helpKey="agent-offline-text"
                value={agent["agent-offline-text"]} onChange={(v) => update("agent-offline-text", v)} />
              <div className="grid gap-2 sm:col-span-2">
                <FieldLabel label="Agent Photo" helpKey="agent-photo" />
                <MediaField
                  value={agent["agent-photo"] ?? {}}
                  onChange={(v) => update("agent-photo", v)}
                />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <FieldLabel label="Availability" helpKey="opt-availablity" />
                <AvailabilityField
                  value={agent["opt-availablity"] ?? {}}
                  onChange={(v) => update("opt-availablity", v)}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── main list component ─────────────────────────────────────────────── */
/**
 * Dynamic list of agent objects with:
 *   • Expand/collapse editing
 *   • Duplicate (copy) button
 *   • Drag-and-drop reordering via HTML5 drag API (no extra dependencies)
 *   • Add / Remove
 *
 * Data shape matches the Codestar group field for 'opt-chat-agents'.
 * All existing agent objects from the database are passed through unchanged,
 * preserving backward compatibility for every saved configuration.
 */
export default function AgentGroupField({
  value = [],
  onChange,
  timezones = [],
  tzOptions: providedTzOptions = null,
}) {
  const [expandedIdx, setExpandedIdx] = useState(null);

  /* HTML5 drag state — track which index is being dragged and which is hovered */
  const dragSrc = useRef(null);       // index currently being dragged
  const [dragOver, setDragOver] = useState(null); // index being hovered

  const tzOptions = providedTzOptions ?? timezones.map((tz) => {
    const id = typeof tz === "string" ? tz : (tz?.id ?? "");
    return [id, id.replace(/_/g, " ")];
  });

  /* ── mutations ───────────────────────────────────────────────────── */
  const addAgent = () => {
    const next = [...value, makeDefaultAgent()];
    onChange(next);
    setExpandedIdx(next.length - 1);
  };

  const removeAgent = (idx) => {
    onChange(value.filter((_, i) => i !== idx));
    setExpandedIdx((prev) => {
      if (prev === idx) return null;
      if (prev > idx)   return prev - 1;
      return prev;
    });
  };

  const duplicateAgent = (idx) => {
    /* Deep-copy the agent so edits don't bleed between duplicates */
    const copy = JSON.parse(JSON.stringify(value[idx]));
    const next  = [...value.slice(0, idx + 1), copy, ...value.slice(idx + 1)];
    onChange(next);
    setExpandedIdx(idx + 1); // open the newly created duplicate
  };

  const updateAgent = (idx, agent) => {
    const next = [...value];
    next[idx]  = agent;
    onChange(next);
  };

  /* ── drag-and-drop handlers ─────────────────────────────────────── */
  const onDragStart = (e, idx) => {
    dragSrc.current = idx;
    e.dataTransfer.effectAllowed = "move";
    /* Ghost image: use the card element itself */
    e.dataTransfer.setDragImage(e.currentTarget, 20, 20);
  };

  const onDragOver = (e, idx) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (idx !== dragSrc.current) setDragOver(idx);
  };

  const onDrop = (e, toIdx) => {
    e.preventDefault();
    const fromIdx = dragSrc.current;
    if (fromIdx === null || fromIdx === toIdx) { cleanup(); return; }

    const next = [...value];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onChange(next);

    /* Adjust expanded index to follow the moved item */
    setExpandedIdx((prev) => {
      if (prev === fromIdx) return toIdx;
      if (fromIdx < toIdx && prev > fromIdx && prev <= toIdx) return prev - 1;
      if (fromIdx > toIdx && prev >= toIdx && prev < fromIdx) return prev + 1;
      return prev;
    });

    cleanup();
  };

  const cleanup = () => {
    dragSrc.current = null;
    setDragOver(null);
  };

  /* ── render ──────────────────────────────────────────────────────── */
  return (
    <div className="flex flex-col gap-2">
      {value.map((agent, idx) => (
        <div
          key={idx}
          draggable
          onDragStart={(e) => onDragStart(e, idx)}
          onDragOver={(e)  => onDragOver(e,  idx)}
          onDrop={(e)      => onDrop(e,      idx)}
          onDragEnd={cleanup}
          onDragLeave={(e) => {
            /* Only clear if leaving the card entirely (not entering a child) */
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setDragOver(null);
            }
          }}
        >
          <AgentCard
            agent={agent}
            index={idx}
            onChange={(a)   => updateAgent(idx, a)}
            onRemove={()    => removeAgent(idx)}
            onDuplicate={()  => duplicateAgent(idx)}
            expanded={expandedIdx === idx}
            onToggle={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
            tzOptions={tzOptions}
            isDragging={dragSrc.current === idx}
            isDragOver={dragOver === idx}
          />
        </div>
      ))}

      <Button type="button" size="sm" className="mt-1 self-start" onClick={addAgent}>
        <Plus />
        {__("Add Agent")}
      </Button>
    </div>
  );
}
