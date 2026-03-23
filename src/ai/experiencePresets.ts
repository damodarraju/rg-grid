import type { Column } from "../components/advancedTable";

type AnyRow = Record<string, unknown>;

export interface AIPromptEntry {
  label: string;
  prompt: string;
}

export interface AIPromptGroup {
  title: string;
  prompts: AIPromptEntry[];
}

export interface AIStatCard {
  label: string;
  value: string;
}

const PREFERRED_GROUP_COLUMNS = [
  "region",
  "industry",
  "plan",
  "status",
  "country",
  "owner",
];
const PREFERRED_NUMERIC_COLUMNS = ["mrr", "arr", "seats", "nps", "id"];
const PREFERRED_FILTER_COLUMNS = [
  "status",
  "plan",
  "health",
  "region",
  "industry",
];

const isNumeric = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const pickPreferred = (
  candidates: string[],
  preferences: string[],
): string | null => {
  const normalized = new Map(candidates.map((key) => [key.toLowerCase(), key]));
  for (const preferred of preferences) {
    const key = normalized.get(preferred.toLowerCase());
    if (key) return key;
  }
  return candidates[0] ?? null;
};

const detectNumericColumns = (rows: AnyRow[], keys: string[]): string[] =>
  keys.filter((key) => {
    const values = rows
      .map((row) => row[key])
      .filter((value) => value !== null && value !== undefined && value !== "");
    if (!values.length) return false;
    const numericCount = values.filter(isNumeric).length;
    return numericCount / values.length >= 0.8;
  });

const detectCategoricalColumns = (rows: AnyRow[], keys: string[]): string[] =>
  keys.filter((key) => {
    const values = rows
      .map((row) => row[key])
      .filter((value) => value !== null && value !== undefined && value !== "");
    if (!values.length) return false;
    return values.every((value) => typeof value === "string");
  });

const uniqueValues = (rows: AnyRow[], key: string, max = 12): string[] => {
  const values = new Set<string>();
  for (const row of rows) {
    const raw = row[key];
    if (raw === null || raw === undefined || raw === "") continue;
    values.add(String(raw));
    if (values.size >= max) break;
  }
  return [...values];
};

const median = (numbers: number[]): number | null => {
  if (!numbers.length) return null;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
};

const resolveColumnKeys = <T extends AnyRow>(
  columns: Column<T>[],
): string[] => columns.map((column) => String(column.key));

export function buildAIGridPromptGroups<T extends AnyRow>(
  rows: T[],
  columns: Column<T>[],
): AIPromptGroup[] {
  const normalizedRows = rows as AnyRow[];
  const keys = resolveColumnKeys(columns);
  const numericColumns = detectNumericColumns(normalizedRows, keys);
  const categoricalColumns = detectCategoricalColumns(normalizedRows, keys);

  const groupColumn = pickPreferred(categoricalColumns, PREFERRED_GROUP_COLUMNS);
  const sortColumn = pickPreferred(numericColumns, PREFERRED_NUMERIC_COLUMNS);
  const filterColumn = pickPreferred(categoricalColumns, PREFERRED_FILTER_COLUMNS);
  const filterValue = filterColumn
    ? uniqueValues(normalizedRows, filterColumn)[0]
    : null;

  const warningThreshold = sortColumn
    ? median(normalizedRows.map((row) => row[sortColumn]).filter(isNumeric))
    : null;

  const firstColumn = keys[0];
  const secondColumn = keys[1];
  const thirdColumn = keys[2];

  const transformPrompts = [
    groupColumn
      ? { label: `Group by ${groupColumn}`, prompt: `group by ${groupColumn}` }
      : null,
    sortColumn
      ? {
          label: `Sort ${sortColumn} descending`,
          prompt: `sort by ${sortColumn} descending`,
        }
      : null,
    filterColumn && filterValue
      ? {
          label: `Filter ${filterColumn} = ${filterValue}`,
          prompt: `show only ${filterValue} ${filterColumn}`,
        }
      : null,
    sortColumn && warningThreshold !== null
      ? {
          label: `Warn low ${sortColumn}`,
          prompt: `warn rows where ${sortColumn} < ${Math.round(warningThreshold)}`,
        }
      : null,
    { label: "Clear all", prompt: "clear all" },
  ].filter((entry): entry is AIPromptEntry => entry !== null);

  const insightPrompts: AIPromptEntry[] = [
    { label: "Explain this data", prompt: "explain this data" },
    { label: "Give me insights", prompt: "give me insights" },
    { label: "Find anomalies", prompt: "analyse and find anomalies" },
    { label: "Recommend actions", prompt: "what patterns should I know about" },
    { label: "Suggest rules", prompt: "suggest rules for this data" },
  ];

  const columnPrompts = [
    secondColumn
      ? {
          label: `${secondColumn} first`,
          prompt: `move ${secondColumn} column first`,
        }
      : null,
    secondColumn && thirdColumn
      ? {
          label: `${secondColumn} before ${thirdColumn}`,
          prompt: `put ${secondColumn} before ${thirdColumn}`,
        }
      : null,
    firstColumn && secondColumn
      ? {
          label: `${firstColumn}, then ${secondColumn}`,
          prompt: `show ${firstColumn} then ${secondColumn} first`,
        }
      : null,
    { label: "Reset column order", prompt: "clear columnOrder" },
  ].filter((entry): entry is AIPromptEntry => entry !== null);

  return [
    { title: "Transform", prompts: transformPrompts },
    { title: "Insights", prompts: insightPrompts },
    { title: "Columns", prompts: columnPrompts },
  ];
}

export function buildAIGridStats<T extends AnyRow>(
  rows: T[],
  columns: Column<T>[],
): AIStatCard[] {
  const normalizedRows = rows as AnyRow[];
  const keys = resolveColumnKeys(columns);
  const numericColumns = detectNumericColumns(normalizedRows, keys);
  const categoricalColumns = detectCategoricalColumns(normalizedRows, keys);
  const primaryNumeric = numericColumns[0] ?? null;
  const primaryCategory = categoricalColumns[0] ?? null;

  const totalRows = normalizedRows.length;
  const totalColumns = keys.length;
  const primaryNumericSum =
    primaryNumeric === null
      ? null
      : normalizedRows.reduce((sum, row) => {
          const value = row[primaryNumeric];
          return sum + (isNumeric(value) ? value : 0);
        }, 0);
  const primaryCategoryUnique =
    primaryCategory === null
      ? null
      : new Set(
          normalizedRows
            .map((row) => row[primaryCategory])
            .filter(
              (value): value is string =>
                typeof value === "string" && value.length > 0,
            ),
        ).size;

  return [
    { label: "Total Rows", value: totalRows.toLocaleString() },
    { label: "Columns", value: totalColumns.toLocaleString() },
    primaryCategory && primaryCategoryUnique !== null
      ? {
          label: `Unique ${primaryCategory}`,
          value: primaryCategoryUnique.toLocaleString(),
        }
      : null,
    primaryNumeric && primaryNumericSum !== null
      ? {
          label: `Total ${primaryNumeric.toUpperCase()}`,
          value: primaryNumericSum.toLocaleString(),
        }
      : null,
  ].filter((entry): entry is AIStatCard => entry !== null);
}
