import { useEffect, useState, useCallback, useRef } from "react";
import { FiUsers, FiEye, FiPhone, FiPercent, FiHelpCircle, FiRotateCw, FiMessageCircle, FiCheckCircle, FiThumbsUp } from "react-icons/fi";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TrendlineChart from "../components/TrendlineChart.jsx";
import DevicesSection from "../components/DevicesSection.jsx";
import TablesSection from "../components/TablesSection.jsx";
import SelectField from "../components/fields/SelectField";
import { withQuery } from "@/lib/restUrl";
import { __ } from "../utils/i18n";

const PERIOD_KEYS = [
  { value: "this_week",  label: "This Week"   },
  { value: "last_week",  label: "Last Week"   },
  { value: "this_month", label: "This Month"  },
  { value: "last_month", label: "Last Month"  },
  { value: "this_year",  label: "This Year"   },
  { value: "last_year",  label: "Last Year"   },
  { value: "custom",     label: "Custom Date" },
];

/* ─── Stat Card ─────────────────────────────────────────── */
/* One accent per metric, applied as a tinted icon tile rather than a coloured
   left border — the stat card Chat Help and Domain For Sale use, so the
   dashboards read as one product family. Conversion keeps Messenger blue, the
   same colour as its series in the trend chart. The hex is used directly (not
   a Tailwind class) because the tile's background is that colour at 10%. */
const CARD_COLORS = {
  Visitor: "#6366f1",
  Views: "#a855f7",
  Conversion: "#0084ff",
  "Conversion Rate": "#06b6d4",
  Chats: "#0ea5e9",
  Resolved: "#10b981",
  Satisfaction: "#f59e0b",
};

