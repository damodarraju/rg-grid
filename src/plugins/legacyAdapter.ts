import type {
  FeaturePlugin,
  GridPlugin,
  LegacyGridPlugin,
} from "./types";

const hasFunction = <T extends object>(value: T, key: keyof T): boolean =>
  typeof value[key] === "function";

export const isFeaturePlugin = <T,>(
  plugin: GridPlugin<T>,
): plugin is FeaturePlugin<T> => {
  return (
    hasFunction(plugin as FeaturePlugin<T>, "renderAbove") ||
    hasFunction(plugin as FeaturePlugin<T>, "transformRows") ||
    hasFunction(plugin as FeaturePlugin<T>, "finalizeRows") ||
    hasFunction(plugin as FeaturePlugin<T>, "setup") ||
    hasFunction(plugin as FeaturePlugin<T>, "getPublicApi")
  );
};

export const isLegacyGridPlugin = <T,>(
  plugin: GridPlugin<T>,
): plugin is LegacyGridPlugin<T> => {
  return !isFeaturePlugin(plugin);
};

export const adaptLegacyPlugin = <T,>(
  plugin: LegacyGridPlugin<T>,
): FeaturePlugin<T> => ({
  name: plugin.name,
  renderAbove: plugin.hooks?.renderAbove,
  onCellRender: plugin.hooks?.onCellRender,
  onDataChange: plugin.hooks?.onDataChange,
  getPublicApi: plugin.api ? () => plugin.api ?? {} : undefined,
});
