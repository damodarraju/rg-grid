import React, { ReactElement } from 'react';
import * as react_jsx_runtime from 'react/jsx-runtime';

type CoreRow<T> = {
    id: string | number;
    original: T;
    meta: Record<string, unknown>;
};
type ViewRow<T> = {
    id: string | number;
    original: T;
    depth?: number;
    visible: boolean;
    meta: Record<string, unknown>;
};
type GridApi<T> = {
    getRowId: (row: T, index: number) => string | number;
    getValue: (row: T, columnKey: string) => unknown;
    updateCell: (rowId: string | number, columnKey: string, nextValue: unknown, source?: string) => {
        previousRow: T;
        nextRow: T;
    } | null;
};
type GridContext<T> = {
    columns: Column<T>[];
    options: AdvancedTableProps<T>;
    api: GridApi<T>;
};
type CellRenderContext<T> = {
    row: T;
    rowId: string;
    rowMeta: Record<string, unknown>;
    column: Column<T>;
    columnKey: string;
    value: unknown;
    rawValue: unknown;
    isEditable: boolean;
    isEditing: boolean;
    theme: "light" | "dark";
    updateCell: (rowId: string, columnKey: string, nextValue: unknown, source?: string) => {
        previousRow: T;
        nextRow: T;
    } | null;
    getValue: (row: T, columnKey: string) => unknown;
};
type CellRenderResult = {
    className?: string;
    dataAttrs?: Record<string, string | undefined>;
    onMouseEnter?: React.MouseEventHandler<HTMLTableCellElement>;
    onMouseLeave?: React.MouseEventHandler<HTMLTableCellElement>;
    onClick?: React.MouseEventHandler<HTMLTableCellElement>;
    onDoubleClick?: React.MouseEventHandler<HTMLTableCellElement>;
    render?: (defaultRender: () => React.ReactNode) => React.ReactNode;
    blockEdit?: boolean;
};
type DataChangeContext<T> = {
    rowId: string;
    columnKey: string;
    oldValue: unknown;
    newValue: unknown;
    row: T;
    previousRow: T;
    source?: string;
};
type FeaturePlugin<T> = {
    name: string;
    priority?: number;
    setup?: (ctx: GridContext<T>) => void;
    transformRows?: (rows: CoreRow<T>[], ctx: GridContext<T>) => CoreRow<T>[];
    finalizeRows?: (rows: CoreRow<T>[], ctx: GridContext<T>) => ViewRow<T>[];
    onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
    onDataChange?: (ctx: DataChangeContext<T>) => void;
    getPublicApi?: () => Record<string, unknown>;
};
type GridPluginHooks<T> = {
    onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
    onDataChange?: (ctx: DataChangeContext<T>) => void;
    renderOverlay?: () => React.ReactNode;
    renderBelow?: () => React.ReactNode;
};
type LegacyGridPlugin<T> = {
    name: string;
    hooks?: GridPluginHooks<T>;
    api?: Record<string, unknown>;
};
type GridPlugin<T> = FeaturePlugin<T> | LegacyGridPlugin<T>;

type ColumnFilters = Record<string, string[]>;
type GlobalFilterMatcher<T> = (row: T, query: string) => boolean;
type FilteringPluginOptions<T> = {
    columnFilters: ColumnFilters;
    globalFilter?: string;
    getValue?: (row: T, columnKey: string) => unknown;
    globalFilterMatcher?: GlobalFilterMatcher<T>;
};
declare const useFilteringFeaturePlugin: <T>({ columnFilters, globalFilter, getValue, globalFilterMatcher, }: FilteringPluginOptions<T>) => FeaturePlugin<T>;

type TreeRowId = string | number;
type TreeConfig<T> = {
    getId?: (row: T) => TreeRowId;
    getParentId?: (row: T) => TreeRowId | undefined;
    childrenKey?: string;
    defaultExpanded?: boolean;
    expansionMode?: "multiple" | "single";
    indentSize?: number;
    lazyLoadChildren?: (row: T) => Promise<T[]>;
};
type TreeNode<T> = {
    id: TreeRowId;
    original: T;
    parentId?: TreeRowId;
    depth: number;
    children: TreeNode<T>[];
    expanded: boolean;
    loading?: boolean;
};
type TreeMeta = {
    depth: number;
    hasChildren: boolean;
    expanded: boolean;
};
type TreeRowMeta = TreeMeta & {
    treeParentId?: TreeRowId;
    treeLoading?: boolean;
};
type TreePluginApi = {
    toggleNode: (id: TreeRowId) => void;
    expandAll: () => void;
    collapseAll: () => void;
    isExpanded: (id: TreeRowId) => boolean;
};

