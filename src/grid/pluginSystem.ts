import type { CoreEngine, GridEngineSnapshot } from "./coreEngine";
import type { GridCommandBatch } from "./gridCommands";
import type { GridRow, GridSchemaColumn } from "./columnManager";

export type BeforeExecuteHook = (
  commands: GridCommandBatch,
  grid: GridInstance,
) => GridCommandBatch;

export type AfterExecuteHook = (
  snapshot: GridEngineSnapshot,
  grid: GridInstance,
) => void;

export interface GridPlugin {
  name: string;
  install(grid: GridInstance): void;
}

export interface GridInstance {
  use(plugin: GridPlugin): void;
  resetPlugins(): void;
  execute(commands: GridCommandBatch, mode?: "replace" | "append"): GridEngineSnapshot;
  getCommands(): GridCommandBatch;
  getSnapshot(): GridEngineSnapshot;
  getSchema(): GridSchemaColumn[];
  onBeforeExecute(hook: BeforeExecuteHook): () => void;
  onAfterExecute(hook: AfterExecuteHook): () => void;
  setFeature<T>(name: string, feature: T): void;
  getFeature<T>(name: string): T | undefined;
  hasFeature(name: string): boolean;
}

export const createGridInstance = (
  engine: CoreEngine<GridRow>,
): GridInstance => {
  const installedPlugins = new Set<string>();
  const features = new Map<string, unknown>();
  const beforeHooks: BeforeExecuteHook[] = [];
  const afterHooks: AfterExecuteHook[] = [];

  const grid: GridInstance = {
    use: (plugin) => {
      if (installedPlugins.has(plugin.name)) return;
      plugin.install(grid);
      installedPlugins.add(plugin.name);
    },
    resetPlugins: () => {
      installedPlugins.clear();
      features.clear();
      beforeHooks.splice(0, beforeHooks.length);
      afterHooks.splice(0, afterHooks.length);
    },
    execute: (commands, mode = "replace") => {
      let nextCommands = [...commands];
      beforeHooks.forEach((hook) => {
        nextCommands = hook(nextCommands, grid);
      });
      const snapshot = engine.execute(nextCommands, mode);
      afterHooks.forEach((hook) => {
        hook(snapshot, grid);
      });
      return snapshot;
    },
    getCommands: () => engine.getCommands(),
    getSnapshot: () => engine.getSnapshot(),
    getSchema: () => engine.getSchema(),
    onBeforeExecute: (hook) => {
      beforeHooks.push(hook);
      return () => {
        const index = beforeHooks.indexOf(hook);
        if (index >= 0) {
          beforeHooks.splice(index, 1);
        }
      };
    },
    onAfterExecute: (hook) => {
      afterHooks.push(hook);
      return () => {
        const index = afterHooks.indexOf(hook);
        if (index >= 0) {
          afterHooks.splice(index, 1);
        }
      };
    },
    setFeature: (name, feature) => {
      features.set(name, feature as unknown);
    },
    getFeature: (name) => {
      return features.get(name) as never;
    },
    hasFeature: (name) => features.has(name),
  };

  return grid;
};
