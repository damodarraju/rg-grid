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
  ScatterChart,
  Scatter,
} from "recharts";
import type { ChartConfig } from "./chartGenerator";

export type ChartRendererProps = {
  config: ChartConfig | null;
  height?: number;
};

const PIE_COLORS = ["#0ea5e9", "#22c55e", "#f97316", "#ef4444", "#8b5cf6", "#14b8a6"];
const SERIES_COLOR = "#2563eb";

type TooltipPayloadItem = {
  name?: string;
  value?: unknown;
  color?: string;
};

type TooltipContentProps = {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: unknown;
};

const formatNumber = (value: unknown): string => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(2);
  }
  return String(value ?? "-");
};

const ChartTooltip: React.FC<TooltipContentProps> = ({
  active,
  payload,
  label,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0];

  return (
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="font-semibold text-slate-700">{String(label ?? "")}</div>
      <div className="mt-1 text-slate-600">
        <span
          className="mr-2 inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: point.color ?? SERIES_COLOR }}
        />
        {(point.name ?? "Value").toString()}: {formatNumber(point.value)}
      </div>
    </div>
  );
};

const commonXAxisProps = {
  tick: { fill: "#475569", fontSize: 12 },
  axisLine: { stroke: "#cbd5e1" },
  tickLine: { stroke: "#cbd5e1" },
};

const commonYAxisProps = {
  tick: { fill: "#475569", fontSize: 12 },
  axisLine: { stroke: "#cbd5e1" },
  tickLine: { stroke: "#cbd5e1" },
  tickFormatter: formatNumber,
};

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
        <ResponsiveContainer width="100%" height="100%">
          {config.type === "bar" ? (
            <BarChart data={config.data} margin={{ top: 8, right: 20, left: 0, bottom: 8 }}>
              <defs>
                <linearGradient id="rgBarFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.95} />
                  <stop offset="95%" stopColor="#60a5fa" stopOpacity={0.8} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey={config.xKey} {...commonXAxisProps} />
              <YAxis {...commonYAxisProps} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey={config.yKey} fill="url(#rgBarFill)" radius={[8, 8, 0, 0]} maxBarSize={44} />
            </BarChart>
          ) : null}

          {config.type === "line" || config.type === "graph" ? (
            <LineChart data={config.data} margin={{ top: 8, right: 20, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey={config.xKey} {...commonXAxisProps} />
              <YAxis {...commonYAxisProps} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey={config.yKey}
                stroke="#16a34a"
                strokeWidth={3}
                dot={{ r: 3, strokeWidth: 1, fill: "#fff" }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          ) : null}

          {config.type === "area" ? (
            <AreaChart data={config.data} margin={{ top: 8, right: 20, left: 0, bottom: 8 }}>
              <defs>
                <linearGradient id="rgAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#fdba74" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey={config.xKey} {...commonXAxisProps} />
              <YAxis {...commonYAxisProps} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey={config.yKey}
                stroke="#f97316"
                strokeWidth={2.5}
                fill="url(#rgAreaFill)"
                fillOpacity={1}
              />
            </AreaChart>
          ) : null}

          {config.type === "pie" ? (
            <PieChart data={config.data}>
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Pie
                data={config.data}
                dataKey={config.yKey}
                nameKey={config.xKey}
                cx="50%"
                cy="50%"
                innerRadius="45%"
                outerRadius="80%"
                paddingAngle={2}
                label={({ name, value }) => `${String(name)}: ${formatNumber(value)}`}
              >
                {config.data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          ) : null}

          {config.type === "scatter" ? (
            <ScatterChart margin={{ top: 8, right: 20, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey={config.xKey} type="category" name={config.xKey} {...commonXAxisProps} />
              <YAxis dataKey={config.yKey} type="number" name={config.yKey} {...commonYAxisProps} />
              <Tooltip cursor={{ strokeDasharray: "4 4" }} content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Scatter data={config.data} dataKey={config.yKey} fill="#0ea5e9" />
            </ScatterChart>
          ) : null}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default ChartRenderer;
