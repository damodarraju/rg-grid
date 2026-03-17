import { useMemo, useRef } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";
import { getTreeParentIdFromMeta, isTreeCoreRow } from "../tree/types";
import type {
  AISearchFeaturePluginApi,
  AISearchFeaturePluginOptions,
} from "./types";

const resolveMatchedRowIds = (
  options: AISearchFeaturePluginOptions,
): string[] | null => {
  if (!options.enabled || options.mode !== "ai") return null;
  if (!options.applyRowFilter) return null;
  if (options.status !== "success") return null;

  const rowIds = options.result?.matchedRowIds;
  if (!Array.isArray(rowIds)) return null;

  const seen = new Set<string>();
  const ordered: string[] = [];
  rowIds.forEach((id) => {
    const normalized = String(id);
    if (seen.has(normalized)) return;
    seen.add(normalized);
    ordered.push(normalized);
  });

  return ordered.length > 0 ? ordered : null;
};

const filterFlatRowsByMatchedId = <T,>(
  rows: CoreRow<T>[],
  matchedRowIds: string[],
): CoreRow<T>[] => {
  const rowById = new Map<string, CoreRow<T>>();
  rows.forEach((row) => {
    rowById.set(String(row.id), row);
  });

  return matchedRowIds
    .map((rowId) => rowById.get(rowId))
    .filter((row): row is CoreRow<T> => Boolean(row));
};

const filterTreeRowsByMatchedId = <T,>(
  rows: CoreRow<T>[],
  matchedRowIds: string[],
): CoreRow<T>[] => {
  const matchedIdSet = new Set(matchedRowIds);
  const rowById = new Map<string, CoreRow<T>>();
  const parentById = new Map<string, string | undefined>();

  rows.forEach((row) => {
    const rowKey = String(row.id);
    rowById.set(rowKey, row);

    const parentId = getTreeParentIdFromMeta(row);
    parentById.set(rowKey, parentId === undefined ? undefined : String(parentId));
  });

  const includedIds = new Set<string>();

  matchedIdSet.forEach((matchedId) => {
    if (!rowById.has(matchedId)) return;

    includedIds.add(matchedId);
    let parentId = parentById.get(matchedId);
    const visited = new Set<string>();

    while (
      typeof parentId === "string" &&
      rowById.has(parentId) &&
      !visited.has(parentId)
    ) {
      includedIds.add(parentId);
      visited.add(parentId);
      parentId = parentById.get(parentId);
    }
  });

  return rows.filter((row) => includedIds.has(String(row.id)));
};

export const useAISearchFeaturePlugin = <T,>(
  options: AISearchFeaturePluginOptions,
): FeaturePlugin<T> => {
  const statsRef = useRef({
    total: 0,
    filtered: 0,
  });

  const {
    mode,
    enabled,
    status,
    result,
    error,
    applyRowFilter,
  } = options;

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "aiSearch",
      priority: FEATURE_PLUGIN_PRIORITY.aiSearch,
      transformRows: (rows: CoreRow<T>[]) => {
        statsRef.current.total = rows.length;

        const matchedRowIds = resolveMatchedRowIds({
          mode,
          enabled,
          status,
          result,
          error,
          applyRowFilter,
        });

        if (!matchedRowIds) {
          statsRef.current.filtered = rows.length;
          return rows;
        }

        const isTreeModel = rows.some((row) => isTreeCoreRow(row));
        const filteredRows = isTreeModel
          ? filterTreeRowsByMatchedId(rows, matchedRowIds)
          : filterFlatRowsByMatchedId(rows, matchedRowIds);

        statsRef.current.filtered = filteredRows.length;
        return filteredRows;
      },
      getPublicApi: (): AISearchFeaturePluginApi => ({
        getStatus: () => status,
        getResult: () => result,
        getError: () => error,
        getFilteredCount: () => statsRef.current.filtered,
        getTotalCount: () => statsRef.current.total,
      }),
    }),
    [applyRowFilter, enabled, error, mode, result, status],
  );
};
