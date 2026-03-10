import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import AdvancedTable, { type Column as TableColumn } from "./advancedTable";
import AiQueryInput, {
  type PromptScope,
  type QueryHistoryEntry,
  type QueryMode,
} from "./AiQueryInput";
import AiSuggestions from "./AiSuggestions";
import InsightsPanel from "./InsightsPanel";
import { ChartRenderer } from "../charts/chartRenderer";
import {
  createCoreEngine,
  type CoreEngine,
  type GridEnginePlugin,
  type GridEngineSnapshot,
} from "../grid/coreEngine";
import {
  buildDatasetSchema,
  type GridColumnDefinition,
  type GridRow,
} from "../grid/columnManager";
import type { GridCommand } from "../grid/gridCommands";
import { evaluateFilter } from "../grid/rowModel";
import {
  aiQueryPlugin,
  type AIQueryPlugin,
  type AIQueryGridPluginOptions,
  type AIQueryPluginResult,
} from "../plugins/aiQueryPlugin";
import { chartPlugin, type ChartIntent, type ChartPlugin } from "../plugins/chartPlugin";
import { insightsPlugin, type InsightsPlugin } from "../plugins/insightsPlugin";
import type { AIProviderName } from "../ai/providerManager";
import { resolveContinuationFromScope } from "../ai/queryScope";
import type { ChartConfig, ChartType } from "../charts/chartGenerator";
import type { InsightReport } from "../insights/insightEngine";
import {
  explainDatasetWithAI,
  type DatasetExplanation,
} from "../insights/explainDataset";
import { generateQuerySuggestions } from "../ai/suggestionsEngine";
import type { TreeConfig } from "../features/tree/types";
import {
  createGridInstance,
  type GridInstance,
} from "../grid/pluginSystem";
import { nlqPlugin, type NLQPlugin } from "../plugins/nlqPlugin";
import { ruleEnginePlugin } from "../plugins/ruleEnginePlugin";

export type RGGridProps = {
  data: GridRow[];
  columns?: GridColumnDefinition[];
  title?: string;
  defaultPageSize?: number;
  defaultQueryMode?: QueryMode;
  defaultPromptScope?: PromptScope;
  showQueryInput?: boolean;
  showInsights?: boolean;
  showCharts?: boolean;
  useGroupTree?: boolean;
  defaultProvider?: AIProviderName;
  promptSuggestions?: string[];
  enginePlugins?: GridEnginePlugin[];
  onSnapshotChange?: (snapshot: GridEngineSnapshot) => void;
  onQueryHistoryChange?: (history: QueryHistoryEntry[]) => void;
  onChartChange?: (chart: ChartConfig | null) => void;
  onInsightsChange?: (insights: InsightReport | null) => void;
};

export type RGGridApi = {
  sort: (column: string, direction: "asc" | "desc") => void;
  filter: (column: string, operator: string, value: unknown) => void;
  groupBy: (column: string) => void;
  aggregate: (column: string, type: "sum" | "avg" | "count") => void;
  limit: (value: number) => void;
  execute: (commands: GridCommand[]) => void;
  append: (commands: GridCommand[]) => void;
  runNLQ: (prompt: string, scope?: PromptScope) => GridCommand[];
  runAIQuery: (
    prompt: string,
    provider?: AIProviderName,
    scope?: PromptScope,
  ) => Promise<GridCommand[]>;
  setAIProvider: (provider: AIProviderName) => void;
  clearCommands: () => void;
  clearHistory: () => void;
  generateChart: (preferredType?: ChartType) => ChartConfig | null;
  runInsights: () => InsightReport;
  explainDataset: () => Promise<DatasetExplanation | null>;
  getChart: () => ChartConfig | null;
  getInsights: () => InsightReport | null;
  getDatasetExplanation: () => DatasetExplanation | null;
  getQueryHistory: () => QueryHistoryEntry[];
  getSnapshot: () => GridEngineSnapshot;
};

type RGGridStoreState = {
  loading: boolean;
  error: string | null;
  queryHistory: QueryHistoryEntry[];
  chart: ChartConfig | null;
  insights: InsightReport | null;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  addHistory: (entry: QueryHistoryEntry) => void;
  clearHistory: () => void;
  setChart: (chart: ChartConfig | null) => void;
  setInsights: (insights: InsightReport | null) => void;
  reset: () => void;
};