type RuleAction = "error" | "warn" | "info";
type RuleContext = {
    signal: AbortSignal;
    cache: Map<string, any>;
};
type RuleCondition<T> = (value: any, row: T, context: RuleContext) => boolean | Promise<boolean>;
type Rule<T> = {
    column: keyof T | string;
    condition: RuleCondition<T>;
    action: RuleAction;
    message: string;
};
type RuleMatch<T> = {
    action: RuleAction;
    message: string;
    rule: Rule<T>;
    column: string;
    row: T;
    value: any;
};
type CellRuleMeta<T> = {
    action: RuleAction;
    messages: string[];
    matches: RuleMatch<T>[];
};
type GridRulesState<T> = {
    cellRules: Map<string, CellRuleMeta<T>>;
    getCellMeta: (rowId: string, column: string) => CellRuleMeta<T> | undefined;
};
type UseGridRulesOptions<T> = {
    getRowId?: (row: T, index: number) => string | number;
    getValue?: (row: T, column: string) => any;
};
declare const useGridRules: <T>(data: T[], rules?: Rule<T>[], options?: UseGridRulesOptions<T>) => GridRulesState<T>;

type AuditLog = {
    rowId: string | number;
    column: string;
    oldValue: any;
    newValue: any;
    timestamp: number;
    user?: string;
};
type AuditConfig = {
    enabled: boolean;
    getUser?: () => string;
    onAuditLog?: (log: AuditLog) => void;
    onAuditLogsChange?: (logs: AuditLog[]) => void;
};
type AuditTrailApi = {
    recordChange: (entry: Omit<AuditLog, "timestamp" | "user">) => void;
    getAuditLogs: () => AuditLog[];
    auditLogs: AuditLog[];
    clearAuditLogs: () => void;
    isCellEdited: (rowId: string | number, column: string) => boolean;
};
declare const useAuditTrail: (config?: AuditConfig) => AuditTrailApi;

type WorkflowConfig<T> = {
    column: keyof T | string;
    states: string[];
    transitions: Record<string, string[]>;
    allowTransitions?: boolean;
};
type WorkflowApi<T> = {
    getState: (row: T) => string;
    getAllowedTransitions: (state: string) => string[];
    canTransition: (from: string, to: string) => boolean;
    allowTransitions: boolean;
};
type UseWorkflowOptions<T> = {
    getValue?: (row: T, column: string) => any;
};
declare const useWorkflow: <T>(workflow?: WorkflowConfig<T>, options?: UseWorkflowOptions<T>) => WorkflowApi<T> | null;

