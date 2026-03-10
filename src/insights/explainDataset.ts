import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridRow } from "../grid/rowModel";

export type ColumnExplanation = {
  column: string;
  type: GridSchemaColumn["type"];
  summary: string;
};

export type DatasetExplanation = {
  overview: string[];
  columns: ColumnExplanation[];
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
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

export const explainDataset = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
): DatasetExplanation => {
  const overview: string[] = [
    `Dataset contains ${rows.length.toLocaleString()} rows.`,
    `Schema contains ${schema.length.toLocaleString()} columns.`,
  ];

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
  };
};