const createRGGridStore = (): StoreApi<RGGridStoreState> => {
  return createStore<RGGridStoreState>((set) => ({
    loading: false,
    error: null,
    queryHistory: [],
    chart: null,
    insights: null,
    setLoading: (loading) => set({ loading }),
    setError: (error) => set({ error }),
    addHistory: (entry) =>
      set((state) => ({
        queryHistory: [...state.queryHistory.slice(-19), entry],
      })),
    clearHistory: () => set({ queryHistory: [] }),
    setChart: (chart) => set({ chart }),
    setInsights: (insights) => set({ insights }),
    reset: () =>
      set({
        loading: false,
        error: null,
        queryHistory: [],
        chart: null,
        insights: null,
      }),
  }));
};

const createHistoryId = (): string =>
  `history_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;

const EMPTY_ENGINE_PLUGINS: GridEnginePlugin[] = [];

type QuerySettings = {
  mode: QueryMode;
  scope: PromptScope;
  provider: AIProviderName;
};

const mergeSuggestions = (
  manualSuggestions: string[],
  generatedSuggestions: string[],
): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  [...manualSuggestions, ...generatedSuggestions].forEach((item) => {
    const value = item.trim();
    if (!value) return;
    const key = value.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(value);
  });

  return result.slice(0, 12);
};

const prettifyLabel = (value: string): string => {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const formatRowDetails = (
  row: GridRow,
  baseColumns: GridColumnDefinition[],
  excludeKeys: Set<string>,
): string => {
  const parts: string[] = [];

  baseColumns.forEach((column) => {
    const key = String(column.key);
    if (excludeKeys.has(key)) return;
    const value = row[key];
    if (value === null || value === undefined) return;
    const text = String(value).trim();
    if (!text) return;
    parts.push(`${column.label}: ${text}`);
  });

  return parts.join(", ");
};

const deriveColumnsFromRows = (rows: GridRow[]): GridColumnDefinition[] => {
  const schema = buildDatasetSchema(rows);
  return schema.map((column) => ({
    key: column.name,
    label: prettifyLabel(column.name),
    sortable: true,
    resizable: true,
    filterable: true,
    groupable: true,
    aggregatable: column.type === "number",
  }));
};

const toTableColumns = (
  baseColumns: GridColumnDefinition[],
  rows: GridRow[],
  compactForAggregates: boolean,
): TableColumn<GridRow>[] => {
  const isHiddenKey = (key: string): boolean =>
    key === "children" || key.startsWith("__");

  const labelByKey = new Map<string, string>();
  baseColumns.forEach((column) => {
    labelByKey.set(String(column.key), column.label);
  });

  const hasValue = (key: string): boolean =>
    rows.some((row) => {
      const value = row[key];
      if (value === null || value === undefined) return false;
      if (typeof value === "string") return value.trim().length > 0;
      return true;
    });

  const baseKeys = baseColumns.map((column) => String(column.key));
  const dynamicKeys = new Set<string>();
  rows.forEach((row) => {
    Object.keys(row).forEach((key) => {
      if (!baseKeys.includes(key) && !isHiddenKey(key)) {
        dynamicKeys.add(key);
      }
    });
  });

  const orderedKeys = [
    ...baseKeys
      .filter((key) => !isHiddenKey(key))
      .filter((key) => !compactForAggregates || hasValue(key)),
    ...Array.from(dynamicKeys).filter((key) => hasValue(key)),
  ];

  return orderedKeys.map((key) => ({
    key,
    label: labelByKey.get(key) ?? prettifyLabel(key),
    sortable: true,
    resizable: true,
    showFilter: true,
    render: (value: unknown) => {
      if (typeof value === "number" && Number.isFinite(value)) {
        return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(2);
      }
      return String(value ?? "-");
    },
  }));
};

const getRowId = (row: GridRow, index: number): string | number => {
  const treeNodeId = row.__treeNodeId;
  if (typeof treeNodeId === "string" || typeof treeNodeId === "number") {
    return treeNodeId;
  }
  const id = row.id;
  if (typeof id === "string" || typeof id === "number") return id;
  return `row_${index}`;
};

export const RGGrid = forwardRef<RGGridApi, RGGridProps>(function RGGrid(
  {
    data,
    columns,
    title = "RG Grid AI Analytics",
    defaultPageSize = 15,
    defaultQueryMode = "nlq",
    defaultPromptScope = "auto",
    showQueryInput = true,
    showInsights = true,
    showCharts = true,
    useGroupTree = true,
    defaultProvider = "openai",
    promptSuggestions = [],
    enginePlugins = EMPTY_ENGINE_PLUGINS,
    onSnapshotChange,
    onQueryHistoryChange,
    onChartChange,
    onInsightsChange,
  },
  ref,
) {
  const baseColumns = useMemo(
    () =>
      Array.isArray(columns) && columns.length > 0
        ? columns
        : deriveColumnsFromRows(data),
    [columns, data],
  );

  const engineRef = useRef<CoreEngine<GridRow> | null>(null);
  if (!engineRef.current) {
    engineRef.current = createCoreEngine({
      rows: data,
      columns: baseColumns,
      pageSize: defaultPageSize,
      plugins: enginePlugins,
    });
  }

  const gridInstanceRef = useRef<GridInstance | null>(null);
  if (!gridInstanceRef.current && engineRef.current) {
    gridInstanceRef.current = createGridInstance(engineRef.current);
  }

  const storeRef = useRef<StoreApi<RGGridStoreState> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createRGGridStore();
  }
  const gridStore = storeRef.current;

  const [snapshot, setSnapshot] = useState<GridEngineSnapshot>(() =>
    engineRef.current ? engineRef.current.getSnapshot() : ({} as GridEngineSnapshot),
  );
  const schemaSignature = useMemo(
    () =>
      snapshot.schema
        .map((column) => `${column.name}:${column.type}`)
        .sort()
        .join("|"),
    [snapshot.schema],
  );
  const stableSchema = useMemo(() => snapshot.schema, [schemaSignature]);

  const nlqPluginRef = useRef<NLQPlugin | null>(null);
  const chartPluginRef = useRef<ChartPlugin | null>(null);
  const insightsPluginRef = useRef<InsightsPlugin | null>(null);
  const aiPluginRef = useRef<AIQueryPlugin | null>(null);
  const latestChartIntentRef = useRef<ChartIntent | null>(null);
  const [chartVisible, setChartVisible] = useState(false);
  const [insightsVisible, setInsightsVisible] = useState(false);
  const [datasetExplanation, setDatasetExplanation] = useState<DatasetExplanation | null>(null);
  const [datasetExplainVisible, setDatasetExplainVisible] = useState(false);
  const [datasetExplainLoading, setDatasetExplainLoading] = useState(false);
  const [generatedSuggestions, setGeneratedSuggestions] = useState<string[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [querySettings, setQuerySettings] = useState<QuerySettings>({
    mode: defaultQueryMode,
    scope: defaultPromptScope,
    provider: defaultProvider,
  });

  const loading = useStore(gridStore, (state) => state.loading);
  const error = useStore(gridStore, (state) => state.error);
  const queryHistory = useStore(gridStore, (state) => state.queryHistory);
  const chart = useStore(gridStore, (state) => state.chart);
  const insights = useStore(gridStore, (state) => state.insights);

  const syncDerivedState = useCallback((next: GridEngineSnapshot) => {
    const store = gridStore.getState();
    store.setInsights(null);
    onInsightsChange?.(null);
    store.setChart(null);
    onChartChange?.(null);
    setInsightsVisible(false);
    setChartVisible(false);
    setDatasetExplanation(null);
    setDatasetExplainVisible(false);
    store.setError(next.errors.length > 0 ? next.errors.join(" ") : null);
    setSnapshot(next);
    onSnapshotChange?.(next);
  }, [gridStore, onChartChange, onInsightsChange, onSnapshotChange]);

  const executeCommands = useCallback(
    (
      nextCommands: GridCommand[],
      chartIntent?: ChartIntent | null,
      mode: "replace" | "append" = "replace",
    ) => {
      const grid = gridInstanceRef.current;
      if (!grid) return;
      if (chartIntent !== undefined) {
        latestChartIntentRef.current = chartIntent;
      }
      const next = grid.execute(nextCommands, mode);
      syncDerivedState(next);
    },
    [syncDerivedState],
  );

  useEffect(() => {
    gridStore.getState().reset();
    onQueryHistoryChange?.([]);
  }, [gridStore, onQueryHistoryChange]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPlugins(enginePlugins);
  }, [enginePlugins]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const next = engine.setColumns(baseColumns);
    latestChartIntentRef.current = null;
    syncDerivedState(next);
  }, [baseColumns, syncDerivedState]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const next = engine.setRows(data);
    latestChartIntentRef.current = null;
    syncDerivedState(next);
  }, [data, syncDerivedState]);

  useEffect(() => {
    const currentSchema = stableSchema;
    const grid = gridInstanceRef.current;
    if (!grid) return;

    grid.resetPlugins();
    grid.use(ruleEnginePlugin());
    grid.use(nlqPlugin());
    grid.use(
      chartPlugin({
        schema: currentSchema,
        onChart: onChartChange,
      }),
    );
    grid.use(
      insightsPlugin({
        schema: currentSchema,
        onInsights: onInsightsChange,
      }),
    );

    const aiOptions: AIQueryGridPluginOptions = {
      schema: currentSchema,
      onExecute: (nextCommands, context) => {
        executeCommands(nextCommands, context?.chart ?? null);
      },
    };
    grid.use(aiQueryPlugin(aiOptions));

    chartPluginRef.current = grid.getFeature<ChartPlugin>("chartPlugin") ?? null;
    insightsPluginRef.current = grid.getFeature<InsightsPlugin>("insightsPlugin") ?? null;
    nlqPluginRef.current = grid.getFeature<NLQPlugin>("nlqPlugin") ?? null;
    aiPluginRef.current = grid.getFeature<AIQueryPlugin>("aiQueryPlugin") ?? null;

    gridStore.getState().clearHistory();
    onQueryHistoryChange?.([]);

    const currentSnapshot = engineRef.current?.getSnapshot();
    if (currentSnapshot) {
      syncDerivedState(currentSnapshot);
    }
  }, [
    executeCommands,
    gridStore,
    onChartChange,
    onInsightsChange,
    onQueryHistoryChange,
    schemaSignature,
    stableSchema,
    syncDerivedState,
  ]);

  useEffect(() => {
    aiPluginRef.current?.setProvider(defaultProvider);
  }, [defaultProvider]);

  useEffect(() => {
    setQuerySettings({
      mode: defaultQueryMode,
      scope: defaultPromptScope,
      provider: defaultProvider,
    });
  }, [defaultProvider, defaultPromptScope, defaultQueryMode]);

  const runNLQ = useCallback(
    (prompt: string, scope: PromptScope = "auto"): GridCommand[] => {
      const shouldContinue = resolveContinuationFromScope(scope, prompt);
      const nlq = nlqPluginRef.current;
      if (!nlq) return [];

      const parsed = nlq.parse(prompt, {
        schema: stableSchema,
        previousCommands: shouldContinue ? snapshot.commands : [],
      });
      if (parsed.commands.length > 0) {
        executeCommands(parsed.commands, null);
      }
      return parsed.commands;
    },
    [executeCommands, snapshot.commands, stableSchema],
  );

  const runAIQueryDetailed = useCallback(
    async (
      prompt: string,
      provider?: AIProviderName,
      scope: PromptScope = "auto",
    ): Promise<AIQueryPluginResult> => {
      const aiPlugin = aiPluginRef.current;
      if (!aiPlugin) {
        throw new Error("AI query plugin is not initialized.");
      }
      return aiPlugin.runPrompt(prompt, provider, scope);
    },
    [],
  );

  const runAIQuery = useCallback(
    async (
      prompt: string,
      provider?: AIProviderName,
      scope: PromptScope = "auto",
    ): Promise<GridCommand[]> => {
      const result = await runAIQueryDetailed(prompt, provider, scope);
      return result.commands;
    },
    [runAIQueryDetailed],
  );

  const onSubmitQuery = useCallback(
    async ({
      prompt,
      mode,
      scope,
      provider,
    }: {
      prompt: string;
      mode: QueryMode;
      scope: PromptScope;
      provider: AIProviderName;
    }) => {
      const store = gridStore.getState();
      store.setLoading(true);
      store.setError(null);
      setQuerySettings({ mode, scope, provider });

      if (mode === "ai") {
        aiPluginRef.current?.setProvider(provider);
      }

      try {
        if (mode === "nlq") {
          const commands = runNLQ(prompt, scope);
          if (commands.length === 0) {
            store.setError(
              "No NLQ rule matched this prompt. Try 'Top 10 customers by revenue'.",
            );
            return;
          }
        } else {
          try {
            const result = await runAIQueryDetailed(prompt, provider, scope);
            const commands = result.commands;
            if (commands.length === 0) {
              const fallbackCommands = runNLQ(prompt, scope);
              if (fallbackCommands.length === 0) {
                throw new Error(
                  "AI returned no executable commands, and NLQ fallback also failed.",
                );
              }
              store.setError(
                "AI returned no commands. Applied deterministic NLQ fallback.",
              );
            } else if (result.errors.length > 0) {
              store.setError(
                `AI response warnings: ${result.errors.slice(0, 2).join(" ")}`,
              );
            }
          } catch (aiError) {
            const fallbackCommands = runNLQ(prompt, scope);
            if (fallbackCommands.length > 0) {
              const message =
                aiError instanceof Error ? aiError.message : "AI query failed.";
              store.setError(`${message} Applied deterministic NLQ fallback.`);
            } else {
              throw aiError;
            }
          }
        }

        store.addHistory({
          id: createHistoryId(),
          prompt,
          mode,
          scope,
          provider,
          timestamp: new Date().toISOString(),
        });
        onQueryHistoryChange?.(gridStore.getState().queryHistory);
      } catch (queryError) {
        store.setError(
          queryError instanceof Error ? queryError.message : "Query execution failed.",
        );
      } finally {
        store.setLoading(false);
      }
    },
    [gridStore, onQueryHistoryChange, runAIQueryDetailed, runNLQ],
  );

  const activeGroupColumn = useMemo(() => {
    return snapshot.commands
      .filter((command): command is Extract<GridCommand, { type: "group" }> =>
        command.type === "group",
      )
      .at(-1)?.column;
  }, [snapshot.commands]);

  const filteredRawRows = useMemo(() => {
    const filterCommands = snapshot.commands.filter(
      (command): command is Extract<GridCommand, { type: "filter" }> =>
        command.type === "filter",
    );
    if (filterCommands.length === 0) return snapshot.rawRows;

    return snapshot.rawRows.filter((row) =>
      filterCommands.every((command) =>
        evaluateFilter(row, command.column, command.operator, command.value),
      ),
    );
  }, [snapshot.commands, snapshot.rawRows]);

  const groupedTreeRows = useMemo(() => {
    if (!useGroupTree || !activeGroupColumn) return null;

    const aggregateCommands = snapshot.commands.filter(
      (command): command is Extract<GridCommand, { type: "aggregate" }> =>
        command.type === "aggregate",
    );
    const summaryFieldSet = new Set<string>([
      activeGroupColumn,
      "count",
      ...aggregateCommands.flatMap((command) => [
        command.column,
        `${command.fn}_${command.column}`,
      ]),
    ]);

    return snapshot.rows.map((groupRow, groupIndex) => {
      const groupValue = String(groupRow[activeGroupColumn] ?? "(empty)");
      const parentId = `group:${activeGroupColumn}:${groupValue}:${groupIndex}`;

      const children = filteredRawRows
        .filter(
          (row) =>
            String(row[activeGroupColumn] ?? "(empty)") === groupValue,
        )
        .map((row, childIndex) => {
          const detailText = formatRowDetails(row, baseColumns, summaryFieldSet);
          const childRow: GridRow = {
            ...row,
            __treeNodeId: `${parentId}:child:${childIndex}`,
            __rowDetails: detailText,
          };

          aggregateCommands.forEach((command) => {
            const metricKey = `${command.fn}_${command.column}`;
            childRow[metricKey] = row[command.column];
          });

          return childRow;
        });

      const parentSummary: GridRow = Object.entries(groupRow).reduce<GridRow>(
        (acc, [key, value]) => {
          if (summaryFieldSet.has(key)) {
            acc[key] = value;
            return acc;
          }

          if (typeof value === "string" && value.includes(",")) {
            acc[key] = undefined;
            return acc;
          }

          acc[key] = value;
          return acc;
        },
        {},
      );

      return {
        ...parentSummary,
        __treeNodeId: parentId,
        __rowDetails: undefined,
        children,
      };
    });
  }, [
    activeGroupColumn,
    baseColumns,
    filteredRawRows,
    snapshot.commands,
    snapshot.rows,
    useGroupTree,
  ]);

  const treeConfig = useMemo<TreeConfig<GridRow> | undefined>(() => {
    if (!groupedTreeRows) return undefined;
    return {
      childrenKey: "children",
      defaultExpanded: false,
      getId: (row) => {
        const value = row.__treeNodeId;
        if (typeof value === "string" || typeof value === "number") return value;
        return String(row.id ?? "");
      },
    };
  }, [groupedTreeRows]);

  const displayRows = groupedTreeRows ?? snapshot.rows;

  const runInsightsManually = useCallback((): InsightReport => {
    const insightsPluginApi = insightsPluginRef.current;
    if (!insightsPluginApi) {
      throw new Error("Insights plugin is not installed.");
    }
    const report = insightsPluginApi.analyze(filteredRawRows);
    const store = gridStore.getState();
    store.setInsights(report);
    setInsightsVisible(true);
    return report;
  }, [filteredRawRows, gridStore]);

  const runChartManually = useCallback(
    (preferredType: ChartType = "bar"): ChartConfig | null => {
      const chartPluginApi = chartPluginRef.current;
      if (!chartPluginApi) {
        return null;
      }
      const intent = latestChartIntentRef.current;
      const nextChart = intent
        ? chartPluginApi.createFromIntent(snapshot.rawRows, intent)
        : chartPluginApi.createFromCommands(
            snapshot.rawRows,
            snapshot.commands,
            preferredType,
          );
      const store = gridStore.getState();
      store.setChart(nextChart);
      setChartVisible(true);
      return nextChart;
    },
    [gridStore, snapshot.commands, snapshot.rawRows],
  );

  const runExplainDatasetManually = useCallback(async (): Promise<DatasetExplanation | null> => {
    const store = gridStore.getState();
    setDatasetExplainLoading(true);
    store.setError(null);

    try {
      const explanation = await explainDatasetWithAI(filteredRawRows, stableSchema, {
        provider: querySettings.provider,
      });
      setDatasetExplanation(explanation);
      setDatasetExplainVisible(true);
      return explanation;
    } catch (error) {
      store.setError(
        error instanceof Error ? error.message : "Dataset explanation failed.",
      );
      return null;
    } finally {
      setDatasetExplainLoading(false);
    }
  }, [filteredRawRows, gridStore, querySettings.provider, stableSchema]);

  useEffect(() => {
    let cancelled = false;
    setSuggestionsLoading(true);

    generateQuerySuggestions(data, stableSchema, {
      provider: querySettings.provider,
      includeAI: querySettings.mode === "ai",
    })
      .then((suggestions) => {
        if (cancelled) return;
        setGeneratedSuggestions(suggestions);
      })
      .catch(() => {
        if (cancelled) return;
        setGeneratedSuggestions([]);
      })
      .finally(() => {
        if (cancelled) return;
        setSuggestionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [data, querySettings.mode, querySettings.provider, stableSchema]);

  const allSuggestions = useMemo(
    () => mergeSuggestions(promptSuggestions, generatedSuggestions),
    [generatedSuggestions, promptSuggestions],
  );

  const runSuggestionPrompt = useCallback(
    async (prompt: string) => {
      if (loading) return;
      await onSubmitQuery({
        prompt,
        mode: querySettings.mode,
        scope: querySettings.scope,
        provider: querySettings.provider,
      });
    },
    [loading, onSubmitQuery, querySettings.mode, querySettings.provider, querySettings.scope],
  );

  const groupedFocusColumns = useMemo<TableColumn<GridRow>[] | null>(() => {
    if (!groupedTreeRows || !activeGroupColumn) return null;

    const labelByKey = new Map<string, string>();
    baseColumns.forEach((column) => {
      labelByKey.set(String(column.key), column.label);
    });

    const columns: TableColumn<GridRow>[] = [
      {
        key: activeGroupColumn,
        label: labelByKey.get(activeGroupColumn) ?? prettifyLabel(activeGroupColumn),
        sortable: true,
        resizable: true,
      },
    ];

    const aggregateCommands = snapshot.commands.filter(
      (command): command is Extract<GridCommand, { type: "aggregate" }> =>
        command.type === "aggregate",
    );

    aggregateCommands.forEach((command) => {
      const metricKey = `${command.fn}_${command.column}`;
      columns.push({
        key: metricKey,
        label: `${command.fn.toUpperCase()}(${labelByKey.get(command.column) ?? prettifyLabel(command.column)})`,
        sortable: true,
        resizable: true,
        render: (value: unknown) => {
          if (value === null || value === undefined) {
            return "";
          }
          if (typeof value === "number" && Number.isFinite(value)) {
            return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(2);
          }
          return String(value);
        },
      });
    });

    const hasAggregateMetrics = aggregateCommands.length > 0;
    if (!hasAggregateMetrics && snapshot.rows.some((row) => typeof row.count === "number")) {
      columns.push({
        key: "count",
        label: "Count",
        sortable: true,
        resizable: true,
      });
    }

    columns.push({
      key: "__rowDetails",
      label: "Details",
      sortable: false,
      resizable: true,
      render: (value: unknown) => String(value ?? ""),
    });

    return columns;
  }, [activeGroupColumn, baseColumns, groupedTreeRows, snapshot.commands, snapshot.rows]);

  useImperativeHandle(
    ref,
    (): RGGridApi => ({
      sort: (column, direction) => {
        const next = engineRef.current?.sort(column, direction);
        if (next) {
          latestChartIntentRef.current = null;
          syncDerivedState(next);
        }
      },
      filter: (column, operator, value) => {
        const next = engineRef.current?.filter(column, operator, value);
        if (next) {
          latestChartIntentRef.current = null;
          syncDerivedState(next);
        }
      },
      groupBy: (column) => {
        const next = engineRef.current?.groupBy(column);
        if (next) {
          latestChartIntentRef.current = null;
          syncDerivedState(next);
        }
      },
      aggregate: (column, type) => {
        const next = engineRef.current?.aggregate(column, type);
        if (next) {
          latestChartIntentRef.current = null;
          syncDerivedState(next);
        }
      },
      limit: (value) => {
        const next = engineRef.current?.limit(value);
        if (next) {
          latestChartIntentRef.current = null;
          syncDerivedState(next);
        }
      },
      execute: (nextCommands) => {
        executeCommands(nextCommands, null, "replace");
      },
      append: (nextCommands) => {
        executeCommands(nextCommands, undefined, "append");
      },
      runNLQ: (prompt, scope) => runNLQ(prompt, scope),
      runAIQuery: async (prompt, provider, scope) =>
        runAIQuery(prompt, provider, scope),
      setAIProvider: (provider) => {
        aiPluginRef.current?.setProvider(provider);
      },
      clearCommands: () => {
        const next = engineRef.current?.clearCommands();
        if (next) {
          latestChartIntentRef.current = null;
          syncDerivedState(next);
        }
      },
      clearHistory: () => {
        aiPluginRef.current?.clearHistory();
        gridStore.getState().clearHistory();
        onQueryHistoryChange?.([]);
      },
      generateChart: (preferredType = "bar") => runChartManually(preferredType),
      runInsights: () => runInsightsManually(),
      explainDataset: async () => runExplainDatasetManually(),
      getChart: () => gridStore.getState().chart,
      getInsights: () => gridStore.getState().insights,
      getDatasetExplanation: () => datasetExplanation,
      getQueryHistory: () => [...gridStore.getState().queryHistory],
      getSnapshot: () => engineRef.current?.getSnapshot() ?? snapshot,
    }),
    [
      datasetExplanation,
      executeCommands,
      gridStore,
      onQueryHistoryChange,
      runAIQuery,
      runChartManually,
      runExplainDatasetManually,
      runInsightsManually,
      runNLQ,
      snapshot,
      syncDerivedState,
    ],
  );

  const viewColumns = useMemo(
    () => {
      if (groupedFocusColumns) return groupedFocusColumns;
      const compactForAggregates = snapshot.commands.some(
        (command) => command.type === "group" || command.type === "aggregate",
      );
      return toTableColumns(
        baseColumns,
        displayRows,
        groupedTreeRows ? false : compactForAggregates,
      );
    },
    [baseColumns, displayRows, groupedFocusColumns, groupedTreeRows, snapshot.commands],
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-gradient-to-r from-slate-900 to-slate-800 p-4 text-white shadow-sm">
        <div className="text-lg font-semibold">{title}</div>
        <div className="mt-1 text-sm text-slate-200">
          Natural language analytics with deterministic command execution.
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-300">
          <span>Total rows: {snapshot.summary.totalRows.toLocaleString()}</span>
          <span>Visible rows: {snapshot.rows.length.toLocaleString()}</span>
          <span>Commands: {snapshot.commands.length}</span>
          <span>Selection: {snapshot.selectedRowIds.length}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {showCharts ? (
            <button
              type="button"
              onClick={() => {
                runChartManually();
              }}
              disabled={loading || snapshot.rows.length === 0}
              className="rounded-md border border-slate-200/50 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {chartVisible ? "Refresh Chart" : "Generate Chart"}
            </button>
          ) : null}
          {showInsights ? (
            <button
              type="button"
              onClick={runInsightsManually}
              disabled={loading || snapshot.rows.length === 0}
              className="rounded-md border border-slate-200/50 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {insightsVisible ? "Refresh Insights" : "Run Insights"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              void runExplainDatasetManually();
            }}
            disabled={loading || datasetExplainLoading || filteredRawRows.length === 0}
            className="rounded-md border border-slate-200/50 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {datasetExplainLoading
              ? "Explaining..."
              : datasetExplainVisible
                ? "Refresh Explanation"
                : "Explain Dataset"}
          </button>
        </div>
      </div>

      {showQueryInput ? (
        <>
          <AiQueryInput
            loading={loading}
            defaultMode={defaultQueryMode}
            defaultScope={defaultPromptScope}
            history={queryHistory}
            provider={defaultProvider}
            suggestions={[]}
            onSubmit={onSubmitQuery}
            onSettingsChange={setQuerySettings}
          />
          <AiSuggestions
            suggestions={allSuggestions}
            loading={suggestionsLoading}
            onSelect={(suggestion) => {
              void runSuggestionPrompt(suggestion);
            }}
          />
        </>
      ) : null}

      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <AdvancedTable
        data={displayRows}
        columns={viewColumns}
        tree={treeConfig}
        defaultPageSize={defaultPageSize}
        pagination
        sortable
        resizable
        rowReorderable={false}
        showThemeSwitch={false}
        getRowId={getRowId}
        handleRowClicked={(row, index) => {
          const next = engineRef.current?.toggleRowSelection(getRowId(row, index));
          if (next) {
            setSnapshot(next);
            onSnapshotChange?.(next);
          }
        }}
      />

      {datasetExplainVisible && datasetExplanation ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">
            Dataset Explanation ({datasetExplanation.source.toUpperCase()})
          </h3>
          <ul className="mb-4 space-y-1 text-sm text-slate-700">
            {datasetExplanation.analysis.map((line, index) => (
              <li key={`analysis-${index}`} className="rounded-md bg-slate-50 px-3 py-2">
                {line}
              </li>
            ))}
          </ul>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Revenue by country
              </div>
              <ul className="space-y-1 text-sm text-slate-700">
                {datasetExplanation.summary.revenueByCountry.slice(0, 6).map((entry) => (
                  <li key={`country-${entry.key}`} className="flex justify-between rounded bg-slate-50 px-2 py-1">
                    <span>{entry.key}</span>
                    <span>{entry.revenue.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Revenue by quarter
              </div>
              <ul className="space-y-1 text-sm text-slate-700">
                {datasetExplanation.summary.revenueByQuarter.slice(0, 6).map((entry) => (
                  <li key={`quarter-${entry.key}`} className="flex justify-between rounded bg-slate-50 px-2 py-1">
                    <span>{entry.key}</span>
                    <span>{entry.revenue.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {showCharts && chartVisible ? <ChartRenderer config={chart} /> : null}
      {showInsights && insightsVisible ? <InsightsPanel report={insights} /> : null}
    </div>
  );
});

export default RGGrid;