type SearchMode = "standard" | "ai";
type AISearchStatus = "idle" | "running" | "success" | "error";
type AISearchModelOption = {
    id: string;
    label: string;
    description?: string;
};
type AISearchGroupedMetricValue = number | string | null;
type AISearchGroupedMetric = {
    key: string;
    label: string;
    value: AISearchGroupedMetricValue;
    format?: "number" | "currency" | "percent" | "string";
};
type AISearchGroupedRow = {
    key: string;
    label?: string;
    count?: number;
    metrics?: AISearchGroupedMetric[];
};
type AISearchGroupedSection = {
    groupBy: string;
    title?: string;
    rows: AISearchGroupedRow[];
};
type AISearchUiHints = {
    presentation?: "table" | "tree-group" | "pivot";
    groupBy?: string;
    groupByLevels?: string[];
    sortBy?: string;
    sortDirection?: "asc" | "desc";
    limit?: number;
    topNPerGroup?: number;
    includeGrandTotal?: boolean;
    expandGroups?: boolean;
    showGroupedMetricsPanel?: boolean;
};
type AIQueryPlanIntent = "explore" | "filter" | "group" | "rank" | "aggregate";
type AIQueryPlanFilterOperator = "eq" | "neq" | "contains" | "startsWith" | "endsWith" | "gt" | "gte" | "lt" | "lte" | "in";
type AIQueryPlanFilter = {
    column: string;
    operator: AIQueryPlanFilterOperator;
    value: unknown;
};
type AIQueryPlanMetricAggregate = "sum" | "avg" | "min" | "max" | "count";
type AIQueryPlanMetricFormat = "auto" | "number" | "currency" | "percent" | "string";
type AIQueryPlanMetric = {
    column: string;
    aggregate: AIQueryPlanMetricAggregate;
    label?: string;
    format?: AIQueryPlanMetricFormat;
};
type AIQueryPlanDateBucketUnit = "day" | "week" | "month" | "quarter" | "year";
type AIQueryPlanDateBucket = {
    column: string;
    unit: AIQueryPlanDateBucketUnit;
    label?: string;
};
type AIQueryPlanSort = {
    column: string;
    direction?: "asc" | "desc";
};
type AIQueryPlan = {
    version?: number;
    intent?: AIQueryPlanIntent;
    presentation?: "auto" | "table" | "tree-group" | "pivot";
    groupBy?: string[];
    filters?: AIQueryPlanFilter[];
    metrics?: AIQueryPlanMetric[];
    dateBuckets?: AIQueryPlanDateBucket[];
    sort?: AIQueryPlanSort;
    limit?: number;
    topNPerGroup?: number;
    includeGrandTotal?: boolean;
};
type AISearchResult = {
    summary?: string;
    explanation?: string;
    insights?: string[];
    groupedMetrics?: AISearchGroupedSection[];
    matchedRowIds?: Array<string | number>;
    plan?: AIQueryPlan;
    ui?: AISearchUiHints;
    metadata?: Record<string, unknown>;
};
type AISearchRequest<T> = {
    query: string;
    model: string;
    rows: T[];
    columns: Column<T>[];
    getRowId: (row: T, index: number) => string | number;
    getValue: (row: T, columnKey: string) => unknown;
    metadata?: Record<string, unknown>;
};
type AISearchExecutor<T> = (request: AISearchRequest<T>) => Promise<AISearchResult> | AISearchResult;
type AISearchPlanValidatorContext = {
    columns: Array<{
        key: string;
        label: string;
    }>;
};
type AISearchPlanValidationResult = {
    plan: AIQueryPlan | null;
    errors: string[];
};
type AISearchPlanValidator = (plan: unknown, context: AISearchPlanValidatorContext) => AISearchPlanValidationResult;
type AISearchPlanExecutionContext<T> = {
    request: AISearchRequest<T>;
    baseResult: AISearchResult;
};
type AISearchPlanExecutor<T> = (plan: AIQueryPlan, context: AISearchPlanExecutionContext<T>) => AISearchResult;
type StandardSearchMatcherContext<T> = {
    columns: Column<T>[];
    getValue: (row: T, columnKey: string) => unknown;
};
type StandardSearchMatcher<T> = (row: T, query: string, context: StandardSearchMatcherContext<T>) => boolean;
type AISearchState = {
    status: AISearchStatus;
    query: string;
    model: string;
    result: AISearchResult | null;
    error: string | null;
    lastCompletedAt?: number;
};
type AISearchConfig<T> = {
    enabled?: boolean;
    models?: AISearchModelOption[];
    defaultModel?: string;
    executor?: AISearchExecutor<T>;
    requestMode?: "full-data" | "plan-only";
    maxContextRows?: number;
    enablePlanExecution?: boolean;
    planValidator?: AISearchPlanValidator;
    planExecutor?: AISearchPlanExecutor<T>;
    onPlanValidationError?: (errors: string[], request: AISearchRequest<T>) => void;
    placeholder?: string;
    placeholderPrompts?: string[];
    placeholderIntervalMs?: number;
    runButtonLabel?: string;
    emptyQueryMessage?: string;
    applyRowFilter?: boolean;
    onResult?: (result: AISearchResult, request: AISearchRequest<T>) => void;
    onError?: (error: string, request: AISearchRequest<T>) => void;
};
type SearchConfig<T> = {
    enabled?: boolean;
    showToolbar?: boolean;
    defaultMode?: SearchMode;
    allowModeToggle?: boolean;
    standardPlaceholder?: string;
    aiPlaceholder?: string;
    standard?: {
        matcher?: StandardSearchMatcher<T>;
        query?: string;
        onQueryChange?: (query: string) => void;
    };
    ai?: AISearchConfig<T>;
};
type AISearchFeaturePluginApi = {
    getStatus: () => AISearchStatus;
    getResult: () => AISearchResult | null;
    getError: () => string | null;
    getFilteredCount: () => number;
    getTotalCount: () => number;
};
type AISearchFeaturePluginOptions = {
    mode: SearchMode;
    enabled: boolean;
    status: AISearchStatus;
    result: AISearchResult | null;
    error: string | null;
    applyRowFilter: boolean;
};

