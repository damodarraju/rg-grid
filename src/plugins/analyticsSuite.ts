import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridInstance, GridPlugin } from "../grid/pluginSystem";
import { aiQueryPlugin, type AIQueryGridPluginOptions } from "./aiQueryPlugin";
import { chartPlugin, type ChartPluginOptions } from "./chartPlugin";
import { insightsPlugin, type InsightsPluginOptions } from "./insightsPlugin";
import { nlqPlugin } from "./nlqPlugin";
import { ruleEnginePlugin } from "./ruleEnginePlugin";

export type AnalyticsFeatureToggles = {
  ruleEngine?: boolean;
  nlq?: boolean;
  aiQuery?: boolean;
  charts?: boolean;
  insights?: boolean;
  explainDataset?: boolean;
  suggestions?: boolean;
};

export type ResolvedAnalyticsFeatureToggles = Required<AnalyticsFeatureToggles>;

export const DEFAULT_ANALYTICS_FEATURES: ResolvedAnalyticsFeatureToggles = {
  ruleEngine: true,
  nlq: true,
  aiQuery: true,
  charts: true,
  insights: true,
  explainDataset: true,
  suggestions: true,
};

export const resolveAnalyticsFeatureToggles = (
  features: AnalyticsFeatureToggles = {},
): ResolvedAnalyticsFeatureToggles => {
  return {
    ...DEFAULT_ANALYTICS_FEATURES,
    ...features,
  };
};

export type AnalyticsSuiteApi = {
  features: ResolvedAnalyticsFeatureToggles;
  installedPlugins: string[];
};

export type AnalyticsSuiteOptions = {
  schema?: GridSchemaColumn[];
  features?: AnalyticsFeatureToggles;
  aiQuery?: Omit<AIQueryGridPluginOptions, "schema">;
  chart?: Omit<ChartPluginOptions, "schema">;
  insights?: Omit<InsightsPluginOptions, "schema">;
  extraPlugins?: GridPlugin[];
};

const installWithGridUse = (
  grid: GridInstance,
  plugin: GridPlugin,
  installedPlugins: string[],
): void => {
  grid.use(plugin);
  installedPlugins.push(plugin.name);
};

export const analyticsSuite = (
  options: AnalyticsSuiteOptions = {},
): GridPlugin => {
  const plugin: GridPlugin = {
    name: "analyticsSuite",
    install: (grid: GridInstance): void => {
      const schema = options.schema ?? grid.getSchema();
      const features = resolveAnalyticsFeatureToggles(options.features);
      const installedPlugins: string[] = [];

      if (features.ruleEngine) {
        installWithGridUse(grid, ruleEnginePlugin(), installedPlugins);
      }

      if (features.nlq) {
        installWithGridUse(grid, nlqPlugin(), installedPlugins);
      }

      if (features.charts) {
        installWithGridUse(grid, chartPlugin({
          ...options.chart,
          schema,
        }), installedPlugins);
      }

      if (features.insights) {
        installWithGridUse(grid, insightsPlugin({
          ...options.insights,
          schema,
        }), installedPlugins);
      }

      if (features.aiQuery) {
        installWithGridUse(grid, aiQueryPlugin({
          ...options.aiQuery,
          schema,
        }), installedPlugins);
      }

      (options.extraPlugins ?? []).forEach((plugin) => {
        installWithGridUse(grid, plugin, installedPlugins);
      });

      grid.setFeature<AnalyticsSuiteApi>("analyticsSuite", {
        features,
        installedPlugins,
      });
    },
  };

  return plugin;
};
