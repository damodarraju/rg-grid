import * as react_jsx_runtime from 'react/jsx-runtime';
import React, { ReactElement } from 'react';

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
declare function AdvancedTable<T extends Record<string, any>>({ data, columns, defaultPageSize, sortable, resizable, rowReorderable, showRowDragHandle, getRowId, maxBodyHeight, pagination, searchRightSideElement, loading, handleRowClicked, storageKey, showThemeSwitch, }: AdvancedTableProps<T>): react_jsx_runtime.JSX.Element;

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

export { AdvancedTable, type AdvancedTableProps, type Column, DarkLightModeSwitch, type DarkLightModeSwitchProps, AdvancedTable as RGGrid, type AdvancedTableProps as RGGridProps };
