import { useMemo, useRef, useState } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";

export type RowReorderPluginApi = {
  moveRow: (sourceRowId: string | number, targetRowId: string | number) => void;
  setRowOrder: (rowIds: Array<string | number>) => void;
  clearRowOrder: () => void;
  getRowOrder: () => string[];
  hasCustomOrder: () => boolean;
};

type RowReorderPluginOptions = {
  enabled?: boolean;
};

const toKey = (value: string | number): string => String(value);

const reorderById = (
  orderedIds: string[],
  sourceRowId: string | number,
  targetRowId: string | number,
): string[] => {
  const sourceKey = toKey(sourceRowId);
  const targetKey = toKey(targetRowId);
  if (sourceKey === targetKey) return orderedIds;

  const next = [...orderedIds];
  const sourceIndex = next.indexOf(sourceKey);
  const targetIndex = next.indexOf(targetKey);
  if (sourceIndex < 0 || targetIndex < 0) return orderedIds;

  next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, sourceKey);
  return next;
};

const applyRowOrder = <T,>(rows: CoreRow<T>[], orderedIds: string[]): CoreRow<T>[] => {
  if (orderedIds.length === 0) return rows;

  const rowMap = new Map<string, CoreRow<T>>();
  rows.forEach((row) => {
    rowMap.set(String(row.id), row);
  });

  const orderedRows: CoreRow<T>[] = [];
  orderedIds.forEach((id) => {
    const row = rowMap.get(id);
    if (!row) return;
    orderedRows.push(row);
    rowMap.delete(id);
  });

  rows.forEach((row) => {
    if (!rowMap.has(String(row.id))) return;
    orderedRows.push(row);
  });

  return orderedRows;
};

export const useRowReorderFeaturePlugin = <T,>({
  enabled = true,
}: RowReorderPluginOptions = {}): FeaturePlugin<T> => {
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const lastKnownOrderRef = useRef<string[]>([]);

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "rowReorder",
      priority: FEATURE_PLUGIN_PRIORITY.rowReorder,
      transformRows: (rows: CoreRow<T>[]) => {
        lastKnownOrderRef.current = rows.map((row) => String(row.id));
        if (!enabled) return rows;
        if (orderedIds.length === 0) return rows;
        return applyRowOrder(rows, orderedIds);
      },
      getPublicApi: (): RowReorderPluginApi => ({
        moveRow: (sourceRowId, targetRowId) => {
          if (!enabled) return;
          setOrderedIds((prev) =>
            reorderById(
              prev.length > 0 ? prev : lastKnownOrderRef.current,
              sourceRowId,
              targetRowId,
            ),
          );
        },
        setRowOrder: (rowIds) => {
          if (!enabled) return;
          setOrderedIds(rowIds.map((rowId) => String(rowId)));
        },
        clearRowOrder: () => {
          setOrderedIds([]);
        },
        getRowOrder: () => orderedIds,
        hasCustomOrder: () => orderedIds.length > 0,
      }),
    }),
    [enabled, orderedIds],
  );
};
