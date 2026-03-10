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
};

const normalize = (value: string): string => value.trim().toLowerCase();

const pickColumn = (schema: GridSchemaColumn[], candidates: string[]): string | null => {
  const lowered = schema.map((column) => ({
    source: column.name,
    lower: normalize(column.name),
  }));

  for (const candidate of candidates) {
    const found = lowered.find((column) => column.lower.includes(candidate));
    if (found) return found.source;
  }

  return null;
};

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

  const revenueColumn = summary.revenueColumn ?? pickColumn(schema, ["revenue", "sales", "amount", "mrr"]);
  const ordersColumn = pickColumn(schema, ["orders", "order", "quantity", "count"]);
  const customerColumn = pickColumn(schema, ["customer", "client", "account"]);
  const countryColumn = summary.countryColumn ?? pickColumn(schema, ["country", "region", "market"]);
  const quarterColumn = summary.quarterColumn ?? pickColumn(schema, ["quarter", "qtr"]);
  const segmentColumn = pickColumn(schema, ["segment", "tier"]);
  const channelColumn = pickColumn(schema, ["channel"]);

  const suggestions: string[] = [];

  if (customerColumn && revenueColumn) {
    suggestions.push(`Top 10 ${customerColumn} by ${revenueColumn}`);
  }

  if (countryColumn && revenueColumn) {
    suggestions.push(`${revenueColumn} by ${countryColumn}`);
  }

  if (quarterColumn && ordersColumn) {
    suggestions.push(`${ordersColumn} by ${quarterColumn}`);
  }

  if (segmentColumn && revenueColumn) {
    suggestions.push(`Group by ${segmentColumn} and show average ${revenueColumn}`);
  }

  if (channelColumn && revenueColumn) {
    suggestions.push(`Show ${revenueColumn} by ${channelColumn}`);
  }

  if (revenueColumn) {
    suggestions.push(`${revenueColumn} > 25000`);
  }

  if (summary.revenueByQuarter.length > 0) {
    const strongestQuarter = summary.revenueByQuarter[0]?.key;
    if (strongestQuarter) {
      suggestions.push(`Only for ${strongestQuarter}`);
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

export const generateQuerySuggestions = async (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  options: SuggestionsEngineOptions = {},
): Promise<string[]> => {
  const maxSuggestions = options.maxSuggestions ?? 8;
  const base = generateDeterministicSuggestions(rows, schema, maxSuggestions);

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
      "Do not include markdown.",
    ].join("\n"),
    userPrompt: [
      "Generate useful next queries for this dataset summary.",
      `Schema: ${JSON.stringify(schema)}`,
      `Summary: ${JSON.stringify(summary)}`,
      `Existing suggestions: ${JSON.stringify(base)}`,
      "Return 4 suggestions max.",
    ].join("\n"),
    schema,
  };

  try {
    const raw = await manager.complete(request, provider);
    const aiSuggestions = parseAISuggestions(raw);
    return dedupe([...base, ...aiSuggestions], maxSuggestions);
  } catch {
    return base;
  }
};
