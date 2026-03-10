import type { GridSchemaColumn } from "./columnManager";
import type { GridCommand } from "./gridCommands";

const MAX_LIMIT = 10_000;

const normalizeColumnName = (value: string): string => value.trim().toLowerCase();

const createSchemaColumnSet = (schema: GridSchemaColumn[]): Set<string> => {
  const set = new Set<string>();
  schema.forEach((column) => {
    set.add(normalizeColumnName(column.name));
  });
  return set;
};

const warnInvalidCommand = (command: GridCommand, reason: string): void => {
  console.warn(`[RGGrid] Dropping unsafe command: ${reason}.`, command);
};

const hasSchemaColumn = (column: unknown, schemaColumns: Set<string>): column is string => {
  if (typeof column !== "string" || column.trim().length === 0) {
    return false;
  }
  return schemaColumns.has(normalizeColumnName(column));
};

const isSupportedAggregate = (command: GridCommand): boolean => {
  if (command.type !== "aggregate") return true;
  const fn = (command as { fn?: unknown }).fn;
  return fn === "sum" || fn === "avg" || fn === "count";
};

const isSupportedSortDirection = (command: GridCommand): boolean => {
  if (command.type !== "sort") return true;
  const direction = (command as { direction?: unknown }).direction;
  return direction === "asc" || direction === "desc";
};

export function guardCommands(
  commands: GridCommand[],
  schema: GridSchemaColumn[],
): GridCommand[] {
  const schemaColumns = createSchemaColumnSet(schema);
  const safeCommands: GridCommand[] = [];

  commands.forEach((command) => {
    if (command.type === "limit") {
      if (!Number.isFinite(command.value) || command.value <= 0) {
        warnInvalidCommand(command, `invalid limit value "${String(command.value)}"`);
        return;
      }

      const normalizedValue = Math.floor(command.value);
      if (normalizedValue > MAX_LIMIT) {
        warnInvalidCommand(command, `limit ${normalizedValue} exceeds max ${MAX_LIMIT}`);
        return;
      }

      safeCommands.push({
        ...command,
        value: normalizedValue,
      });
      return;
    }

    const rawColumn = (command as { column?: unknown }).column;
    if (!hasSchemaColumn(rawColumn, schemaColumns)) {
      warnInvalidCommand(command, `unknown column "${String(rawColumn)}"`);
      return;
    }

    if (!isSupportedAggregate(command)) {
      warnInvalidCommand(command, "unsupported aggregate function");
      return;
    }

    if (!isSupportedSortDirection(command)) {
      warnInvalidCommand(command, "unsupported sort direction");
      return;
    }

    safeCommands.push(command);
  });

  return safeCommands;
}
