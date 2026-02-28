import * as react_jsx_runtime from 'react/jsx-runtime';
import React, { ReactElement } from 'react';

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

type Column<T> = {
    key: keyof T | string;
    label: string;
    sortable?: boolean;
    resizable?: boolean;
    showFilter?: boolean;
    width?: number;
    minWidth?: number;
    maxWidth?: number;
    align?: "left" | "center" | "right";
    render?: (value: any, row: T) => React.ReactNode;
};
type AdvancedTableProps<T> = {
    data: T[];
    columns: Column<T>[];
    rules?: Rule<T>[];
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
declare function AdvancedTable<T extends Record<string, any>>({ data, columns, defaultPageSize, sortable, resizable, rules, rowReorderable, showRowDragHandle, getRowId, maxBodyHeight, pagination, searchRightSideElement, loading, handleRowClicked, storageKey, showThemeSwitch, }: AdvancedTableProps<T>): react_jsx_runtime.JSX.Element;

type DarkLightModeSwitchProps = {
    /** Storage key for persisting theme preference. Defaults to "rg-theme" */
    storageKey?: string;
    /** Called after the theme changes, receives the new theme value */
    onChange?: (theme: "light" | "dark") => void;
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
declare function DarkLightModeSwitch({ storageKey, onChange, }?: DarkLightModeSwitchProps): react_jsx_runtime.JSX.Element;

export { AdvancedTable, type AdvancedTableProps, type CellRuleMeta, type Column, DarkLightModeSwitch, type DarkLightModeSwitchProps, type GridRulesState, AdvancedTable as RGGrid, type AdvancedTableProps as RGGridProps, type Rule, type RuleAction, type RuleCondition, type RuleContext, type RuleMatch, useGridRules };
