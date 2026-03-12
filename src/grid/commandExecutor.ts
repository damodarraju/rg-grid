import type { GridSchemaColumn } from "./columnManager";
import type { GridCommand } from "./gridCommands";
import { validateCommands } from "./gridCommands";
import {
  aggregateValues,
  compareCellValues,
  evaluateFilter,
  groupRows,
  readCellValue,
  type GridRow,
} from "./rowModel";

export type GridExecutionSummary = {
  totalRows: number;
  filteredRows: number;
  groupedBy?: string;
  aggregates?: Record<string, number>;
};

export type CommandExecutionResult = {
  rows: GridRow[];
  commands: GridCommand[];
  errors: string[];
  summary: GridExecutionSummary;
};

const sortRows = (
  rows: GridRow[],
  command: Extract<GridCommand, { type: "sort" }>,
): GridRow[] => {
  return [...rows].sort((left, right) => {
    const leftValue = readCellValue(left, command.column);
    const rightValue = readCellValue(right, command.column);
    return compareCellValues(leftValue, rightValue, command.direction);
  });
};

const applyLimit = (
  rows: GridRow[],
  command: Extract<GridCommand, { type: "limit" }>,
): GridRow[] => {
  const count = Math.max(1, Math.floor(command.value));
  return rows.slice(0, count);
};

const valueEquals = (left: unknown, right: unknown): boolean => {
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() === right.getTime();
  }
  return left === right;
};

const mergeStableBucketColumns = (
  groupedRow: GridRow,
  bucketRows: GridRow[],
  groupColumn: string,
  schema: GridSchemaColumn[],
): void => {
  if (bucketRows.length === 0) return;

  schema.forEach((schemaColumn) => {
    const columnName = schemaColumn.name;
    if (columnName === groupColumn) return;
    if (Object.prototype.hasOwnProperty.call(groupedRow, columnName)) return;

    const firstValue = bucketRows[0][columnName];
    const stable = bucketRows.every((row) => valueEquals(row[columnName], firstValue));

    if (stable && firstValue !== undefined) {
      groupedRow[columnName] = firstValue;
      return;
    }

    if (bucketRows.length > 1 && (schemaColumn.type === "string" || schemaColumn.type === "date")) {
      const uniqueValues = Array.from(
        new Set(
          bucketRows
            .map((row) => row[columnName])
            .filter((value) => value !== null && value !== undefined)
            .map((value) => String(value)),
        ),
      );
      groupedRow[columnName] = uniqueValues.join(", ");
    }
  });
};

const applyGroupingAndAggregation = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  groupCommands: Array<Extract<GridCommand, { type: "group" }>>,
  aggregateCommands: Array<Extract<GridCommand, { type: "aggregate" }>>,
): { rows: GridRow[]; groupedBy?: string; aggregates?: Record<string, number> } => {
  if (groupCommands.length === 0 && aggregateCommands.length === 0) {
    return { rows };
  }

  if (groupCommands.length === 0 && aggregateCommands.length > 0) {
    const aggregateRow: GridRow = {};
    const aggregates: Record<string, number> = {};

    aggregateCommands.forEach((command) => {
      const value = aggregateValues(rows, command.column, command.fn);
      const key = `${command.fn}_${command.column}`;
      aggregateRow[key] = value;
      if (!Object.prototype.hasOwnProperty.call(aggregateRow, command.column)) {
        aggregateRow[command.column] = value;
      }
      aggregates[key] = value;
    });

    return {
      rows: [aggregateRow],
      aggregates,
    };
  }

  const groupColumns = (() => {
    const seen = new Set<string>();
    const columns: string[] = [];

    groupCommands.forEach((command) => {
      const key = command.column.trim().toLowerCase();
      if (!key) return;
      if (seen.has(key)) return;
      seen.add(key);
      columns.push(command.column);
    });

    return columns;
  })();

  const groupedRows: GridRow[] = [];
  const aggregates: Record<string, number> = {};

  const collectGroupedRows = (
    bucketRows: GridRow[],
    remainingColumns: string[],
    groupValues: Record<string, string>,
  ) => {
    if (remainingColumns.length === 0) {
      const groupedRow: GridRow = {
        ...groupValues,
        count: bucketRows.length,
      };

      const groupColumnSet = new Set(Object.keys(groupValues));
      mergeStableBucketColumns(
        groupedRow,
        bucketRows,
        // Backward-compatible: mergeStableBucketColumns expects a single group column
        // name to exclude. We extend exclusion by pre-populating `groupedRow` with
        // all group columns, so it won't overwrite them; pass the last group column
        // to preserve previous behavior for that column.
        remainingColumns[0] ?? groupColumns[groupColumns.length - 1] ?? "",
        schema,
      );

      aggregateCommands.forEach((command) => {
        const metricValue = aggregateValues(bucketRows, command.column, command.fn);
        const metricKey = `${command.fn}_${command.column}`;
        groupedRow[metricKey] = metricValue;

        if (
          !groupColumnSet.has(command.column) &&
          !Object.prototype.hasOwnProperty.call(groupedRow, command.column)
        ) {
          groupedRow[command.column] = metricValue;
        }
      });

      groupedRows.push(groupedRow);
      return;
    }

    const [column, ...rest] = remainingColumns;
    const nextGrouped = groupRows(bucketRows, column);
    nextGrouped.forEach((childRows, groupValue) => {
      collectGroupedRows(childRows, rest, {
        ...groupValues,
        [column]: groupValue,
      });
    });
  };

  collectGroupedRows(rows, groupColumns, {});

  aggregateCommands.forEach((command) => {
    const totalMetric = aggregateValues(rows, command.column, command.fn);
    const metricKey = `${command.fn}_${command.column}`;
    aggregates[metricKey] = totalMetric;
  });

  return {
    rows: groupedRows,
    groupedBy: groupColumns.length > 0 ? groupColumns.join(" → ") : undefined,
    aggregates: Object.keys(aggregates).length > 0 ? aggregates : undefined,
  };
};

