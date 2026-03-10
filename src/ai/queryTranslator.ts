import {
  resolveSchemaColumn,
  type GridSchemaColumn,
} from "../grid/columnManager";
import type { GridCommand } from "../grid/gridCommands";
import type { ValidatedAIResponse } from "./responseValidator";

export type TranslatedAIQuery = GridCommand[];

const resolveKnownColumn = (
  rawColumn: string,
  schema: GridSchemaColumn[],
): string | null => {
  return resolveSchemaColumn(rawColumn, schema);
};

const sanitizeCommand = (
  command: GridCommand,
  schema: GridSchemaColumn[],
): GridCommand | null => {
  if (command.type === "limit") {
    return Number.isFinite(command.value) && command.value > 0
      ? { ...command, value: Math.floor(command.value) }
      : null;
  }

  const resolvedColumn = resolveKnownColumn(command.column, schema);
  if (!resolvedColumn) return null;

  if (command.type === "sort") {
    if (command.direction !== "asc" && command.direction !== "desc") return null;
    return {
      ...command,
      column: resolvedColumn,
    };
  }

  if (command.type === "aggregate") {
    if (command.fn !== "sum" && command.fn !== "avg" && command.fn !== "count") {
      return null;
    }
    return {
      ...command,
      column: resolvedColumn,
    };
  }

  return {
    ...command,
    column: resolvedColumn,
  };
};

export const toGridCommands = (
  response: ValidatedAIResponse,
  schema: GridSchemaColumn[],
): GridCommand[] => {
  if (response.chartConfig) {
    return [];
  }

  const commands: GridCommand[] = [];

  response.filters.forEach((filter) => {
    commands.push({
      type: "filter",
      column: filter.column,
      operator: filter.operator,
      value: filter.value,
    });
  });

  if (response.groupBy) {
    commands.push({
      type: "group",
      column: response.groupBy,
    });
  }

  if (response.aggregate) {
    commands.push({
      type: "aggregate",
      column: response.aggregate.column,
      fn: response.aggregate.fn,
    });
  }

  if (response.sort) {
    commands.push({
      type: "sort",
      column: response.sort.column,
      direction: response.sort.direction,
    });
  }

  if (typeof response.limit === "number") {
    commands.push({
      type: "limit",
      value: response.limit,
    });
  }

  return commands
    .map((command) => sanitizeCommand(command, schema))
    .filter((command): command is GridCommand => Boolean(command));
};

export const translateAIResponse = (
  validated: ValidatedAIResponse,
  schema: GridSchemaColumn[],
): TranslatedAIQuery => {
  return toGridCommands(validated, schema);
};
