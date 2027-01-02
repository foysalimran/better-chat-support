import { useCallback, useEffect, useState } from "react";
import { chatApi } from "@/lib/chatApi";
import { IS_PRO } from "@/lib/pro";

/**
 * AI assistant settings (Pro), held by the Live Chat page so its toolbar's
 * Save and Reset cover them like every other section. Without Pro nothing
 * loads and `ready` stays false.
 */
export function useAiSettings() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback((d) => { setData(d); setForm(d.settings); setKey(""); }, []);
  useEffect(() => { if (IS_PRO) chatApi("/pro/ai").then(load).catch(() => {}); }, [load]);

  // Refresh while the index is being built.
  useEffect(() => {
    if (data?.index?.state?.status !== "running") return undefined;
    const t = setTimeout(() => chatApi("/pro/ai").then(setData).catch(() => {}), 3000);
    return () => clearTimeout(t);
  }, [data]);

  const set = useCallback((k, v) => setForm((f) => ({ ...f, [k]: v })), []);
  const dirty = !!form && !!data && (key !== "" || JSON.stringify(form) !== JSON.stringify(data.settings));

  /** Saves and resolves with the new payload; the caller shows the toast. */
  const save = useCallback(() => {
    setSaving(true);
    return chatApi("/pro/ai", { method: "POST", body: { ...form, api_key: key } })
      .then((d) => { load(d); return d; })
      .finally(() => setSaving(false));
  }, [form, key, load]);

  /** Defaults back in the form (on/off and the saved key are kept); Save keeps them. */
  const reset = useCallback(() => {
    const defaults = data?.defaults;
    if (!defaults) return;
    setForm((f) => ({ ...f, ...defaults }));
    setKey("");
  }, [data]);

  const reindex = useCallback(() => chatApi("/pro/ai/reindex", { method: "POST" }).then(setData), []);

  /** Add an answer to the FAQ (Pro 3.2). Other unsaved changes in the form are kept. */
  const answer = useCallback((id, question, text) =>
    chatApi(`/pro/ai/unanswered/${id}`, { method: "POST", body: { question, answer: text } }).then((d) => {
      setForm((f) => ({ ...f, faq: f.faq === data?.settings?.faq ? d.settings.faq : `${f.faq.trimEnd()}\n\n${d.added}`.trim() }));
      setData(d);
    }), [data]);
  const dismiss = useCallback((id) => chatApi(`/pro/ai/unanswered/${id}`, { method: "DELETE" }).then(setData), []);

  return {
    isPro: IS_PRO,
    ready: IS_PRO && !!form,
    canReset: !!data?.defaults,
    data, form, set, key, setKey, saving, dirty, save, reset, reindex, answer, dismiss,
  };
}
