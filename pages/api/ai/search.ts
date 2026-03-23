import type { NextApiRequest, NextApiResponse } from "next";
import type {
  AIQueryPlan,
  AIQueryPlanDateBucketUnit,
  AISearchGroupedMetric,
  AISearchGroupedSection,
  AISearchResult,
} from "@/features/ai/types";
import { validateAIQueryPlan } from "@/features/ai/plan";

type SearchRequestBody = {
  query?: unknown;
  model?: unknown;
  rows?: unknown;
  columns?: unknown;
  metadata?: unknown;
};

type QueryColumn = {
  key: string;
  label: string;
};

type QueryRow = Record<string, unknown> & {
  __rowId: string | number;
};

type AIProvider = "openai" | "groq" | "gemini" | "huggingface";

type ProviderSelection = {
  provider: AIProvider;
  model: string;
  rawModel: string;
};

type ProviderInput = {
  query: string;
  model: string;
  rows: QueryRow[];
  columns: QueryColumn[];
  metadata?: Record<string, unknown>;
};

type QueryIntentSignals = {
  wantsGrouping: boolean;
  wantsRanking: boolean;
  wantsFiltering: boolean;
  wantsMetrics: boolean;
  wantsPivot: boolean;
  wantsExplanation: boolean;
};

type ResultQualityAssessment = {
  score: number;
  blockers: string[];
  notes: string[];
};

const MAX_ROWS_FOR_MODEL = 120;
const MAX_QUERY_LENGTH = 600;
const DEFAULT_MODEL = "gpt-5-mini";
const DEFAULT_RANK_LIMIT = 10;
const DEFAULT_PROVIDER_TIMEOUT_MS = 18000;
const MAX_PROVIDER_TIMEOUT_MS = 60000;
const DEFAULT_API_RATE_LIMIT_MAX = 120;
const API_RATE_LIMIT_WINDOW_MS = 60000;
const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "this",
  "from",
  "into",
  "show",
  "find",
  "rows",
  "records",
  "data",
  "dataset",
  "about",
]);
const GROUP_BY_PARSE_NOISE_TOKENS = new Set([
  "data",
  "dataset",
  "row",
  "rows",
  "record",
  "records",
  "metric",
  "metrics",
  "insight",
  "insights",
  "result",
  "results",
]);
const GROUP_BY_TRAILING_CLAUSE_REGEX =
  /\b(?:with|show|display|including|where|having|sorted|order(?:ed)?\s+by|top|bottom|limit|metrics?|insights?)\b.*$/i;

const apiRateLimitBuckets = new Map<
  string,
  {
    count: number;
    resetAt: number;
  }
>();

const ANALYTICS_SYSTEM_PROMPT =
  "You are an analytics assistant for RGGrid. Respond with strict JSON only: {summary, explanation, insights, matchedRowIds, groupedMetrics, plan, ui}. plan should include deterministic operations like {intent, filters, groupBy, metrics, dateBuckets, sort, limit, topNPerGroup, includeGrandTotal, presentation}. presentation can be 'auto'|'tree-group'|'pivot'|'table'. ui may include {presentation: 'tree-group'|'pivot'|'table', groupBy, groupByLevels, sortBy, sortDirection, limit, topNPerGroup, includeGrandTotal, expandGroups}. Keep output concise and deterministic.";

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
};

const isDefined = <T,>(value: T | null | undefined): value is T => {
  return value !== null && value !== undefined;
};

const parseProviderFromEnv = (): AIProvider | null => {
  const provider = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (
    provider === "openai" ||
    provider === "groq" ||
    provider === "gemini" ||
    provider === "huggingface"
  ) {
    return provider;
  }
  return null;
};

const resolveApiRateLimitMax = (): number => {
  const raw = process.env.AI_API_RATE_LIMIT_MAX;
  if (!raw) return DEFAULT_API_RATE_LIMIT_MAX;

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_API_RATE_LIMIT_MAX;
  return Math.min(Math.max(parsed, 10), 5000);
};

const resolveClientIp = (req: NextApiRequest): string => {
  const forwardedFor = req.headers["x-forwarded-for"];
  if (typeof forwardedFor === "string" && forwardedFor.trim().length > 0) {
    return forwardedFor.split(",")[0].trim();
  }
  return req.socket.remoteAddress ?? "unknown";
};

const enforceApiRateLimit = (req: NextApiRequest, res: NextApiResponse): boolean => {
  const now = Date.now();
  const key = resolveClientIp(req);
  const maxRequests = resolveApiRateLimitMax();

  const current = apiRateLimitBuckets.get(key);
  const bucket =
    !current || current.resetAt <= now
      ? { count: 0, resetAt: now + API_RATE_LIMIT_WINDOW_MS }
      : current;

  bucket.count += 1;
  apiRateLimitBuckets.set(key, bucket);

  const remaining = Math.max(maxRequests - bucket.count, 0);
  res.setHeader("X-RateLimit-Limit", String(maxRequests));
  res.setHeader("X-RateLimit-Remaining", String(remaining));
  res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

  if (bucket.count <= maxRequests) return true;

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((bucket.resetAt - now) / 1000),
  );
  res.setHeader("Retry-After", String(retryAfterSeconds));
  res.status(429).json({ error: "Rate limit exceeded. Please retry shortly." });
  return false;
};

const resolveProviderTimeoutMs = (): number => {
  const raw = process.env.AI_PROVIDER_TIMEOUT_MS;
  if (!raw) return DEFAULT_PROVIDER_TIMEOUT_MS;

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 3000) {
    return DEFAULT_PROVIDER_TIMEOUT_MS;
  }

  return Math.min(parsed, MAX_PROVIDER_TIMEOUT_MS);
};

