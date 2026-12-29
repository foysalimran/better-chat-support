import { FiLock } from "react-icons/fi";
import { __ } from "../utils/i18n";

const FLAG_BASE = "https://flagcdn.com/16x12";

/* Analytics is a Pro feature. The Free build injects isPro=false so the Traffic
   Breakdown tables render as a locked upsell; Pro injects isPro=true and shows
   the real data. demoUrl powers the "Upgrade to Pro" link. */
const { demoUrl = "", isPro = false } = window.mcsAdmin || {};
const demo = (hash = "") => (demoUrl ? `${demoUrl}${hash}` : "#");

function FlagImg({ code }) {
  if (!code || code.length !== 2) return null;
  const lower = code.toLowerCase();
  return (
    <img
      src={`${FLAG_BASE}/${lower}.png`}
      srcSet={`${FLAG_BASE}/${lower}.png 1x, https://flagcdn.com/32x24/${lower}.png 2x`}
      width="16"
      height="12"
      alt={code}
      className="inline-block rounded-sm flex-shrink-0"
      onError={e => { e.target.style.display = "none"; }}
    />
  );
}

/* Locked Pro overlay: faint placeholder rows behind a centered lock + upsell. */
function LockedBody() {
  return (
    <div className="relative">
      {/* Faint placeholder rows so the card keeps its shape behind the lock. */}
      <div className="divide-y divide-border select-none pointer-events-none blur-[2px] opacity-40" aria-hidden="true">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="grid grid-cols-3 gap-2 px-5 py-2.5">
            <div className="col-span-1 h-4 bg-muted rounded" style={{ width: `${55 + (i % 3) * 12}%` }} />
            <div className="h-4 bg-muted rounded justify-self-end w-10" />
            <div className="h-4 bg-muted rounded justify-self-end w-10" />
          </div>
        ))}
      </div>
      {/* Centered lock + "Pro Feature" + Upgrade button. */}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/60">
        <FiLock className="w-7 h-7 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm font-semibold text-muted-foreground">{__("Pro Feature")}</span>
        <a
          href={demo("#pricing")}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90 hover:text-primary-foreground"
        >
          {__("Upgrade to Pro")} <span aria-hidden="true">→</span>
        </a>
      </div>
    </div>
  );
}

function TableCard({ title, rows, colLabel, loading, showFlag = false, locked = false }) {
  return (
    <div className="bg-card rounded-xl border border-border flex flex-col overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground m-0">{title}</h3>
      </div>

      <div className="flex-1 overflow-hidden">
        {/* Header row */}
        <div className="grid grid-cols-3 gap-2 px-5 py-4 bg-muted/40 border-b border-border">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide col-span-1">
            {colLabel}
          </span>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide text-right">{__("Views")}</span>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide text-right">{__("Conversion")}</span>
        </div>

        {locked ? (
          <LockedBody />
        ) : loading ? (
          <div className="px-5 py-6 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-4 bg-muted rounded animate-pulse" style={{ width: `${70 + (i % 3) * 10}%` }} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-muted-foreground">{__("No data")}</div>
        ) : (
          <div className="divide-y divide-border">
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-3 gap-2 px-5 py-2.5 hover:bg-muted/40 transition-colors">
                <div className="col-span-1 flex items-center gap-2 min-w-0">
                  {showFlag && <FlagImg code={row.label} />}
                  <span className="text-sm text-foreground truncate" title={row.label}>
                    {row.label || "—"}
                  </span>
                </div>
                <span className="text-sm font-semibold text-foreground text-right">
                  {row.views.toLocaleString()}
                </span>
                <span className="text-sm font-semibold text-foreground text-right">
                  {row.conversions.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TablesSection({ tableData, loading }) {
  /* In the Free version analytics is locked behind Pro. */
  const locked = !isPro;
  const countries = tableData?.countries || [];
  const pages     = tableData?.pages     || [];
  const browsers  = tableData?.browsers  || [];

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-sm font-semibold text-foreground m-0">{__("Traffic Breakdown")}</h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <TableCard title={__("Countries")} rows={countries} colLabel={__("Country")}  loading={loading} showFlag locked={locked} />
        <TableCard title={__("Pages")}     rows={pages}     colLabel={__("Page URL")} loading={loading} locked={locked} />
        <TableCard title={__("Browsers")}  rows={browsers}  colLabel={__("Browser")}  loading={loading} locked={locked} />
      </div>
    </div>
  );
}
