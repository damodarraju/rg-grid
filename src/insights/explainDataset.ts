import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridRow } from "../grid/rowModel";
import {
  createDefaultProviderManager,
  type AIProviderName,
  type ProviderManager,
} from "../ai/providerManager";

export type ColumnExplanation = {
  column: string;
  type: GridSchemaColumn["type"];
  summary: string;
};

export type RevenueBreakdown = {
  key: string;
  revenue: number;
};

export type DatasetSummary = {
  totalRows: number;
  totalRevenue: number;
  revenueByCountry: RevenueBreakdown[];
  revenueByQuarter: RevenueBreakdown[];
  revenueColumn: string | null;
  countryColumn: string | null;
  quarterColumn: string | null;
};

export type DatasetExplanation = {
  overview: string[];
  columns: ColumnExplanation[];
  summary: DatasetSummary;
  analysis: string[];
  source: "deterministic" | "ai";
  modelOutput?: string | null;
};

export type ExplainDatasetOptions = {
  provider?: AIProviderName;
  providerManager?: ProviderManager;
  maxInsights?: number;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const normalize = (value: string): string => value.trim().toLowerCase();

const pickColumn = (
  schema: GridSchemaColumn[],
  candidates: string[],
): string | null => {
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

const summarizeNumericColumn = (rows: GridRow[], column: string): string => {
  const values = rows
    .map((row) => toNumber(row[column]))
    .filter((value): value is number => value !== null);

  if (values.length === 0) return "No numeric values found.";

  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = values.reduce((sum, value) => sum + value, 0) / values.length;
  return `min ${min.toLocaleString()}, max ${max.toLocaleString()}, avg ${avg.toFixed(2)}.`;
};

const summarizeStringColumn = (rows: GridRow[], column: string): string => {
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const key = String(row[column] ?? "(empty)");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  if (counts.size === 0) return "No values found.";

  const topValues = Array.from(counts.entries())
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([value, count]) => `${value} (${count})`)
    .join(", ");

  return `Top values: ${topValues}.`;
};

const aggregateRevenue = (
  rows: GridRow[],
  dimensionColumn: string,
  revenueColumn: string,
): RevenueBreakdown[] => {
  const buckets = new Map<string, number>();

  rows.forEach((row) => {
    const key = String(row[dimensionColumn] ?? "(empty)");
    const revenue = toNumber(row[revenueColumn]);
    if (revenue === null) return;
    buckets.set(key, (buckets.get(key) ?? 0) + revenue);
  });

  return Array.from(buckets.entries())
    .map(([key, revenue]) => ({ key, revenue }))
    .sort((left, right) => right.revenue - left.revenue);
};

const quarterOrder = (raw: string): number => {
  const match = normalize(raw).match(/q([1-4])/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Number(match[1]);
};

export const computeDatasetSummary = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
): DatasetSummary => {
  const revenueColumn = pickColumn(schema, ["revenue", "sales", "amount", "mrr"]);
  const countryColumn = pickColumn(schema, ["country", "region", "market"]);
  const quarterColumn = pickColumn(schema, ["quarter", "qtr"]);

  const totalRevenue = revenueColumn
    ? rows.reduce((sum, row) => sum + (toNumber(row[revenueColumn]) ?? 0), 0)
    : 0;

  const revenueByCountry =
    revenueColumn && countryColumn
      ? aggregateRevenue(rows, countryColumn, revenueColumn)
      : [];

  const revenueByQuarter =
    revenueColumn && quarterColumn
      ? aggregateRevenue(rows, quarterColumn, revenueColumn).sort(
          (left, right) => quarterOrder(left.key) - quarterOrder(right.key),
        )
      : [];

  return {
    totalRows: rows.length,
    totalRevenue,
    revenueByCountry,
    revenueByQuarter,
    revenueColumn,
    countryColumn,
    quarterColumn,
  };
};

const buildDeterministicAnalysis = (summary: DatasetSummary): string[] => {
  const analysis: string[] = [];

  if (summary.revenueByCountry.length > 0) {
    const topCountry = summary.revenueByCountry[0];
    analysis.push(
      `${topCountry.key} generates the highest revenue (${topCountry.revenue.toLocaleString()}).`,
    );
  }

  if (summary.revenueByQuarter.length >= 2) {
    let bestGrowth: { from: string; to: string; delta: number } | null = null;

    for (let i = 1; i < summary.revenueByQuarter.length; i += 1) {
      const prev = summary.revenueByQuarter[i - 1];
      const current = summary.revenueByQuarter[i];
      if (prev.revenue === 0) continue;
      const delta = (current.revenue - prev.revenue) / Math.abs(prev.revenue);

      if (!bestGrowth || delta > bestGrowth.delta) {
        bestGrowth = {
          from: prev.key,
          to: current.key,
          delta,
        };
      }
    }

    if (bestGrowth) {
      analysis.push(
        `Fastest quarterly growth is ${bestGrowth.from} to ${bestGrowth.to} (${(bestGrowth.delta * 100).toFixed(1)}%).`,
      );
    }
  }

  if (analysis.length === 0) {
    analysis.push("No high-confidence pattern was found for the current dataset summary.");
  }

  return analysis;
};

const parseAIAnalysis = (raw: string, maxInsights: number): string[] => {
  const trimmed = raw.trim();

  const extract = (value: unknown): string[] => {
    if (!value || typeof value !== "object") return [];
    const record = value as Record<string, unknown>;

    if (Array.isArray(record.analysis)) {
      return record.analysis
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, maxInsights);
    }

    return [];
  };

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, maxInsights);
    }

    const fromObject = extract(parsed);
    if (fromObject.length > 0) return fromObject;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(trimmed.slice(start, end + 1)) as unknown;
        const fromObject = extract(parsed);
        if (fromObject.length > 0) return fromObject;
      } catch {
        // no-op fallback below
      }
    }
  }

  return trimmed
    .split(/\n|\r/)
    .map((line) => line.replace(/^[-*\d.)\s]+/, "").trim())
    .filter(Boolean)
    .slice(0, maxInsights);
};

