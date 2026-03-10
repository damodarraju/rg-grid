import type { GridSchemaColumn } from "../grid/columnManager";

export type SupportedChartType =
  | "bar"
  | "line"
  | "pie"
  | "area"
  | "scatter"
  | "graph";

export type AIChartConfig = {
  chart: SupportedChartType;
  groupBy?: string;
  metric?: string;
};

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
  chartConfig: AIChartConfig | null;
  errors: string[];
};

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

const FORBIDDEN_RESPONSE_KEYS = new Set([
  "jsx",
  "html",
  "table",
  "tables",
  "tabledefinition",
  "tabledefinitions",
  "tableconfig",
  "tableconfigs",
  "columns",
  "columndefinition",
  "columndefinitions",
  "columndef",
  "columndefs",
]);

const normalizeKey = (value: string): string => value.trim().toLowerCase();

const containsForbiddenMarkup = (value: string): boolean => {
  const markupPattern = /<\s*\/?\s*[a-z][^>]*>/i;
  return markupPattern.test(value);
};

const scanForForbiddenContent = (
  value: unknown,
  path: string,
  errors: string[],
): void => {
  if (typeof value === "string" && containsForbiddenMarkup(value)) {
    errors.push(`AI response included disallowed HTML/JSX content at ${path}.`);
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((entry, index) => {
      scanForForbiddenContent(entry, `${path}[${index}]`, errors);
    });
    return;
  }

  if (!isRecord(value)) return;

  Object.entries(value).forEach(([key, entry]) => {
    if (FORBIDDEN_RESPONSE_KEYS.has(normalizeKey(key))) {
      errors.push(`AI response included disallowed key at ${path}.${key}.`);
    }
    scanForForbiddenContent(entry, `${path}.${key}`, errors);
  });
};

const normalizeSchema = (schema: GridSchemaColumn[]): Map<string, string> => {
  const map = new Map<string, string>();
  schema.forEach((column) => {
    map.set(column.name.trim().toLowerCase(), column.name);
  });
  return map;
};

const CHART_TYPES = new Set<SupportedChartType>([
  "bar",
  "line",
  "pie",
  "area",
  "scatter",
  "graph",
]);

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

const parseMetricExpression = (
  rawMetric: unknown,
  columns: Map<string, string>,
): string | null => {
  if (typeof rawMetric !== "string") return null;
  const metricText = rawMetric.trim();
  if (!metricText) return null;

  const expressionMatch = metricText.match(/^(sum|avg|count)\(([^)]+)\)$/i);
  if (expressionMatch) {
    const fn = expressionMatch[1].toLowerCase();
    const column = resolveSchemaColumn(expressionMatch[2].trim(), columns);
    if (!column) return null;
    return `${fn}(${column})`;
  }

  const directColumn = resolveSchemaColumn(metricText, columns);
  if (!directColumn) return null;
  return `sum(${directColumn})`;
};

const parseChartConfig = (
  payload: Record<string, unknown>,
  columns: Map<string, string>,
  errors: string[],
): AIChartConfig | null => {
  if (payload.chart === undefined || payload.chart === null) return null;
  if (typeof payload.chart !== "string") {
    errors.push(`Invalid chart type: ${String(payload.chart)}`);
    return null;
  }

  const chart = payload.chart.trim().toLowerCase() as SupportedChartType;
  if (!CHART_TYPES.has(chart)) {
    errors.push(`Unsupported chart type: ${String(payload.chart)}`);
    return null;
  }

  const chartConfig: AIChartConfig = { chart };

  if (payload.groupBy !== undefined && payload.groupBy !== null) {
    const groupBy = resolveSchemaColumn(payload.groupBy, columns);
    if (!groupBy) {
      errors.push(`AI response referenced unknown chart groupBy column: ${String(payload.groupBy)}`);
      return null;
    }
    chartConfig.groupBy = groupBy;
  }

  if (payload.metric !== undefined && payload.metric !== null) {
    const metric = parseMetricExpression(payload.metric, columns);
    if (!metric) {
      errors.push(`Invalid chart metric expression: ${String(payload.metric)}`);
      return null;
    }
    chartConfig.metric = metric;
  }

  return chartConfig;
};

export const validateAIResponse = (
  raw: unknown,
  schema: GridSchemaColumn[],
): ValidatedAIResponse => {
  const columns = normalizeSchema(schema);
  const errors: string[] = [];

  if (typeof raw === "string" && containsForbiddenMarkup(raw)) {
    errors.push("AI response included disallowed HTML/JSX content.");
  }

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
  scanForForbiddenContent(payload, "response", errors);

  const hasChartKey = Object.prototype.hasOwnProperty.call(payload, "chart");
  const chartConfig = hasChartKey ? parseChartConfig(payload, columns, errors) : null;
  // Chart responses are config-only; they should not be translated into grid commands.
  const isChartOnlyResponse = hasChartKey;

  if (isChartOnlyResponse) {
    const allowedChartKeys = new Set(["chart", "groupby", "metric"]);
    Object.keys(payload).forEach((key) => {
      if (!allowedChartKeys.has(normalizeKey(key))) {
        errors.push(`AI chart response included non-chart key: ${key}.`);
      }
    });
  }

  const filters: Array<{ column: string; operator: string; value: unknown }> = [];
  const rawFilters = payload.filters;
  if (!isChartOnlyResponse && Array.isArray(rawFilters)) {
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

  const groupBy = isChartOnlyResponse
    ? null
    : resolveSchemaColumn(payload.groupBy, columns);
  if (!isChartOnlyResponse && payload.groupBy && !groupBy) {
    errors.push(`AI response referenced unknown groupBy column: ${String(payload.groupBy)}`);
  }

  const aggregate = isChartOnlyResponse
    ? null
    : parseAggregate(payload.aggregate, columns);
  if (!isChartOnlyResponse && payload.aggregate && !aggregate) {
    errors.push(`Invalid aggregate expression: ${String(payload.aggregate)}`);
  }

  let sort: ValidatedAIResponse["sort"] = null;
  if (!isChartOnlyResponse && isRecord(payload.sort)) {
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
  if (
    !isChartOnlyResponse &&
    typeof payload.limit === "number" &&
    Number.isFinite(payload.limit)
  ) {
    limit = Math.max(1, Math.floor(payload.limit));
  }

  return {
    filters,
    groupBy,
    aggregate,
    sort,
    limit,
    chartConfig,
    errors,
  };
};