const postJsonWithTimeout = async (
  url: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<unknown | null> => {
  const controller = new AbortController();
  const timeoutMs = resolveProviderTimeoutMs();
  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

const resolveProviderSelection = (rawModel: string): ProviderSelection => {
  const input = rawModel.trim();
  const normalized = input.toLowerCase();

  if (normalized.startsWith("openai/")) {
    return {
      provider: "openai",
      model: input.slice("openai/".length),
      rawModel: input,
    };
  }

  if (normalized.startsWith("groq/")) {
    return {
      provider: "groq",
      model: input.slice("groq/".length),
      rawModel: input,
    };
  }

  if (normalized.startsWith("gemini/")) {
    return {
      provider: "gemini",
      model: input.slice("gemini/".length),
      rawModel: input,
    };
  }

  if (normalized.startsWith("huggingface/")) {
    return {
      provider: "huggingface",
      model: input.slice("huggingface/".length),
      rawModel: input,
    };
  }

  if (normalized.startsWith("hf/")) {
    return {
      provider: "huggingface",
      model: input.slice("hf/".length),
      rawModel: input,
    };
  }

  if (normalized.startsWith("gpt-")) {
    return {
      provider: "openai",
      model: input,
      rawModel: input,
    };
  }

  if (normalized.includes("gemini")) {
    return {
      provider: "gemini",
      model: input,
      rawModel: input,
    };
  }

  const envProvider = parseProviderFromEnv();
  if (envProvider) {
    return {
      provider: envProvider,
      model: input,
      rawModel: input,
    };
  }

  return {
    provider: "openai",
    model: input,
    rawModel: input,
  };
};

const flattenValues = (value: unknown): string => {
  if (Array.isArray(value)) {
    return value.map((item) => flattenValues(item)).join(" ");
  }
  if (isRecord(value)) {
    return Object.values(value)
      .map((entry) => flattenValues(entry))
      .join(" ");
  }
  if (value === null || value === undefined) return "";
  return String(value);
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[,$%\s]/g, "");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const normalizeColumns = (value: unknown): QueryColumn[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!isRecord(entry)) return null;
      const key = entry.key;
      if (typeof key !== "string" || key.trim().length === 0) return null;
      const label =
        typeof entry.label === "string" && entry.label.trim().length > 0
          ? entry.label
          : key;
      return { key, label };
    })
    .filter((entry): entry is QueryColumn => Boolean(entry));
};

const normalizeRows = (value: unknown): QueryRow[] => {
  if (!Array.isArray(value)) return [];

  return value
    .map((row, index) => {
      if (!isRecord(row)) return null;
      const candidateId = row.id ?? row.key ?? row._id;
      const rowId =
        typeof candidateId === "string" || typeof candidateId === "number"
          ? candidateId
          : `row-${index}`;
      return {
        ...row,
        __rowId: rowId,
      };
    })
    .filter((row): row is QueryRow => Boolean(row));
};

const buildQueryTokens = (query: string): string[] => {
  return query
    .toLowerCase()
    .split(/[^a-z0-9_.-]+/)
    .map((token) => token.trim())
    .filter(
      (token) =>
        token.length >= 3 &&
        !STOP_WORDS.has(token) &&
        !/^\d+$/.test(token),
    );
};

