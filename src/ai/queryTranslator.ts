import type { GridCommand } from "../grid/gridCommands";
import {
  validateAIResponse,
  type SupportedChartType,
  type ValidatedAIResponse,
} from "./responseValidator";
import type { GridSchemaColumn } from "../grid/columnManager";

export type ChartIntent = {
  chart: SupportedChartType;
  groupBy?: string;
  metric?: string;
};

export type TranslatedAIQuery = {
  commands: GridCommand[];
  chart: ChartIntent | null;
  insightHint: string | null;
  errors: string[];
};

export const toGridCommands = (
  response: ValidatedAIResponse,
): GridCommand[] => {
  const commands: GridCommand[] = [];

  response.filters.forEach((filter) => {
    commands.push({
      type: "filter",
      column: filter.column,
      operator: filter.operator,
      value: filter.value,
    });
  });

  response.groupBy.forEach((column) => {
    commands.push({
      type: "group",
      column,
    });
  });

  response.aggregates.forEach((aggregate) => {
    commands.push({
      type: "aggregate",
      column: aggregate.column,
      fn: aggregate.fn,
    });
  });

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

  return commands;
};

export const translateAIResponse = (
  raw: unknown,
  schema: GridSchemaColumn[],
): TranslatedAIQuery => {
  const validated = validateAIResponse(raw, schema);

  const metricAggregate = (() => {
    if (validated.aggregates.length === 0) return null;
    const preferredOrder: Array<ValidatedAIResponse["aggregates"][number]["fn"]> = [
      "sum",
      "avg",
      "count",
    ];
    for (const fn of preferredOrder) {
      const match = validated.aggregates.find((aggregate) => aggregate.fn === fn);
      if (match) return match;
    }
    return validated.aggregates[0] ?? null;
  })();

  const chart: ChartIntent | null = validated.chart
    ? {
        chart: validated.chart,
        groupBy: validated.groupBy.at(-1) ?? undefined,
        metric: metricAggregate ? `${metricAggregate.fn}(${metricAggregate.column})` : undefined,
      }
    : null;

  return {
    commands: toGridCommands(validated),
    chart,
    insightHint: validated.insightHint,
    errors: validated.errors,
  };
};
