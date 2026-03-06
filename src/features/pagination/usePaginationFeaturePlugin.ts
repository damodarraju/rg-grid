import { useMemo, useRef } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";
import { getTreeParentIdFromMeta } from "../tree/types";

export type PageSize = number | "all";

type PaginationPluginOptions = {
  enabled?: boolean;
  currentPage: number;
  pageSize: PageSize;
};

type PaginationSnapshot = {
  totalRows: number;
  currentPage: number;
  pageSize: PageSize;
  pageCount: number;
  startIndex: number;
  endIndex: number;
};

export type PaginationPluginApi = {
  getSnapshot: () => PaginationSnapshot;
};

const AI_GROUP_HEADER_META_KEY = "aiGroupHeader";

const createSnapshot = (
  totalRows: number,
  currentPage: number,
  pageSize: PageSize,
): PaginationSnapshot => {
  if (pageSize === "all") {
    return {
      totalRows,
      currentPage: 1,
      pageSize,
      pageCount: totalRows > 0 ? 1 : 0,
      startIndex: totalRows > 0 ? 0 : -1,
      endIndex: totalRows > 0 ? totalRows - 1 : -1,
    };
  }

  const safePageSize = Math.max(pageSize, 1);
  const pageCount = totalRows > 0 ? Math.ceil(totalRows / safePageSize) : 0;
  const safePage =
    pageCount === 0
      ? 1
      : Math.min(Math.max(currentPage, 1), Math.max(pageCount, 1));
  const startIndex = totalRows > 0 ? (safePage - 1) * safePageSize : -1;
  const endIndex =
    totalRows > 0
      ? Math.min(startIndex + safePageSize - 1, totalRows - 1)
      : -1;

  return {
    totalRows,
    currentPage: safePage,
    pageSize,
    pageCount,
    startIndex,
    endIndex,
  };
};

const includeAIGroupHeaderContext = <T,>(
  rows: CoreRow<T>[],
  pageRows: CoreRow<T>[],
): CoreRow<T>[] => {
  if (pageRows.length === 0) return pageRows;

  const rowById = new Map<string, CoreRow<T>>();
  rows.forEach((row) => {
    rowById.set(String(row.id), row);
  });

  const selectedIds = new Set(pageRows.map((row) => String(row.id)));
  const includeHeaderAncestors = (row: CoreRow<T>) => {
    let parentId = getTreeParentIdFromMeta(row);
    const visited = new Set<string>();

    while (parentId !== undefined && parentId !== null) {
      const parentKey = String(parentId);
      if (visited.has(parentKey)) break;
      visited.add(parentKey);

      const parentRow = rowById.get(parentKey);
      if (!parentRow) break;

      const isAIGroupHeader =
        parentRow.meta[AI_GROUP_HEADER_META_KEY] === true;
      if (!isAIGroupHeader) break;

      selectedIds.add(parentKey);
      parentId = getTreeParentIdFromMeta(parentRow);
    }
  };

  pageRows.forEach((row) => includeHeaderAncestors(row));

  if (selectedIds.size === pageRows.length) return pageRows;
  return rows.filter((row) => selectedIds.has(String(row.id)));
};

export const usePaginationFeaturePlugin = <T,>({
  enabled = true,
  currentPage,
  pageSize,
}: PaginationPluginOptions): FeaturePlugin<T> => {
  const snapshotRef = useRef<PaginationSnapshot>(
    createSnapshot(0, currentPage, pageSize),
  );

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "pagination",
      priority: FEATURE_PLUGIN_PRIORITY.pagination,
      transformRows: (rows: CoreRow<T>[]) => {
        const snapshot = createSnapshot(rows.length, currentPage, pageSize);
        snapshotRef.current = snapshot;
        if (!enabled || pageSize === "all") return rows;
        if (snapshot.startIndex < 0 || snapshot.endIndex < 0) return [];
        const pageRows = rows.slice(snapshot.startIndex, snapshot.endIndex + 1);
        return includeAIGroupHeaderContext(rows, pageRows);
      },
      getPublicApi: (): PaginationPluginApi => ({
        getSnapshot: () => snapshotRef.current,
      }),
    }),
    [currentPage, enabled, pageSize],
  );
};
