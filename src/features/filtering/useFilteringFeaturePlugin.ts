import { useMemo, useRef } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import { defaultGetValue, flattenObjectValues } from "../utils/objectAccess";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";
import { getTreeParentIdFromMeta, isTreeCoreRow } from "../tree/types";

export type ColumnFilters = Record<string, string[]>;

export type FilteringPluginApi = {
  getFilteredCount: () => number;
  getTotalCount: () => number;
};

export type GlobalFilterMatcher<T> = (row: T, query: string) => boolean;

type FilteringPluginOptions<T> = {
  columnFilters: ColumnFilters;
  globalFilter?: string;
  getValue?: (row: T, columnKey: string) => unknown;
  globalFilterMatcher?: GlobalFilterMatcher<T>;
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

const matchesGlobalFilter = <T,>(
  row: T,
  globalFilter: string,
  matcher?: GlobalFilterMatcher<T>,
): boolean => {
  const normalizedQuery = globalFilter.trim().toLowerCase();
  if (!normalizedQuery) return true;
  if (matcher) {
    try {
      return matcher(row, normalizedQuery);
    } catch {
      return false;
    }
  }
  return flattenObjectValues(row).toLowerCase().includes(normalizedQuery);
};

const hasActiveColumnFilters = (columnFilters: ColumnFilters): boolean => {
  return Object.values(columnFilters).some(
    (selectedValues) => Array.isArray(selectedValues) && selectedValues.length > 0,
  );
};

const filterTreeRows = <T,>(
  rows: CoreRow<T>[],
  matchesRow: (row: CoreRow<T>) => boolean,
): CoreRow<T>[] => {
  const rowById = new Map<string, CoreRow<T>>();
  const parentById = new Map<string, string | undefined>();

  rows.forEach((row) => {
    const rowKey = String(row.id);
    rowById.set(rowKey, row);

    const parentId = getTreeParentIdFromMeta(row);
    parentById.set(rowKey, parentId === undefined ? undefined : String(parentId));
  });

  const includedIds = new Set<string>();
  rows.forEach((row) => {
    const rowKey = String(row.id);
    if (!matchesRow(row)) return;

    includedIds.add(rowKey);
    let parentKey = parentById.get(rowKey);
    const seenParents = new Set<string>();

    while (
      typeof parentKey === "string" &&
      rowById.has(parentKey) &&
      !seenParents.has(parentKey)
    ) {
      includedIds.add(parentKey);
      seenParents.add(parentKey);
      parentKey = parentById.get(parentKey);
    }
  });

  return rows.filter((row) => includedIds.has(String(row.id)));
};

export const useFilteringFeaturePlugin = <T,>({
  columnFilters,
  globalFilter = "",
  getValue = defaultGetValue as (row: T, columnKey: string) => unknown,
  globalFilterMatcher,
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
        const hasFilterSelection = hasActiveColumnFilters(columnFilters);
        const hasGlobalFilter = globalFilter.trim().length > 0;
        if (!hasFilterSelection && !hasGlobalFilter) {
          statsRef.current.filtered = rows.length;
          return rows;
        }

        const matchesRow = (row: CoreRow<T>) =>
          matchesColumnFilters(row.original, columnFilters, getValue) &&
          matchesGlobalFilter(row.original, globalFilter, globalFilterMatcher);

        const isTreeModel = rows.some((row) => isTreeCoreRow(row));
        const filteredRows = isTreeModel
          ? filterTreeRows(rows, matchesRow)
          : rows.filter((row) => matchesRow(row));

        statsRef.current.filtered = filteredRows.length;
        return filteredRows;
      },
      getPublicApi: (): FilteringPluginApi => ({
        getFilteredCount: () => statsRef.current.filtered,
        getTotalCount: () => statsRef.current.total,
      }),
    }),
    [columnFilters, getValue, globalFilter, globalFilterMatcher],
  );
};