const normalizeSemanticToken = (value: string): string => {
  return value
    .toLowerCase()
    .replace(/[_./-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const parseGroupByCandidates = (query: string): string[] => {
  const match = query.match(/group(?:ed)?\s+by\s+(.+)/i);
  if (!match?.[1]) return [];

  const raw = match[1]
    .replace(/\bthen\b/gi, ",")
    .replace(/->/g, ",")
    .replace(/>/g, ",")
    .replace(/\band\b/gi, ",");

  return raw
    .split(",")
    .map((token) =>
      token
        .replace(/^group(?:ed)?\s+by\s+/i, "")
        .replace(GROUP_BY_TRAILING_CLAUSE_REGEX, "")
        .replace(/^[\s:]+/, "")
        .replace(/[^\w.\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase(),
    )
    .filter(
      (token) =>
        token.length > 0 &&
        !GROUP_BY_PARSE_NOISE_TOKENS.has(token),
    );
};

const resolveGroupByCandidate = (
  candidate: string | undefined,
  columns: QueryColumn[],
): string | null => {
  if (!candidate || candidate.trim().length === 0) return null;
  const normalized = candidate.trim().toLowerCase();
  const semanticCandidate = normalizeSemanticToken(candidate);

  const exactKey = columns.find((column) => column.key.toLowerCase() === normalized);
  if (exactKey) return exactKey.key;

  const exactSemanticKey = columns.find(
    (column) => normalizeSemanticToken(column.key) === semanticCandidate,
  );
  if (exactSemanticKey) return exactSemanticKey.key;

  const exactSemanticLabel = columns.find(
    (column) => normalizeSemanticToken(column.label) === semanticCandidate,
  );
  if (exactSemanticLabel) return exactSemanticLabel.key;

  const fuzzyKey = columns.find((column) => {
    const normalizedKey = column.key.toLowerCase();
    return normalizedKey.includes(normalized) || normalized.includes(normalizedKey);
  });
  if (fuzzyKey) return fuzzyKey.key;

  const fuzzySemanticKey = columns.find((column) => {
    const semanticKey = normalizeSemanticToken(column.key);
    return (
      semanticKey.includes(semanticCandidate) ||
      semanticCandidate.includes(semanticKey)
    );
  });
  if (fuzzySemanticKey) return fuzzySemanticKey.key;

  const fuzzySemanticLabel = columns.find((column) => {
    const semanticLabel = normalizeSemanticToken(column.label);
    return (
      semanticLabel.includes(semanticCandidate) ||
      semanticCandidate.includes(semanticLabel)
    );
  });
  if (fuzzySemanticLabel) return fuzzySemanticLabel.key;

  if (normalized === "country") {
    const region = columns.find((column) =>
      normalizeSemanticToken(column.key).includes("region"),
    );
    if (region) return region.key;
  }

  return null;
};

const resolveGroupByColumns = (query: string, columns: QueryColumn[]): string[] => {
  const candidates = parseGroupByCandidates(query);
  const resolved: string[] = [];
  const seen = new Set<string>();

  candidates.forEach((candidate) => {
    const key = resolveGroupByCandidate(candidate, columns);
    if (!key || seen.has(key)) return;
    seen.add(key);
    resolved.push(key);
  });

  return resolved;
};

const findGroupByColumn = (query: string, columns: QueryColumn[]): string | null => {
  const resolvedFromCandidates = resolveGroupByColumns(query, columns)[0];
  if (resolvedFromCandidates) return resolvedFromCandidates;

  const match = query.match(/group(?:ed)?\s+by\s+([a-z0-9_.\s-]+)/i);
  if (!match?.[1]) return null;
  return resolveGroupByCandidate(match[1], columns);
};

const findMetricColumn = (query: string, columns: QueryColumn[]): string | null => {
  const preferred = ["revenue", "mrr", "sales", "amount", "budget", "streams"];
  const lowerQuery = query.toLowerCase();

  for (const keyword of preferred) {
    if (!lowerQuery.includes(keyword)) continue;
    const match = columns.find((column) => column.key.toLowerCase().includes(keyword));
    if (match) return match.key;
  }

  const numericCandidate = columns.find((column) =>
    ["mrr", "budget", "amount", "value", "total", "streams", "seats"].some(
      (token) => column.key.toLowerCase().includes(token),
    ),
  );
  return numericCandidate?.key ?? null;
};

const isDateLikeColumn = (columnKey: string): boolean => {
  return /date|time|timestamp|renewal|created|updated|month|year|period/i.test(
    columnKey,
  );
};

const parseDateBucketUnit = (
  query: string,
): AIQueryPlanDateBucketUnit | null => {
  if (/\bday\b|\bdaily\b/.test(query)) return "day";
  if (/\bweek\b|\bweekly\b/.test(query)) return "week";
  if (/\bmonth\b|\bmonthly\b/.test(query)) return "month";
  if (/\bquarter\b|\bquarterly\b/.test(query)) return "quarter";
  if (/\byear\b|\byearly\b|\bannual\b/.test(query)) return "year";
  return null;
};

const resolveDateBucketColumn = (
  query: string,
  groupByLevels: string[],
): string | null => {
  const explicitDateToken = /\b(date|time|renewal|created|updated)\b/.test(query);
  if (!explicitDateToken && groupByLevels.length === 0) return null;

  for (const groupBy of groupByLevels) {
    if (isDateLikeColumn(groupBy)) return groupBy;
  }
  return null;
};

const parseTopNPerGroup = (query: string): number | undefined => {
  const explicit = query.match(
    /\btop\s+(\d{1,3})\s+(?:within|per|in each)\s+(?:group|bucket|category|country|region|plan)\b/i,
  );
  if (explicit?.[1]) {
    const parsed = Number.parseInt(explicit[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return Math.min(parsed, 100);
  }

  const inverse = query.match(
    /\b(?:within|per|in each)\s+(?:group|bucket|category|country|region|plan)[^\d]*(\d{1,3})\b/i,
  );
  if (inverse?.[1]) {
    const parsed = Number.parseInt(inverse[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return Math.min(parsed, 100);
  }

  return undefined;
};

const parseIncludeGrandTotal = (query: string): boolean => {
  return /\bgrand\s+total\b|\boverall\s+total\b|\binclude\s+total\b|\btotal\s+row\b/i.test(
    query,
  );
};

const findEntityLabelColumn = (columns: QueryColumn[]): string | null => {
  const preferredTokens = ["company", "name", "title", "account", "customer"];

  for (const token of preferredTokens) {
    const match = columns.find((column) =>
      column.key.toLowerCase().includes(token),
    );
    if (match) return match.key;
  }

  const fallback = columns.find(
    (column) =>
      !column.key.toLowerCase().includes("id") &&
      !column.key.toLowerCase().includes("status"),
  );
  return fallback?.key ?? null;
};

const parseRankingMode = (query: string): "top" | "bottom" | null => {
  if (/\b(top|highest|largest|max)\b/i.test(query)) return "top";
  if (/\b(bottom|lowest|smallest|min)\b/i.test(query)) return "bottom";
  return null;
};

const parseRankingLimit = (query: string): number => {
  const match = query.match(/\b(?:top|bottom)\s+(\d{1,3})\b/i);
  if (!match?.[1]) return DEFAULT_RANK_LIMIT;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_RANK_LIMIT;
  return Math.min(parsed, 100);
};

const formatNumberForInsight = (value: number): string => {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
};

const buildDeterministicRankingResult = (
  query: string,
  rows: QueryRow[],
  columns: QueryColumn[],
): AISearchResult | null => {
  if (
    /\bgroup(?:ed)?\s+by\b|\b(?:within|per|in each)\s+(?:group|bucket|country|region|plan|category)\b/i.test(
      query,
    ) ||
    /\bpivot\b|\bcross\s*tab\b|\bcrosstab\b/i.test(query)
  ) {
    return null;
  }

  const mode = parseRankingMode(query);
  if (!mode) return null;

  const metricKey = findMetricColumn(query, columns);
  if (!metricKey) return null;

  const requestedLimit = parseRankingLimit(query);
  const ranked = rows
    .map((row) => {
      const metricValue = toNumber(row[metricKey]);
      return metricValue === null
        ? null
        : {
            row,
            metricValue,
          };
    })
    .filter(
      (
        item,
      ): item is {
        row: QueryRow;
        metricValue: number;
      } => Boolean(item),
    )
    .sort((left, right) =>
      mode === "top"
        ? right.metricValue - left.metricValue
        : left.metricValue - right.metricValue,
    );

  if (ranked.length === 0) return null;

  const selected = ranked.slice(0, requestedLimit);
  const labelKey = findEntityLabelColumn(columns);
  const summaryNoun = labelKey?.toLowerCase().includes("company")
    ? "companies"
    : "rows";
  const insights = selected.slice(0, 2).map((entry, index) => {
    const labelValue =
      labelKey && entry.row[labelKey] !== undefined && entry.row[labelKey] !== null
        ? String(entry.row[labelKey])
        : `Row ${index + 1}`;
    return `${labelValue} · ${metricKey}: ${formatNumberForInsight(entry.metricValue)}`;
  });

  return {
    summary: `${mode === "top" ? "Top" : "Bottom"} ${selected.length} ${summaryNoun} by ${metricKey}.`,
    explanation:
      "Ranking was computed directly from numeric table values to ensure deterministic order.",
    insights,
    matchedRowIds: selected.map((entry) => entry.row.__rowId),
    plan: {
      version: 1,
      intent: "rank",
      sort: {
        column: metricKey,
        direction: mode === "top" ? "desc" : "asc",
      },
      limit: selected.length,
    },
    ui: {
      presentation: "table",
      sortBy: metricKey,
      sortDirection: mode === "top" ? "desc" : "asc",
      limit: selected.length,
      showGroupedMetricsPanel: false,
    },
    metadata: {
      deterministicIntent: `${mode}-ranking`,
      metricKey,
      limit: selected.length,
    },
  };
};

const buildGroupedMetrics = (
  rows: QueryRow[],
  groupBy: string,
  metricKey: string | null,
  query: string,
): AISearchGroupedSection[] => {
  if (!groupBy) return [];

  const aggregateMode = /average|avg|mean/i.test(query) ? "avg" : "sum";
  const buckets = new Map<
    string,
    {
      count: number;
      metricTotal: number;
    }
  >();

  rows.forEach((row) => {
    const groupValue = row[groupBy];
    const key =
      groupValue === null || groupValue === undefined || String(groupValue) === ""
        ? "(empty)"
        : String(groupValue);

    const existing = buckets.get(key) ?? { count: 0, metricTotal: 0 };
    existing.count += 1;

    if (metricKey) {
      const metricValue = toNumber(row[metricKey]);
      if (typeof metricValue === "number") {
        existing.metricTotal += metricValue;
      }
    }

    buckets.set(key, existing);
  });

  const rowsByGroup = Array.from(buckets.entries())
    .map(([key, value]) => {
      const metrics: AISearchGroupedMetric[] = [];
      if (metricKey) {
        const metricValue =
          aggregateMode === "avg" && value.count > 0
            ? value.metricTotal / value.count
            : value.metricTotal;

        metrics.push({
          key: `${aggregateMode}_${metricKey}`,
          label:
            aggregateMode === "avg"
              ? `Average ${metricKey}`
              : `Total ${metricKey}`,
          value: metricValue,
          format: /revenue|mrr|sales|amount|budget/i.test(metricKey)
            ? "currency"
            : "number",
        });
      }

      return {
        key,
        label: key,
        count: value.count,
        metrics,
      };
    })
    .sort((left, right) => (right.count ?? 0) - (left.count ?? 0));

  return [
    {
      groupBy,
      title: `Grouped by ${groupBy}`,
      rows: rowsByGroup,
    },
  ];
};

const buildFallbackResult = (
  query: string,
  model: string,
  rows: QueryRow[],
  columns: QueryColumn[],
): AISearchResult => {
  const lowerQuery = query.toLowerCase();
  const tokens = buildQueryTokens(query);
  const shouldFilterRows =
    /find|filter|where|show|with|list|rows|records|accounts|status/i.test(lowerQuery) &&
    tokens.length > 0;

  const matchedRows = shouldFilterRows
    ? rows.filter((row) => {
        const flattened = flattenValues(row).toLowerCase();
        return tokens.every((token) => flattened.includes(token));
      })
    : [];

  const groupByLevels = resolveGroupByColumns(lowerQuery, columns);
  const groupByColumn = groupByLevels[0] ?? findGroupByColumn(lowerQuery, columns);
  const metricColumn = findMetricColumn(lowerQuery, columns);
  const dateBucketUnit = parseDateBucketUnit(lowerQuery);
  const dateBucketColumn =
    dateBucketUnit && groupByLevels.length > 0
      ? resolveDateBucketColumn(lowerQuery, groupByLevels)
      : null;
  const topNPerGroup = parseTopNPerGroup(lowerQuery);
  const includeGrandTotal = parseIncludeGrandTotal(lowerQuery);
  const wantsPivotPresentation = /\bpivot\b|\bcross\s*tab\b|\bcrosstab\b/i.test(
    lowerQuery,
  );
  const groupedMetrics = groupByColumn
    ? buildGroupedMetrics(rows, groupByColumn, metricColumn, lowerQuery)
    : [];

  const insights: string[] = [
    `Rows analyzed: ${rows.length}`,
    `Columns available: ${columns.length}`,
  ];

  if (groupByColumn) {
    insights.push(`Generated grouped metrics by ${groupByColumn}.`);
  }
  if (metricColumn) {
    insights.push(`Detected numeric metric candidate: ${metricColumn}.`);
  }
  if (dateBucketColumn && dateBucketUnit) {
    insights.push(`Applied ${dateBucketUnit} date bucket on ${dateBucketColumn}.`);
  }
  if (typeof topNPerGroup === "number") {
    insights.push(`Limiting to top ${topNPerGroup} rows per group.`);
  }
  if (includeGrandTotal) {
    insights.push("Including grand total row in grouped metrics.");
  }
  if (shouldFilterRows) {
    insights.push(`Matched ${matchedRows.length} rows for the current query tokens.`);
  }

  return {
    summary:
      groupedMetrics.length > 0
        ? `Analyzed ${rows.length} rows and generated grouped metrics for ${groupByColumn}.`
        : `Analyzed ${rows.length} rows with model ${model}.`,
    explanation:
      "Deterministic fallback analytics was applied to keep results stable and actionable even when model output is unavailable or incomplete.",
    insights,
    groupedMetrics: groupedMetrics.length > 0 ? groupedMetrics : undefined,
    matchedRowIds: shouldFilterRows
      ? matchedRows.map((row) => row.__rowId)
      : undefined,
    plan:
      groupByColumn || shouldFilterRows || metricColumn
        ? {
            version: 1,
            intent: groupByColumn
              ? "group"
              : shouldFilterRows
                ? "filter"
                : "aggregate",
            presentation: groupByColumn
              ? wantsPivotPresentation
                ? "pivot"
                : "auto"
              : "table",
            groupBy: groupByLevels.length > 0 ? groupByLevels : undefined,
            dateBuckets:
              dateBucketColumn && dateBucketUnit
                ? [
                    {
                      column: dateBucketColumn,
                      unit: dateBucketUnit,
                    },
                  ]
                : undefined,
            metrics: metricColumn
              ? [
                  {
                    column: metricColumn,
                    aggregate: "sum",
                  },
                ]
              : undefined,
            limit:
              shouldFilterRows && matchedRows.length > 0
                ? matchedRows.length
                : undefined,
            topNPerGroup,
            includeGrandTotal: includeGrandTotal || undefined,
          }
        : undefined,
    ui: groupByColumn
      ? {
          presentation: wantsPivotPresentation ? "pivot" : "tree-group",
          groupBy: groupByColumn,
          groupByLevels: groupByLevels.length > 0 ? groupByLevels : undefined,
          topNPerGroup,
          includeGrandTotal: includeGrandTotal || undefined,
          expandGroups: true,
        }
      : {
          presentation: "table",
        },
    metadata: {
      provider: "fallback",
      queryTokens: tokens,
    },
  };
};

const detectQueryIntentSignals = (query: string): QueryIntentSignals => {
  const lowerQuery = query.toLowerCase();
  return {
    wantsGrouping:
      /\bgroup(?:ed)?\s+by\b|\bbreak\s+down\b|\bsegmen(?:t|ted)\b|\bby\s+(country|region|plan|product|owner)\b/i.test(
        lowerQuery,
      ),
    wantsRanking:
      /\btop\b|\bbottom\b|\bhighest\b|\blowest\b|\brank(?:ing)?\b|\border(?:ed)?\s+by\b/i.test(
        lowerQuery,
      ),
    wantsFiltering:
      /\bfilter\b|\bwhere\b|\bonly\b|\bwith\b|\bexclude\b|\binclude\b/i.test(
        lowerQuery,
      ),
    wantsMetrics:
      /\b(sum|total|avg|average|min|max|count|metric|metrics|mrr|revenue|sales|amount|seats)\b/i.test(
        lowerQuery,
      ),
    wantsPivot: /\bpivot\b|\bcross\s*tab\b|\bcrosstab\b/i.test(lowerQuery),
    wantsExplanation:
      /\bexplain\b|\binsight\b|\binsights\b|\bsummary\b|\banaly(?:s|z)e\b|\bwhy\b/i.test(
        lowerQuery,
      ),
  };
};

const hasGroupingCoverage = (result: AISearchResult): boolean => {
  if (Array.isArray(result.groupedMetrics) && result.groupedMetrics.length > 0) {
    return true;
  }
  if (Array.isArray(result.plan?.groupBy) && result.plan.groupBy.length > 0) {
    return true;
  }
  if (typeof result.ui?.groupBy === "string" && result.ui.groupBy.trim().length > 0) {
    return true;
  }
  if (Array.isArray(result.ui?.groupByLevels) && result.ui.groupByLevels.length > 0) {
    return true;
  }
  return result.ui?.presentation === "tree-group" || result.ui?.presentation === "pivot";
};

const hasRankingCoverage = (result: AISearchResult): boolean => {
  if (result.plan?.sort?.column) return true;
  if (typeof result.ui?.sortBy === "string" && result.ui.sortBy.trim().length > 0) {
    return true;
  }
  return Array.isArray(result.matchedRowIds) && result.matchedRowIds.length > 0;
};

const hasFilteringCoverage = (result: AISearchResult): boolean => {
  if (Array.isArray(result.plan?.filters) && result.plan.filters.length > 0) {
    return true;
  }
  return Array.isArray(result.matchedRowIds);
};

const hasNarrativeCoverage = (result: AISearchResult): boolean => {
  if (typeof result.summary === "string" && result.summary.trim().length > 0) {
    return true;
  }
  if (typeof result.explanation === "string" && result.explanation.trim().length > 0) {
    return true;
  }
  return Array.isArray(result.insights) && result.insights.length > 0;
};

const hasMetricCoverage = (result: AISearchResult): boolean => {
  if (Array.isArray(result.plan?.metrics) && result.plan.metrics.length > 0) {
    return true;
  }

  if (!Array.isArray(result.groupedMetrics)) return false;
  return result.groupedMetrics.some((section) =>
    section.rows.some(
      (row) => Array.isArray(row.metrics) && row.metrics.length > 0,
    ),
  );
};

const dedupeInsights = (
  ...insightGroups: Array<string[] | undefined>
): string[] | undefined => {
  const seen = new Set<string>();
  const merged: string[] = [];

  insightGroups.forEach((group) => {
    if (!Array.isArray(group)) return;
    group.forEach((insight) => {
      const normalized = insight.trim();
      if (normalized.length === 0) return;
      const key = normalized.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(normalized);
    });
  });

  return merged.length > 0 ? merged.slice(0, 10) : undefined;
};

const normalizeMatchedRowIds = (
  result: AISearchResult,
  rows: QueryRow[],
): {
  result: AISearchResult;
  droppedCount: number;
} => {
  if (!Array.isArray(result.matchedRowIds)) {
    return {
      result,
      droppedCount: 0,
    };
  }

  const validIdSet = new Set(rows.map((row) => String(row.__rowId)));
  const filtered = result.matchedRowIds.filter((id) => validIdSet.has(String(id)));
  const droppedCount = result.matchedRowIds.length - filtered.length;

  if (droppedCount === 0) {
    return {
      result,
      droppedCount: 0,
    };
  }

  return {
    result: {
      ...result,
      matchedRowIds: filtered.length > 0 ? filtered : undefined,
    },
    droppedCount,
  };
};

const assessResultQuality = (
  result: AISearchResult,
  intentSignals: QueryIntentSignals,
): ResultQualityAssessment => {
  let score = 0;
  const blockers: string[] = [];
  const notes: string[] = [];

  if (hasNarrativeCoverage(result)) {
    score += 2;
  } else {
    notes.push("missing_narrative");
  }

  if (result.plan) {
    score += 2;
  } else {
    notes.push("missing_plan");
  }

  if (result.ui?.presentation) {
    score += 1;
  }

  if (intentSignals.wantsGrouping) {
    if (hasGroupingCoverage(result)) {
      score += 2;
    } else {
      blockers.push("missing_grouping_structure");
    }
  }

  if (intentSignals.wantsRanking) {
    if (hasRankingCoverage(result)) {
      score += 2;
    } else {
      blockers.push("missing_ranking_structure");
    }
  }

  if (intentSignals.wantsFiltering) {
    if (hasFilteringCoverage(result)) {
      score += 1;
    } else {
      blockers.push("missing_filter_structure");
    }
  }

  if (intentSignals.wantsMetrics && hasMetricCoverage(result)) {
    score += 1;
  } else if (intentSignals.wantsMetrics) {
    notes.push("missing_metric_structure");
  }

  if (intentSignals.wantsPivot && result.ui?.presentation === "pivot") {
    score += 1;
  }

  if (intentSignals.wantsExplanation && hasNarrativeCoverage(result)) {
    score += 1;
  }

  return {
    score,
    blockers,
    notes,
  };
};

const mergeProviderWithFallback = (
  fallback: AISearchResult,
  aiResult: AISearchResult,
): AISearchResult => {
  return {
    ...fallback,
    ...aiResult,
    groupedMetrics: aiResult.groupedMetrics ?? fallback.groupedMetrics,
    matchedRowIds: aiResult.matchedRowIds ?? fallback.matchedRowIds,
    metadata: {
      ...(fallback.metadata ?? {}),
      ...(aiResult.metadata ?? {}),
    },
  };
};

const resolveResultWithSmartFallback = (params: {
  query: string;
  rows: QueryRow[];
  fallback: AISearchResult;
  aiResult: AISearchResult | null;
}): AISearchResult => {
  const { query, rows, fallback, aiResult } = params;
  const intentSignals = detectQueryIntentSignals(query);

  if (!aiResult) {
    return {
      ...fallback,
      metadata: {
        ...(fallback.metadata ?? {}),
        resolution: "fallback-no-provider-result",
        intentSignals,
      },
    };
  }

  const { result: normalizedAiResult, droppedCount } = normalizeMatchedRowIds(
    aiResult,
    rows,
  );
  const merged = mergeProviderWithFallback(fallback, normalizedAiResult);
  const quality = assessResultQuality(merged, intentSignals);

  if (quality.blockers.length > 0) {
    const fallbackInsights = dedupeInsights(
      normalizedAiResult.insights,
      fallback.insights,
      quality.blockers.map(
        (blocker) => `Smart fallback triggered: ${blocker.replace(/_/g, " ")}`,
      ),
    );

    return {
      ...fallback,
      summary: normalizedAiResult.summary ?? fallback.summary,
      explanation:
        "AI output was partially incomplete for this query, so deterministic fallback operations were applied for stable results.",
      insights: fallbackInsights,
      metadata: {
        ...(fallback.metadata ?? {}),
        ...(normalizedAiResult.metadata ?? {}),
        resolution: "smart-fallback",
        qualityScore: quality.score,
        qualityBlockers: quality.blockers,
        qualityNotes: quality.notes,
        droppedMatchedRowIds: droppedCount > 0 ? droppedCount : undefined,
        intentSignals,
      },
    };
  }

  return {
    ...merged,
    metadata: {
      ...(merged.metadata ?? {}),
      resolution: "ai-merged",
      qualityScore: quality.score,
      qualityBlockers: quality.blockers,
      qualityNotes: quality.notes,
      droppedMatchedRowIds: droppedCount > 0 ? droppedCount : undefined,
      intentSignals,
    },
  };
};

const applyDeterministicPostProcessing = (
  query: string,
  rows: QueryRow[],
  columns: QueryColumn[],
  result: AISearchResult,
): AISearchResult => {
  const deterministicRanking = buildDeterministicRankingResult(
    query,
    rows,
    columns,
  );

  if (!deterministicRanking) return result;

  return {
    ...result,
    summary: deterministicRanking.summary ?? result.summary,
    explanation: deterministicRanking.explanation ?? result.explanation,
    insights: deterministicRanking.insights ?? result.insights,
    matchedRowIds: deterministicRanking.matchedRowIds ?? result.matchedRowIds,
    plan: deterministicRanking.plan ?? result.plan,
    ui: {
      ...(result.ui ?? {}),
      ...(deterministicRanking.ui ?? {}),
    },
    metadata: {
      ...(result.metadata ?? {}),
      ...(deterministicRanking.metadata ?? {}),
    },
  };
};

const extractOutputText = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;

  if (typeof payload.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text;
  }

  const output = payload.output;
  if (!Array.isArray(output)) return null;

  for (const item of output) {
    if (!isRecord(item)) continue;
    const content = item.content;
    if (!Array.isArray(content)) continue;

    for (const contentItem of content) {
      if (!isRecord(contentItem)) continue;
      if (typeof contentItem.text === "string" && contentItem.text.trim()) {
        return contentItem.text;
      }
    }
  }

  return null;
};

const extractChatCompletionText = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;

  const choices = payload.choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;

  const firstChoice = choices[0];
  if (!isRecord(firstChoice)) return null;

  const message = firstChoice.message;
  if (!isRecord(message)) return null;

  const content = message.content;
  if (typeof content === "string" && content.trim()) return content;

  if (Array.isArray(content)) {
    const text = content
      .map((part) => {
        if (!isRecord(part)) return "";
        const value = part.text;
        return typeof value === "string" ? value : "";
      })
      .join("\n")
      .trim();
    return text.length > 0 ? text : null;
  }

  return null;
};

const extractGeminiText = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;
  const candidates = payload.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;

  const first = candidates[0];
  if (!isRecord(first)) return null;

  const content = first.content;
  if (!isRecord(content)) return null;

  const parts = content.parts;
  if (!Array.isArray(parts)) return null;

  const text = parts
    .map((part) => {
      if (!isRecord(part)) return "";
      return typeof part.text === "string" ? part.text : "";
    })
    .join("\n")
    .trim();

  return text.length > 0 ? text : null;
};

const extractFirstJsonObject = (text: string): string | null => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return text.slice(start, end + 1);
};

const parseJsonFromText = (text: string): unknown | null => {
  try {
    return JSON.parse(text);
  } catch {
    const candidate = extractFirstJsonObject(text);
    if (!candidate) return null;
    try {
      return JSON.parse(candidate);
    } catch {
      return null;
    }
  }
};

const sanitizeGroupedMetrics = (value: unknown): AISearchGroupedSection[] | undefined => {
  if (!Array.isArray(value)) return undefined;

  const sections = value
    .map((section) => {
      if (!isRecord(section)) return null;
      if (typeof section.groupBy !== "string") return null;
      const rows = Array.isArray(section.rows)
        ? section.rows
            .map((row) => {
              if (!isRecord(row) || typeof row.key !== "string") return null;

              const metrics = Array.isArray(row.metrics)
                ? row.metrics
                    .map((metric) => {
                      if (!isRecord(metric) || typeof metric.key !== "string") {
                        return null;
                      }

                      const label =
                        typeof metric.label === "string" && metric.label.trim().length > 0
                          ? metric.label
                          : metric.key;
                      const rawValue = metric.value;
                      const value =
                        typeof rawValue === "number" ||
                        typeof rawValue === "string" ||
                        rawValue === null
                          ? rawValue
                          : String(rawValue ?? "");
                      const format =
                        metric.format === "number" ||
                        metric.format === "currency" ||
                        metric.format === "percent" ||
                        metric.format === "string"
                          ? metric.format
                          : undefined;

                      const normalizedMetric: AISearchGroupedMetric = {
                        key: metric.key,
                        label,
                        value,
                        ...(format ? { format } : {}),
                      };
                      return normalizedMetric;
                    })
                    .filter(isDefined)
                : undefined;

              return {
                key: row.key,
                label: typeof row.label === "string" ? row.label : undefined,
                count:
                  typeof row.count === "number" && Number.isFinite(row.count)
                    ? row.count
                    : undefined,
                metrics,
              };
            })
            .filter(isDefined)
        : [];

      return {
        groupBy: section.groupBy,
        title: typeof section.title === "string" ? section.title : undefined,
        rows,
      };
    })
    .filter(isDefined);

  return sections.length > 0 ? sections : undefined;
};

const sanitizeAIQueryPlan = (
  value: unknown,
  columns: QueryColumn[],
): AIQueryPlan | undefined => {
  const validation = validateAIQueryPlan(value, {
    columns: columns.map((column) => ({
      key: column.key,
      label: column.label,
    })),
  });
  return validation.plan ?? undefined;
};

const sanitizeAISearchResult = (
  value: unknown,
  columns: QueryColumn[],
): AISearchResult | null => {
  if (!isRecord(value)) return null;

  const matchedRowIds = Array.isArray(value.matchedRowIds)
    ? value.matchedRowIds.filter(
        (id): id is string | number =>
          typeof id === "string" || typeof id === "number",
      )
    : undefined;

  return {
    summary: typeof value.summary === "string" ? value.summary : undefined,
    explanation:
      typeof value.explanation === "string" ? value.explanation : undefined,
    insights: Array.isArray(value.insights)
      ? value.insights.filter((insight): insight is string => typeof insight === "string")
      : undefined,
    groupedMetrics: sanitizeGroupedMetrics(value.groupedMetrics),
    matchedRowIds,
    plan: sanitizeAIQueryPlan(value.plan, columns),
    ui:
      isRecord(value.ui)
        ? {
            presentation:
              value.ui.presentation === "tree-group" ||
              value.ui.presentation === "pivot" ||
              value.ui.presentation === "table"
                ? value.ui.presentation
                : undefined,
            groupBy:
              typeof value.ui.groupBy === "string" ? value.ui.groupBy : undefined,
            groupByLevels: Array.isArray(value.ui.groupByLevels)
              ? value.ui.groupByLevels.filter(
                  (level): level is string =>
                    typeof level === "string" && level.trim().length > 0,
                )
              : undefined,
            sortBy:
              typeof value.ui.sortBy === "string" ? value.ui.sortBy : undefined,
            sortDirection:
              value.ui.sortDirection === "asc" || value.ui.sortDirection === "desc"
                ? value.ui.sortDirection
                : undefined,
            limit:
              typeof value.ui.limit === "number" &&
              Number.isFinite(value.ui.limit) &&
              value.ui.limit > 0
                ? Math.floor(value.ui.limit)
                : undefined,
            topNPerGroup:
              typeof value.ui.topNPerGroup === "number" &&
              Number.isFinite(value.ui.topNPerGroup) &&
              value.ui.topNPerGroup > 0
                ? Math.floor(value.ui.topNPerGroup)
                : undefined,
            includeGrandTotal:
              typeof value.ui.includeGrandTotal === "boolean"
                ? value.ui.includeGrandTotal
                : undefined,
            expandGroups:
              typeof value.ui.expandGroups === "boolean"
                ? value.ui.expandGroups
                : undefined,
            showGroupedMetricsPanel:
              typeof value.ui.showGroupedMetricsPanel === "boolean"
                ? value.ui.showGroupedMetricsPanel
                : undefined,
          }
        : undefined,
    metadata: isRecord(value.metadata) ? value.metadata : undefined,
  };
};

const parseProviderResult = (
  text: string | null,
  columns: QueryColumn[],
): AISearchResult | null => {
  if (!text) return null;
  const parsed = parseJsonFromText(text);
  if (!parsed) return null;
  return sanitizeAISearchResult(parsed, columns);
};

const buildProviderUserPayload = (input: ProviderInput): string => {
  const sampledRows = input.rows.slice(0, MAX_ROWS_FOR_MODEL);
  const payload: Record<string, unknown> = {
    query: input.query,
    columns: input.columns,
    rows: sampledRows,
  };
  if (isRecord(input.metadata)) {
    payload.metadata = input.metadata;
  }
  return JSON.stringify(payload);
};

const runOpenAI = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const payload = await postJsonWithTimeout(
    "https://api.openai.com/v1/responses",
    {
      model: input.model,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: ANALYTICS_SYSTEM_PROMPT,
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: buildProviderUserPayload(input),
            },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "rg_grid_ai_search",
          schema: {
            type: "object",
            additionalProperties: true,
            properties: {
              summary: { type: "string" },
              explanation: { type: "string" },
              insights: {
                type: "array",
                items: { type: "string" },
              },
              matchedRowIds: {
                type: "array",
                items: {
                  anyOf: [{ type: "string" }, { type: "number" }],
                },
              },
              groupedMetrics: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: true,
                },
              },
              plan: {
                type: "object",
                additionalProperties: true,
              },
              ui: {
                type: "object",
                additionalProperties: true,
              },
            },
            required: [],
          },
        },
      },
    },
    {
      Authorization: `Bearer ${apiKey}`,
    },
  );
  if (!payload) return null;

  const outputText = extractOutputText(payload);
  return parseProviderResult(outputText, input.columns);
};

