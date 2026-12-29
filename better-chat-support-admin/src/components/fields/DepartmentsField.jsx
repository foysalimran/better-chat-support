import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { chatApi } from "@/lib/chatApi";
import CheckboxGroupField from "./CheckboxGroupField";
import TextField from "./TextField";
import { __ } from "../../utils/i18n";

/**
 * Live chat departments: name, agents and extra notification emails.
 * value: [{ id, name, agents: number[], email }]. New rows have no id; the server assigns one.
 * Saved rows show their id, for BetterChatSupport.open({ department }) (@since 3.1.1).
 * @since 3.1.0
 */
export default function DepartmentsField({ value = [], onChange }) {
  const [agents, setAgents] = useState([]);
  useEffect(() => { chatApi("/inbox/agents").then(setAgents).catch(() => {}); }, []);
  const list = Array.isArray(value) ? value : [];
  const update = (i, patch) => onChange(list.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const options = Object.fromEntries(agents.map((a) => [String(a.id), a.name]));

  return (
    <div className="flex flex-col gap-3">
      {list.map((d, i) => (
        <fieldset key={d.id || `new-${i}`} className="m-0 flex flex-col gap-3 rounded-lg border border-border p-4">
          <div className="flex items-end gap-2">
            <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
              {__("Name")}
              <TextField value={d.name} onChange={(v) => update(i, { name: v })} placeholder={__("Sales")} />
            </label>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label={`${__("Remove department")} ${d.name}`} title={__("Remove department")}>
              <Trash2 className="size-4" />
            </Button>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{__("Agents")}</span>
            {agents.length ? (
              <CheckboxGroupField value={(d.agents || []).map(String)} onChange={(v) => update(i, { agents: v.map(Number) })} options={options} />
            ) : (
              <span className="text-xs text-muted-foreground">{__("Loading…")}</span>
            )}
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {__("Also email (optional)")}
            <TextField value={d.email || ""} onChange={(v) => update(i, { email: v })} placeholder="sales@example.com" />
          </label>
          {d.id ? (
            <p className="m-0 text-xs text-muted-foreground">
              {__("Number for site code")}: <code className="rounded bg-muted px-1 py-0.5">{d.id}</code>{" "}
              <span>({__("for example")} <code className="rounded bg-muted px-1 py-0.5">{`BetterChatSupport.open({ department: ${d.id} })`}</code>)</span>
            </p>
          ) : null}
        </fieldset>
      ))}
      {list.length < 20 && (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => onChange([...list, { name: "", agents: [], email: "" }])}>
          <Plus className="size-4" />{__("Add department")}
        </Button>
      )}
    </div>
  );
}
