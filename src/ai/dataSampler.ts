type AnyRow = Record<string, unknown>;

export interface DataSample {
  totalRows: number;
  sampledRows: number;
  columns: string[];
  columnStats: ColumnStat[];
  sample: AnyRow[];
}

export interface ColumnStat {
  column: string;
  type: "numeric" | "categorical" | "mixed";
  nullCount: number;
  uniqueCount: number;
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  topValues?: Array<{ value: string; count: number }>;
}

function isNumeric(value: unknown): value is number {
  return typeof value === "number" && !Number.isNaN(value);
}

function computeColumnStat(rows: AnyRow[], column: string): ColumnStat {
  const values = rows.map((row) => row[column]);
  const nonNull = values.filter(
    (value) => value !== null && value !== undefined && value !== "",
  );
  const nullCount = values.length - nonNull.length;
  const uniqueCount = new Set(nonNull.map(String)).size;

  const numericValues = nonNull.filter(isNumeric) as number[];
  const isAllNumeric =
    numericValues.length === nonNull.length && nonNull.length > 0;

  if (isAllNumeric) {
    const sorted = [...numericValues].sort((left, right) => left - right);
    const sum = sorted.reduce((total, value) => total + value, 0);
    const mid = Math.floor(sorted.length / 2);
    const median =
      sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid];

    return {
      column,
      type: "numeric",
      nullCount,
      uniqueCount,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      mean: Math.round(sum / sorted.length),
      median,
    };
  }

  const frequency = new Map<string, number>();
  nonNull.forEach((value) => {
    const key = String(value);
    frequency.set(key, (frequency.get(key) ?? 0) + 1);
  });
  const topValues = [...frequency.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([value, count]) => ({ value, count }));

  const hasAnyNumeric = numericValues.length > 0;

  return {
    column,
    type: hasAnyNumeric ? "mixed" : "categorical",
    nullCount,
    uniqueCount,
    topValues,
  };
}

/**
 * Builds a compact representative sample for insight/explain requests.
 * Uses a blend of anchored rows and evenly spaced rows.
 */
export function buildDataSample(
  rows: AnyRow[],
  columns: string[],
  maxSampleRows = 80,
): DataSample {
  const total = rows.length;
  if (total === 0) {
    return {
      totalRows: 0,
      sampledRows: 0,
      columns,
      columnStats: columns.map((column) => computeColumnStat([], column)),
      sample: [],
    };
  }

  const sampleSet = new Set<number>();
  const take = Math.min(maxSampleRows, total);

  for (let i = 0; i < Math.min(15, total); i += 1) sampleSet.add(i);
  for (let i = Math.max(0, total - 15); i < total; i += 1) sampleSet.add(i);

  while (sampleSet.size < take) {
    const remaining = take - sampleSet.size;
    const denominator = Math.max(remaining + 1, 1);
    const step = Math.max(1, Math.floor(total / denominator));
    for (let i = step; i < total && sampleSet.size < take; i += step) {
      sampleSet.add(i);
    }
    break;
  }

  const sample = [...sampleSet]
    .sort((left, right) => left - right)
    .slice(0, take)
    .map((index) => rows[index]);

  const columnStats = columns.map((column) => computeColumnStat(rows, column));

  return {
    totalRows: total,
    sampledRows: sample.length,
    columns,
    columnStats,
    sample,
  };
}
