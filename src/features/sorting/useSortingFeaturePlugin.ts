import { useMemo } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import { defaultGetValue } from "../utils/objectAccess";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";

export type SortDirection = "asc" | "desc";

export type SortConfig = {
  key: string;
  direction: SortDirection;
};

type SortingPluginOptions<T> = {
  sortConfig: SortConfig;
  enabled?: boolean;
  getValue?: (row: T, columnKey: string) => unknown;
};

const normalizeComparable = (value: unknown): string | number => {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Date) return value.getTime();
  if (value === null || value === undefined) return "";
  return String(value);
};

const compareValues = (left: unknown, right: unknown): number => {
  const normalizedLeft = normalizeComparable(left);
  const normalizedRight = normalizeComparable(right);

  if (
    typeof normalizedLeft === "number" &&
    typeof normalizedRight === "number"
  ) {
    return normalizedLeft - normalizedRight;
  }

  return String(normalizedLeft).localeCompare(String(normalizedRight), undefined, {
    numeric: true,
    sensitivity: "base",
  });
};

export const useSortingFeaturePlugin = <T,>({
  sortConfig,
  enabled = true,
  getValue = defaultGetValue as (row: T, columnKey: string) => unknown,
}: SortingPluginOptions<T>): FeaturePlugin<T> => {
  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "sorting",
      priority: FEATURE_PLUGIN_PRIORITY.sorting,
      transformRows: (rows: CoreRow<T>[]) => {
        const sortKey = sortConfig.key.trim();
        if (!enabled || !sortKey) return rows;

        const directionMultiplier = sortConfig.direction === "desc" ? -1 : 1;
        return [...rows].sort((left, right) => {
          const valueDelta =
            compareValues(
              getValue(left.original, sortKey),
              getValue(right.original, sortKey),
            ) * directionMultiplier;
          if (valueDelta !== 0) return valueDelta;

          const leftIndex = Number(left.meta.index ?? 0);
          const rightIndex = Number(right.meta.index ?? 0);
          return leftIndex - rightIndex;
        });
      },
    }),
    [enabled, getValue, sortConfig.direction, sortConfig.key],
  );
};
