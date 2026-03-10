import type { GridCommand, GridCommandBatch } from "../grid/gridCommands";
import type { GridInstance, GridPlugin } from "../grid/pluginSystem";

const sortCommands = (
  commands: GridCommandBatch,
): GridCommandBatch => {
  const filterCommands: Array<Extract<GridCommand, { type: "filter" }>> = [];
  const aggregateByKey = new Map<string, Extract<GridCommand, { type: "aggregate" }>>();

  let groupCommand: Extract<GridCommand, { type: "group" }> | null = null;
  let sortCommand: Extract<GridCommand, { type: "sort" }> | null = null;
  let limitCommand: Extract<GridCommand, { type: "limit" }> | null = null;

  commands.forEach((command) => {
    if (command.type === "filter") {
      const duplicate = filterCommands.some(
        (existing) =>
          existing.column.toLowerCase() === command.column.toLowerCase() &&
          existing.operator.toLowerCase() === command.operator.toLowerCase() &&
          JSON.stringify(existing.value) === JSON.stringify(command.value),
      );
      if (!duplicate) {
        filterCommands.push(command);
      }
      return;
    }

    if (command.type === "aggregate") {
      const key = `${command.fn}:${command.column.toLowerCase()}`;
      aggregateByKey.set(key, command);
      return;
    }

    if (command.type === "group") {
      groupCommand = command;
      return;
    }

    if (command.type === "sort") {
      sortCommand = command;
      return;
    }

    if (command.type === "limit") {
      limitCommand = command;
    }
  });

  const normalized: GridCommand[] = [];
  normalized.push(...filterCommands);
  if (groupCommand) normalized.push(groupCommand);
  normalized.push(...aggregateByKey.values());
  if (sortCommand) normalized.push(sortCommand);
  if (limitCommand) normalized.push(limitCommand);

  return normalized;
};

export type RuleEnginePluginApi = {
  normalizeCommands: (commands: GridCommandBatch) => GridCommandBatch;
};

export const ruleEnginePlugin = (): GridPlugin => {
  const plugin: GridPlugin = {
    name: "ruleEnginePlugin",
    install: (grid: GridInstance): void => {
      const api: RuleEnginePluginApi = {
        normalizeCommands: sortCommands,
      };

      grid.setFeature<RuleEnginePluginApi>("ruleEnginePlugin", api);
      grid.onBeforeExecute((commands) => api.normalizeCommands(commands));
    },
  };

  return plugin;
};
