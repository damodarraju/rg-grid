import {
  mergeFollowUpCommands,
  type GridCommand,
  type GridCommandBatch,
} from "./gridCommands";

export type QueryHistoryScope = "continue" | "fresh";

export type QueryHistoryStore = {
  getQueryHistory: () => GridCommandBatch;
  appendCommands: (
    commands: GridCommandBatch,
    scope?: QueryHistoryScope,
  ) => GridCommandBatch;
  resetQueryHistory: () => void;
};

export const createQueryHistory = (
  initialCommands: GridCommandBatch = [],
): QueryHistoryStore => {
  let history: GridCommand[] = [...initialCommands];

  return {
    getQueryHistory: () => [...history],
    appendCommands: (commands, scope = "continue") => {
      if (scope === "fresh") {
        history = [...commands];
        return [...history];
      }

      history = mergeFollowUpCommands(history, commands);
      return [...history];
    },
    resetQueryHistory: () => {
      history = [];
    },
  };
};
