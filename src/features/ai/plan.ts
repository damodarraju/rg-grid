import type {
  AIQueryPlan,
  AIQueryPlanDateBucket,
  AIQueryPlanDateBucketUnit,
  AIQueryPlanFilter,
  AIQueryPlanFilterOperator,
  AIQueryPlanMetric,
  AIQueryPlanMetricAggregate,
  AIQueryPlanMetricFormat,
  AISearchGroupedMetric,
  AISearchPlanExecutionContext,
  AISearchPlanValidationResult,
  AISearchPlanValidatorContext,
  AISearchResult,
} from "./types";

const VALID_FILTER_OPERATORS = new Set<AIQueryPlanFilterOperator>([
  "eq",
  "neq",
  "contains",
  "startsWith",
  "endsWith",
  "gt",
  "gte",
  "lt",
  "lte",
  "in",
]);

const VALID_METRIC_AGGREGATES = new Set<AIQueryPlanMetricAggregate>([
  "sum",
  "avg",
  "min",
  "max",
  "count",
]);
const VALID_METRIC_FORMATS = new Set<AIQueryPlanMetricFormat>([
  "auto",
  "number",
  "currency",
  "percent",
  "string",
]);

const DEFAULT_SORT_DIRECTION: "asc" | "desc" = "desc";
const MAX_PLAN_LIMIT = 500;
const MAX_TOP_N_PER_GROUP = 100;
const VALID_PRESENTATIONS = new Set(["auto", "table", "tree-group", "pivot"]);
const VALID_DATE_BUCKET_UNITS = new Set<AIQueryPlanDateBucketUnit>([
  "day",
  "week",
  "month",
  "quarter",
  "year",
]);

