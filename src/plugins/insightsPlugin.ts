import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridRow } from "../grid/rowModel";
import { generateInsights, type InsightReport } from "../insights/insightEngine";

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
