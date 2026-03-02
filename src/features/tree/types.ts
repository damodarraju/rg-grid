import type { CoreRow } from "../../plugins/types";

export type TreeRowId = string | number;

export type TreeConfig<T> = {
  getId?: (row: T) => TreeRowId;
  getParentId?: (row: T) => TreeRowId | undefined;
  childrenKey?: string;
  defaultExpanded?: boolean;
  expansionMode?: "multiple" | "single";
  indentSize?: number;
  lazyLoadChildren?: (row: T) => Promise<T[]>;
};

export type TreeNode<T> = {
  id: TreeRowId;
  original: T;
  parentId?: TreeRowId;
  depth: number;
  children: TreeNode<T>[];
  expanded: boolean;
  loading?: boolean;
};

export type TreeMeta = {
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
};

export type TreeRowMeta = TreeMeta & {
  treeParentId?: TreeRowId;
  treeLoading?: boolean;
};

export type TreePluginApi = {
  toggleNode: (id: TreeRowId) => void;
  expandAll: () => void;
  collapseAll: () => void;
  isExpanded: (id: TreeRowId) => boolean;
};

export const TREE_PARENT_ID_META_KEY = "treeParentId";
export const TREE_LOADING_META_KEY = "treeLoading";

const isTreeRowId = (value: unknown): value is TreeRowId =>
  typeof value === "string" || typeof value === "number";

export const isTreeRowMeta = (
  meta: Record<string, unknown>,
): meta is Record<string, unknown> & TreeRowMeta => {
  return (
    typeof meta.depth === "number" &&
    typeof meta.hasChildren === "boolean" &&
    typeof meta.expanded === "boolean"
  );
};

export const getTreeParentIdFromMeta = <T,>(
  row: CoreRow<T>,
): TreeRowId | undefined => {
  const value = row.meta[TREE_PARENT_ID_META_KEY];
  return isTreeRowId(value) ? value : undefined;
};

export const isTreeCoreRow = <T,>(row: CoreRow<T>): boolean =>
  isTreeRowMeta(row.meta);
