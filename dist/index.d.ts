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

type RuleAction$1 = "error" | "warn" | "info";
type RuleContext = {
    signal: AbortSignal;
    cache: Map<string, unknown>;
};
type RuleCondition<T> = (value: unknown, row: T, context: RuleContext) => boolean | Promise<boolean>;
type Rule<T> = {
    column: keyof T | string;
    condition: RuleCondition<T>;
    action: RuleAction$1;
    message: string;
};
type RuleMatch<T> = {
    action: RuleAction$1;
    message: string;
    rule: Rule<T>;
    column: string;
    row: T;
    value: unknown;
};
type CellRuleMeta<T> = {
    action: RuleAction$1;
    messages: string[];
    matches: RuleMatch<T>[];
};
type GridRulesState<T> = {
    cellRules: Map<string, CellRuleMeta<T>>;
    getCellMeta: (rowId: string, column: string) => CellRuleMeta<T> | undefined;
};
type UseGridRulesOptions<T> = {
    getRowId?: (row: T, index: number) => string | number;
    getValue?: (row: T, column: string) => unknown;
};
declare const useGridRules: <T>(data: T[], rules?: Rule<T>[], options?: UseGridRulesOptions<T>) => GridRulesState<T>;

type AuditLog = {
    rowId: string | number;
    column: string;
    oldValue: unknown;
    newValue: unknown;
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
    getValue?: (row: T, column: string) => unknown;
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

type AIProvider = string;
type ProviderKind = "anthropic" | "openai-compatible";
interface ProviderConfig {
    id: AIProvider;
    label: string;
    kind: ProviderKind;
    models: string[];
    defaultModel: string;
    endpoint: string;
    apiKeyEnvVar: string;
}
interface ProviderPublicConfig {
    id: AIProvider;
    label: string;
    models: string[];
    defaultModel: string;
}
interface ProviderRegistry {
    providers: ProviderConfig[];
    defaultProvider: AIProvider;
}
declare function resolveProviderRegistry(env?: Record<string, string | undefined>): ProviderRegistry;
declare function findProviderConfig(registry: ProviderRegistry, providerId: string): ProviderConfig | null;
declare function toPublicProviderRegistry(registry: ProviderRegistry): {
    providers: ProviderPublicConfig[];
    defaultProvider: AIProvider;
};

type SortDirection$1 = "asc" | "desc";
type RuleAction = "warn" | "error" | "info";
type ClearTarget = "tree" | "rules" | "sort" | "filter" | "workflow" | "columnOrder" | "all";
interface IntentTree {
    mode: "flat" | "nested";
    groupByField?: string;
    childrenKey?: string;
    defaultExpanded: boolean;
    indentSize?: number;
}
interface IntentRule {
    column: string;
    condition: string;
    action: RuleAction;
    message: string;
}
interface IntentSort {
    key: string;
    direction: SortDirection$1;
}
interface IntentFilter {
    column: string;
    value: string;
}
interface IntentWorkflow {
    column: string;
    states: string[];
    transitions: Record<string, string[]>;
}
interface IntentColumnOrder {
    orderedKeys: string[];
}
interface GridIntent {
    intent: string;
    confidence: number;
    tree?: IntentTree;
    rules?: IntentRule[];
    sort?: IntentSort;
    filter?: IntentFilter;
    workflow?: IntentWorkflow;
    columnOrder?: IntentColumnOrder;
    clear?: ClearTarget[];
}
interface DataInsight {
    type: "trend" | "anomaly" | "distribution" | "comparison" | "recommendation";
    title: string;
    detail: string;
    severity: "info" | "warn" | "critical";
    affectedColumn?: string;
    affectedCount?: number;
}
interface InsightsResponse {
    summary: string;
    insights: DataInsight[];
    dataQualityNotes: string[];
}
interface RuleSuggestion {
    id: string;
    title: string;
    rationale: string;
    rule: IntentRule;
}
interface RuleSuggestionsResponse {
    suggestions: RuleSuggestion[];
}
type AIErrorCode = "MISSING_API_KEY" | "PROVIDER_UNAVAILABLE" | "RATE_LIMITED" | "QUOTA_EXCEEDED" | "PARSE_FAILED" | "LOW_CONFIDENCE" | "NO_COLUMNS" | "INVALID_COLUMN" | "NETWORK_ERROR" | "UNKNOWN";
interface AIGridError {
    code: AIErrorCode;
    message: string;
    retryable: boolean;
    providerMessage?: string;
}

interface AIClientEndpoints {
    gridCommandPath?: string;
    gridInsightsPath?: string;
    gridRuleSuggestionsPath?: string;
    providersPath?: string;
}

interface AIProviderSelectorProps {
    providersEndpoint?: string;
    emptyStateMessage?: string;
}
declare function AIProviderSelector({ providersEndpoint, emptyStateMessage, }: AIProviderSelectorProps): react_jsx_runtime.JSX.Element | null;

interface AICommandBarProps {
    onSubmit: (prompt: string) => void | Promise<void>;
    onRetry?: () => void;
    placeholder?: string;
    submitButtonLabel?: string;
    loadingSubmitButtonLabel?: string;
    showUndoButton?: boolean;
    showResetButton?: boolean;
    showRetryButton?: boolean;
    showProviderSelector?: boolean;
    showErrorDisplay?: boolean;
    helperText?: string;
    submitHintText?: string;
    providerSelectorProps?: AIProviderSelectorProps;
}
declare function AICommandBar({ onSubmit, onRetry, placeholder, submitButtonLabel, loadingSubmitButtonLabel, showUndoButton, showResetButton, showRetryButton, showProviderSelector, showErrorDisplay, helperText, submitHintText, providerSelectorProps, }: AICommandBarProps): react_jsx_runtime.JSX.Element;

type AnyRow$2 = Record<string, unknown>;
interface AIEnhancedGridUIOptions {
    showActionBadge?: boolean;
    showPromptContextBar?: boolean;
    showInsightsPanel?: boolean;
    showRuleSuggestionsPanel?: boolean;
    statusPanelContainerClassName?: string;
}
interface AIEnhancedGridProps<T extends AnyRow$2> {
    data: T[];
    columns: Column<T>[];
    baseProps?: Partial<AdvancedTableProps<T>>;
    externalPrompt?: string;
    endpoints?: AIClientEndpoints;
    commandBarProps?: Omit<AICommandBarProps, "onSubmit" | "onRetry">;
    ui?: AIEnhancedGridUIOptions;
}
declare function AIEnhancedGrid<T extends AnyRow$2>({ data, columns, baseProps, externalPrompt, endpoints, commandBarProps, ui, }: AIEnhancedGridProps<T>): react_jsx_runtime.JSX.Element;

type AnyRow$1 = Record<string, unknown>;
interface AIPromptEntry {
    label: string;
    prompt: string;
}
interface AIPromptGroup {
    title: string;
    prompts: AIPromptEntry[];
}
interface AIStatCard {
    label: string;
    value: string;
}
declare function buildAIGridPromptGroups<T extends AnyRow$1>(rows: T[], columns: Column<T>[]): AIPromptGroup[];
declare function buildAIGridStats<T extends AnyRow$1>(rows: T[], columns: Column<T>[]): AIStatCard[];

type AnyRow = Record<string, unknown>;
interface AIGridExperienceHeader {
    eyebrow?: string;
    title?: string;
    description?: string;
    badgeTitle?: string;
    badgeDescription?: string;
}
interface BuildContext<T extends AnyRow> {
    data: T[];
    columns: Column<T>[];
}
type PromptGroupsProp<T extends AnyRow> = AIPromptGroup[] | ((context: BuildContext<T>) => AIPromptGroup[]);
type StatsProp<T extends AnyRow> = AIStatCard[] | ((context: BuildContext<T>) => AIStatCard[]);
interface AIGridExperienceProps<T extends AnyRow> {
    data: T[];
    columns: Column<T>[];
    baseProps?: Partial<AdvancedTableProps<T>>;
    endpoints?: AIClientEndpoints;
    commandBarProps?: Omit<AICommandBarProps, "onSubmit" | "onRetry">;
    aiUI?: AIEnhancedGridUIOptions;
    externalPromptResetDelayMs?: number;
    promptGroups?: PromptGroupsProp<T>;
    stats?: StatsProp<T>;
    header?: AIGridExperienceHeader;
    showHeader?: boolean;
    showStats?: boolean;
    showPromptDeck?: boolean;
    showMobilePromptRow?: boolean;
    pageClassName?: string;
    shellClassName?: string;
    headerClassName?: string;
    sidebarClassName?: string;
    gridCardClassName?: string;
    aiGridClassName?: string;
    promptDeckTitle?: string;
    promptDeckDescription?: string;
}
declare function AIGridExperience<T extends AnyRow>({ data, columns, baseProps, endpoints, commandBarProps, aiUI, externalPromptResetDelayMs, promptGroups, stats, header, showHeader, showStats, showPromptDeck, showMobilePromptRow, pageClassName, shellClassName, headerClassName, sidebarClassName, gridCardClassName, aiGridClassName, promptDeckTitle, promptDeckDescription, }: AIGridExperienceProps<T>): react_jsx_runtime.JSX.Element;

declare const RGGRID_MANIFEST = "\nYou control a data grid built with @rg-grid/rg-grid. Your job is to interpret the user's\nnatural language command and return a JSON object called a GridIntent. The grid will apply\nit automatically.\n\n## Capabilities you can control\n\n### 1. tree \u2014 group rows into accordion format\nTrigger phrases: \"group by\", \"tree view\", \"accordion\", \"organise by\", \"collapse by\", \"show hierarchy\"\nWhen grouping flat data by a field (e.g. region), use flat tree mode with getId/getParentId.\nSchema:\n{\n  \"tree\": {\n    \"mode\": \"flat\",\n    \"groupByField\": \"region\",\n    \"defaultExpanded\": false,\n    \"indentSize\": 16\n  }\n}\n\n### 2. rules \u2014 conditional row styling / validation\nTrigger phrases: \"highlight\", \"flag\", \"mark\", \"warn\", \"error\", \"badge\", \"hide rows where\"\nEach rule targets one column with a condition and an action.\nActions: \"error\" (red \u2014 use for highlight in red, critical, danger),\n         \"warn\"  (yellow/orange \u2014 use for caution, highlight in yellow, warning),\n         \"info\"  (blue \u2014 use for informational flags)\nSchema:\n{\n  \"rules\": [\n    {\n      \"column\": \"mrr\",\n      \"condition\": \"< 1000\",\n      \"action\": \"error\",\n      \"message\": \"MRR is critically low\"\n    }\n  ]\n}\n\n### 3. sort \u2014 sort by one or more columns\nTrigger phrases: \"sort by\", \"order by\", \"rank by\", \"highest first\", \"alphabetically\"\nSchema:\n{\n  \"sort\": {\n    \"key\": \"mrr\",\n    \"direction\": \"desc\"\n  }\n}\n\n### 4. workflow \u2014 set allowed state transitions\nTrigger phrases: \"set workflow\", \"allow transitions\", \"status flow\"\nSchema:\n{\n  \"workflow\": {\n    \"column\": \"status\",\n    \"states\": [\"draft\", \"review\", \"approved\", \"rejected\"],\n    \"transitions\": {\n      \"draft\": [\"review\"],\n      \"review\": [\"approved\", \"rejected\"],\n      \"rejected\": [\"review\"]\n    }\n  }\n}\n\n### 5. filter \u2014 apply a column filter\nTrigger phrases: \"filter by\", \"show only\", \"where X is\", \"only show rows where\"\nSchema:\n{\n  \"filter\": {\n    \"column\": \"status\",\n    \"value\": \"active\"\n  }\n}\n\n### 6. clear \u2014 remove a specific capability or all\nTrigger phrases: \"clear grouping\", \"remove tree\", \"reset sort\", \"clear all\", \"reset\"\nSchema:\n{\n  \"clear\": [\"tree\"] | [\"rules\"] | [\"sort\"] | [\"filter\"] | [\"workflow\"] | [\"columnOrder\"] | [\"all\"]\n}\n\n### 7. columnOrder \u2014 reorder columns\nTrigger phrases: \"move X first\", \"put X before Y\", \"reorder columns\", \"show X column first\",\n                 \"bring X to the front\", \"rearrange columns so X is first\"\nProvide an ordered list of column keys. Columns not listed keep their relative order\nafter the listed ones.\nSchema:\n{\n  \"columnOrder\": {\n    \"orderedKeys\": [\"industry\", \"company\", \"region\"]\n  }\n}\n\nExample: \"move industry first\" with columns [id, company, region, country, industry, owner]\n-> { \"columnOrder\": { \"orderedKeys\": [\"industry\"] } }\nOnly include the columns the user explicitly mentioned in orderedKeys.\n\n## Rules\n1. Respond ONLY with valid JSON. No prose, no markdown fences.\n2. Only use column names from the \"Available columns\" list provided.\n3. You may combine multiple capabilities in one intent (e.g. tree + rules).\n4. Include a top-level \"confidence\" float (0\u20131) and \"intent\" string summarising what you understood.\n5. If nothing matches or columns are wrong, return:\n{\n  \"intent\": \"Could not confidently map the command to grid actions\",\n  \"confidence\": 0.3\n}\n\n## Response schema\n{\n  \"intent\": \"one sentence summary of what you understood\",\n  \"confidence\": 0.95,\n  \"tree\": { ... },\n  \"rules\": [ ... ],\n  \"sort\": { ... },\n  \"workflow\": { ... },\n  \"filter\": { ... },\n  \"columnOrder\": { ... },\n  \"clear\": [ ... ]\n}\n";

declare const stripMarkdownFences: (raw: string) => string;
declare function callClaude(system: string, user: string, model: string, apiKey: string, endpoint?: string): Promise<string>;
declare function callOpenAICompat(endpoint: string, system: string, user: string, model: string, apiKey: string): Promise<string>;
declare function mapProviderError(error: unknown): AIGridError;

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

type ColumnFilters = Record<string, string[]>;
type FilteringPluginOptions<T> = {
    columnFilters: ColumnFilters;
    globalFilter?: string;
    getValue?: (row: T, columnKey: string) => unknown;
};
declare const useFilteringFeaturePlugin: <T>({ columnFilters, globalFilter, getValue, }: FilteringPluginOptions<T>) => FeaturePlugin<T>;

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

export { type AIClientEndpoints, AICommandBar, type AICommandBarProps, AIEnhancedGrid, type AIEnhancedGridProps, type AIEnhancedGridUIOptions, type AIErrorCode, type AIGridError, AIGridExperience, type AIGridExperienceHeader, type AIGridExperienceProps, type AIPromptEntry, type AIPromptGroup, type AIProvider, AIProviderSelector, type AIProviderSelectorProps, type AIStatCard, AdvancedTable, type AdvancedTableProps, type AuditConfig, type AuditLog, type AuditTrailApi, type CellRenderContext, type CellRenderResult, type CellRuleMeta, type Column, type CoreRow, DarkLightModeSwitch, type DarkLightModeSwitchProps, type DataChangeContext, type DataInsight, FEATURE_PLUGIN_PRIORITY, type FeaturePlugin, type GridApi, type GridContext, type GridIntent, type GridPlugin, type GridPluginHooks, type GridRulesState, type InsightsResponse, type LegacyGridPlugin, type ProviderConfig, RGGRID_MANIFEST, AdvancedTable as RGGrid, type RGGridHandle, type AdvancedTableProps as RGGridProps, type Rule, type RuleAction$1 as RuleAction, type RuleCondition, type RuleContext, type RuleMatch, type RuleSuggestion, type RuleSuggestionsResponse, type TreeConfig, type TreeMeta, type TreeNode, type TreePluginApi, type TreeRowMeta, type ViewRow, type WorkflowApi, type WorkflowConfig, buildAIGridPromptGroups, buildAIGridStats, callClaude, callOpenAICompat, findProviderConfig, mapProviderError, resolveProviderRegistry, sortFeaturePlugins, stripMarkdownFences, toPublicProviderRegistry, useAuditFeaturePlugin as useAuditPlugin, useAuditTrail, useFeaturePipeline, useFilteringFeaturePlugin, useGridRules, usePaginationFeaturePlugin, useRowReorderFeaturePlugin, useRulesFeaturePlugin as useRulesPlugin, useSortingFeaturePlugin, useTreeFeaturePlugin, useTreeModel, useTreeFeaturePlugin as useTreePlugin, useWorkflow, useWorkflowFeaturePlugin as useWorkflowPlugin };
