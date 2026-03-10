import type { GridSchemaColumn } from "./columnManager";
import type { GridCommand } from "./gridCommands";
import { validateCommands } from "./gridCommands";
import { guardCommands } from "./commandGuard";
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
  groupCommand: Extract<GridCommand, { type: "group" }> | undefined,
  aggregateCommands: Array<Extract<GridCommand, { type: "aggregate" }>>,
): { rows: GridRow[]; groupedBy?: string; aggregates?: Record<string, number> } => {
  if (!groupCommand && aggregateCommands.length === 0) {
    return { rows };
  }

  if (!groupCommand && aggregateCommands.length > 0) {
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

  const grouped = groupRows(rows, groupCommand!.column);
  const groupedRows: GridRow[] = [];
  const aggregates: Record<string, number> = {};

  grouped.forEach((bucketRows, groupValue) => {
    const groupedRow: GridRow = {
      [groupCommand!.column]: groupValue,
      count: bucketRows.length,
    };

    mergeStableBucketColumns(groupedRow, bucketRows, groupCommand!.column, schema);

    aggregateCommands.forEach((command) => {
      const metricValue = aggregateValues(bucketRows, command.column, command.fn);
      const metricKey = `${command.fn}_${command.column}`;
      groupedRow[metricKey] = metricValue;

      if (!Object.prototype.hasOwnProperty.call(groupedRow, command.column)) {
        groupedRow[command.column] = metricValue;
      }
    });

    groupedRows.push(groupedRow);
  });

  aggregateCommands.forEach((command) => {
    const totalMetric = aggregateValues(rows, command.column, command.fn);
    const metricKey = `${command.fn}_${command.column}`;
    aggregates[metricKey] = totalMetric;
  });

  return {
    rows: groupedRows,
    groupedBy: groupCommand!.column,
    aggregates: Object.keys(aggregates).length > 0 ? aggregates : undefined,
  };
};

export const executeCommands = (
  sourceRows: GridRow[],
  commands: GridCommand[],
  schema: GridSchemaColumn[],
): CommandExecutionResult => {
  const guardedCommands = guardCommands(commands, schema);
  const validation = validateCommands(guardedCommands, schema);
  const validCommands = validation.commands;

  const filters = validCommands.filter(
    (command): command is Extract<GridCommand, { type: "filter" }> =>
      command.type === "filter",
  );
  const groupCommand = validCommands
    .filter(
      (command): command is Extract<GridCommand, { type: "group" }> =>
        command.type === "group",
    )
    .at(-1);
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

  const groupedResult = applyGroupingAndAggregation(
    filteredRows,
    schema,
    groupCommand,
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
