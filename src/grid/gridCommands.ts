import type { GridSchemaColumn } from "./columnManager";

export type GridCommand =
  | { type: "sort"; column: string; direction: "asc" | "desc" }
  | { type: "filter"; column: string; operator: string; value: unknown }
  | { type: "search"; query: string; columns?: string[] }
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

  if (candidate.type === "search") {
    if (typeof candidate.query !== "string") return false;
    if (candidate.columns !== undefined && !Array.isArray(candidate.columns)) return false;
    if (Array.isArray(candidate.columns) && candidate.columns.some((entry) => typeof entry !== "string")) {
      return false;
    }
    return true;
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
      if (command.type === "search") {
        return {
          ...command,
          query: command.query.trim(),
          columns: Array.isArray(command.columns)
            ? command.columns.map((column) => column.trim()).filter(Boolean)
            : undefined,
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

    if (command.type === "search") {
      const query = command.query.trim();
      if (!query) return;

      const columns = Array.isArray(command.columns)
        ? command.columns
            .map((column) => column.trim())
            .filter(Boolean)
            .filter((column) => schemaColumns.has(normalizeColumnName(column)))
        : undefined;

      validCommands.push({
        ...command,
        query,
        ...(columns && columns.length > 0 ? { columns } : {}),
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

  if (next.type === "search") {
    const withoutSearch = commands.filter((command) => command.type !== "search");
    const query = next.query.trim();
    if (!query) return withoutSearch;
    return [...withoutSearch, { ...next, query }];
  }

  const withoutType = commands.filter((command) => command.type !== next.type);
  return [...withoutType, next];
};

export const mergeFollowUpCommands = (
  previous: GridCommandBatch,
  current: GridCommandBatch,
): GridCommandBatch => {
  if (current.length === 0) return previous;

  const normalize = (value: string): string => value.trim().toLowerCase();

  const previousFilters = previous.filter(
    (command): command is Extract<GridCommand, { type: "filter" }> =>
      command.type === "filter",
  );
  const previousGroups = previous.filter(
    (command): command is Extract<GridCommand, { type: "group" }> =>
      command.type === "group",
  );
  const previousAggregates = previous.filter(
    (command): command is Extract<GridCommand, { type: "aggregate" }> =>
      command.type === "aggregate",
  );
  const previousSort = previous
    .filter(
      (command): command is Extract<GridCommand, { type: "sort" }> =>
        command.type === "sort",
    )
    .at(-1);
  const previousLimit = previous
    .filter(
      (command): command is Extract<GridCommand, { type: "limit" }> =>
        command.type === "limit",
    )
    .at(-1);
  const previousSearch = previous
    .filter(
      (command): command is Extract<GridCommand, { type: "search" }> =>
        command.type === "search",
    )
    .at(-1);

  const currentFilters = current.filter(
    (command): command is Extract<GridCommand, { type: "filter" }> =>
      command.type === "filter",
  );
  const currentGroups = current.filter(
    (command): command is Extract<GridCommand, { type: "group" }> =>
      command.type === "group",
  );
  const currentAggregates = current.filter(
    (command): command is Extract<GridCommand, { type: "aggregate" }> =>
      command.type === "aggregate",
  );
  const currentSort = current
    .filter(
      (command): command is Extract<GridCommand, { type: "sort" }> =>
        command.type === "sort",
    )
    .at(-1);
  const currentLimit = current
    .filter(
      (command): command is Extract<GridCommand, { type: "limit" }> =>
        command.type === "limit",
    )
    .at(-1);
  const currentSearch = current
    .filter(
      (command): command is Extract<GridCommand, { type: "search" }> =>
        command.type === "search",
    )
    .at(-1);

  const mergedFilters = (() => {
    let merged = [...previousFilters];
    currentFilters.forEach((next) => {
      merged = merged.filter((command) => {
        return !(
          command.type === "filter" &&
          normalize(command.column) === normalize(next.column) &&
          command.operator === next.operator
        );
      });
      merged.push(next);
    });
    return merged;
  })();

  const mergedGroups = (() => {
    const merged: Array<Extract<GridCommand, { type: "group" }>> = [];

    const pushUnique = (command: Extract<GridCommand, { type: "group" }>) => {
      const key = normalize(command.column);
      if (!key) return;
      if (merged.some((existing) => normalize(existing.column) === key)) return;
      merged.push(command);
    };

    previousGroups.forEach(pushUnique);

    currentGroups.forEach((command) => {
      const key = normalize(command.column);
      if (!key) return;
      const existingIndex = merged.findIndex(
        (existing) => normalize(existing.column) === key,
      );
      if (existingIndex >= 0) {
        merged.splice(existingIndex, 1);
      }
      merged.push(command);
    });

    return merged;
  })();

  const mergedAggregates = (() => {
    const touchedColumns = new Set<string>();
    currentAggregates.forEach((command) => {
      const key = normalize(command.column);
      if (key) touchedColumns.add(key);
    });

    const retained = previousAggregates.filter(
      (command) => !touchedColumns.has(normalize(command.column)),
    );

    const seen = new Set<string>();
    retained.forEach((command) => {
      seen.add(`${command.fn}:${normalize(command.column)}`);
    });

    currentAggregates.forEach((command) => {
      const key = `${command.fn}:${normalize(command.column)}`;
      if (seen.has(key)) return;
      seen.add(key);
      retained.push(command);
    });

    return retained;
  })();

  const mergedSort = currentSort ?? previousSort;
  const mergedLimit = currentLimit ?? previousLimit;
  const mergedSearch = currentSearch ?? previousSearch;

  return [
    ...mergedFilters,
    ...(mergedSearch ? [mergedSearch] : []),
    ...mergedGroups,
    ...mergedAggregates,
    ...(mergedSort ? [mergedSort] : []),
    ...(mergedLimit ? [mergedLimit] : []),
  ];
};
