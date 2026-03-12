import type { GridSchemaColumn } from "../grid/columnManager";

export type SupportedChartType = "bar" | "line" | "pie" | "area";

export type ParsedAggregate = {
  fn: "sum" | "avg" | "count";
  column: string;
};

export type ValidatedAIResponse = {
  filters: Array<{ column: string; operator: string; value: unknown }>;
  groupBy: string[];
  aggregates: ParsedAggregate[];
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

const normalizeFilterOperator = (raw: unknown, errors: string[]): string => {
  const normalized = typeof raw === "string" ? raw.trim().toLowerCase() : "equals";
  if (!normalized) return "equals";

  if (normalized === "equals" || normalized === "=" || normalized === "is") {
    return "equals";
  }
  if (
    normalized === "!=" ||
    normalized === "not_equals" ||
    normalized === "not equals" ||
    normalized === "notequals"
  ) {
    return "not_equals";
  }
  if (normalized === "contains") return "contains";
  if (normalized === "starts_with" || normalized === "starts with" || normalized === "startswith") {
    return "starts_with";
  }
  if (normalized === "ends_with" || normalized === "ends with" || normalized === "endswith") {
    return "ends_with";
  }
  if (normalized === ">" || normalized === "<" || normalized === ">=" || normalized === "<=") {
    return normalized;
  }

  errors.push(`Unsupported filter operator: ${String(raw)}`);
  return "equals";
};

const parseGroupByColumns = (
  raw: unknown,
  columns: Map<string, string>,
  errors: string[],
): string[] => {
  const resolved: string[] = [];
  const seen = new Set<string>();

  const addColumn = (value: unknown) => {
    const column = resolveSchemaColumn(value, columns);
    if (!column) {
      if (value !== null && value !== undefined && value !== "") {
        errors.push(`AI response referenced unknown groupBy column: ${String(value)}`);
      }
      return;
    }
    const key = column.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    resolved.push(column);
  };

  if (Array.isArray(raw)) {
    raw.forEach(addColumn);
    return resolved;
  }

  if (raw !== null && raw !== undefined) {
    addColumn(raw);
  }

  return resolved;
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

const parseAggregates = (
  raw: unknown,
  columns: Map<string, string>,
  errors: string[],
): ParsedAggregate[] => {
  const aggregates: ParsedAggregate[] = [];
  const seen = new Set<string>();

  const addAggregate = (value: unknown) => {
    const parsed = parseAggregate(value, columns);
    if (!parsed) {
      if (value !== null && value !== undefined && value !== "") {
        errors.push(`Invalid aggregate expression: ${String(value)}`);
      }
      return;
    }

    const key = `${parsed.fn}:${parsed.column.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    aggregates.push(parsed);
  };

  if (Array.isArray(raw)) {
    raw.forEach(addAggregate);
    return aggregates;
  }

  if (raw !== null && raw !== undefined) {
    addAggregate(raw);
  }

  return aggregates;
};

type SortDirection = "asc" | "desc";

const normalizeSortDirection = (
  raw: unknown,
): SortDirection | null => {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    if (raw > 0) return "asc";
    if (raw < 0) return "desc";
    return null;
  }

  if (typeof raw === "boolean") {
    // Common pattern: { desc: true } / { descending: true }
    return raw ? "desc" : "asc";
  }

  if (typeof raw !== "string") return null;

  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;

  if (normalized.startsWith("asc") || normalized === "up" || normalized === "increasing") {
    return "asc";
  }

  if (normalized.startsWith("desc") || normalized === "down" || normalized === "decreasing") {
    return "desc";
  }

  if (normalized === "highest" || normalized === "high" || normalized === "top") return "desc";
  if (normalized === "lowest" || normalized === "low" || normalized === "bottom") return "asc";

  return null;
};

const resolveSortColumn = (
  rawColumn: unknown,
  columns: Map<string, string>,
): string | null => {
  const direct = resolveSchemaColumn(rawColumn, columns);
  if (direct) return direct;

  if (typeof rawColumn !== "string") return null;

  const aggregate = parseAggregate(rawColumn, columns);
  if (aggregate) return aggregate.column;

  const cleaned = rawColumn.trim();
  if (!cleaned) return null;

  const aliasMatch = cleaned.match(/^(?:sum|avg|count|total)[_\s-]+(.+)$/i);
  if (aliasMatch) {
    const resolved = resolveSchemaColumn(aliasMatch[1], columns);
    if (resolved) return resolved;
  }

  const normalized = cleaned.toLowerCase();
  const matches: string[] = [];
  columns.forEach((original, key) => {
    if (key.length < 4) return;
    if (normalized.includes(key)) {
      matches.push(original);
    }
  });
  if (matches.length === 1) {
    return matches[0] ?? null;
  }

  return null;
};

const parseSortValue = (
  raw: unknown,
  columns: Map<string, string>,
  errors: string[],
): ValidatedAIResponse["sort"] => {
  const parseSortString = (value: string): ValidatedAIResponse["sort"] => {
    const trimmed = value.trim();
    if (!trimmed) return null;

    const match = trimmed.match(/^(.*?)\s*[:\s]\s*(asc|ascending|desc|descending|up|down|increasing|decreasing)\s*$/i);
    if (!match) return null;

    const column = resolveSortColumn(match[1], columns);
    const direction = normalizeSortDirection(match[2]);
    if (!column || !direction) return null;

    return { column, direction };
  };

  const parseSortRecord = (record: Record<string, unknown>): ValidatedAIResponse["sort"] => {
    const rawColumn =
      record.column ??
      record.by ??
      record.field ??
      record.key ??
      record.metric ??
      record.sortBy ??
      record.orderBy;
    const rawDirection =
      record.direction ?? record.order ?? record.dir ?? record.sort ?? record.orderDirection;

    const directionHint =
      typeof record.desc === "boolean"
        ? record.desc
        : typeof record.descending === "boolean"
          ? record.descending
          : typeof record.asc === "boolean"
            ? !record.asc
            : typeof record.ascending === "boolean"
              ? !record.ascending
              : null;

    const column = resolveSortColumn(rawColumn, columns);
    let direction = normalizeSortDirection(rawDirection);
    if (!direction && typeof directionHint === "boolean") {
      direction = directionHint ? "desc" : "asc";
    }

    if (column && direction) {
      return { column, direction };
    }

    if (!direction && typeof rawColumn === "string") {
      const parsed = parseSortString(rawColumn);
      if (parsed) return parsed;
    }

    if (rawColumn !== undefined || rawDirection !== undefined) {
      errors.push("Invalid sort object in AI response.");
    }
    return null;
  };

  if (raw === null || raw === undefined) return null;

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const parsed = parseSortValue(entry, columns, []);
      if (parsed) return parsed;
    }
    if (raw.length > 0) {
      errors.push("Invalid sort object in AI response.");
    }
    return null;
  }

  if (typeof raw === "string") {
    const parsed = parseSortString(raw);
    if (parsed) return parsed;
    return null;
  }

  if (isRecord(raw)) {
    return parseSortRecord(raw);
  }

  return null;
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

  const payload = (() => {
    if (isRecord(parsed)) return parsed;
    if (parsed !== null && parsed !== undefined) {
      errors.push("AI response JSON must be an object.");
    }
    return {};
  })();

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
      const operator = normalizeFilterOperator(entry.operator, errors);
      filters.push({
        column,
        operator,
        value: entry.value,
      });
    });
  }

  const groupBy = parseGroupByColumns(
    payload.groupByColumns ?? payload.groupBy ?? payload.group,
    columns,
    errors,
  );

  const aggregates = parseAggregates(
    payload.aggregates ?? payload.aggregate,
    columns,
    errors,
  );

  const sort = parseSortValue(payload.sort, columns, errors);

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
    aggregates,
    sort,
    limit,
    chart,
    insightHint,
    errors,
  };
};