type Column<T> = {
    key: keyof T | string;
    label: string;
    sortable?: boolean;
    resizable?: boolean;
    editable?: boolean;
    showFilter?: boolean;
    width?: number;
    minWidth?: number;
    maxWidth?: number;
    align?: "left" | "center" | "right";
    render?: (value: unknown, row: T) => React.ReactNode;
};
type RGGridHandle = {
    getAuditLogs?: () => AuditLog[];
    clearAuditLogs?: () => void;
    getPlugin?: (name: string) => Record<string, unknown> | undefined;
};
type RemoteDataSort = {
    key: string;
    direction: "asc" | "desc";
};
type RemoteDataRequest = {
    page: number;
    pageSize: number | "all";
    sort?: RemoteDataSort;
    filters: ColumnFilters;
    globalFilter?: string;
    searchMode: SearchMode;
    aiQuery?: string;
    aiPlan?: AIQueryPlan;
};
type RemoteDataResult<T> = {
    rows: T[];
    totalRows: number;
    metadata?: Record<string, unknown>;
};
type RemoteDataSource<T> = {
    fetchRows: (request: RemoteDataRequest, context: {
        signal: AbortSignal;
    }) => Promise<RemoteDataResult<T>>;
};
type AdvancedTableProps<T> = {
    data: T[];
    columns: Column<T>[];
    theme?: "light" | "dark";
    audit?: AuditConfig;
    onAuditLog?: (log: AuditLog) => void;
    onAuditLogsChange?: (logs: AuditLog[]) => void;
    editable?: boolean;
    showRecentEdits?: boolean;
    rules?: Rule<T>[];
    workflow?: WorkflowConfig<T>;
    onStateChange?: (row: T, newState: string) => void;
    plugins?: GridPlugin<T>[];
    tree?: TreeConfig<T>;
    defaultPageSize?: number;
    sortable?: boolean;
    resizable?: boolean;
    rowReorderable?: boolean;
    showRowDragHandle?: boolean;
    getRowId?: (row: T, index: number) => string | number;
    maxBodyHeight?: number | string;
    pagination?: boolean;
    search?: SearchConfig<T>;
    searchRightSideElement?: ReactElement;
    loading?: boolean;
    remoteDataSource?: RemoteDataSource<T>;
    handleRowClicked?: (row: T, index: number, router: unknown) => void;
    storageKey?: string;
    /** Show or hide the built-in light/dark mode toggle. Defaults to true.
     *  Set to false when you control the theme externally via a wrapper:
     *  <div className="rg-theme-dark"><RGGrid ... showThemeSwitch={false} /></div> */
    showThemeSwitch?: boolean;
};
declare const AdvancedTable: <T extends Record<string, unknown>>(props: AdvancedTableProps<T> & {
    ref?: React.Ref<RGGridHandle>;
}) => JSX.Element;

type DarkLightModeSwitchProps = {
    /** Storage key for persisting theme preference. Defaults to "rg-theme" */
    storageKey?: string;
    /** Called after the theme changes, receives the new theme value */
    onChange?: (theme: "light" | "dark") => void;
    /** Controlled theme value. When provided, parent state is the source of truth. */
    theme?: "light" | "dark";
    /** Initial fallback theme when no persisted value exists. */
    defaultTheme?: "light" | "dark";
    /** Persist to localStorage. Defaults to true. */
    persist?: boolean;
    /** Sync `html.dark` class for app-wide dark mode. Defaults to true. */
    syncWithDocumentClass?: boolean;
};
/**
 * DarkLightModeSwitch
 *
 * A standalone pill-style toggle that switches between light and dark mode.
 * Reads / writes to localStorage and toggles the `html.dark` class so it
 * stays in sync with both AdvancedTable and Tailwind dark-mode utilities.
 *
 * Usage:
 *   import { DarkLightModeSwitch } from "@rg-grid/rg-grid";
 *   <DarkLightModeSwitch />
 */
