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
import { aggregateValues, evaluateFilter } from "../grid/rowModel";
import {
  aiQueryPlugin,
  type AIQueryPlugin,
  type AIQueryGridPluginOptions,
  type AIQueryPluginResult,
} from "../plugins/aiQueryPlugin";
import { chartPlugin, type ChartIntent, type ChartPlugin } from "../plugins/chartPlugin";
import { insightsPlugin, type InsightsPlugin } from "../plugins/insightsPlugin";
import {
  createDefaultProviderManager,
  type AIProviderName,
  type ProviderManager,
} from "../ai/providerManager";
import { resolveContinuationFromScope } from "../ai/queryScope";
import type { ChartConfig, ChartType } from "../charts/chartGenerator";
import { generateInsightsWithAI, type InsightReport } from "../insights/insightEngine";
import {
  explainDatasetWithAI,
  type DatasetExplanation,
} from "../insights/explainDataset";
import type { TreeConfig } from "../features/tree/types";
import type { FeaturePlugin } from "../plugins/types";
import {
  createGridInstance,
  type GridInstance,
} from "../grid/pluginSystem";
import {
  buildNLQValueHints,
  nlqPlugin,
  type NLQPlugin,
  type NLQValueHint,
} from "../plugins/nlqPlugin";
import { ruleEnginePlugin } from "../plugins/ruleEnginePlugin";

export type RGGridAIConfig = {
  endpoint?: string;
  providerManager?: ProviderManager;
  /** When true, AI mode can fall back to deterministic NLQ on failure. Default: false. */
  allowNLQFallback?: boolean;
  /** @deprecated Quick prompts are controlled via `quickPrompts`. */
  allowDeterministicSuggestionsInAIMode?: boolean;
};

