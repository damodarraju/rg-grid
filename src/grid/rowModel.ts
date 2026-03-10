import type { GridCommand } from "./gridCommands";

export type GridRow = Record<string, unknown>;

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (value instanceof Date) return value.getTime();
  return null;
};

const toDateMs = (value: unknown): number | null => {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return null;
};

const normalizeText = (value: unknown): string =>
  typeof value === "string" ? value.trim().toLowerCase() : String(value ?? "").toLowerCase();

export const readCellValue = (row: GridRow, column: string): unknown => row[column];

export const compareCellValues = (
  left: unknown,
  right: unknown,
  direction: GridCommand extends { type: "sort"; direction: infer D } ? D : "asc" | "desc",
): number => {
  const leftNumber = toNumber(left);
  const rightNumber = toNumber(right);
  if (leftNumber !== null && rightNumber !== null) {
    return direction === "asc" ? leftNumber - rightNumber : rightNumber - leftNumber;
  }

  const leftDate = toDateMs(left);
  const rightDate = toDateMs(right);
  if (leftDate !== null && rightDate !== null) {
    return direction === "asc" ? leftDate - rightDate : rightDate - leftDate;
  }

  const leftText = normalizeText(left);
  const rightText = normalizeText(right);
  if (leftText === rightText) return 0;
  if (direction === "asc") return leftText > rightText ? 1 : -1;
  return leftText < rightText ? 1 : -1;
};

export const evaluateFilter = (
  row: GridRow,
  column: string,
  operator: string,
  value: unknown,
): boolean => {
  const target = readCellValue(row, column);
  const normalizedOperator = operator.trim().toLowerCase();

  if (normalizedOperator === "equals" || normalizedOperator === "=" || normalizedOperator === "is") {
    if (typeof target === "string" || typeof value === "string") {
      return normalizeText(target) === normalizeText(value);
    }
    return target === value;
  }

  if (normalizedOperator === "!=" || normalizedOperator === "not_equals") {
    if (typeof target === "string" || typeof value === "string") {
      return normalizeText(target) !== normalizeText(value);
    }
    return target !== value;
  }

  if (normalizedOperator === "contains") {
    return normalizeText(target).includes(normalizeText(value));
  }

  if (normalizedOperator === "starts_with") {
    return normalizeText(target).startsWith(normalizeText(value));
  }

  if (normalizedOperator === "ends_with") {
    return normalizeText(target).endsWith(normalizeText(value));
  }

  const leftNumeric = toNumber(target);
  const rightNumeric = toNumber(value);

  if (leftNumeric !== null && rightNumeric !== null) {
    if (normalizedOperator === ">") return leftNumeric > rightNumeric;
    if (normalizedOperator === "<") return leftNumeric < rightNumeric;
    if (normalizedOperator === ">=") return leftNumeric >= rightNumeric;
    if (normalizedOperator === "<=") return leftNumeric <= rightNumeric;
  }

  const leftDate = toDateMs(target);
  const rightDate = toDateMs(value);
  if (leftDate !== null && rightDate !== null) {
    if (normalizedOperator === ">") return leftDate > rightDate;
    if (normalizedOperator === "<") return leftDate < rightDate;
    if (normalizedOperator === ">=") return leftDate >= rightDate;
    if (normalizedOperator === "<=") return leftDate <= rightDate;
  }

  return false;
};

export const aggregateValues = (
  rows: GridRow[],
  column: string,
  fn: "sum" | "avg" | "count",
): number => {
  if (fn === "count") return rows.length;

  let sum = 0;
  let count = 0;

  rows.forEach((row) => {
    const numeric = toNumber(readCellValue(row, column));
    if (numeric === null) return;
    sum += numeric;
    count += 1;
  });

  if (fn === "sum") return sum;
  return count > 0 ? sum / count : 0;
};

export const groupRows = (
  rows: GridRow[],
  column: string,
): Map<string, GridRow[]> => {
  const groups = new Map<string, GridRow[]>();

  rows.forEach((row) => {
    const key = String(readCellValue(row, column) ?? "(empty)");
    const existing = groups.get(key);
    if (existing) {
      existing.push(row);
      return;
    }
    groups.set(key, [row]);
  });

  return groups;
};