declare function DarkLightModeSwitch({ storageKey, onChange, theme: controlledTheme, defaultTheme, persist, syncWithDocumentClass, }?: DarkLightModeSwitchProps): react_jsx_runtime.JSX.Element;

type UseFeaturePipelineArgs<T> = {
    data: T[];
    columns: Column<T>[];
    plugins: FeaturePlugin<T>[];
    options: AdvancedTableProps<T>;
    api: GridApi<T>;
};
type FeaturePipelineResult<T> = {
    rows: ViewRow<T>[];
    pluginApis: Record<string, Record<string, unknown>>;
};
declare const sortFeaturePlugins: <T>(plugins: FeaturePlugin<T>[]) => FeaturePlugin<T>[];
declare const useFeaturePipeline: <T>({ data, columns, plugins, options, api, }: UseFeaturePipelineArgs<T>) => FeaturePipelineResult<T>;

declare const FEATURE_PLUGIN_PRIORITY: {
    readonly tree: 1;
    readonly filtering: 2;
    readonly aiSearch: 2.5;
    readonly sorting: 3;
    readonly rowReorder: 4;
    readonly pagination: 5;
    readonly rules: 6;
    readonly workflow: 7;
    readonly audit: 8;
};

type UseTreeModelArgs<T> = {
    rows: CoreRow<T>[];
    config?: TreeConfig<T>;
};
type UseTreeModelResult<T> = TreePluginApi & {
    flattenedRows: CoreRow<T>[];
    transformRows: (rows: CoreRow<T>[]) => CoreRow<T>[];
};
declare const useTreeModel: <T>({ rows, config, }: UseTreeModelArgs<T>) => UseTreeModelResult<T>;

type TreeFeaturePluginOptions<T> = {
    tree?: TreeConfig<T>;
};
declare const useTreeFeaturePlugin: <T>({ tree, }: TreeFeaturePluginOptions<T>) => FeaturePlugin<T>;

type SortDirection = "asc" | "desc";
type SortConfig = {
    key: string;
    direction: SortDirection;
};
type SortingPluginOptions<T> = {
    sortConfig: SortConfig;
    enabled?: boolean;
    getValue?: (row: T, columnKey: string) => unknown;
};
declare const useSortingFeaturePlugin: <T>({ sortConfig, enabled, getValue, }: SortingPluginOptions<T>) => FeaturePlugin<T>;

type RowReorderPluginOptions = {
    enabled?: boolean;
};
declare const useRowReorderFeaturePlugin: <T>({ enabled, }?: RowReorderPluginOptions) => FeaturePlugin<T>;

type PageSize = number | "all";
type PaginationPluginOptions = {
    enabled?: boolean;
    currentPage: number;
    pageSize: PageSize;
};
declare const usePaginationFeaturePlugin: <T>({ enabled, currentPage, pageSize, }: PaginationPluginOptions) => FeaturePlugin<T>;

declare const useAISearchFeaturePlugin: <T>(options: AISearchFeaturePluginOptions) => FeaturePlugin<T>;

type UseAISearchControllerOptions<T> = {
    enabled: boolean;
    query: string;
    model: string;
    rows: T[];
    columns: Column<T>[];
    requestMetadata?: Record<string, unknown>;
    executor?: AISearchExecutor<T>;
    enablePlanExecution?: boolean;
    planValidator?: AISearchPlanValidator;
    planExecutor?: AISearchPlanExecutor<T>;
    onPlanValidationError?: (errors: string[], request: AISearchRequest<T>) => void;
    getRowId: (row: T, index: number) => string | number;
    getValue: (row: T, columnKey: string) => unknown;
    emptyQueryMessage?: string;
    onResult?: (result: AISearchResult, request: AISearchRequest<T>) => void;
    onError?: (error: string, request: AISearchRequest<T>) => void;
};
type RunAISearchParams = {
    query?: string;
    model?: string;
};
type AISearchController<T> = {
    state: AISearchState;
    runSearch: (params?: RunAISearchParams) => Promise<AISearchResult | null>;
    reset: () => void;
    setResult: (result: AISearchResult | null) => void;
};
declare const useAISearchController: <T>({ enabled, query, model, rows, columns, requestMetadata, executor, enablePlanExecution, planValidator, planExecutor, onPlanValidationError, getRowId, getValue, emptyQueryMessage, onResult, onError, }: UseAISearchControllerOptions<T>) => AISearchController<T>;

