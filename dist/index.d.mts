import React, { ReactElement } from 'react';
import * as react_jsx_runtime from 'react/jsx-runtime';

type GridFilterOperator$1 = "equals" | ">" | "<" | ">=" | "<=" | "contains";
type FilterGridAction = {
    type: "filter";
    column: string;
    operator: GridFilterOperator$1;
    value: unknown;
};
type SortGridAction = {
    type: "sort";
    column: string;
    direction: "asc" | "desc";
};
type GroupGridAction = {
    type: "group";
    columns: string[];
};
type LimitGridAction = {
    type: "limit";
    count: number;
};
type AggregateGridAction = {
    type: "aggregate";
    column: string;
    fn: "sum" | "avg" | "min" | "max";
    groupBy?: string;
};
type GridAction$1 = FilterGridAction | SortGridAction | GroupGridAction | LimitGridAction | AggregateGridAction;
type PromptResult = {
    actions: GridAction$1[];
    feedback: string[];
};
type AIFilterAction$1 = FilterGridAction;
type AISortAction$1 = SortGridAction;
type AIGroupAction$1 = GroupGridAction;
type AILimitAction$1 = LimitGridAction;
type AIAggregateAction = AggregateGridAction;
type AIResponse$1 = PromptResult;
type GridSchemaColumnType$1 = "string" | "number" | "boolean" | "date" | "unknown";
type GridSchemaColumn$1 = {
    key: string;
    type: GridSchemaColumnType$1;
};
type GridSchema$1 = {
    columns: GridSchemaColumn$1[];
};
type AIProvider$1 = {
    interpret: (prompt: string, schema: GridSchema$1) => Promise<PromptResult>;
};
type PromptInterpreter = (prompt: string, schema: GridSchema$1) => PromptResult;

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
    resetPromptActions?: () => void;
    setFilter?: (filter: AIFilterAction$1) => void;
    setSort?: (sort: AISortAction$1) => void;
    setGroup?: (group: AIGroupAction$1) => void;
    setLimit?: (limit: AILimitAction$1) => void;
    setAggregate?: (aggregate: AIAggregateAction) => void;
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
    renderAbove?: () => React.ReactNode;
    onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
    onDataChange?: (ctx: DataChangeContext<T>) => void;
    getPublicApi?: () => Record<string, unknown>;
};
type GridPluginHooks<T> = {
    onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
    onDataChange?: (ctx: DataChangeContext<T>) => void;
    renderAbove?: () => React.ReactNode;
    renderOverlay?: () => React.ReactNode;
    renderBelow?: () => React.ReactNode;
};
type LegacyGridPlugin<T> = {
    name: string;
    hooks?: GridPluginHooks<T>;
    api?: Record<string, unknown>;
};
type GridPlugin<T> = FeaturePlugin<T> | LegacyGridPlugin<T>;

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
    searchRightSideElement?: ReactElement;
    loading?: boolean;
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
    readonly sorting: 3;
    readonly aiGrouping: 3.5;
    readonly rowReorder: 4;
    readonly aiLimit: 4.5;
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

type ColumnFilters = Record<string, string[]>;
type FilteringPluginOptions<T> = {
    columnFilters: ColumnFilters;
    globalFilter?: string;
    promptFilters?: AIFilterAction$1[];
    getValue?: (row: T, columnKey: string) => unknown;
};
declare const useFilteringFeaturePlugin: <T>({ columnFilters, globalFilter, promptFilters, getValue, }: FilteringPluginOptions<T>) => FeaturePlugin<T>;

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

type AIPromptPluginOptions<T> = {
    provider?: AIProvider$1;
    parser?: PromptInterpreter;
    placeholder?: string;
    suggestions?: string[];
    examples?: string[];
    onActionsApplied?: (result: PromptResult) => void;
    onError?: (error: Error) => void;
};
type AIPromptPluginApi = {
    runPrompt: (prompt: string) => Promise<PromptResult>;
    getLastResult: () => PromptResult | null;
    getLastResponse: () => PromptResult | null;
    getLastError: () => string | null;
};
declare const aiPromptPlugin: <T extends Record<string, unknown>>({ provider, parser, placeholder, suggestions, examples, onActionsApplied, onError, }?: AIPromptPluginOptions<T>) => FeaturePlugin<T>;

type GridFilterOperator = "equals" | ">" | "<" | "contains";
type AIFilterAction = {
    type: "filter";
    column: string;
    operator: GridFilterOperator;
    value: unknown;
};
type AISortAction = {
    type: "sort";
    column: string;
    direction: "asc" | "desc";
};
type AIGroupAction = {
    type: "group";
    column: string;
};
type AILimitAction = {
    type: "limit";
    count: number;
};
type GridAction = AIFilterAction | AISortAction | AIGroupAction | AILimitAction;
type AIResponse = {
    actions: GridAction[];
};
type GridSchemaColumnType = "string" | "number" | "boolean" | "date" | "unknown";
type GridSchemaColumn = {
    key: string;
    type: GridSchemaColumnType;
};
type GridSchema = {
    columns: GridSchemaColumn[];
};
type AIProviderRequest = {
    systemPrompt: string;
    userPrompt: string;
    schema: GridSchema;
};
type AIProvider = {
    name?: string;
    complete: (request: AIProviderRequest) => Promise<string | AIResponse>;
};

