import type { GridRow } from "../grid/rowModel";
import type { GridSchemaColumn } from "../grid/columnManager";
import {
  createDefaultProviderManager,
  type AIProviderName,
  type ProviderManager,
} from "./providerManager";
import { computeDatasetSummary } from "../insights/explainDataset";

export type SuggestionsEngineOptions = {
  provider?: AIProviderName;
  providerManager?: ProviderManager;
  maxSuggestions?: number;
  includeAI?: boolean;
  /** Include deterministic suggestions as a base/fallback. Default: true */
  includeDeterministic?: boolean;
};

const normalize = (value: string): string => value.trim().toLowerCase();

const dedupe = (suggestions: string[], max: number): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  suggestions.forEach((item) => {
    const normalized = normalize(item);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    result.push(item.trim());
  });

  return result.slice(0, max);
};

export const generateDeterministicSuggestions = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  maxSuggestions = 8,
): string[] => {
  const summary = computeDatasetSummary(rows, schema);

  const numericColumns = summary.columns.filter((column) => column.type === "number" && column.stats);
  const metricProfile = [...numericColumns].sort((left, right) => {
    const leftSum = left.stats?.sum ?? 0;
    const rightSum = right.stats?.sum ?? 0;
    return Math.abs(rightSum) - Math.abs(leftSum);
  })[0];
  const metricColumn = metricProfile?.column ?? null;

  const dimensionColumns = summary.columns
    .filter(
      (column): column is typeof column & { uniqueCount: number } =>
        column.type !== "number" && typeof column.uniqueCount === "number" && column.uniqueCount >= 2,
    )
    .sort((left, right) => left.uniqueCount - right.uniqueCount);

  const primaryDimension = dimensionColumns[0]?.column ?? null;
  const secondaryDimension = dimensionColumns[1]?.column ?? null;

  const suggestions: string[] = [];

  if (primaryDimension && metricColumn) {
    suggestions.push(`Top 10 ${primaryDimension} by ${metricColumn}`);
  }

  if (primaryDimension && metricColumn) {
    suggestions.push(`${metricColumn} by ${primaryDimension}`);
  }

  if (secondaryDimension && metricColumn) {
    suggestions.push(`Group by ${secondaryDimension} and show average ${metricColumn}`);
  }

  if (metricColumn && metricProfile?.stats) {
    const threshold = Math.max(1, Math.round(metricProfile.stats.max * 0.8));
    suggestions.push(`${metricColumn} > ${threshold}`);
  }

  if (primaryDimension) {
    const quarterBreakdown = summary.candidateBreakdowns.find(
      (breakdown) =>
        breakdown.agg === "count" &&
        breakdown.dimension.toLowerCase() === primaryDimension.toLowerCase(),
    );
    const topQuarter = quarterBreakdown?.rows[0]?.key ?? null;
    if (topQuarter) {
      suggestions.push(`Only for ${topQuarter}`);
    }
  }

  return dedupe(suggestions, maxSuggestions);
};

const parseAISuggestions = (raw: string): string[] => {
  const trimmed = raw.trim();

  const extractFromObject = (value: unknown): string[] => {
    if (!value || typeof value !== "object") return [];
    const record = value as Record<string, unknown>;

    if (Array.isArray(record.suggestions)) {
      return record.suggestions
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    }

    return [];
  };

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    }

    return extractFromObject(parsed);
  } catch {
    const objectStart = trimmed.indexOf("{");
    const objectEnd = trimmed.lastIndexOf("}");
    if (objectStart >= 0 && objectEnd > objectStart) {
      try {
        const sliced = trimmed.slice(objectStart, objectEnd + 1);
        const parsed = JSON.parse(sliced) as unknown;
        return extractFromObject(parsed);
      } catch {
        // no-op fallback below
      }
    }
  }

  return trimmed
    .split(/\n|\r/)
    .map((line) => line.replace(/^[-*\d.)\s]+/, "").trim())
    .filter(Boolean);
};

const looksLikeSQL = (value: string): boolean => {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return false;

  if (
    normalized.startsWith("insert") ||
    normalized.startsWith("update") ||
    normalized.startsWith("delete")
  ) {
    return true;
  }

  const hasFrom = normalized.includes(" from ");
  if ((normalized.startsWith("select") || normalized.startsWith("with")) && hasFrom) {
    return true;
  }

  const hasSqlClause =
    normalized.includes(" group by ") ||
    normalized.includes(" order by ") ||
    normalized.includes(" join ") ||
    normalized.includes(" having ") ||
    normalized.includes(" union ");

  if (hasFrom && hasSqlClause) return true;
  if (hasFrom && normalized.includes(" as ")) return true;

  return false;
};

export const generateQuerySuggestions = async (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  options: SuggestionsEngineOptions = {},
): Promise<string[]> => {
  const maxSuggestions = options.maxSuggestions ?? 8;
  const includeDeterministic = options.includeDeterministic ?? true;
  const base = includeDeterministic
    ? generateDeterministicSuggestions(rows, schema, maxSuggestions)
    : [];

  if (options.includeAI === false || rows.length === 0 || schema.length === 0) {
    return base;
  }

  const manager = options.providerManager ?? createDefaultProviderManager();
  const provider = options.provider ?? manager.getActiveProvider();
  const summary = computeDatasetSummary(rows, schema);

  const request = {
    systemPrompt: [
      "You are the RG Grid suggestions engine.",
      "Return JSON only with shape: { \"suggestions\": [\"...\"] }.",
      "Each suggestion must be a short executable analytics query for the same dataset schema.",
      "Do NOT output SQL. Use plain English prompts like: 'Group by <column> then sum(<metric>)', 'Top 10 <dimension> by <metric>', 'Filter <column> equals <value>', or 'Show 50'.",
      "Do not include markdown.",
    ].join("\n"),
    userPrompt: [
      "Generate useful next queries for this dataset summary.",
      `Schema: ${JSON.stringify(schema)}`,
      `Summary: ${JSON.stringify(summary)}`,
      ...(base.length > 0 ? [`Existing suggestions: ${JSON.stringify(base)}`] : []),
      "Return 4 suggestions max.",
    ].join("\n"),
    schema,
  };

  try {
    const raw = await manager.complete(request, provider);
    const aiSuggestions = parseAISuggestions(raw);
    const filteredAI = aiSuggestions.filter((item) => !looksLikeSQL(item));
    const combined = includeDeterministic ? [...base, ...filteredAI] : filteredAI;
    const result = dedupe(combined, maxSuggestions);
    return result.length > 0 ? result : includeDeterministic ? base : [];
  } catch {
    return includeDeterministic ? base : [];
  }
};
