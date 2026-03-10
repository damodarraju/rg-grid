import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridRow } from "../grid/rowModel";
import { generateInsights, type InsightReport } from "../insights/insightEngine";
import type { GridInstance, GridPlugin } from "../grid/pluginSystem";

export type InsightsPluginOptions = {
  schema: GridSchemaColumn[];
  onInsights?: (report: InsightReport) => void;
};

export type InsightsPlugin = {
  name: "insightsPlugin";
  analyze: (rows: GridRow[]) => InsightReport;
  getLastReport: () => InsightReport | null;
};

export const createInsightsPlugin = (
  options: InsightsPluginOptions,
): InsightsPlugin => {
  let lastReport: InsightReport | null = null;

  return {
    name: "insightsPlugin",
    analyze: (rows) => {
      const report = generateInsights(rows, options.schema);
      lastReport = report;
      options.onInsights?.(report);
      return report;
    },
    getLastReport: () => lastReport,
  };
};

export const insightsPlugin = (options: Omit<InsightsPluginOptions, "schema"> & {
  schema?: GridSchemaColumn[];
} = {}): GridPlugin => {
  const plugin: GridPlugin = {
    name: "insightsPlugin",
    install: (grid: GridInstance): void => {
      const api = createInsightsPlugin({
        ...options,
        schema: options.schema ?? grid.getSchema(),
      });
      grid.setFeature<InsightsPlugin>("insightsPlugin", api);
    },
  };

  return plugin;
};
