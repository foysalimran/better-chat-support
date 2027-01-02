import { useState } from "react";
import { Bot, RefreshCw, Sparkles } from "lucide-react";
import FormField from "./fields/FormField";
import SwitcherField from "./fields/SwitcherField";
import TextField from "./fields/TextField";
import TextareaField from "./fields/TextareaField";
import ButtonSetField from "./fields/ButtonSetField";
import SettingsCards, { SectionHeading } from "@/components/settings/SettingsCards";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import UnansweredQuestions from "./UnansweredQuestions";
import { useToast } from "@/hooks/use-toast";
import { chatApi } from "@/lib/chatApi";
import { __ } from "../utils/i18n";

const { demoUrl = "" } = window.mcsAdmin || {};
const PROVIDERS = { anthropic: "Anthropic (Claude)", openai: "OpenAI", gemini: "Google Gemini" };

/** Shown without Pro: what the assistant does. The assistant itself is in the Pro add-on. */
function ProCard() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-background p-5">
      <div className="flex items-center gap-2 text-base font-semibold text-foreground">
        <Sparkles className="size-5 text-primary" />
        {__("AI assistant")}
        <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">Pro</span>
      </div>
      <p className="m-0 text-sm text-muted-foreground">
        {__("Answers visitors instantly from your own pages, posts, products and FAQ, and hands the chat to you when it can't help. Works with your own Anthropic, OpenAI or Gemini API key – no extra subscription.")}
      </p>
      {demoUrl && (
        <Button asChild className="self-start"><a href={demoUrl} target="_blank" rel="noopener noreferrer">{__("Get Pro")}</a></Button>
      )}
    </div>
  );
}

function statusLine(index) {
  const s = index?.state?.status;
  if (s === "running") return `${__("Indexing…")} ${index.state.done || 0} ${__("pages so far")}`;
  if (s === "done") return `${index.passages} ${__("passages from")} ${index.sources} ${__("pages, plus your FAQ")}`;
  return __("Not indexed yet");
}

/**
 * AI assistant fields. The settings live in the Live Chat page (useAiSettings)
 * so its toolbar's Save and Reset cover this section too.
 */