export type RGGridProps = {
  data: GridRow[];
  columns?: GridColumnDefinition[];
  title?: string;
  defaultPageSize?: number;
  defaultQueryMode?: QueryMode;
  /** Restrict the unified query bar modes (default: ["search","ai"]). */
  queryModes?: QueryMode[];
  defaultPromptScope?: PromptScope;
  /** Show or hide the overview header card (title, stats, built-in actions). */
  showHeader?: boolean;
  showQueryInput?: boolean;
  /** Show or hide the reset button that returns the grid to its initial state. Defaults to true. */
  showResetButton?: boolean;
  /** Quick prompts shown under the query bar (AI mode). Pass an empty array to hide. */
  quickPrompts?: string[];
  showInsights?: boolean;
  showCharts?: boolean;
  /** Show or hide the dataset explanation panel (when generated). */
  showDatasetExplanation?: boolean;
  useGroupTree?: boolean;
  /** When true, include columns found in row objects that are not in `columns`. Defaults to true. */
  includeDynamicColumns?: boolean;
  /** When true, uses a compact column set during grouped tree views (group column + metrics + details). Defaults to true. */
  useGroupedFocusColumns?: boolean;
  defaultProvider?: AIProviderName;
  ai?: RGGridAIConfig;
  /** @deprecated Use `quickPrompts` instead. */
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
  search: (query: string, columns?: string[]) => void;
  groupBy: (column: string) => void;
  aggregate: (column: string, type: "sum" | "avg" | "count") => void;
  limit: (value: number) => void;
  execute: (commands: GridCommand[]) => void;
  append: (commands: GridCommand[]) => void;
  reset: () => void;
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
  runInsights: () => Promise<InsightReport | null>;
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

const looksLikeSQL = (value: string): boolean => {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return false;

  if (
    normalized.startsWith("insert") ||
    normalized.startsWith("update") ||
    normalized.startsWith("delete")
  ) {
    return true;
  }

  const hasFrom = normalized.includes(" from ");
  const hasSqlClause =
    normalized.includes(" group by ") ||
    normalized.includes(" order by ") ||
    normalized.includes(" join ") ||
    normalized.includes(" having ") ||
    normalized.includes(" union ");

  if ((normalized.startsWith("select") || normalized.startsWith("with")) && hasFrom) {
    return true;
  }

  if (hasFrom && hasSqlClause) return true;
  if (hasFrom && normalized.includes(" as ")) return true;

  return false;
};

const normalizePromptList = (
  prompts: string[] | undefined,
  max = 10,
): string[] => {
  if (!Array.isArray(prompts)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  prompts.forEach((item) => {
    if (typeof item !== "string") return;
    const value = item.trim();
    if (!value) return;
    if (looksLikeSQL(value)) return;
    const key = value.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(value);
  });

  return result.slice(0, Math.max(0, Math.floor(max)));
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
  includeDynamicColumns: boolean,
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
  if (includeDynamicColumns) {
    rows.forEach((row) => {
      Object.keys(row).forEach((key) => {
        if (!baseKeys.includes(key) && !isHiddenKey(key)) {
          dynamicKeys.add(key);
        }
      });
    });
  }

  const orderedKeys = [
    ...baseKeys
      .filter((key) => !isHiddenKey(key))
      .filter((key) => !compactForAggregates || hasValue(key)),
    ...(includeDynamicColumns ? Array.from(dynamicKeys).filter((key) => hasValue(key)) : []),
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
    defaultQueryMode = "search",
    queryModes,
    defaultPromptScope = "auto",
    showHeader = true,
    showQueryInput = true,
    showResetButton = true,
    quickPrompts,
    showInsights = true,
    showCharts = true,
    showDatasetExplanation = true,
    useGroupTree = true,
    includeDynamicColumns = true,
    useGroupedFocusColumns = true,
    defaultProvider = "openai",
    ai,
    promptSuggestions,
    enginePlugins = EMPTY_ENGINE_PLUGINS,
    onSnapshotChange,
    onQueryHistoryChange,
    onChartChange,
    onInsightsChange,
  },
  ref,
) {
  const resolvedQueryModes = useMemo<QueryMode[]>(() => {
    const candidates =
      Array.isArray(queryModes) && queryModes.length > 0 ? queryModes : ["search", "ai"];
    const seen = new Set<QueryMode>();
    const normalized: QueryMode[] = [];

    candidates.forEach((candidate) => {
      if (candidate !== "search" && candidate !== "ai") return;
      if (seen.has(candidate)) return;
      seen.add(candidate);
      normalized.push(candidate);
    });

    return normalized.length > 0 ? normalized : ["search"];
  }, [queryModes]);
  const resolvedDefaultQueryMode = useMemo<QueryMode>(() => {
    return resolvedQueryModes.includes(defaultQueryMode)
      ? defaultQueryMode
      : resolvedQueryModes[0];
  }, [defaultQueryMode, resolvedQueryModes]);
  const aiModeAvailable = resolvedQueryModes.includes("ai");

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

  const aiProviderManager = useMemo<ProviderManager | undefined>(() => {
    if (ai?.providerManager) return ai.providerManager;
    if (ai?.endpoint) return createDefaultProviderManager(ai.endpoint);
    return undefined;
  }, [ai?.endpoint, ai?.providerManager]);

  const allowNLQFallback = ai?.allowNLQFallback ?? false;

  const nlqValueHints = useMemo<NLQValueHint[]>(() => {
    try {
      return buildNLQValueHints(data, stableSchema);
    } catch {
      return [];
    }
  }, [data, stableSchema]);

  const nlqPluginRef = useRef<NLQPlugin | null>(null);
  const chartPluginRef = useRef<ChartPlugin | null>(null);
  const insightsPluginRef = useRef<InsightsPlugin | null>(null);
  const aiPluginRef = useRef<AIQueryPlugin | null>(null);
  const latestChartIntentRef = useRef<ChartIntent | null>(null);
  const [chartVisible, setChartVisible] = useState(false);
  const [insightsVisible, setInsightsVisible] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [datasetExplanation, setDatasetExplanation] = useState<DatasetExplanation | null>(null);
  const [datasetExplainVisible, setDatasetExplainVisible] = useState(false);
  const [datasetExplainLoading, setDatasetExplainLoading] = useState(false);
  const [resetCounter, setResetCounter] = useState(0);
  const [querySettings, setQuerySettings] = useState<QuerySettings>({
    mode: resolvedDefaultQueryMode,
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
      providerManager: aiProviderManager,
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
    aiProviderManager,
    schemaSignature,
    stableSchema,
    syncDerivedState,
  ]);

  useEffect(() => {
    aiPluginRef.current?.setProvider(defaultProvider);
  }, [defaultProvider]);

  useEffect(() => {
    setQuerySettings({
      mode: resolvedDefaultQueryMode,
      scope: defaultPromptScope,
      provider: defaultProvider,
    });
  }, [defaultProvider, defaultPromptScope, resolvedDefaultQueryMode]);

  const runNLQ = useCallback(
    (prompt: string, scope: PromptScope = "auto"): GridCommand[] => {
      const shouldContinue = resolveContinuationFromScope(scope, prompt);
      const nlq = nlqPluginRef.current;
      if (!nlq) return [];

      const parsed = nlq.parse(prompt, {
        schema: stableSchema,
        previousCommands: shouldContinue ? snapshot.commands : [],
        valueHints: nlqValueHints,
      });
      if (parsed.commands.length > 0) {
        executeCommands(parsed.commands, null);
      }
      return parsed.commands;
    },
    [executeCommands, nlqValueHints, snapshot.commands, stableSchema],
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
      const hasNoExecutableCommands = result.errors.some((message) =>
        message.toLowerCase().includes("no executable commands"),
      );
      if (hasNoExecutableCommands || result.commands.length === 0) {
        throw new Error("AI returned no executable commands.");
      }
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
      if (mode === "ai") {
        store.setLoading(true);
      } else {
        store.setLoading(false);
      }
      store.setError(null);
      setQuerySettings({ mode, scope, provider });

      if (mode === "ai") {
        aiPluginRef.current?.setProvider(provider);
      }

      try {
        if (mode === "search") {
          const next = engineRef.current?.search(prompt);
          if (next) {
            latestChartIntentRef.current = null;
            syncDerivedState(next);
          }
        } else {
          const result = await runAIQueryDetailed(prompt, provider, scope);

          const hasNoExecutableCommands = result.errors.some((message) =>
            message.toLowerCase().includes("no executable commands"),
          );

          if (hasNoExecutableCommands || result.commands.length === 0) {
            if (allowNLQFallback) {
              const fallbackCommands = runNLQ(prompt, scope);
              if (fallbackCommands.length === 0) {
                store.setError("AI returned no executable commands.");
                return;
              }
              store.setError("AI returned no commands. Applied deterministic NLQ fallback.");
            } else {
              store.setError("AI returned no executable commands.");
              return;
            }
          } else if (result.errors.length > 0) {
            store.setError(`AI response warnings: ${result.errors.slice(0, 2).join(" ")}`);
          }
        }

        if (mode === "ai") {
          store.addHistory({
            id: createHistoryId(),
            prompt,
            mode,
            scope,
            provider,
            timestamp: new Date().toISOString(),
          });
          onQueryHistoryChange?.(gridStore.getState().queryHistory);
        }
      } catch (queryError) {
        if (mode === "ai" && allowNLQFallback) {
          const fallbackCommands = runNLQ(prompt, scope);
          if (fallbackCommands.length > 0) {
            const message =
              queryError instanceof Error ? queryError.message : "AI query failed.";
            store.setError(`${message} Applied deterministic NLQ fallback.`);
          } else {
            store.setError(
              queryError instanceof Error ? queryError.message : "Query execution failed.",
            );
          }
        } else {
          store.setError(
            queryError instanceof Error ? queryError.message : "Query execution failed.",
          );
        }
      } finally {
        if (mode === "ai") {
          store.setLoading(false);
        }
      }
    },
    [
      allowNLQFallback,
      gridStore,
      onQueryHistoryChange,
      runAIQueryDetailed,
      runNLQ,
      syncDerivedState,
    ],
  );

  const activeGroupColumns = useMemo(() => {
    const columns: string[] = [];

    snapshot.commands.forEach((command) => {
      if (command.type !== "group") return;
      const normalized = command.column.trim().toLowerCase();
      if (!normalized) return;
      const existingIndex = columns.findIndex(
        (column) => column.toLowerCase() === normalized,
      );
      if (existingIndex >= 0) {
        columns.splice(existingIndex, 1);
      }
      columns.push(command.column);
    });

    return columns;
  }, [snapshot.commands]);

  const filteredRawRows = useMemo(() => {
    const filterCommands = snapshot.commands.filter(
      (command): command is Extract<GridCommand, { type: "filter" }> =>
        command.type === "filter",
    );
    const searchCommand = snapshot.commands
      .filter((command): command is Extract<GridCommand, { type: "search" }> => command.type === "search")
      .at(-1);

    let rows = snapshot.rawRows;

    if (filterCommands.length > 0) {
      rows = rows.filter((row) =>
        filterCommands.every((command) =>
          evaluateFilter(row, command.column, command.operator, command.value),
        ),
      );
    }

    const query = searchCommand?.query?.trim() ?? "";
    if (query.length > 0) {
      const tokens = query
        .split(/\s+/g)
        .map((token) => token.trim().toLowerCase())
        .filter(Boolean);

      const columnsToSearch = (() => {
        const candidates =
          Array.isArray(searchCommand?.columns) && searchCommand.columns.length > 0
            ? searchCommand.columns
            : stableSchema.map((column) => column.name);

        return candidates.filter((column) => {
          const key = column.trim();
          if (!key) return false;
          if (key === "children") return false;
          if (key.startsWith("__")) return false;
          return true;
        });
      })();

      rows = rows.filter((row) => {
        if (tokens.length === 0) return true;
        const haystack = columnsToSearch
          .map((column) => row[column])
          .filter((value) => value !== null && value !== undefined)
          .map((value) => (value instanceof Date ? value.toISOString() : String(value)))
          .join(" ")
          .toLowerCase();

        return tokens.every((token) => haystack.includes(token));
      });
    }

    return rows;
  }, [snapshot.commands, snapshot.rawRows, stableSchema]);

  const groupedTreeRows = useMemo(() => {
    if (!useGroupTree || activeGroupColumns.length === 0) return null;

    const groupColumns = activeGroupColumns;
    const leafGroupColumn = groupColumns[groupColumns.length - 1];
    const labelColumnKey = String(baseColumns[0]?.key ?? leafGroupColumn ?? "");

    const aggregateCommands = snapshot.commands.filter(
      (command): command is Extract<GridCommand, { type: "aggregate" }> =>
        command.type === "aggregate",
    );
    const detailExcludeKeys = new Set<string>([
      ...groupColumns,
      "count",
      ...aggregateCommands.flatMap((command) => [
        command.column,
        `${command.fn}_${command.column}`,
      ]),
    ]);

    const toGroupKey = (row: GridRow): string => {
      return groupColumns
        .map((column) => {
          const value = String(row[column] ?? "(empty)");
          return `${encodeURIComponent(column)}=${encodeURIComponent(value)}`;
        })
        .join("::");
    };

    const leafKeys = new Set<string>();
    snapshot.rows.forEach((row) => {
      leafKeys.add(toGroupKey(row));
    });

    const rawRowsByLeafKey = new Map<string, GridRow[]>();
    filteredRawRows.forEach((row) => {
      const key = toGroupKey(row);
      if (!leafKeys.has(key)) return;
      const existing = rawRowsByLeafKey.get(key);
      if (existing) {
        existing.push(row);
      } else {
        rawRowsByLeafKey.set(key, [row]);
      }
    });

    type TreeRow = GridRow & { children?: GridRow[] };
    const roots: TreeRow[] = [];
    const nodeByPath = new Map<string, TreeRow>();
    const leafKeysByPath = new Map<string, Set<string>>();

    const registerLeafKey = (path: string, leafKey: string) => {
      const existing = leafKeysByPath.get(path);
      if (existing) {
        existing.add(leafKey);
        return;
      }
      leafKeysByPath.set(path, new Set([leafKey]));
    };

    const createGroupLabel = (column: string, value: string): string => {
      if (!labelColumnKey) return value;
      if (labelColumnKey.toLowerCase() === column.toLowerCase()) return value;
      return `${prettifyLabel(column)}: ${value}`;
    };

    snapshot.rows.forEach((leafRow, leafIndex) => {
      const leafKey = toGroupKey(leafRow);
      const pathValues: Record<string, string> = {};
      let parentPath = "";
      let parentNode: TreeRow | null = null;

      for (let level = 0; level < groupColumns.length; level += 1) {
        const column = groupColumns[level];
        const value = String(leafRow[column] ?? "(empty)");
        pathValues[column] = value;

        const token = `${encodeURIComponent(column)}=${encodeURIComponent(value)}`;
        const path = parentPath ? `${parentPath}::${token}` : token;

        registerLeafKey(path, leafKey);

        let node = nodeByPath.get(path);
        if (!node) {
          const isLeaf = level === groupColumns.length - 1;
          const base: GridRow = isLeaf ? { ...leafRow } : { ...pathValues };
          const label = createGroupLabel(column, value);

          base[labelColumnKey] = label;
          if (leafGroupColumn && leafGroupColumn !== labelColumnKey) {
            base[leafGroupColumn] = isLeaf ? base[leafGroupColumn] : label;
          }

          base.__rgGroupHeader = true;
          base.__rgGroupColumn = column;
          base.__rgGroupValue = value;
          base.__rgGroupLevel = level;
          base.__rgGroupPath = path;
          base.__treeNodeId = `group:${path}:${leafIndex}`;
          base.__rowDetails = undefined;

          node = {
            ...base,
            children: [],
          } as TreeRow;

          nodeByPath.set(path, node);
          if (parentNode) {
            parentNode.children ??= [];
            parentNode.children.push(node);
          } else {
            roots.push(node);
          }
        }

        parentNode = node;
        parentPath = path;
      }

      const leafNode = parentNode;
      if (!leafNode) return;

      const rawChildren = rawRowsByLeafKey.get(leafKey) ?? [];
      leafNode.children = rawChildren.map((row, childIndex) => {
        const detailText = formatRowDetails(row, baseColumns, detailExcludeKeys);
        const childRow: GridRow = {
          ...row,
          __treeNodeId: `${leafNode.__treeNodeId}:child:${childIndex}`,
          __rowDetails: detailText,
        };

        aggregateCommands.forEach((command) => {
          const metricKey = `${command.fn}_${command.column}`;
          childRow[metricKey] = row[command.column];
        });

        return childRow as TreeRow;
      });
    });

    const computeBucketRows = (path: string): GridRow[] => {
      const leafSet = leafKeysByPath.get(path);
      if (!leafSet) return [];
      const bucket: GridRow[] = [];
      leafSet.forEach((leafKey) => {
        const rows = rawRowsByLeafKey.get(leafKey);
        if (rows) bucket.push(...rows);
      });
      return bucket;
    };

    nodeByPath.forEach((node, path) => {
      const bucketRows = computeBucketRows(path);
      node.count = bucketRows.length;

      aggregateCommands.forEach((command) => {
        const metricValue = aggregateValues(bucketRows, command.column, command.fn);
        const metricKey = `${command.fn}_${command.column}`;
        node[metricKey] = metricValue;
        if (!Object.prototype.hasOwnProperty.call(node, command.column)) {
          node[command.column] = metricValue;
        }
      });
    });

    return roots;
  }, [
    activeGroupColumns,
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

  const runInsightsManually = useCallback(async (): Promise<InsightReport | null> => {
    const store = gridStore.getState();
    store.setError(null);

    if (querySettings.mode !== "ai") {
      store.setError("Enable AI Query Engine to generate insights.");
      return null;
    }

    setInsightsLoading(true);

    try {
      const report = await generateInsightsWithAI(filteredRawRows, stableSchema, {
        provider: querySettings.provider,
        providerManager: aiProviderManager,
      });
      store.setInsights(report);
      onInsightsChange?.(report);
      setInsightsVisible(true);
      return report;
    } catch (error) {
      store.setError(error instanceof Error ? error.message : "Insights generation failed.");
      return null;
    } finally {
      setInsightsLoading(false);
    }
  }, [
    filteredRawRows,
    gridStore,
    onInsightsChange,
    querySettings.mode,
    querySettings.provider,
    stableSchema,
    aiProviderManager,
  ]);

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
      if (querySettings.mode !== "ai") {
        store.setError("Enable AI Query Engine to explain the dataset.");
        return null;
      }

      const explanation = await explainDatasetWithAI(filteredRawRows, stableSchema, {
        provider: querySettings.provider,
        providerManager: aiProviderManager,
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
  }, [filteredRawRows, gridStore, querySettings.mode, querySettings.provider, stableSchema, aiProviderManager]);

  const resolvedQuickPrompts = useMemo(() => {
    if (!showQueryInput) return [];
    if (!aiModeAvailable) return [];
    if (querySettings.mode !== "ai") return [];

    const configured =
      quickPrompts !== undefined
        ? quickPrompts
        : promptSuggestions !== undefined
          ? promptSuggestions
          : undefined;

    if (Array.isArray(configured)) {
      return normalizePromptList(configured, 10);
    }

    return [];
  }, [
    aiModeAvailable,
    promptSuggestions,
    querySettings.mode,
    quickPrompts,
    showQueryInput,
  ]);

  const runSuggestionPrompt = useCallback(
    async (prompt: string) => {
      if (loading) return;
      if (!aiModeAvailable) return;
      await onSubmitQuery({
        prompt,
        mode: "ai",
        scope: querySettings.scope,
        provider: querySettings.provider,
      });
    },
    [aiModeAvailable, loading, onSubmitQuery, querySettings.provider, querySettings.scope],
  );

  const resetGrid = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;

    latestChartIntentRef.current = null;
    aiPluginRef.current?.clearHistory();

    engine.clearSelection();
    const next = engine.clearCommands();
    syncDerivedState(next);

    const store = gridStore.getState();
    store.reset();
    onQueryHistoryChange?.([]);

    setInsightsLoading(false);
    setDatasetExplainLoading(false);
    setQuerySettings({
      mode: resolvedDefaultQueryMode,
      scope: defaultPromptScope,
      provider: defaultProvider,
    });
    setResetCounter((current) => current + 1);
  }, [
    defaultPromptScope,
    defaultProvider,
    gridStore,
    onQueryHistoryChange,
    resolvedDefaultQueryMode,
    syncDerivedState,
  ]);

  const groupedFocusColumns = useMemo<TableColumn<GridRow>[] | null>(() => {
    if (!useGroupedFocusColumns) return null;
    if (!groupedTreeRows) return null;

    const labelByKey = new Map<string, string>();
    baseColumns.forEach((column) => {
      labelByKey.set(String(column.key), column.label);
    });

    const labelKey = String(baseColumns[0]?.key ?? activeGroupColumns[0] ?? "");
    if (!labelKey) return null;

    const columns: TableColumn<GridRow>[] = [
      {
        key: labelKey,
        label: "Group",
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

    if (snapshot.rows.some((row) => typeof row.count === "number")) {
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
  }, [
    activeGroupColumns,
    baseColumns,
    groupedTreeRows,
    snapshot.commands,
    snapshot.rows,
    useGroupedFocusColumns,
  ]);

  const groupHeaderPlugin = useMemo<FeaturePlugin<GridRow>>(() => {
    const aggregateCommands = snapshot.commands.filter(
      (command): command is Extract<GridCommand, { type: "aggregate" }> =>
        command.type === "aggregate",
    );

    const metricKeySet = new Set<string>();
    aggregateCommands.forEach((command) => {
      metricKeySet.add(command.column);
      metricKeySet.add(`${command.fn}_${command.column}`);
    });

    if (
      aggregateCommands.length === 0 &&
      snapshot.rows.some((row) => typeof row.count === "number")
    ) {
      metricKeySet.add("count");
    }

    const labelColumnKey =
      groupedFocusColumns?.[0]?.key !== undefined
        ? String(groupedFocusColumns[0].key)
        : String(baseColumns[0]?.key ?? "");

    return {
      name: "rgGridGroupHeaders",
      onCellRender: (ctx) => {
        const original = ctx.row as Record<string, unknown>;
        if (original.__rgGroupHeader !== true) return;

        const isLabelColumn = ctx.columnKey === labelColumnKey;
        const isMetricColumn = metricKeySet.has(ctx.columnKey);
        const className =
          "font-semibold text-[var(--rg-text-primary)] bg-[var(--rg-bg-muted)]";

        if (isLabelColumn || isMetricColumn) {
          return { className, blockEdit: true };
        }

        return {
          className,
          blockEdit: true,
          render: () => null,
        };
      },
    };
  }, [baseColumns, groupedFocusColumns, snapshot.commands, snapshot.rows]);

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
      search: (query, columns) => {
        const next = engineRef.current?.search(query, columns);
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
      reset: () => {
        resetGrid();
      },
      runNLQ: (prompt, scope) => runNLQ(prompt, scope),
      runAIQuery: async (prompt, provider, scope) =>
        runAIQuery(prompt, provider, scope),
      setAIProvider: (provider) => {
        aiPluginRef.current?.setProvider(provider);
        setQuerySettings((current) => ({
          ...current,
          provider,
        }));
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
      runInsights: async () => runInsightsManually(),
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
      resetGrid,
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
        includeDynamicColumns,
      );
    },
    [
      baseColumns,
      displayRows,
      groupedFocusColumns,
      groupedTreeRows,
      includeDynamicColumns,
      snapshot.commands,
    ],
  );

  return (
    <div className="space-y-4">
      {showHeader ? (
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
                onClick={() => {
                  void runInsightsManually();
                }}
                disabled={loading || insightsLoading || snapshot.rows.length === 0 || querySettings.mode !== "ai"}
                title={
                  !aiModeAvailable
                    ? "AI mode is disabled for this grid."
                    : querySettings.mode !== "ai"
                      ? "Switch to AI Query Engine to enable insights."
                    : undefined
                }
                className="rounded-md border border-slate-200/50 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {insightsLoading
                  ? "Generating..."
                  : insightsVisible
                    ? "Refresh Insights"
                    : "Run Insights"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                void runExplainDatasetManually();
              }}
              disabled={loading || datasetExplainLoading || filteredRawRows.length === 0 || querySettings.mode !== "ai"}
              title={
                !aiModeAvailable
                  ? "AI mode is disabled for this grid."
                  : querySettings.mode !== "ai"
                    ? "Switch to AI Query Engine to enable dataset explanation."
                  : undefined
              }
              className="rounded-md border border-slate-200/50 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {datasetExplainLoading
                ? "Explaining..."
                : datasetExplainVisible
                  ? "Refresh Explanation"
                  : "Explain Dataset"}
            </button>
            {showResetButton && !showQueryInput ? (
              <button
                type="button"
                onClick={resetGrid}
                disabled={loading || insightsLoading || datasetExplainLoading}
                className="rounded-md border border-slate-200/50 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reset
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {showQueryInput ? (
        <>
          <AiQueryInput
            key={`query-${resetCounter}`}
            loading={loading}
            modes={resolvedQueryModes}
            defaultMode={resolvedDefaultQueryMode}
            defaultScope={defaultPromptScope}
            history={queryHistory}
            provider={defaultProvider}
            providers={aiProviderManager?.listProviders()}
            suggestions={[]}
            onReset={showResetButton ? resetGrid : undefined}
            onSubmit={onSubmitQuery}
            onSettingsChange={setQuerySettings}
          />
          <AiSuggestions
            suggestions={resolvedQuickPrompts}
            title="Quick prompts"
            loading={false}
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
        key={`table-${resetCounter}`}
        data={displayRows}
        columns={viewColumns}
        tree={treeConfig}
        plugins={[groupHeaderPlugin]}
        defaultPageSize={defaultPageSize}
        pagination
        sortable
        resizable
        rowReorderable={false}
        showThemeSwitch={false}
        showSearchInput={false}
        getRowId={getRowId}
        handleRowClicked={(row, index) => {
          const next = engineRef.current?.toggleRowSelection(getRowId(row, index));
          if (next) {
            setSnapshot(next);
            onSnapshotChange?.(next);
          }
        }}
      />

      {showDatasetExplanation && datasetExplainVisible && datasetExplanation ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">Dataset explanation</h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="rounded-full bg-slate-100 px-2 py-0.5">
                Source: {datasetExplanation.source.toUpperCase()}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5">
                Rows: {datasetExplanation.summary.totalRows.toLocaleString()}
              </span>
              {(datasetExplanation.keyMetrics ?? []).map((metric) => {
                if (metric.stat === "rowCount") {
                  return (
                    <span
                      key={`metric-${metric.label}`}
                      className="rounded-full bg-slate-100 px-2 py-0.5"
                    >
                      {metric.label}: {datasetExplanation.summary.totalRows.toLocaleString()}
                    </span>
                  );
                }

                const column = metric.column;
                if (!column) return null;
                const profile = datasetExplanation.summary.columns.find(
                  (entry) => entry.column.toLowerCase() === column.toLowerCase(),
                );
                const stats = profile?.stats;
                if (!stats) return null;

                const value =
                  metric.stat === "sum"
                    ? stats.sum
                    : metric.stat === "avg"
                      ? stats.avg
                      : metric.stat === "min"
                        ? stats.min
                        : stats.max;
                const formatted = Number.isFinite(value)
                  ? Number.isInteger(value)
                    ? value.toLocaleString()
                    : value.toFixed(2)
                  : "-";

                return (
                  <span
                    key={`metric-${metric.stat}-${column}`}
                    className="rounded-full bg-slate-100 px-2 py-0.5"
                    title={`${metric.stat}(${column})`}
                  >
                    {metric.label}: {formatted}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Overview
              </div>
              <ul className="space-y-1 text-sm text-slate-700">
                {datasetExplanation.overview.map((line, index) => (
                  <li key={`overview-${index}`}>{line}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Key takeaways
              </div>
              <ul className="space-y-1 text-sm text-slate-700">
                {datasetExplanation.analysis.map((line, index) => (
                  <li
                    key={`analysis-${index}`}
                    className="rounded-md bg-slate-50 px-3 py-2"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {datasetExplanation.highlights && datasetExplanation.highlights.length > 0 ? (
            <div className="mt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Highlights
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {datasetExplanation.highlights.map((highlight) => {
                  const breakdown = datasetExplanation.summary.candidateBreakdowns.find(
                    (item) => item.id === highlight.breakdownId,
                  );
                  if (!breakdown) return null;

                  const caption =
                    breakdown.agg === "count"
                      ? `count by ${breakdown.dimension}`
                      : `${breakdown.agg}(${breakdown.metric ?? "value"}) by ${breakdown.dimension}`;
                  const topN = highlight.topN ?? 6;

                  return (
                    <div
                      key={highlight.breakdownId}
                      className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-800">
                            {highlight.title}
                          </div>
                          <div className="text-xs text-slate-500">{caption}</div>
                        </div>
                      </div>

                      {highlight.note ? (
                        <div className="mt-2 text-sm text-slate-700">{highlight.note}</div>
                      ) : null}

                      <ul className="mt-3 space-y-1 text-sm text-slate-700">
                        {breakdown.rows.slice(0, topN).map((row) => (
                          <li
                            key={`${highlight.breakdownId}-${row.key}`}
                            className="flex items-center justify-between rounded bg-slate-50 px-2 py-1"
                          >
                            <span className="truncate">{row.key}</span>
                            <span className="tabular-nums">
                              {Number.isInteger(row.value)
                                ? row.value.toLocaleString()
                                : row.value.toFixed(2)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {datasetExplanation.columns.length > 0 ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Column notes
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {datasetExplanation.columns.map((column) => (
                  <div
                    key={column.column}
                    className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div className="text-xs font-semibold text-slate-700">
                      {column.column}
                    </div>
                    <div className="text-sm text-slate-700">{column.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {datasetExplanation.recommendedQuestions &&
          datasetExplanation.recommendedQuestions.length > 0 ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Suggested next questions
              </div>
              <div className="flex flex-wrap gap-2">
                {datasetExplanation.recommendedQuestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      void runSuggestionPrompt(prompt);
                    }}
                    className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {showCharts && chartVisible ? <ChartRenderer config={chart} /> : null}
      {showInsights && insightsVisible ? (
        <InsightsPanel
          report={insights}
          onRunQuery={(prompt) => {
            void runSuggestionPrompt(prompt);
          }}
        />
      ) : null}
    </div>
  );
});

export default RGGrid;