const runGroq = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const payload = await postJsonWithTimeout(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: input.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: ANALYTICS_SYSTEM_PROMPT,
        },
        {
          role: "user",
          content: buildProviderUserPayload(input),
        },
      ],
    },
    {
      Authorization: `Bearer ${apiKey}`,
    },
  );
  if (!payload) return null;

  const outputText = extractChatCompletionText(payload);
  return parseProviderResult(outputText, input.columns);
};

const runGemini = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    input.model,
  )}:generateContent?key=${apiKey}`;

  const payload = await postJsonWithTimeout(
    endpoint,
    {
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `${ANALYTICS_SYSTEM_PROMPT}\n\n${buildProviderUserPayload(input)}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    },
    {},
  );
  if (!payload) return null;

  const outputText = extractGeminiText(payload);
  return parseProviderResult(outputText, input.columns);
};

const runHuggingFace = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.HUGGINGFACE_API_KEY;
  if (!apiKey) return null;

  const payload = await postJsonWithTimeout(
    "https://router.huggingface.co/v1/chat/completions",
    {
      model: input.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: ANALYTICS_SYSTEM_PROMPT,
        },
        {
          role: "user",
          content: buildProviderUserPayload(input),
        },
      ],
    },
    {
      Authorization: `Bearer ${apiKey}`,
    },
  );
  if (!payload) return null;

  const outputText = extractChatCompletionText(payload);
  return parseProviderResult(outputText, input.columns);
};