declare const validateAIQueryPlan: (plan: unknown, context: AISearchPlanValidatorContext) => AISearchPlanValidationResult;
declare const executeAIQueryPlan: <T>(plan: AIQueryPlan, context: AISearchPlanExecutionContext<T>) => AISearchResult;

type RulesFeaturePluginOptions<T> = {
    data: T[];
    rules?: Rule<T>[];
    getRowId: (row: T, index: number) => string | number;
    getValue: (row: T, columnKey: string) => unknown;
};
declare const useRulesFeaturePlugin: <T>({ data, rules, getRowId, getValue, }: RulesFeaturePluginOptions<T>) => FeaturePlugin<T>;

type AuditFeaturePluginOptions = {
    audit?: AuditConfig;
    onAuditLog?: (log: AuditLog) => void;
    onAuditLogsChange?: (logs: AuditLog[]) => void;
};
declare const useAuditFeaturePlugin: <T>({ audit, onAuditLog, onAuditLogsChange, }: AuditFeaturePluginOptions) => FeaturePlugin<T>;

type WorkflowFeaturePluginOptions<T> = {
    workflow?: WorkflowConfig<T>;
    onStateChange?: (row: T, newState: string) => void;
    getValue: (row: T, columnKey: string) => unknown;
};
declare const useWorkflowFeaturePlugin: <T>({ workflow, onStateChange, getValue, }: WorkflowFeaturePluginOptions<T>) => FeaturePlugin<T>;

export { type AIQueryPlan, type AIQueryPlanDateBucket, type AIQueryPlanDateBucketUnit, type AIQueryPlanFilter, type AIQueryPlanFilterOperator, type AIQueryPlanIntent, type AIQueryPlanMetric, type AIQueryPlanMetricAggregate, type AIQueryPlanMetricFormat, type AIQueryPlanSort, type AISearchConfig, type AISearchExecutor, type AISearchFeaturePluginApi, type AISearchGroupedMetric, type AISearchGroupedMetricValue, type AISearchGroupedRow, type AISearchGroupedSection, type AISearchModelOption, type AISearchPlanExecutionContext, type AISearchPlanExecutor, type AISearchPlanValidationResult, type AISearchPlanValidator, type AISearchPlanValidatorContext, type AISearchRequest, type AISearchResult, type AISearchState, type AISearchStatus, type AISearchUiHints, AdvancedTable, type AdvancedTableProps, type AuditConfig, type AuditLog, type AuditTrailApi, type CellRenderContext, type CellRenderResult, type CellRuleMeta, type Column, type CoreRow, DarkLightModeSwitch, type DarkLightModeSwitchProps, type DataChangeContext, FEATURE_PLUGIN_PRIORITY, type FeaturePlugin, type GridApi, type GridContext, type GridPlugin, type GridPluginHooks, type GridRulesState, type LegacyGridPlugin, AdvancedTable as RGGrid, type RGGridHandle, type AdvancedTableProps as RGGridProps, type RemoteDataRequest, type RemoteDataResult, type RemoteDataSort, type RemoteDataSource, type Rule, type RuleAction, type RuleCondition, type RuleContext, type RuleMatch, type SearchConfig, type SearchMode, type StandardSearchMatcher, type StandardSearchMatcherContext, type TreeConfig, type TreeMeta, type TreeNode, type TreePluginApi, type TreeRowMeta, type ViewRow, type WorkflowApi, type WorkflowConfig, executeAIQueryPlan, sortFeaturePlugins, useAISearchController, useAISearchFeaturePlugin, useAISearchFeaturePlugin as useAISearchPlugin, useAuditFeaturePlugin as useAuditPlugin, useAuditTrail, useFeaturePipeline, useFilteringFeaturePlugin, useGridRules, usePaginationFeaturePlugin, useRowReorderFeaturePlugin, useRulesFeaturePlugin as useRulesPlugin, useSortingFeaturePlugin, useTreeFeaturePlugin, useTreeModel, useTreeFeaturePlugin as useTreePlugin, useWorkflow, useWorkflowFeaturePlugin as useWorkflowPlugin, validateAIQueryPlan };
