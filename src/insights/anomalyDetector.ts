import type { GridRow } from "../grid/rowModel";

export type AnomalyType = "spike" | "drop" | "outlier";

export type Anomaly = {
  column: string;
  rowIndex: number;
  value: number;
  zScore: number;
  type: AnomalyType;
  message: string;
  row: GridRow;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const getNumericColumns = (rows: GridRow[]): string[] => {
  const columns = new Set<string>();
  rows.forEach((row) => {
    Object.entries(row).forEach(([key, value]) => {
      if (toNumber(value) !== null) {
        columns.add(key);
      }
    });
  });
  return Array.from(columns);
};

const mean = (values: number[]): number => {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const stdDev = (values: number[], avg: number): number => {
  if (values.length === 0) return 0;
  const variance =
    values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
};

export type DetectAnomaliesOptions = {
  zScoreThreshold?: number;
  deltaThreshold?: number;
  columns?: string[];
};

export const detectAnomalies = (
  rows: GridRow[],
  options: DetectAnomaliesOptions = {},
): Anomaly[] => {
  if (rows.length === 0) return [];

  const zScoreThreshold = options.zScoreThreshold ?? 2;
  const deltaThreshold = options.deltaThreshold ?? 0.4;
  const numericColumns = options.columns ?? getNumericColumns(rows);
  const anomalies: Anomaly[] = [];

  numericColumns.forEach((column) => {
    const values: number[] = [];
    rows.forEach((row) => {
      const numeric = toNumber(row[column]);
      if (numeric !== null) values.push(numeric);
    });

    if (values.length < 3) return;

    const avg = mean(values);
    const deviation = stdDev(values, avg);
    if (deviation === 0) return;

    rows.forEach((row, index) => {
      const numeric = toNumber(row[column]);
      if (numeric === null) return;

      const zScore = (numeric - avg) / deviation;
      if (Math.abs(zScore) >= zScoreThreshold) {
        const type: AnomalyType = zScore > 0 ? "spike" : "drop";
        anomalies.push({
          column,
          rowIndex: index,
          value: numeric,
          zScore,
          type,
          message: `${column} ${type} detected at row ${index + 1} (z=${zScore.toFixed(2)}).`,
          row,
        });
      }

      if (index === 0) return;
      const previous = toNumber(rows[index - 1][column]);
      if (previous === null || previous === 0) return;
      const delta = (numeric - previous) / Math.abs(previous);
      if (Math.abs(delta) >= deltaThreshold) {
        const type: AnomalyType = delta > 0 ? "spike" : "drop";
        anomalies.push({
          column,
          rowIndex: index,
          value: numeric,
          zScore,
          type,
          message: `${column} ${type} vs previous row (${(delta * 100).toFixed(1)}%).`,
          row,
        });
      }
    });
  });

  const seen = new Set<string>();
  return anomalies.filter((anomaly) => {
    const key = `${anomaly.column}:${anomaly.rowIndex}:${anomaly.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
