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
type GridSchemaColumnType$1 = "string" | "number" | "boolean" | "date" | "unknown";
type GridSchemaColumn$2 = {
    key: string;
    type: GridSchemaColumnType$1;
};
type GridSchema$1 = {
    columns: GridSchemaColumn$2[];
};
type Rule$1 = {
    pattern: RegExp;
    parse: (match: RegExpMatchArray, schema: GridSchema$1) => GridAction$1[];
};
type AIProvider$2 = {
    interpret: (prompt: string, schema: GridSchema$1) => Promise<PromptResult>;
};
type PromptInterpreter = (prompt: string, schema: GridSchema$1) => PromptResult | null;
type AIFilterAction$1 = FilterGridAction;
type AISortAction$1 = SortGridAction;
type AIGroupAction$1 = GroupGridAction;
type AILimitAction$1 = LimitGridAction;
type AIAggregateAction = AggregateGridAction;
type AIResponse$1 = PromptResult;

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
    renderAbove?: (ctx?: GridContext<T>) => React.ReactNode;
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
type GridPlugin$1<T> = FeaturePlugin<T> | LegacyGridPlugin<T>;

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
    plugins?: GridPlugin$1<T>[];
    tree?: TreeConfig<T>;
    defaultPageSize?: number;
    sortable?: boolean;
    resizable?: boolean;
    rowReorderable?: boolean;
    showRowDragHandle?: boolean;
    getRowId?: (row: T, index: number) => string | number;
    maxBodyHeight?: number | string;
    pagination?: boolean;
    /** Show or hide the built-in global search input. Defaults to true.
     *  Set to false when another plugin (for example aiPromptPlugin) owns the query UX. */
    showSearchInput?: boolean;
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
    provider?: AIProvider$2;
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
type GridSchemaColumn$1 = {
    key: string;
    type: GridSchemaColumnType;
};
type GridSchema = {
    columns: GridSchemaColumn$1[];
};
type AIProviderRequest = {
    systemPrompt: string;
    userPrompt: string;
    schema: GridSchema;
};
type AIProvider$1 = {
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
declare const openAIProvider: (options?: OpenAIProviderOptions) => AIProvider$1;
declare const groqProvider: (options?: GroqProviderOptions) => AIProvider$1;
declare const geminiProvider: (options?: GeminiProviderOptions) => AIProvider$1;
declare const huggingFaceProvider: (options?: HuggingFaceProviderOptions) => AIProvider$1;
declare const resolveAIProviderFromEnv: (options?: Pick<CreateAIProviderFromEnvOptions, "provider" | "providerEnvVar">) => SupportedAIProvider;
declare const createAIProviderFromEnv: (options?: CreateAIProviderFromEnvOptions) => AIProvider$1;

type AIPromptBarProps = {
    onSubmitPrompt: (prompt: string) => Promise<PromptResult>;
    placeholder?: string;
    suggestions?: string[];
    examples?: string[];
};
declare const AIPromptBar: ({ onSubmitPrompt, placeholder, suggestions, examples, }: AIPromptBarProps) => react_jsx_runtime.JSX.Element;

declare const buildFeedbackFromActions: (actions: GridAction$1[]) => string[];
declare const validatePromptResult: (result: unknown, schema: GridSchema$1) => PromptResult;
declare const parsePrompt: (prompt: string, schema: GridSchema$1, rules?: Rule$1[]) => PromptResult | null;

type ResolveColumnOptions = {
    types?: GridSchemaColumnType$1[];
};
declare const DEFAULT_PROMPT_RULES: Rule$1[];
type PromptRule = Rule$1;
type PromptRuleContext = {
    prompt: string;
    schema: GridSchema$1;
    resolveColumn: (text: string, options?: ResolveColumnOptions) => string | null;
    resolveColumns: (text: string, options?: ResolveColumnOptions) => string[];
};
type PromptRuleAccumulator = {
    actions: GridAction$1[];
    feedback: string[];
};
declare const createPromptRuleContext: (prompt: string, schema: GridSchema$1) => PromptRuleContext;

type GridRow$1 = Record<string, unknown>;
type GridColumnType = "string" | "number" | "boolean" | "date" | "unknown";
type GridSchemaColumn = {
    name: string;
    type: GridColumnType;
};
type GridColumnDefinition<T extends GridRow$1 = GridRow$1> = {
    key: keyof T | string;
    label: string;
    sortable?: boolean;
    filterable?: boolean;
    groupable?: boolean;
    aggregatable?: boolean;
    resizable?: boolean;
    width?: number;
    minWidth?: number;
    maxWidth?: number;
    align?: "left" | "center" | "right";
    formatter?: (value: unknown, row: T) => string;
};
type ColumnWidthState = Record<string, number>;
declare const inferColumnType: <T extends GridRow$1>(rows: T[], column: string) => GridColumnType;
declare const buildDatasetSchema: <T extends GridRow$1>(rows: T[], columns?: GridColumnDefinition<T>[]) => GridSchemaColumn[];
declare const resolveSchemaColumn: (input: string, schema: GridSchemaColumn[]) => string | null;
declare const toGridColumns: <T extends GridRow$1>(schema: GridSchemaColumn[]) => GridColumnDefinition<T>[];

type AIProviderName = "openai" | "groq" | "gemini" | "huggingface";
type ConversationRole = "user" | "assistant";
type ConversationMessage = {
    role: ConversationRole;
    content: string;
};
type AIQueryRequest = {
    systemPrompt: string;
    userPrompt: string;
    schema: GridSchemaColumn[];
    history?: ConversationMessage[];
};
type AIProvider = {
    name: AIProviderName;
    complete: (request: AIQueryRequest) => Promise<string>;
};
type ProviderManagerOptions = {
    providers?: AIProvider[];
    activeProvider?: AIProviderName;
};
declare const createHttpProvider: (provider: AIProviderName, endpoint?: string, fetchImpl?: typeof fetch) => AIProvider;
declare class ProviderManager {
    private providers;
    private activeProvider;
    constructor(options?: ProviderManagerOptions);
    register(provider: AIProvider): void;
    setActiveProvider(provider: AIProviderName): void;
    getActiveProvider(): AIProviderName;
    listProviders(): AIProviderName[];
    complete(request: AIQueryRequest, providerOverride?: AIProviderName): Promise<string>;
}
declare const createDefaultProviderManager: (endpoint?: string) => ProviderManager;

type QueryMode = "search" | "ai";
type PromptScope = "auto" | "fresh" | "continue";
type QueryHistoryEntry = {
    id: string;
    prompt: string;
    mode: QueryMode;
    scope?: PromptScope;
    provider?: AIProviderName;
    timestamp: string;
};
type AiQueryInputProps = {
    loading?: boolean;
    /** Restrict the toggle modes shown in the unified query bar. Default: ["search","ai"] */
    modes?: QueryMode[];
    defaultMode?: QueryMode;
    defaultScope?: PromptScope;
    provider?: AIProviderName;
    providers?: AIProviderName[];
    placeholder?: string;
    history?: QueryHistoryEntry[];
    suggestions?: string[];
    searchDebounceMs?: number;
    showResetButton?: boolean;
    onReset?: () => void;
    onSubmit: (payload: {
        prompt: string;
        mode: QueryMode;
        scope: PromptScope;
        provider: AIProviderName;
    }) => Promise<void> | void;
    onSettingsChange?: (payload: {
        mode: QueryMode;
        scope: PromptScope;
        provider: AIProviderName;
    }) => void;
};
declare const AiQueryInput: React.FC<AiQueryInputProps>;

type GridCommand = {
    type: "sort";
    column: string;
    direction: "asc" | "desc";
} | {
    type: "filter";
    column: string;
    operator: string;
    value: unknown;
} | {
    type: "search";
    query: string;
    columns?: string[];
} | {
    type: "group";
    column: string;
} | {
    type: "aggregate";
    column: string;
    fn: "sum" | "avg" | "count";
} | {
    type: "limit";
    value: number;
};
type GridCommandBatch = GridCommand[];

type GridRow = Record<string, unknown>;

type GridExecutionSummary = {
    totalRows: number;
    filteredRows: number;
    groupedBy?: string;
    aggregates?: Record<string, number>;
};
type CommandExecutionResult = {
    rows: GridRow[];
    commands: GridCommand[];
    errors: string[];
    summary: GridExecutionSummary;
};
declare const executeCommands: (sourceRows: GridRow[], commands: GridCommand[], schema: GridSchemaColumn[]) => CommandExecutionResult;

type GridEngineSnapshot = {
    schema: GridSchemaColumn[];
    columns: GridColumnDefinition<any>[];
    rawRows: GridRow$1[];
    rows: GridRow$1[];
    pagedRows: GridRow$1[];
    commands: GridCommand[];
    page: number;
    pageSize: number;
    totalPages: number;
    selectedRowIds: Array<string | number>;
    columnWidths: ColumnWidthState;
    errors: string[];
    summary: CommandExecutionResult["summary"];
};
type GridEnginePlugin = {
    name: string;
    beforeExecute?: (commands: GridCommandBatch, snapshot: GridEngineSnapshot) => GridCommandBatch;
    afterExecute?: (result: CommandExecutionResult, snapshot: GridEngineSnapshot) => void;
};
type CoreEngineOptions<T extends GridRow$1> = {
    rows: T[];
    columns?: GridColumnDefinition<T>[];
    pageSize?: number;
    plugins?: GridEnginePlugin[];
};
declare class CoreEngine<T extends GridRow$1> {
    private rawRows;
    private processedRows;
    private schema;
    private columns;
    private commands;
    private plugins;
    private page;
    private pageSize;
    private selectedRowIds;
    private columnWidths;
    private lastErrors;
    private lastSummary;
    constructor(options: CoreEngineOptions<T>);
    registerPlugin(plugin: GridEnginePlugin): void;
    setPlugins(plugins: GridEnginePlugin[]): void;
    getPlugins(): GridEnginePlugin[];
    setRows(rows: T[]): GridEngineSnapshot;
    setColumns(columns: GridColumnDefinition<T>[]): GridEngineSnapshot;
    setPage(page: number): GridEngineSnapshot;
    setPageSize(pageSize: number): GridEngineSnapshot;
    sort(column: string, direction: "asc" | "desc"): GridEngineSnapshot;
    filter(column: string, operator: string, value: unknown): GridEngineSnapshot;
    groupBy(column: string): GridEngineSnapshot;
    aggregate(column: string, type: "sum" | "avg" | "count"): GridEngineSnapshot;
    limit(value: number): GridEngineSnapshot;
    search(query: string, columns?: string[]): GridEngineSnapshot;
    execute(commands: GridCommandBatch, mode?: "replace" | "append"): GridEngineSnapshot;
    clearCommands(): GridEngineSnapshot;
    getSchema(): GridSchemaColumn[];
    getCommands(): GridCommand[];
    getRows(): GridRow$1[];
    getPagedRows(): GridRow$1[];
    getTotalPages(): number;
    toggleRowSelection(rowId: string | number): GridEngineSnapshot;
    clearSelection(): GridEngineSnapshot;
    resizeColumn(columnKey: string, nextWidth: number): GridEngineSnapshot;
    getSnapshot(): GridEngineSnapshot;
}
declare const createCoreEngine: <T extends GridRow$1>(options: CoreEngineOptions<T>) => CoreEngine<T>;

type ChartType = "bar" | "line" | "pie" | "area";
type ChartConfig = {
    type: ChartType;
    title: string;
    data: GridRow[];
    xKey: string;
    yKey: string;
};
type ChartGenerationInput = {
    chart?: ChartType;
    groupBy?: string;
    metric?: string;
};
declare const generateChartConfig: (rows: GridRow[], schema: GridSchemaColumn[], input: ChartGenerationInput) => ChartConfig | null;
declare const generateChartFromCommands: (rows: GridRow[], commands: GridCommand[], schema: GridSchemaColumn[], preferredType?: ChartType) => ChartConfig | null;

type AnomalyType = "spike" | "drop" | "outlier";
type Anomaly = {
    column: string;
    rowIndex: number;
    value: number;
    zScore: number;
    type: AnomalyType;
    message: string;
    row: GridRow;
};
type DetectAnomaliesOptions = {
    zScoreThreshold?: number;
    deltaThreshold?: number;
    columns?: string[];
};
declare const detectAnomalies: (rows: GridRow[], options?: DetectAnomaliesOptions) => Anomaly[];

type ColumnExplanation = {
    column: string;
    type: GridSchemaColumn["type"];
    summary: string;
};
type BreakdownRow = {
    key: string;
    value: number;
};
type CandidateBreakdown = {
    id: string;
    dimension: string;
    metric: string | null;
    agg: "count" | "sum" | "avg";
    rows: BreakdownRow[];
};
type DatasetColumnProfile = {
    column: string;
    type: GridSchemaColumn["type"];
    nonNullCount: number;
    nullCount: number;
    uniqueCount?: number;
    stats?: {
        min: number;
        max: number;
        avg: number;
        sum: number;
    };
    topValues?: Array<{
        value: string;
        count: number;
    }>;
};
type DatasetSummary = {
    totalRows: number;
    columns: DatasetColumnProfile[];
    candidateBreakdowns: CandidateBreakdown[];
};
type DatasetKeyMetric = {
    label: string;
    stat: "rowCount" | "sum" | "avg" | "min" | "max";
    column?: string;
};
type DatasetHighlight = {
    title: string;
    breakdownId: string;
    topN?: number;
    note?: string;
};
type DatasetExplanation = {
    overview: string[];
    columns: ColumnExplanation[];
    summary: DatasetSummary;
    analysis: string[];
    keyMetrics?: DatasetKeyMetric[];
    highlights?: DatasetHighlight[];
    recommendedQuestions?: string[];
    caveats?: string[];
    source: "deterministic" | "ai";
    modelOutput?: string | null;
};
type ExplainDatasetOptions = {
    provider?: AIProviderName;
    providerManager?: ProviderManager;
    maxInsights?: number;
};
declare const computeDatasetSummary: (rows: GridRow[], schema: GridSchemaColumn[]) => DatasetSummary;
declare const explainDataset: (rows: GridRow[], schema: GridSchemaColumn[]) => DatasetExplanation;
declare const explainDatasetWithAI: (rows: GridRow[], schema: GridSchemaColumn[], options?: ExplainDatasetOptions) => Promise<DatasetExplanation>;

type InsightReport = {
    overview: string[];
    insights: string[];
    recommendedQuestions?: string[];
    caveats?: string[];
    anomalies: Anomaly[];
    summary: DatasetSummary;
    source: "deterministic" | "ai";
    modelOutput?: string | null;
};
declare const generateInsights: (rows: GridRow[], schema: GridSchemaColumn[]) => InsightReport;
type GenerateInsightsWithAIOptions = {
    provider?: AIProviderName;
    providerManager?: ProviderManager;
    maxInsights?: number;
};
declare const generateInsightsWithAI: (rows: GridRow[], schema: GridSchemaColumn[], options?: GenerateInsightsWithAIOptions) => Promise<InsightReport>;

type RGGridAIConfig = {
    endpoint?: string;
    providerManager?: ProviderManager;
    /** When true, AI mode can fall back to deterministic NLQ on failure. Default: false. */
    allowNLQFallback?: boolean;
    /** @deprecated Quick prompts are controlled via `quickPrompts`. */
    allowDeterministicSuggestionsInAIMode?: boolean;
};
type RGGridProps = {
    data: GridRow$1[];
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
type RGGridApi = {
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
    runAIQuery: (prompt: string, provider?: AIProviderName, scope?: PromptScope) => Promise<GridCommand[]>;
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
declare const RGGrid: React.ForwardRefExoticComponent<RGGridProps & React.RefAttributes<RGGridApi>>;

type AiSuggestionsProps = {
    suggestions: string[];
    title?: string;
    loading?: boolean;
    onSelect: (suggestion: string) => void;
};
declare const AiSuggestions: React.FC<AiSuggestionsProps>;

type InsightsPanelProps = {
    report: InsightReport | null;
    title?: string;
    onRunQuery?: (prompt: string) => void;
};
declare const InsightsPanel: React.FC<InsightsPanelProps>;

type BeforeExecuteHook = (commands: GridCommandBatch, grid: GridInstance) => GridCommandBatch;
type AfterExecuteHook = (snapshot: GridEngineSnapshot, grid: GridInstance) => void;
interface GridPlugin {
    name: string;
    install(grid: GridInstance): void;
}
interface GridInstance {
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
declare const createGridInstance: (engine: CoreEngine<GridRow$1>) => GridInstance;

type QueryScopeValue = "auto" | "fresh" | "continue";
declare const isContinuationPrompt: (prompt: string) => boolean;
declare const resolveContinuationFromScope: (scope: QueryScopeValue, prompt: string) => boolean;

declare const createOpenAIProvider: (endpoint?: string, fetchImpl?: typeof fetch) => AIProvider;

declare const createGroqProvider: (endpoint?: string, fetchImpl?: typeof fetch) => AIProvider;

declare const createGeminiProvider: (endpoint?: string, fetchImpl?: typeof fetch) => AIProvider;

declare const createHuggingFaceProvider: (endpoint?: string, fetchImpl?: typeof fetch) => AIProvider;

declare const buildQuerySystemPrompt: (schema: GridSchemaColumn[]) => string;
type BuildQueryRequestInput = {
    prompt: string;
    schema: GridSchemaColumn[];
    history?: ConversationMessage[];
};
declare const buildAIQueryRequest: (input: BuildQueryRequestInput) => AIQueryRequest;

type SuggestionsEngineOptions = {
    provider?: AIProviderName;
    providerManager?: ProviderManager;
    maxSuggestions?: number;
    includeAI?: boolean;
    /** Include deterministic suggestions as a base/fallback. Default: true */
    includeDeterministic?: boolean;
};
declare const generateDeterministicSuggestions: (rows: GridRow[], schema: GridSchemaColumn[], maxSuggestions?: number) => string[];
declare const generateQuerySuggestions: (rows: GridRow[], schema: GridSchemaColumn[], options?: SuggestionsEngineOptions) => Promise<string[]>;

type SupportedChartType = "bar" | "line" | "pie" | "area";
type ParsedAggregate = {
    fn: "sum" | "avg" | "count";
    column: string;
};
type ValidatedAIResponse = {
    filters: Array<{
        column: string;
        operator: string;
        value: unknown;
    }>;
    groupBy: string[];
    aggregates: ParsedAggregate[];
    sort: {
        column: string;
        direction: "asc" | "desc";
    } | null;
    limit: number | null;
    chart: SupportedChartType | null;
    insightHint: string | null;
    errors: string[];
};
declare const validateAIResponse: (raw: unknown, schema: GridSchemaColumn[]) => ValidatedAIResponse;

type ChartIntent$1 = {
    chart: SupportedChartType;
    groupBy?: string;
    metric?: string;
};
type TranslatedAIQuery = {
    commands: GridCommand[];
    chart: ChartIntent$1 | null;
    insightHint: string | null;
    errors: string[];
};
declare const toGridCommands: (response: ValidatedAIResponse) => GridCommand[];
declare const translateAIResponse: (raw: unknown, schema: GridSchemaColumn[]) => TranslatedAIQuery;

type QueryScope = "auto" | "fresh" | "continue";
type QueryHistoryItem = {
    id: string;
    prompt: string;
    provider: AIProviderName;
    scope: QueryScope;
    rawResponse: string;
    commands: GridCommand[];
    chart: ChartIntent$1 | null;
    timestamp: string;
    errors: string[];
};
type AIQueryPluginResult = {
    commands: GridCommand[];
    chart: ChartIntent$1 | null;
    insightHint: string | null;
    errors: string[];
    historyItem: QueryHistoryItem;
};
type AIQueryPluginOptions = {
    schema: GridSchemaColumn[];
    providerManager?: ProviderManager;
    executeCommands: (commands: GridCommandBatch, context?: {
        chart: ChartIntent$1 | null;
        insightHint: string | null;
    }) => void;
    getCurrentCommands?: () => GridCommandBatch;
    maxHistory?: number;
};
type AIQueryGridPluginOptions = {
    schema?: GridSchemaColumn[];
    providerManager?: ProviderManager;
    maxHistory?: number;
    onExecute?: AIQueryPluginOptions["executeCommands"];
};
type AIQueryPlugin = {
    name: "aiQueryPlugin";
    runPrompt: (prompt: string, provider?: AIProviderName, scope?: QueryScope) => Promise<AIQueryPluginResult>;
    setProvider: (provider: AIProviderName) => void;
    getProvider: () => AIProviderName;
    getHistory: () => QueryHistoryItem[];
    clearHistory: () => void;
};
declare const createAIQueryPlugin: (options: AIQueryPluginOptions) => AIQueryPlugin;
declare const aiQueryPlugin: (options?: AIQueryGridPluginOptions) => GridPlugin;

type NLQParseContext = {
    schema: GridSchemaColumn[];
    previousCommands?: GridCommandBatch;
    valueHints?: NLQValueHint[];
};
type NLQParseResult = {
    commands: GridCommand[];
    matchedRules: string[];
};
type NLQValueHint = {
    column: string;
    values: string[];
};
type BuildNLQValueHintsOptions = {
    /** Max number of rows to sample. Default: 200 */
    sampleSize?: number;
    /** Max values to retain per column. Default: 20 */
    maxValuesPerColumn?: number;
    /** Skip columns with too many distinct values in the sample. Default: 120 */
    maxUniqueValues?: number;
    /** Max number of columns to generate hints for. Default: 12 */
    maxColumns?: number;
};
declare const buildNLQValueHints: (rows: Array<Record<string, unknown>>, schema: GridSchemaColumn[], options?: BuildNLQValueHintsOptions) => NLQValueHint[];
declare const parseNLQPrompt: (prompt: string, context: NLQParseContext) => NLQParseResult;
type NLQPlugin = {
    name: "nlqPlugin";
    parse: (prompt: string, context: NLQParseContext) => NLQParseResult;
};
declare const createNLQPlugin: () => NLQPlugin;
declare const nlqPlugin: () => GridPlugin;

type InsightsPluginOptions = {
    schema: GridSchemaColumn[];
    onInsights?: (report: InsightReport) => void;
};
type InsightsPlugin = {
    name: "insightsPlugin";
    analyze: (rows: GridRow[]) => InsightReport;
    getLastReport: () => InsightReport | null;
};
declare const createInsightsPlugin: (options: InsightsPluginOptions) => InsightsPlugin;
declare const insightsPlugin: (options?: Omit<InsightsPluginOptions, "schema"> & {
    schema?: GridSchemaColumn[];
}) => GridPlugin;

type ChartPluginOptions = {
    schema: GridSchemaColumn[];
    onChart?: (chart: ChartConfig | null) => void;
};
type ChartIntent = {
    chart: ChartType;
    groupBy?: string;
    metric?: string;
};
type ChartPlugin = {
    name: "chartPlugin";
    createFromCommands: (rows: GridRow[], commands: GridCommand[], preferredType?: ChartType) => ChartConfig | null;
    createFromIntent: (rows: GridRow[], intent: ChartIntent) => ChartConfig | null;
    getLastChart: () => ChartConfig | null;
};
declare const createChartPlugin: (options: ChartPluginOptions) => ChartPlugin;
declare const chartPlugin: (options?: Omit<ChartPluginOptions, "schema"> & {
    schema?: GridSchemaColumn[];
}) => GridPlugin;

type RuleEnginePluginApi = {
    normalizeCommands: (commands: GridCommandBatch) => GridCommandBatch;
};
declare const ruleEnginePlugin: () => GridPlugin;

type ChartRendererProps = {
    config: ChartConfig | null;
    height?: number;
};
declare const ChartRenderer: React.FC<ChartRendererProps>;

export { type AIAggregateAction, type AIFilterAction$1 as AIFilterAction, type AIGroupAction$1 as AIGroupAction, type AILimitAction$1 as AILimitAction, AIPromptBar, type AIPromptPluginApi, type AIPromptPluginOptions, type AIProvider$2 as AIProvider, type AIProviderName, type AIProviderRequest, type AIQueryGridPluginOptions, type QueryHistoryItem as AIQueryHistoryItem, type AIQueryPlugin, type AIQueryPluginOptions, type AIQueryPluginResult, type AIQueryRequest, type AIResponse$1 as AIResponse, type AISortAction$1 as AISortAction, AdvancedTable, type AdvancedTableProps, type AfterExecuteHook, AiQueryInput, type AiQueryInputProps, AiSuggestions, type AiSuggestionsProps, type AIProvider as AnalyticsAIProvider, type GridPlugin as AnalyticsGridPlugin, RGGrid as AnalyticsRGGrid, type RGGridProps as AnalyticsRGGridProps, type Anomaly, type AnomalyType, type AuditConfig, type AuditLog, type AuditTrailApi, type BeforeExecuteHook, type BreakdownRow, type BuildNLQValueHintsOptions, type CandidateBreakdown, type CellRenderContext, type CellRenderResult, type CellRuleMeta, type ChartConfig, type ChartGenerationInput, type ChartIntent$1 as ChartIntent, type ChartPlugin, type ChartPluginOptions, ChartRenderer, type ChartRendererProps, type ChartType, type Column, type ColumnExplanation, type CommandExecutionResult, type ConversationMessage, CoreEngine, type CoreEngineOptions, type CoreRow, type CreateAIProviderFromEnvOptions, DEFAULT_PROMPT_RULES, DarkLightModeSwitch, type DarkLightModeSwitchProps, type DataChangeContext, type DatasetColumnProfile, type DatasetExplanation, type DatasetHighlight, type DatasetKeyMetric, type DatasetSummary, type GridSchemaColumn as EngineGridSchemaColumn, type ExplainDatasetOptions, FEATURE_PLUGIN_PRIORITY, type FeaturePlugin, type GeminiProviderOptions, type GenerateInsightsWithAIOptions, type GridAction$1 as GridAction, type GridApi, type GridColumnDefinition, type GridColumnType, type GridCommand, type GridCommandBatch, type GridContext, type GridEnginePlugin, type GridEngineSnapshot, type GridFilterOperator$1 as GridFilterOperator, type GridInstance, type GridPlugin$1 as GridPlugin, type GridPluginHooks, type GridRulesState, type GridSchema$1 as GridSchema, type GridSchemaColumn$2 as GridSchemaColumn, type GridSchemaColumnType$1 as GridSchemaColumnType, type GroqProviderOptions, type HuggingFaceProviderOptions, type InsightReport, InsightsPanel, type InsightsPanelProps, type InsightsPlugin, type InsightsPluginOptions, type LegacyGridPlugin, type NLQParseContext, type NLQParseResult, type NLQPlugin, type Rule$1 as NLQRule, type NLQValueHint, type OpenAIProviderOptions, type PromptInterpreter, type PromptResult, type PromptRule, type PromptRuleAccumulator, type PromptRuleContext, type PromptScope, ProviderManager, type QueryHistoryEntry, type QueryMode, type QueryScope, type QueryScopeValue, AdvancedTable as RGGrid, type RGGridAIConfig, type RGGridApi, type RGGridHandle, type AdvancedTableProps as RGGridProps, type Rule, type RuleAction, type RuleCondition, type RuleContext, type RuleEnginePluginApi, type RuleMatch, type SuggestionsEngineOptions, type SupportedAIProvider, type SupportedChartType, type TranslatedAIQuery, type TreeConfig, type TreeMeta, type TreeNode, type TreePluginApi, type TreeRowMeta, type ValidatedAIResponse, type ViewRow, type WorkflowApi, type WorkflowConfig, aiPromptPlugin, aiQueryPlugin, buildAIQueryRequest, buildDatasetSchema, buildFeedbackFromActions, buildNLQValueHints, buildQuerySystemPrompt, chartPlugin, computeDatasetSummary, createAIProviderFromEnv, createAIQueryPlugin, createChartPlugin, createCoreEngine, createDefaultProviderManager, createGeminiProvider, createGridInstance, createGroqProvider, createHttpProvider, createHuggingFaceProvider, createInsightsPlugin, createNLQPlugin, createOpenAIProvider, createPromptRuleContext, detectAnomalies, executeCommands, explainDataset, explainDatasetWithAI, geminiProvider, generateChartConfig, generateChartFromCommands, generateDeterministicSuggestions, generateInsights, generateInsightsWithAI, generateQuerySuggestions, groqProvider, huggingFaceProvider, inferColumnType, insightsPlugin, isContinuationPrompt, nlqPlugin, openAIProvider, parseNLQPrompt, parsePrompt, resolveAIProviderFromEnv, resolveContinuationFromScope, resolveSchemaColumn, ruleEnginePlugin, sortFeaturePlugins, toGridColumns, toGridCommands, translateAIResponse, useAuditFeaturePlugin as useAuditPlugin, useAuditTrail, useFeaturePipeline, useFilteringFeaturePlugin, useGridRules, usePaginationFeaturePlugin, useRowReorderFeaturePlugin, useRulesFeaturePlugin as useRulesPlugin, useSortingFeaturePlugin, useTreeFeaturePlugin, useTreeModel, useTreeFeaturePlugin as useTreePlugin, useWorkflow, useWorkflowFeaturePlugin as useWorkflowPlugin, validateAIResponse, validatePromptResult };
