import { useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { shortTime } from "@/lib/chatApi";
import { __ } from "../utils/i18n";

const input = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

function Row({ item, onAnswer, onDismiss }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState(item.question);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const run = (job, done) => {
    setBusy(true);
    job
      .then(() => done && toast({ title: done }))
      .catch((e) => {
        toast({ title: __("Something went wrong"), description: e.message, variant: "destructive" });
        setBusy(false);
      });
  };

  return (
    <li className="m-0 flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 whitespace-pre-wrap break-words text-sm font-medium text-foreground">{item.question}</p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">
            {shortTime(item.asked_at)} · {item.reason}{item.times > 1 ? ` · ${__("asked")} ${item.times}×` : ""} · <a href={`#/inbox?c=${item.conversation_id}`}>{__("Open chat")}</a>
          </p>
        </div>
        {!open && (
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={() => setOpen(true)} disabled={busy}>{__("Add answer")}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => run(onDismiss(item.id))} disabled={busy}>{__("Dismiss")}</Button>
          </div>
        )}
      </div>
      {open && (
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(onAnswer(item.id, question, answer), __("Added to the FAQ")); }}>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            {__("Question")}
            <input className={input} value={question} maxLength={300} onChange={(e) => setQuestion(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            {__("Your answer")}
            <textarea className={`${input} min-h-20 resize-y`} value={answer} maxLength={1500} onChange={(e) => setAnswer(e.target.value)} autoFocus />
          </label>
          <p className="m-0 text-xs text-muted-foreground">{__("The assistant can use this in every chat, so leave out private details. Nothing is sent to the visitor.")}</p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy || !question.trim() || !answer.trim()}>{__("Add to FAQ")}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>{__("Cancel")}</Button>
          </div>
        </form>
      )}
    </li>
  );
}

/** What visitors asked that the site's content couldn't answer (Pro 3.2). */
export default function UnansweredQuestions({ items, onAnswer, onDismiss }) {
  if (!items.length) {
    return (
      <p className="m-0 flex items-center gap-2 p-4 text-sm text-muted-foreground">
        <MessageCircleQuestion className="size-4 shrink-0" />
        {__("Nothing here. When the assistant can't find an answer in your content, the question shows up here and you can add it to the FAQ.")}
      </p>
    );
  }
  return (
    <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
      {items.map((item) => <Row key={item.id} item={item} onAnswer={onAnswer} onDismiss={onDismiss} />)}
    </ul>
  );
}
