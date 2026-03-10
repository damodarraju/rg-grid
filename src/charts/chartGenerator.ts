import {
  resolveSchemaColumn,
  type GridSchemaColumn,
} from "../grid/columnManager";
import type { GridCommand } from "../grid/gridCommands";
import type { GridRow } from "../grid/rowModel";

export type ChartType = "bar" | "line" | "pie" | "area" | "scatter" | "graph";

export type ChartConfig = {
  type: ChartType;
  title: string;
  data: GridRow[];
  xKey: string;
  yKey: string;
};

export type ChartGenerationInput = {
  chart?: ChartType;
  groupBy?: string;
  metric?: string;
};

type MetricDefinition = {
  fn: "sum" | "avg" | "count";
  column: string;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const parseMetric = (
  metric: string | undefined,
  schema: GridSchemaColumn[],
): MetricDefinition | null => {
  if (!metric) return null;
  const expression = metric.trim().toLowerCase();
  const match = expression.match(/^(sum|avg|count)\(([^)]+)\)$/i);
  if (match) {
    const resolved = resolveSchemaColumn(match[2].trim(), schema);
    if (!resolved) return null;
    return {
      fn: match[1] as MetricDefinition["fn"],
      column: resolved,
    };
  }

  // Fallback: treat plain metric column names as SUM(column).
  const plainColumn = resolveSchemaColumn(metric.trim(), schema);
  if (!plainColumn) return null;
  return {
    fn: "sum",
    column: plainColumn,
  };
};

const aggregateByGroup = (
  rows: GridRow[],
  groupBy: string,
  metric: MetricDefinition,
  metricKeyOverride?: string,
): GridRow[] => {
  const metricKey = metricKeyOverride ?? metric.column;
  const map = new Map<string, { sum: number; count: number }>();

  rows.forEach((row) => {
    const key = String(row[groupBy] ?? "(empty)");
    const bucket = map.get(key) ?? { sum: 0, count: 0 };
    const value = toNumber(row[metric.column]);

    if (metric.fn === "count") {
      bucket.count += 1;
    } else if (value !== null) {
      bucket.sum += value;
      bucket.count += 1;
    }

    map.set(key, bucket);
  });

  return Array.from(map.entries()).map(([key, bucket]) => {
    const value =
      metric.fn === "sum"
        ? bucket.sum
        : metric.fn === "avg"
          ? bucket.count > 0
            ? bucket.sum / bucket.count
            : 0
          : bucket.count;

    return {
      [groupBy]: key,
      [metricKey]: value,
    };
  });
};

const findFirstColumnByType = (
  schema: GridSchemaColumn[],
  type: GridSchemaColumn["type"],
): string | null => {
  const found = schema.find((column) => column.type === type);
  return found ? found.name : null;
};

const normalizeChartType = (chart: ChartType | undefined): ChartType => {
  if (!chart) return "bar";
  if (chart === "graph") return "line";
  return chart;
};

const quarterRank = (value: unknown): number | null => {
  if (typeof value !== "string") return null;
  const match = value.trim().toUpperCase().match(/^Q([1-4])$/);
  if (!match) return null;
  return Number(match[1]);
};

const yearRank = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  if (!/^\d{4}$/.test(value.trim())) return null;
  return Number(value.trim());
};

const sortChartData = (
  data: GridRow[],
  xKey: string,
  yKey: string,
  chartType: ChartType,
): GridRow[] => {
  const quarters = data.map((row) => quarterRank(row[xKey]));
  if (quarters.every((value) => value !== null)) {
    return [...data].sort(
      (left, right) => (quarterRank(left[xKey]) ?? 0) - (quarterRank(right[xKey]) ?? 0),
    );
  }

  const years = data.map((row) => yearRank(row[xKey]));
  if (years.every((value) => value !== null)) {
    return [...data].sort(
      (left, right) => (yearRank(left[xKey]) ?? 0) - (yearRank(right[xKey]) ?? 0),
    );
  }

  if (chartType === "bar" || chartType === "pie") {
    return [...data].sort(
      (left, right) => (toNumber(right[yKey]) ?? 0) - (toNumber(left[yKey]) ?? 0),
    );
  }

  return data;
};

const compactPieData = (
  data: GridRow[],
  xKey: string,
  yKey: string,
  maxSlices = 8,
): GridRow[] => {
  if (data.length <= maxSlices) return data;

  const sorted = [...data].sort(
    (left, right) => (toNumber(right[yKey]) ?? 0) - (toNumber(left[yKey]) ?? 0),
  );
  const keep = sorted.slice(0, maxSlices - 1);
  const overflow = sorted.slice(maxSlices - 1);
  const overflowValue = overflow.reduce((sum, row) => sum + (toNumber(row[yKey]) ?? 0), 0);

  if (overflowValue <= 0) {
    return keep;
  }

  return [
    ...keep,
    {
      [xKey]: "Other",
      [yKey]: overflowValue,
    },
  ];
};

export const generateChartConfig = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  input: ChartGenerationInput,
): ChartConfig | null => {
  if (rows.length === 0) return null;

  const requestedGroupBy = input.groupBy
    ? resolveSchemaColumn(input.groupBy, schema)
    : null;
  if (input.groupBy && !requestedGroupBy) {
    return null;
  }

  const groupBy =
    requestedGroupBy ??
    findFirstColumnByType(schema, "string") ??
    findFirstColumnByType(schema, "date") ??
    schema[0]?.name;
  const metric = parseMetric(input.metric ?? undefined, schema);
  if (input.metric && !metric) return null;

  if (!groupBy) return null;

  const resolvedMetric: MetricDefinition =
    metric ?? {
      fn: "count",
      column: "count",
    };

  const metricKey =
    resolvedMetric.column === groupBy
      ? resolvedMetric.fn === "count"
        ? "count"
        : `${resolvedMetric.fn}_${resolvedMetric.column}`
      : resolvedMetric.column;

  const chartType = normalizeChartType(input.chart);
  const yKey = metricKey;
  const aggregated = aggregateByGroup(rows, groupBy, resolvedMetric, metricKey);
  const sorted = sortChartData(aggregated, groupBy, yKey, chartType);
  const data = chartType === "pie" ? compactPieData(sorted, groupBy, yKey) : sorted;

  return {
    type: chartType,
    title: `${resolvedMetric.fn.toUpperCase()}(${resolvedMetric.column}) by ${groupBy}`,
    data,
    xKey: groupBy,
    yKey,
  };
};

export const generateChartFromCommands = (
  rows: GridRow[],
  commands: GridCommand[],
  schema: GridSchemaColumn[],
  preferredType: ChartType = "bar",
): ChartConfig | null => {
  const groupBy = commands
    .filter((command): command is Extract<GridCommand, { type: "group" }> =>
      command.type === "group",
    )
    .at(-1)?.column;

  const aggregate = commands
    .filter((command): command is Extract<GridCommand, { type: "aggregate" }> =>
      command.type === "aggregate",
    )
    .at(-1);

  const metric = aggregate ? `${aggregate.fn}(${aggregate.column})` : undefined;

  return generateChartConfig(rows, schema, {
    chart: preferredType,
    groupBy,
    metric,
  });
};
