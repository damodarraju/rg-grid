import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridCommand } from "../grid/gridCommands";
import type { GridRow } from "../grid/rowModel";

export type ChartType = "bar" | "line" | "pie" | "area";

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

const parseMetric = (metric: string | undefined): MetricDefinition | null => {
  if (!metric) return null;
  const match = metric.trim().toLowerCase().match(/^(sum|avg|count)\(([^)]+)\)$/i);
  if (!match) return null;
  return {
    fn: match[1] as MetricDefinition["fn"],
    column: match[2].trim(),
  };
};

const aggregateByGroup = (
  rows: GridRow[],
  groupBy: string,
  metric: MetricDefinition,
): GridRow[] => {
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
      [metric.column]: value,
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

export const generateChartConfig = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  input: ChartGenerationInput,
): ChartConfig | null => {
  if (rows.length === 0) return null;

  const groupBy = input.groupBy ?? findFirstColumnByType(schema, "string");
  const metric = parseMetric(input.metric ?? undefined);

  if (!groupBy) return null;

  const resolvedMetric: MetricDefinition =
    metric ?? {
      fn: "count",
      column: "count",
    };

  const data = aggregateByGroup(rows, groupBy, resolvedMetric);
  const chartType = input.chart ?? "bar";
  const yKey = resolvedMetric.column;

  return {
    type: chartType,
    title: `${resolvedMetric.fn.toUpperCase()}(${yKey}) by ${groupBy}`,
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