export default function AiAssistantSection({ ai }) {
  const { toast } = useToast();
  const [question, setQuestion] = useState("");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null);

  if (!ai.ready) return ai.isPro ? null : <ProCard />;

  const { data, form, set, key, setKey } = ai;
  const fail = (e) => toast({ title: __("Something went wrong"), description: e.message, variant: "destructive" });
  const reindex = () => ai.reindex().catch(fail);
  const ask = (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    setTesting(true);
    setResult(null);
    chatApi("/pro/ai/test", { method: "POST", body: { question } })
      .then(setResult)
      .catch(fail)
      .finally(() => setTesting(false));
  };
  const toggleSource = (value, on) => set("sources", on ? [...new Set([...(form.sources || []), value])] : (form.sources || []).filter((s) => s !== value));

  return (
    <SettingsCards>
      <FormField label={__("AI assistant")} help={__("Answers new chats from your own content. A question it isn't sure about goes to your team, with the usual email. It stops as soon as a person replies.")}>
        <SwitcherField value={!!form.enabled} onChange={(v) => set("enabled", v)} labelOn="On" labelOff="Off" />
      </FormField>
      <FormField label={__("Provider")}>
        <ButtonSetField value={form.provider} onChange={(v) => set("provider", v)} options={PROVIDERS} />
      </FormField>
      <FormField label={__("API key")} help={__("Your own key from the provider. It is stored on your site and never shown again in full.")}>
        <TextField type="password" value={key} onChange={setKey} placeholder={form.has_key ? `${__("Saved")} (${form.key_hint}) – ${__("type to replace")}` : __("Paste your API key")} />
      </FormField>
      <FormField label={__("Model")} help={form.provider === "anthropic" ? __("claude-opus-5-5 by default. claude-haiku-5-5 costs much less per answer.") : __("Enter a model name from your provider's model list.")}>
        <TextField value={form.model} onChange={(v) => set("model", v)} placeholder={form.provider === "anthropic" ? "claude-opus-5-5" : ""} />
      </FormField>
      <FormField label={__("Assistant name")}>
        <TextField value={form.bot_name} onChange={(v) => set("bot_name", v)} />
      </FormField>
      <FormField label={__("Extra instructions")} help={__("Optional. For example your tone, or topics to always hand to a person.")}>
        <TextareaField value={form.instructions} onChange={(v) => set("instructions", v)} rows={3} placeholder={__("Be warm and brief. Always hand off questions about invoices.")} />
      </FormField>
      <FormField label={__("Learn from")} help={statusLine(data.index)}>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {(form.post_types || []).map((pt) => (
              <label key={pt.value} className="flex items-center gap-2 text-sm text-foreground">
                <Checkbox checked={(form.sources || []).includes(pt.value)} onCheckedChange={(c) => toggleSource(pt.value, c === true)} />
                {pt.label}
              </label>
            ))}
          </div>
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={reindex} disabled={data.index?.state?.status === "running"}>
            <RefreshCw />{__("Rebuild index")}
          </Button>
        </div>
      </FormField>
      <FormField label={__("FAQ")} help={__("Questions and answers the assistant can use, separated by a blank line.")}>
        <TextareaField value={form.faq} onChange={(v) => set("faq", v)} rows={6} placeholder={"Q: Do you ship to Germany?\nA: Yes, in 3–5 business days.\n\nQ: …"} />
      </FormField>
      <FormField label={__("Hand-off message")} help={__("What the assistant says when it passes the chat to your team.")}>
        <TextField value={form.handoff_message} onChange={(v) => set("handoff_message", v)} />
      </FormField>
      {/* These two came with Pro 3.2; an older Pro doesn't send them. */}
      {form.away_message !== undefined && (
        <FormField label={__("Hand-off message outside business hours")} help={__("{back} becomes your next opening time, for example “tomorrow at 9:00 am (CET)”. Leave it empty to always use the message above. Set your hours under Business Hours.")}>
          <TextField value={form.away_message} onChange={(v) => set("away_message", v)} />
        </FormField>
      )}
      {form.person_button !== undefined && (
        <FormField label={__("“Talk to a person” button")} help={__("Shown in the chat once the assistant has answered. A click stops the assistant and alerts your team.")}>
          <SwitcherField value={!!form.person_button} onChange={(v) => set("person_button", v)} labelOn="On" labelOff="Off" />
        </FormField>
      )}
      <FormField label={__("Daily token limit")} help={`${__("Used today")}: ${data.usage?.tokens_today ?? 0}. ${__("When reached, chats go straight to your team. 0 means no limit.")}`}>
        <TextField type="number" value={String(form.daily_token_limit)} onChange={(v) => set("daily_token_limit", Number(v))} />
      </FormField>
      <FormField label={__("Answers per chat")} help={__("After this many answers in one chat, the assistant hands off.")}>
        <TextField type="number" value={String(form.max_replies)} onChange={(v) => set("max_replies", Number(v))} />
      </FormField>
      {data.error?.message && (
        <p className="m-0 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {__("Last error from your AI provider")}: {data.error.message}
        </p>
      )}

      {Array.isArray(data.unanswered) && (
        <SectionHeading title={`${__("Questions it couldn't answer")}${data.unanswered.length ? ` (${data.unanswered.length})` : ""}`} />
      )}
      {Array.isArray(data.unanswered) && (
        <UnansweredQuestions items={data.unanswered} onAnswer={ai.answer} onDismiss={ai.dismiss} />
      )}

      <SectionHeading title="Try it" />
      <form onSubmit={ask} className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
        <div className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={__("Ask what a visitor might ask…")}
            className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
          />
          <Button type="submit" disabled={testing || !question.trim()}><Bot />{testing ? __("Thinking…") : __("Ask")}</Button>
        </div>
        <p className="m-0 text-xs text-muted-foreground">{ai.dirty ? __("Uses your saved settings, so save your changes first. Counts toward the daily limit; nothing is posted to any chat.") : __("Uses your saved settings and counts toward the daily limit. Nothing is posted to any chat.")}</p>
        {result && (
          <div className="rounded-md bg-muted p-3 text-sm">
            {result.answer
              ? <p className="m-0 whitespace-pre-wrap text-foreground">{result.answer}</p>
              : <p className="m-0 text-muted-foreground">{__("It would hand this chat to your team")} – {result.reason}.</p>}
            {result.sources?.length > 0 && (
              <p className="m-0 mt-2 text-xs text-muted-foreground">{__("Based on")}: {result.sources.join(", ")}</p>
            )}
          </div>
        )}
      </form>
    </SettingsCards>
  );
}