export const explainDataset = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
): DatasetExplanation => {
  const summary = computeDatasetSummary(rows, schema);

  const overview: string[] = [
    `Dataset contains ${summary.totalRows.toLocaleString()} rows.`,
    `Total revenue is ${summary.totalRevenue.toLocaleString()}.`,
  ];

  if (summary.revenueByCountry.length > 0) {
    const top = summary.revenueByCountry.slice(0, 3)
      .map((entry) => `${entry.key} (${entry.revenue.toLocaleString()})`)
      .join(", ");
    overview.push(`Top revenue markets: ${top}.`);
  }

  if (summary.revenueByQuarter.length > 0) {
    const byQuarter = summary.revenueByQuarter
      .map((entry) => `${entry.key}: ${entry.revenue.toLocaleString()}`)
      .join(", ");
    overview.push(`Revenue by quarter: ${byQuarter}.`);
  }

  const columns = schema.map((column) => {
    if (column.type === "number") {
      return {
        column: column.name,
        type: column.type,
        summary: summarizeNumericColumn(rows, column.name),
      };
    }

    if (column.type === "string") {
      return {
        column: column.name,
        type: column.type,
        summary: summarizeStringColumn(rows, column.name),
      };
    }

    return {
      column: column.name,
      type: column.type,
      summary: "Summary not available for this column type.",
    };
  });

  return {
    overview,
    columns,
    summary,
    analysis: buildDeterministicAnalysis(summary),
    source: "deterministic",
    modelOutput: null,
  };
};

export const explainDatasetWithAI = async (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  options: ExplainDatasetOptions = {},
): Promise<DatasetExplanation> => {
  const maxInsights = options.maxInsights ?? 3;
  const base = explainDataset(rows, schema);

  if (rows.length === 0 || schema.length === 0) {
    return base;
  }

  const manager = options.providerManager ?? createDefaultProviderManager();
  const provider = options.provider ?? manager.getActiveProvider();

  const request = {
    systemPrompt: [
      "You are the RG Grid dataset explanation engine.",
      "Return JSON only.",
      "Shape: { \"analysis\": [\"short sentence\", \"short sentence\"] }",
      "Provide concise business insights from summary statistics.",
    ].join("\n"),
    userPrompt: [
      "Explain this dataset summary.",
      `Summary: ${JSON.stringify(base.summary)}`,
      "Focus on highest revenue market and quarter trend.",
      `Return up to ${maxInsights} lines.`,
    ].join("\n"),
    schema,
  };

  try {
    const raw = await manager.complete(request, provider);
    const analysis = parseAIAnalysis(raw, maxInsights);

    if (analysis.length === 0) {
      return base;
    }

    return {
      ...base,
      analysis,
      source: "ai",
      modelOutput: raw,
    };
  } catch {
    return base;
  }
};
