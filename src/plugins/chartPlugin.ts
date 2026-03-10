import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridCommand } from "../grid/gridCommands";
import type { GridRow } from "../grid/rowModel";
import type { GridPlugin } from "../grid/pluginSystem";
import {
  generateChartConfig,
  generateChartFromCommands,
  type ChartConfig,
  type ChartType,
} from "../charts/chartGenerator";

export type ChartPluginOptions = {
  schema: GridSchemaColumn[];
  onChart?: (chart: ChartConfig | null) => void;
};

export type ChartIntent = {
  chart: ChartType;
  groupBy?: string;
  metric?: string;
};

export type ChartPlugin = {
  name: "chartPlugin";
  createFromCommands: (
    rows: GridRow[],
    commands: GridCommand[],
    preferredType?: ChartType,
  ) => ChartConfig | null;
  createFromIntent: (rows: GridRow[], intent: ChartIntent) => ChartConfig | null;
  getLastChart: () => ChartConfig | null;
};

export const createChartPlugin = (options: ChartPluginOptions): ChartPlugin => {
  let lastChart: ChartConfig | null = null;

  const publish = (chart: ChartConfig | null): ChartConfig | null => {
    lastChart = chart;
    options.onChart?.(chart);
    return chart;
  };

  return {
    name: "chartPlugin",
    createFromCommands: (rows, commands, preferredType = "bar") => {
      const chart = generateChartFromCommands(
        rows,
        commands,
        options.schema,
        preferredType,
      );
      return publish(chart);
    },
    createFromIntent: (rows, intent) => {
      const chart = generateChartConfig(rows, options.schema, {
        chart: intent.chart,
        groupBy: intent.groupBy,
        metric: intent.metric,
      });
      return publish(chart);
    },
    getLastChart: () => lastChart,
  };
};

export const chartPlugin = (options: Omit<ChartPluginOptions, "schema"> & {
  schema?: GridSchemaColumn[];
} = {}): GridPlugin => {
  return {
    name: "chartPlugin",
    install: (grid) => {
      const api = createChartPlugin({
        ...options,
        schema: options.schema ?? grid.getSchema(),
      });
      grid.setFeature<ChartPlugin>("chartPlugin", api);
    },
  };
};
