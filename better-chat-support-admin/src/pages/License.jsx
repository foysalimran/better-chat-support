import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, KeyRound, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionHeading } from "@/components/settings/SettingsCards";
import { useToast } from "@/hooks/use-toast";
import { proApi } from "@/lib/chatApi";
import { __ } from "../utils/i18n";

/** Badge text and colours per license status from the store. */
const STATUS = {
  valid: { label: __("Active"), className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  expired: { label: __("Expired"), className: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
  none: { label: __("Not activated"), className: "bg-muted text-muted-foreground" },
};
const statusInfo = (s) => STATUS[s] || { label: __("Not active"), className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" };

/**
 * Better Chat Support Pro license (route #/license, menu "License").
 * Shown only when the Pro add-on is active; it talks to Pro's REST endpoints.
 */
export default function License() {
  const { toast } = useToast();
  const [lic, setLic] = useState(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    proApi("/license")
      .then(setLic)
      .catch((e) => setError(e.message));
  }, []);

  const run = (what, call, done) => {
    setBusy(what);
    setError("");
    call()
      .then((d) => {
        setLic(d);
        done?.(d);
      })
      .catch((e) => {
        if (e.data?.license) setLic(e.data.license);
        setError(e.message);
      })
      .finally(() => setBusy(""));
  };

  const activate = (e) => {
    e.preventDefault();
    if (!key.trim()) return;
    run("activate", () => proApi("/license", { method: "POST", body: { key: key.trim() } }), () => {
      setKey("");
      toast({ title: __("License activated") });
    });
  };
  const deactivate = () =>
    run("deactivate", () => proApi("/license", { method: "DELETE" }), (d) => {
      toast(d.warning ? { title: __("License removed"), description: d.warning } : { title: __("License deactivated on this site") });
    });
  const check = () => run("check", () => proApi("/license/check", { method: "POST" }));

  const active = lic?.status === "valid";
  const hasKey = lic && lic.status !== "none";
  const info = lic ? statusInfo(lic.status) : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 md:p-6">
      <div>
        <h1 className="m-0 text-xl font-semibold text-foreground">{__("License")}</h1>
        <p className="m-0 mt-1 text-sm text-muted-foreground">
          {__("An active license gives you plugin updates and support. Pro features keep working without one.")}
        </p>
      </div>

      <div>
        <SectionHeading title="Better Chat Support Pro" />
        <div className="rounded-lg border border-border bg-card p-5">
          {!lic && !error && (
            <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />{__("Loading…")}</p>
          )}

          {lic && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {active ? <CheckCircle2 className="size-5" /> : <KeyRound className="size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="m-0 flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                    {hasKey ? <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{lic.key}</code> : __("No license key on this site")}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${info.className}`}>{info.label}</span>
                  </p>
                  {hasKey && (
                    <p className="m-0 mt-1 text-xs text-muted-foreground">
                      {lic.expires === "lifetime"
                        ? __("Lifetime license")
                        : lic.expires && `${lic.status === "expired" ? __("Expired on") : __("Valid until")} ${lic.expires}`}
                      {lic.limit !== null && lic.sites !== null && (
                        <>{lic.expires ? " · " : ""}{lic.limit === 0 ? `${lic.sites} ${__("sites, no limit")}` : `${lic.sites} ${__("of")} ${lic.limit} ${__("sites used")}`}</>
                      )}
                    </p>
                  )}
                </div>
              </div>

              {!active && (
                <form onSubmit={activate} className="flex flex-col gap-2 sm:flex-row">
                  <label htmlFor="bcs-license-key" className="sr-only">{__("License key")}</label>
                  <Input
                    id="bcs-license-key"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    placeholder={__("Paste your license key")}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={!key.trim() || !!busy}>
                    {busy === "activate" && <Loader2 className="animate-spin" />}
                    {__("Activate")}
                  </Button>
                </form>
              )}

              {error && (
                <p role="alert" className="m-0 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                {lic.status === "expired" && lic.renewUrl && (
                  <Button asChild size="sm"><a href={lic.renewUrl} target="_blank" rel="noopener noreferrer">{__("Renew license")}<ExternalLink /></a></Button>
                )}
                {hasKey && (
                  <Button size="sm" variant="outline" onClick={check} disabled={!!busy}>
                    {busy === "check" ? <Loader2 className="animate-spin" /> : <RefreshCw />}{__("Check status")}
                  </Button>
                )}
                {hasKey && (
                  <Button size="sm" variant="ghost" onClick={deactivate} disabled={!!busy}>
                    {busy === "deactivate" && <Loader2 className="animate-spin" />}{__("Deactivate on this site")}
                  </Button>
                )}
                <a href={lic.accountUrl} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-sm text-primary hover:underline">
                  {__("Your account and licenses")}<ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          )}

          {!lic && error && (
            <p role="alert" className="m-0 text-sm text-destructive">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
