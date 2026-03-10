import type { GridSchemaColumn } from "./columnManager";

export type GridCommand =
  | { type: "sort"; column: string; direction: "asc" | "desc" }
  | { type: "filter"; column: string; operator: string; value: unknown }
  | { type: "group"; column: string }
  | { type: "aggregate"; column: string; fn: "sum" | "avg" | "count" }
  | { type: "limit"; value: number };

export type GridCommandBatch = GridCommand[];

export type GridCommandValidation = {
  valid: boolean;
  errors: string[];
  commands: GridCommand[];
};

const normalizeColumnName = (value: string): string => value.trim().toLowerCase();

const createSchemaColumnSet = (schema: GridSchemaColumn[]): Set<string> => {
  const set = new Set<string>();
  schema.forEach((column) => {
    set.add(normalizeColumnName(column.name));
  });
  return set;
};

const isGridCommand = (value: unknown): value is GridCommand => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.type !== "string") return false;

  if (candidate.type === "sort") {
    return (
      typeof candidate.column === "string" &&
      (candidate.direction === "asc" || candidate.direction === "desc")
    );
  }

  if (candidate.type === "filter") {
    return (
      typeof candidate.column === "string" &&
      typeof candidate.operator === "string" &&
      Object.prototype.hasOwnProperty.call(candidate, "value")
    );
  }

  if (candidate.type === "group") {
    return typeof candidate.column === "string";
  }

  if (candidate.type === "aggregate") {
    return (
      typeof candidate.column === "string" &&
      (candidate.fn === "sum" || candidate.fn === "avg" || candidate.fn === "count")
    );
  }

  if (candidate.type === "limit") {
    return typeof candidate.value === "number";
  }

  return false;
};

export const sanitizeCommands = (commands: unknown[]): GridCommand[] => {
  return commands
    .filter((command): command is GridCommand => isGridCommand(command))
    .map((command) => {
      if (command.type === "limit") {
        return {
          ...command,
          value: Math.max(1, Math.floor(command.value)),
        };
      }
      if (command.type === "filter") {
        return {
          ...command,
          operator: command.operator.trim().toLowerCase(),
        };
      }
      return command;
    });
};

export const validateCommands = (
  commands: GridCommandBatch,
  schema: GridSchemaColumn[],
): GridCommandValidation => {
  const errors: string[] = [];
  const validCommands: GridCommand[] = [];
  const schemaColumns = createSchemaColumnSet(schema);

  commands.forEach((command) => {
    if (command.type === "limit") {
      if (!Number.isFinite(command.value) || command.value <= 0) {
        errors.push(`Invalid limit value: ${String(command.value)}`);
        return;
      }
      validCommands.push({
        ...command,
        value: Math.max(1, Math.floor(command.value)),
      });
      return;
    }

    const normalizedColumn = normalizeColumnName(command.column);
    if (!schemaColumns.has(normalizedColumn)) {
      errors.push(`Unknown column referenced by command: ${command.column}`);
      return;
    }

    validCommands.push(command);
  });

  return {
    valid: errors.length === 0,
    errors,
    commands: validCommands,
  };
};

export const replaceCommandByType = (
  commands: GridCommandBatch,
  next: GridCommand,
): GridCommandBatch => {
  if (next.type === "filter") {
    const withoutSameFilter = commands.filter((command) => {
      return !(
        command.type === "filter" &&
        command.column.toLowerCase() === next.column.toLowerCase() &&
        command.operator === next.operator
      );
    });
    return [...withoutSameFilter, next];
  }

  const withoutType = commands.filter((command) => command.type !== next.type);
  return [...withoutType, next];
};

export const mergeFollowUpCommands = (
  previous: GridCommandBatch,
  current: GridCommandBatch,
): GridCommandBatch => {
  if (current.length === 0) return previous;

  const hasStructuralCommand = current.some(
    (command) =>
      command.type === "sort" ||
      command.type === "group" ||
      command.type === "aggregate" ||
      command.type === "limit",
  );

  if (hasStructuralCommand) {
    return current;
  }

  const retained = previous.filter((command) => command.type !== "filter");
  return [...retained, ...current];
};
