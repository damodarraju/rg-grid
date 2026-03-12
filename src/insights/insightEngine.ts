import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridRow } from "../grid/rowModel";
import {
  createDefaultProviderManager,
  type AIProviderName,
  type ProviderManager,
} from "../ai/providerManager";
import { detectAnomalies, type Anomaly } from "./anomalyDetector";
import { computeDatasetSummary, explainDataset, type DatasetSummary } from "./explainDataset";

export type InsightReport = {
  overview: string[];
  insights: string[];
  recommendedQuestions?: string[];
  caveats?: string[];
  anomalies: Anomaly[];
  summary: DatasetSummary;
  source: "deterministic" | "ai";
  modelOutput?: string | null;
};

export const generateInsights = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
): InsightReport => {
  const insights: string[] = [];
  const explanation = explainDataset(rows, schema);
  const summary = explanation.summary;

  const topMetric = summary.columns
    .filter(
      (column): column is typeof column & { stats: NonNullable<typeof column.stats> } =>
        column.type === "number" && Boolean(column.stats),
    )
    .sort((left, right) => Math.abs((right.stats?.sum ?? 0) as number) - Math.abs((left.stats?.sum ?? 0) as number))
    .at(0);

  if (topMetric?.stats) {
    insights.push(
      `${topMetric.column} ranges from ${topMetric.stats.min.toLocaleString()} to ${topMetric.stats.max.toLocaleString()} (avg ${topMetric.stats.avg.toFixed(2)}).`,
    );
  }

  const topSumBreakdown = summary.candidateBreakdowns.find(
    (breakdown) => breakdown.agg === "sum" && breakdown.rows.length > 0,
  );
  if (topSumBreakdown?.metric) {
    const topRow = topSumBreakdown.rows[0];
    insights.push(
      `Top ${topSumBreakdown.dimension} by sum(${topSumBreakdown.metric}): ${topRow.key} (${topRow.value.toLocaleString()}).`,
    );
  }

  const topAvgBreakdown = summary.candidateBreakdowns.find(
    (breakdown) => breakdown.agg === "avg" && breakdown.rows.length > 0,
  );
  if (topAvgBreakdown?.metric) {
    const topRow = topAvgBreakdown.rows[0];
    insights.push(
      `Top ${topAvgBreakdown.dimension} by avg(${topAvgBreakdown.metric}): ${topRow.key} (${topRow.value.toFixed(2)}).`,
    );
  }

  const topCountBreakdown = summary.candidateBreakdowns.find(
    (breakdown) => breakdown.agg === "count" && breakdown.rows.length > 0,
  );
  if (topCountBreakdown) {
    const topRow = topCountBreakdown.rows[0];
    insights.push(
      `Most common ${topCountBreakdown.dimension}: ${topRow.key} (${topRow.value.toLocaleString()} rows).`,
    );
  }

  if (insights.length === 0) {
    insights.push("No high-confidence business insight detected for the current dataset shape.");
  }

  const anomalies = detectAnomalies(rows, {
    zScoreThreshold: 2,
    deltaThreshold: 0.45,
  });

  return {
    overview: explanation.overview,
    insights: insights.slice(0, 6),
    anomalies,
    summary,
    source: "deterministic",
    modelOutput: null,
  };
};

export type GenerateInsightsWithAIOptions = {
  provider?: AIProviderName;
  providerManager?: ProviderManager;
  maxInsights?: number;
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

const parseJsonObject = (value: string): Record<string, unknown> => {
  const cleaned = unwrapCodeBlock(value);
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // fallback below
  }

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("AI response did not contain a JSON object.");
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("AI response JSON must be an object.");
  }
  return parsed as Record<string, unknown>;
};

const asStringArray = (value: unknown, max: number): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, max);
};

const buildAnomalySummary = (anomalies: Anomaly[]): {
  count: number;
  byColumn: Array<{ column: string; count: number }>;
  topMessages: string[];
} => {
  const counts = new Map<string, number>();
  anomalies.forEach((anomaly) => {
    counts.set(anomaly.column, (counts.get(anomaly.column) ?? 0) + 1);
  });

  return {
    count: anomalies.length,
    byColumn: Array.from(counts.entries())
      .map(([column, count]) => ({ column, count }))
      .sort((left, right) => right.count - left.count)
      .slice(0, 5),
    topMessages: anomalies.slice(0, 6).map((anomaly) => anomaly.message),
  };
};

export const generateInsightsWithAI = async (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  options: GenerateInsightsWithAIOptions = {},
): Promise<InsightReport> => {
  const maxInsights = options.maxInsights ?? 6;
  const maxOverview = 4;
  const maxQuestions = 4;
  const maxCaveats = 3;

  if (rows.length === 0 || schema.length === 0) {
    throw new Error("No dataset rows available to analyze.");
  }

  const summary = computeDatasetSummary(rows, schema);
  const anomalies = detectAnomalies(rows, {
    zScoreThreshold: 2,
    deltaThreshold: 0.45,
  });

  const manager = options.providerManager ?? createDefaultProviderManager();
  const provider = options.provider ?? manager.getActiveProvider();

  const request = {
    systemPrompt: [
      "You are the RG Grid insights engine.",
      "Return a single JSON object only (no markdown, no HTML).",
      "Do not invent numbers. Use only the provided schema + statistics.",
      "Keep each bullet short (1 sentence).",
      "Output shape:",
      "{",
      '  \"overview\": [\"...\"],',
      '  \"insights\": [\"...\"],',
      '  \"recommendedQuestions\": [\"...\"],',
      '  \"caveats\": [\"...\"]',
      "}",
      `Limits: overview<=${maxOverview}, insights<=${maxInsights}, recommendedQuestions<=${maxQuestions}, caveats<=${maxCaveats}.`,
    ].join("\n"),
    userPrompt: [
      "Analyze the CURRENT VIEW of this dataset (after filters).",
      "Return practical insights that a business user would care about.",
      `Schema: ${JSON.stringify(schema)}`,
      `Summary stats: ${JSON.stringify(summary)}`,
      `Anomalies summary: ${JSON.stringify(buildAnomalySummary(anomalies))}`,
      "Requirements:",
      "- overview: 2-4 bullets describing what this data represents + key totals.",
      "- insights: 4-6 bullets highlighting patterns, leaders/laggards, trends (use the most relevant columns and metrics from the schema).",
      "- recommendedQuestions: 4 executable follow-up queries for this schema (use words like group, filter, top, by).",
      "- caveats: data limitations/quality warnings if any (0-3).",
    ].join("\n"),
    schema,
  };

  const raw = await manager.complete(request, provider);
  const parsed = parseJsonObject(raw);

  const overview = asStringArray(parsed.overview, maxOverview);
  const insights = asStringArray(parsed.insights ?? parsed.analysis ?? parsed.takeaways, maxInsights);
  const recommendedQuestions = asStringArray(
    parsed.recommendedQuestions ?? parsed.questions,
    maxQuestions,
  );
  const caveats = asStringArray(parsed.caveats ?? parsed.warnings, maxCaveats);

  if (overview.length === 0 || insights.length === 0) {
    throw new Error("AI returned an empty insights payload.");
  }

  return {
    overview,
    insights,
    recommendedQuestions,
    caveats,
    anomalies,
    summary,
    source: "ai",
    modelOutput: raw,
  };
};