type RowWithMeta<T> = {
  row: T;
  index: number;
  id: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.replace(/[,$%\s]/g, "");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const toTimestamp = (value: unknown): number | null => {
  if (value instanceof Date) {
    const stamp = value.getTime();
    return Number.isFinite(stamp) ? stamp : null;
  }
  if (typeof value === "string" || typeof value === "number") {
    const stamp = new Date(value).getTime();
    return Number.isFinite(stamp) ? stamp : null;
  }
  return null;
};

const toComparable = (value: unknown): number | string => {
  const numeric = toNumber(value);
  if (numeric !== null) return numeric;

  const timestamp = toTimestamp(value);
  if (timestamp !== null) return timestamp;

  return String(value ?? "").toLowerCase();
};

const compareUnknown = (
  left: unknown,
  right: unknown,
  direction: "asc" | "desc",
): number => {
  const leftValue = toComparable(left);
  const rightValue = toComparable(right);

  const comparison =
    typeof leftValue === "number" && typeof rightValue === "number"
      ? leftValue - rightValue
      : String(leftValue).localeCompare(String(rightValue), undefined, {
          numeric: true,
          sensitivity: "base",
        });

  return direction === "asc" ? comparison : comparison * -1;
};

const resolveColumnKey = (
  candidate: unknown,
  context: AISearchPlanValidatorContext,
): string | null => {
  if (typeof candidate !== "string" || candidate.trim().length === 0) return null;

  const normalizedCandidate = candidate.trim().toLowerCase();
  const direct = context.columns.find(
    (column) => column.key.toLowerCase() === normalizedCandidate,
  );
  if (direct) return direct.key;

  const byLabel = context.columns.find(
    (column) => column.label.toLowerCase() === normalizedCandidate,
  );
  if (byLabel) return byLabel.key;

  const fuzzy = context.columns.find((column) => {
    const key = column.key.toLowerCase();
    const label = column.label.toLowerCase();
    return (
      key.includes(normalizedCandidate) ||
      normalizedCandidate.includes(key) ||
      label.includes(normalizedCandidate) ||
      normalizedCandidate.includes(label)
    );
  });

  return fuzzy?.key ?? null;
};

const sanitizeFilters = (
  value: unknown,
  context: AISearchPlanValidatorContext,
  errors: string[],
): AIQueryPlanFilter[] | undefined => {
  if (!Array.isArray(value)) return undefined;

  const filters = value
    .map((entry): AIQueryPlanFilter | null => {
      if (!isRecord(entry)) {
        errors.push("Plan filter ignored: each filter must be an object.");
        return null;
      }

      const column = resolveColumnKey(entry.column, context);
      if (!column) {
        errors.push("Plan filter ignored: filter column not found.");
        return null;
      }

      const operator =
        typeof entry.operator === "string" &&
        VALID_FILTER_OPERATORS.has(entry.operator as AIQueryPlanFilterOperator)
          ? (entry.operator as AIQueryPlanFilterOperator)
          : "eq";

      if (!("value" in entry)) {
        errors.push(`Plan filter ignored: missing value for column "${column}".`);
        return null;
      }

      return {
        column,
        operator,
        value: operator === "in" && !Array.isArray(entry.value)
          ? [entry.value]
          : entry.value,
      };
    })
    .filter((entry): entry is AIQueryPlanFilter => Boolean(entry));

  return filters.length > 0 ? filters : undefined;
};

const sanitizeMetrics = (
  value: unknown,
  context: AISearchPlanValidatorContext,
  errors: string[],
): AIQueryPlanMetric[] | undefined => {
  if (!Array.isArray(value)) return undefined;

  const metrics = value
    .map((entry): AIQueryPlanMetric | null => {
      if (!isRecord(entry)) {
        errors.push("Plan metric ignored: each metric must be an object.");
        return null;
      }

      const column = resolveColumnKey(entry.column, context);
      if (!column) {
        errors.push("Plan metric ignored: metric column not found.");
        return null;
      }

      const aggregate =
        typeof entry.aggregate === "string" &&
        VALID_METRIC_AGGREGATES.has(entry.aggregate as AIQueryPlanMetricAggregate)
          ? (entry.aggregate as AIQueryPlanMetricAggregate)
          : "sum";

      return {
        column,
        aggregate,
        label:
          typeof entry.label === "string" && entry.label.trim().length > 0
            ? entry.label
            : undefined,
        format:
          typeof entry.format === "string" &&
          VALID_METRIC_FORMATS.has(entry.format as AIQueryPlanMetricFormat)
            ? (entry.format as AIQueryPlanMetricFormat)
            : undefined,
      };
    })
    .filter((entry): entry is AIQueryPlanMetric => Boolean(entry));

  return metrics.length > 0 ? metrics : undefined;
};

const sanitizeDateBuckets = (
  value: unknown,
  context: AISearchPlanValidatorContext,
  errors: string[],
): AIQueryPlanDateBucket[] | undefined => {
  if (!Array.isArray(value)) return undefined;

  const buckets = value
    .map((entry): AIQueryPlanDateBucket | null => {
      if (!isRecord(entry)) {
        errors.push("Plan date bucket ignored: each bucket must be an object.");
        return null;
      }

      const column = resolveColumnKey(entry.column, context);
      if (!column) {
        errors.push("Plan date bucket ignored: bucket column not found.");
        return null;
      }

      const unit =
        typeof entry.unit === "string" &&
        VALID_DATE_BUCKET_UNITS.has(entry.unit as AIQueryPlanDateBucketUnit)
          ? (entry.unit as AIQueryPlanDateBucketUnit)
          : null;
      if (!unit) {
        errors.push(
          `Plan date bucket ignored: invalid unit for column "${column}".`,
        );
        return null;
      }

      return {
        column,
        unit,
        label:
          typeof entry.label === "string" && entry.label.trim().length > 0
            ? entry.label
            : undefined,
      };
    })
    .filter((entry): entry is AIQueryPlanDateBucket => Boolean(entry));

  return buckets.length > 0 ? buckets : undefined;
};

export const validateAIQueryPlan = (
  plan: unknown,
  context: AISearchPlanValidatorContext,
): AISearchPlanValidationResult => {
  const errors: string[] = [];
  if (!isRecord(plan)) {
    return {
      plan: null,
      errors: ["AI query plan must be an object."],
    };
  }

  const groupByCandidates = Array.isArray(plan.groupBy)
    ? plan.groupBy
        .map((entry) => resolveColumnKey(entry, context))
        .filter((entry): entry is string => Boolean(entry))
    : [];
  const groupBy = Array.from(new Set(groupByCandidates));

  if (Array.isArray(plan.groupBy) && groupBy.length === 0) {
    errors.push("Plan groupBy ignored: no valid columns were found.");
  }

  const sort = isRecord(plan.sort)
    ? (() => {
        const column = resolveColumnKey(plan.sort.column, context);
        if (!column) {
          errors.push("Plan sort ignored: sort column not found.");
          return undefined;
        }

        const direction: "asc" | "desc" =
          plan.sort.direction === "asc" || plan.sort.direction === "desc"
            ? (plan.sort.direction as "asc" | "desc")
            : DEFAULT_SORT_DIRECTION;

        return { column, direction };
      })()
    : undefined;

  const limit =
    typeof plan.limit === "number" && Number.isFinite(plan.limit) && plan.limit > 0
      ? Math.min(Math.floor(plan.limit), MAX_PLAN_LIMIT)
      : undefined;
  const topNPerGroup =
    typeof plan.topNPerGroup === "number" &&
    Number.isFinite(plan.topNPerGroup) &&
    plan.topNPerGroup > 0
      ? Math.min(Math.floor(plan.topNPerGroup), MAX_TOP_N_PER_GROUP)
      : undefined;
  const includeGrandTotal = plan.includeGrandTotal === true;

  const requestedPresentation =
    typeof plan.presentation === "string" &&
    VALID_PRESENTATIONS.has(plan.presentation)
      ? (plan.presentation as AIQueryPlan["presentation"])
      : undefined;

  const sanitizedPlan: AIQueryPlan = {
    version: typeof plan.version === "number" ? plan.version : 1,
    intent:
      plan.intent === "explore" ||
      plan.intent === "filter" ||
      plan.intent === "group" ||
      plan.intent === "rank" ||
      plan.intent === "aggregate"
        ? plan.intent
        : undefined,
    presentation: requestedPresentation,
    groupBy: groupBy.length > 0 ? groupBy : undefined,
    filters: sanitizeFilters(plan.filters, context, errors),
    metrics: sanitizeMetrics(plan.metrics, context, errors),
    dateBuckets: sanitizeDateBuckets(plan.dateBuckets, context, errors),
    sort,
    limit,
    topNPerGroup,
    includeGrandTotal: includeGrandTotal || undefined,
  };

  const hasExecutableInstruction = Boolean(
    (sanitizedPlan.groupBy && sanitizedPlan.groupBy.length > 0) ||
      (sanitizedPlan.filters && sanitizedPlan.filters.length > 0) ||
      sanitizedPlan.sort ||
      (sanitizedPlan.metrics && sanitizedPlan.metrics.length > 0) ||
      (sanitizedPlan.dateBuckets && sanitizedPlan.dateBuckets.length > 0) ||
      sanitizedPlan.limit ||
      sanitizedPlan.topNPerGroup ||
      sanitizedPlan.includeGrandTotal,
  );

  if (!hasExecutableInstruction) {
    errors.push("AI query plan has no executable instructions.");
  }

  if (
    sanitizedPlan.presentation &&
    sanitizedPlan.presentation !== "table" &&
    sanitizedPlan.presentation !== "auto" &&
    (!sanitizedPlan.groupBy || sanitizedPlan.groupBy.length === 0)
  ) {
    errors.push(
      `Plan presentation "${sanitizedPlan.presentation}" ignored: groupBy is required.`,
    );
    sanitizedPlan.presentation = "table";
  }

  if (
    sanitizedPlan.topNPerGroup &&
    (!sanitizedPlan.groupBy || sanitizedPlan.groupBy.length === 0)
  ) {
    errors.push("Plan topNPerGroup ignored: groupBy is required.");
    sanitizedPlan.topNPerGroup = undefined;
  }
  if (
    sanitizedPlan.includeGrandTotal &&
    (!sanitizedPlan.groupBy || sanitizedPlan.groupBy.length === 0)
  ) {
    errors.push("Plan includeGrandTotal ignored: groupBy is required.");
    sanitizedPlan.includeGrandTotal = undefined;
  }
  if (
    sanitizedPlan.dateBuckets &&
    sanitizedPlan.dateBuckets.length > 0 &&
    (!sanitizedPlan.groupBy || sanitizedPlan.groupBy.length === 0)
  ) {
    errors.push("Plan dateBuckets ignored: groupBy is required.");
    sanitizedPlan.dateBuckets = undefined;
  }

  return {
    plan: hasExecutableInstruction ? sanitizedPlan : null,
    errors,
  };
};

const matchesFilter = <T,>(
  row: T,
  filter: AIQueryPlanFilter,
  getValue: (row: T, columnKey: string) => unknown,
): boolean => {
  const value = getValue(row, filter.column);
  const rawTarget = filter.value;

  if (filter.operator === "in") {
    const targets = Array.isArray(rawTarget) ? rawTarget : [rawTarget];
    return targets.some((target) => String(value ?? "") === String(target ?? ""));
  }

  if (
    filter.operator === "contains" ||
    filter.operator === "startsWith" ||
    filter.operator === "endsWith"
  ) {
    const normalizedValue = String(value ?? "").toLowerCase();
    const normalizedTarget = String(rawTarget ?? "").toLowerCase();
    if (filter.operator === "contains") {
      return normalizedValue.includes(normalizedTarget);
    }
    if (filter.operator === "startsWith") {
      return normalizedValue.startsWith(normalizedTarget);
    }
    return normalizedValue.endsWith(normalizedTarget);
  }

  if (
    filter.operator === "gt" ||
    filter.operator === "gte" ||
    filter.operator === "lt" ||
    filter.operator === "lte"
  ) {
    const left = toNumber(value);
    const right = toNumber(rawTarget);
    if (left === null || right === null) return false;

    if (filter.operator === "gt") return left > right;
    if (filter.operator === "gte") return left >= right;
    if (filter.operator === "lt") return left < right;
    return left <= right;
  }

  if (filter.operator === "neq") {
    return String(value ?? "") !== String(rawTarget ?? "");
  }

  return String(value ?? "") === String(rawTarget ?? "");
};

const aggregateMetric = <T,>(
  rows: T[],
  metric: AIQueryPlanMetric,
  getValue: (row: T, columnKey: string) => unknown,
): number => {
  if (metric.aggregate === "count") {
    return rows.length;
  }

  const numericValues = rows
    .map((row) => toNumber(getValue(row, metric.column)))
    .filter((value): value is number => value !== null);

  if (numericValues.length === 0) return 0;

  if (metric.aggregate === "sum") {
    return numericValues.reduce((total, value) => total + value, 0);
  }
  if (metric.aggregate === "avg") {
    const total = numericValues.reduce((sum, value) => sum + value, 0);
    return total / numericValues.length;
  }
  if (metric.aggregate === "min") {
    return Math.min(...numericValues);
  }
  return Math.max(...numericValues);
};

const resolveMetricFormat = (
  metric: AIQueryPlanMetric,
): AISearchGroupedMetric["format"] => {
  if (metric.format && metric.format !== "auto") {
    return metric.format;
  }
  if (metric.aggregate === "count") return "number";
  if (/rate|ratio|pct|percent|percentage/i.test(metric.column)) {
    return "percent";
  }
  if (/revenue|mrr|sales|amount|budget|cost|price|arr/i.test(metric.column)) {
    return "currency";
  }
  return "number";
};

const toDateValue = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value : null;
  }
  if (typeof value === "string" || typeof value === "number") {
    const next = new Date(value);
    return Number.isFinite(next.getTime()) ? next : null;
  }
  return null;
};

