import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import type { ChartConfig } from "./chartGenerator";

export type ChartRendererProps = {
  config: ChartConfig | null;
  height?: number;
};

const PIE_COLORS = ["#0ea5e9", "#22c55e", "#f97316", "#ef4444", "#8b5cf6", "#14b8a6"];

export const ChartRenderer: React.FC<ChartRendererProps> = ({
  config,
  height = 320,
}) => {
  if (!config || config.data.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        No chart data available for the current query.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 text-sm font-semibold text-slate-700">{config.title}</div>
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer>
          {config.type === "bar" ? (
            <BarChart data={config.data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={config.xKey} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey={config.yKey} fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          ) : null}

          {config.type === "line" ? (
            <LineChart data={config.data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={config.xKey} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey={config.yKey} stroke="#16a34a" strokeWidth={2} />
            </LineChart>
          ) : null}

          {config.type === "area" ? (
            <AreaChart data={config.data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={config.xKey} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Area
                type="monotone"
                dataKey={config.yKey}
                stroke="#f97316"
                fill="#fdba74"
                fillOpacity={0.5}
              />
            </AreaChart>
          ) : null}

          {config.type === "pie" ? (
            <PieChart>
              <Tooltip />
              <Legend />
              <Pie
                data={config.data}
                dataKey={config.yKey}
                nameKey={config.xKey}
                cx="50%"
                cy="50%"
                outerRadius={120}
                label
              >
                {config.data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          ) : null}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default ChartRenderer;
