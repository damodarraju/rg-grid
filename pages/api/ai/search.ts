import type { NextApiRequest, NextApiResponse } from "next";
import type {
  AISearchGroupedMetric,
  AISearchGroupedSection,
  AISearchResult,
} from "@/features/ai/types";

type SearchRequestBody = {
  query?: unknown;
  model?: unknown;
  rows?: unknown;
  columns?: unknown;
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
};

const MAX_ROWS_FOR_MODEL = 120;
const DEFAULT_MODEL = "gpt-5-mini";
const DEFAULT_RANK_LIMIT = 10;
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

const ANALYTICS_SYSTEM_PROMPT =
  "You are an analytics assistant for RGGrid. Respond with strict JSON only: {summary, explanation, insights, matchedRowIds, groupedMetrics, ui}. ui may include {presentation: 'tree-group'|'table', groupBy, groupByLevels, sortBy, sortDirection, limit, expandGroups}. Keep output concise and deterministic.";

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

const findGroupByColumn = (query: string, columns: QueryColumn[]): string | null => {
  const match = query.match(/group(?:ed)?\s+by\s+([a-z0-9_.-]+)/i);
  const candidate = match?.[1]?.trim().toLowerCase();

  if (candidate) {
    const direct = columns.find((column) => column.key.toLowerCase() === candidate);
    if (direct) return direct.key;

    const fuzzy = columns.find((column) => {
      const normalized = column.key.toLowerCase();
      return normalized.includes(candidate) || candidate.includes(normalized);
    });
    if (fuzzy) return fuzzy.key;
  }

  return null;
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
        .trim()
        .toLowerCase(),
    )
    .filter(
      (token) =>
        token.length > 0 &&
        token !== "data" &&
        token !== "dataset" &&
        token !== "rows" &&
        token !== "records",
    );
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

  const groupByColumn = findGroupByColumn(lowerQuery, columns);
  const groupByLevels = parseGroupByCandidates(lowerQuery);
  const metricColumn = findMetricColumn(lowerQuery, columns);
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
  if (shouldFilterRows) {
    insights.push(`Matched ${matchedRows.length} rows for the current query tokens.`);
  }

  return {
    summary:
      groupedMetrics.length > 0
        ? `Analyzed ${rows.length} rows and generated grouped metrics for ${groupByColumn}.`
        : `Analyzed ${rows.length} rows with model ${model}.`,
    explanation:
      "Fallback analytics was used because a provider response was unavailable. Configure OPENAI_API_KEY, GROQ_API_KEY, GEMINI_API_KEY, or HUGGINGFACE_API_KEY for LLM-generated summaries.",
    insights,
    groupedMetrics: groupedMetrics.length > 0 ? groupedMetrics : undefined,
    matchedRowIds: shouldFilterRows
      ? matchedRows.map((row) => row.__rowId)
      : undefined,
    ui: groupByColumn
      ? {
          presentation: "tree-group",
          groupBy: groupByColumn,
          groupByLevels,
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

const sanitizeAISearchResult = (value: unknown): AISearchResult | null => {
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
    ui:
      isRecord(value.ui)
        ? {
            presentation:
              value.ui.presentation === "tree-group" || value.ui.presentation === "table"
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

const parseProviderResult = (text: string | null): AISearchResult | null => {
  if (!text) return null;
  const parsed = parseJsonFromText(text);
  if (!parsed) return null;
  return sanitizeAISearchResult(parsed);
};

const buildProviderUserPayload = (input: ProviderInput): string => {
  const sampledRows = input.rows.slice(0, MAX_ROWS_FOR_MODEL);
  return JSON.stringify({
    query: input.query,
    columns: input.columns,
    rows: sampledRows,
  });
};

const runOpenAI = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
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
            },
            required: [],
          },
        },
      },
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as unknown;
  const outputText = extractOutputText(payload);
  return parseProviderResult(outputText);
};

const runGroq = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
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
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as unknown;
  const outputText = extractChatCompletionText(payload);
  return parseProviderResult(outputText);
};

const runGemini = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    input.model,
  )}:generateContent?key=${apiKey}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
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
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as unknown;
  const outputText = extractGeminiText(payload);
  return parseProviderResult(outputText);
};

const runHuggingFace = async (input: ProviderInput): Promise<AISearchResult | null> => {
  const apiKey = process.env.HUGGINGFACE_API_KEY;
  if (!apiKey) return null;

  const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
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
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as unknown;
  const outputText = extractChatCompletionText(payload);
  return parseProviderResult(outputText);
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
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body as SearchRequestBody;
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const rawModel =
    typeof body.model === "string" && body.model.trim().length > 0
      ? body.model
      : DEFAULT_MODEL;

  if (!query) {
    return res.status(400).json({ error: "Query is required" });
  }

  const rows = normalizeRows(body.rows);
  const columns = normalizeColumns(body.columns);

  if (rows.length === 0) {
    return res.status(400).json({ error: "Rows are required" });
  }

  const providerSelection = resolveProviderSelection(rawModel);
  const resolvedModelLabel = `${providerSelection.provider}/${providerSelection.model}`;

  const fallback = buildFallbackResult(query, resolvedModelLabel, rows, columns);

  try {
    const aiResult = await runProvider(providerSelection, {
      query,
      model: providerSelection.model,
      rows,
      columns,
    });

    const merged: AISearchResult = aiResult
      ? {
          ...fallback,
          ...aiResult,
          groupedMetrics: aiResult.groupedMetrics ?? fallback.groupedMetrics,
          matchedRowIds: aiResult.matchedRowIds ?? fallback.matchedRowIds,
          metadata: {
            ...(fallback.metadata ?? {}),
            ...(aiResult.metadata ?? {}),
            provider: providerSelection.provider,
            model: providerSelection.model,
            requestedModel: providerSelection.rawModel,
          },
        }
      : {
          ...fallback,
          metadata: {
            ...(fallback.metadata ?? {}),
            provider: "fallback",
            requestedProvider: providerSelection.provider,
            model: providerSelection.model,
            requestedModel: providerSelection.rawModel,
          },
        };

    const finalized = applyDeterministicPostProcessing(
      query,
      rows,
      columns,
      merged,
    );
    return res.status(200).json(finalized);
  } catch {
    const fallbackWithMetadata: AISearchResult = {
      ...fallback,
      metadata: {
        ...(fallback.metadata ?? {}),
        provider: "fallback",
        requestedProvider: providerSelection.provider,
        model: providerSelection.model,
        requestedModel: providerSelection.rawModel,
      },
    };
    const finalized = applyDeterministicPostProcessing(
      query,
      rows,
      columns,
      fallbackWithMetadata,
    );
    return res.status(200).json(finalized);
  }
}
