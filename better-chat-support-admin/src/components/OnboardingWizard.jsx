import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaFacebookMessenger } from "react-icons/fa";
import { FiCheck, FiSend } from "react-icons/fi";
import { __ } from "../utils/i18n";

/**
 * Animated, chat-style first-run setup wizard (joinchat-onboard style).
 *
 * Shown on the Messenger page on a fresh install (no Facebook ID saved yet).
 * Bot bubbles "type" out one by one, each revealing an input; the user's answer
 * is echoed back as a chat bubble before the next question types.
 *
 * New installs start with live chat on, and live chat replaces the Messenger
 * bubble. So with live chat on (`liveChat`) the wizard first asks where
 * visitors should reach the site owner, and the answers go to that feature:
 *   - "live":      title, greeting and messenger (a button in the chat window),
 *                  all optional, saved to the live chat settings;
 *   - "messenger": opt-fbid (required), agent-name and agent-message, saved to
 *                  the Messenger settings, and live chat is turned off.
 * With live chat already off, only the Messenger questions are asked.
 *
 * Rendered via a portal to <body> so the overlay sits above the WP admin chrome
 * and is never clipped by the page layout.
 */

/* The ordered questions per mode. `field` picks the input control. */
const STEPS = {
  messenger: [
    {
      key: "opt-fbid",
      field: "fbid",
      required: true,
      bot: () => __("What's your Facebook Page username or ID? You can paste your m.me link too."),
      placeholder: () => __("e.g. yourpagename or m.me/yourpagename"),
    },
    {
      key: "agent-name",
      field: "text",
      required: false,
      bot: () => __("Nice! What name should visitors see for your support agent?"),
      placeholder: () => __("e.g. Support Team"),
    },
    {
      key: "agent-message",
      field: "textarea",
      required: false,
      bot: () => __("Last one — write a short, friendly first message from your agent."),
      placeholder: () => __("Hello, Welcome to the site. Please click below button for chatting me through messenger."),
    },
  ],
  live: [
    {
      key: "title",
      field: "text",
      required: false,
      bot: () => __("Good choice. What name should visitors see at the top of the chat? Usually your team or company name."),
      placeholder: () => __("e.g. Support Team"),
    },
    {
      key: "greeting",
      field: "textarea",
      required: false,
      bot: () => __("What should the first message say?"),
      placeholder: () => __("Hi there! How can we help?"),
    },
    {
      key: "messenger",
      field: "fbid",
      required: false,
      bot: () => __("Last one — want a Messenger button in the chat too? Add your Facebook Page username, ID or m.me link."),
      placeholder: () => __("e.g. yourpagename or m.me/yourpagename"),
    },
  ],
};

