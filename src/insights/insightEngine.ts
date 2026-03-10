import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridRow } from "../grid/rowModel";
import { detectAnomalies, type Anomaly } from "./anomalyDetector";
import { explainDataset, type DatasetExplanation } from "./explainDataset";

export type InsightReport = {
  insights: string[];
  anomalies: Anomaly[];
  explanation: DatasetExplanation;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const pickColumn = (schema: GridSchemaColumn[], candidates: string[]): string | null => {
  const lowered = schema.map((column) => ({
    source: column.name,
    lower: column.name.toLowerCase(),
  }));

  for (const candidate of candidates) {
    const found = lowered.find((column) => column.lower.includes(candidate));
    if (found) return found.source;
  }

  return null;
};

const aggregateByKey = (
  rows: GridRow[],
  keyColumn: string,
  metricColumn: string,
): Array<{ key: string; value: number }> => {
  const buckets = new Map<string, number>();

  rows.forEach((row) => {
    const key = String(row[keyColumn] ?? "(empty)");
    const metric = toNumber(row[metricColumn]);
    if (metric === null) return;
    buckets.set(key, (buckets.get(key) ?? 0) + metric);
  });

  return Array.from(buckets.entries()).map(([key, value]) => ({ key, value }));
};

const quarterOrderValue = (raw: string): number => {
  const normalized = raw.trim().toLowerCase();
  const match = normalized.match(/q([1-4])/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Number(match[1]);
};

const calculateQuarterlyGrowthInsight = (
  rows: GridRow[],
  quarterColumn: string,
  metricColumn: string,
): string | null => {
  const grouped = aggregateByKey(rows, quarterColumn, metricColumn)
    .sort((left, right) => quarterOrderValue(left.key) - quarterOrderValue(right.key));

  if (grouped.length < 2) return null;

  const first = grouped[0];
  const last = grouped[grouped.length - 1];
  if (first.value === 0) return null;

  const growth = ((last.value - first.value) / Math.abs(first.value)) * 100;
  return `Quarterly growth moved from ${first.key} to ${last.key}: ${growth.toFixed(1)}%.`;
};

export const generateInsights = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
): InsightReport => {
  const insights: string[] = [];
  const explanation = explainDataset(rows, schema);

  const customerColumn = pickColumn(schema, ["customer", "client", "account"]);
  const countryColumn = pickColumn(schema, ["country", "region", "market"]);
  const quarterColumn = pickColumn(schema, ["quarter", "qtr"]);
  const revenueColumn = pickColumn(schema, ["revenue", "sales", "amount", "mrr"]);

  if (customerColumn && revenueColumn) {
    const customerRevenue = aggregateByKey(rows, customerColumn, revenueColumn).sort(
      (left, right) => right.value - left.value,
    );
    const top = customerRevenue[0];
    if (top) {
      insights.push(
        `${top.key} is the top customer by ${revenueColumn} at ${top.value.toLocaleString()}.`,
      );
    }
  }

  if (countryColumn && revenueColumn) {
    const byCountry = aggregateByKey(rows, countryColumn, revenueColumn).sort(
      (left, right) => right.value - left.value,
    );
    const topCountry = byCountry[0];
    const lowestCountry = byCountry[byCountry.length - 1];

    if (topCountry) {
      insights.push(
        `${topCountry.key} generates the highest ${revenueColumn} (${topCountry.value.toLocaleString()}).`,
      );
    }

    if (lowestCountry && lowestCountry.key !== topCountry?.key) {
      insights.push(
        `${lowestCountry.key} is the lowest performing region by ${revenueColumn} (${lowestCountry.value.toLocaleString()}).`,
      );
    }
  }

  if (quarterColumn && revenueColumn) {
    const growthInsight = calculateQuarterlyGrowthInsight(
      rows,
      quarterColumn,
      revenueColumn,
    );
    if (growthInsight) {
      insights.push(growthInsight);
    }
  }

  if (insights.length === 0) {
    insights.push("No high-confidence business insight detected for the current dataset shape.");
  }

  const anomalies = detectAnomalies(rows, {
    zScoreThreshold: 2,
    deltaThreshold: 0.45,
  });

  return {
    insights,
    anomalies,
    explanation,
  };
};
