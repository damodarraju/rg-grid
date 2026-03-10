import type { GridSchemaColumn } from "../grid/columnManager";

export type SupportedChartType = "bar" | "line" | "pie" | "area";

export type ParsedAggregate = {
  fn: "sum" | "avg" | "count";
  column: string;
};

export type ValidatedAIResponse = {
  filters: Array<{ column: string; operator: string; value: unknown }>;
  groupBy: string | null;
  aggregate: ParsedAggregate | null;
  sort: { column: string; direction: "asc" | "desc" } | null;
  limit: number | null;
  chart: SupportedChartType | null;
  insightHint: string | null;
  errors: string[];
};

const SUPPORTED_CHARTS = new Set<SupportedChartType>([
  "bar",
  "line",
  "pie",
  "area",
]);

const unwrapCodeBlock = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  const firstBreak = trimmed.indexOf("\n");
  if (firstBreak < 0) return trimmed;
  const body = trimmed.slice(firstBreak + 1);
  const fenceEnd = body.lastIndexOf("```");
  return (fenceEnd >= 0 ? body.slice(0, fenceEnd) : body).trim();
};

const parseJson = (raw: string): unknown => {
  const cleaned = unwrapCodeBlock(raw);
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end <= start) {
      throw new Error("AI response did not contain JSON object.");
    }
    return JSON.parse(cleaned.slice(start, end + 1));
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const normalizeSchema = (schema: GridSchemaColumn[]): Map<string, string> => {
  const map = new Map<string, string>();
  schema.forEach((column) => {
    map.set(column.name.trim().toLowerCase(), column.name);
  });
  return map;
};

const resolveSchemaColumn = (
  rawColumn: unknown,
  columns: Map<string, string>,
): string | null => {
  if (typeof rawColumn !== "string") return null;
  const normalized = rawColumn.trim().toLowerCase();
  if (!normalized) return null;
  return columns.get(normalized) ?? null;
};

const parseAggregate = (
  rawAggregate: unknown,
  columns: Map<string, string>,
): ParsedAggregate | null => {
  if (typeof rawAggregate !== "string") return null;
  const match = rawAggregate
    .trim()
    .toLowerCase()
    .match(/^(sum|avg|count)\(([^)]+)\)$/i);
  if (!match) return null;

  const fn = match[1].toLowerCase() as ParsedAggregate["fn"];
  const column = resolveSchemaColumn(match[2].trim(), columns);
  if (!column) return null;

  return { fn, column };
};

export const validateAIResponse = (
  raw: unknown,
  schema: GridSchemaColumn[],
): ValidatedAIResponse => {
  const columns = normalizeSchema(schema);
  const errors: string[] = [];

  const parsed = (() => {
    if (typeof raw === "string") {
      try {
        return parseJson(raw);
      } catch (error) {
        errors.push(error instanceof Error ? error.message : "Invalid AI response payload.");
        return {};
      }
    }
    return raw;
  })();

  const payload = isRecord(parsed) ? parsed : {};

  const filters: Array<{ column: string; operator: string; value: unknown }> = [];
  const rawFilters = payload.filters;
  if (Array.isArray(rawFilters)) {
    rawFilters.forEach((entry) => {
      if (!isRecord(entry)) return;
      const column = resolveSchemaColumn(entry.column, columns);
      if (!column) {
        errors.push(`AI response referenced unknown filter column: ${String(entry.column)}`);
        return;
      }
      const operator =
        typeof entry.operator === "string" ? entry.operator.trim().toLowerCase() : "equals";
      filters.push({
        column,
        operator,
        value: entry.value,
      });
    });
  }

  const groupBy = resolveSchemaColumn(payload.groupBy, columns);
  if (payload.groupBy && !groupBy) {
    errors.push(`AI response referenced unknown groupBy column: ${String(payload.groupBy)}`);
  }

  const aggregate = parseAggregate(payload.aggregate, columns);
  if (payload.aggregate && !aggregate) {
    errors.push(`Invalid aggregate expression: ${String(payload.aggregate)}`);
  }

  let sort: ValidatedAIResponse["sort"] = null;
  if (isRecord(payload.sort)) {
    const column = resolveSchemaColumn(payload.sort.column, columns);
    const directionRaw =
      typeof payload.sort.direction === "string" ? payload.sort.direction.toLowerCase() : "asc";
    const direction =
      directionRaw === "desc" || directionRaw === "asc" ? directionRaw : null;

    if (!column || !direction) {
      errors.push("Invalid sort object in AI response.");
    } else {
      sort = { column, direction };
    }
  }

  let limit: number | null = null;
  if (typeof payload.limit === "number" && Number.isFinite(payload.limit)) {
    limit = Math.max(1, Math.floor(payload.limit));
  }

  let chart: SupportedChartType | null = null;
  if (typeof payload.chart === "string") {
    const normalizedChart = payload.chart.trim().toLowerCase() as SupportedChartType;
    if (SUPPORTED_CHARTS.has(normalizedChart)) {
      chart = normalizedChart;
    } else {
      errors.push(`Unsupported chart type: ${payload.chart}`);
    }
  }

  const insightHint =
    typeof payload.insightHint === "string" && payload.insightHint.trim().length > 0
      ? payload.insightHint.trim()
      : null;

  return {
    filters,
    groupBy,
    aggregate,
    sort,
    limit,
    chart,
    insightHint,
    errors,
  };
};