const runProvider = async (
  selection: ProviderSelection,
  input: ProviderInput,
): Promise<AISearchResult | null> => {
  if (selection.provider === "openai") {
    return runOpenAI(input);
  }
  if (selection.provider === "groq") {
    return runGroq(input);
  }
  if (selection.provider === "gemini") {
    return runGemini(input);
  }
  return runHuggingFace(input);
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AISearchResult | { error: string }>,
) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!enforceApiRateLimit(req, res)) {
    return;
  }

  const body = req.body as SearchRequestBody;
  const rawQuery = typeof body.query === "string" ? body.query.trim() : "";
  const query = rawQuery.slice(0, MAX_QUERY_LENGTH);
  const rawModel =
    typeof body.model === "string" && body.model.trim().length > 0
      ? body.model
      : DEFAULT_MODEL;

  if (!query) {
    return res.status(400).json({ error: "Query is required" });
  }

  const rows = normalizeRows(body.rows);
  const columns = normalizeColumns(body.columns);
  const clientMetadata = isRecord(body.metadata) ? body.metadata : undefined;

  if (rows.length === 0 && columns.length === 0) {
    return res.status(400).json({ error: "Rows or columns are required" });
  }

  const providerSelection = resolveProviderSelection(rawModel);
  const resolvedModelLabel = `${providerSelection.provider}/${providerSelection.model}`;

  const fallback = buildFallbackResult(query, resolvedModelLabel, rows, columns);
  let aiResult: AISearchResult | null = null;
  let providerError: string | null = null;

  try {
    aiResult = await runProvider(providerSelection, {
      query,
      model: providerSelection.model,
      rows,
      columns,
      metadata: clientMetadata,
    });
    if (!aiResult) {
      providerError = "provider-empty-result";
    }
  } catch {
    providerError = "provider-exception";
  }

  const resolved = resolveResultWithSmartFallback({
    query,
    rows,
    fallback,
    aiResult,
  });

  const withMetadata: AISearchResult = {
    ...resolved,
    metadata: {
      ...(resolved.metadata ?? {}),
      provider:
        typeof resolved.metadata?.provider === "string"
          ? resolved.metadata.provider
          : aiResult
            ? providerSelection.provider
            : "fallback",
      requestedProvider: providerSelection.provider,
      model: providerSelection.model,
      requestedModel: providerSelection.rawModel,
      providerError: providerError ?? undefined,
      queryWasTrimmed: query.length < rawQuery.length || undefined,
      clientMetadata,
      generatedAt: new Date().toISOString(),
    },
  };

  const finalized = applyDeterministicPostProcessing(
    query,
    rows,
    columns,
    withMetadata,
  );
  return res.status(200).json(finalized);
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "1mb",
    },
  },
};