/* Where visitors reach the site owner. Asked only when live chat is on. */
const MODES = [
  { key: "live", label: () => __("On my site (live chat)"), help: () => __("You reply from the Inbox in wp-admin.") },
  { key: "messenger", label: () => __("In Messenger"), help: () => __("A bubble that opens a chat with your Facebook Page. Turns live chat off.") },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TERMS_URL = "https://themeatelier.net/privacy-policy/";
const isValidEmail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

export default function OnboardingWizard({ userName = "", defaultEmail = "", liveChat = false, onComplete, onSubscribe, onSkip }) {
  /* Chat transcript: { id, from: "bot" | "user", text }. */
  const [log, setLog]           = useState([]);
  const [typing, setTyping]     = useState(false);   // typing-dots indicator
  const [stepIdx, setStepIdx]   = useState(-1);      // index of the step awaiting input (-1 = none yet)
  const [inputOpen, setInputOpen] = useState(false); // show the current step's input
  const [mode, setMode]         = useState("messenger"); // which questions: a key of STEPS
  const [askMode, setAskMode]   = useState(false);   // show the live chat / Messenger choice
  const [draft, setDraft]       = useState("");
  const [fieldError, setFieldError] = useState("");
  const [showNewsletter, setShowNewsletter] = useState(false); // final email opt-in step
  const [email, setEmail]       = useState(defaultEmail);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [subError, setSubError] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [values, setValues]     = useState({});      // collected answers, keyed by step.key

  const idRef    = useRef(0);
  const startedRef = useRef(false);
  const scrollRef  = useRef(null);
  const inputRef   = useRef(null);

  const nextId = () => ++idRef.current;

  /* Append a bot bubble and "type" the text into it character by character,
     after a brief typing-dots pause — the chat-app feel. */
  const botSay = useCallback(async (text) => {
    setTyping(true);
    await sleep(600);
    setTyping(false);
    const id = nextId();
    setLog((l) => [...l, { id, from: "bot", text: "" }]);
    for (let i = 1; i <= text.length; i++) {
      setLog((l) => l.map((m) => (m.id === id ? { ...m, text: text.slice(0, i) } : m)));
      await sleep(16);
    }
  }, []);

  /* Type the question for `idx`, then open its input. When past the last step,
     deliver the closing message and reveal the Finish button. */
  const runStep = useCallback(async (which, idx) => {
    if (idx >= STEPS[which].length) {
      await botSay(__("Finally, want occasional tips to improve conversions with Better Chat Support? Add your email below (optional)."));
      setShowNewsletter(true);
      return;
    }
    await botSay(STEPS[which][idx].bot());
    setStepIdx(idx);
    setInputOpen(true);
  }, [botSay]);

  /* Kick off the conversation once (guards against StrictMode double-run). */
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    (async () => {
      const greet = userName
        ? __("👋 Hi %s! Let's get your chat set up in under a minute.").replace("%s", userName)
        : __("👋 Welcome! Let's get your chat set up in under a minute.");
      await botSay(greet);
      if (liveChat) {
        await botSay(__("Where should visitors chat with you?"));
        setAskMode(true);
        return;
      }
      await runStep("messenger", 0);
    })();
  }, [botSay, runStep, userName, liveChat]);

  const chooseMode = async (m) => {
    setAskMode(false);
    setMode(m.key);
    setLog((l) => [...l, { id: nextId(), from: "user", text: m.label() }]);
    await runStep(m.key, 0);
  };

  /* Auto-scroll the transcript and focus the input as the conversation grows. */
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [log, typing, inputOpen, showNewsletter, askMode]);
  useEffect(() => {
    if (inputOpen && inputRef.current) inputRef.current.focus();
  }, [inputOpen, stepIdx]);

  const submitStep = async () => {
    const step = STEPS[mode][stepIdx];
    const val  = draft.trim();
    if (step.required && !val) {
      setFieldError(__("This field is required."));
      return;
    }
    /* Echo the user's answer (or a "skipped" note for optional fields). */
    setLog((l) => [...l, { id: nextId(), from: "user", text: val || __("(skipped)") }]);
    setValues((v) => ({ ...v, [step.key]: val }));
    setDraft("");
    setFieldError("");
    setInputOpen(false);
    setStepIdx(-1);
    await runStep(mode, STEPS[mode].findIndex((s) => s.key === step.key) + 1);
  };

  /* Pressing Enter advances single-line fields (textarea keeps Enter for newlines,
     Cmd/Ctrl+Enter advances). */
  const onKeyDown = (e) => {
    const step = STEPS[mode][stepIdx];
    if (e.key !== "Enter") return;
    if (step?.field === "textarea" && !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    submitStep();
  };

  /* Persist the collected chat settings (drops empty optional answers so saved
     defaults aren't overwritten by blanks). Parent closes the wizard on resolve. */
  const saveSettings = async () => {
    const payload = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v !== "" && v != null)
    );
    await onComplete?.(payload, mode);
  };

  /* Final step. `subscribe` = the user clicked "OK, keep me posted": validate the
     email + terms, send it to our list (failure never blocks finishing), then
     save. "No, thanks" just saves. */
  const finishWizard = async (subscribe) => {
    if (subscribe) {
      const e = email.trim();
      if (!isValidEmail(e)) { setSubError(__("Please enter a valid email.")); return; }
      if (!acceptTerms)     { setSubError(__("Please accept the terms to continue.")); return; }
    }
    setSubError("");
    setFinishing(true);
    try {
      if (subscribe) {
        try { await onSubscribe?.(email.trim()); } catch { /* newsletter failure shouldn't block setup */ }
      }
      await saveSettings();
    } finally {
      setFinishing(false);
    }
  };

  const step = stepIdx >= 0 ? STEPS[mode][stepIdx] : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={__("Setup Wizard")}
    >
      <div className="w-full max-w-md flex flex-col rounded-2xl overflow-hidden shadow-2xl bg-card max-h-[640px] h-[88vh] animate-[mcsPop_.25s_ease-out]">
        {/* Header — Messenger-style gradient bar */}
        <div className="flex items-center gap-3 px-5 py-4 bg-gradient-to-r from-[#0084ff] to-[#0064d1] text-white shrink-0">
          {/* Deliberately white-on-brand: this sits on the blue gradient bar,
              which is the same in both themes. */}
          <span className="flex items-center justify-center w-9 h-9 rounded-full bg-white/15">
            <FaFacebookMessenger className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="m-0 text-sm font-semibold leading-tight">{__("Quick Setup")}</p>
            <p className="m-0 text-[11px] text-white/80 leading-tight">{__("Better Chat Support")}</p>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="ml-auto text-[12px] text-white/85 hover:text-white underline-offset-2 hover:underline bg-transparent border-0 cursor-pointer"
          >
            {__("Skip for now")}
          </button>
        </div>

        {/* Transcript */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 bg-muted/60">
          {log.map((m) =>
            m.from === "bot" ? (
              <div key={m.id} className="flex items-end gap-2 max-w-[85%]">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#0084ff] text-white shrink-0">
                  <FaFacebookMessenger className="w-3 h-3" />
                </span>
                <div className="px-3.5 py-2 rounded-2xl rounded-bl-sm bg-card text-[13px] text-foreground shadow-sm whitespace-pre-wrap">
                  {m.text || "​"}
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex justify-end">
                <div className="px-3.5 py-2 rounded-2xl rounded-br-sm bg-[#0084ff] text-white text-[13px] shadow-sm max-w-[85%] whitespace-pre-wrap">
                  {m.text}
                </div>
              </div>
            )
          )}

          {typing && (
            <div className="flex items-end gap-2">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#0084ff] text-white shrink-0">
                <FaFacebookMessenger className="w-3 h-3" />
              </span>
              <div className="px-3 py-2.5 rounded-2xl rounded-bl-sm bg-card shadow-sm flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Input / actions */}
        <div className="shrink-0 border-t border-border bg-card px-4 py-3">
          {askMode && (
            <div className="space-y-2" role="group" aria-label={__("Where should visitors chat with you?")}>
              {MODES.map((m, i) => (
                <button
                  key={m.key}
                  type="button"
                  autoFocus={i === 0}
                  onClick={() => chooseMode(m)}
                  className="block w-full text-left px-3.5 py-2.5 rounded-lg border border-input bg-card hover:border-[#0084ff] focus:outline-none focus:ring-2 focus:ring-[#0084ff] cursor-pointer transition-colors"
                >
                  <span className="block text-[13px] font-semibold text-foreground">{m.label()}</span>
                  <span className="block text-[12px] text-muted-foreground leading-snug">{m.help()}</span>
                </button>
              ))}
            </div>
          )}

          {inputOpen && step && (
            <div className="space-y-1.5">
              <div className="flex items-end gap-2">
                {step.field === "textarea" ? (
                  <textarea
                    ref={inputRef}
                    rows={2}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={step.placeholder()}
                    className="flex-1 resize-none border !border-input !rounded-lg px-3 py-2 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-[#0084ff] focus:border-transparent"
                  />
                ) : (
                  <input
                    ref={inputRef}
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={step.placeholder()}
                    className="flex-1 min-w-0 border !border-input !rounded-lg px-3 py-2 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-[#0084ff] focus:border-transparent"
                  />
                )}
                <button
                  type="button"
                  onClick={submitStep}
                  title={__("Send")}
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0084ff] text-white hover:bg-[#0065cc] cursor-pointer shrink-0 transition-colors"
                >
                  <FiSend className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between min-h-[16px]">
                {fieldError ? (
                  <span className="text-[11px] text-red-500">{fieldError}</span>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    {step.required ? __("Required") : __("Optional — press Send to skip")}
                  </span>
                )}
                {step.field === "textarea" && (
                  <span className="text-[11px] text-muted-foreground/60">{__("⌘/Ctrl + Enter")}</span>
                )}
              </div>
            </div>
          )}

          {showNewsletter && (
            <div className="space-y-2.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={__("john@example.com")}
                disabled={finishing}
                style={{ marginBottom: 8 }}
                className="w-full border !border-input !rounded-lg px-3 py-2 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-[#0084ff] focus:border-transparent disabled:bg-muted/40"
              />
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  disabled={finishing}
                  style={{ width: 16, height: 16, minWidth: 16, minHeight: 16, margin: 0, padding: 0 }}
                  className="!w-4 !h-4 !min-w-[16px] !min-h-[16px] !m-0 !p-0 rounded accent-[#0084ff] shrink-0 cursor-pointer"
                />
                <span className="text-[12px] text-muted-foreground leading-snug">
                  {__("I accept the")}{" "}
                  <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="text-[#0084ff] underline">
                    {__("terms of use and privacy policy")}
                  </a>
                </span>
              </label>
              {subError && <p className="m-0 text-[11px] text-red-500">{subError}</p>}
              <div className="flex items-center gap-3 pt-0.5">
                <button
                  type="button"
                  onClick={() => finishWizard(true)}
                  disabled={finishing}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#0084ff] text-white text-sm font-semibold hover:bg-[#0065cc] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  {finishing ? __("Saving…") : (<><FiCheck className="w-4 h-4" /> {__("OK, keep me posted")}</>)}
                </button>
                <button
                  type="button"
                  onClick={() => finishWizard(false)}
                  disabled={finishing}
                  className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-60 disabled:cursor-not-allowed bg-transparent border-0 cursor-pointer whitespace-nowrap"
                >
                  {__("No, thanks")}
                </button>
              </div>
            </div>
          )}

          {!inputOpen && !showNewsletter && !askMode && (
            <p className="m-0 text-center text-[11px] text-muted-foreground">{__("…")}</p>
          )}
        </div>
      </div>

      {/* Local keyframes for the pop-in. */}
      <style>{`@keyframes mcsPop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}`}</style>
    </div>,
    document.body
  );
}
