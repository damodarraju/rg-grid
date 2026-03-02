import { useMemo, useRef } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import { defaultGetValue, flattenObjectValues } from "../utils/objectAccess";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";

export type ColumnFilters = Record<string, string[]>;

export type FilteringPluginApi = {
  getFilteredCount: () => number;
  getTotalCount: () => number;
};

type FilteringPluginOptions<T> = {
  columnFilters: ColumnFilters;
  globalFilter?: string;
  getValue?: (row: T, columnKey: string) => unknown;
};

const arrayItemToFilterValue = (item: unknown): string => {
  if (item && typeof item === "object" && "name" in item) {
    const name = (item as { name?: unknown }).name;
    if (name !== undefined && name !== null) return String(name);
  }
  return String(item);
};

const matchesColumnFilters = <T,>(
  row: T,
  columnFilters: ColumnFilters,
  getValue: (row: T, columnKey: string) => unknown,
): boolean => {
  return Object.entries(columnFilters).every(([columnKey, selectedValues]) => {
    if (!selectedValues || selectedValues.length === 0) return true;

    const cellValue = getValue(row, columnKey);
    if (Array.isArray(cellValue)) {
      return cellValue.some((entry) =>
        selectedValues.includes(arrayItemToFilterValue(entry)),
      );
    }

    return selectedValues.includes(String(cellValue));
  });
};

const matchesGlobalFilter = <T,>(row: T, globalFilter: string): boolean => {
  const normalizedQuery = globalFilter.trim().toLowerCase();
  if (!normalizedQuery) return true;
  return flattenObjectValues(row).toLowerCase().includes(normalizedQuery);
};

export const useFilteringFeaturePlugin = <T,>({
  columnFilters,
  globalFilter = "",
  getValue = defaultGetValue as (row: T, columnKey: string) => unknown,
}: FilteringPluginOptions<T>): FeaturePlugin<T> => {
  const statsRef = useRef({
    total: 0,
    filtered: 0,
  });

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "filtering",
      priority: FEATURE_PLUGIN_PRIORITY.filtering,
      transformRows: (rows: CoreRow<T>[]) => {
        statsRef.current.total = rows.length;
        const filteredRows = rows.filter(
          (row) =>
            matchesColumnFilters(row.original, columnFilters, getValue) &&
            matchesGlobalFilter(row.original, globalFilter),
        );
        statsRef.current.filtered = filteredRows.length;
        return filteredRows;
      },
      getPublicApi: (): FilteringPluginApi => ({
        getFilteredCount: () => statsRef.current.filtered,
        getTotalCount: () => statsRef.current.total,
      }),
    }),
    [columnFilters, getValue, globalFilter],
  );
};
