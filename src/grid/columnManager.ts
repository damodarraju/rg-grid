export type GridRow = Record<string, unknown>;

export type GridColumnType = "string" | "number" | "boolean" | "date" | "unknown";

export type GridSchemaColumn = {
  name: string;
  type: GridColumnType;
};

export type GridColumnDefinition<T extends GridRow = GridRow> = {
  key: keyof T | string;
  label: string;
  sortable?: boolean;
  filterable?: boolean;
  groupable?: boolean;
  aggregatable?: boolean;
  resizable?: boolean;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  align?: "left" | "center" | "right";
  formatter?: (value: unknown, row: T) => string;
};

export type ColumnWidthState = Record<string, number>;

const normalizeKey = (value: string): string => value.trim().toLowerCase();

export const inferValueType = (value: unknown): GridColumnType => {
  if (typeof value === "number" && Number.isFinite(value)) return "number";
  if (typeof value === "string") {
    const dateMs = Date.parse(value);
    if (!Number.isNaN(dateMs) && /\d{4}-\d{1,2}-\d{1,2}/.test(value)) {
      return "date";
    }
    return "string";
  }
  if (typeof value === "boolean") return "boolean";
  if (value instanceof Date) return "date";
  return "unknown";
};

export const inferColumnType = <T extends GridRow>(
  rows: T[],
  column: string,
): GridColumnType => {
  for (const row of rows) {
    const value = row[column];
    if (value === null || value === undefined) continue;
    return inferValueType(value);
  }
  return "unknown";
};

export const buildDatasetSchema = <T extends GridRow>(
  rows: T[],
  columns?: GridColumnDefinition<T>[],
): GridSchemaColumn[] => {
  if (Array.isArray(columns) && columns.length > 0) {
    return columns.map((column) => {
      const name = String(column.key);
      return {
        name,
        type: inferColumnType(rows, name),
      };
    });
  }

  const keySet = new Set<string>();
  rows.forEach((row) => {
    Object.keys(row).forEach((key) => {
      keySet.add(key);
    });
  });

  return Array.from(keySet).map((key) => ({
    name: key,
    type: inferColumnType(rows, key),
  }));
};

export const resolveSchemaColumn = (
  input: string,
  schema: GridSchemaColumn[],
): string | null => {
  const normalized = normalizeKey(input);
  const direct = schema.find((column) => normalizeKey(column.name) === normalized);
  if (direct) return direct.name;

  const transformedInput = normalized.replace(/[_\s]+/g, "");
  const loose = schema.find((column) => {
    const normalizedColumn = normalizeKey(column.name).replace(/[_\s]+/g, "");
    return normalizedColumn === transformedInput;
  });

  return loose ? loose.name : null;
};

export const createColumnWidthState = <T extends GridRow>(
  columns: GridColumnDefinition<T>[],
): ColumnWidthState => {
  const widthState: ColumnWidthState = {};
  columns.forEach((column) => {
    const key = String(column.key);
    if (typeof column.width === "number" && Number.isFinite(column.width)) {
      widthState[key] = Math.max(60, Math.floor(column.width));
    }
  });
  return widthState;
};

export const resizeColumnWidth = <T extends GridRow>(
  columns: GridColumnDefinition<T>[],
  widthState: ColumnWidthState,
  columnKey: string,
  nextWidth: number,
): ColumnWidthState => {
  const column = columns.find((entry) => String(entry.key) === columnKey);
  if (!column) return widthState;

  const min = column.minWidth ?? 60;
  const max = column.maxWidth ?? 640;
  const clamped = Math.max(min, Math.min(max, Math.floor(nextWidth)));

  return {
    ...widthState,
    [columnKey]: clamped,
  };
};

export const toGridColumns = <T extends GridRow>(
  schema: GridSchemaColumn[],
): GridColumnDefinition<T>[] => {
  return schema.map((column) => ({
    key: column.name,
    label: column.name,
    sortable: true,
    filterable: true,
    groupable: true,
    aggregatable: column.type === "number",
    resizable: true,
  }));
};