function StatCard({ colorKey, label, value, icon, loading }) {
  const color = CARD_COLORS[colorKey] || "var(--muted-foreground)";
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex items-center justify-between gap-3 px-6 py-5">
        <div className="min-w-0 flex-1">
          <p className="m-0 mb-1.5 text-[13px] font-medium text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="h-8 w-16" />
          ) : (
            <p className="m-0 truncate text-3xl font-bold text-foreground">{value}</p>
          )}
        </div>
        <span
          className="flex size-12 shrink-0 items-center justify-center rounded-md"
          style={{ backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)`, color }}
        >
          {icon}
        </span>
      </CardContent>
    </Card>
  );
}

/* ─── Filter Select ─────────────────────────────────────── */
/* Uses the shared SelectField so the period picker behaves like every other
   select in the admin — the panel keeps scrolling while it is open, and the
   list flips above/below to fit. */
function FilterSelect({ value, onChange, options }) {
  return (
    <SelectField
      value={value}
      onChange={onChange}
      options={options}
      triggerClassName="h-10 min-w-[180px] bg-card"
    />
  );
}

/* ─── Dashboard ─────────────────────────────────────────── */
/* Shortest gap between automatic refreshes when the tab regains focus. */
const REFRESH_MIN_MS = 60 * 1000;

const defaultStats = {
  visitors: 0,
  views: 0,
  conversions: 0,
  conversion_rate: "0.00",
};

function Dashboard() {
  const { restUrl, nonce } = window.mcsDashboard || {};

  const [stats, setStats] = useState(defaultStats);
  const [chartData, setChartData] = useState(null);
  const [deviceData, setDeviceData] = useState(null);
  const [period, setPeriod] = useState("this_week");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(true);
  const [deviceLoading, setDeviceLoading] = useState(true);
  const [tableData, setTableData] = useState(null);
  const [tableLoading, setTableLoading] = useState(true);
  const [chats, setChats] = useState(null);
  const [meta, setMeta] = useState(null);
  const lastFetch = useRef(0);

  const buildParams = useCallback(() => {
    const params = new URLSearchParams({ period });
    if (period === "custom" && customFrom && customTo) {
      params.set("date_from", customFrom);
      params.set("date_to", customTo);
    }
    return params;
  }, [period, customFrom, customTo]);

  /* A failed request used to leave the cards silently at zero, which reads
     as "no traffic" rather than "couldn't load". */
  const [loadError, setLoadError] = useState(false);

  /* `silent` refreshes in place (no skeletons) — used when the tab regains
     focus, so returning from the site shows the new numbers without a flash. */
  const fetchAll = useCallback(async ({ silent = false } = {}) => {
    if (!restUrl) return;
    const params = buildParams();
    const headers = { "X-WP-Nonce": nonce };
    const opts = { headers, credentials: "same-origin" };

    if (!silent) {
      setLoading(true);
      setChartLoading(true);
      setDeviceLoading(true);
      setTableLoading(true);
    }

    lastFetch.current = Date.now();

    // One request for all four sections. The server reads daily summaries
    // and caches the result, so this is cheap.
    // `withQuery`, not `?${params}`: on plain permalinks restUrl already holds
    // a `?` (index.php?rest_route=…), and a second one made every request 404.
    let data = null;
    try {
      const res = await fetch(withQuery(`${restUrl}/analytics/dashboard`, params), opts);
      if (res.ok) data = await res.json();
    } catch {
      data = null;
    }

    setLoadError(!data);
    if (data) {
      setStats(data.summary);
      setChartData(data.chart);
      setDeviceData(data.devices);
      setTableData(data.tables);
      setChats(data.chats || null);
      setMeta(data.meta || null);
    }
    setLoading(false);
    setChartLoading(false);
    setDeviceLoading(false);
    setTableLoading(false);
  }, [restUrl, nonce, buildParams]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  /* Refresh quietly when the tab regains focus, at most once a minute.
     A reload always fetches; the server adds any new visits from today. */
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetch.current >= REFRESH_MIN_MS) {
        fetchAll({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [fetchAll]);

  const PERIODS = PERIOD_KEYS.map((p) => ({ value: p.value, label: __(p.label) }));

  const cards = [
    {
      colorKey: "Visitor",
      label: __("Visitor"),
      value: Number(stats.visitors).toLocaleString(),
      icon: <FiUsers size={24} strokeWidth={1.5} />,
    },
    {
      colorKey: "Views",
      label: __("Views"),
      value: Number(stats.views).toLocaleString(),
      icon: <FiEye size={24} strokeWidth={1.5} />,
    },
    {
      colorKey: "Conversion",
      label: __("Conversion"),
      value: Number(stats.conversions).toLocaleString(),
      icon: <FiPhone size={24} strokeWidth={1.5} />,
    },
    {
      colorKey: "Conversion Rate",
      label: __("Conversion Rate"),
      value: `${stats.conversion_rate}%`,
      icon: <FiPercent size={24} strokeWidth={1.5} />,
    },
  ];

  /* Page-level action, rendered in the page's own title row (each page owns
     its actions; the app header carries brand + navigation only). */
  const supportButton = (
    <Button asChild variant="outline" className="h-10 bg-card no-underline">
      <a href="https://themeatelier.net/create-support-ticket/" target="_blank" rel="noreferrer">
        <FiHelpCircle strokeWidth={2} />
        {__("Support")}
      </a>
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-[1350px] space-y-6 px-4 pt-4 pb-14 sm:px-6 sm:pt-6 min-[1920px]:max-w-[1600px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="m-0 p-0 text-lg font-semibold text-foreground">
            {__("Analytics")}
          </h2>
          {loading && (
            <span className="text-muted-foreground">
              <FiRotateCw size={16} strokeWidth={2} className="animate-spin" />
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            value={period}
            onChange={setPeriod}
            options={PERIODS.map((p) => [p.value, p.label])}
          />
          {period === "custom" && (
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                {__("From")}
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-10 w-auto bg-card"
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                {__("To")}
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-10 w-auto bg-card"
                />
              </label>
            </div>
          )}
          {supportButton}
        </div>
      </div>

      {loadError && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {__("Some analytics data could not be loaded. Please reload the page and try again.")}
        </div>
      )}

      {meta?.preparing && (
        <div className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          {__("Your earlier analytics are being prepared in the background. Older dates will fill in over the next few minutes.")}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <StatCard key={card.label} {...card} loading={loading} />
        ))}
      </div>

      {chats && (
        <section aria-label={__("Live chat")} className="flex flex-col gap-3">
          <h2 className="m-0 text-base font-semibold text-foreground">{__("Live chat")}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard colorKey="Chats" label={__("Chats")} value={Number(chats.started).toLocaleString()} icon={<FiMessageCircle size={24} strokeWidth={1.5} />} loading={loading} />
            <StatCard colorKey="Resolved" label={__("Resolved")} value={Number(chats.resolved).toLocaleString()} icon={<FiCheckCircle size={24} strokeWidth={1.5} />} loading={loading} />
            <StatCard
              colorKey="Satisfaction"
              label={chats.rated ? `${__("Satisfaction")} (${chats.rated} ${chats.rated === 1 ? __("rating") : __("ratings")})` : __("Satisfaction")}
              value={chats.satisfaction === null ? "–" : `${chats.satisfaction}%`}
              icon={<FiThumbsUp size={24} strokeWidth={1.5} />}
              loading={loading}
            />
          </div>
        </section>
      )}

      <TrendlineChart chartData={chartData} loading={chartLoading} />

      <DevicesSection deviceData={deviceData} loading={deviceLoading} />

      <TablesSection tableData={tableData} loading={tableLoading} />

      <p className="m-0 text-xs text-muted-foreground">
        {meta?.last_updated
          ? `${__("Last updated")} ${new Date(meta.last_updated * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
          : __("Analytics are being prepared.")}
      </p>
    </div>
  );
}

export default Dashboard;
