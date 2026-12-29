import { useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

const GRID_COLOR = "rgba(148,163,184,0.18)";

const METRICS = [
  { key: "all",         label: "All" },
  { key: "visitors",    label: "Visitor" },
  { key: "views",       label: "Views" },
  { key: "conversions", label: "Conversion" },
];

const COLORS = {
  visitors:    { border: "#6366f1", bg: "rgba(99,102,241,0.08)"   },
  views:       { border: "#8b5cf6", bg: "rgba(139,92,246,0.08)"   },
  conversions: { border: "#0084ff", bg: "rgba(0,132,255,0.08)"    },
};

const DOT_COLORS = {
  visitors:    "bg-indigo-500",
  views:       "bg-purple-500",
  conversions: "bg-[#0084ff]",
};

export default function TrendlineChart({ chartData, loading }) {
  const [active, setActive] = useState("all");

  const keys = active === "all"
    ? ["visitors", "views", "conversions"]
    : [active];

  const datasets = keys.map((k) => ({
    label: METRICS.find((m) => m.key === k)?.label || k,
    data: chartData?.datasets?.[k] || [],
    borderColor: COLORS[k].border,
    backgroundColor: COLORS[k].bg,
    fill: true,
    tension: 0.4,
    pointRadius: 4,
    pointHoverRadius: 6,
    pointBackgroundColor: COLORS[k].border,
    borderWidth: 2,
  }));

  const data = { labels: chartData?.labels || [], datasets };


  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#1e293b",
        titleColor: "#94a3b8",
        bodyColor: "#f1f5f9",
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        // Alpha-based neutral rather than an opaque light grey: Chart.js can't
        // read CSS variables, and `rgba(0,0,0,.04)` was invisible on the dark
        // card. Slate at low alpha reads correctly on both themes, as does the
        // slate-400 tick colour.
        grid: { color: GRID_COLOR },
        ticks: { color: "#94a3b8", font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: GRID_COLOR },
        ticks: { color: "#94a3b8", font: { size: 11 }, precision: 0 },
      },
    },
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h3 className="text-sm font-semibold text-foreground m-0">Performance Trendline</h3>
        <div className="flex items-center flex-wrap gap-3">
          {keys.map((k) => (
            <span key={k} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={`inline-block w-2.5 h-2.5 rounded-full ${DOT_COLORS[k]}`} />
              {METRICS.find((m) => m.key === k)?.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {METRICS.map((m) => (
          <button key={m.key} onClick={() => setActive(m.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${
              active === m.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:border-ring hover:text-foreground"
            }`}>
            {m.label}
          </button>
        ))}
      </div>

      <div className="relative" style={{ height: 220 }}>
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-border border-t-foreground rounded-full animate-spin" />
          </div>
        ) : chartData?.labels?.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            No data for selected period
          </div>
        ) : (
          <Line data={data} options={options} />
        )}
      </div>
    </div>
  );
}