export const executeCommands = (
  sourceRows: GridRow[],
  commands: GridCommand[],
  schema: GridSchemaColumn[],
): CommandExecutionResult => {
  const validation = validateCommands(commands, schema);
  const validCommands = validation.commands;

  const filters = validCommands.filter(
    (command): command is Extract<GridCommand, { type: "filter" }> =>
      command.type === "filter",
  );
  const searchCommand = validCommands
    .filter((command): command is Extract<GridCommand, { type: "search" }> => command.type === "search")
    .at(-1);
  const groupCommands = validCommands.filter(
    (command): command is Extract<GridCommand, { type: "group" }> =>
      command.type === "group",
  );
  const aggregateCommands = validCommands.filter(
    (command): command is Extract<GridCommand, { type: "aggregate" }> =>
      command.type === "aggregate",
  );
  const sortCommands = validCommands.filter(
    (command): command is Extract<GridCommand, { type: "sort" }> =>
      command.type === "sort",
  );
  const limitCommand = validCommands
    .filter(
      (command): command is Extract<GridCommand, { type: "limit" }> =>
        command.type === "limit",
    )
    .at(-1);

  let filteredRows = [...sourceRows];
  filters.forEach((command) => {
    filteredRows = filteredRows.filter((row) =>
      evaluateFilter(row, command.column, command.operator, command.value),
    );
  });

  if (searchCommand && searchCommand.query.trim().length > 0) {
    const query = searchCommand.query.trim();
    const tokens = query
      .split(/\s+/g)
      .map((token) => token.trim().toLowerCase())
      .filter(Boolean);

    const columnsToSearch = (() => {
      const candidates =
        Array.isArray(searchCommand.columns) && searchCommand.columns.length > 0
          ? searchCommand.columns
          : schema.map((column) => column.name);

      return candidates.filter((column) => {
        const key = column.trim();
        if (!key) return false;
        if (key === "children") return false;
        if (key.startsWith("__")) return false;
        return true;
      });
    })();

    filteredRows = filteredRows.filter((row) => {
      if (tokens.length === 0) return true;

      const haystack = columnsToSearch
        .map((column) => readCellValue(row, column))
        .filter((value) => value !== null && value !== undefined)
        .map((value) => (value instanceof Date ? value.toISOString() : String(value)))
        .join(" ")
        .toLowerCase();

      return tokens.every((token) => haystack.includes(token));
    });
  }

  const groupedResult = applyGroupingAndAggregation(
    filteredRows,
    schema,
    groupCommands,
    aggregateCommands,
  );

  let resultRows = groupedResult.rows;

  sortCommands.forEach((command) => {
    resultRows = sortRows(resultRows, command);
  });

  if (limitCommand) {
    resultRows = applyLimit(resultRows, limitCommand);
  }

  return {
    rows: resultRows,
    commands: validCommands,
    errors: validation.errors,
    summary: {
      totalRows: sourceRows.length,
      filteredRows: filteredRows.length,
      groupedBy: groupedResult.groupedBy,
      aggregates: groupedResult.aggregates,
    },
  };
};
