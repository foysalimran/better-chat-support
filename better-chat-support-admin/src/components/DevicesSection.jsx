import { Chart as ChartJS, ArcElement, Tooltip } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { FiMonitor, FiSmartphone, FiGrid } from "react-icons/fi";
import { __ } from "../utils/i18n";

ChartJS.register(ArcElement, Tooltip);

const DEVICE_CONFIG = {
  desktop: { label: "Desktop", icon: <FiMonitor size={22} strokeWidth={1.8} />,    iconColor: "text-blue-500",   colors: ["#93c5fd", "#3b82f6", "#1e3a8a"] },
  mobile:  { label: "Mobile",  icon: <FiSmartphone size={20} strokeWidth={1.8} />, iconColor: "text-green-500",  colors: ["#86efac", "#22c55e", "#14532d"] },
  other:   { label: "Others",  icon: <FiGrid size={20} strokeWidth={1.8} />,       iconColor: "text-purple-500", colors: ["#c4b5fd", "#8b5cf6", "#4c1d95"] },
};

const STAT_ROWS = [
  { key: "views",       label: "View",       dotIdx: 0 },
  { key: "conversions", label: "Conversion", dotIdx: 1 },
  { key: "visitors",    label: "Visitors",   dotIdx: 2 },
];

function DeviceCard({ deviceKey, stats, loading }) {
  const cfg = DEVICE_CONFIG[deviceKey];
  const values = [stats.views, stats.conversions, stats.visitors];
  const total  = values.reduce((a, b) => a + b, 0);

  const donutData = {
    datasets: [{
      data: total > 0 ? values : [1],
      // Empty-state ring: alpha-based so it reads on the dark card too
      // (an opaque gray-200 ring glowed against it).
      backgroundColor: total > 0 ? cfg.colors : ["rgba(148,163,184,0.25)"],
      borderWidth: 0,
      hoverOffset: 2,
    }],
  };

  const donutOptions = {
    cutout: "68%",
    plugins: { legend: { display: false }, tooltip: { enabled: total > 0 } },
    animation: { duration: 600 },
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5 flex flex-col items-center">
      <div className="relative mb-4" style={{ width: 110, height: 110 }}>
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-border border-t-muted-foreground rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <Doughnut data={donutData} options={donutOptions} />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
              <span className={cfg.iconColor}>{cfg.icon}</span>
              <span className="text-xs font-semibold text-foreground">{__(cfg.label)}</span>
            </div>
          </>
        )}
      </div>

      <div className="w-full space-y-2">
        {STAT_ROWS.map((row) => (
          <div key={row.key} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                style={{ background: cfg.colors[row.dotIdx] }} />
              {__(row.label)}
            </span>
            <span className="font-semibold text-foreground">
              {loading ? "—" : stats[row.key].toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DevicesSection({ deviceData, loading }) {
  const empty = { views: 0, conversions: 0, visitors: 0 };
  const data  = deviceData || { desktop: empty, mobile: empty, other: empty };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-sm font-semibold text-foreground m-0">{__("Devices")}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {["desktop", "mobile", "other"].map((d) => (
          <DeviceCard key={d} deviceKey={d} stats={data[d] || empty} loading={loading} />
        ))}
      </div>
    </div>
  );
}
