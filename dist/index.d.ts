import React, { ReactElement } from 'react';
import * as react_jsx_runtime from 'react/jsx-runtime';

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

type CellRenderContext<T> = {
    row: T;
    rowId: string;
    column: Column<T>;
    columnKey: string;
    value: any;
    rawValue: any;
    isEditable: boolean;
    isEditing: boolean;
    theme: "light" | "dark";
    updateCell: (rowId: string, columnKey: string, nextValue: any, source?: string) => {
        previousRow: T;
        nextRow: T;
    } | null;
    getValue: (row: T, columnKey: string) => any;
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
    oldValue: any;
    newValue: any;
    row: T;
    previousRow: T;
    source?: string;
};
type GridPluginHooks<T> = {
    onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
    onDataChange?: (ctx: DataChangeContext<T>) => void;
    renderOverlay?: () => React.ReactNode;
    renderBelow?: () => React.ReactNode;
};
type GridPlugin<T> = {
    name: string;
    hooks?: GridPluginHooks<T>;
    api?: Record<string, any>;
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
    render?: (value: any, row: T) => React.ReactNode;
};
type RGGridHandle = {
    getAuditLogs?: () => AuditLog[];
    clearAuditLogs?: () => void;
    getPlugin?: (name: string) => Record<string, any> | undefined;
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
    handleRowClicked?: (row: T, index: number, router: any) => void;
    storageKey?: string;
    /** Show or hide the built-in light/dark mode toggle. Defaults to true.
     *  Set to false when you control the theme externally via a wrapper:
     *  <div className="rg-theme-dark"><RGGrid ... showThemeSwitch={false} /></div> */
    showThemeSwitch?: boolean;
};
declare const AdvancedTable: <T extends Record<string, any>>(props: AdvancedTableProps<T> & {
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

type RulesPluginOptions<T> = {
    data: T[];
    rules?: Rule<T>[];
    getRowId: (row: T, index: number) => string;
    getValue: (row: T, columnKey: string) => any;
    theme: "light" | "dark";
    scrollContainer?: HTMLElement | null;
};
declare const useRulesPlugin: <T>({ data, rules, getRowId, getValue, theme, scrollContainer, }: RulesPluginOptions<T>) => GridPlugin<T>;

type AuditPluginOptions = {
    audit?: AuditConfig;
    onAuditLog?: (log: AuditLog) => void;
    onAuditLogsChange?: (logs: AuditLog[]) => void;
    showRecentEdits?: boolean;
};
declare const useAuditPlugin: <T>({ audit, onAuditLog, onAuditLogsChange, showRecentEdits, }: AuditPluginOptions) => GridPlugin<T>;

type WorkflowPluginOptions<T> = {
    workflow?: WorkflowConfig<T>;
    onStateChange?: (row: T, newState: string) => void;
    getValue: (row: T, columnKey: string) => any;
    theme: "light" | "dark";
    scrollContainer?: HTMLElement | null;
};
declare const useWorkflowPlugin: <T>({ workflow, onStateChange, getValue, theme, scrollContainer, }: WorkflowPluginOptions<T>) => GridPlugin<T>;

export { AdvancedTable, type AdvancedTableProps, type AuditConfig, type AuditLog, type AuditTrailApi, type CellRenderContext, type CellRenderResult, type CellRuleMeta, type Column, DarkLightModeSwitch, type DarkLightModeSwitchProps, type DataChangeContext, type GridPlugin, type GridPluginHooks, type GridRulesState, AdvancedTable as RGGrid, type RGGridHandle, type AdvancedTableProps as RGGridProps, type Rule, type RuleAction, type RuleCondition, type RuleContext, type RuleMatch, type WorkflowApi, type WorkflowConfig, useAuditPlugin, useAuditTrail, useGridRules, useRulesPlugin, useWorkflow, useWorkflowPlugin };