type SupportedAIProvider = "openai" | "groq" | "gemini" | "huggingface";
type OpenAIProviderOptions = {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
    organization?: string;
    project?: string;
    fetchImpl?: typeof fetch;
};
type GroqProviderOptions = {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
    fetchImpl?: typeof fetch;
};
type GeminiProviderOptions = {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
    fetchImpl?: typeof fetch;
};
type HuggingFaceProviderOptions = {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
    fetchImpl?: typeof fetch;
};
type CreateAIProviderFromEnvOptions = {
    provider?: SupportedAIProvider;
    providerEnvVar?: string;
    modelByProvider?: Partial<Record<SupportedAIProvider, string>>;
    fetchImpl?: typeof fetch;
};
declare const openAIProvider: (options?: OpenAIProviderOptions) => AIProvider;
declare const groqProvider: (options?: GroqProviderOptions) => AIProvider;
declare const geminiProvider: (options?: GeminiProviderOptions) => AIProvider;
declare const huggingFaceProvider: (options?: HuggingFaceProviderOptions) => AIProvider;
declare const resolveAIProviderFromEnv: (options?: Pick<CreateAIProviderFromEnvOptions, "provider" | "providerEnvVar">) => SupportedAIProvider;
declare const createAIProviderFromEnv: (options?: CreateAIProviderFromEnvOptions) => AIProvider;

type AIPromptBarProps = {
    onSubmitPrompt: (prompt: string) => Promise<PromptResult>;
    placeholder?: string;
    suggestions?: string[];
    examples?: string[];
};
declare const AIPromptBar: ({ onSubmitPrompt, placeholder, suggestions, examples, }: AIPromptBarProps) => react_jsx_runtime.JSX.Element;

type ColumnMatcher = {
    key: string;
    type: GridSchemaColumnType$1;
    aliases: string[];
};
type ColumnFilterOptions = {
    types?: GridSchemaColumnType$1[];
};
type PromptRuleContext = {
    prompt: string;
    normalizedPrompt: string;
    schema: GridSchema$1;
    columns: ColumnMatcher[];
    findColumn: (text: string, options?: ColumnFilterOptions) => string | null;
    findColumnsInOrder: (text: string, options?: ColumnFilterOptions) => string[];
    getFirstColumnByType: (types: GridSchemaColumnType$1[]) => string | null;
    getPreferredFromColumn: () => string | null;
};
type PromptRuleAccumulator = {
    addFilter: (action: AIFilterAction$1) => void;
    setSort: (action: AISortAction$1) => void;
    setGroup: (action: AIGroupAction$1) => void;
    setLimit: (action: AILimitAction$1) => void;
    setAggregate: (action: AIAggregateAction) => void;
    addFeedback: (message: string) => void;
    hasActionType: (type: GridAction$1["type"]) => boolean;
    getGroupColumns: () => string[];
};
type PromptRule = (ctx: PromptRuleContext, acc: PromptRuleAccumulator) => void;
declare const createPromptRuleContext: (prompt: string, schema: GridSchema$1) => PromptRuleContext;
declare const DEFAULT_PROMPT_RULES: PromptRule[];

declare const buildFeedbackFromActions: (actions: GridAction$1[]) => string[];
declare const validatePromptResult: (result: unknown, schema: GridSchema$1) => PromptResult;
declare const parsePrompt: (prompt: string, schema: GridSchema$1, rules?: PromptRule[]) => PromptResult;

export { type AIAggregateAction, type AIFilterAction$1 as AIFilterAction, type AIGroupAction$1 as AIGroupAction, type AILimitAction$1 as AILimitAction, AIPromptBar, type AIPromptPluginApi, type AIPromptPluginOptions, type AIProvider$1 as AIProvider, type AIProviderRequest, type AIResponse$1 as AIResponse, type AISortAction$1 as AISortAction, AdvancedTable, type AdvancedTableProps, type AuditConfig, type AuditLog, type AuditTrailApi, type CellRenderContext, type CellRenderResult, type CellRuleMeta, type Column, type CoreRow, type CreateAIProviderFromEnvOptions, DEFAULT_PROMPT_RULES, DarkLightModeSwitch, type DarkLightModeSwitchProps, type DataChangeContext, FEATURE_PLUGIN_PRIORITY, type FeaturePlugin, type GeminiProviderOptions, type GridAction$1 as GridAction, type GridApi, type GridContext, type GridFilterOperator$1 as GridFilterOperator, type GridPlugin, type GridPluginHooks, type GridRulesState, type GridSchema$1 as GridSchema, type GridSchemaColumn$1 as GridSchemaColumn, type GridSchemaColumnType$1 as GridSchemaColumnType, type GroqProviderOptions, type HuggingFaceProviderOptions, type LegacyGridPlugin, type OpenAIProviderOptions, type PromptInterpreter, type PromptResult, type PromptRule, type PromptRuleAccumulator, type PromptRuleContext, AdvancedTable as RGGrid, type RGGridHandle, type AdvancedTableProps as RGGridProps, type Rule, type RuleAction, type RuleCondition, type RuleContext, type RuleMatch, type SupportedAIProvider, type TreeConfig, type TreeMeta, type TreeNode, type TreePluginApi, type TreeRowMeta, type ViewRow, type WorkflowApi, type WorkflowConfig, aiPromptPlugin, buildFeedbackFromActions, createAIProviderFromEnv, createPromptRuleContext, geminiProvider, groqProvider, huggingFaceProvider, openAIProvider, parsePrompt, resolveAIProviderFromEnv, sortFeaturePlugins, useAuditFeaturePlugin as useAuditPlugin, useAuditTrail, useFeaturePipeline, useFilteringFeaturePlugin, useGridRules, usePaginationFeaturePlugin, useRowReorderFeaturePlugin, useRulesFeaturePlugin as useRulesPlugin, useSortingFeaturePlugin, useTreeFeaturePlugin, useTreeModel, useTreeFeaturePlugin as useTreePlugin, useWorkflow, useWorkflowFeaturePlugin as useWorkflowPlugin, validatePromptResult };
