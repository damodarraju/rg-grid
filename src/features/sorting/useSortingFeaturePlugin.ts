import { useMemo } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import { defaultGetValue } from "../utils/objectAccess";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";
import { getTreeParentIdFromMeta, isTreeCoreRow } from "../tree/types";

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

type TreeSortableNode<T> = {
  idKey: string;
  parentKey?: string;
  row: CoreRow<T>;
  order: number;
  children: TreeSortableNode<T>[];
};

const sortTreeRows = <T,>(
  rows: CoreRow<T>[],
  compareRows: (left: CoreRow<T>, right: CoreRow<T>) => number,
): CoreRow<T>[] => {
  const nodes: TreeSortableNode<T>[] = rows.map((row, index) => {
    const parentId = getTreeParentIdFromMeta(row);
    return {
      idKey: String(row.id),
      parentKey: parentId === undefined ? undefined : String(parentId),
      row,
      order: index,
      children: [],
    };
  });

  const nodeById = new Map<string, TreeSortableNode<T>>();
  nodes.forEach((node) => {
    nodeById.set(node.idKey, node);
  });

  const roots: TreeSortableNode<T>[] = [];
  nodes.forEach((node) => {
    if (!node.parentKey || node.parentKey === node.idKey) {
      roots.push(node);
      return;
    }

    const parent = nodeById.get(node.parentKey);
    if (!parent) {
      roots.push(node);
      return;
    }

    parent.children.push(node);
  });

  const sortSiblings = (siblings: TreeSortableNode<T>[]): TreeSortableNode<T>[] => {
    return [...siblings].sort((left, right) => {
      const valueDelta = compareRows(left.row, right.row);
      if (valueDelta !== 0) return valueDelta;
      return left.order - right.order;
    });
  };

  const orderedRows: CoreRow<T>[] = [];
  const visited = new Set<string>();

  const visitNode = (node: TreeSortableNode<T>, ancestry: Set<string>): void => {
    if (visited.has(node.idKey)) return;
    if (ancestry.has(node.idKey)) return;

    visited.add(node.idKey);
    orderedRows.push(node.row);

    const nextAncestry = new Set(ancestry);
    nextAncestry.add(node.idKey);
    sortSiblings(node.children).forEach((child) => {
      visitNode(child, nextAncestry);
    });
  };

  sortSiblings(roots).forEach((root) => {
    visitNode(root, new Set<string>());
  });

  nodes.forEach((node) => {
    if (visited.has(node.idKey)) return;
    visitNode(node, new Set<string>());
  });

  return orderedRows;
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
        const compareRows = (left: CoreRow<T>, right: CoreRow<T>): number => {
          const valueDelta =
            compareValues(
              getValue(left.original, sortKey),
              getValue(right.original, sortKey),
            ) * directionMultiplier;
          if (valueDelta !== 0) return valueDelta;

          const leftIndex = Number(left.meta.index ?? 0);
          const rightIndex = Number(right.meta.index ?? 0);
          return leftIndex - rightIndex;
        };

        const isTreeModel = rows.some((row) => isTreeCoreRow(row));
        if (isTreeModel) {
          return sortTreeRows(rows, compareRows);
        }

        return [...rows].sort((left, right) => compareRows(left, right));
      },
    }),
    [enabled, getValue, sortConfig.direction, sortConfig.key],
  );
};