const formatDateBucket = (
  value: unknown,
  unit: AIQueryPlanDateBucketUnit,
): string | null => {
  const date = toDateValue(value);
  if (!date) return null;

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  if (unit === "day") {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  if (unit === "month") {
    return `${year}-${String(month).padStart(2, "0")}`;
  }

  if (unit === "quarter") {
    const quarter = Math.floor((month - 1) / 3) + 1;
    return `${year}-Q${quarter}`;
  }

  if (unit === "year") {
    return String(year);
  }

  // ISO-like week bucket.
  const reference = new Date(Date.UTC(year, date.getUTCMonth(), day));
  reference.setUTCDate(reference.getUTCDate() + 4 - (reference.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(reference.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((reference.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${reference.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
};

const buildDateBucketLookup = (
  plan: AIQueryPlan,
): Map<string, AIQueryPlanDateBucket> => {
  const map = new Map<string, AIQueryPlanDateBucket>();
  (plan.dateBuckets ?? []).forEach((bucket) => {
    map.set(bucket.column, bucket);
  });
  return map;
};

const resolveGroupKeyValue = <T,>(
  row: T,
  columnKey: string,
  getValue: (row: T, columnKey: string) => unknown,
  dateBucketsByColumn: Map<string, AIQueryPlanDateBucket>,
): string => {
  const raw = getValue(row, columnKey);
  if (raw === undefined || raw === null || String(raw).trim().length === 0) {
    return "(empty)";
  }

  const bucket = dateBucketsByColumn.get(columnKey);
  if (bucket) {
    const formatted = formatDateBucket(raw, bucket.unit);
    if (formatted) return formatted;
  }

  return String(raw);
};

const applyTopNPerGroup = <T,>(
  rows: RowWithMeta<T>[],
  plan: AIQueryPlan,
  getValue: (row: T, columnKey: string) => unknown,
  dateBucketsByColumn: Map<string, AIQueryPlanDateBucket>,
): RowWithMeta<T>[] => {
  if (!plan.topNPerGroup || plan.topNPerGroup <= 0) return rows;
  const groupColumn = plan.groupBy?.[0];
  if (!groupColumn) return rows;

  const counts = new Map<string, number>();
  const limited: RowWithMeta<T>[] = [];
  rows.forEach((entry) => {
    const groupKey = resolveGroupKeyValue(
      entry.row,
      groupColumn,
      getValue,
      dateBucketsByColumn,
    );
    const current = counts.get(groupKey) ?? 0;
    if (current >= plan.topNPerGroup!) return;
    counts.set(groupKey, current + 1);
    limited.push(entry);
  });
  return limited;
};

const resolvePlanPresentation = (
  plan: AIQueryPlan,
  query: string,
  groupedMetrics: AISearchResult["groupedMetrics"],
): {
  requested: AIQueryPlan["presentation"];
  applied: "table" | "tree-group" | "pivot";
  reason: string;
} => {
  const requested = plan.presentation ?? "auto";
  const hasGrouping = Boolean(plan.groupBy && plan.groupBy.length > 0);
  if (!hasGrouping) {
    return {
      requested,
      applied: "table",
      reason: "No group-by columns in plan.",
    };
  }

  if (requested === "pivot") {
    return {
      requested,
      applied: "pivot",
      reason: "Explicit pivot presentation selected.",
    };
  }
  if (requested === "tree-group") {
    return {
      requested,
      applied: "tree-group",
      reason: "Explicit tree presentation selected.",
    };
  }
  if (requested === "table") {
    return {
      requested,
      applied: "table",
      reason: "Explicit table presentation selected.",
    };
  }

  const normalizedQuery = query.toLowerCase();
  if (/\bpivot\b|\bcross\s*tab\b|\bcrosstab\b|\bmatrix\b/.test(normalizedQuery)) {
    return {
      requested,
      applied: "pivot",
      reason: "Query explicitly requests pivot/crosstab output.",
    };
  }
  if (/\btree\b|\baccordion\b|\bhierarchy\b|\bdrill\b/.test(normalizedQuery)) {
    return {
      requested,
      applied: "tree-group",
      reason: "Query explicitly requests hierarchical output.",
    };
  }

  const groupLevels = plan.groupBy?.length ?? 0;
  const metricCount = plan.metrics?.length ?? 0;
  const groupCount = groupedMetrics?.[0]?.rows?.length ?? 0;
  const hasPrimaryDateBucket = Boolean(
    plan.groupBy?.[0] &&
      Array.isArray(plan.dateBuckets) &&
      plan.dateBuckets.some((bucket) => bucket.column === plan.groupBy?.[0]),
  );

  if (hasPrimaryDateBucket) {
    return {
      requested,
      applied: "pivot",
      reason: "Date bucket grouping is easier to scan in pivot layout.",
    };
  }

  if (groupLevels >= 2) {
    return {
      requested,
      applied: "tree-group",
      reason: "Multiple group levels detected; hierarchical layout is clearer.",
    };
  }
  if (metricCount >= 2 && groupCount > 0 && groupCount <= 40) {
    return {
      requested,
      applied: "pivot",
      reason: "Multiple metrics across manageable groups favor pivot comparison.",
    };
  }
  if (metricCount >= 1 && groupCount >= 15) {
    return {
      requested,
      applied: "pivot",
      reason: "Large number of groups favors compact pivot presentation.",
    };
  }

  return {
    requested,
    applied: "tree-group",
    reason: "Default grouped exploration layout.",
  };
};

const buildGroupedMetricsFromPlan = <T,>(
  rows: T[],
  plan: AIQueryPlan,
  getValue: (row: T, columnKey: string) => unknown,
): AISearchResult["groupedMetrics"] => {
  const firstGroupBy = plan.groupBy?.[0];
  if (!firstGroupBy) return undefined;
  const dateBucketsByColumn = buildDateBucketLookup(plan);

  const buckets = new Map<string, T[]>();
  rows.forEach((row) => {
    const groupKey = resolveGroupKeyValue(
      row,
      firstGroupBy,
      getValue,
      dateBucketsByColumn,
    );
    const bucket = buckets.get(groupKey) ?? [];
    bucket.push(row);
    buckets.set(groupKey, bucket);
  });

  const metricDefinitions = plan.metrics ?? [];
  const groupedRows = Array.from(buckets.entries()).map(([bucketKey, bucketRows]) => ({
    key: bucketKey,
    label: bucketKey,
    count: bucketRows.length,
    metrics:
      metricDefinitions.length > 0
        ? metricDefinitions.map((metric) => ({
            key: `${metric.aggregate}_${metric.column}`,
            label: metric.label ?? `${metric.aggregate} ${metric.column}`,
            value: aggregateMetric(bucketRows, metric, getValue),
            format: resolveMetricFormat(metric),
          }))
        : undefined,
  }));

  if (plan.includeGrandTotal) {
    groupedRows.push({
      key: "__grand_total__",
      label: "Grand Total",
      count: rows.length,
      metrics:
        metricDefinitions.length > 0
          ? metricDefinitions.map((metric) => ({
              key: `grand_total_${metric.aggregate}_${metric.column}`,
              label: metric.label ?? `${metric.aggregate} ${metric.column}`,
              value: aggregateMetric(rows, metric, getValue),
              format: resolveMetricFormat(metric),
            }))
          : undefined,
    });
  }

  const bucket = dateBucketsByColumn.get(firstGroupBy);
  const groupLabel = bucket?.label ?? firstGroupBy;
  const titleSuffix = bucket ? ` (${bucket.unit})` : "";
  const topNLabel =
    typeof plan.topNPerGroup === "number" && plan.topNPerGroup > 0
      ? ` · top ${plan.topNPerGroup}/group`
      : "";

  return [
    {
      groupBy: firstGroupBy,
      title: `Grouped by ${groupLabel}${titleSuffix}${topNLabel}`,
      rows: groupedRows,
    },
  ];
};

export const executeAIQueryPlan = <T,>(
  plan: AIQueryPlan,
  context: AISearchPlanExecutionContext<T>,
): AISearchResult => {
  const { request, baseResult } = context;
  const { rows, getRowId, getValue } = request;
  const dateBucketsByColumn = buildDateBucketLookup(plan);

  let workingRows: RowWithMeta<T>[] = rows.map((row, index) => ({
    row,
    index,
    id: String(getRowId(row, index)),
  }));

  if (plan.filters && plan.filters.length > 0) {
    workingRows = workingRows.filter((entry) =>
      plan.filters?.every((filter) => matchesFilter(entry.row, filter, getValue)),
    );
  }

  if (plan.sort?.column) {
    const direction = plan.sort.direction ?? DEFAULT_SORT_DIRECTION;
    workingRows = [...workingRows].sort((left, right) =>
      compareUnknown(
        getValue(left.row, plan.sort!.column),
        getValue(right.row, plan.sort!.column),
        direction,
      ),
    );
  }

  workingRows = applyTopNPerGroup(workingRows, plan, getValue, dateBucketsByColumn);

  if (typeof plan.limit === "number" && plan.limit > 0) {
    workingRows = workingRows.slice(0, plan.limit);
  }

  const materializedRows = workingRows.map((entry) => entry.row);
  const matchedRowIds = workingRows.map((entry) => entry.id);
  const groupedMetrics = buildGroupedMetricsFromPlan(materializedRows, plan, getValue);
  const layout = resolvePlanPresentation(plan, request.query, groupedMetrics);

  const ui = {
    ...(baseResult.ui ?? {}),
    presentation: layout.applied,
    groupBy: plan.groupBy?.[0],
    groupByLevels: plan.groupBy,
    sortBy: plan.sort?.column,
    sortDirection: plan.sort?.direction,
    limit: plan.limit,
    topNPerGroup: plan.topNPerGroup,
    includeGrandTotal: plan.includeGrandTotal,
  } as const;

  return {
    ...baseResult,
    plan,
    matchedRowIds,
    groupedMetrics: groupedMetrics ?? baseResult.groupedMetrics,
    ui,
    metadata: {
      ...(baseResult.metadata ?? {}),
      planExecution: {
        applied: true,
        rowsAfterExecution: matchedRowIds.length,
        requestedPresentation: layout.requested ?? "auto",
        appliedPresentation: layout.applied,
        presentationReason: layout.reason,
        topNPerGroup: plan.topNPerGroup,
        includeGrandTotal: plan.includeGrandTotal === true,
      },
    },
  };
};
